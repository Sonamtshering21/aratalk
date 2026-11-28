import { NICKNAMES } from "@/lib/nickname";

const EMOJI: Record<(typeof NICKNAMES)[number], string> = {
  Yak: "🐂",
  Dragon: "🐉",
  Panda: "🐼",
  Potato: "🥔",
  Tiger: "🐯",
  Takin: "🐐",
  Momo: "🥟",
  "Ema Datshi": "🌶️",
  "Red Panda": "🦊",
  "Snow Leopard": "🐆",
  Hornbill: "🐦",
  Raven: "🐦‍⬛",
  "Blue Poppy": "🌸",
  "Butter Tea": "🍵",
  "Red Rice": "🍚",
  "Kewa Datshi": "🧀",
  Juniper: "🌲",
  "Black-necked Crane": "🕊️",
  Zaow: "🍿",
  Doma: "🌿",
};

/** The emoji for a nickname such as "Anonymous Yak" (used on link preview images). */
export function avatarEmoji(nickname: string): string {
  return EMOJI[nickname.replace(/^Anonymous /, "") as (typeof NICKNAMES)[number]] ?? "🍶";
}

// Muted dye colours (madder, indigo, lichen, turmeric, walnut), all AA on their tint.
const TONES = [
  "bg-[#efdcd5] text-[#7a2e22]",
  "bg-[#dce3ea] text-[#2f4558]",
  "bg-[#dfe6d6] text-[#3f5537]",
  "bg-[#f1e2cf] text-[#74491d]",
  "bg-[#e6ddd3] text-[#4f3c2e]",
];

/** "Anonymous Snow Leopard" → "SL", "Anonymous Yak" → "Y". */
function initials(nickname: string): string {
  const words = nickname.replace(/^Anonymous /, "").split(/[\s-]+/).filter(Boolean);
  return words
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join("");
}

export function Avatar({ nickname, size = "sm" }: { nickname: string; size?: "sm" | "md" }) {
  const index = NICKNAMES.indexOf(nickname.replace(/^Anonymous /, "") as (typeof NICKNAMES)[number]);
  const tone = TONES[(index < 0 ? 0 : index) % TONES.length];
  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center rounded-[4px] font-serif leading-none font-semibold ${tone} ${
        size === "md" ? "size-9 text-sm" : "size-6 text-[0.6875rem]"
      }`}
    >
      {initials(nickname)}
    </span>
  );
}
