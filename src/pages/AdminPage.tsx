import { useEffect, useMemo, useState, type FormEvent } from "react";
import { BarChart3, Clapperboard, CreditCard, DollarSign, Edit3, Film, LoaderCircle, Megaphone, Plus, Radio, Save, Search, Shield, Tag, Trash2, Trophy, Users, X } from "lucide-react";
import { useApp } from "../context/AppContext";
import { api, formatDate, formatMoney } from "../lib/api";
import type { Episode, Media, Plan, SportEvent, User } from "../types";

type Tab = "overview" | "content" | "live" | "plans" | "users" | "support" | "promotions";
type AdminMedia = Omit<Media, "seasons"> & { published: boolean; streamUrl?: string; trailerUrl?: string; countries?: string[]; seasons?: { number: number; episodes: (Episode & { streamUrl: string })[] }[] };
type AdminChannel = { _id: string; slug: string; name: string; category: string; country: string; language: string; streamUrl: string; logoUrl?: string; licensed: boolean; isDemo: boolean; published: boolean; minimumPlan: string };
type AdminEvent = SportEvent & { streamUrl?: string; published: boolean; licensed: boolean };
type AdminUser = User & { _id: string };
type SupportTicket = { _id: string; name: string; email: string; subject: string; message: string; status: string; createdAt: string };
type Analytics = { users: number; subscribers: number; revenue: number; media: number; channels: number; events: number; byPlan: Record<string, number>; monthly: Record<string, number> };
type PromotionData = { promos: { _id: string; code: string; percentOff: number; active: boolean }[]; banners: { _id: string; title?: string; media?: string }[]; ads: { _id: string; name: string; mediaUrl: string }[] };

type ContentDraft = Omit<AdminMedia, "_id" | "slug" | "genres" | "countries"> & { genresText: string; countriesText: string };

const blankContent: ContentDraft = {
  kind: "movie", title: "", year: new Date().getFullYear(), genresText: "", countriesText: "ALL", region: "Hollywood", language: "English",
  audioLanguages: ["English"], rating: 7, duration: 100, quality: "HD", synopsis: "", posterUrl: "", backdropUrl: "", streamUrl: "", trailerUrl: "",
  minimumPlan: "FREE", isDemo: true, published: true, tags: [], subtitles: [], seasons: [],
};

export default function AdminPage() {
  const { user } = useApp();
  const allowed = useMemo(() => {
    const roles = user?.roles ?? [];
    const tabs: Tab[] = [];
    if (roles.includes("SUPER_ADMIN")) tabs.push("overview", "content", "live", "plans", "users", "support", "promotions");
    else if (roles.includes("CONTENT_MANAGER")) tabs.push("content", "live", "promotions");
    else if (roles.includes("MODERATOR")) tabs.push("users");
    else if (roles.includes("CUSTOMER_SUPPORT")) tabs.push("users", "support");
    return tabs;
  }, [user]);
  const [tab, setTab] = useState<Tab>(allowed[0] ?? "content");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [content, setContent] = useState<AdminMedia[]>([]);
  const [channels, setChannels] = useState<AdminChannel[]>([]);
  const [events, setEvents] = useState<AdminEvent[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [promotions, setPromotions] = useState<PromotionData>({ promos: [], banners: [], ads: [] });
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [contentDraft, setContentDraft] = useState<ContentDraft | null>(null);
  const [contentId, setContentId] = useState<string | null>(null);
  const [channelDraft, setChannelDraft] = useState<AdminChannel | null>(null);
  const [eventDraft, setEventDraft] = useState<AdminEvent | null>(null);

  useEffect(() => { if (!allowed.includes(tab)) setTab(allowed[0] ?? "content"); }, [allowed, tab]);

  const flash = (value: string) => { setNotice(value); setError(""); window.setTimeout(() => setNotice(""), 4000); };
  const fail = (reason: unknown) => setError(reason instanceof Error ? reason.message : "The operation could not be completed.");

  const load = async (target: Tab = tab) => {
    setLoading(true); setError("");
    try {
      if (target === "overview") setAnalytics(await api<Analytics>("/admin/analytics"));
      if (target === "content") setContent((await api<{ items: AdminMedia[] }>("/admin/content")).items);
      if (target === "live") {
        const [channelData, eventData] = await Promise.all([api<{ items: AdminChannel[] }>("/admin/channels"), api<{ items: AdminEvent[] }>("/admin/events")]);
        setChannels(channelData.items); setEvents(eventData.items);
      }
      if (target === "plans") setPlans((await api<{ items: Plan[] }>("/admin/plans")).items);
      if (target === "users") setUsers((await api<{ items: AdminUser[] }>("/admin/users")).items);
      if (target === "support") setTickets((await api<{ items: SupportTicket[] }>("/admin/support")).items);
      if (target === "promotions") setPromotions(await api<PromotionData>("/admin/promotions"));
    } catch (reason) { fail(reason); } finally { setLoading(false); }
  };
  useEffect(() => { void load(tab); }, [tab]);

  const openContent = (item?: AdminMedia) => {
    setContentId(item?._id ?? null);
    if (!item) { setContentDraft({ ...blankContent, seasons: [] }); return; }
    setContentDraft({
      ...blankContent, ...item, genresText: item.genres.join(", "), countriesText: (item.countries ?? ["ALL"]).join(", "),
      seasons: item.seasons?.map((season) => ({ number: season.number, episodes: season.episodes.map((episode) => ({ ...episode, streamUrl: episode.streamUrl ?? "" })) })) ?? [],
    });
  };

  const saveContent = async (event: FormEvent) => {
    event.preventDefault(); if (!contentDraft) return; setLoading(true); setError("");
    try {
      const payload = {
        ...contentDraft, genres: contentDraft.genresText.split(",").map((value) => value.trim()).filter(Boolean),
        countries: contentDraft.countriesText.split(",").map((value) => value.trim()).filter(Boolean),
        posterUrl: contentDraft.posterUrl || undefined, backdropUrl: contentDraft.backdropUrl || undefined,
        streamUrl: contentDraft.streamUrl || undefined, trailerUrl: contentDraft.trailerUrl || undefined,
        seasons: contentDraft.kind === "series" ? contentDraft.seasons?.map((season) => ({ ...season, episodes: season.episodes.map((episode) => ({ ...episode, thumbnailUrl: episode.thumbnailUrl || undefined })) })) : [],
      };
      delete (payload as Record<string, unknown>).genresText; delete (payload as Record<string, unknown>).countriesText; delete (payload as Record<string, unknown>)._id; delete (payload as Record<string, unknown>).slug;
      await api(contentId ? `/admin/content/${contentId}` : "/admin/content", { method: contentId ? "PATCH" : "POST", body: JSON.stringify(payload) });
      setContentDraft(null); setContentId(null); flash(contentId ? "Title updated." : "Title added to the catalogue."); await load("content");
    } catch (reason) { fail(reason); } finally { setLoading(false); }
  };

  const deleteContent = async (item: AdminMedia) => {
    if (!window.confirm(`Delete “${item.title}” from the catalogue?`)) return;
    try { await api(`/admin/content/${item._id}`, { method: "DELETE" }); setContent((current) => current.filter((entry) => entry._id !== item._id)); flash("Title deleted."); } catch (reason) { fail(reason); }
  };

  const openChannel = (item?: AdminChannel) => setChannelDraft(item ? { ...item } : { _id: "", slug: "", name: "", category: "Entertainment", country: "International", language: "English", streamUrl: "", licensed: true, isDemo: true, published: true, minimumPlan: "BASIC" });
  const saveChannel = async (event: FormEvent) => {
    event.preventDefault(); if (!channelDraft) return; setLoading(true);
    try {
      const payload = { ...channelDraft, logoUrl: channelDraft.logoUrl || undefined }; const id = channelDraft._id;
      delete (payload as Record<string, unknown>)._id;
      await api(id ? `/admin/channels/${id}` : "/admin/channels", { method: id ? "PATCH" : "POST", body: JSON.stringify(payload) });
      setChannelDraft(null); flash("Channel saved."); await load("live");
    } catch (reason) { fail(reason); } finally { setLoading(false); }
  };
  const deleteChannel = async (id: string) => { if (!window.confirm("Delete this channel?")) return; try { await api(`/admin/channels/${id}`, { method: "DELETE" }); await load("live"); flash("Channel deleted."); } catch (reason) { fail(reason); } };

  const openEvent = (item?: AdminEvent) => setEventDraft(item ? { ...item } : { _id: "", slug: "", home: "", away: "", league: "", sport: "Football", venue: "", startAt: new Date().toISOString(), status: "UPCOMING", licensed: true, isDemo: true, published: true, minimumPlan: "PREMIUM", streamUrl: "" });
  const saveEvent = async (event: FormEvent) => {
    event.preventDefault(); if (!eventDraft) return; setLoading(true);
    try {
      const payload = { ...eventDraft, streamUrl: eventDraft.streamUrl || undefined, posterUrl: eventDraft.posterUrl || undefined, score: eventDraft.score || undefined }; const id = eventDraft._id;
      delete (payload as Record<string, unknown>)._id;
      await api(id ? `/admin/events/${id}` : "/admin/events", { method: id ? "PATCH" : "POST", body: JSON.stringify(payload) });
      setEventDraft(null); flash("Sports event saved."); await load("live");
    } catch (reason) { fail(reason); } finally { setLoading(false); }
  };
  const deleteEvent = async (id: string) => { if (!window.confirm("Delete this event?")) return; try { await api(`/admin/events/${id}`, { method: "DELETE" }); await load("live"); flash("Event deleted."); } catch (reason) { fail(reason); } };

  const savePlan = async (plan: Plan) => {
    setLoading(true);
    try {
      await api(`/admin/plans/${plan.code}`, { method: "PATCH", body: JSON.stringify({ monthlyPrice: plan.monthlyPrice, yearlyPrice: plan.yearlyPrice, stripeMonthlyPriceId: plan.stripeMonthlyPriceId || "", stripeYearlyPriceId: plan.stripeYearlyPriceId || "" }) });
      flash(`${plan.name} pricing saved.`); await load("plans");
    } catch (reason) { fail(reason); } finally { setLoading(false); }
  };

  const saveRole = async (target: AdminUser, role: string) => {
    try {
      const roles = role === "SUPER_ADMIN" ? ["USER", "SUPER_ADMIN"] : [role];
      await api(`/admin/users/${target._id}/roles`, { method: "PATCH", body: JSON.stringify({ roles }) }); flash(`${target.name}'s role was updated.`); await load("users");
    } catch (reason) { fail(reason); }
  };

  const updateTicket = async (ticket: SupportTicket, status: string) => {
    try { await api(`/admin/support/${ticket._id}`, { method: "PATCH", body: JSON.stringify({ status }) }); await load("support"); } catch (reason) { fail(reason); }
  };

  const filteredContent = content.filter((item) => item.title.toLowerCase().includes(query.toLowerCase()));
  const maxRevenue = Math.max(1, ...Object.values(analytics?.monthly ?? {}));

  return (
    <div className="mx-auto max-w-[1500px] px-4 pb-10 pt-24 md:px-8 md:pt-28">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-[9px] font-bold uppercase tracking-[0.3em] text-electric-blue">Operations</p><h1 className="mt-1 flex items-center gap-3 font-display text-3xl font-extrabold text-white"><BarChart3 className="text-electric-blue" size={26} />Admin dashboard</h1></div><span className="badge !border-electric-blue/30 !bg-electric-blue/10 text-electric-blue">{user?.roles.filter((role) => role !== "USER").join(" · ")}</span></div>

      {notice && <div className="mt-4 rounded-xl border border-emerald-400/25 bg-emerald-400/10 px-4 py-3 text-xs text-emerald-200">{notice}</div>}
      {error && <div className="mt-4 rounded-xl border border-rose-400/25 bg-rose-400/10 px-4 py-3 text-xs text-rose-200">{error}</div>}

      <div className="no-scrollbar mt-6 flex gap-1 overflow-x-auto border-b border-white/[0.07]">
        {allowed.map((item) => <button key={item} onClick={() => setTab(item)} className={`whitespace-nowrap border-b-2 px-4 py-3 text-xs font-semibold capitalize transition ${tab === item ? "border-electric-blue text-white" : "border-transparent text-silver-dim hover:text-white"}`}>{item}</button>)}
      </div>

      {loading && <div className="flex items-center gap-2 py-4 text-[10px] text-silver-dim"><LoaderCircle size={13} className="animate-spin" />Syncing with the database...</div>}

      {tab === "overview" && <Overview analytics={analytics} maxRevenue={maxRevenue} />}

      {tab === "content" && (
        <section className="mt-6">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative"><Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-silver-dim" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search catalogue..." className="input !w-60 !py-2 !pl-9 !text-xs" /></div>
            <button onClick={() => openContent()} className="btn-primary ml-auto !py-2 !text-[11px]"><Plus size={14} />Add title</button>
          </div>
          <div className="glass mt-4 overflow-x-auto rounded-2xl">
            <table className="w-full min-w-[760px] text-left text-xs"><thead><tr className="border-b border-white/10 text-[9px] uppercase tracking-wider text-silver-dim"><th className="p-4">Title</th><th>Type</th><th>Region</th><th>Genres</th><th>Rating</th><th>Access</th><th>Status</th><th className="pr-4 text-right">Actions</th></tr></thead><tbody>{filteredContent.map((item) => <tr key={item._id} className="border-b border-white/[0.05] hover:bg-white/[0.03]"><td className="p-4"><p className="font-semibold text-white">{item.title}</p><p className="mt-0.5 text-[9px] text-silver-dim">{item.year} · {item.slug}</p></td><td><span className="badge">{item.kind}</span></td><td className="text-silver-dim">{item.region}</td><td className="text-silver-dim">{item.genres.slice(0, 2).join(", ")}</td><td className="font-semibold text-amber-300">{item.rating.toFixed(1)}</td><td><span className="badge">{item.minimumPlan}</span></td><td><span className={`badge ${item.published ? "!border-emerald-400/30 text-emerald-300" : "!border-rose-400/30 text-rose-300"}`}>{item.published ? "Published" : "Draft"}</span></td><td className="pr-4 text-right"><button onClick={() => openContent(item)} className="rounded-lg p-2 text-silver-dim hover:bg-white/10 hover:text-white" aria-label={`Edit ${item.title}`}><Edit3 size={14} /></button><button onClick={() => deleteContent(item)} className="rounded-lg p-2 text-silver-dim hover:bg-white/10 hover:text-rose-300" aria-label={`Delete ${item.title}`}><Trash2 size={14} /></button></td></tr>)}</tbody></table>
          </div>
          <p className="mt-3 text-[10px] text-silver-dim">{filteredContent.length} entries. Series episode streams are managed inside each title editor.</p>
        </section>
      )}

      {tab === "live" && (
        <div className="mt-6 space-y-8">
          <section><div className="flex items-center justify-between"><h2 className="section-title"><Radio size={17} className="text-electric-red" />Live TV channels</h2><button onClick={() => openChannel()} className="btn-primary !py-2 !text-[11px]"><Plus size={14} />Add channel</button></div><div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">{channels.map((channel) => <div key={channel._id} className="glass rounded-xl p-4"><div className="flex items-start justify-between gap-3"><div><p className="text-xs font-semibold text-white">{channel.name}</p><p className="mt-1 text-[9px] text-silver-dim">{channel.category} · {channel.country} · {channel.minimumPlan}</p></div><div><button onClick={() => openChannel(channel)} className="p-1.5 text-silver-dim hover:text-white" aria-label="Edit channel"><Edit3 size={13} /></button><button onClick={() => deleteChannel(channel._id)} className="p-1.5 text-silver-dim hover:text-rose-300" aria-label="Delete channel"><Trash2 size={13} /></button></div></div><div className="mt-3 flex items-center gap-2"><span className={`badge ${channel.licensed ? "!border-emerald-400/30 text-emerald-300" : "!border-amber-400/30 text-amber-300"}`}>{channel.licensed ? "Licensed" : "Unlicensed"}</span>{channel.isDemo && <span className="badge">Demo</span>}</div></div>)}</div></section>
          <section><div className="flex items-center justify-between"><h2 className="section-title"><Trophy size={17} className="text-electric-blue" />Sports events</h2><button onClick={() => openEvent()} className="btn-primary !py-2 !text-[11px]"><Plus size={14} />Add event</button></div><div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">{events.map((event) => <div key={event._id} className="glass rounded-xl p-4"><div className="flex items-start justify-between gap-3"><div><p className="text-xs font-semibold text-white">{event.home} vs {event.away}</p><p className="mt-1 text-[9px] text-silver-dim">{event.league} · {formatDate(event.startAt, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}</p></div><div><button onClick={() => openEvent(event)} className="p-1.5 text-silver-dim hover:text-white" aria-label="Edit event"><Edit3 size={13} /></button><button onClick={() => deleteEvent(event._id)} className="p-1.5 text-silver-dim hover:text-rose-300" aria-label="Delete event"><Trash2 size={13} /></button></div></div><div className="mt-3 flex items-center gap-2"><span className="badge">{event.sport}</span><span className="badge">{event.status}</span><span className="badge">{event.minimumPlan}</span></div></div>)}</div></section>
        </div>
      )}

      {tab === "plans" && (
        <section className="mt-6"><div className="flex items-center justify-between"><div><h2 className="section-title"><CreditCard size={18} className="text-electric-blue" />Plans & pricing</h2><p className="mt-1 text-[10px] text-silver-dim">Prices are read by the live site immediately. Stripe price IDs connect each plan to secure billing.</p></div></div><div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-4">{plans.map((plan) => <div key={plan.code} className="glass rounded-2xl p-5"><div className="flex items-center justify-between"><h3 className="font-display text-lg font-bold text-white">{plan.name}</h3><span className="badge">{plan.code}</span></div><label className="mt-4 block text-[9px] font-semibold uppercase tracking-wider text-silver-dim">Monthly price<input type="number" step="0.01" min="0" value={plan.monthlyPrice} onChange={(event) => setPlans((current) => current.map((item) => item.code === plan.code ? { ...item, monthlyPrice: Number(event.target.value) } : item))} className="input mt-1" /></label><label className="mt-3 block text-[9px] font-semibold uppercase tracking-wider text-silver-dim">Yearly price<input type="number" step="0.01" min="0" value={plan.yearlyPrice} onChange={(event) => setPlans((current) => current.map((item) => item.code === plan.code ? { ...item, yearlyPrice: Number(event.target.value) } : item))} className="input mt-1" /></label><label className="mt-3 block text-[9px] font-semibold uppercase tracking-wider text-silver-dim">Stripe monthly price ID<input value={plan.stripeMonthlyPriceId ?? ""} onChange={(event) => setPlans((current) => current.map((item) => item.code === plan.code ? { ...item, stripeMonthlyPriceId: event.target.value } : item))} placeholder="price_..." className="input mt-1 !text-[10px]" /></label><label className="mt-3 block text-[9px] font-semibold uppercase tracking-wider text-silver-dim">Stripe yearly price ID<input value={plan.stripeYearlyPriceId ?? ""} onChange={(event) => setPlans((current) => current.map((item) => item.code === plan.code ? { ...item, stripeYearlyPriceId: event.target.value } : item))} placeholder="price_..." className="input mt-1 !text-[10px]" /></label><button onClick={() => savePlan(plan)} className="btn-primary mt-4 w-full justify-center !py-2 !text-[10px]"><Save size={13} />Save plan</button></div>)}</div></section>
      )}

      {tab === "users" && (
        <section className="mt-6"><div className="flex items-center justify-between"><h2 className="section-title"><Users size={18} className="text-electric-blue" />Members</h2><span className="badge">{users.length} accounts</span></div><div className="glass mt-4 overflow-x-auto rounded-2xl"><table className="w-full min-w-[620px] text-left text-xs"><thead><tr className="border-b border-white/10 text-[9px] uppercase tracking-wider text-silver-dim"><th className="p-4">User</th><th>Joined</th><th>Verified</th><th>Role</th></tr></thead><tbody>{users.map((target) => <tr key={target._id} className="border-b border-white/[0.05]"><td className="p-4"><p className="font-semibold text-white">{target.name}</p><p className="mt-0.5 text-[9px] text-silver-dim">{target.email}</p></td><td className="text-silver-dim">{(target as AdminUser & { createdAt?: string }).createdAt ? formatDate((target as AdminUser & { createdAt?: string }).createdAt!) : "—"}</td><td>{target.emailVerified ? <span className="text-emerald-300">Yes</span> : <span className="text-amber-300">No</span>}</td><td>{user?.roles.includes("SUPER_ADMIN") ? <select value={target.roles.find((role) => role !== "USER") ?? "USER"} onChange={(event) => saveRole(target, event.target.value)} className="input !w-44 !py-1.5 !text-[10px]"><option value="USER">User</option><option value="SUPER_ADMIN">Super admin</option><option value="CONTENT_MANAGER">Content manager</option><option value="MODERATOR">Moderator</option><option value="CUSTOMER_SUPPORT">Customer support</option></select> : <span className="badge">{target.roles.join(", ")}</span>}</td></tr>)}</tbody></table></div></section>
      )}

      {tab === "support" && (
        <section className="mt-6"><h2 className="section-title"><Shield size={18} className="text-electric-blue" />Support inbox</h2><div className="mt-4 space-y-3">{tickets.map((ticket) => <div key={ticket._id} className="glass rounded-xl p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-semibold text-white">{ticket.subject}</p><p className="mt-1 text-[9px] text-silver-dim">{ticket.name} · {ticket.email} · {formatDate(ticket.createdAt)}</p></div><select value={ticket.status} onChange={(event) => updateTicket(ticket, event.target.value)} className="input !w-32 !py-1.5 !text-[10px]"><option>OPEN</option><option>PENDING</option><option>CLOSED</option></select></div><p className="mt-3 text-[11px] leading-relaxed text-silver">{ticket.message}</p></div>)}</div>{!tickets.length && <p className="mt-4 rounded-xl border border-white/[0.07] py-14 text-center text-xs text-silver-dim">No support tickets.</p>}</section>
      )}

      {tab === "promotions" && <Promotions current={promotions} reload={() => load("promotions")} flash={flash} fail={fail} />}

      {contentDraft && <ContentModal draft={contentDraft} setDraft={setContentDraft} editing={Boolean(contentId)} close={() => { setContentDraft(null); setContentId(null); }} save={saveContent} />}
      {channelDraft && <ChannelModal draft={channelDraft} setDraft={setChannelDraft} close={() => setChannelDraft(null)} save={saveChannel} />}
      {eventDraft && <EventModal draft={eventDraft} setDraft={setEventDraft} close={() => setEventDraft(null)} save={saveEvent} />}
    </div>
  );
}

function Overview({ analytics, maxRevenue }: { analytics: Analytics | null; maxRevenue: number }) {
  if (!analytics) return <p className="py-12 text-center text-xs text-silver-dim">Analytics are visible to Super Admins.</p>;
  const stats = [{ label: "Total members", value: analytics.users, icon: Users }, { label: "Paying subscribers", value: analytics.subscribers, icon: CreditCard }, { label: "Recorded revenue", value: formatMoney(analytics.revenue), icon: DollarSign }, { label: "Catalogue titles", value: analytics.media, icon: Film }];
  const months = Array.from({ length: 6 }, (_, index) => { const date = new Date(); date.setMonth(date.getMonth() - 5 + index); return { key: date.toISOString().slice(0, 7), label: date.toLocaleString("en", { month: "short" }) }; });
  return <div className="mt-6"><div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{stats.map((stat) => <div key={stat.label} className="glass rounded-2xl p-5"><div className="flex items-center justify-between"><stat.icon size={17} className="text-electric-blue" /><span className="text-[9px] uppercase tracking-wider text-silver-dim">Live DB</span></div><p className="mt-4 font-display text-2xl font-extrabold text-white md:text-3xl">{stat.value}</p><p className="mt-1 text-[10px] text-silver-dim">{stat.label}</p></div>)}</div><div className="mt-4 grid gap-4 lg:grid-cols-[1.6fr_1fr]"><div className="glass rounded-2xl p-5"><h3 className="text-sm font-bold text-white">Revenue · last six months</h3><div className="mt-6 flex h-40 items-end gap-3">{[...months].reverse().map((month) => { const value = analytics.monthly[month.key] ?? 0; return <div key={month.key} className="flex flex-1 flex-col items-center gap-2"><div className="w-full rounded-t-md bg-gradient-to-t from-electric-blue/30 to-electric-blue" style={{ height: `${Math.max(value ? 8 : 1, (value / maxRevenue) * 100)}%` }} title={formatMoney(value)} /><span className="text-[9px] text-silver-dim">{month.label}</span></div>; })}</div>{!analytics.revenue && <p className="mt-3 text-center text-[9px] text-silver-dim">No paid transactions recorded yet. Bars stay empty until Stripe webhooks confirm payments.</p>}</div><div className="glass rounded-2xl p-5"><h3 className="text-sm font-bold text-white">Members by plan</h3><div className="mt-4 space-y-3">{["FREE", "BASIC", "PREMIUM", "ULTIMATE"].map((code) => <div key={code}><div className="flex justify-between text-[10px]"><span className="text-silver-dim">{code}</span><span className="text-white">{analytics.byPlan[code] ?? 0}</span></div><div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-electric-blue to-electric-red" style={{ width: `${analytics.users ? ((analytics.byPlan[code] ?? 0) / analytics.users) * 100 : 0}%` }} /></div></div>)}</div><div className="mt-5 border-t border-white/[0.07] pt-3 text-[10px] text-silver-dim">{analytics.channels} channels · {analytics.events} sports events</div></div></div></div>;
}

function ContentModal({ draft, setDraft, editing, close, save }: { draft: ContentDraft; setDraft: React.Dispatch<React.SetStateAction<ContentDraft | null>>; editing: boolean; close: () => void; save: (event: FormEvent) => void }) {
  const addSeason = () => setDraft((current) => current ? { ...current, seasons: [...(current.seasons ?? []), { number: (current.seasons?.length ?? 0) + 1, episodes: [] }] } : current);
  const addEpisode = (seasonIndex: number) => setDraft((current) => {
    if (!current?.seasons) return current;
    return { ...current, seasons: current.seasons.map((season, index) => index === seasonIndex ? { ...season, episodes: [...season.episodes, { key: `s${season.number}e${season.episodes.length + 1}`, number: season.episodes.length + 1, title: "", synopsis: "", duration: 45, streamUrl: "" }] } : season) };
  });
  return <div className="fixed inset-0 z-[80] overflow-y-auto bg-black/75 p-4 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget) close(); }}><form onSubmit={save} className="glass-strong mx-auto my-8 max-w-4xl rounded-2xl p-6"><div className="flex items-center justify-between"><h2 className="font-display text-lg font-bold text-white">{editing ? "Edit title" : "Add new title"}</h2><button type="button" onClick={close} className="text-silver-dim hover:text-white"><X size={18} /></button></div><div className="mt-5 grid gap-4 md:grid-cols-2"><TextInput label="Title" value={draft.title} onChange={(title) => setDraft({ ...draft, title })} required /><label><FieldLabel>Type</FieldLabel><select value={draft.kind} onChange={(event) => setDraft({ ...draft, kind: event.target.value as "movie" | "series" })} className="input"><option value="movie">Movie</option><option value="series">Series</option></select></label><TextInput label="Release year" type="number" value={String(draft.year)} onChange={(year) => setDraft({ ...draft, year: Number(year) })} /><TextInput label="Rating (0–10)" type="number" value={String(draft.rating)} onChange={(rating) => setDraft({ ...draft, rating: Number(rating) })} /><TextInput label="Genres (comma separated)" value={draft.genresText} onChange={(genresText) => setDraft({ ...draft, genresText })} /><TextInput label="Regions / countries (comma separated)" value={draft.countriesText} onChange={(countriesText) => setDraft({ ...draft, countriesText })} /><TextInput label="Region" value={draft.region} onChange={(region) => setDraft({ ...draft, region })} /><TextInput label="Language" value={draft.language} onChange={(language) => setDraft({ ...draft, language })} /><TextInput label="Poster URL" value={draft.posterUrl ?? ""} onChange={(posterUrl) => setDraft({ ...draft, posterUrl })} /><TextInput label="Backdrop URL" value={draft.backdropUrl ?? ""} onChange={(backdropUrl) => setDraft({ ...draft, backdropUrl })} /><label><FieldLabel>Minimum plan</FieldLabel><select value={draft.minimumPlan} onChange={(event) => setDraft({ ...draft, minimumPlan: event.target.value as Plan["code"] })} className="input">{[ "FREE", "BASIC", "PREMIUM", "ULTIMATE" ].map((plan) => <option key={plan}>{plan}</option>)}</select></label><TextInput label="Quality" value={draft.quality} onChange={(quality) => setDraft({ ...draft, quality })} /><label className="md:col-span-2"><FieldLabel>Synopsis</FieldLabel><textarea value={draft.synopsis} onChange={(event) => setDraft({ ...draft, synopsis: event.target.value })} rows={3} className="input" required /></label><TextInput label="Movie stream URL (HLS/DASH/MP4)" value={draft.streamUrl ?? ""} onChange={(streamUrl) => setDraft({ ...draft, streamUrl })} /><TextInput label="Trailer URL" value={draft.trailerUrl ?? ""} onChange={(trailerUrl) => setDraft({ ...draft, trailerUrl })} /><TextInput label="Duration (minutes)" type="number" value={String(draft.duration)} onChange={(duration) => setDraft({ ...draft, duration: Number(duration) })} /><div className="flex items-center gap-4 pt-6"><label className="flex items-center gap-2 text-[10px] text-silver"><input type="checkbox" checked={draft.published} onChange={(event) => setDraft({ ...draft, published: event.target.checked })} />Published</label><label className="flex items-center gap-2 text-[10px] text-silver"><input type="checkbox" checked={draft.isDemo} onChange={(event) => setDraft({ ...draft, isDemo: event.target.checked })} />Demo stream</label></div></div>{draft.kind === "series" && <div className="mt-6 border-t border-white/[0.08] pt-5"><div className="flex items-center justify-between"><h3 className="text-sm font-bold text-white">Seasons & episodes</h3><button type="button" onClick={addSeason} className="btn-ghost !py-1.5 !text-[10px]"><Plus size={12} />Add season</button></div>{draft.seasons?.map((season, seasonIndex) => <div key={seasonIndex} className="mt-3 rounded-xl border border-white/[0.08] p-4"><div className="flex items-center justify-between"><p className="text-xs font-semibold text-white">Season {season.number}</p><button type="button" onClick={() => addEpisode(seasonIndex)} className="text-[10px] font-semibold text-electric-blue">+ Add episode</button></div><div className="mt-3 space-y-2">{season.episodes.map((episode, episodeIndex) => <div key={episodeIndex} className="grid gap-2 rounded-lg bg-black/20 p-3 sm:grid-cols-[1fr_70px_1fr_32px]"><input value={episode.title} onChange={(event) => setDraft((current) => current ? { ...current, seasons: current.seasons?.map((entry, index) => index === seasonIndex ? { ...entry, episodes: entry.episodes.map((item, itemIndex) => itemIndex === episodeIndex ? { ...item, title: event.target.value } : item) } : entry) } : current)} placeholder="Episode title" className="input !py-1.5 !text-[10px]" required /><input value={episode.duration} type="number" onChange={(event) => setDraft((current) => current ? { ...current, seasons: current.seasons?.map((entry, index) => index === seasonIndex ? { ...entry, episodes: entry.episodes.map((item, itemIndex) => itemIndex === episodeIndex ? { ...item, duration: Number(event.target.value) } : item) } : entry) } : current)} placeholder="Min" className="input !py-1.5 !text-[10px]" /><input value={episode.streamUrl} onChange={(event) => setDraft((current) => current ? { ...current, seasons: current.seasons?.map((entry, index) => index === seasonIndex ? { ...entry, episodes: entry.episodes.map((item, itemIndex) => itemIndex === episodeIndex ? { ...item, streamUrl: event.target.value } : item) } : entry) } : current)} placeholder="Episode HLS/DASH URL" className="input !py-1.5 !text-[10px]" required /><button type="button" onClick={() => setDraft((current) => current ? { ...current, seasons: current.seasons?.map((entry, index) => index === seasonIndex ? { ...entry, episodes: entry.episodes.filter((_, itemIndex) => itemIndex !== episodeIndex) } : entry) } : current)} className="text-rose-300"><Trash2 size={13} /></button></div>)}</div></div>)}</div>}<div className="mt-6 flex justify-end gap-2"><button type="button" onClick={close} className="btn-ghost">Cancel</button><button type="submit" className="btn-primary"><Save size={14} />Save title</button></div></form></div>;
}

function ChannelModal({ draft, setDraft, close, save }: { draft: AdminChannel; setDraft: (value: AdminChannel) => void; close: () => void; save: (event: FormEvent) => void }) {
  return <Modal title={draft._id ? "Edit channel" : "Add channel"} close={close}><form onSubmit={save} className="grid gap-4 md:grid-cols-2"><TextInput label="Name" value={draft.name} onChange={(name) => setDraft({ ...draft, name, slug: draft._id ? draft.slug : name.toLowerCase().replace(/[^a-z0-9]+/g, "-") })} required /><TextInput label="Slug" value={draft.slug} onChange={(slug) => setDraft({ ...draft, slug })} required /><TextInput label="Category" value={draft.category} onChange={(category) => setDraft({ ...draft, category })} /><TextInput label="Country" value={draft.country} onChange={(country) => setDraft({ ...draft, country })} /><TextInput label="Language" value={draft.language} onChange={(language) => setDraft({ ...draft, language })} /><TextInput label="Logo URL" value={draft.logoUrl ?? ""} onChange={(logoUrl) => setDraft({ ...draft, logoUrl })} /><label className="md:col-span-2"><FieldLabel>Licensed stream URL</FieldLabel><input value={draft.streamUrl} onChange={(event) => setDraft({ ...draft, streamUrl: event.target.value })} className="input" required /></label><label><FieldLabel>Minimum plan</FieldLabel><select value={draft.minimumPlan} onChange={(event) => setDraft({ ...draft, minimumPlan: event.target.value })} className="input">{["FREE", "BASIC", "PREMIUM", "ULTIMATE"].map((plan) => <option key={plan}>{plan}</option>)}</select></label><div className="flex flex-wrap items-center gap-4 pt-5"><label className="flex items-center gap-2 text-[10px] text-silver"><input type="checkbox" checked={draft.licensed} onChange={(event) => setDraft({ ...draft, licensed: event.target.checked })} />Licensed</label><label className="flex items-center gap-2 text-[10px] text-silver"><input type="checkbox" checked={draft.isDemo} onChange={(event) => setDraft({ ...draft, isDemo: event.target.checked })} />Demo</label><label className="flex items-center gap-2 text-[10px] text-silver"><input type="checkbox" checked={draft.published} onChange={(event) => setDraft({ ...draft, published: event.target.checked })} />Published</label></div><div className="flex justify-end gap-2 md:col-span-2"><button type="button" onClick={close} className="btn-ghost">Cancel</button><button className="btn-primary"><Save size={14} />Save channel</button></div></form></Modal>;
}

function EventModal({ draft, setDraft, close, save }: { draft: AdminEvent; setDraft: (value: AdminEvent) => void; close: () => void; save: (event: FormEvent) => void }) {
  return <Modal title={draft._id ? "Edit sports event" : "Add sports event"} close={close}><form onSubmit={save} className="grid gap-4 md:grid-cols-2"><TextInput label="Home team" value={draft.home} onChange={(home) => setDraft({ ...draft, home })} required /><TextInput label="Away team" value={draft.away} onChange={(away) => setDraft({ ...draft, away })} required /><TextInput label="League" value={draft.league} onChange={(league) => setDraft({ ...draft, league })} required /><TextInput label="Sport" value={draft.sport} onChange={(sport) => setDraft({ ...draft, sport })} /><TextInput label="Venue" value={draft.venue ?? ""} onChange={(venue) => setDraft({ ...draft, venue })} /><TextInput label="Score" value={draft.score ?? ""} onChange={(score) => setDraft({ ...draft, score })} /><TextInput label="Slug" value={draft.slug} onChange={(slug) => setDraft({ ...draft, slug })} required /><label><FieldLabel>Status</FieldLabel><select value={draft.status} onChange={(event) => setDraft({ ...draft, status: event.target.value as SportEvent["status"] })} className="input"><option>UPCOMING</option><option>LIVE</option><option>FINISHED</option></select></label><label className="md:col-span-2"><FieldLabel>Start time</FieldLabel><input type="datetime-local" value={new Date(draft.startAt).toISOString().slice(0, 16)} onChange={(event) => setDraft({ ...draft, startAt: new Date(event.target.value).toISOString() })} className="input" required /></label><label className="md:col-span-2"><FieldLabel>Licensed stream URL</FieldLabel><input value={draft.streamUrl ?? ""} onChange={(event) => setDraft({ ...draft, streamUrl: event.target.value })} className="input" /></label><TextInput label="Poster URL" value={draft.posterUrl ?? ""} onChange={(posterUrl) => setDraft({ ...draft, posterUrl })} /><label><FieldLabel>Minimum plan</FieldLabel><select value={draft.minimumPlan} onChange={(event) => setDraft({ ...draft, minimumPlan: event.target.value as Plan["code"] })} className="input">{["FREE", "BASIC", "PREMIUM", "ULTIMATE"].map((plan) => <option key={plan}>{plan}</option>)}</select></label><div className="flex flex-wrap gap-4 pt-4"><label className="flex items-center gap-2 text-[10px] text-silver"><input type="checkbox" checked={draft.licensed} onChange={(event) => setDraft({ ...draft, licensed: event.target.checked })} />Licensed</label><label className="flex items-center gap-2 text-[10px] text-silver"><input type="checkbox" checked={draft.isDemo} onChange={(event) => setDraft({ ...draft, isDemo: event.target.checked })} />Demo</label><label className="flex items-center gap-2 text-[10px] text-silver"><input type="checkbox" checked={draft.published} onChange={(event) => setDraft({ ...draft, published: event.target.checked })} />Published</label></div><div className="flex justify-end gap-2 md:col-span-2"><button type="button" onClick={close} className="btn-ghost">Cancel</button><button className="btn-primary"><Save size={14} />Save event</button></div></form></Modal>;
}

function Promotions({ current, reload, flash, fail }: { current: PromotionData; reload: () => Promise<void>; flash: (value: string) => void; fail: (reason: unknown) => void }) {
  const [code, setCode] = useState(""); const [percent, setPercent] = useState(10); const [bannerTitle, setBannerTitle] = useState(""); const [bannerMedia, setBannerMedia] = useState(""); const [adName, setAdName] = useState(""); const [adUrl, setAdUrl] = useState("");
  const action = async (callback: () => Promise<unknown>, message: string) => { try { await callback(); await reload(); flash(message); } catch (reason) { fail(reason); } };
  return <div className="mt-6 space-y-6"><section className="glass rounded-2xl p-5"><h2 className="section-title"><Tag size={17} className="text-electric-blue" />Promotional codes</h2><form onSubmit={(event) => { event.preventDefault(); void action(() => api("/admin/promotions", { method: "POST", body: JSON.stringify({ code, percentOff: percent }) }), "Promo code created."); }} className="mt-4 flex flex-wrap gap-2"><input value={code} onChange={(event) => setCode(event.target.value.toUpperCase())} placeholder="CODE10" className="input !w-40" required /><input type="number" min={1} max={100} value={percent} onChange={(event) => setPercent(Number(event.target.value))} className="input !w-24" /><button className="btn-primary !py-2 !text-[10px]"><Plus size={13} />Create code</button></form><div className="mt-4 space-y-2">{current.promos.map((promo) => <div key={promo._id} className="flex items-center gap-3 rounded-lg border border-white/[0.06] px-3 py-2.5"><span className="font-mono text-xs font-bold text-white">{promo.code}</span><span className="text-[10px] text-silver-dim">{promo.percentOff}% off</span><button onClick={() => void action(() => api(`/admin/promotions/${promo._id}`, { method: "DELETE" }), "Promo code removed.")} className="ml-auto text-silver-dim hover:text-rose-300"><Trash2 size={13} /></button></div>)}</div></section><section className="glass rounded-2xl p-5"><h2 className="section-title"><Clapperboard size={17} className="text-electric-blue" />Homepage banners</h2><form onSubmit={(event) => { event.preventDefault(); void action(() => api("/admin/banners", { method: "POST", body: JSON.stringify({ media: bannerMedia || undefined, title: bannerTitle || undefined, position: current.banners.length }) }), "Banner created."); }} className="mt-4 flex flex-wrap gap-2"><input value={bannerMedia} onChange={(event) => setBannerMedia(event.target.value)} placeholder="Media slug" className="input !w-52" /><input value={bannerTitle} onChange={(event) => setBannerTitle(event.target.value)} placeholder="Optional headline" className="input !w-52" /><button className="btn-primary !py-2 !text-[10px]"><Plus size={13} />Add banner</button></form><div className="mt-4 space-y-2">{current.banners.map((banner) => <div key={banner._id} className="flex items-center gap-3 rounded-lg border border-white/[0.06] px-3 py-2.5"><span className="text-xs text-white">{banner.title ?? banner.media}</span><span className="text-[9px] text-silver-dim">{banner.media}</span><button onClick={() => void action(() => api(`/admin/banners/${banner._id}`, { method: "DELETE" }), "Banner removed.")} className="ml-auto text-silver-dim hover:text-rose-300"><Trash2 size={13} /></button></div>)}</div></section><section className="glass rounded-2xl p-5"><h2 className="section-title"><Megaphone size={17} className="text-electric-blue" />Advertisements</h2><form onSubmit={(event) => { event.preventDefault(); void action(() => api("/admin/advertisements", { method: "POST", body: JSON.stringify({ name: adName, mediaUrl: adUrl }) }), "Advertisement created."); }} className="mt-4 flex flex-wrap gap-2"><input value={adName} onChange={(event) => setAdName(event.target.value)} placeholder="Campaign name" className="input !w-48" required /><input value={adUrl} onChange={(event) => setAdUrl(event.target.value)} placeholder="https://cdn.example/ad.mp4" className="input !w-64" type="url" required /><button className="btn-primary !py-2 !text-[10px]"><Plus size={13} />Add advert</button></form><div className="mt-4 space-y-2">{current.ads.map((ad) => <div key={ad._id} className="flex items-center gap-3 rounded-lg border border-white/[0.06] px-3 py-2.5"><span className="text-xs text-white">{ad.name}</span><span className="truncate text-[9px] text-silver-dim">{ad.mediaUrl}</span><button onClick={() => void action(() => api(`/admin/advertisements/${ad._id}`, { method: "DELETE" }), "Advertisement removed.")} className="ml-auto text-silver-dim hover:text-rose-300"><Trash2 size={13} /></button></div>)}</div></section></div>;
}

function Modal({ title, close, children }: { title: string; close: () => void; children: React.ReactNode }) {
  return <div className="fixed inset-0 z-[80] overflow-y-auto bg-black/75 p-4 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget) close(); }}><div className="glass-strong mx-auto my-10 max-w-2xl rounded-2xl p-6"><div className="mb-5 flex items-center justify-between"><h2 className="font-display text-lg font-bold text-white">{title}</h2><button onClick={close} className="text-silver-dim hover:text-white"><X size={18} /></button></div>{children}</div></div>;
}
function FieldLabel({ children }: { children: React.ReactNode }) { return <span className="mb-1.5 block text-[9px] font-semibold uppercase tracking-wider text-silver-dim">{children}</span>; }
function TextInput({ label, value, onChange, type = "text", required = false }: { label: string; value: string; onChange: (value: string) => void; type?: string; required?: boolean }) { return <label><FieldLabel>{label}</FieldLabel><input type={type} value={value} onChange={(event) => onChange(event.target.value)} className="input" required={required} /></label>; }
