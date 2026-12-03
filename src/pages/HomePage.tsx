import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, Radio, Trophy } from "lucide-react";
import Hero from "../components/Hero";
import ContentRow from "../components/ContentRow";
import { ErrorState, PageLoader } from "../components/Feedback";
import Poster from "../components/Poster";
import { useApp } from "../context/AppContext";
import { api, formatDate } from "../lib/api";
import type { HomeData, Media, Progress } from "../types";

const byTag = (items: Media[], tag: string) => items.filter((item) => item.tags?.includes(tag));

export default function HomePage() {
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

  const continueItems = useMemo(() => {
    if (!data) return [];
    return progress.map((entry) => ({ entry, item: data.items.find((media) => media.slug === entry.media) })).filter((row): row is { entry: Progress; item: Media } => Boolean(row.item)).slice(0, 10);
  }, [data, progress]);

  if (error) return <ErrorState message={error} retry={() => setReload((value) => value + 1)} />;
  if (!data) return <PageLoader label="Curating your world" />;

  const heroItems = data.banners.map((banner) => data.items.find((item) => item.slug === banner.media)).filter((item): item is Media => Boolean(item));
  const liveSports = data.events.filter((event) => event.status === "LIVE");
  const upcoming = data.events.filter((event) => event.status === "UPCOMING").slice(0, 6);
  const mostWatched = [...data.items].filter((item) => item.kind === "movie").sort((a, b) => (b.views ?? 0) - (a.views ?? 0) || b.rating - a.rating).slice(0, 10);
  const series = data.items.filter((item) => item.kind === "series");
  const recommended = data.items.filter((item) => !item.tags?.includes("upcoming")).slice(4, 14);

  return (
    <div className="pb-4">
      <Hero items={heroItems.length ? heroItems : data.items.slice(0, 4)} />

      {continueItems.length > 0 && (
        <section className="mx-auto mt-9 max-w-[1500px] px-4 md:px-8">
          <div className="mb-4 flex items-end justify-between"><h2 className="section-title"><span className="h-6 w-1 rounded-full bg-gradient-to-b from-emerald-400 to-electric-blue" />Continue Watching</h2><Link to="/account" className="text-[11px] font-semibold text-electric-blue hover:underline">Watch history</Link></div>
          <div className="no-scrollbar flex gap-3.5 overflow-x-auto pb-2">
            {continueItems.map(({ entry, item }) => (
              <Link key={`${item.slug}-${entry.episodeKey ?? ""}`} to={`/watch/${item.kind}/${item.slug}${entry.episodeKey ? `?episode=${entry.episodeKey}` : ""}`} className="group w-[230px] shrink-0 sm:w-[280px]">
                <div className="relative aspect-video overflow-hidden rounded-xl border border-white/[0.08]">
                  <Poster title={item.title} image={item.backdropUrl ?? item.posterUrl} className="h-full w-full" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 to-transparent" />
                  <span className="absolute inset-0 flex items-center justify-center opacity-0 transition group-hover:opacity-100"><span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/20 backdrop-blur"><ChevronRight size={19} className="text-white" /></span></span>
                  <div className="absolute inset-x-2.5 bottom-2 h-1 overflow-hidden rounded-full bg-white/20"><span className="block h-full rounded-full bg-electric-blue" style={{ width: `${entry.percent}%` }} /></div>
                </div>
                <p className="mt-2 truncate text-xs font-semibold text-white">{item.title}</p>
                <p className="mt-0.5 text-[10px] text-silver-dim">{Math.round(entry.percent)}% watched</p>
              </Link>
            ))}
          </div>
        </section>
      )}

      <ContentRow title="Trending Now" items={byTag(data.items, "trending")} link="/movies" />
      <ContentRow title="Most Watched Movies" items={mostWatched} accent="from-amber-400 to-electric-red" />
      <ContentRow title="Popular Web Series" items={series} accent="from-rose-400 to-electric-red" link="/series" />

      {liveSports.length > 0 && (
        <section className="mx-auto mt-10 max-w-[1500px] px-4 md:px-8">
          <div className="mb-4 flex items-end justify-between"><h2 className="section-title"><span className="h-6 w-1 rounded-full bg-gradient-to-b from-electric-red to-rose-600" />Live Sports Now</h2><Link to="/sports" className="text-[11px] font-semibold text-electric-blue hover:underline">Sports centre →</Link></div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {liveSports.slice(0, 3).map((event) => (
              <Link key={event.slug} to={`/watch/event/${event.slug}`} className="group relative h-40 overflow-hidden rounded-xl border border-white/[0.08] shadow-card">
                <Poster title={`${event.home} vs ${event.away}`} image={event.posterUrl} subtitle={event.league} className="h-full w-full" />
                <span className="absolute left-2.5 top-2.5 badge !border-0 !bg-electric-red font-bold text-white"><span className="h-1.5 w-1.5 animate-pulseDot rounded-full bg-white" />LIVE</span>
                {event.score && <span className="absolute bottom-2.5 right-2.5 badge !bg-black/70 font-mono">{event.score}</span>}
                <div className="absolute inset-x-0 bottom-0 p-3.5 pt-12"><p className="font-display text-sm font-bold text-white">{event.home} <span className="text-silver-dim">vs</span> {event.away}</p><p className="mt-1 text-[10px] text-silver-dim">{event.league} · {event.venue}</p></div>
              </Link>
            ))}
          </div>
        </section>
      )}

      <ContentRow title="Recently Added" items={byTag(data.items, "recent")} accent="from-emerald-400 to-electric-blue" />
      <ContentRow title="Top Rated Movies" items={byTag(data.items, "topRated").filter((item) => item.kind === "movie")} accent="from-amber-400 to-electric-red" />
      <ContentRow title="Recommended For You" items={recommended} accent="from-violet-400 to-electric-blue" />
      <ContentRow title="Original Playbeat Productions" items={byTag(data.items, "original")} accent="from-electric-blue to-violet-500" />

      <section className="mx-auto mt-10 max-w-[1500px] px-4 md:px-8">
        <div className="mb-4 flex items-end justify-between"><h2 className="section-title"><Radio size={18} className="text-electric-red" />Live TV Channels</h2><Link to="/live-tv" className="text-[11px] font-semibold text-electric-blue hover:underline">All channels →</Link></div>
        <div className="no-scrollbar flex gap-4 overflow-x-auto pb-2">
          {data.channels.slice(0, 10).map((channel) => (
            <Link key={channel.slug} to={`/live-tv?channel=${channel.slug}`} className="group w-[200px] shrink-0">
              <div className="relative h-28 overflow-hidden rounded-xl border border-white/[0.08]">
                <Poster title={channel.name} image={channel.logoUrl} kind="channel" subtitle={channel.category} hue={channel.name.length * 15} className="h-full w-full" />
                <span className="absolute right-2 top-2 badge !border-0 !bg-electric-red text-[8px] font-bold text-white">LIVE</span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="mx-auto mt-10 max-w-[1500px] px-4 md:px-8">
        <h2 className="section-title mb-4"><Trophy size={18} className="text-electric-blue" />Upcoming Sports Events</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {upcoming.map((event) => (
            <Link key={event.slug} to={`/watch/event/${event.slug}`} className="glass group flex items-center gap-4 rounded-xl p-4 transition hover:bg-white/[0.08]">
              <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-xl bg-gradient-to-br from-electric-blue/20 to-electric-red/10 font-display font-bold"><span className="text-lg leading-none text-white">{new Date(event.startAt).getDate()}</span><span className="mt-1 text-[8px] uppercase text-silver-dim">{formatDate(event.startAt, { month: "short" })}</span></div>
              <div className="min-w-0"><p className="truncate text-xs font-bold text-white group-hover:text-electric-blue">{event.home} vs {event.away}</p><p className="mt-1 truncate text-[10px] text-silver-dim">{event.league} · {event.sport}</p></div>
            </Link>
          ))}
        </div>
      </section>

      <section className="mx-auto mt-12 max-w-[1500px] px-4 md:px-8">
        <div className="relative overflow-hidden rounded-2xl border border-white/[0.09] bg-gradient-to-r from-electric-blue/[0.12] via-navy to-electric-red/[0.1] px-6 py-8 md:px-10">
          <div className="absolute -right-20 -top-20 h-64 w-64 rounded-full bg-electric-blue/10 blur-3xl" />
          <p className="text-[9px] font-bold uppercase tracking-[0.3em] text-electric-blue">Playbeat membership</p>
          <h2 className="mt-2 max-w-lg font-display text-2xl font-extrabold text-white md:text-3xl">One world. Every screen. Cinematic without compromise.</h2>
          <p className="mt-2 max-w-xl text-xs leading-relaxed text-silver-dim">Stream in up to 4K, follow live sport and create a profile for everyone in the house.</p>
          <Link to="/plans" className="btn-primary mt-5">Explore plans <ChevronRight size={15} /></Link>
        </div>
      </section>
    </div>
  );
}
