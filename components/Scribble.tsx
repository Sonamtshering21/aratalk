import type { ReactNode } from "react";

/**
 * A word with a hand-drawn orange underline beneath it (decorative SVG,
 * hidden from screen readers; the word itself is plain text).
 */
export function Scribble({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <span className={`relative inline-block whitespace-nowrap ${className}`}>
      {children}
      <ScribbleLine className="absolute -bottom-[0.18em] left-[-2%] h-[0.22em] w-[104%]" />
    </span>
  );
}

/** Just the stroke, for nav links and tabs (positioned by the caller). */
export function ScribbleLine({ className = "" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 200 12"
      preserveAspectRatio="none"
      className={`pointer-events-none overflow-visible text-highlight ${className}`}
    >
      <path
        d="M3 8.5C38 4.2 78 2.6 118 3.6c26 .6 52 2.4 79 5.4"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
