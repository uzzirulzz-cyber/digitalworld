import { useEffect, useRef, useState } from "react";
import { Radio, Tv } from "lucide-react";
import { api } from "../lib/api";

type BroadcastConfig =
  | { enabled: false }
  | { enabled: true; hlsUrl: string; validUntil: string; adsAuthorized: boolean };

function LicensedPlayer({ source }: { source: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const element = video.current;
    if (!element) return;
    let cancelled = false;
    let destroy: (() => void) | undefined;
    const fail = () => {
      if (!cancelled) setError("The licensed stream is unavailable on this device or in this region.");
    };
    element.addEventListener("error", fail);
    if (element.canPlayType("application/vnd.apple.mpegurl")) {
      element.src = source;
    } else {
      void import("hls.js").then(({ default: Hls }) => {
        if (cancelled) return;
        if (!Hls.isSupported()) { fail(); return; }
        const player = new Hls({ enableWorker: true, lowLatencyMode: true, backBufferLength: 30 });
        destroy = () => player.destroy();
        player.on(Hls.Events.ERROR, (_event, data) => { if (data.fatal) fail(); });
        player.loadSource(source);
        player.attachMedia(element);
      }).catch(fail);
    }

    return () => {
      cancelled = true;
      destroy?.();
      element.removeEventListener("error", fail);
      element.pause();
      element.removeAttribute("src");
      element.load();
    };
  }, [source]);

  return (
    <div className="overflow-hidden rounded-2xl border border-white/10 bg-black">
      <video ref={video} className="aspect-video w-full bg-black" controls playsInline preload="metadata" aria-label="Licensed live broadcast" />
      {error && <p role="alert" className="border-t border-white/10 px-4 py-3 text-sm text-rose-300">{error}</p>}
    </div>
  );
}

export default function ExclusiveBroadcastPage() {
  const [config, setConfig] = useState<BroadcastConfig>({ enabled: false });
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState("");

  useEffect(() => {
    let cancelled = false;
    const check = async () => {
      try {
        const result = await api<BroadcastConfig>("/exclusive-broadcast", { cache: "no-store" });
        if (cancelled) return;
        const valid = result.enabled && Date.parse(result.validUntil) > Date.now();
        setConfig(valid ? result : { enabled: false });
        setStatus("");
      } catch {
        if (!cancelled) {
          setConfig({ enabled: false });
          setStatus("Broadcast status is temporarily unavailable.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void check();
    const interval = window.setInterval(() => { void check(); }, 30_000);
    return () => { cancelled = true; window.clearInterval(interval); };
  }, []);

  useEffect(() => {
    if (!config.enabled) return;
    // Stop locally at expiry even if the status refresh has not run yet.
    const remaining = Math.max(0, Date.parse(config.validUntil) - Date.now());
    const id = window.setTimeout(() => {
      if (Date.parse(config.validUntil) <= Date.now()) setConfig({ enabled: false });
    }, Math.min(remaining, 2_147_483_647));
    return () => window.clearTimeout(id);
  }, [config]);

  return (
    <div className="mx-auto max-w-[1280px] px-4 pb-16 pt-24 md:px-8 md:pt-28">
      <header className="mb-6">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-electric-blue/25 bg-electric-blue/10 text-electric-blue"><Radio size={24} /></div>
          <div>
            <h1 className="font-display text-3xl font-extrabold text-white md:text-4xl">Exclusive broadcast</h1>
            <p className="mt-1 text-xs text-silver-dim">PlayBeat Digital World · Single-channel live television</p>
          </div>
        </div>
      </header>

      <section className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_280px]">
        <div className="min-w-0">
          {config.enabled ? (
            <LicensedPlayer key={config.hlsUrl} source={config.hlsUrl} />
          ) : (
            <div className="glass flex aspect-video flex-col items-center justify-center gap-4 rounded-2xl border border-white/10 bg-black/50 p-8 text-center" role="status">
              <Tv size={44} className="text-silver-dim" aria-hidden />
              <p className="font-display text-lg font-semibold text-white">{loading ? "Checking broadcast availability…" : "Broadcast not available"}</p>
              <p className="max-w-md text-sm text-silver-dim">{status || "This channel will appear here when an authorized playback feed is configured."}</p>
            </div>
          )}
          <p className="mt-4 text-xs text-silver-dim">Playback stays on PlayBeat. This page does not record or distribute copies of the stream.</p>
        </div>
        {config.enabled && config.adsAuthorized && (
          <aside aria-label="Reserved advertising placements" className="space-y-4">
            <div id="pb-exclusive-adsterra-side" data-ad-provider="adsterra" className="glass min-h-32 rounded-xl border border-white/10 p-4 text-center text-xs text-silver-dim">Reserved advertising space</div>
            <div id="pb-exclusive-monetag-side" data-ad-provider="monetag" className="glass min-h-32 rounded-xl border border-white/10 p-4 text-center text-xs text-silver-dim">Reserved advertising space</div>
          </aside>
        )}
      </section>
    </div>
  );
}
