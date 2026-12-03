import { Check, Download, Monitor, RefreshCw, Share, Smartphone, WifiOff } from "lucide-react";
import { promptInstall, useInstallPrompt } from "../lib/pwa";

const platforms = [
  { icon: Monitor, title: "Windows & macOS", body: "Open Playbeat in Chrome or Edge, then use the install icon in the address bar (or the Install button above). It opens in its own window without browser tabs." },
  { icon: Smartphone, title: "Android", body: "Open Playbeat in Chrome and choose “Install app” from the menu. The icon is added to your home screen and launches full screen." },
  { icon: Share, title: "iPhone & iPad", body: "Open Playbeat in Safari, tap Share, then “Add to Home Screen”. The installed app runs full screen like a native application." },
];

export default function GetAppPage() {
  const { canInstall, installed, ios } = useInstallPrompt();

  return (
    <div className="mx-auto max-w-5xl px-4 pb-16 pt-28 md:px-8 md:pt-32">
      <div className="text-center">
        <span className="badge !border-electric-blue/30 text-electric-blue">PLAYBEAT APP</span>
        <h1 className="mt-5 font-display text-3xl font-extrabold text-white md:text-5xl">One app. Every screen.</h1>
        <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-silver-dim">
          Install Playbeat as a standalone app from your browser. No app store, no download queue, and updates arrive automatically.
        </p>
        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          {installed ? (
            <span className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-400/10 px-6 py-3 text-sm font-bold text-emerald-300"><Check size={17} /> App installed</span>
          ) : canInstall ? (
            <button type="button" onClick={() => void promptInstall()} className="btn-primary !px-7 !py-3"><Download size={17} /> Install Playbeat app</button>
          ) : ios ? (
            <span className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-6 py-3 text-sm font-semibold text-white"><Share size={16} className="text-electric-blue" /> Share → Add to Home Screen</span>
          ) : (
            <span className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-6 py-3 text-sm font-semibold text-silver">Open in Chrome, Edge or Safari to install</span>
          )}
          <a href="/" className="btn-ghost !px-6 !py-3">Continue watching</a>
        </div>
        {installed && <p className="mt-3 text-[11px] text-silver-dim">This page is running inside the installed app.</p>}
      </div>

      <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { icon: Download, title: "Standalone window", body: "Launches from your dock, taskbar or home screen without browser chrome." },
          { icon: WifiOff, title: "Cached shell", body: "The interface and recently viewed pages stay available when the connection drops." },
          { icon: RefreshCw, title: "Always current", body: "The service worker picks up new releases on the next launch — no manual updates." },
          { icon: Smartphone, title: "Any device", body: "The same account, watchlist and progress on desktop, tablet and phone." },
        ].map((feature) => (
          <div key={feature.title} className="glass rounded-2xl p-5">
            <feature.icon size={19} className="text-electric-blue" />
            <h2 className="mt-3 text-sm font-bold text-white">{feature.title}</h2>
            <p className="mt-1.5 text-[11px] leading-relaxed text-silver-dim">{feature.body}</p>
          </div>
        ))}
      </div>

      <div className="mt-12">
        <h2 className="section-title mb-5"><span className="h-6 w-1 rounded-full bg-gradient-to-b from-electric-blue to-electric-red" /> How to install</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {platforms.map((platform, index) => (
            <div key={platform.title} className="glass rounded-2xl p-5">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-electric-blue/10 text-electric-blue"><platform.icon size={17} /></span>
                <div>
                  <p className="text-[9px] font-bold uppercase tracking-widest text-silver-dim">Step {index + 1}</p>
                  <h3 className="text-sm font-bold text-white">{platform.title}</h3>
                </div>
              </div>
              <p className="mt-3 text-[11px] leading-relaxed text-silver-dim">{platform.body}</p>
            </div>
          ))}
        </div>
        <p className="mt-6 text-center text-[11px] leading-relaxed text-silver-dim">
          Live sports, live TV and account features need an internet connection. Downloaded metadata and the app shell remain available offline.
        </p>
      </div>
    </div>
  );
}
