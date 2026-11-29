// Saved posts, kept in this browser only (localStorage). Nothing is sent to
// the server except when /saved loads the saved posts by id.

const KEY = "aratalk:saved";
/** Oldest saves drop off past this. */
export const MAX_SAVED = 200;
const ID_RE = /^[a-z0-9]{1,40}$/;

let cache: string[] | null = null;
const EMPTY: string[] = [];
const listeners = new Set<() => void>();

function read(): string[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string" && ID_RE.test(v)) : [];
  } catch {
    return [];
  }
}

function write(ids: string[]) {
  cache = ids.slice(0, MAX_SAVED);
  try {
    localStorage.setItem(KEY, JSON.stringify(cache));
  } catch {
    // Storage full or blocked: still saved for this page view.
  }
  for (const fn of listeners) fn();
}

/** Saved post ids, newest first. Same array until it changes (useSyncExternalStore). */
export function getSaved(): string[] {
  cache ??= read();
  return cache;
}

export const getSavedServer = () => EMPTY;

export function isSaved(id: string): boolean {
  return getSaved().includes(id);
}

export function toggleSaved(id: string): boolean {
  const ids = getSaved();
  const saved = !ids.includes(id);
  write(saved ? [id, ...ids] : ids.filter((x) => x !== id));
  return saved;
}

/** Drop posts that no longer exist (deleted or hidden). */
export function removeSaved(gone: string[]): void {
  if (gone.length === 0) return;
  const drop = new Set(gone);
  write(getSaved().filter((id) => !drop.has(id)));
}

export function subscribeSaved(fn: () => void): () => void {
  listeners.add(fn);
  // Another tab saved or unsaved something.
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      cache = read();
      fn();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(fn);
    window.removeEventListener("storage", onStorage);
  };
}
