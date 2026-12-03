import { useEffect, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { Bell, Bookmark, ChevronDown, Download, LayoutDashboard, LogOut, Menu, Search, Shield, UserRound, X } from "lucide-react";
import { useApp } from "../context/AppContext";
import { InstallButton } from "./InstallApp";

const links = [
  { to: "/", label: "Home" },
  { to: "/movies", label: "Movies" },
  { to: "/series", label: "Series" },
  { to: "/sports", label: "Sports" },
  { to: "/live-tv", label: "Live TV" },
  { to: "/plans", label: "Plans" },
];

export default function Navbar() {
  const { user, logout, subscription, setSearchOpen, profiles } = useApp();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  useEffect(() => { setMenuOpen(false); setAccountOpen(false); }, [location.pathname]);

  const signOut = async () => { await logout(); navigate("/"); };
  const admin = user?.roles.some((role) => role !== "USER");

  return (
    <header className={`fixed inset-x-0 top-0 z-50 transition-all duration-300 ${scrolled || menuOpen ? "border-b border-white/[0.08] bg-midnight/90 backdrop-blur-2xl" : "bg-gradient-to-b from-midnight/90 to-transparent"}`}>
      <div className="mx-auto flex h-16 max-w-[1500px] items-center gap-6 px-4 md:h-[72px] md:px-8">
        <Link to="/" className="group flex shrink-0 items-center gap-2.5" aria-label="Playbeat Digital World home">
          <span className="relative flex h-9 w-9 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-amber-400 via-orange-500 to-cyan-500 shadow-[0_0_24px_rgba(245,166,35,.35)]">
            <span className="ml-0.5 h-0 w-0 border-y-[6px] border-l-[9px] border-y-transparent border-l-white" />
          </span>
          <span className="hidden sm:block">
            <span className="block font-display text-[15px] font-extrabold leading-none tracking-[-0.02em] text-white">PLAYBEAT</span>
            <span className="mt-1 block text-[8px] font-semibold tracking-[0.26em] text-silver-dim">DIGITAL WORLD</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-1 lg:flex" aria-label="Primary navigation">
          {links.map((link) => <NavLink key={link.to} to={link.to} end={link.to === "/"} className={({ isActive }) => `rounded-lg px-3 py-2 text-[12px] font-semibold transition ${isActive ? "text-white" : "text-silver-dim hover:text-white"}`}>{link.label}</NavLink>)}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <InstallButton />
          <button onClick={() => setSearchOpen(true)} className="rounded-full border border-white/[0.09] bg-white/[0.04] p-2.5 text-silver transition hover:border-white/20 hover:text-white" aria-label="Search"><Search size={16} /></button>
          <Link to="/watchlist" className="hidden rounded-full border border-white/[0.09] bg-white/[0.04] p-2.5 text-silver transition hover:border-white/20 hover:text-white sm:block" aria-label="Watchlist"><Bookmark size={16} /></Link>
          <Link to="/account" className="hidden rounded-full border border-white/[0.09] bg-white/[0.04] p-2.5 text-silver transition hover:border-white/20 hover:text-white sm:block" aria-label="Notifications"><Bell size={16} /></Link>
          {user ? (
            <div className="relative">
              <button onClick={() => setAccountOpen((value) => !value)} className="flex items-center gap-2 rounded-full border border-white/[0.1] bg-white/[0.05] py-1 pl-1 pr-2.5 transition hover:bg-white/[0.09]" aria-expanded={accountOpen}>
                {user.avatarUrl ? <img src={user.avatarUrl} alt="" className="h-7 w-7 rounded-full object-cover" /> : <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-electric-blue/80 to-electric-red/70 text-[11px] font-bold text-white">{user.name.charAt(0).toUpperCase()}</span>}
                <ChevronDown size={13} className="text-silver-dim" />
              </button>
              {accountOpen && (
                <div className="absolute right-0 top-[calc(100%+10px)] w-60 overflow-hidden rounded-xl border border-white/10 bg-navy/95 p-2 shadow-card backdrop-blur-2xl">
                  <div className="border-b border-white/[0.07] px-3 py-2.5">
                    <p className="truncate text-xs font-semibold text-white">{user.name}</p>
                    <p className="mt-0.5 truncate text-[10px] text-silver-dim">{user.email}</p>
                    <span className="mt-2 inline-flex rounded-full border border-electric-blue/30 bg-electric-blue/10 px-2 py-0.5 text-[9px] font-bold text-electric-blue">{subscription?.plan ?? "FREE"} MEMBER</span>
                  </div>
                  <Link to="/account" className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs text-silver hover:bg-white/[0.07] hover:text-white"><UserRound size={14} />Account & profiles</Link>
                  <Link to="/watchlist" className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs text-silver hover:bg-white/[0.07] hover:text-white sm:hidden"><Bookmark size={14} />My watchlist</Link>
                  {profiles.length > 0 && <p className="px-3 pb-1 pt-2 text-[9px] uppercase tracking-widest text-silver-dim">{profiles.length} profile{profiles.length === 1 ? "" : "s"}</p>}
                  {admin && <Link to="/admin" className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs text-silver hover:bg-white/[0.07] hover:text-white"><Shield size={14} />Admin dashboard</Link>}
                  <button onClick={signOut} className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs text-rose-300 hover:bg-rose-400/10"><LogOut size={14} />Sign out</button>
                </div>
              )}
            </div>
          ) : (
            <Link to="/auth" className="btn-primary !px-4 !py-2 !text-[11px]">Sign in</Link>
          )}
          <button onClick={() => setMenuOpen((value) => !value)} className="rounded-full p-2 text-white lg:hidden" aria-label="Toggle menu">{menuOpen ? <X size={20} /> : <Menu size={20} />}</button>
        </div>
      </div>
      {menuOpen && (
        <nav className="border-t border-white/[0.06] px-4 py-4 lg:hidden">
          <div className="grid gap-1">
            {links.map((link) => <NavLink key={link.to} to={link.to} end={link.to === "/"} className={({ isActive }) => `rounded-lg px-3 py-2.5 text-sm font-semibold ${isActive ? "bg-white/[0.08] text-white" : "text-silver-dim"}`}>{link.label}</NavLink>)}
            <Link to="/app" className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold text-silver-dim"><Download size={15} />Get the app</Link>
            {admin && <Link to="/admin" className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold text-electric-blue"><LayoutDashboard size={15} />Admin dashboard</Link>}
          </div>
        </nav>
      )}
    </header>
  );
}
