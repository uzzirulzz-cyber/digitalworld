import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Info, Play, Star } from "lucide-react";
import type { Media } from "../types";
import Poster from "./Poster";

export default function Hero({ items }: { items: Media[] }) {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (items.length < 2) return;
    const timer = window.setInterval(() => setIndex((value) => (value + 1) % items.length), 8000);
    return () => window.clearInterval(timer);
  }, [items.length]);
  if (!items.length) return null;
  const item = items[index];
  return (
    <section className="relative min-h-[74vh] overflow-hidden border-b border-white/[0.06] md:min-h-[82vh]">
      <Poster key={item.slug} title={item.title} image={item.backdropUrl ?? item.posterUrl} className="absolute inset-0 h-full w-full" eager />
      <div className="absolute inset-0 hero-vignette" />
      <div className="absolute inset-0 bg-gradient-to-t from-midnight via-transparent to-midnight/30" />
      <div className="relative mx-auto flex min-h-[74vh] max-w-[1500px] items-end px-4 pb-14 pt-36 md:min-h-[82vh] md:px-8 md:pb-20">
        <div className="max-w-2xl animate-fadeUp" key={item.slug}>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <span className="badge !border-electric-blue/35 !bg-electric-blue/10 text-electric-blue">{item.tags?.includes("original") ? "PLAYBEAT ORIGINAL" : "FEATURED PREMIERE"}</span>
            {item.isDemo && <span className="badge !border-amber-400/30 text-amber-300">DEMO STREAM</span>}
          </div>
          <h1 className="font-display text-4xl font-extrabold leading-[1.02] tracking-[-0.045em] text-white text-glow md:text-6xl lg:text-7xl">{item.title}</h1>
          <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-silver">
            <span className="flex items-center gap-1 font-bold text-amber-300"><Star size={13} fill="currentColor" />{item.rating.toFixed(1)}</span>
            <span>{item.year}</span><span className="h-1 w-1 rounded-full bg-silver-dim" />
            <span>{item.genres.join(" · ")}</span><span className="badge">{item.quality}</span>
          </div>
          <p className="mt-5 line-clamp-3 max-w-xl text-sm leading-relaxed text-silver/90 md:text-base">{item.synopsis}</p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link to={`/watch/${item.kind}/${item.slug}`} className="btn-primary !px-6 !py-3"><Play size={17} fill="white" /> Play now</Link>
            <Link to={`/${item.kind}/${item.slug}`} className="btn-ghost !px-5 !py-3"><Info size={16} /> More details</Link>
          </div>
        </div>
        <div className="ml-auto hidden items-center gap-2 self-end lg:flex">
          {items.map((slide, slideIndex) => (
            <button key={slide.slug} onClick={() => setIndex(slideIndex)} aria-label={`Show ${slide.title}`} className={`h-1 rounded-full transition-all ${slideIndex === index ? "w-9 bg-white" : "w-4 bg-white/30 hover:bg-white/60"}`} />
          ))}
        </div>
      </div>
    </section>
  );
}
