import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Clock, Heart, Radio, Search } from "lucide-react";
import VideoPlayer from "../components/VideoPlayer";
import Poster from "../components/Poster";
import { ErrorState, PageLoader } from "../components/Feedback";
import { useApp } from "../context/AppContext";
import { api, formatDate } from "../lib/api";
import type { Channel } from "../types";

interface ChannelResponse {
  items: Channel[];
  total: number;
  page: number;
  pages: number;
  facets: {
    categories: string[];
    countries: string[];
    languages: string[];
  };
}

const defaultFacets: ChannelResponse["facets"] = { categories: [], countries: [], languages: [] };
const baseCategories = ["News", "Sports", "Entertainment", "Movies", "Kids", "Music", "Documentary", "International"];
const pageSize = 60;

export default function LiveTVPage() {
  const { user, refresh } = useApp();
  const [params, setParams] = useSearchParams();
  const initialSlug = useRef(params.get("channel") ?? "");

  const [channels, setChannels] = useState<Channel[]>([]);
  const [active, setActive] = useState<Channel | null>(null);
  const [category, setCategory] = useState("All");
  const [country, setCountry] = useState("All");
  const [language, setLanguage] = useState("All");
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [facets, setFacets] = useState<ChannelResponse["facets"]>(defaultFacets);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [favError, setFavError] = useState("");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    if (!initialSlug.current) return;
    api<{ item: Channel }>(`/channels/${encodeURIComponent(initialSlug.current)}`)
      .then((result) => setActive(result.item))
      .catch(() => {
        initialSlug.current = "";
        setReload((value) => value + 1);
      });
  }, []);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      if (page === 1) setLoading(true);
      else setLoadingMore(true);
      setError("");

      const search = new URLSearchParams({ page: String(page), limit: String(pageSize) });
      if (category !== "All") search.set("category", category);
      if (country !== "All") search.set("country", country);
      if (language !== "All") search.set("language", language);
      if (debouncedQuery) search.set("q", debouncedQuery);

      try {
        const data = await api<ChannelResponse>(`/channels?${search.toString()}`);
        if (cancelled) return;

        setChannels((previous) => {
          if (page === 1) return data.items;
          const existing = new Set(previous.map((channel) => channel.slug));
          return [...previous, ...data.items.filter((channel) => !existing.has(channel.slug))];
        });
        setTotal(data.total);
        setPages(data.pages);
        setFacets(data.facets);
        setActive((current) => current ?? (initialSlug.current ? null : data.items[0] ?? null));
      } catch (reason) {
        if (!cancelled) setError((reason as Error).message);
      } finally {
        if (!cancelled) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [category, country, language, debouncedQuery, page, reload]);

  const categoryOptions = useMemo(() => {
    const merged = new Set(["All", ...baseCategories, ...facets.categories]);
    return Array.from(merged);
  }, [facets.categories]);

  const choose = (channel: Channel) => {
    setActive(channel);
    setParams({ channel: channel.slug }, { replace: true });
  };

  const toggleFavorite = async (channel: Channel) => {
    if (!user) {
      setFavError("Sign in to save favourite channels.");
      return;
    }
    setFavError("");
    await api(`/user/channels/${channel.slug}/favorite`, { method: "POST" })
      .then(refresh)
      .catch((reason: Error) => setFavError(reason.message));
  };

  if (error && !channels.length) return <ErrorState message={error} retry={() => setReload((value) => value + 1)} />;
  if (loading && !channels.length) return <PageLoader label="Tuning live channels" />;

  return (
    <div className="mx-auto max-w-[1500px] px-4 pb-10 pt-24 md:px-8 md:pt-28">
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-electric-red/25 bg-electric-red/10"><Radio size={20} className="text-electric-red" /></span>
        <div>
          <h1 className="font-display text-3xl font-extrabold text-white">Live TV</h1>
          <p className="mt-1 text-xs text-silver-dim">Free public channels · Live playback · Availability varies by region</p>
        </div>
      </div>

      <p className="mt-4 max-w-3xl rounded-xl border border-white/[0.07] bg-white/[0.025] px-4 py-3 text-[11px] leading-relaxed text-silver-dim">
        Public streams are sourced from the Free-TV/IPTV catalogue. Playback rights and regional availability remain with each broadcaster. Playbeat does not re-host these streams.
      </p>

      {active && (
        <div className="mt-6 grid gap-5 lg:grid-cols-[1fr_340px]">
          <div>
            <VideoPlayer type="channel" slug={active.slug} title={active.name} subtitle={`${active.category} · ${active.country} · ${active.language}`} live />
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-16 items-center justify-center overflow-hidden rounded-xl border border-white/[0.08] bg-white/5">
                  {active.logoUrl ? <img src={active.logoUrl} alt="" className="h-full w-full object-contain p-1" /> : <span className="font-display text-sm font-extrabold text-white">{active.name.charAt(0)}</span>}
                </div>
                <div>
                  <p className="flex items-center gap-2 text-sm font-bold text-white">{active.name}{active.publicStream && <span className="rounded bg-amber-400/10 px-1.5 py-0.5 text-[8px] font-bold text-amber-300">PUBLIC</span>}</p>
                  <p className="text-[10px] text-silver-dim">{active.category} · {active.country} · {active.language}</p>
                </div>
              </div>
              <button onClick={() => toggleFavorite(active)} className={`btn-ghost ${user?.favoriteChannels.includes(active.slug) ? "!text-electric-red" : ""}`}><Heart size={14} fill={user?.favoriteChannels.includes(active.slug) ? "currentColor" : "none"} />{user?.favoriteChannels.includes(active.slug) ? "Favourite" : "Add favourite"}</button>
            </div>
            {favError && <p className="mt-2 text-[11px] text-rose-300">{favError}</p>}
          </div>

          <aside className="glass max-h-[510px] overflow-y-auto rounded-2xl p-4">
            <h2 className="flex items-center gap-2 font-display text-sm font-bold text-white"><Clock size={15} className="text-electric-blue" />Today's guide · {active.name}</h2>
            {active.epg.length ? (
              <div className="mt-4 space-y-1.5">
                {active.epg.map((program, index) => {
                  const current = new Date(program.startAt) <= new Date() && new Date(program.endAt) > new Date();
                  return <div key={`${program.startAt}-${index}`} className={`flex items-center gap-3 rounded-lg px-3 py-2.5 ${current ? "bg-white/[0.07]" : ""}`}><span className={`w-11 shrink-0 font-mono text-[10px] ${current ? "font-bold text-electric-red" : "text-silver-dim"}`}>{formatDate(program.startAt, { hour: "2-digit", minute: "2-digit" })}</span><span className="min-w-0 flex-1 truncate text-xs text-silver">{program.title}</span>{current && <span className="badge !border-electric-red/30 !bg-electric-red/15 text-[8px] text-electric-red">ON AIR</span>}</div>;
                })}
              </div>
            ) : (
              <div className="mt-4 space-y-3 text-xs leading-relaxed text-silver-dim">
                <p>No programme guide is available for this public channel.</p>
                <p>Source: {active.source ?? "Playbeat"}. This stream is not hosted by Playbeat.</p>
              </div>
            )}
          </aside>
        </div>
      )}

      <div className="mt-8 flex flex-col gap-3 rounded-2xl border border-white/[0.07] p-3 md:flex-row">
        <div className="relative flex-1"><Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-silver-dim" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find a channel..." className="input !pl-10" /></div>
        <select value={country} onChange={(event) => { setCountry(event.target.value); setPage(1); }} className="input md:w-44">{[ "All", ...facets.countries ].map((item) => <option key={item}>{item}</option>)}</select>
        <select value={language} onChange={(event) => { setLanguage(event.target.value); setPage(1); }} className="input md:w-44">{[ "All", ...facets.languages ].map((item) => <option key={item}>{item}</option>)}</select>
      </div>
      <div className="no-scrollbar mt-4 flex gap-2 overflow-x-auto pb-1">{categoryOptions.map((item) => <button key={item} onClick={() => { setCategory(item); setPage(1); }} className={`whitespace-nowrap rounded-full px-4 py-1.5 text-[11px] font-semibold transition ${category === item ? "bg-electric-blue text-midnight" : "glass text-silver-dim hover:text-white"}`}>{item}</button>)}</div>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {channels.map((channel) => (
          <button key={channel.slug} onClick={() => choose(channel)} className={`group rounded-xl border p-2.5 text-left transition ${active?.slug === channel.slug ? "border-electric-blue/50 bg-electric-blue/[0.08]" : "border-white/[0.07] bg-white/[0.025] hover:border-white/20"}`}>
            <Poster title={channel.name} image={channel.logoUrl} kind="channel" subtitle={channel.category} hue={(channel.name.length * 27) % 360} className="aspect-video w-full rounded-lg" />
            <div className="mt-2.5 flex items-center gap-2"><span className="h-1.5 w-1.5 shrink-0 animate-pulseDot rounded-full bg-electric-red" /><p className="truncate text-xs font-semibold text-white">{channel.name}</p>{channel.publicStream ? <span className="ml-auto rounded bg-amber-400/10 px-1 py-0.5 text-[7px] font-bold text-amber-300">PUBLIC</span> : channel.isDemo ? <span className="ml-auto rounded bg-amber-400/10 px-1 py-0.5 text-[7px] font-bold text-amber-300">DEMO</span> : null}</div>
            <p className="mt-1 truncate text-[9px] text-silver-dim">{channel.category} · {channel.country}</p>
          </button>
        ))}
      </div>

      {!channels.length && !loading && <p className="py-14 text-center text-sm text-silver-dim">No channels match those filters.</p>}

      <div className="mt-8 flex flex-col items-center gap-3">
        <p className="text-[11px] text-silver-dim">Showing {channels.length} of {total.toLocaleString()} channels</p>
        {page < pages && <button onClick={() => setPage((value) => value + 1)} disabled={loadingMore} className="btn-ghost">{loadingMore ? "Loading..." : "Load more channels"}</button>}
      </div>
    </div>
  );
}
