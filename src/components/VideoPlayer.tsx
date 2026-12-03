import { useCallback, useEffect, useRef, useState } from "react";
import type Hls from "hls.js";
import type { MediaPlayerClass } from "dashjs";
import {
  AudioLines, Check, ChevronRight, Gauge, LoaderCircle, Maximize, Minimize,
  Pause, PictureInPicture2, Play, RotateCcw, Settings2, SkipForward, Subtitles, Volume2, VolumeX,
} from "lucide-react";
import { api } from "../lib/api";

interface Subtitle { language: string; label: string; url: string }
interface Props {
  type: "media" | "channel" | "event";
  slug: string;
  episodeKey?: string;
  trailer?: boolean;
  title: string;
  subtitle?: string;
  posterUrl?: string;
  subtitles?: Subtitle[];
  intro?: { start: number; end: number };
  recapEnd?: number;
  initialTime?: number;
  live?: boolean;
  onProgress?: (seconds: number, duration: number, percent: number) => void;
  onNext?: () => void;
  nextLabel?: string;
  autoNext?: boolean;
}

const speeds = [0.5, 0.75, 1, 1.25, 1.5, 2];
const clock = (seconds: number) => {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = Math.floor(seconds % 60);
  return hours ? `${hours}:${String(minutes).padStart(2, "0")}:${String(rest).padStart(2, "0")}` : `${minutes}:${String(rest).padStart(2, "0")}`;
};

export default function VideoPlayer({ type, slug, episodeKey, trailer = false, title, subtitle, posterUrl, subtitles = [], intro, recapEnd = 0, initialTime = 0, live = false, onProgress, onNext, nextLabel, autoNext = true }: Props) {
  const video = useRef<HTMLVideoElement>(null);
  const shell = useRef<HTMLDivElement>(null);
  const hlsRef = useRef<Hls | null>(null);
  const dashRef = useRef<MediaPlayerClass | null>(null);
  const resumeApplied = useRef(false);
  const lastReport = useRef(0);
  const hideTimer = useRef<number>();
  const nextTimer = useRef<number>();

  const [source, setSource] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [isDemo, setIsDemo] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [controls, setControls] = useState(true);
  const [menu, setMenu] = useState<"quality" | "speed" | "audio" | "subtitles" | null>(null);
  const [levels, setLevels] = useState<{ index: number; label: string }[]>([]);
  const [quality, setQuality] = useState(-1);
  const [audioTracks, setAudioTracks] = useState<{ index: number; label: string }[]>([]);
  const [audioTrack, setAudioTrack] = useState(-1);
  const [subtitleTrack, setSubtitleTrack] = useState(-1);
  const [speed, setSpeed] = useState(1);
  const [ended, setEnded] = useState(false);
  const [nextCount, setNextCount] = useState(8);

  const showControls = useCallback(() => {
    setControls(true);
    window.clearTimeout(hideTimer.current);
    if (playing) hideTimer.current = window.setTimeout(() => setControls(false), 3200);
  }, [playing]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    setSource("");
    resumeApplied.current = false;
    api<{ url: string; isDemo: boolean }>("/playback/session", {
      method: "POST", body: JSON.stringify({ type, slug, episodeKey, trailer }),
    }).then((data) => {
      if (active) { setSource(data.url); setIsDemo(data.isDemo); }
    }).catch((reason: Error) => { if (active) { setError(reason.message); setLoading(false); } });
    return () => { active = false; };
  }, [type, slug, episodeKey, trailer]);

  useEffect(() => {
    const element = video.current;
    if (!element || !source) return;
    let cancelled = false;
    hlsRef.current?.destroy();
    hlsRef.current = null;
    dashRef.current?.reset();
    dashRef.current = null;
    setLevels([]);
    setQuality(-1);
    setAudioTracks([]);
    setAudioTrack(-1);

    const start = () => {
      if (cancelled) return;
      const saved = Number(localStorage.getItem(`pb-position:${slug}:${episodeKey ?? ""}`) ?? 0);
      const resume = initialTime || saved;
      if (!live && resume > 5 && resume < (element.duration || Number.MAX_SAFE_INTEGER) - 10) {
        try { element.currentTime = resume; } catch { /* media metadata may still be loading */ }
      }
      resumeApplied.current = true;
      element.play().catch(() => undefined);
    };

    const onLoaded = () => { setDuration(element.duration || 0); if (!resumeApplied.current) start(); setLoading(false); };
    const onTime = () => {
      setCurrent(element.currentTime);
      setDuration(element.duration || 0);
      if (!live) localStorage.setItem(`pb-position:${slug}:${episodeKey ?? ""}`, String(element.currentTime));
      if (onProgress && element.duration > 0 && Date.now() - lastReport.current > 10000) {
        lastReport.current = Date.now();
        onProgress(element.currentTime, element.duration, Math.min(100, (element.currentTime / element.duration) * 100));
      }
    };
    const onError = () => { setError("This stream could not be played. The source may be offline or unavailable in your region."); setLoading(false); };
    const onEnd = () => {
      setEnded(true);
      if (onProgress && element.duration) onProgress(element.duration, element.duration, 100);
    };
    element.addEventListener("loadedmetadata", onLoaded);
    element.addEventListener("timeupdate", onTime);
    element.addEventListener("error", onError);
    element.addEventListener("ended", onEnd);

    const cleanUrl = source.split("?")[0].toLowerCase();
    if (cleanUrl.endsWith(".m3u8")) {
      void import("hls.js").then(({ default: HlsModule }) => {
        if (cancelled) return;
        if (HlsModule.isSupported()) {
          const hls = new HlsModule({ enableWorker: true, lowLatencyMode: live, backBufferLength: 60 });
          hlsRef.current = hls;
          hls.loadSource(source);
          hls.attachMedia(element);
          hls.on(HlsModule.Events.MANIFEST_PARSED, () => {
            setLoading(false);
            setLevels(hls.levels.map((level, index) => ({ index, label: level.height ? `${level.height}p` : `${Math.round((level.bitrate ?? 0) / 1000)} kbps` })));
          });
          hls.on(HlsModule.Events.LEVEL_SWITCHED, (_event, data) => { if (hls.autoLevelEnabled) setQuality(-1); if (data.level >= 0) setQuality(hls.autoLevelEnabled ? -1 : data.level); });
          hls.on(HlsModule.Events.AUDIO_TRACKS_UPDATED, () => setAudioTracks(hls.audioTracks.map((track, index) => ({ index, label: track.name || track.lang || `Audio ${index + 1}` }))));
          hls.on(HlsModule.Events.SUBTITLE_TRACKS_UPDATED, () => { if (hls.subtitleTracks.length) setSubtitleTrack(-1); });
          hls.on(HlsModule.Events.ERROR, (_event, data) => {
            if (!data.fatal) return;
            if (data.type === HlsModule.ErrorTypes.NETWORK_ERROR) hls.startLoad();
            else if (data.type === HlsModule.ErrorTypes.MEDIA_ERROR) hls.recoverMediaError();
            else setError("Adaptive streaming stopped unexpectedly. Try another title or reload the player.");
          });
        } else if (element.canPlayType("application/vnd.apple.mpegurl")) {
          element.src = source;
        } else {
          setError("Your browser does not support HLS playback.");
        }
      }).catch(() => setError("The adaptive playback engine could not be loaded."));
    } else if (cleanUrl.endsWith(".mpd")) {
      void import("dashjs").then(({ default: dashjs }) => {
        if (cancelled) return;
        const player = dashjs.MediaPlayer().create();
        dashRef.current = player;
        player.initialize(element, source, true);
        player.on("streamInitialized", () => setLoading(false));
        player.on("error", () => { setError("The DASH stream could not be loaded."); setLoading(false); });
      }).catch(() => setError("The DASH playback engine could not be loaded."));
    } else {
      element.src = source;
    }

    return () => {
      cancelled = true;
      element.removeEventListener("loadedmetadata", onLoaded);
      element.removeEventListener("timeupdate", onTime);
      element.removeEventListener("error", onError);
      element.removeEventListener("ended", onEnd);
      hlsRef.current?.destroy();
      hlsRef.current = null;
      dashRef.current?.reset();
      dashRef.current = null;
    };
  }, [source, slug, episodeKey, initialTime, live, onProgress]);

  useEffect(() => {
    const onFullscreen = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFullscreen);
    return () => document.removeEventListener("fullscreenchange", onFullscreen);
  }, []);

  useEffect(() => {
    if (!ended || !onNext || !autoNext) return;
    setNextCount(8);
    const interval = window.setInterval(() => setNextCount((value) => {
      if (value <= 1) { window.clearInterval(interval); onNext(); return 0; }
      return value - 1;
    }), 1000);
    nextTimer.current = interval;
    return () => window.clearInterval(interval);
  }, [ended, onNext, autoNext]);

  useEffect(() => { showControls(); return () => { window.clearTimeout(hideTimer.current); window.clearTimeout(nextTimer.current); }; }, [showControls]);

  const toggle = useCallback(() => {
    const element = video.current;
    if (!element) return;
    if (element.paused) element.play().catch(() => setError("Playback was blocked by the browser. Press play again."));
    else element.pause();
  }, []);

  const setLevel = (index: number) => {
    setQuality(index);
    if (hlsRef.current) hlsRef.current.currentLevel = index;
    if (dashRef.current && index >= 0) dashRef.current.setQualityFor("video", index);
    setMenu(null);
  };

  const setAudio = (index: number) => {
    if (hlsRef.current) hlsRef.current.audioTrack = index;
    setAudioTrack(index);
    setMenu(null);
  };

  const chooseSubtitle = (index: number) => {
    if (hlsRef.current) hlsRef.current.subtitleTrack = index;
    else {
      const tracks = video.current?.textTracks;
      if (tracks) [...tracks].forEach((track, trackIndex) => { track.mode = trackIndex === index ? "showing" : "disabled"; });
    }
    setSubtitleTrack(index);
    setMenu(null);
  };

  const changeSpeed = (value: number) => {
    if (video.current) video.current.playbackRate = value;
    setSpeed(value);
    setMenu(null);
  };

  const setPlayerVolume = (value: number) => {
    if (video.current) { video.current.volume = value; video.current.muted = value === 0; }
    setVolume(value); setMuted(value === 0);
  };

  const toggleMute = () => {
    if (!video.current) return;
    video.current.muted = !video.current.muted;
    setMuted(video.current.muted);
  };

  const toggleFullscreen = async () => {
    if (!shell.current) return;
    if (document.fullscreenElement) await document.exitFullscreen();
    else await shell.current.requestFullscreen().catch(() => setError("Fullscreen is not available in this browser."));
  };

  const togglePip = async () => {
    if (!video.current) return;
    try {
      if (document.pictureInPictureElement) await document.exitPictureInPicture();
      else await video.current.requestPictureInPicture();
    } catch { setError("Picture-in-picture is not supported for this stream."); }
  };

  const skip = (seconds: number) => { if (video.current) video.current.currentTime = seconds; };
  const inIntro = intro && intro.end > intro.start && current >= intro.start && current < intro.end;
  const inRecap = recapEnd > 0 && current < recapEnd;
  const progress = duration ? (current / duration) * 100 : 0;
  const hasSubtitleTracks = subtitles.some((track) => track.url) || video.current?.textTracks?.length;
  const menuButton = "flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs text-silver hover:bg-white/[0.08] hover:text-white";

  return (
    <div ref={shell} onMouseMove={showControls} onMouseLeave={() => playing && setControls(false)} onDoubleClick={toggleFullscreen}
      className={`group relative aspect-video w-full overflow-hidden rounded-2xl border border-white/[0.09] bg-black shadow-card ${fullscreen ? "rounded-none" : ""}`}>
      <video ref={video} poster={posterUrl} playsInline muted={muted} onClick={toggle} onPlay={() => { setPlaying(true); setEnded(false); }} onPause={() => { setPlaying(false); setControls(true); }}
        className="h-full w-full object-contain" crossOrigin="anonymous">
        {subtitles.filter((track) => track.url).map((track) => <track key={track.language} kind="subtitles" src={track.url} srcLang={track.language} label={track.label} />)}
      </video>

      {(loading || !source) && !error && <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-black/70"><LoaderCircle size={34} className="animate-spin text-electric-blue" /><p className="text-xs text-silver-dim">Preparing secure playback...</p></div>}

      {error && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/85 px-6 text-center">
          <div className="rounded-full border border-electric-red/30 bg-electric-red/10 p-3"><Play size={20} className="text-electric-red" /></div>
          <p className="mt-4 max-w-md text-sm text-silver">{error}</p>
          <button onClick={() => { setError(""); setLoading(true); setSource(""); }} className="btn-ghost mt-5"><RotateCcw size={14} />Reload player</button>
          {error.toLowerCase().includes("plan") && <a href="/plans" className="mt-3 text-xs font-semibold text-electric-blue hover:underline">Compare membership plans</a>}
          {error.toLowerCase().includes("sign in") && <a href="/auth" className="mt-3 text-xs font-semibold text-electric-blue hover:underline">Sign in</a>}
        </div>
      )}

      {!loading && !error && !playing && !ended && (
        <button onClick={toggle} className="absolute inset-0 flex items-center justify-center bg-black/20" aria-label="Play"><span className="flex h-16 w-16 items-center justify-center rounded-full border border-white/30 bg-black/40 backdrop-blur-md transition hover:scale-105 hover:bg-electric-blue/30"><Play size={28} fill="white" className="ml-1 text-white" /></span></button>
      )}

      <div className={`absolute inset-x-0 top-0 flex items-start justify-between bg-gradient-to-b from-black/80 to-transparent p-4 pb-12 transition-opacity md:p-5 ${controls ? "opacity-100" : "opacity-0"}`}>
        <div><p className="font-display text-sm font-bold text-white md:text-base">{title}</p>{subtitle && <p className="mt-0.5 text-[11px] text-white/60">{subtitle}</p>}</div>
        <div className="flex items-center gap-2">{isDemo && <span className="badge !border-amber-400/30 !bg-black/50 text-amber-300">DEMO STREAM</span>}{live && <span className="badge !border-electric-red/40 !bg-electric-red/20 text-electric-red"><span className="h-1.5 w-1.5 animate-pulseDot rounded-full bg-electric-red" />LIVE</span>}</div>
      </div>

      {inIntro && <button onClick={() => skip(intro!.end)} className="absolute bottom-24 right-5 rounded-lg border border-white/35 bg-black/70 px-4 py-2 text-xs font-bold text-white backdrop-blur hover:bg-white hover:text-black">Skip intro <ChevronRight size={13} className="inline" /></button>}
      {inRecap && <button onClick={() => skip(recapEnd)} className="absolute bottom-24 left-5 rounded-lg border border-white/35 bg-black/70 px-4 py-2 text-xs font-bold text-white backdrop-blur hover:bg-white hover:text-black">Skip recap <ChevronRight size={13} className="inline" /></button>}

      {ended && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 px-6 text-center">
          <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-electric-blue">Playback complete</p>
          {onNext && nextLabel ? <><h3 className="mt-2 font-display text-xl font-bold text-white">Up next: {nextLabel}</h3>{autoNext && <p className="mt-1 text-xs text-silver-dim">Starting in {nextCount}s</p>}<button onClick={onNext} className="btn-primary mt-5"><SkipForward size={16} />Play next episode</button></> : <button onClick={() => { if (video.current) { video.current.currentTime = 0; void video.current.play(); } }} className="btn-ghost mt-5"><RotateCcw size={15} />Watch again</button>}
        </div>
      )}

      <div className={`absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/70 to-transparent px-3 pb-3 pt-14 transition-opacity md:px-4 ${controls && !error ? "opacity-100" : "pointer-events-none opacity-0"}`}>
        {!live && <input aria-label="Playback position" type="range" min={0} max={duration || 0} step={0.1} value={current} onChange={(event) => skip(Number(event.target.value))} className="h-1 w-full cursor-pointer accent-electric-blue" style={{ background: `linear-gradient(to right, #38bdf8 ${progress}%, rgba(255,255,255,.22) ${progress}%)` }} />}
        <div className="mt-2 flex items-center gap-1.5 text-white md:gap-2.5">
          <button onClick={toggle} aria-label={playing ? "Pause" : "Play"} className="rounded-lg p-2 hover:bg-white/10">{playing ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}</button>
          {!live && <button onClick={() => skip(Math.max(0, current - 10))} aria-label="Rewind 10 seconds" className="hidden rounded-lg p-2 hover:bg-white/10 sm:block"><RotateCcw size={16} /></button>}
          {onNext && !live && <button onClick={onNext} aria-label="Next episode" className="hidden rounded-lg p-2 hover:bg-white/10 sm:block"><SkipForward size={17} /></button>}
          <div className="group/volume flex items-center gap-1">
            <button onClick={toggleMute} aria-label={muted ? "Unmute" : "Mute"} className="rounded-lg p-2 hover:bg-white/10">{muted || volume === 0 ? <VolumeX size={17} /> : <Volume2 size={17} />}</button>
            <input aria-label="Volume" type="range" min={0} max={1} step={0.05} value={muted ? 0 : volume} onChange={(event) => setPlayerVolume(Number(event.target.value))} className="hidden h-1 w-16 cursor-pointer accent-white md:block" />
          </div>
          <span className="ml-1 text-[10px] font-medium tabular-nums text-white/75">{live ? <span className="flex items-center gap-1.5"><span className="h-1.5 w-1.5 animate-pulseDot rounded-full bg-electric-red" />LIVE</span> : <>{clock(current)} / {clock(duration)}</>}</span>
          <div className="ml-auto flex items-center gap-0.5">
            <div className="relative">
              <button onClick={() => setMenu(menu === "quality" ? null : "quality")} aria-label="Video quality" className="flex items-center gap-1 rounded-lg p-2 text-[10px] hover:bg-white/10"><Settings2 size={16} /><span className="hidden sm:inline">{quality < 0 ? "Auto" : levels.find((level) => level.index === quality)?.label}</span></button>
              {menu === "quality" && <Menu title="Video quality">{<><button onClick={() => setLevel(-1)} className={menuButton}><span>Auto</span>{quality === -1 && <Check size={13} className="text-electric-blue" />}</button>{levels.map((level) => <button key={level.index} onClick={() => setLevel(level.index)} className={menuButton}><span>{level.label}</span>{quality === level.index && <Check size={13} className="text-electric-blue" />}</button>)}</>}</Menu>}
            </div>
            <div className="relative">
              <button onClick={() => setMenu(menu === "speed" ? null : "speed")} aria-label="Playback speed" className="flex items-center gap-1 rounded-lg p-2 text-[10px] hover:bg-white/10"><Gauge size={16} /><span className="hidden sm:inline">{speed}×</span></button>
              {menu === "speed" && <Menu title="Playback speed">{speeds.map((value) => <button key={value} onClick={() => changeSpeed(value)} className={menuButton}><span>{value === 1 ? "Normal" : `${value}×`}</span>{speed === value && <Check size={13} className="text-electric-blue" />}</button>)}</Menu>}
            </div>
            {(audioTracks.length > 0 || subtitles.length > 0) && <div className="relative">
              <button onClick={() => setMenu(menu === "audio" ? null : "audio")} aria-label="Audio tracks" className="rounded-lg p-2 hover:bg-white/10"><AudioLines size={17} /></button>
              {menu === "audio" && <Menu title="Audio">{audioTracks.length === 0 && <p className="px-3 py-2 text-[10px] text-silver-dim">Original audio only</p>}{audioTracks.map((track) => <button key={track.index} onClick={() => setAudio(track.index)} className={menuButton}><span>{track.label}</span>{audioTrack === track.index && <Check size={13} className="text-electric-blue" />}</button>)}</Menu>}
            </div>}
            {(hasSubtitleTracks || subtitles.length > 0) && <div className="relative">
              <button onClick={() => setMenu(menu === "subtitles" ? null : "subtitles")} aria-label="Subtitles" className="rounded-lg p-2 hover:bg-white/10"><Subtitles size={17} /></button>
              {menu === "subtitles" && <Menu title="Subtitles"><button onClick={() => chooseSubtitle(-1)} className={menuButton}><span>Off</span>{subtitleTrack === -1 && <Check size={13} className="text-electric-blue" />}</button>{subtitles.filter((track) => track.url).map((track, index) => <button key={track.language} onClick={() => chooseSubtitle(index)} className={menuButton}><span>{track.label}</span>{subtitleTrack === index && <Check size={13} className="text-electric-blue" />}</button>)}</Menu>}
            </div>}
            <button onClick={togglePip} aria-label="Picture in picture" className="hidden rounded-lg p-2 hover:bg-white/10 sm:block"><PictureInPicture2 size={17} /></button>
            <button onClick={toggleFullscreen} aria-label="Fullscreen" className="rounded-lg p-2 hover:bg-white/10">{fullscreen ? <Minimize size={17} /> : <Maximize size={17} />}</button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Menu({ title, children }: { title: string; children: React.ReactNode }) {
  return <div className="absolute bottom-[calc(100%+8px)] right-0 z-30 w-44 rounded-xl border border-white/10 bg-[#07101d]/95 p-1.5 shadow-card backdrop-blur-xl"><p className="px-3 pb-1.5 pt-1 text-[9px] font-bold uppercase tracking-[0.18em] text-silver-dim">{title}</p>{children}</div>;
}
