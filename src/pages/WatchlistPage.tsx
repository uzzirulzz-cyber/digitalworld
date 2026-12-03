import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Bookmark, X } from "lucide-react";
import MediaCard from "../components/MediaCard";
import { ErrorState, PageLoader } from "../components/Feedback";
import { useApp } from "../context/AppContext";
import { api } from "../lib/api";
import type { Media } from "../types";

export default function WatchlistPage() {
  const { user, toggleWatchlist } = useApp();
  const [items, setItems] = useState<Media[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ items: Media[] }>("/user/watchlist").then((data) => setItems(data.items)).catch((reason: Error) => setError(reason.message)).finally(() => setLoading(false));
  }, []);
  const remove = async (slug: string) => {
    try { await toggleWatchlist(slug); setItems((current) => current.filter((item) => item.slug !== slug)); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Could not update watchlist."); }
  };

  if (loading) return <PageLoader label="Opening your watchlist" />;
  if (error) return <ErrorState message={error} />;
  return (
    <div className="mx-auto max-w-[1500px] px-4 pb-10 pt-24 md:px-8 md:pt-28">
      <h1 className="flex items-center gap-3 font-display text-3xl font-extrabold text-white"><Bookmark className="text-electric-blue" size={25} />My Watchlist</h1>
      <p className="mt-2 text-sm text-silver-dim">{items.length} saved title{items.length === 1 ? "" : "s"} for {user?.name}</p>
      {!items.length ? (
        <div className="mt-8 rounded-2xl border border-white/[0.07] py-16 text-center"><Bookmark size={28} className="mx-auto text-white/20" /><p className="mt-4 font-display text-lg font-bold text-white">Your watchlist is empty.</p><p className="mt-2 text-xs text-silver-dim">Use the watchlist button on any title to keep it here.</p><Link to="/movies" className="btn-primary mt-5">Browse movies</Link></div>
      ) : (
        <div className="mt-7 grid grid-cols-2 gap-x-3.5 gap-y-7 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {items.map((item) => <div key={item.slug} className="relative"><MediaCard item={item} /><button onClick={() => remove(item.slug)} aria-label={`Remove ${item.title} from watchlist`} className="absolute right-2 top-2 rounded-full border border-white/20 bg-black/70 p-1.5 text-white/70 backdrop-blur transition hover:text-white"><X size={12} /></button></div>)}
        </div>
      )}
    </div>
  );
}
