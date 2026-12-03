import { useState } from "react";
import { Download, Share, Smartphone, X } from "lucide-react";
import { dismissInstallBanner, installBannerDismissed, promptInstall, useInstallPrompt } from "../lib/pwa";

export function InstallButton({ className = "" }: { className?: string }) {
  const { canInstall } = useInstallPrompt();
  if (!canInstall) return null;
  return (
    <button
      type="button"
      onClick={() => void promptInstall()}
      className={className || "rounded-full border border-white/[0.09] bg-white/[0.04] p-2.5 text-silver transition hover:border-white/20 hover:text-white"}
      aria-label="Install Playbeat app"
      title="Install Playbeat app"
    >
      <Download size={16} />
    </button>
  );
}

export function InstallBanner() {
  const { canInstall, installed, ios } = useInstallPrompt();
  const [dismissed, setDismissed] = useState(installBannerDismissed);
  const [showIosHelp, setShowIosHelp] = useState(false);
  const [busy, setBusy] = useState(false);

  if (installed || dismissed || (!canInstall && !ios)) return null;

  const close = () => {
    dismissInstallBanner();
    setDismissed(true);
  };

  const install = async () => {
    if (ios) {
      setShowIosHelp(true);
      return;
    }
    setBusy(true);
    const outcome = await promptInstall();
    setBusy(false);
    if (outcome === "accepted") close();
  };

  return (
    <div className="fixed inset-x-3 bottom-3 z-40 mx-auto max-w-md animate-fadeUp md:inset-x-auto md:left-6 md:bottom-6">
      <div className="relative flex items-center gap-3.5 rounded-2xl border border-white/[0.12] bg-navy/95 p-3.5 pr-11 shadow-card backdrop-blur-2xl">
        <img src="/icons/icon-192.png" alt="" className="h-11 w-11 shrink-0 rounded-xl" />
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-bold text-white">Install the Playbeat app</p>
          <p className="mt-0.5 text-[11px] leading-relaxed text-silver-dim">
            {showIosHelp ? "Tap the Share button, then choose “Add to Home Screen”." : "Standalone window, home-screen icon and a cached app shell."}
          </p>
        </div>
        {showIosHelp ? (
          <Share size={18} className="shrink-0 text-electric-blue" aria-hidden="true" />
        ) : (
          <button type="button" onClick={() => void install()} disabled={busy} className="btn-primary shrink-0 !px-3.5 !py-2 !text-[11px] disabled:opacity-60">
            {busy ? "Opening…" : ios ? "How" : "Install"}
          </button>
        )}
        <button type="button" onClick={close} className="absolute right-2 top-2 rounded-full p-1.5 text-silver-dim transition hover:bg-white/10 hover:text-white" aria-label="Dismiss install prompt">
          <X size={14} />
        </button>
      </div>
    </div>
  );
}

export function InstallCard() {
  const { canInstall, installed, ios } = useInstallPrompt();

  return (
    <div className="glass rounded-2xl p-5">
      <div className="flex items-center gap-2 text-white">
        <Smartphone size={17} className="text-electric-blue" />
        <h3 className="font-display text-sm font-bold">Playbeat app</h3>
      </div>
      <p className="mt-2 text-xs leading-relaxed text-silver-dim">
        {installed
          ? "Installed. Launch Playbeat from your home screen or dock for a full-screen, app-style experience."
          : ios
            ? "On iPhone or iPad: open the Share menu in Safari, then choose “Add to Home Screen”."
            : canInstall
              ? "Install the standalone app. It opens in its own window and keeps the interface cached for faster launches."
              : "Open this site in Chrome, Edge or Safari to install it as a standalone app."}
      </p>
      {canInstall && !installed && (
        <button type="button" onClick={() => void promptInstall()} className="btn-ghost mt-4 w-full justify-center !py-2 !text-xs">
          <Download size={14} /> Install app
        </button>
      )}
    </div>
  );
}
