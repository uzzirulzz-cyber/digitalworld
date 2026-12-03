import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Check, Clock3, Film, Play, Plus, Star, Tv } from "lucide-react";
import Poster from "../components/Poster";
import ContentRow from "../components/ContentRow";
import { ErrorState, PageLoader } from "../components/Feedback";
import { useApp } from "../context/AppContext";
import { api, formatDuration } from "../lib/api";
import type { Media } from "../types";

export default function DetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, toggleWatchlist } = useApp();
  const [item, setItem] = useState<Media | null>(null);
  const [related, setRelated] = useState<Media[]>([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    window.scrollTo(0, 0);
    setError("");
    api<{ item: Media; related: Media[] }>(`/content/${id}`).then((data) => { setItem(data.item); setRelated(data.related); }).catch((reason: Error) => setError(reason.message));
  }, [id, reload]);

  if (error) return <ErrorState message={error} retry={() => setReload((value) => value + 1)} />;
  if (!item) return <PageLoader label="Loading title details" />;
  const saved = user?.watchlist.includes(item.slug) ?? false;
  const h2 = (item.title.length * 37) % 360;

  const save = async () => {
    if (!user) { navigate(`/auth?next=/${item.kind}/${item.slug}`); return; }
    setSaving(true); setMessage("");
    try { await toggleWatchlist(item.slug); } catch (reason) { setMessage(reason instanceof Error ? reason.message : "Could not update watchlist."); }
    finally { setSaving(false); }
  };

  return (
    <div className="pb-10">
      <div className="relative h-[54vh] min-h-[400px] overflow-hidden" style={{ background: `radial-gradient(90% 120% at 75% 20%, hsla(${h2} 78% 45% / .4), transparent 55%), linear-gradient(160deg, hsl(${h2} 50% 16%), #05080f 75%)` }}>
        <Poster title={item.title} image={item.backdropUrl ?? item.posterUrl} className="absolute inset-0 h-full w-full opacity-65" eager />
        <div className="absolute inset-0 bg-gradient-to-r from-midnight via-midnight/60 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-midnight via-transparent to-midnight/30" />
      </div>
      <div className="relative z-10 mx-auto -mt-52 max-w-[1200px] px-4 md:px-8">
        <div className="flex flex-col gap-7 md:flex-row md:gap-9">
          <div className="hidden w-48 shrink-0 overflow-hidden rounded-2xl border border-white/10 shadow-card sm:block md:w-56"><Poster title={item.title} image={item.posterUrl} kind={item.kind} className="aspect-[2/3] w-full" /></div>
          <div className="min-w-0 pt-2 md:pt-12">
            <div className="flex flex-wrap items-center gap-2">
              {item.tags?.includes("original") && <span className="text-[9px] font-bold uppercase tracking-[0.28em] text-electric-blue">Playbeat original</span>}
              {item.isDemo && <span className="badge !border-amber-400/30 text-amber-300">DEMO STREAM</span>}
            </div>
            <h1 className="mt-2 font-display text-3xl font-extrabold leading-tight tracking-[-0.035em] text-white md:text-5xl">{item.title}</h1>
            <div className="mt-4 flex flex-wrap items-center gap-2.5 text-xs text-silver">
              <span className="flex items-center gap-1 font-bold text-amber-300"><Star size={13} fill="currentColor" />{item.rating.toFixed(1)}</span><span>{item.year}</span>
              {item.kind === "movie" ? <span className="flex items-center gap-1"><Clock3 size={12} />{formatDuration(item.duration)}</span> : <span className="flex items-center gap-1"><Tv size={12} />{item.seasons?.length ?? 1} season{(item.seasons?.length ?? 1) > 1 ? "s" : ""}</span>}
              <span className="badge">{item.quality}</span>{item.genres.map((genre) => <span key={genre} className="badge">{genre}</span>)}<span className="badge">{item.region}</span><span className="badge">{item.language}</span>
            </div>
            <p className="mt-5 max-w-2xl text-sm leading-relaxed text-silver/90">{item.synopsis}</p>
            {item.audioLanguages?.length > 0 && <p className="mt-3 text-[10px] text-silver-dim">Audio: {item.audioLanguages.join(" · ")}</p>}
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link to={`/watch/${item.kind}/${item.slug}`} className="btn-primary !px-6 !py-3"><Play size={17} fill="white" />{item.kind === "series" ? "Play season 1" : "Play now"}</Link>
              <Link to={`/watch/${item.kind}/${item.slug}?trailer=1`} className="btn-ghost !px-5 !py-3"><Film size={15} />Watch trailer</Link>
              <button onClick={save} disabled={saving} className="btn-ghost !px-5 !py-3">{saved ? <><Check size={16} className="text-electric-blue" />In watchlist</> : <><Plus size={16} />Watchlist</>}</button>
            </div>
            {message && <p className="mt-3 text-[11px] text-rose-300">{message}</p>}
            <p className="mt-4 text-[10px] text-silver-dim">Included with {item.minimumPlan === "FREE" ? "every membership" : `${item.minimumPlan} and above`}.</p>
          </div>
        </div>

        {item.kind === "series" && item.seasons?.length ? (
          <section className="mt-12">
            <h2 className="section-title"><span className="h-6 w-1 rounded-full bg-gradient-to-b from-electric-blue to-electric-red" />Seasons & episodes</h2>
            {item.seasons.map((season) => (
              <div key={season.number} className="mt-6">
                <h3 className="mb-3 text-xs font-bold uppercase tracking-[0.18em] text-white/65">Season {season.number}</h3>
                <div className="grid gap-3 md:grid-cols-2">
                  {season.episodes.map((episode) => (
                    <Link key={episode.key} to={`/watch/series/${item.slug}?season=${season.number}&episode=${episode.key}`} className="group flex items-center gap-4 rounded-xl border border-white/[0.07] bg-white/[0.03] p-3 transition hover:bg-white/[0.07]">
                      <div className="relative h-16 w-24 shrink-0 overflow-hidden rounded-lg"><Poster title={episode.title} image={episode.thumbnailUrl ?? item.posterUrl} className="h-full w-full" /><span className="absolute inset-0 flex items-center justify-center bg-black/20"><span className="flex h-7 w-7 items-center justify-center rounded-full bg-black/55 backdrop-blur"><Play size={10} fill="white" className="ml-0.5 text-white" /></span></span></div>
                      <div className="min-w-0"><p className="truncate text-xs font-semibold text-white group-hover:text-electric-blue">E{episode.number} · {episode.title}</p><p className="mt-1 line-clamp-2 text-[10px] leading-relaxed text-silver-dim">{episode.synopsis}</p><p className="mt-1.5 text-[9px] text-silver-dim">{formatDuration(episode.duration)}</p></div>
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </section>
        ) : null}
      </div>
      <div className="mt-10"><ContentRow title="More like this" items={related} /></div>
    </div>
  );
}
