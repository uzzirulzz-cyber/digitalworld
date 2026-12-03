import { useState, type FormEvent } from "react";
import { CheckCircle2, Headphones, LoaderCircle, Mail, MessageSquare, ShieldCheck } from "lucide-react";
import { useApp } from "../context/AppContext";
import { api } from "../lib/api";

export default function SupportPage() {
  const { user } = useApp();
  const [form, setForm] = useState({ name: user?.name ?? "", email: user?.email ?? "", subject: "", message: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState("");

  const submit = async (event: FormEvent) => {
    event.preventDefault(); setBusy(true); setError(""); setSent("");
    try { const result = await api<{ message: string }>("/support/tickets", { method: "POST", body: JSON.stringify(form) }); setSent(result.message); setForm((current) => ({ ...current, subject: "", message: "" })); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Your request could not be submitted."); }
    finally { setBusy(false); }
  };

  return (
    <div className="mx-auto max-w-[1100px] px-4 pb-10 pt-28 md:px-8 md:pt-32">
      <div className="grid gap-6 lg:grid-cols-[0.8fr_1.2fr]">
        <div>
          <p className="text-[9px] font-bold uppercase tracking-[0.3em] text-electric-blue">Help centre</p>
          <h1 className="mt-2 font-display text-3xl font-extrabold text-white md:text-4xl">We're listening.</h1>
          <p className="mt-3 text-sm leading-relaxed text-silver-dim">Membership, playback, billing or accessibility — send a message and our support team will receive it in the admin inbox.</p>
          <div className="mt-8 space-y-3">
            {[[MessageSquare, "Membership & billing", "Plan changes, invoices and cancellations."], [Headphones, "Playback support", "Stream quality, subtitles and device help."], [ShieldCheck, "Account safety", "Sign-in issues and profile security."]].map(([Icon, title, text]) => { const IconComponent = Icon as typeof MessageSquare; return <div key={title as string} className="flex gap-3 rounded-xl border border-white/[0.07] bg-white/[0.025] p-4"><IconComponent size={17} className="shrink-0 text-electric-blue" /><div><p className="text-xs font-semibold text-white">{title as string}</p><p className="mt-1 text-[10px] leading-relaxed text-silver-dim">{text as string}</p></div></div>; })}
          </div>
          <p className="mt-6 flex items-center gap-2 text-[10px] text-silver-dim"><Mail size={12} />Support tickets are stored securely and visible only to authorised staff.</p>
        </div>
        <form onSubmit={submit} className="glass rounded-2xl p-6 md:p-8">
          <h2 className="font-display text-lg font-bold text-white">Open a support request</h2>
          <div className="mt-5 grid gap-3.5 sm:grid-cols-2">
            <label><span className="mb-1.5 block text-[10px] font-semibold text-silver-dim">Your name</span><input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className="input" required minLength={2} /></label>
            <label><span className="mb-1.5 block text-[10px] font-semibold text-silver-dim">Email</span><input value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} type="email" className="input" required /></label>
            <label className="sm:col-span-2"><span className="mb-1.5 block text-[10px] font-semibold text-silver-dim">Subject</span><input value={form.subject} onChange={(event) => setForm({ ...form, subject: event.target.value })} className="input" required minLength={3} /></label>
            <label className="sm:col-span-2"><span className="mb-1.5 block text-[10px] font-semibold text-silver-dim">How can we help?</span><textarea value={form.message} onChange={(event) => setForm({ ...form, message: event.target.value })} rows={7} className="input resize-y" required minLength={10} /></label>
          </div>
          {error && <p className="mt-3 rounded-lg border border-rose-400/20 bg-rose-400/[0.07] px-3 py-2 text-[11px] text-rose-200">{error}</p>}
          {sent && <p className="mt-3 flex items-center gap-2 rounded-lg border border-emerald-400/20 bg-emerald-400/[0.07] px-3 py-2 text-[11px] text-emerald-200"><CheckCircle2 size={14} />{sent}</p>}
          <button type="submit" disabled={busy} className="btn-primary mt-5">{busy && <LoaderCircle size={14} className="animate-spin" />}Send to support</button>
        </form>
      </div>
    </div>
  );
}
