import { useRef } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import MediaCard from "./MediaCard";
import type { Media } from "../types";

interface Props { title: string; items: Media[]; accent?: string; link?: string }

export default function ContentRow({ title, items, accent = "from-electric-blue to-electric-red", link }: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  if (!items.length) return null;
  const scroll = (direction: number) => scroller.current?.scrollBy({ left: direction * Math.max(320, scroller.current.clientWidth * .7), behavior: "smooth" });
  return (
    <section className="mx-auto mt-9 max-w-[1500px] px-4 md:px-8">
      <div className="mb-4 flex items-center justify-between gap-4">
        <h2 className="section-title"><span className={`h-6 w-1 rounded-full bg-gradient-to-b ${accent}`} />{title}</h2>
        <div className="flex items-center gap-2">
          {link && <Link to={link} className="mr-1 text-[11px] font-semibold text-electric-blue hover:underline">View all</Link>}
          <button onClick={() => scroll(-1)} aria-label={`Scroll ${title} left`} className="rounded-full border border-white/10 p-1.5 text-silver-dim transition hover:border-white/25 hover:text-white"><ChevronLeft size={15} /></button>
          <button onClick={() => scroll(1)} aria-label={`Scroll ${title} right`} className="rounded-full border border-white/10 p-1.5 text-silver-dim transition hover:border-white/25 hover:text-white"><ChevronRight size={15} /></button>
        </div>
      </div>
      <div ref={scroller} className="no-scrollbar flex snap-x snap-mandatory gap-3.5 overflow-x-auto pb-2">
        {items.map((item) => (
          <div key={item.slug} className="w-[148px] shrink-0 snap-start sm:w-[170px] md:w-[190px]">
            <MediaCard item={item} />
          </div>
        ))}
      </div>
    </section>
  );
}
