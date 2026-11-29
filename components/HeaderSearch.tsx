"use client";

import { useState } from "react";
import { CloseIcon, SearchIcon } from "./icons";
import { SearchBox } from "./SearchBox";

/**
 * Header search. Wide screens: an inline box. Phones: a search icon that opens
 * a full-width search bar over the header row.
 */
export function HeaderSearch() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <div className="hidden w-56 md:block">
        <SearchBox variant="header" />
      </div>

      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Search"
        aria-expanded={open}
        aria-controls="mobile-search"
        className="grid size-11 shrink-0 place-items-center rounded-full text-espresso transition hover:bg-cream-deep active:scale-95 md:hidden"
      >
        <SearchIcon size={22} />
      </button>

      {open && (
        <div
          id="mobile-search"
          className="absolute inset-0 z-10 flex items-center gap-2 bg-cream px-4 md:hidden"
          onKeyDown={(e) => {
            if (e.key === "Escape") setOpen(false);
          }}
        >
          <SearchBox variant="header" autoFocus onSubmit={() => setOpen(false)} />
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close search"
            className="grid size-11 shrink-0 place-items-center rounded-full text-ink-soft transition hover:bg-cream-deep hover:text-espresso"
          >
            <CloseIcon size={20} />
          </button>
        </div>
      )}
    </>
  );
}
