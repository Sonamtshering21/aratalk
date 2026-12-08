import { highlightParts } from "@/lib/search-query";

/**
 * Text with the search terms marked. Parts are rendered as React text nodes,
 * so user content is always escaped (no dangerouslySetInnerHTML).
 */
export function Highlight({ text, terms }: { text: string; terms?: string[] }) {
  if (!terms || terms.length === 0) return <>{text}</>;
  return (
    <>
      {highlightParts(text, terms).map((part, i) =>
        part.match ? (
          <mark key={i} className="rounded-sm bg-primary-soft px-0.5 text-inherit">
            {part.text}
          </mark>
        ) : (
          part.text
        ),
      )}
    </>
  );
}
