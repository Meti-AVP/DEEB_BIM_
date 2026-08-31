import "server-only";
import { cookies, headers } from "next/headers";
import { cache } from "react";
import { and, eq, gt, isNull } from "drizzle-orm";
import { db } from "@/db";
import { sessions, users, visitors, type User } from "@/db/schema";
import { hashSignal, randomToken, sha256Hex } from "./password";

export const SESSION_COOKIE = "deeb_session";
export const VISITOR_COOKIE = "deeb_vid";
const SESSION_DAYS = 30;
const REFRESH_AFTER_MS = 60 * 60 * 1000; // touch last_verified_at at most hourly

export type SafeUser = Pick<
  User,
  "id" | "name" | "email" | "role" | "company" | "discipline" | "createdAt" | "lastLoginAt" | "emailVerifiedAt" | "authProvider" | "avatarUrl"
>;

function toSafe(u: User): SafeUser {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    company: u.company,
    discipline: u.discipline,
    createdAt: u.createdAt,
    lastLoginAt: u.lastLoginAt,
    emailVerifiedAt: u.emailVerifiedAt,
    authProvider: u.authProvider,
    avatarUrl: u.avatarUrl,
  };
}

export async function requestSignals() {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || null;
  const ua = h.get("user-agent");
  return { ipHash: hashSignal(ip), uaHash: hashSignal(ua) };
}

/** Create a session row + set the HttpOnly cookie. Call only from Server Actions / Route Handlers. */
export async function createSession(userId: string): Promise<void> {
  const token = randomToken(32);
  const id = sha256Hex(token);
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  const sig = await requestSignals();
  await db.insert(sessions).values({ id, userId, expiresAt, ipHash: sig.ipHash, uaHash: sig.uaHash });
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
  // link the current pseudonymous visitor to the user (FR-032)
  const vid = jar.get(VISITOR_COOKIE)?.value;
  if (vid) {
    await db
      .update(visitors)
      .set({ userId, lastSeenAt: new Date() })
      .where(and(eq(visitors.key, vid), isNull(visitors.userId)));
  }
}

export async function destroySession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) {
    await db.update(sessions).set({ revokedAt: new Date() }).where(eq(sessions.id, sha256Hex(token)));
  }
  jar.delete(SESSION_COOKIE);
}

export async function revokeAllSessions(userId: string): Promise<void> {
  await db.update(sessions).set({ revokedAt: new Date() }).where(eq(sessions.userId, userId));
}

/** Memoized per request. Returns the authenticated user or null. */
export const getCurrentUser = cache(async (): Promise<SafeUser | null> => {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const id = sha256Hex(token);
  const now = new Date();
  const rows = await db
    .select({ session: sessions, user: users })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.id, id), isNull(sessions.revokedAt), gt(sessions.expiresAt, now)))
    .limit(1);
  const row = rows[0];
  if (!row) return null;
  if (now.getTime() - row.session.lastVerifiedAt.getTime() > REFRESH_AFTER_MS) {
    // sliding expiry (fire-and-forget)
    db.update(sessions)
      .set({ lastVerifiedAt: now, expiresAt: new Date(now.getTime() + SESSION_DAYS * 24 * 60 * 60 * 1000) })
      .where(eq(sessions.id, id))
      .catch(() => {});
  }
  return toSafe(row.user);
});

export async function requireUser(): Promise<SafeUser> {
  const u = await getCurrentUser();
  if (!u) throw new AuthError("unauthenticated");
  return u;
}

export async function requireAdmin(): Promise<SafeUser> {
  const u = await getCurrentUser();
  if (!u) throw new AuthError("unauthenticated");
  if (u.role !== "admin") throw new AuthError("forbidden");
  return u;
}

export class AuthError extends Error {
  constructor(public code: "unauthenticated" | "forbidden") {
    super(code);
  }
}

/** Resolve (and lazily create) the visitor row for the current request's visitor cookie. */
export const getCurrentVisitor = cache(async () => {
  const jar = await cookies();
  const key = jar.get(VISITOR_COOKIE)?.value;
  if (!key) return null;
  const existing = await db.select().from(visitors).where(eq(visitors.key, key)).limit(1);
  if (existing[0]) return existing[0];
  const sig = await requestSignals();
  const h = await headers();
  const referrer = h.get("referer");
  const inserted = await db
    .insert(visitors)
    .values({ key, ipHash: sig.ipHash, uaHash: sig.uaHash, firstReferrer: referrer })
    .onConflictDoNothing({ target: visitors.key })
    .returning();
  if (inserted[0]) return inserted[0];
  const again = await db.select().from(visitors).where(eq(visitors.key, key)).limit(1);
  return again[0] ?? null;
});
