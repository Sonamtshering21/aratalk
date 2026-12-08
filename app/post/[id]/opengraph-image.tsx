import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { avatarEmoji } from "@/components/Avatar";
import { getPostPreview } from "@/lib/queries";

// Link preview image for a post (Telegram, Messenger, WhatsApp, Facebook, X…).
// Hidden or missing posts get a generic AraTalk card with no post content.

export const alt = "AraTalk – No names. No shame. Just talk!";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// The site's palette (app/globals.css, light theme).
const PAPER = "#F8F7F3";
const NAVY = "#1B2A41";
const PRIMARY = "#1565C0";
const PRIMARY_SOFT = "#E6EEF9";
const HIGHLIGHT = "#F2A33A";
const INK_SOFT = "#5B6470";
const LINE = "#E4E1D9";

// The AraTalk emblem (from public/brand/logo.png), embedded as a data URL.
const emblem = readFile(join(process.cwd(), "public/brand/emblem-256.png")).then(
  (png) => `data:image/png;base64,${png.toString("base64")}`,
);

// The site's fonts: Newsreader (serif) for the name, title and tagline, Inter
// for the nickname, Noto Serif Tibetan for Dzongkha. Loaded once per server
// instance; see assets/fonts/README.md.
const fontDir = join(process.cwd(), "assets/fonts");
const fonts = Promise.all([
  readFile(join(fontDir, "Newsreader-Medium.ttf")),
  readFile(join(fontDir, "Newsreader-Italic.ttf")),
  readFile(join(fontDir, "Inter-Medium.ttf")),
  readFile(join(fontDir, "NotoSerifTibetan-Bold.ttf")),
]).then(([serif, serifItalic, sans, tibetan]) => [
  { name: "Newsreader", data: serif, weight: 500 as const, style: "normal" as const },
  { name: "Newsreader", data: serifItalic, weight: 400 as const, style: "italic" as const },
  { name: "Inter", data: sans, weight: 500 as const, style: "normal" as const },
  { name: "Noto Serif Tibetan", data: tibetan, weight: 700 as const, style: "normal" as const },
]);

/** Cut at a word boundary so long titles end cleanly. */
function truncate(text: string, max: number): string {
  const flat = text.replace(/\s+/g, " ").trim();
  if (flat.length <= max) return flat;
  return flat.slice(0, max).replace(/\s+\S*$/, "").replace(/[,.;:!?-]+$/, "") + "…";
}

function titleSize(title: string): number {
  if (title.length <= 40) return 76;
  if (title.length <= 70) return 64;
  return 54;
}

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const post = await getPostPreview(id);
  const title = post ? truncate(post.title, 110) : "An anonymous place for Bhutan to talk";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: PAPER,
          padding: "60px 72px 56px",
          borderBottom: `16px solid ${PRIMARY}`,
          fontFamily: "Newsreader, 'Noto Serif Tibetan'",
        }}
      >
        {/* Brand: the logo tile (white, thin navy outline), as in the site header */}
        <div style={{ display: "flex" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 16,
              background: "#FFFFFF",
              border: `3px solid ${NAVY}`,
              borderRadius: 22,
              padding: "8px 28px 8px 10px",
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse renders plain <img> */}
            <img src={await emblem} alt="" width={76} height={76} />
            <div style={{ display: "flex", fontSize: 44, fontWeight: 500, color: NAVY }}>AraTalk</div>
          </div>
        </div>

        {/* Title */}
        <div
          style={{
            display: "flex",
            fontSize: titleSize(title),
            fontWeight: 500,
            lineHeight: 1.12,
            color: NAVY,
            letterSpacing: -1,
          }}
        >
          {title}
        </div>

        {/* Footer: nickname + tagline with the orange hand-drawn underline */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 24,
            borderTop: `2px solid ${LINE}`,
            paddingTop: 28,
          }}
        >
          {post ? (
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <div
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: 28,
                  background: PRIMARY_SOFT,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 30,
                }}
              >
                {avatarEmoji(post.nickname)}
              </div>
              <div style={{ display: "flex", fontFamily: "Inter", fontSize: 28, fontWeight: 500, color: INK_SOFT }}>
                {post.nickname}
              </div>
            </div>
          ) : (
            <div style={{ display: "flex" }} />
          )}
          <div style={{ display: "flex", alignItems: "flex-end", fontSize: 34, fontStyle: "italic", color: PRIMARY }}>
            No names. No shame. Just&nbsp;
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
              talk!
              <svg width="78" height="10" viewBox="0 0 200 12" style={{ marginTop: -2 }}>
                <path
                  d="M3 8.5C38 4.2 78 2.6 118 3.6c26 .6 52 2.4 79 5.4"
                  fill="none"
                  stroke={HIGHLIGHT}
                  strokeWidth="12"
                  strokeLinecap="round"
                />
              </svg>
            </div>
          </div>
        </div>
      </div>
    ),
    { ...size, fonts: await fonts, emoji: "twemoji" },
  );
}
