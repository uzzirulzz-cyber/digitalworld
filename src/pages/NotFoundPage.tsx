import { Link } from "react-router-dom";
import { Home } from "lucide-react";

export default function NotFoundPage() {
  return <div className="mx-auto flex min-h-[70vh] max-w-lg flex-col items-center justify-center px-4 pt-24 text-center"><p className="font-display text-7xl font-extrabold text-white/10">404</p><h1 className="mt-4 font-display text-2xl font-extrabold text-white">This scene isn't in the catalogue.</h1><p className="mt-2 text-sm text-silver-dim">The page may have moved, or the title is not available in your region.</p><Link to="/" className="btn-primary mt-6"><Home size={15} />Back to home</Link></div>;
}
