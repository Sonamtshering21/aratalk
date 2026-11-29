// Admin session token. No next/headers here, so Proxy can verify it too.
//
// The cookie holds "<expiry ms>.<HMAC>". The HMAC key is derived from
// IDENTITY_SECRET and ADMIN_PASSWORD, so changing either one signs everyone out.
// There are no user accounts: a valid token just means "knew the password".

import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const ADMIN_SESSION_MS = 12 * 60 * 60 * 1000;
/** Shorter than this and the admin area stays switched off. */
export const MIN_ADMIN_PASSWORD_LENGTH = 24;

const isProd = () => process.env.NODE_ENV === "production";

/** "__Host-" pins the cookie to this exact host over HTTPS (production only). */
export function adminCookieName(): string {
  return isProd() ? "__Host-aratalk_admin" : "aratalk_admin";
}

function adminPassword(): string | null {
  const value = process.env.ADMIN_PASSWORD ?? "";
  return value.length >= MIN_ADMIN_PASSWORD_LENGTH ? value : null;
}

/** False when ADMIN_PASSWORD is missing or too short: nobody can log in. */
export function adminEnabled(): boolean {
  return adminPassword() !== null && !!process.env.IDENTITY_SECRET;
}

function signingKey(): Buffer | null {
  const password = adminPassword();
  const secret = process.env.IDENTITY_SECRET;
  if (!password || !secret) return null;
  return createHmac("sha256", secret)
    .update(`aratalk-admin-session:${createHash("sha256").update(password).digest("hex")}`)
    .digest();
}

function mac(key: Buffer, payload: string): Buffer {
  return createHmac("sha256", key).update(payload).digest();
}

/** Constant-time password check (compares digests, so lengths don't leak). */
export function passwordMatches(input: string): boolean {
  const password = adminPassword();
  if (!password) return false;
  const a = createHash("sha256").update(input).digest();
  const b = createHash("sha256").update(password).digest();
  return timingSafeEqual(a, b);
}

/** `now` comes from the caller (request time), never a default clock read. */
export function createAdminToken(now: number): string | null {
  const key = signingKey();
  if (!key) return null;
  const expires = String(now + ADMIN_SESSION_MS);
  return `${expires}.${mac(key, expires).toString("base64url")}`;
}

export function verifyAdminToken(token: string | undefined, now: number): boolean {
  if (!token) return false;
  const key = signingKey();
  if (!key) return false;
  const [expires, sig, extra] = token.split(".");
  if (!expires || !sig || extra !== undefined || !/^\d{13}$/.test(expires)) return false;
  const exp = Number(expires);
  // Expired, or claims to last longer than a session can: reject.
  if (exp <= now || exp > now + ADMIN_SESSION_MS) return false;
  const expected = mac(key, expires);
  let given: Buffer;
  try {
    given = Buffer.from(sig, "base64url");
  } catch {
    return false;
  }
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export function adminCookie(token: string) {
  return {
    name: adminCookieName(),
    value: token,
    httpOnly: true,
    secure: isProd(),
    sameSite: "strict" as const,
    path: "/",
    maxAge: ADMIN_SESSION_MS / 1000,
  };
}
