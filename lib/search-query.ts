// Client-safe search helpers (no server imports): query checks, the words to
// match and highlight, and URLs. The server (lib/search.ts) and the browser
// (highlighting, the search box) use the same rules.

export const SEARCH_MIN = 2;
export const SEARCH_MAX = 100;
/** More words than this are ignored for matching (the full text is still used for ILIKE). */
const MAX_TERMS = 8;

export type QueryCheck =
  | { ok: true; q: string }
  | { ok: false; q: string; reason: "empty" | "short" | "long" };

/** Trim and collapse whitespace. */
export function normalizeQuery(raw: unknown): string {
  return typeof raw === "string" ? raw.replace(/\s+/g, " ").trim() : "";
}

export function checkQuery(raw: unknown): QueryCheck {
  const q = normalizeQuery(raw);
  if (q.length === 0) return { ok: false, q, reason: "empty" };
  if (q.length < SEARCH_MIN) return { ok: false, q, reason: "short" };
  if (q.length > SEARCH_MAX) return { ok: false, q: q.slice(0, SEARCH_MAX), reason: "long" };
  return { ok: true, q };
}

/**
 * Lowercase words made of letters, combining marks and digits, in any script
 * (romanised Bhutanese, Dzongkha, English). Punctuation, including the Tibetan
 * tsheg "་", separates words. Unique, at most MAX_TERMS.
 */
export function searchTerms(q: string): string[] {
  const words = q.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
  return [...new Set(words)].slice(0, MAX_TERMS);
}

export function searchHref(q: string): string {
  return `/search?q=${encodeURIComponent(q)}`;
}

/**
 * Split text into plain and matched parts for highlighting. Matching is
 * case-insensitive and finds each term anywhere in a word (search matches word
 * prefixes and partial words). Returns parts to render as text; never HTML.
 */
export function highlightParts(text: string, terms: string[]): { text: string; match: boolean }[] {
  const usable = terms.filter((t) => t.length >= SEARCH_MIN);
  if (usable.length === 0 || !text) return [{ text, match: false }];
  const escaped = usable
    .sort((a, b) => b.length - a.length) // longest first, so "datshi" wins over "da"
    .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const re = new RegExp(`(${escaped.join("|")})`, "giu");
  // With one capturing group, split() puts the matches at the odd positions.
  return text
    .split(re)
    .map((part, i) => ({ text: part, match: i % 2 === 1 }))
    .filter((part) => part.text !== "");
}
