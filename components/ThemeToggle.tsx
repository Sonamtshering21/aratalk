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
    <div role="radiogroup" aria-label="Theme" className="inline-flex rounded-full bg-cream-deep p-1">
      {OPTIONS.map((o) => {
        const active = choice === o.value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => saveThemeChoice(o.value)}
            className={`min-h-11 rounded-full px-3.5 text-sm font-bold transition ${
              active ? "bg-card text-espresso shadow-sm" : "text-ink-soft hover:text-espresso"
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
