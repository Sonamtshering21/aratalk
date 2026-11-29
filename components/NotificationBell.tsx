import { connection } from "next/server";
import { readIdentityHash } from "@/lib/identity";
import { unreadCount } from "@/lib/notifications";
import { BellLink } from "./BellLink";

/** Server part of the bell: the unread count at page load (no extra request). */
export async function NotificationBell() {
  await connection(); // request time, not prerendered
  const me = await readIdentityHash();
  let count = 0;
  if (me) {
    try {
      count = await unreadCount(me);
    } catch {
      // The bell must never break the page.
    }
  }
  return <BellLink initial={count} />;
}
