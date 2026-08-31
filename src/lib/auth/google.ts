import "server-only";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { z } from "zod";
import type { Locale } from "@/i18n/config";
import { siteUrl } from "@/lib/utils";

/**
 * "Sign in with Google" — Authorization Code + PKCE + state + nonce, fully server-side.
 * Nothing here runs in the browser; the client only ever sees redirects.
 *
 * Google Cloud Console → Credentials → OAuth 2.0 Client (Web application):
 *   Authorized JavaScript origins  = siteUrl()
 *   Authorized redirect URIs       = siteUrl() + "/api/auth/google/callback"
 */

export const OAUTH_COOKIE = "deeb_oauth";
export const OAUTH_MAX_AGE_MS = 10 * 60 * 1000;

const DEFAULTS = {
  auth: "https://accounts.google.com/o/oauth2/v2/auth",
  token: "https://oauth2.googleapis.com/token",
  userinfo: "https://openidconnect.googleapis.com/v1/userinfo",
} as const;

export type GoogleConfig = {
  clientId: string;
  clientSecret: string;
  authUrl: string;
  tokenUrl: string;
  userinfoUrl: string;
  redirectUri: string;
};

/** True when both credentials are present (the button is hidden otherwise). Safe to call in Server Components. */
export function isGoogleEnabled(): boolean {
  return !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

export function getGoogleConfig(): GoogleConfig | null {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) return null;
  return {
    clientId,
    clientSecret,
    authUrl: process.env.GOOGLE_AUTH_URL || DEFAULTS.auth,
    tokenUrl: process.env.GOOGLE_TOKEN_URL || DEFAULTS.token,
    userinfoUrl: process.env.GOOGLE_USERINFO_URL || DEFAULTS.userinfo,
    redirectUri: `${siteUrl()}/api/auth/google/callback`,
  };
}

/* ───────────────────────── signed transaction cookie ───────────────────────── */

const txSchema = z.object({
  state: z.string().min(16).max(128),
  verifier: z.string().min(43).max(128),
  nonce: z.string().min(16).max(128),
  locale: z.enum(["en", "ar"]),
  returnTo: z.string().max(512),
  createdAt: z.number().int().positive(),
});
export type OAuthTx = z.infer<typeof txSchema>;

function secret(): string {
  const s = process.env.SESSION_SECRET;
  if (s) return s;
  if (process.env.NODE_ENV === "production") throw new Error("SESSION_SECRET is required in production");
  return "deeb-dev-secret";
}

function sign(payload: string): string {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

export function sealTx(tx: OAuthTx): string {
  const payload = Buffer.from(JSON.stringify(tx), "utf8").toString("base64url");
  return `${payload}.${sign(payload)}`;
}

/** Verify signature + shape + age. Returns null on any problem (never throws). */
export function openTx(raw: string | undefined): OAuthTx | null {
  if (!raw) return null;
  const dot = raw.lastIndexOf(".");
  if (dot <= 0) return null;
  const payload = raw.slice(0, dot);
  const sig = Buffer.from(raw.slice(dot + 1), "base64url");
  const expected = Buffer.from(sign(payload), "base64url");
  if (sig.length !== expected.length || !timingSafeEqual(sig, expected)) return null;
  try {
    const parsed = txSchema.safeParse(JSON.parse(Buffer.from(payload, "base64url").toString("utf8")));
    if (!parsed.success) return null;
    if (Date.now() - parsed.data.createdAt > OAUTH_MAX_AGE_MS) return null;
    return parsed.data;
  } catch {
    return null;
  }
}

export async function setTxCookie(tx: OAuthTx): Promise<void> {
  const jar = await cookies();
  jar.set(OAUTH_COOKIE, sealTx(tx), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/auth/google",
    maxAge: OAUTH_MAX_AGE_MS / 1000,
  });
}

export async function clearTxCookie(): Promise<void> {
  const jar = await cookies();
  jar.set(OAUTH_COOKIE, "", { httpOnly: true, sameSite: "lax", path: "/api/auth/google", maxAge: 0 });
}

/* ───────────────────────── helpers ───────────────────────── */

export function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

/** Same-site relative path only ("/en/account"); anything else → "". */
export function safeReturnTo(v: unknown): string {
  if (typeof v !== "string") return "";
  const s = v.trim();
  if (!s.startsWith("/") || s.startsWith("//") || s.includes("\\") || /[\u0000-\u001f\s]/.test(s) || s.length > 512) return "";
  return s;
}

export function buildAuthorizeUrl(cfg: GoogleConfig, tx: OAuthTx): string {
  const challenge = createHash("sha256").update(tx.verifier).digest("base64url");
  const u = new URL(cfg.authUrl);
  u.searchParams.set("client_id", cfg.clientId);
  u.searchParams.set("redirect_uri", cfg.redirectUri);
  u.searchParams.set("response_type", "code");
  u.searchParams.set("scope", "openid email profile");
  u.searchParams.set("state", tx.state);
  u.searchParams.set("nonce", tx.nonce);
  u.searchParams.set("code_challenge", challenge);
  u.searchParams.set("code_challenge_method", "S256");
  u.searchParams.set("access_type", "online");
  u.searchParams.set("prompt", "select_account");
  u.searchParams.set("include_granted_scopes", "true");
  return u.toString();
}

export function newTx(locale: Locale, returnTo: string): OAuthTx {
  return {
    state: randomBytes(24).toString("base64url"),
    verifier: randomBytes(64).toString("base64url"),
    nonce: randomBytes(24).toString("base64url"),
    locale,
    returnTo,
    createdAt: Date.now(),
  };
}

/* ───────────────────────── token exchange + identity ───────────────────────── */

const tokenSchema = z.object({
  access_token: z.string().min(1),
  id_token: z.string().optional(),
  token_type: z.string().optional(),
});

const idClaimsSchema = z.object({
  iss: z.string(),
  aud: z.union([z.string(), z.array(z.string())]),
  exp: z.number(),
  sub: z.string().min(1),
  nonce: z.string().optional(),
  email: z.string().optional(),
  email_verified: z.boolean().optional(),
  name: z.string().optional(),
  picture: z.string().optional(),
});

const userinfoSchema = z.object({
  sub: z.string().min(1),
  email: z.email(),
  email_verified: z.boolean().optional(),
  name: z.string().optional(),
  given_name: z.string().optional(),
  picture: z.string().optional(),
});

export type GoogleIdentity = { sub: string; email: string; name: string; picture: string | null };

export class GoogleAuthError extends Error {
  constructor(public reason: string) {
    super(reason);
  }
}

const ISSUERS = new Set(["accounts.google.com", "https://accounts.google.com"]);

/**
 * Decode + sanity-check the id_token payload. The token endpoint is contacted directly over TLS with the
 * client secret, so the JWT's origin is trusted; aud / iss / exp / nonce are still checked to catch
 * misconfiguration and replay.
 */
function checkIdToken(idToken: string, cfg: GoogleConfig, nonce: string) {
  const parts = idToken.split(".");
  if (parts.length !== 3) throw new GoogleAuthError("id_token_malformed");
  let claims: z.infer<typeof idClaimsSchema>;
  try {
    claims = idClaimsSchema.parse(JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8")));
  } catch {
    throw new GoogleAuthError("id_token_claims");
  }
  const aud = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (!aud.includes(cfg.clientId)) throw new GoogleAuthError("id_token_aud");
  if (!ISSUERS.has(claims.iss)) throw new GoogleAuthError("id_token_iss");
  if (claims.exp * 1000 < Date.now() - 60_000) throw new GoogleAuthError("id_token_expired");
  if (claims.nonce && !safeEqual(claims.nonce, nonce)) throw new GoogleAuthError("id_token_nonce");
  return claims;
}

async function fetchWithTimeout(url: string, init: RequestInit, ms = 10_000): Promise<Response> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal, cache: "no-store" });
  } finally {
    clearTimeout(t);
  }
}

/** Exchange the authorization code and return the verified Google identity (email_verified required). */
export async function exchangeCode(cfg: GoogleConfig, code: string, tx: OAuthTx): Promise<GoogleIdentity> {
  const body = new URLSearchParams({
    code,
    client_id: cfg.clientId,
    client_secret: cfg.clientSecret,
    redirect_uri: cfg.redirectUri,
    grant_type: "authorization_code",
    code_verifier: tx.verifier,
  });
  const tokenRes = await fetchWithTimeout(cfg.tokenUrl, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded", accept: "application/json" },
    body,
  });
  if (!tokenRes.ok) throw new GoogleAuthError(`token_http_${tokenRes.status}`);
  const token = tokenSchema.safeParse(await tokenRes.json().catch(() => null));
  if (!token.success) throw new GoogleAuthError("token_shape");

  const idClaims = token.data.id_token ? checkIdToken(token.data.id_token, cfg, tx.nonce) : null;

  const infoRes = await fetchWithTimeout(cfg.userinfoUrl, {
    headers: { authorization: `Bearer ${token.data.access_token}`, accept: "application/json" },
  });
  if (!infoRes.ok) throw new GoogleAuthError(`userinfo_http_${infoRes.status}`);
  const info = userinfoSchema.safeParse(await infoRes.json().catch(() => null));
  if (!info.success) throw new GoogleAuthError("userinfo_shape");

  if (idClaims && idClaims.sub !== info.data.sub) throw new GoogleAuthError("sub_mismatch");
  if (info.data.email_verified !== true && idClaims?.email_verified !== true) throw new GoogleAuthError("email_unverified");

  const local = info.data.email.split("@")[0];
  const name = (info.data.name || idClaims?.name || info.data.given_name || local).trim().slice(0, 120);
  const picture = info.data.picture || idClaims?.picture || null;
  return {
    sub: info.data.sub,
    email: info.data.email.trim(),
    name: name || local,
    picture: picture && /^https:\/\//.test(picture) ? picture.slice(0, 1024) : null,
  };
}
