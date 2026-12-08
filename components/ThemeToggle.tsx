"use client";

import { useEffect, useSyncExternalStore } from "react";
import {
  DEFAULT_THEME,
  applyTheme,
  readThemeChoice,
  saveThemeChoice,
  subscribeTheme,
  type ThemeChoice,
} from "@/lib/theme";

const OPTIONS: { value: ThemeChoice; label: string }[] = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "System" },
];

/** Footer control: Light / Dark / System. The choice is kept on this device only. */
export function ThemeToggle() {
  // Server render can't know the choice; it shows the default (Light) until hydrated.
  const choice = useSyncExternalStore(subscribeTheme, readThemeChoice, () => DEFAULT_THEME);

  // The head script already applied it; this syncs the browser-UI colour meta.
  useEffect(() => applyTheme(readThemeChoice()), []);

  return (
    <div role="radiogroup" aria-label="Theme" className="inline-flex rounded-lg border border-line bg-paper-deep p-1">
      {OPTIONS.map((o) => {
        const active = choice === o.value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => saveThemeChoice(o.value)}
            className={`min-h-11 rounded-md px-3.5 text-sm font-semibold transition ${
              active ? "bg-card text-navy shadow-sm" : "text-ink-soft hover:text-navy"
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
