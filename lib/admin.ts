// Server-only (uses next/headers): the admin check for pages and actions.
import { cookies } from "next/headers";
import { connection } from "next/server";
import { adminCookieName, verifyAdminToken } from "./admin-session";

/** True when this request carries a valid, unexpired admin session cookie. */
export async function isAdmin(): Promise<boolean> {
  await connection(); // request-time only: never prerender the clock
  return verifyAdminToken((await cookies()).get(adminCookieName())?.value, Date.now());
}
