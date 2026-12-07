"use client";

import { useEffect } from "react";

/**
 * Remembers the browser's install prompt so Settings can offer an "Install app" button.
 * The service worker itself is registered automatically by @serwist/next in production builds.
 */
export function RegisterSW() {
  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      (window as unknown as { __installPrompt?: Event }).__installPrompt = e;
      window.dispatchEvent(new Event("install-available"));
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);
  return null;
}
