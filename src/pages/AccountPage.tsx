import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Bell, Bookmark, CreditCard, Crown, LoaderCircle, LogOut, PauseCircle, Play, Plus, ReceiptText, ShieldCheck, Trash2, Upload, UserRound, Users } from "lucide-react";
import Poster from "../components/Poster";
import { InstallCard } from "../components/InstallApp";
import { useApp } from "../context/AppContext";
import { api, formatDate, formatMoney } from "../lib/api";
import type { Media, Notification, Progress, Subscription, Transaction } from "../types";

type Tab = "overview" | "history" | "billing" | "profiles" | "notifications";

export default function AccountPage() {
  const { user, profiles, subscription: contextSubscription, features, refresh, refreshMembership, logout } = useApp();
  const [params] = useSearchParams();
  const [tab, setTab] = useState<Tab>("overview");
  const [membership, setMembership] = useState<{ subscription: Subscription; transactions: Transaction[] } | null>(null);
  const [progress, setProgress] = useState<Progress[]>([]);
  const [catalogue, setCatalogue] = useState<Media[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [name, setName] = useState(user?.name ?? "");
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [newProfile, setNewProfile] = useState("");
  const [newKids, setNewKids] = useState(false);
  const file = useRef<HTMLInputElement>(null);

  const load = () => {
    Promise.all([
      api<{ subscription: Subscription; transactions: Transaction[] }>("/subscriptions/me").then(setMembership),
      api<{ items: Progress[] }>("/user/history").then((data) => setProgress(data.items)),
      api<{ items: Media[] }>("/content?limit=100").then((data) => setCatalogue(data.items)),
      api<{ items: Notification[] }>("/user/notifications").then((data) => setNotifications(data.items)),
    ]).catch((reason: Error) => setError(reason.message));
  };

  useEffect(load, []);
  useEffect(() => {
    if (params.get("checkout") === "success") {
      setMessage("Payment completed. Your membership will update as soon as Stripe confirms the webhook.");
      void refreshMembership(); setTab("billing");
    }
  }, [params, refreshMembership]);

  if (!user) return null;
  const subscription = membership?.subscription ?? contextSubscription;
  const mediaFor = (slug: string) => catalogue.find((item) => item.slug === slug);

  const saveName = async (event: FormEvent) => {
    event.preventDefault(); setBusy("name"); setError(""); setMessage("");
    try { await api("/user/account", { method: "PATCH", body: JSON.stringify({ name }) }); await refresh(); setMessage("Profile updated."); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to update profile."); }
    finally { setBusy(""); }
  };

  const uploadAvatar = async (selected: File) => {
    setError(""); setMessage("");
    if (!["image/jpeg", "image/png", "image/webp"].includes(selected.type)) { setError("Choose a JPEG, PNG or WebP image."); return; }
    if (selected.size > 4 * 1024 * 1024) { setError("Avatar images must be smaller than 4 MB."); return; }
    setBusy("avatar");
    try {
      const upload = await api<{ uploadUrl: string; publicUrl: string; headers: Record<string, string> }>("/user/uploads/avatar", { method: "POST", body: JSON.stringify({ contentType: selected.type }) });
      const response = await fetch(upload.uploadUrl, { method: "PUT", headers: upload.headers, body: selected });
      if (!response.ok) throw new Error("Object storage rejected the upload. Check the bucket CORS configuration.");
      await api("/user/account", { method: "PATCH", body: JSON.stringify({ avatarUrl: upload.publicUrl }) });
      await refresh(); setMessage("Avatar updated.");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Avatar upload failed."); }
    finally { setBusy(""); if (file.current) file.current.value = ""; }
  };

  const addProfile = async (event: FormEvent) => {
    event.preventDefault(); if (!newProfile.trim()) return; setBusy("profile"); setError("");
    try { await api("/user/profiles", { method: "POST", body: JSON.stringify({ name: newProfile.trim(), isKids: newKids }) }); setNewProfile(""); setNewKids(false); await refresh(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to add profile."); }
    finally { setBusy(""); }
  };

  const deleteProfile = async (id: string) => {
    if (!window.confirm("Remove this profile?")) return;
    setBusy(id); setError("");
    try { await api(`/user/profiles/${id}`, { method: "DELETE" }); await refresh(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to remove profile."); }
    finally { setBusy(""); }
  };

  const cancel = async () => {
    if (!window.confirm("Cancel at the end of the current billing period?")) return;
    setBusy("membership"); setError("");
    try { await api("/subscriptions/cancel", { method: "POST" }); await refreshMembership(); load(); setMessage("Cancellation scheduled for the end of the billing period."); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to cancel membership."); }
    finally { setBusy(""); }
  };

  const resume = async () => {
    setBusy("membership"); setError("");
    try { await api("/subscriptions/resume", { method: "POST" }); await refreshMembership(); load(); setMessage("Your membership will continue automatically."); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to resume membership."); }
    finally { setBusy(""); }
  };

  const markRead = async () => {
    await api("/user/notifications/read", { method: "POST" }).catch(() => undefined);
    setNotifications((current) => current.map((item) => ({ ...item, readAt: new Date().toISOString() })));
  };

  const tabs: { id: Tab; label: string; icon: typeof UserRound }[] = [
    { id: "overview", label: "Account", icon: UserRound },
    { id: "history", label: "Watch history", icon: Play },
    { id: "billing", label: "Membership", icon: CreditCard },
    { id: "profiles", label: "Profiles", icon: Users },
    { id: "notifications", label: "Notifications", icon: Bell },
  ];

  return (
    <div className="mx-auto max-w-[1300px] px-4 pb-10 pt-24 md:px-8 md:pt-28">
      <div className="flex flex-wrap items-center gap-4">
        <div className="relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-electric-blue/30 to-electric-red/20 font-display text-2xl font-extrabold text-white">{user.avatarUrl ? <img src={user.avatarUrl} alt="" className="h-full w-full object-cover" /> : user.name.charAt(0).toUpperCase()}</div>
        <div><h1 className="font-display text-2xl font-extrabold text-white md:text-3xl">{user.name}</h1><p className="mt-1 text-xs text-silver-dim">{user.email} · {subscription?.plan ?? "FREE"} member</p></div>
        <span className="ml-auto flex items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-3 py-1.5 text-[10px] font-semibold text-emerald-300"><ShieldCheck size={12} />{user.emailVerified ? "Verified account" : "Email unverified"}</span>
      </div>

      {(message || error) && <div className={`mt-5 rounded-xl border px-4 py-3 text-xs ${error ? "border-rose-400/25 bg-rose-400/10 text-rose-200" : "border-emerald-400/25 bg-emerald-400/10 text-emerald-200"}`}>{error || message}</div>}

      <div className="no-scrollbar mt-7 flex gap-2 overflow-x-auto border-b border-white/[0.07] pb-px">
        {tabs.map((item) => <button key={item.id} onClick={() => setTab(item.id)} className={`flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-xs font-semibold transition ${tab === item.id ? "border-electric-blue text-white" : "border-transparent text-silver-dim hover:text-white"}`}><item.icon size={14} />{item.label}{item.id === "notifications" && notifications.some((notice) => !notice.readAt) && <span className="h-1.5 w-1.5 rounded-full bg-electric-red" />}</button>)}
      </div>

      {tab === "overview" && (
        <div className="mt-7 grid gap-5 lg:grid-cols-[1fr_320px]">
          <section className="glass rounded-2xl p-6">
            <h2 className="font-display text-lg font-bold text-white">Personal information</h2>
            <form onSubmit={saveName} className="mt-5 grid gap-4 sm:grid-cols-2">
              <label><span className="mb-1.5 block text-[10px] font-semibold text-silver-dim">Display name</span><input value={name} onChange={(event) => setName(event.target.value)} className="input" minLength={2} required /></label>
              <label><span className="mb-1.5 block text-[10px] font-semibold text-silver-dim">Email address</span><input value={user.email} className="input opacity-60" disabled /></label>
              <div className="sm:col-span-2"><button type="submit" disabled={busy === "name"} className="btn-primary">{busy === "name" && <LoaderCircle size={14} className="animate-spin" />}Save changes</button></div>
            </form>
            <hr className="my-6 border-white/[0.07]" />
            <h3 className="text-sm font-bold text-white">Profile photo</h3>
            <p className="mt-1 text-[11px] text-silver-dim">JPEG, PNG or WebP up to 4 MB. Uploaded directly to cloud object storage.</p>
            <input ref={file} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(event) => { const selected = event.target.files?.[0]; if (selected) void uploadAvatar(selected); }} />
            <button onClick={() => file.current?.click()} disabled={busy === "avatar"} className="btn-ghost mt-4">{busy === "avatar" ? <LoaderCircle size={14} className="animate-spin" /> : <Upload size={14} />}{busy === "avatar" ? "Uploading..." : "Upload new photo"}</button>
            {!features.uploads && <p className="mt-2 text-[10px] text-amber-300/80">Cloud storage is not configured on this environment yet. The upload will return a setup message.</p>}
          </section>
          <aside className="space-y-4">
            <div className="rounded-2xl border border-electric-blue/25 bg-gradient-to-br from-electric-blue/[0.12] to-white/[0.025] p-5">
              <div className="flex items-center justify-between"><Crown size={18} className="text-electric-blue" /><span className="badge !border-electric-blue/30 text-electric-blue">{subscription?.status ?? "ACTIVE"}</span></div>
              <p className="mt-4 font-display text-xl font-extrabold text-white">{subscription?.plan ?? "FREE"}</p>
              <p className="mt-1 text-[10px] text-silver-dim">{subscription?.currentPeriodEnd ? `Renews ${formatDate(subscription.currentPeriodEnd)}` : "No renewal date on the free plan"}</p>
              <Link to="/plans" className="btn-primary mt-4 w-full justify-center">Manage plan</Link>
            </div>
            <div className="glass rounded-2xl p-5"><h3 className="text-xs font-bold text-white">Quick links</h3><div className="mt-3 space-y-2"><Link to="/watchlist" className="flex items-center gap-2 text-[11px] text-silver-dim hover:text-white"><Bookmark size={13} />Watchlist ({user.watchlist.length})</Link><Link to="/live-tv" className="flex items-center gap-2 text-[11px] text-silver-dim hover:text-white"><Play size={13} />Live television</Link><button onClick={() => void logout()} className="flex items-center gap-2 text-[11px] text-rose-300"><LogOut size={13} />Sign out</button></div></div>
            <InstallCard />
          </aside>
        </div>
      )}

      {tab === "history" && (
        <section className="mt-7">
          <h2 className="font-display text-lg font-bold text-white">Watch history</h2>
          <p className="mt-1 text-xs text-silver-dim">Progress is synchronised to your account.</p>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {progress.map((entry) => {
              const item = mediaFor(entry.media);
              if (!item) return null;
              return <Link key={entry._id} to={`/watch/${item.kind}/${item.slug}${entry.episodeKey ? `?episode=${entry.episodeKey}` : ""}`} className="glass group flex gap-3 rounded-xl p-3 transition hover:bg-white/[0.07]"><Poster title={item.title} image={item.posterUrl} className="h-24 w-16 shrink-0 rounded-lg" /><div className="min-w-0 py-1"><p className="truncate text-xs font-semibold text-white group-hover:text-electric-blue">{item.title}</p><p className="mt-1 text-[10px] text-silver-dim">{formatDate(entry.updatedAt)}</p><div className="mt-3 h-1 overflow-hidden rounded-full bg-white/10"><div className="h-full bg-electric-blue" style={{ width: `${entry.percent}%` }} /></div><p className="mt-1.5 text-[9px] text-silver-dim">{Math.round(entry.percent)}% complete</p></div></Link>;
            })}
          </div>
          {!progress.length && <p className="mt-6 rounded-xl border border-white/[0.07] py-14 text-center text-xs text-silver-dim">Nothing watched yet. Your history will appear here.</p>}
        </section>
      )}

      {tab === "billing" && (
        <div className="mt-7 grid gap-5 lg:grid-cols-[1fr_340px]">
          <section className="glass overflow-hidden rounded-2xl">
            <div className="border-b border-white/[0.07] p-5"><h2 className="flex items-center gap-2 font-display text-lg font-bold text-white"><ReceiptText size={17} className="text-electric-blue" />Payment history</h2></div>
            {membership?.transactions.length ? <div className="divide-y divide-white/[0.06]">{membership.transactions.map((transaction) => <div key={transaction._id} className="flex flex-wrap items-center gap-3 px-5 py-4"><div className="min-w-0 flex-1"><p className="text-xs font-semibold text-white">{transaction.description ?? "Playbeat membership"}</p><p className="mt-1 text-[10px] text-silver-dim">{formatDate(transaction.createdAt)} · {transaction.status}</p></div><span className="text-xs font-bold text-white">{formatMoney(transaction.amount, transaction.currency)}</span>{transaction.invoiceUrl && <a href={transaction.invoiceUrl} target="_blank" rel="noreferrer" className="text-[10px] font-semibold text-electric-blue hover:underline">Invoice</a>}</div>)}</div> : <p className="p-8 text-center text-xs text-silver-dim">No payments yet. Paid invoices appear here after Stripe confirms them.</p>}
          </section>
          <aside className="space-y-4">
            <div className="glass rounded-2xl p-5"><div className="flex items-center justify-between"><Crown size={18} className="text-electric-blue" /><span className={`badge ${subscription?.status === "ACTIVE" ? "!border-emerald-400/30 text-emerald-300" : "!border-amber-400/30 text-amber-300"}`}>{subscription?.status ?? "ACTIVE"}</span></div><h3 className="mt-4 font-display text-xl font-extrabold text-white">{subscription?.plan ?? "FREE"}</h3><p className="mt-1 text-[10px] leading-relaxed text-silver-dim">{subscription?.currentPeriodEnd ? `${subscription.cancelAtPeriodEnd ? "Access ends" : "Renews"} ${formatDate(subscription.currentPeriodEnd)}` : "Free membership"}</p>{subscription?.plan !== "FREE" && (subscription?.cancelAtPeriodEnd ? <button onClick={resume} disabled={busy === "membership"} className="btn-primary mt-4 w-full justify-center">Resume membership</button> : <button onClick={cancel} disabled={busy === "membership"} className="btn-ghost mt-4 w-full justify-center !text-rose-300"><PauseCircle size={14} />Cancel at period end</button>)}<Link to="/plans" className="mt-2 block text-center text-[10px] font-semibold text-electric-blue hover:underline">Compare plans</Link></div>
            <div className="rounded-xl border border-white/[0.07] p-4 text-[10px] leading-relaxed text-silver-dim">Card details never reach Playbeat servers. Subscriptions, renewals and invoices are managed through Stripe webhooks.</div>
          </aside>
        </div>
      )}

      {tab === "profiles" && (
        <section className="mt-7">
          <div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="font-display text-lg font-bold text-white">Household profiles</h2><p className="mt-1 text-xs text-silver-dim">Up to five personalised profiles per account.</p></div><form onSubmit={addProfile} className="flex gap-2"><input value={newProfile} onChange={(event) => setNewProfile(event.target.value)} placeholder="Profile name" className="input !w-40" maxLength={40} /><label className="flex items-center gap-1.5 text-[10px] text-silver-dim"><input type="checkbox" checked={newKids} onChange={(event) => setNewKids(event.target.checked)} />Kids</label><button type="submit" disabled={busy === "profile"} className="btn-primary !px-3"><Plus size={14} />Add</button></form></div>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{profiles.map((profile) => <div key={profile._id} className="glass flex items-center gap-3 rounded-xl p-4">{profile.avatarUrl ? <img src={profile.avatarUrl} alt="" className="h-11 w-11 rounded-xl object-cover" /> : <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500/25 to-electric-blue/20 font-display text-sm font-bold text-white">{profile.name.charAt(0).toUpperCase()}</span>}<div className="min-w-0 flex-1"><p className="truncate text-xs font-semibold text-white">{profile.name}</p><p className="mt-1 text-[9px] text-silver-dim">{profile.isKids ? "Kids profile" : "Standard"} · {profile.language.toUpperCase()}</p></div>{profiles.length > 1 && <button onClick={() => deleteProfile(profile._id)} disabled={busy === profile._id} aria-label={`Delete ${profile.name}`} className="text-silver-dim hover:text-rose-300"><Trash2 size={14} /></button>}</div>)}</div>
        </section>
      )}

      {tab === "notifications" && (
        <section className="mt-7 max-w-3xl">
          <div className="flex items-center justify-between"><div><h2 className="font-display text-lg font-bold text-white">Notifications</h2><p className="mt-1 text-xs text-silver-dim">Membership updates and new episode alerts.</p></div>{notifications.some((item) => !item.readAt) && <button onClick={markRead} className="text-[10px] font-semibold text-electric-blue hover:underline">Mark all read</button>}</div>
          <div className="mt-5 space-y-2">{notifications.map((notice) => <div key={notice._id} className={`rounded-xl border p-4 ${notice.readAt ? "border-white/[0.06] bg-white/[0.02]" : "border-electric-blue/20 bg-electric-blue/[0.05]"}`}><div className="flex items-center gap-2"><Bell size={13} className="text-electric-blue" /><p className="text-xs font-semibold text-white">{notice.title}</p>{!notice.readAt && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-electric-blue" />}</div>{notice.body && <p className="mt-2 pl-5 text-[11px] leading-relaxed text-silver-dim">{notice.body}</p>}</div>)}</div>
          {!notifications.length && <p className="mt-5 rounded-xl border border-white/[0.07] py-14 text-center text-xs text-silver-dim">You're all caught up.</p>}
        </section>
      )}
    </div>
  );
}
