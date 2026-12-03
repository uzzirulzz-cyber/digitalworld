import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { LoaderCircle, Search, X } from "lucide-react";
import { useApp } from "../context/AppContext";
import { api } from "../lib/api";
import type { Media } from "../types";
import Poster from "./Poster";

export default function SearchOverlay() {
  const { searchOpen, setSearchOpen } = useApp();
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<Media[]>([]);
  const [loading, setLoading] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!searchOpen) return;
    setQuery("");
    setItems([]);
    const timer = window.setTimeout(() => input.current?.focus(), 80);
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setSearchOpen(false); };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => { window.clearTimeout(timer); document.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [searchOpen, setSearchOpen]);

  useEffect(() => {
    if (!searchOpen || query.trim().length < 2) { setItems([]); return; }
    setLoading(true);
    const timer = window.setTimeout(() => {
      api<{ items: Media[] }>(`/content?q=${encodeURIComponent(query.trim())}&limit=20`)
        .then((data) => setItems(data.items))
        .catch(() => setItems([]))
        .finally(() => setLoading(false));
    }, 250);
    return () => window.clearTimeout(timer);
  }, [query, searchOpen]);

  if (!searchOpen) return null;
  return (
    <div className="fixed inset-0 z-[80] bg-midnight/90 backdrop-blur-xl" role="dialog" aria-modal="true" aria-label="Search Playbeat">
      <div className="mx-auto max-w-4xl px-4 pt-24 md:pt-32">
        <div className="flex items-center gap-3 rounded-2xl border border-white/[0.12] bg-white/[0.06] px-5 py-4 shadow-card">
          <Search size={20} className="text-electric-blue" />
          <input ref={input} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search movies, series, genres..." className="min-w-0 flex-1 bg-transparent text-lg text-white outline-none placeholder:text-silver-dim" />
          {loading && <LoaderCircle size={17} className="animate-spin text-silver-dim" />}
          <button onClick={() => setSearchOpen(false)} className="rounded-full p-1 text-silver-dim hover:text-white" aria-label="Close search"><X size={19} /></button>
        </div>
        <div className="mt-6 max-h-[60vh] overflow-y-auto pr-1">
          {query.trim().length < 2 && <p className="text-center text-xs text-silver-dim">Type at least two characters to search the full catalogue.</p>}
          {query.trim().length >= 2 && !loading && items.length === 0 && <p className="text-center text-xs text-silver-dim">No titles matched “{query}”.</p>}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {items.map((item) => (
              <Link key={item.slug} to={`/${item.kind}/${item.slug}`} onClick={() => setSearchOpen(false)} className="group flex items-center gap-3 rounded-xl border border-white/[0.07] bg-white/[0.035] p-2 transition hover:border-white/20 hover:bg-white/[0.07]">
                <Poster title={item.title} image={item.posterUrl} className="h-16 w-12 shrink-0 rounded-lg" />
                <div className="min-w-0"><p className="truncate text-xs font-semibold text-white group-hover:text-electric-blue">{item.title}</p><p className="mt-1 text-[10px] text-silver-dim">{item.year} · {item.kind}</p></div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
