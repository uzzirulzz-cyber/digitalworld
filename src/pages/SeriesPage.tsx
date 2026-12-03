import { useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import MediaCard from "../components/MediaCard";
import { ErrorState, PageLoader } from "../components/Feedback";
import { api } from "../lib/api";
import type { Media } from "../types";

const genres = ["All", "Drama", "Thriller", "Comedy", "Sci-Fi", "Mystery", "Action", "Romance", "Documentary", "Adventure"];

export default function SeriesPage() {
  const [items, setItems] = useState<Media[]>([]);
  const [genre, setGenre] = useState("All");
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    api<{ items: Media[] }>("/content?kind=series").then((data) => setItems(data.items)).catch((reason: Error) => setError(reason.message));
  }, [reload]);

  const filtered = useMemo(() => items.filter((item) => (genre === "All" || item.genres.includes(genre)) && (!query || item.title.toLowerCase().includes(query.toLowerCase()))), [items, genre, query]);
  if (error) return <ErrorState message={error} retry={() => setReload((value) => value + 1)} />;
  if (!items.length) return <PageLoader label="Opening the series collection" />;

  return (
    <div className="mx-auto max-w-[1500px] px-4 pb-10 pt-24 md:px-8 md:pt-28">
      <div className="relative overflow-hidden rounded-2xl border border-white/[0.09] bg-gradient-to-r from-violet-500/[0.14] via-navy to-electric-blue/[0.08] p-6 md:p-10">
        <div className="absolute -right-16 -top-20 h-64 w-64 rounded-full bg-violet-500/10 blur-3xl" />
        <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-violet-300">Playbeat series</p>
        <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-white md:text-5xl">One more episode.</h1>
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-silver-dim">Character-led originals, addictive mysteries and stories built to be lived in.</p>
      </div>
      <div className="mt-7 flex flex-col gap-3 md:flex-row md:items-center">
        <div className="relative max-w-sm flex-1"><Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-silver-dim" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search series..." className="input !pl-10" /></div>
        <div className="no-scrollbar flex gap-2 overflow-x-auto md:ml-auto">
          {genres.map((item) => <button key={item} onClick={() => setGenre(item)} className={`whitespace-nowrap rounded-full px-4 py-1.5 text-[11px] font-semibold transition ${genre === item ? "bg-gradient-to-r from-violet-400 to-electric-blue text-white" : "glass text-silver-dim hover:text-white"}`}>{item}</button>)}
        </div>
      </div>
      <p className="mt-5 text-[11px] text-silver-dim">{filtered.length} series</p>
      {filtered.length ? <div className="mt-4 grid grid-cols-2 gap-x-3.5 gap-y-7 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">{filtered.map((item) => <MediaCard key={item.slug} item={item} />)}</div> : <p className="py-16 text-center text-sm text-silver-dim">No series match those filters.</p>}
    </div>
  );
}
