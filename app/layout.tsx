import type { Metadata, Viewport } from "next";
import { Fraunces, Source_Sans_3 } from "next/font/google";
import { Header } from "@/components/Header";
import { Heartbeat } from "@/components/Heartbeat";
import { SideNotes } from "@/components/SideNotes";
import { SITE_URL } from "@/lib/site";
import "./globals.css";

const display = Fraunces({
  variable: "--font-display",
  subsets: ["latin"],
  axes: ["opsz"],
});

const body = Source_Sans_3({
  variable: "--font-body",
  subsets: ["latin"],
});

const SITE_TITLE = "AraTalk – No names. No shame. Just talk!";
const SITE_DESCRIPTION =
  "An anonymous, text-only place for Bhutan to talk, like friends sharing a cup of Ara. No sign-up, no names.";

// Icons come from app/icon.svg and app/apple-icon.png (file conventions).
export const metadata: Metadata = {
  // Makes generated image URLs (og:image) absolute, on the canonical domain.
  metadataBase: new URL(SITE_URL),
  title: {
    default: SITE_TITLE,
    template: "%s · AraTalk",
  },
  description: SITE_DESCRIPTION,
  applicationName: "AraTalk",
  openGraph: {
    type: "website",
    siteName: "AraTalk",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    locale: "en_US",
  },
  twitter: {
    card: "summary",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
  },
};

export const viewport: Viewport = {
  themeColor: "#34251B",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-cream font-sans text-ink">
        <Header />
        <Heartbeat />
        <div className="mx-auto w-full max-w-5xl flex-1 px-4 pt-5 pb-16 sm:px-6 sm:pt-8 lg:grid lg:grid-cols-[minmax(0,42rem)_15rem] lg:justify-between lg:gap-12">
          <main className="min-w-0">{children}</main>
          <SideNotes />
        </div>
        <footer className="bg-cream-deep/70">
          <div className="weave-rule" aria-hidden="true" />
          <div className="mx-auto max-w-5xl px-4 py-6 text-sm leading-relaxed text-ink-soft sm:px-6">
            <p className="max-w-[42rem]">
              <strong className="font-semibold text-espresso">A small, honest note.</strong> AraTalk
              never asks for your name, email or phone. Your browser gets a random cookie, and we
              store only a scrambled version of it so you can like and post under one nickname.
              That isn&apos;t perfect anonymity: your network, device or the way you write can
              still give you away, so please don&apos;t share anything that could identify you or
              others.
            </p>
            <p className="mt-2">Be kind. Content reported by several people is hidden automatically.</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
