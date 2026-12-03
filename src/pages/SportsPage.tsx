import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarDays, MapPin, Play, Trophy } from "lucide-react";
import Poster from "../components/Poster";
import { ErrorState, PageLoader } from "../components/Feedback";
import { api, formatDate } from "../lib/api";
import type { SportEvent } from "../types";

function useNow() {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(timer); }, []);
  return now;
}

const countdown = (ms: number) => {
  if (ms <= 0) return "Starting soon";
  const days = Math.floor(ms / 86400000);
  const hours = Math.floor((ms % 86400000) / 3600000);
  const minutes = Math.floor((ms % 3600000) / 60000);
  const seconds = Math.floor((ms % 60000) / 1000);
  return days ? `${days}d ${hours}h ${minutes}m` : `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
};

export default function SportsPage() {
  const [events, setEvents] = useState<SportEvent[]>([]);
  const [sport, setSport] = useState("All");
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const now = useNow();

  useEffect(() => { api<{ items: SportEvent[] }>("/sports").then((data) => setEvents(data.items)).catch((reason: Error) => setError(reason.message)); }, [reload]);
  const live = useMemo(() => events.filter((event) => event.status === "LIVE"), [events]);
  const upcoming = useMemo(() => events.filter((event) => event.status === "UPCOMING" && (sport === "All" || event.sport === sport)).sort((a, b) => +new Date(a.startAt) - +new Date(b.startAt)), [events, sport]);
  const sports = ["All", ...Array.from(new Set(events.map((event) => event.sport)))];

  if (error) return <ErrorState message={error} retry={() => setReload((value) => value + 1)} />;
  if (!events.length) return <PageLoader label="Loading the sports centre" />;

  return (
    <div className="mx-auto max-w-[1500px] px-4 pb-10 pt-24 md:px-8 md:pt-28">
      <div className="flex items-center gap-3"><span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-electric-red/25 bg-electric-red/10"><Trophy className="text-electric-red" size={23} /></span><div><p className="text-[9px] font-bold uppercase tracking-[0.3em] text-electric-red">Playbeat sport</p><h1 className="font-display text-3xl font-extrabold tracking-tight text-white md:text-4xl">Live Sports Centre</h1></div></div>
      <p className="mt-3 max-w-2xl text-sm text-silver-dim">Football, cricket, basketball, tennis, Formula 1, combat sports and the world's biggest tournaments. Live streams shown here are licensed or clearly labelled demonstrations.</p>

      <section className="mt-8">
        <div className="mb-4 flex items-center justify-between"><h2 className="section-title"><span className="h-6 w-1 rounded-full bg-electric-red" />Live Now</h2><span className="flex items-center gap-1.5 text-[10px] text-silver-dim"><span className="h-1.5 w-1.5 animate-pulseDot rounded-full bg-electric-red" />{live.length} events</span></div>
        <div className="grid gap-5 sm:grid-cols-2">
          {live.map((event) => (
            <div key={event.slug} className="overflow-hidden rounded-2xl border border-white/[0.08] bg-white/[0.03] shadow-card">
              <Link to={`/watch/event/${event.slug}`} className="group relative block h-52 overflow-hidden">
                <Poster title={`${event.home} vs ${event.away}`} image={event.posterUrl} subtitle={event.league} className="h-full w-full" />
                <span className="absolute left-3 top-3 badge !border-0 !bg-electric-red font-bold text-white"><span className="h-1.5 w-1.5 animate-pulseDot rounded-full bg-white" />LIVE</span>
                {event.isDemo && <span className="absolute right-3 top-3 badge !border-amber-400/30 !bg-black/60 text-amber-300">DEMO STREAM</span>}
                <div className="absolute inset-0 flex items-center justify-center bg-black/25 opacity-0 transition group-hover:opacity-100"><span className="flex h-14 w-14 items-center justify-center rounded-full border border-white/30 bg-white/15 backdrop-blur"><Play size={21} fill="white" className="ml-0.5 text-white" /></span></div>
              </Link>
              <div className="p-4"><div className="font-display text-base font-bold text-white">{event.home} <span className="font-medium text-silver-dim">vs</span> {event.away}</div>{event.score && <p className="mt-1 font-mono text-sm font-bold text-electric-blue">{event.score}</p>}<p className="mt-2 flex items-center gap-1.5 text-[10px] text-silver-dim"><MapPin size={11} />{event.venue} · {event.league}</p></div>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-12">
        <h2 className="section-title"><CalendarDays size={19} className="text-electric-blue" />Upcoming Matches</h2>
        <div className="no-scrollbar mt-4 flex gap-2 overflow-x-auto pb-2">{sports.map((item) => <button key={item} onClick={() => setSport(item)} className={`whitespace-nowrap rounded-full px-4 py-1.5 text-[11px] font-semibold transition ${sport === item ? "bg-electric-blue text-midnight" : "glass text-silver-dim hover:text-white"}`}>{item}</button>)}</div>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {upcoming.map((event) => (
            <article key={event.slug} className="glass rounded-2xl p-5 transition hover:bg-white/[0.07]">
              <div className="flex items-center justify-between gap-3"><span className="badge">{event.sport}</span><span className="font-mono text-[11px] font-bold text-electric-blue">{countdown(+new Date(event.startAt) - now)}</span></div>
              <h3 className="mt-4 font-display text-base font-bold text-white">{event.home} <span className="font-medium text-silver-dim">vs</span> {event.away}</h3>
              <p className="mt-1.5 text-[10px] text-silver-dim">{event.league}</p>
              <p className="mt-2 flex items-center gap-1.5 text-[10px] text-silver-dim"><MapPin size={11} />{event.venue}</p>
              <div className="mt-4 flex items-center justify-between border-t border-white/[0.06] pt-3"><span className="text-[10px] text-silver">{formatDate(event.startAt, { weekday: "short", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}</span><Link to={`/watch/event/${event.slug}`} className="text-[10px] font-bold text-electric-blue hover:underline">Event centre →</Link></div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
