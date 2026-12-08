"use client";

import { useEffect, useState } from "react";
import { CloseIcon } from "./icons";

const DISMISSED_KEY = "aratalk:install-dismissed";

// Chrome/Android's install event (not in the standard DOM types).
type InstallEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

function dismissed(): boolean {
  try {
    return localStorage.getItem(DISMISSED_KEY) !== null;
  } catch {
    return false;
  }
}

function remember() {
  try {
    localStorage.setItem(DISMISSED_KEY, String(Date.now()));
  } catch {
    // Storage blocked: it just won't be remembered.
  }
}

/**
 * A small "Install AraTalk" card, only when the browser offers installing
 * (Android Chrome and similar). Shown at most until it's dismissed or used;
 * then never again on this device.
 */
export function InstallPrompt() {
  const [event, setEvent] = useState<InstallEvent | null>(null);

  useEffect(() => {
    if (dismissed() || window.matchMedia("(display-mode: standalone)").matches) return;
    const onPrompt = (e: Event) => {
      e.preventDefault(); // we show our own, quieter prompt
      setEvent(e as InstallEvent);
    };
    const onInstalled = () => {
      remember();
      setEvent(null);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (!event) return null;

  const close = () => {
    remember();
    setEvent(null);
  };

  return (
    <div
      role="dialog"
      aria-label="Install AraTalk"
      className="animate-slide-up fixed inset-x-3 bottom-3 z-40 mx-auto flex max-w-md items-center gap-3 rounded-card border border-line bg-card p-3 pl-4 shadow-card-hover"
    >
      <div className="min-w-0 flex-1">
        <p className="font-serif text-lg leading-tight font-medium text-navy">Install AraTalk</p>
        <p className="text-sm text-ink-soft">Open it from your home screen, like an app.</p>
      </div>
      <button
        type="button"
        onClick={async () => {
          await event.prompt();
          await event.userChoice;
          close();
        }}
        className="btn-stack min-h-11 shrink-0 rounded-lg bg-primary px-4 text-sm font-semibold text-on-primary hover:bg-primary-hover"
      >
        Install
      </button>
      <button
        type="button"
        onClick={close}
        aria-label="Not now"
        className="grid size-11 shrink-0 place-items-center rounded-full text-ink-soft transition hover:bg-paper hover:text-navy"
      >
        <CloseIcon size={18} />
      </button>
    </div>
  );
}
