import { useState } from "react";

function hueFor(value: string) {
  return [...value].reduce((total, char) => total + char.charCodeAt(0), 0) % 360;
}

interface PosterProps {
  title: string;
  image?: string;
  subtitle?: string;
  kind?: string;
  className?: string;
  hue?: number;
  eager?: boolean;
}

export default function Poster({ title, image, subtitle, kind, className = "", hue, eager = false }: PosterProps) {
  const [failed, setFailed] = useState(false);
  const baseHue = hue ?? hueFor(title);
  return (
    <div className={`relative overflow-hidden bg-navy ${className}`} style={{ background: `radial-gradient(120% 90% at 75% 10%, hsla(${(baseHue + 45) % 360} 78% 46% / .62), transparent 55%), linear-gradient(145deg, hsl(${baseHue} 48% 22%), hsl(${baseHue} 45% 7%))` }}>
      {image && !failed && (
        <img src={image} alt="" onError={() => setFailed(true)} loading={eager ? "eager" : "lazy"}
          className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-105" />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-midnight via-midnight/20 to-transparent" />
      {(!image || failed) && (
        <div className="absolute inset-0 flex flex-col justify-end p-4">
          <span className="text-[9px] font-bold uppercase tracking-[0.35em] text-white/45">{kind === "series" ? "Playbeat Series" : "Playbeat Feature"}</span>
          <span className="mt-2 font-display text-2xl font-extrabold leading-[1.05] text-white">{title}</span>
          {subtitle && <span className="mt-2 text-[10px] text-white/55">{subtitle}</span>}
        </div>
      )}
      {image && !failed && subtitle && (
        <div className="absolute inset-x-0 bottom-0 p-4">
          <p className="line-clamp-2 font-display text-sm font-bold text-white">{title}</p>
          <p className="mt-1 text-[10px] text-white/55">{subtitle}</p>
        </div>
      )}
    </div>
  );
}
