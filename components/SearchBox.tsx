"use client";

import Form from "next/form";
import { SEARCH_MAX, SEARCH_MIN } from "@/lib/search-query";
import { SearchIcon } from "./icons";

type Props = {
  defaultValue?: string;
  autoFocus?: boolean;
  /** "page": large box on /search. "header": compact box in the site header. */
  variant?: "page" | "header";
  onSubmit?: () => void;
};

/**
 * GET form to /search?q=… . next/form navigates client-side; without
 * JavaScript it is a normal form submit, so the URL is always shareable.
 */
export function SearchBox({ defaultValue = "", autoFocus, variant = "page", onSubmit }: Props) {
  const page = variant === "page";
  return (
    <Form action="/search" role="search" onSubmit={onSubmit} className="relative w-full">
      <label className="sr-only" htmlFor={page ? "search-page-q" : "search-header-q"}>
        Search talks
      </label>
      <input
        id={page ? "search-page-q" : "search-header-q"}
        name="q"
        type="search"
        defaultValue={defaultValue}
        autoFocus={autoFocus}
        required
        minLength={SEARCH_MIN}
        maxLength={SEARCH_MAX}
        enterKeyHint="search"
        autoComplete="off"
        placeholder={page ? "Search talks, e.g. ema datshi" : "Search talks"}
        className={`w-full rounded-lg border border-line bg-card text-ink placeholder:text-ink-soft transition focus:border-primary focus:outline-none ${
          page ? "min-h-[3.25rem] pr-14 pl-5 text-base" : "min-h-11 pr-12 pl-4 text-base sm:text-sm"
        }`}
      />
      <button
        type="submit"
        aria-label="Search"
        className={`absolute top-1/2 right-1 grid -translate-y-1/2 place-items-center rounded-md transition active:scale-95 ${
          page ? "size-11 bg-primary text-on-primary hover:bg-primary-hover" : "size-9 text-ink-soft hover:bg-paper hover:text-navy"
        }`}
      >
        <SearchIcon size={page ? 20 : 18} />
      </button>
    </Form>
  );
}
