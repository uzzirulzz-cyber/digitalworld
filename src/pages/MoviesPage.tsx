import { useEffect, useMemo, useState } from "react";
import { Filter, Search, SlidersHorizontal, X } from "lucide-react";
import MediaCard from "../components/MediaCard";
import { ErrorState, PageLoader } from "../components/Feedback";
import { api } from "../lib/api";
import type { Media } from "../types";

const regions = ["All", "Hollywood", "Bollywood", "South Indian", "Bengali", "Korean", "Chinese", "Turkish", "Pakistani", "International"];
const genres = ["All", "Action", "Comedy", "Romance", "Thriller", "Horror", "Sci-Fi", "Drama", "Documentary", "Mystery", "Adventure"];

export default function MoviesPage() {
  const [items, setItems] = useState<Media[]>([]);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const [region, setRegion] = useState("All");
  const [genre, setGenre] = useState("All");
  const [quality, setQuality] = useState("All");
  const [language, setLanguage] = useState("All");
  const [sort, setSort] = useState("newest");
  const [query, setQuery] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);

  useEffect(() => {
    setError("");
    api<{ items: Media[] }>("/content?kind=movie").then((data) => setItems(data.items)).catch((reason: Error) => setError(reason.message));
  }, [reload]);

  const languages = useMemo(() => ["All", ...Array.from(new Set(items.map((item) => item.language))).sort()], [items]);
  const qualities = useMemo(() => ["All", ...Array.from(new Set(items.map((item) => item.quality))).sort()], [items]);
  const filtered = useMemo(() => {
    const result = items.filter((item) =>
      (region === "All" || item.region === region) &&
      (genre === "All" || item.genres.includes(genre)) &&
      (quality === "All" || item.quality === quality) &&
      (language === "All" || item.language === language) &&
      (!query || `${item.title} ${item.synopsis} ${item.genres.join(" ")}`.toLowerCase().includes(query.toLowerCase())),
    );
    return result.sort((a, b) => sort === "rating" ? b.rating - a.rating : sort === "year" ? b.year - a.year : b.year - a.year || b.rating - a.rating);
  }, [items, region, genre, quality, language, query, sort]);

  if (error) return <ErrorState message={error} retry={() => setReload((value) => value + 1)} />;
  if (!items.length) return <PageLoader label="Loading the movie library" />;

  return (
    <div className="mx-auto max-w-[1500px] px-4 pb-10 pt-24 md:px-8 md:pt-28">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div><p className="text-[10px] font-bold uppercase tracking-[0.3em] text-electric-blue">The cinema collection</p><h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-white md:text-5xl">Movies without borders.</h1><p className="mt-2 max-w-xl text-sm text-silver-dim">Hollywood, Bollywood, South Indian, Korean, Turkish, Pakistani and international cinema.</p></div>
        <div className="flex items-center gap-2"><span className="text-[11px] text-silver-dim">{filtered.length} titles</span><button onClick={() => setFiltersOpen((value) => !value)} className="btn-ghost lg:hidden"><SlidersHorizontal size={14} />Filters</button></div>
      </div>

      <div className="mt-7 flex flex-col gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.025] p-3 md:flex-row">
        <div className="relative flex-1"><Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-silver-dim" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search the film library..." className="input !pl-10" /></div>
        <select value={sort} onChange={(event) => setSort(event.target.value)} className="input md:w-44"><option value="newest">Newest first</option><option value="rating">Highest rated</option><option value="year">Release year</option></select>
        <button onClick={() => { setRegion("All"); setGenre("All"); setQuality("All"); setLanguage("All"); setQuery(""); }} className="btn-ghost justify-center"><X size={14} />Reset</button>
      </div>

      <div className={`mt-4 grid gap-3 rounded-2xl border border-white/[0.07] p-4 sm:grid-cols-2 lg:grid-cols-4 ${filtersOpen ? "block" : "hidden lg:grid"}`}>
        <FilterSelect label="Region" value={region} onChange={setRegion} values={regions} />
        <FilterSelect label="Genre" value={genre} onChange={setGenre} values={genres} />
        <FilterSelect label="Quality" value={quality} onChange={setQuality} values={qualities} />
        <FilterSelect label="Audio language" value={language} onChange={setLanguage} values={languages} />
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-2">
        <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-silver-dim"><Filter size={12} />Quick filters</span>
        {regions.slice(1).map((item) => <button key={item} onClick={() => setRegion(region === item ? "All" : item)} className={`rounded-full px-3 py-1 text-[10px] font-semibold transition ${region === item ? "bg-electric-blue text-midnight" : "border border-white/10 text-silver-dim hover:text-white"}`}>{item}</button>)}
      </div>

      {filtered.length ? (
        <div className="mt-7 grid grid-cols-2 gap-x-3.5 gap-y-7 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">{filtered.map((item) => <MediaCard key={item.slug} item={item} />)}</div>
      ) : (
        <div className="mt-12 rounded-2xl border border-white/[0.07] py-16 text-center"><p className="font-display text-lg font-bold text-white">No films match those filters.</p><p className="mt-2 text-xs text-silver-dim">Try another region, genre or search phrase.</p></div>
      )}
    </div>
  );
}

function FilterSelect({ label, value, onChange, values }: { label: string; value: string; onChange: (value: string) => void; values: string[] }) {
  return <label><span className="mb-1.5 block text-[9px] font-bold uppercase tracking-[0.16em] text-silver-dim">{label}</span><select value={value} onChange={(event) => onChange(event.target.value)} className="input">{values.map((item) => <option key={item}>{item}</option>)}</select></label>;
}
