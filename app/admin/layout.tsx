import type { Metadata } from "next";

// Private moderation area. Not linked anywhere; proxy.ts answers 404 for every
// /admin path except /admin/login unless the admin session cookie is valid,
// and adds X-Robots-Tag: noindex. This metadata is a second layer.
export const metadata: Metadata = {
  title: "Moderation",
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  referrer: "no-referrer",
};

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return children;
}
