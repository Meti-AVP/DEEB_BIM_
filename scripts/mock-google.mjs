/**
 * Local test double for Google OAuth (development only — never deploy).
 *
 *   node scripts/mock-google.mjs            # listens on http://127.0.0.1:4545
 *
 * Point the app at it via .env.local:
 *   GOOGLE_CLIENT_ID=mock-client
 *   GOOGLE_CLIENT_SECRET=mock-secret
 *   GOOGLE_AUTH_URL=http://127.0.0.1:4545/auth
 *   GOOGLE_TOKEN_URL=http://127.0.0.1:4545/token
 *   GOOGLE_USERINFO_URL=http://127.0.0.1:4545/userinfo
 *
 * Optional: MOCK_GOOGLE_EMAIL / MOCK_GOOGLE_NAME / MOCK_GOOGLE_SUB change the returned profile.
 */
import http from "node:http";
import { createHash } from "node:crypto";

const PORT = Number(process.env.MOCK_GOOGLE_PORT || 4545);
const CLIENT_ID = process.env.MOCK_GOOGLE_CLIENT_ID || "mock-client";
const CLIENT_SECRET = process.env.MOCK_GOOGLE_CLIENT_SECRET || "mock-secret";
const profile = {
  sub: process.env.MOCK_GOOGLE_SUB || "1122334455667788990",
  email: process.env.MOCK_GOOGLE_EMAIL || "mock.user@example.com",
  email_verified: true,
  name: process.env.MOCK_GOOGLE_NAME || "Mock Google User",
  given_name: "Mock",
  picture: "https://lh3.googleusercontent.com/a/mock-avatar",
};

/** code → { challenge, nonce, redirectUri } issued by /auth */
const codes = new Map();
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const json = (res, status, body) => {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
};
const readBody = (req) =>
  new Promise((resolve) => {
    let d = "";
    req.on("data", (c) => (d += c));
    req.on("end", () => resolve(d));
  });

http
  .createServer(async (req, res) => {
    const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
    const p = url.pathname;

    if (p === "/auth" && req.method === "GET") {
      const q = url.searchParams;
      const missing = ["client_id", "redirect_uri", "state", "code_challenge", "nonce", "scope"].filter((k) => !q.get(k));
      if (missing.length || q.get("code_challenge_method") !== "S256" || q.get("client_id") !== CLIENT_ID) {
        return json(res, 400, { error: "invalid_request", missing, method: q.get("code_challenge_method") });
      }
      const code = "mockcode-" + Math.random().toString(36).slice(2);
      codes.set(code, { challenge: q.get("code_challenge"), nonce: q.get("nonce"), redirectUri: q.get("redirect_uri") });
      const target = new URL(q.get("redirect_uri"));
      target.searchParams.set("code", code);
      target.searchParams.set("state", q.get("state"));
      const href = target.toString().replace(/"/g, "&quot;");
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      return res.end(`<!doctype html><meta charset="utf-8"><title>Mock Google</title><meta http-equiv="refresh" content="0;url=${href}"><p>Redirecting…</p>`);
    }

    if (p === "/token" && req.method === "POST") {
      const form = new URLSearchParams(await readBody(req));
      const code = form.get("code");
      const issued = code && codes.get(code);
      if (!issued) return json(res, 400, { error: "invalid_grant" });
      if (form.get("client_id") !== CLIENT_ID || form.get("client_secret") !== CLIENT_SECRET) return json(res, 401, { error: "invalid_client" });
      if (form.get("grant_type") !== "authorization_code" || form.get("redirect_uri") !== issued.redirectUri) return json(res, 400, { error: "invalid_request" });
      const verifier = form.get("code_verifier");
      if (!verifier || createHash("sha256").update(verifier).digest("base64url") !== issued.challenge) return json(res, 400, { error: "invalid_grant", reason: "pkce" });
      codes.delete(code);
      const now = Math.floor(Date.now() / 1000);
      const claims = { iss: "https://accounts.google.com", aud: CLIENT_ID, sub: profile.sub, email: profile.email, email_verified: true, name: profile.name, picture: profile.picture, nonce: issued.nonce, iat: now, exp: now + 3600 };
      const idToken = `${b64({ alg: "none", typ: "JWT" })}.${b64(claims)}.`;
      return json(res, 200, { access_token: "mock-access-" + code, id_token: idToken, token_type: "Bearer", expires_in: 3600, scope: "openid email profile" });
    }

    if (p === "/userinfo" && req.method === "GET") {
      const auth = req.headers.authorization || "";
      if (!auth.startsWith("Bearer mock-access-")) return json(res, 401, { error: "invalid_token" });
      return json(res, 200, profile);
    }

    json(res, 404, { error: "not_found" });
  })
  .listen(PORT, "127.0.0.1", () => console.log(`[mock-google] listening on http://127.0.0.1:${PORT} (client ${CLIENT_ID}, user ${profile.email})`));
