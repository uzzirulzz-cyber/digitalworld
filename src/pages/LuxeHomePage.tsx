import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Check, ChevronLeft, ChevronRight, Flame, Info, MapPin, Play, Plus, Radio, Sparkles, Star, Trophy, Tv, X,
} from "lucide-react";
import Poster from "../components/Poster";
import VideoPlayer from "../components/VideoPlayer";
import { ErrorState, PageLoader } from "../components/Feedback";
import { useApp } from "../context/AppContext";
import { api, formatDate } from "../lib/api";
import type { Channel, HomeData, Media, Progress, SportEvent } from "../types";

const byTag = (items: Media[], tag: string) => items.filter((item) => item.tags?.includes(tag));

const categoryOrder = ["News", "Sports", "Movies", "Kids", "Entertainment"];

function pickFeaturedChannels(channels: Channel[], limit: number) {
  const pool = channels;
  const used = new Set<string>();
  const chosen: Channel[] = [];
  const take = (channel: Channel) => {
    if (chosen.length >= limit || used.has(channel.slug)) return;
    used.add(channel.slug);
    chosen.push(channel);
  };

  for (const category of categoryOrder) {
    const perCountry = new Set<string>();
    for (const channel of pool) {
      if (channel.category !== category || perCountry.has(channel.country)) continue;
      perCountry.add(channel.country);
      take(channel);
    }
  }
  for (const channel of pool) take(channel);
  return chosen;
}

function useHomeData() {
  const { user } = useApp();
  const [data, setData] = useState<HomeData | null>(null);
  const [progress, setProgress] = useState<Progress[]>([]);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    setError("");
    api<HomeData>("/home").then(setData).catch((reason: Error) => setError(reason.message));
    if (user) api<{ items: Progress[] }>("/user/progress").then((result) => setProgress(result.items)).catch(() => setProgress([]));
    else setProgress([]);
  }, [user, reload]);

  return { data, progress, error, retry: () => setReload((value) => value + 1), user };
}

export default function HomePage() {
  const { data, progress, error, retry } = useHomeData();
  const [activeChannel, setActiveChannel] = useState<Channel | null>(null);

  useEffect(() => {
    if (!activeChannel) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const close = (event: KeyboardEvent) => { if (event.key === "Escape") setActiveChannel(null); };
    window.addEventListener("keydown", close);
    return () => { document.body.style.overflow = previous; window.removeEventListener("keydown", close); };
  }, [activeChannel]);

  if (error) return <ErrorState message={error} retry={retry} />;
  if (!data) return <PageLoader label="Loading your world" />;

  const heroItems = data.banners
    .map((banner) => data.items.find((item) => item.slug === banner.media))
    .filter((item): item is Media => Boolean(item));
  const mostWatched = [...data.items].filter((item) => item.kind === "movie").sort((a, b) => (b.views ?? 0) - (a.views ?? 0) || b.rating - a.rating).slice(0, 12);
  const series = data.items.filter((item) => item.kind === "series");
  const liveSports = data.events.filter((event) => event.status === "LIVE");
  const upcoming = data.events.filter((event) => event.status === "UPCOMING").slice(0, 3);
  const continueItems = progress
    .map((entry) => ({ entry, item: data.items.find((media) => media.slug === entry.media) }))
    .filter((row): row is { entry: Progress; item: Media } => Boolean(row.item))
    .slice(0, 10);
  const iptvChannels = pickFeaturedChannels(data.channels, 8);

  return (
    <div className="bg-[#050811] pb-6">
      <Hero items={heroItems.length ? heroItems : data.items.slice(0, 5)} />

      <div className="relative z-20 mx-auto -mt-10 max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 gap-2.5 rounded-2xl border border-white/[0.08] bg-[#0a1020]/85 p-2.5 shadow-[0_18px_60px_rgba(0,0,0,.55)] backdrop-blur-xl sm:grid-cols-4">
          {[
            { to: "/live-tv", icon: Radio, label: "Live TV", hint: "Free channels", tone: "text-cyan-300" },
            { to: "/movies", icon: Play, label: "Movies", hint: "Cinema collection", tone: "text-amber-300" },
            { to: "/series", icon: Tv, label: "Series", hint: "Binge-ready", tone: "text-violet-300" },
            { to: "/sports", icon: Trophy, label: "Sports", hint: "Live & upcoming", tone: "text-emerald-300" },
          ].map((shortcut) => (
            <Link key={shortcut.to} to={shortcut.to} className="group flex items-center gap-2.5 rounded-xl px-3 py-2.5 transition hover:bg-white/[0.06]">
              <span className={`flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] ${shortcut.tone}`}><shortcut.icon size={16} /></span>
              <span className="min-w-0">
                <span className="block text-xs font-bold text-white group-hover:text-amber-300">{shortcut.label}</span>
                <span className="block truncate text-[10px] text-slate-500">{shortcut.hint}</span>
              </span>
            </Link>
          ))}
        </div>
      </div>

      {continueItems.length > 0 && (
        <section className="mx-auto mt-8 max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeader icon={<Play size={17} />} title="Continue watching" subtitle="Pick up exactly where you left off" />
          <div className="no-scrollbar flex gap-3 overflow-x-auto pb-2">
            {continueItems.map(({ entry, item }) => (
              <Link key={`${item.slug}-${entry.episodeKey ?? ""}`} to={`/watch/${item.kind}/${item.slug}${entry.episodeKey ? `?episode=${entry.episodeKey}` : ""}`} className="group w-[240px] shrink-0 sm:w-[290px]">
                <div className="relative aspect-video overflow-hidden rounded-xl border border-white/[0.08] bg-[#0c1222]">
                  <Poster title={item.title} image={item.backdropUrl ?? item.posterUrl} className="h-full w-full" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 to-transparent" />
                  <span className="absolute inset-0 flex items-center justify-center opacity-0 transition group-hover:opacity-100"><span className="flex h-11 w-11 items-center justify-center rounded-full border border-white/30 bg-white/15 backdrop-blur"><Play size={16} className="ml-0.5 fill-white text-white" /></span></span>
                  <div className="absolute inset-x-2.5 bottom-2 h-1 overflow-hidden rounded-full bg-white/20"><span className="block h-full rounded-full bg-gradient-to-r from-amber-400 to-cyan-400" style={{ width: `${entry.percent}%` }} /></div>
                </div>
                <p className="mt-2 truncate text-xs font-semibold text-white">{item.title}</p>
                <p className="mt-0.5 text-[10px] text-slate-500">{Math.round(entry.percent)}% watched</p>
              </Link>
            ))}
          </div>
        </section>
      )}

      <LiveTVSection channels={iptvChannels} onPlay={setActiveChannel} />

      <MediaRow title="Popular now" subtitle="The titles everyone is watching" items={[...data.items].sort((a, b) => (b.views ?? 0) - (a.views ?? 0)).slice(0, 12)} />
      <MediaRow title="Trending this week" subtitle="Rising fast across the catalogue" items={byTag(data.items, "trending").length ? byTag(data.items, "trending") : mostWatched} accent="gold" />
      <MediaRow title="Most watched movies" subtitle="Feature films ranked by plays" items={mostWatched} />
      <MediaRow title="Popular web series" subtitle="Seasons and episodes ready to binge" items={series} accent="violet" />
      <MediaRow title="New releases" subtitle="Freshly added to the library" items={byTag(data.items, "recent").length ? byTag(data.items, "recent") : data.items.slice(0, 12)} />
      <MediaRow title="Top rated" subtitle="The highest-rated titles on Playbeat" items={[...data.items].sort((a, b) => b.rating - a.rating).slice(0, 12)} />
      <MediaRow title="Playbeat originals" subtitle="Exclusive productions from our studio" items={byTag(data.items, "original")} accent="violet" />

      {(liveSports.length > 0 || upcoming.length > 0) && <SportsSection live={liveSports} upcoming={upcoming} />}

      {activeChannel && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm md:p-6" onMouseDown={(event) => { if (event.target === event.currentTarget) setActiveChannel(null); }}>
          <div className="w-full max-w-5xl overflow-hidden rounded-2xl border border-white/10 bg-[#070d19] shadow-[0_30px_100px_rgba(0,0,0,.7)]">
            <div className="flex items-center justify-between gap-3 border-b border-white/[0.07] px-4 py-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="h-2 w-2 shrink-0 animate-pulseDot rounded-full bg-electric-red" />
                <p className="truncate text-sm font-bold text-white">{activeChannel.name}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <Link to={`/live-tv?channel=${encodeURIComponent(activeChannel.slug)}`} className="hidden text-[11px] font-semibold text-cyan-300 hover:underline sm:block">Open full page</Link>
                <button onClick={() => setActiveChannel(null)} className="rounded-full p-2 text-slate-400 transition hover:bg-white/10 hover:text-white" aria-label="Close player"><X size={17} /></button>
              </div>
            </div>
            <VideoPlayer type="channel" slug={activeChannel.slug} title={activeChannel.name} subtitle={`${activeChannel.category} · ${activeChannel.country} · ${activeChannel.language}`} live />
            <p className="px-4 py-3 text-[10px] leading-relaxed text-slate-500">Source: {activeChannel.source ?? "Free public IPTV"}. Availability varies by region.</p>
          </div>
        </div>
      )}
    </div>
  );
}

function Hero({ items }: { items: Media[] }) {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (items.length < 2) return;
    const timer = window.setInterval(() => setIndex((value) => (value + 1) % items.length), 9000);
    return () => window.clearInterval(timer);
  }, [items.length]);
  if (!items.length) return <div className="h-[58vh]" />;
  const item = items[index];
  const badge = item.tags?.includes("original") ? "PLAYBEAT ORIGINAL" : "FEATURED PREMIERE";

  return (
    <section className="relative h-[78vh] min-h-[560px] max-h-[860px] overflow-hidden">
      {items.map((slide, slideIndex) => (
        <div key={slide.slug} className={`absolute inset-0 transition-opacity duration-1000 ${slideIndex === index ? "opacity-100" : "pointer-events-none opacity-0"}`}>
          <Poster title={slide.title} image={slide.backdropUrl ?? slide.posterUrl} className="h-full w-full" eager={slideIndex === index} />
        </div>
      ))}
      <div className="absolute inset-0 bg-gradient-to-t from-[#050811] via-[#050811]/55 to-transparent" />
      <div className="absolute inset-0 bg-gradient-to-r from-[#050811] via-[#050811]/80 to-transparent md:w-3/4" />
      <div className="absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-[#050811]/95 to-transparent" />
      <div className="absolute left-10 top-1/3 h-80 w-80 rounded-full bg-cyan-500/10 blur-[120px]" />
      <div className="absolute bottom-24 left-1/4 h-64 w-64 rounded-full bg-amber-500/10 blur-[100px]" />

      <div className="relative z-10 mx-auto flex h-full max-w-7xl flex-col justify-end px-4 pb-20 pt-32 sm:px-6 lg:px-8">
        <div className="max-w-3xl space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em]">
            <span className="flex items-center gap-1.5 text-amber-300"><Sparkles size={14} /> {badge}</span>
            <span className="text-white/25">·</span>
            <span className="font-mono text-cyan-300">{item.quality}</span>
            {item.isDemo && <span className="rounded border border-amber-400/30 bg-amber-400/10 px-1.5 py-0.5 text-[9px] text-amber-300">DEMO STREAM</span>}
          </div>
          <h1 className="font-['Outfit'] text-4xl font-extrabold leading-[1.03] tracking-tight text-white drop-shadow-[0_4px_24px_rgba(0,0,0,.8)] sm:text-5xl md:text-6xl lg:text-7xl">{item.title}</h1>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs font-medium text-slate-300 sm:text-sm">
            <span className="flex items-center gap-1 font-bold text-amber-300"><Star size={14} className="fill-amber-300" />{item.rating.toFixed(1)}</span>
            <span className="text-white/25">·</span><span>{item.year}</span>
            <span className="text-white/25">·</span><span>{item.genres.slice(0, 3).join(" / ")}</span>
            <span className="text-white/25">·</span><span className="font-mono text-[11px] text-cyan-300">{item.region} · {item.language}</span>
          </div>
          <p className="line-clamp-3 max-w-2xl text-sm leading-relaxed text-slate-300/90 md:text-base">{item.synopsis}</p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link to={`/watch/${item.kind}/${item.slug}`} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 px-6 py-3 text-sm font-bold text-slate-950 shadow-[0_0_26px_rgba(245,166,35,.35)] transition hover:brightness-110"><Play size={17} className="fill-slate-950" /> Play now</Link>
            <Link to={`/${item.kind}/${item.slug}`} className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] px-5 py-3 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/10"><Info size={16} /> More details</Link>
          </div>
        </div>

        <div className="mt-9 flex items-center justify-between gap-4">
          <div className="flex items-center gap-1.5">
            {items.map((slide, slideIndex) => (
              <button key={slide.slug} onClick={() => setIndex(slideIndex)} aria-label={`Show ${slide.title}`} className={`h-1 rounded-full transition-all ${slideIndex === index ? "w-9 bg-gradient-to-r from-amber-400 to-cyan-400" : "w-4 bg-white/30 hover:bg-white/60"}`} />
            ))}
          </div>
          <div className="hidden gap-1.5 sm:flex">
            <button onClick={() => setIndex((value) => (value - 1 + items.length) % items.length)} aria-label="Previous featured title" className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/12 bg-white/[0.06] text-white transition hover:border-cyan-400/50"><ChevronLeft size={17} /></button>
            <button onClick={() => setIndex((value) => (value + 1) % items.length)} aria-label="Next featured title" className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/12 bg-white/[0.06] text-white transition hover:border-cyan-400/50"><ChevronRight size={17} /></button>
          </div>
        </div>
      </div>
    </section>
  );
}

function SectionHeader({ icon, title, subtitle, action }: { icon: React.ReactNode; title: string; subtitle?: string; action?: { to: string; label: string } }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-4">
      <div className="flex items-center gap-2.5">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-400/25 bg-amber-400/10 text-amber-300">{icon}</span>
        <div>
          <h2 className="font-['Outfit'] text-xl font-extrabold tracking-tight text-white sm:text-2xl">{title}</h2>
          {subtitle && <p className="-mt-0.5 text-[11px] text-slate-500">{subtitle}</p>}
        </div>
      </div>
      {action && <Link to={action.to} className="shrink-0 text-[11px] font-semibold text-cyan-300 hover:underline">{action.label}</Link>}
    </div>
  );
}

function MediaRow({ title, subtitle, items, accent = "gold" }: { title: string; subtitle?: string; items: Media[]; accent?: "gold" | "violet" }) {
  const scroller = useRef<HTMLDivElement>(null);
  if (!items.length) return null;
  const scroll = (direction: -1 | 1) => scroller.current?.scrollBy({ left: direction * scroller.current.clientWidth * 0.8, behavior: "smooth" });
  return (
    <section className="mx-auto mt-10 max-w-7xl px-4 sm:px-6 lg:px-8">
      <div className="flex items-end justify-between gap-4">
        <SectionHeader icon={accent === "violet" ? <Tv size={17} /> : <Flame size={17} />} title={title} subtitle={subtitle} />
        <div className="mb-4 hidden shrink-0 gap-1.5 sm:flex">
          <button onClick={() => scroll(-1)} aria-label={`Scroll ${title} left`} className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.05] text-white transition hover:border-cyan-400/40"><ChevronLeft size={15} /></button>
          <button onClick={() => scroll(1)} aria-label={`Scroll ${title} right`} className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.05] text-white transition hover:border-cyan-400/40"><ChevronRight size={15} /></button>
        </div>
      </div>
      <div ref={scroller} className="no-scrollbar flex gap-3.5 overflow-x-auto pb-2">
        {items.map((item) => <MediaCard key={item.slug} item={item} accent={accent} />)}
      </div>
    </section>
  );
}

function MediaCard({ item, accent }: { item: Media; accent: "gold" | "violet" }) {
  const { user, toggleWatchlist } = useApp();
  const navigate = useNavigate();
  const saved = Boolean(user?.watchlist.includes(item.slug));
  const save = () => { if (!user) { navigate("/auth"); return; } void toggleWatchlist(item.slug); };
  const ring = accent === "violet" ? "hover:border-violet-400/60" : "hover:border-amber-400/60";

  return (
    <article className="group w-[150px] shrink-0 sm:w-[172px] md:w-[188px]">
      <div className={`relative overflow-hidden rounded-xl border border-white/[0.08] bg-[#0c1222] transition duration-300 hover:-translate-y-1 ${ring} hover:shadow-[0_14px_34px_rgba(0,0,0,.75),0_0_18px_rgba(56,189,248,.14)]`}>
        <Link to={`/${item.kind}/${item.slug}`} className="block aspect-[2/3]" aria-label={`View ${item.title}`}>
          <Poster title={item.title} image={item.posterUrl} subtitle={`${item.year} · ${item.genres[0] ?? ""}`} kind={item.kind} className="h-full w-full" />
        </Link>
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0c1222] via-transparent to-transparent opacity-80" />
        <span className="pointer-events-none absolute right-2 top-2 rounded bg-black/70 px-1.5 py-0.5 font-mono text-[9px] font-bold text-cyan-300 backdrop-blur">{item.quality === "4K" ? "4K" : "HD"}</span>
        {item.tags?.includes("original") && <span className="pointer-events-none absolute left-2 top-2 rounded bg-amber-400/90 px-1.5 py-0.5 text-[8px] font-bold text-slate-950">ORIGINAL</span>}
        {item.isDemo && !item.tags?.includes("original") && <span className="pointer-events-none absolute left-2 top-2 rounded border border-amber-400/30 bg-black/65 px-1.5 py-0.5 text-[8px] font-semibold text-amber-300">DEMO</span>}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/35 opacity-0 backdrop-blur-[1px] transition group-hover:opacity-100">
          <Link to={`/watch/${item.kind}/${item.slug}`} aria-label={`Play ${item.title}`} className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-br from-amber-400 to-cyan-500 p-[1.5px] shadow-[0_0_24px_rgba(245,166,35,.55)]"><span className="flex h-full w-full items-center justify-center rounded-full bg-slate-950/90"><Play size={17} className="ml-0.5 fill-amber-300 text-amber-300" /></span></Link>
        </div>
        <button onClick={save} aria-label={saved ? "Remove from watchlist" : "Add to watchlist"} className={`absolute bottom-2 right-2 flex h-8 w-8 items-center justify-center rounded-lg border backdrop-blur transition ${saved ? "border-cyan-400 bg-cyan-500/25 text-cyan-200" : "border-white/20 bg-black/60 text-white opacity-0 group-hover:opacity-100 hover:bg-black/80"}`}>
          {saved ? <Check size={14} /> : <Plus size={14} />}
        </button>
      </div>
      <Link to={`/${item.kind}/${item.slug}`} className="mt-2 block truncate text-[13px] font-semibold text-white transition hover:text-amber-300">{item.title}</Link>
      <div className="mt-0.5 flex items-center justify-between gap-2 text-[10px] text-slate-500">
        <span className="truncate">{item.year} · {item.genres[0] ?? item.region}</span>
        <span className="flex shrink-0 items-center gap-0.5 font-mono font-semibold text-amber-300"><Star size={9} className="fill-amber-300" />{item.rating.toFixed(1)}</span>
      </div>
    </article>
  );
}

function LiveTVSection({ channels, onPlay }: { channels: Channel[]; onPlay: (channel: Channel) => void }) {
  if (!channels.length) return null;
  return (
    <section className="mx-auto mt-11 max-w-7xl px-4 sm:px-6 lg:px-8">
      <div className="rounded-2xl border border-white/[0.07] bg-gradient-to-br from-[#0b1426]/90 via-[#080e1c]/90 to-[#050a13]/90 p-4 sm:p-6">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-red-600 text-white shadow-[0_0_20px_rgba(245,166,35,.35)]"><Flame size={19} /></span>
            <div>
              <h2 className="font-['Outfit'] text-xl font-extrabold tracking-tight text-white sm:text-2xl">Live TV <span className="text-amber-300">· now streaming</span></h2>
              <p className="text-[11px] text-slate-400">Free public channels · Playback opens instantly · Availability varies by region</p>
            </div>
          </div>
          <Link to="/live-tv" className="rounded-lg border border-cyan-400/30 bg-cyan-400/10 px-3.5 py-2 text-[11px] font-bold text-cyan-300 transition hover:bg-cyan-400/20">Browse all channels →</Link>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {channels.map((channel) => (
            <button key={channel.slug} onClick={() => onPlay(channel)} className="group flex items-center gap-3 rounded-xl border border-white/[0.07] bg-white/[0.025] p-3 text-left transition hover:border-amber-400/40 hover:bg-white/[0.05]">
              <ChannelLogo channel={channel} />
              <span className="min-w-0 flex-1">
                <span className="truncate text-xs font-bold text-white group-hover:text-amber-300">{channel.name}</span>
                <span className="mt-0.5 block truncate text-[10px] text-slate-500">{channel.category} · {channel.country}</span>
                <span className="mt-1 flex items-center gap-1 text-[9px] text-cyan-300/80"><span className="h-1 w-1 animate-pulseDot rounded-full bg-electric-red" />{channel.epg?.[0]?.title ?? channel.language}</span>
              </span>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-400/15 text-amber-300 transition group-hover:bg-amber-400 group-hover:text-slate-950"><Play size={13} className="fill-current" /></span>
            </button>
          ))}
        </div>
        <p className="mt-3 text-[10px] leading-relaxed text-slate-500">Streams are sourced from the Free-TV/IPTV catalogue. Playbeat does not re-host them and the broadcaster retains all rights.</p>
      </div>
    </section>
  );
}

function ChannelLogo({ channel }: { channel: Channel }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-[#0b1324]">
      {channel.logoUrl && !failed ? <img src={channel.logoUrl} alt="" loading="lazy" onError={() => setFailed(true)} className="h-full w-full object-contain p-1" /> : <span className="font-['Outfit'] text-sm font-extrabold text-cyan-300">{channel.name.replace(/^(PB|HD|4K)\s+/i, "").charAt(0).toUpperCase()}</span>}
    </span>
  );
}

function SportsSection({ live, upcoming }: { live: SportEvent[]; upcoming: SportEvent[] }) {
  return (
    <section className="mx-auto mt-11 max-w-7xl px-4 sm:px-6 lg:px-8">
      <SectionHeader icon={<Trophy size={17} />} title="Live sports centre" subtitle="Scores, schedules and licensed event streams" action={{ to: "/sports", label: "All sports →" }} />
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {[...live, ...upcoming].slice(0, 6).map((event) => {
          const isLive = event.status === "LIVE";
          return (
            <Link key={event.slug} to={isLive ? `/watch/event/${event.slug}` : "/sports"} className="group relative overflow-hidden rounded-xl border border-white/[0.08] bg-[#0a1120] p-4 transition hover:border-cyan-400/40">
              <div className="absolute -right-8 -top-10 h-28 w-28 rounded-full bg-cyan-500/10 blur-[45px]" />
              <div className="relative flex items-center justify-between text-[10px]">
                <span className={`flex items-center gap-1.5 font-bold ${isLive ? "text-electric-red" : "text-cyan-300"}`}>{isLive && <span className="h-1.5 w-1.5 animate-pulseDot rounded-full bg-electric-red" />}{isLive ? "LIVE NOW" : "UPCOMING"}</span>
                <span className="font-mono text-slate-500">{event.sport}</span>
              </div>
              <p className="relative mt-3 font-['Outfit'] text-sm font-bold text-white group-hover:text-amber-300">{event.home} <span className="text-slate-500">vs</span> {event.away}</p>
              <p className="relative mt-1 text-[10px] text-slate-500">{event.league}{event.score ? ` · ${event.score}` : ""}</p>
              <div className="relative mt-3 flex items-center justify-between border-t border-white/[0.06] pt-2.5 text-[10px] text-slate-500">
                <span className="flex items-center gap-1"><MapPin size={10} /> {event.venue ?? "Venue TBC"}</span>
                <span>{isLive ? "Watch live" : formatDate(event.startAt, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}</span>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}