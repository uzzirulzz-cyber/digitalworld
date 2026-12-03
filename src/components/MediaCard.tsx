import { Link } from "react-router-dom";
import { Play, Star } from "lucide-react";
import Poster from "./Poster";
import type { Media } from "../types";

export default function MediaCard({ item, compact = false }: { item: Media; compact?: boolean }) {
  const href = `/${item.kind}/${item.slug}`;
  return (
    <article className="group relative min-w-0">
      <Link to={href} aria-label={`View ${item.title}`} className="block">
        <div className={`relative ${compact ? "aspect-[16/9]" : "aspect-[2/3]"} overflow-hidden rounded-xl border border-white/[0.07] shadow-card transition duration-300 group-hover:-translate-y-1 group-hover:border-white/20 group-hover:shadow-glow`}>
          <Poster title={item.title} image={item.posterUrl} subtitle={`${item.year} · ${item.genres[0] ?? ""}`} kind={item.kind} className="h-full w-full" />
          {item.tags?.includes("original") && <span className="absolute left-2.5 top-2.5 rounded-md bg-black/55 px-2 py-1 text-[8px] font-bold tracking-[0.14em] text-electric-blue backdrop-blur">PB ORIGINAL</span>}
          {item.isDemo && <span className="absolute right-2.5 top-2.5 rounded-md border border-amber-400/30 bg-black/60 px-2 py-1 text-[8px] font-semibold text-amber-300 backdrop-blur">DEMO</span>}
          <div className="absolute inset-0 flex items-center justify-center bg-black/35 opacity-0 transition duration-300 group-hover:opacity-100">
            <span className="flex h-12 w-12 items-center justify-center rounded-full border border-white/30 bg-white/15 backdrop-blur-md">
              <Play size={18} fill="white" className="ml-0.5 text-white" />
            </span>
          </div>
          <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 bg-gradient-to-t from-black/85 to-transparent px-3 pb-2.5 pt-8">
            <span className="text-[10px] font-medium text-white/65">{item.year} · {item.genres.slice(0, 2).join(" / ")}</span>
            <span className="flex items-center gap-1 text-[10px] font-bold text-amber-300"><Star size={10} fill="currentColor" />{item.rating.toFixed(1)}</span>
          </div>
        </div>
      </Link>
      <div className="mt-2.5 flex items-start justify-between gap-2 px-0.5">
        <div className="min-w-0">
          <Link to={href} className="block truncate text-[13px] font-semibold text-white transition-colors hover:text-electric-blue">{item.title}</Link>
          <p className="mt-0.5 truncate text-[10px] text-silver-dim">{item.region} · {item.quality}</p>
        </div>
        <Link to={`/watch/${item.kind}/${item.slug}`} aria-label={`Play ${item.title}`} className="shrink-0 rounded-full border border-white/10 p-1.5 text-silver-dim transition hover:border-electric-blue/50 hover:text-electric-blue">
          <Play size={11} fill="currentColor" />
        </Link>
      </div>
    </article>
  );
}
