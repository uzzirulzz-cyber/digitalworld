import { Link } from "react-router-dom";
import { Globe2 } from "lucide-react";

export default function Footer() {
  return (
    <footer className="mt-16 border-t border-white/[0.07] bg-[#04070d]">
      <div className="mx-auto max-w-[1500px] px-4 py-12 md:px-8">
        <div className="grid gap-9 md:grid-cols-[1.5fr_1fr_1fr_1fr]">
          <div>
            <Link to="/" className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-electric-blue to-electric-red"><span className="ml-0.5 h-0 w-0 border-y-[5px] border-l-[8px] border-y-transparent border-l-white" /></span>
              <span className="font-display text-sm font-extrabold tracking-wide text-white">PLAYBEAT DIGITAL WORLD</span>
            </Link>
            <p className="mt-4 max-w-xs text-xs leading-relaxed text-silver-dim">Your World. Your Entertainment. Premium cinema, original series, live sport and licensed television in one place.</p>
            <div className="mt-5 flex items-center gap-2 text-[10px] text-silver-dim"><Globe2 size={13} className="text-electric-blue" />Available globally · English, हिन्दी, اردو, 한국어</div>
          </div>
          <FooterColumn title="Explore" links={[["Movies", "/movies"], ["Web series", "/series"], ["Live sports", "/sports"], ["Live TV", "/live-tv"], ["Membership", "/plans"], ["Get the app", "/app"]]} />
          <FooterColumn title="Account" links={[["My account", "/account"], ["Watchlist", "/watchlist"], ["Sign in", "/auth"], ["Help centre", "/support"]]} />
          <FooterColumn title="Legal" links={[["Privacy policy", "/legal/privacy"], ["Terms of use", "/legal/terms"], ["Refund policy", "/legal/refund"]]} />
        </div>
        <div className="mt-10 flex flex-col justify-between gap-3 border-t border-white/[0.06] pt-6 text-[10px] text-silver-dim md:flex-row">
          <p>© {new Date().getFullYear()} Playbeat Digital World. All rights reserved.</p>
          <p>Demo catalogue uses public test streams and is clearly labelled. Production streams require distribution rights.</p>
        </div>
      </div>
    </footer>
  );
}

function FooterColumn({ title, links }: { title: string; links: [string, string][] }) {
  return <div><h3 className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/70">{title}</h3><div className="mt-4 flex flex-col gap-2.5">{links.map(([label, to]) => <Link key={to} to={to} className="text-xs text-silver-dim transition hover:text-white">{label}</Link>)}</div></div>;
}
