import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ChevronLeft, Info, LockKeyhole, Star } from "lucide-react";
import VideoPlayer from "../components/VideoPlayer";
import ContentRow from "../components/ContentRow";
import { ErrorState, PageLoader } from "../components/Feedback";
import { useApp } from "../context/AppContext";
import { api, formatDate } from "../lib/api";
import type { Channel, Episode, Media, SportEvent } from "../types";

export default function WatchPage() {
  const { kind, id } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { user, saveProgress } = useApp();
  const [media, setMedia] = useState<Media | null>(null);
  const [related, setRelated] = useState<Media[]>([]);
  const [channel, setChannel] = useState<Channel | null>(null);
  const [event, setEvent] = useState<SportEvent | null>(null);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const trailer = params.get("trailer") === "1";

  useEffect(() => {
    window.scrollTo(0, 0);
    setError(""); setMedia(null); setChannel(null); setEvent(null);
    if (kind === "movie" || kind === "series") {
      api<{ item: Media; related: Media[] }>(`/content/${id}`).then((data) => { setMedia(data.item); setRelated(data.related); }).catch((reason: Error) => setError(reason.message));
    } else if (kind === "channel") {
      api<{ items: Channel[] }>("/channels").then((data) => { const found = data.items.find((item) => item.slug === id); if (found) setChannel(found); else setError("Channel not found or not licensed."); }).catch((reason: Error) => setError(reason.message));
    } else if (kind === "event") {
      api<{ items: SportEvent[] }>("/sports").then((data) => { const found = data.items.find((item) => item.slug === id); if (found) setEvent(found); else setError("Sports event not found."); }).catch((reason: Error) => setError(reason.message));
    } else setError("Unknown playback type.");
  }, [kind, id, reload]);

  const seasonNumber = Number(params.get("season") ?? 1);
  const activeSeason = media?.seasons?.find((season) => season.number === seasonNumber) ?? media?.seasons?.[0];
  const activeEpisode = activeSeason?.episodes.find((episode) => episode.key === params.get("episode")) ?? activeSeason?.episodes[0];
  const nextEpisode = useMemo<Episode | undefined>(() => {
    if (!media?.seasons || !activeSeason || !activeEpisode) return undefined;
    const index = activeSeason.episodes.findIndex((episode) => episode.key === activeEpisode.key);
    if (index < activeSeason.episodes.length - 1) return activeSeason.episodes[index + 1];
    const nextSeason = media.seasons.find((season) => season.number === activeSeason.number + 1);
    return nextSeason?.episodes[0];
  }, [media, activeSeason, activeEpisode]);

  const onProgress = useCallback((seconds: number, duration: number, percent: number) => {
    if (!media || trailer) return;
    void saveProgress({ media: media.slug, episodeKey: activeEpisode?.key, seconds, duration, percent });
  }, [media, activeEpisode?.key, saveProgress, trailer]);

  const playNext = () => {
    if (!media || !nextEpisode) return;
    const nextSeason = media.seasons?.find((season) => season.episodes.some((episode) => episode.key === nextEpisode.key));
    navigate(`/watch/series/${media.slug}?season=${nextSeason?.number ?? seasonNumber}&episode=${nextEpisode.key}`);
  };

  if (error) return <ErrorState message={error} retry={() => setReload((value) => value + 1)} />;
  if (!media && !channel && !event) return <PageLoader label="Securing your playback session" />;

  if (channel || event) {
    const title = channel?.name ?? `${event!.home} vs ${event!.away}`;
    return (
      <div className="mx-auto max-w-[1250px] px-4 pb-10 pt-24 md:px-8 md:pt-28">
        <button onClick={() => history.back()} className="mb-4 flex items-center gap-1 text-[11px] font-semibold text-silver-dim hover:text-white"><ChevronLeft size={14} />Back</button>
        <VideoPlayer type={channel ? "channel" : "event"} slug={channel?.slug ?? event!.slug} title={title} subtitle={channel?.category ?? `${event!.league} · ${event!.venue}`} live={channel ? true : event?.status === "LIVE"} />
        <div className="mt-5 flex flex-wrap items-start justify-between gap-4">
          <div><h1 className="font-display text-2xl font-bold text-white">{title}</h1><p className="mt-1.5 text-xs text-silver-dim">{channel ? `${channel.category} · ${channel.country} · ${channel.language}` : `${event!.league} · ${event!.sport} · ${event!.venue}`}</p>{event?.score && <p className="mt-2 font-mono text-sm font-bold text-electric-blue">{event.score}</p>}</div>
          <span className="badge !border-emerald-400/30 !bg-emerald-400/10 text-emerald-300">LICENSED OR LABELLED DEMO</span>
        </div>
        {channel && <p className="mt-6 text-[11px] text-silver-dim">Programme guide continues on the <Link to="/live-tv" className="text-electric-blue hover:underline">Live TV page</Link>.</p>}
        {event && <p className="mt-6 text-[11px] text-silver-dim">Starts {formatDate(event.startAt, { weekday: "long", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit" })}.</p>}
      </div>
    );
  }

  const item = media!;
  return (
    <div className="mx-auto max-w-[1250px] px-4 pb-10 pt-20 md:px-8 md:pt-24">
      <button onClick={() => navigate(`/${item.kind}/${item.slug}`)} className="mb-3 flex items-center gap-1 text-[11px] font-semibold text-silver-dim hover:text-white"><ChevronLeft size={14} />Title details</button>
      <VideoPlayer
        type="media"
        slug={item.slug}
        episodeKey={trailer ? undefined : activeEpisode?.key}
        trailer={trailer}
        title={trailer ? `${item.title} — Official Trailer` : item.title}
        subtitle={trailer ? "Official trailer" : item.kind === "series" && activeEpisode && activeSeason ? `S${activeSeason.number} E${activeEpisode.number}: ${activeEpisode.title}` : `${item.year} · ${item.genres.join(", ")}`}
        posterUrl={item.backdropUrl ?? item.posterUrl}
        subtitles={item.subtitles}
        intro={activeEpisode?.introEnd ? { start: activeEpisode.introStart ?? 0, end: activeEpisode.introEnd } : undefined}
        recapEnd={activeEpisode?.recapEnd}
        onProgress={onProgress}
        onNext={nextEpisode ? playNext : undefined}
        nextLabel={nextEpisode?.title}
        autoNext={Boolean(nextEpisode)}
      />
      <div className="mt-5 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">{item.isDemo && <span className="badge !border-amber-400/30 text-amber-300">DEMO STREAM</span>}{item.tags?.includes("original") && <span className="badge !border-electric-blue/30 text-electric-blue">PB ORIGINAL</span>}<span className="flex items-center gap-1 text-xs font-bold text-amber-300"><Star size={12} fill="currentColor" />{item.rating.toFixed(1)}</span></div>
          <h1 className="mt-2 font-display text-2xl font-extrabold text-white md:text-3xl">{trailer ? `${item.title} — Trailer` : item.title}</h1>
          <p className="mt-1.5 text-xs text-silver-dim">{item.year} · {item.genres.join(", ")} · {item.quality} · {item.language}{!user && " · Sign in to sync progress"}</p>
        </div>
        <Link to={`/${item.kind}/${item.slug}`} className="btn-ghost"><Info size={14} />Details</Link>
      </div>
      <p className="mt-4 max-w-3xl text-sm leading-relaxed text-silver">{item.synopsis}</p>
      {!user && <div className="mt-4 flex items-center gap-2 rounded-xl border border-electric-blue/20 bg-electric-blue/[0.06] px-4 py-3 text-[11px] text-silver"><LockKeyhole size={14} className="text-electric-blue" /><Link to="/auth" className="font-semibold text-electric-blue hover:underline">Sign in</Link> to resume across devices and save your watch history.</div>}

      {item.kind === "series" && item.seasons?.length ? (
        <section className="mt-9">
          <h2 className="section-title"><span className="h-5 w-1 rounded-full bg-electric-blue" />Episodes</h2>
          <div className="mt-4 flex flex-wrap gap-2">{item.seasons.map((season) => <button key={season.number} onClick={() => navigate(`/watch/series/${item.slug}?season=${season.number}&episode=${season.episodes[0]?.key ?? ""}`)} className={`rounded-full px-4 py-1.5 text-[11px] font-semibold ${activeSeason?.number === season.number ? "bg-electric-blue text-midnight" : "glass text-silver-dim hover:text-white"}`}>Season {season.number}</button>)}</div>
          <div className="mt-4 grid gap-2 md:grid-cols-2">
            {activeSeason?.episodes.map((episode) => (
              <button key={episode.key} onClick={() => navigate(`/watch/series/${item.slug}?season=${activeSeason.number}&episode=${episode.key}`)} className={`flex items-center gap-4 rounded-xl border p-4 text-left transition ${activeEpisode?.key === episode.key ? "border-electric-blue/35 bg-electric-blue/[0.07]" : "border-white/[0.07] bg-white/[0.025] hover:bg-white/[0.06]"}`}>
                <span className={`w-6 shrink-0 font-display text-lg font-extrabold ${activeEpisode?.key === episode.key ? "text-electric-blue" : "text-white/25"}`}>{episode.number}</span>
                <div className="min-w-0 flex-1"><p className="text-xs font-semibold text-white">{episode.title}</p><p className="mt-1 line-clamp-1 text-[10px] text-silver-dim">{episode.synopsis}</p></div>
                <span className="shrink-0 text-[10px] text-silver-dim">{episode.duration}m</span>
              </button>
            ))}
          </div>
        </section>
      ) : null}
      <div className="-mx-4 mt-8 md:-mx-8"><ContentRow title="More like this" items={related} /></div>
    </div>
  );
}
