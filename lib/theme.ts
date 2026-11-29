// Light / Dark / System theme. Client-safe (no server imports).
//
// New visitors start in Light, whatever the device setting. Choosing Dark or
// System in the footer toggle is remembered in localStorage (all three choices
// are stored; nothing stored means Light). A tiny inline script in <head>
// (THEME_SCRIPT, rendered by app/layout.tsx) applies it before first paint, so
// there is no flash of the wrong theme.

export type ThemeChoice = "light" | "dark" | "system";
export const THEME_KEY = "aratalk:theme";
/** Browser UI colour (status bar, task switcher) per resolved theme: the page background. */
export const THEME_COLORS = { light: "#f5efe4", dark: "#18110d" } as const;

/**
 * Runs in <head> before anything paints. Kept tiny and dependency-free; every
 * storage access is wrapped because private modes can throw.
 */
export const THEME_SCRIPT = `(function(){var c=null;try{c=localStorage.getItem(${JSON.stringify(THEME_KEY)})}catch(e){}var d=c==="dark"||(c==="system"&&!!window.matchMedia&&matchMedia("(prefers-color-scheme: dark)").matches);var r=document.documentElement;r.setAttribute("data-theme",d?"dark":"light");r.style.colorScheme=d?"dark":"light"})()`;

/** Nothing saved (or storage blocked): Light. */
export const DEFAULT_THEME: ThemeChoice = "light";

function systemPrefersDark(): boolean {
  return typeof window !== "undefined" && !!window.matchMedia?.("(prefers-color-scheme: dark)").matches;
}

export function readThemeChoice(): ThemeChoice {
  try {
    const v = localStorage.getItem(THEME_KEY);
    return v === "light" || v === "dark" || v === "system" ? v : DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
  }
}

/** Apply a choice to the page (attribute, color-scheme, browser UI colour). */
export function applyTheme(choice: ThemeChoice): void {
  const dark = choice === "dark" || (choice === "system" && systemPrefersDark());
  const root = document.documentElement;
  root.setAttribute("data-theme", dark ? "dark" : "light");
  root.style.colorScheme = dark ? "dark" : "light";
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
    meta.content = dark ? THEME_COLORS.dark : THEME_COLORS.light;
  }
}

const listeners = new Set<() => void>();

export function saveThemeChoice(choice: ThemeChoice): void {
  try {
    // Stored explicitly, including "system": nothing stored means Light.
    localStorage.setItem(THEME_KEY, choice);
  } catch {
    // Storage blocked: the choice still applies to this page.
  }
  applyTheme(choice);
  for (const fn of listeners) fn();
}

/** For useSyncExternalStore: changes from this tab, other tabs, and the system setting. */
export function subscribeTheme(fn: () => void): () => void {
  listeners.add(fn);
  const onStorage = (e: StorageEvent) => {
    if (e.key === THEME_KEY) {
      applyTheme(readThemeChoice());
      fn();
    }
  };
  const media = window.matchMedia?.("(prefers-color-scheme: dark)");
  const onSystem = () => {
    if (readThemeChoice() === "system") applyTheme("system");
  };
  window.addEventListener("storage", onStorage);
  media?.addEventListener("change", onSystem);
  return () => {
    listeners.delete(fn);
    window.removeEventListener("storage", onStorage);
    media?.removeEventListener("change", onSystem);
  };
}
