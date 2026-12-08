import type { Metadata, Viewport } from "next";
import { Inter, Newsreader } from "next/font/google";
import Link from "next/link";
import { CreatePostFab } from "@/components/CreatePostFab";
import { Header } from "@/components/Header";
import { Heartbeat } from "@/components/Heartbeat";
import { InstallPrompt } from "@/components/InstallPrompt";
import { ServiceWorker } from "@/components/ServiceWorker";
import { ThemeToggle } from "@/components/ThemeToggle";
import { BookmarkIcon } from "@/components/icons";
import { SITE_URL } from "@/lib/site";
import { THEME_COLORS, THEME_SCRIPT } from "@/lib/theme";
import "./globals.css";

// Clean sans for body and meta text; an elegant serif for headings and titles.
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});
const newsreader = Newsreader({
  variable: "--font-newsreader",
  subsets: ["latin"],
  style: ["normal", "italic"],
});

const SITE_TITLE = "AraTalk – No names. No shame. Just talk!";
const SITE_DESCRIPTION =
  "An anonymous, text-only place for Bhutan to talk, like friends sharing a cup of Ara. No sign-up, no names.";

// Icons come from app/icon.png and app/apple-icon.png (file conventions); the
// install icons and manifest from app/manifest.ts and public/icons/. All are
// built from public/brand/logo.png (the emblem, without the wordmark).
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
  // iPhone "Add to Home Screen": opens full screen, named AraTalk, with the
  // apple-touch-icon from app/apple-icon.png.
  appleWebApp: { capable: true, title: "AraTalk", statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

// Browser UI colour: light by default, like the page; choosing Dark updates it (lib/theme.ts).
export const viewport: Viewport = {
  themeColor: THEME_COLORS.light,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: the theme script sets data-theme before React loads.
    <html lang="en" className={`${inter.variable} ${newsreader.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        {/* Sets the theme before first paint (no flash). Static string, no user data. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col bg-paper font-sans text-ink">
        <Header />
        <Heartbeat />
        <ServiceWorker />
        <InstallPrompt />
                {/* Reading width by default; pages marked data-wide (home) use the full layout width. */}
        <main className="mx-auto w-full max-w-2xl flex-1 px-4 pt-6 pb-16 has-[[data-wide]]:max-w-6xl sm:pt-10">
          {children}
        </main>
        <CreatePostFab />
        {/* Under 480px (max-[480px] means narrower than 480px) the extra bottom padding keeps the floating "+" off the footer text. */}
        <footer className="border-t border-line bg-paper">
          <div className="mx-auto max-w-6xl space-y-1.5 px-4 py-8 text-xs leading-relaxed text-ink-soft max-[480px]:pb-28 [&>p]:max-w-2xl">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <Link
                href="/saved"
                className="inline-flex min-h-11 items-center gap-2 rounded-lg px-3 -ml-3 text-sm font-semibold text-navy underline decoration-navy/25 underline-offset-4 transition hover:decoration-highlight"
              >
                <BookmarkIcon size={18} /> Saved posts
              </Link>
              <ThemeToggle />
            </div>
            <p>
              <strong className="text-navy">A small, honest note:</strong> AraTalk never
              asks for your name, email or phone. Your browser gets a random cookie, and we
              store only a scrambled version of it so you can like and post under one
              nickname. That isn&apos;t perfect anonymity: your network, device or the way you
              write can still give you away, so please don&apos;t share anything that could
              identify you or others.
            </p>
            <p>Be kind. Content reported by several people is hidden automatically.</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
