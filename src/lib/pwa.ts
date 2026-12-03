import { useSyncExternalStore } from "react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

export interface InstallSnapshot {
  canInstall: boolean;
  installed: boolean;
  ios: boolean;
}

const standalone = () =>
  window.matchMedia("(display-mode: standalone)").matches ||
  window.matchMedia("(display-mode: window-controls-overlay)").matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) && !/crios|fxios/i.test(navigator.userAgent);

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let snapshot: InstallSnapshot = {
  canInstall: false,
  installed: typeof window !== "undefined" && standalone(),
  ios: typeof window !== "undefined" && isIos(),
};

const listeners = new Set<() => void>();

function publish(patch: Partial<InstallSnapshot>) {
  snapshot = { ...snapshot, ...patch };
  listeners.forEach((listener) => listener());
}

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
    publish({ canInstall: true, installed: false });
  });
  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    publish({ canInstall: false, installed: true });
  });
  window.matchMedia("(display-mode: standalone)").addEventListener("change", () => publish({ installed: standalone() }));
}

export async function promptInstall(): Promise<"accepted" | "dismissed" | "unavailable" | "manual"> {
  if (snapshot.ios) return "manual";
  if (!deferredPrompt) return "unavailable";
  const prompt = deferredPrompt;
  deferredPrompt = null;
  try {
    await prompt.prompt();
    const choice = await prompt.userChoice;
    publish({ canInstall: false });
    return choice.outcome;
  } catch {
    publish({ canInstall: false });
    return "unavailable";
  }
}

export function useInstallPrompt() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => snapshot,
    () => snapshot,
  );
}

const DISMISS_KEY = "playbeat:install-banner-dismissed";

export function installBannerDismissed() {
  try {
    return localStorage.getItem(DISMISS_KEY) === "1";
  } catch {
    return false;
  }
}

export function dismissInstallBanner() {
  try {
    localStorage.setItem(DISMISS_KEY, "1");
  } catch {
    /* storage can be blocked in private mode */
  }
}

export function registerServiceWorker() {
  if (!("serviceWorker" in navigator) || !import.meta.env.PROD) return;
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {
      /* installability is optional; the site still works without it */
    });
  });
}
