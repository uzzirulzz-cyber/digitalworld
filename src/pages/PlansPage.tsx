import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Check, Crown, LoaderCircle, Sparkles, Zap } from "lucide-react";
import { useApp } from "../context/AppContext";
import { formatMoney } from "../lib/api";
import type { Plan, PlanCode } from "../types";

const icons: Record<string, typeof Zap> = { FREE: Zap, BASIC: Sparkles, PREMIUM: Crown, ULTIMATE: Crown };

export default function PlansPage() {
  const { plans, user, subscription, checkout } = useApp();
  const [yearly, setYearly] = useState(false);
  const [busy, setBusy] = useState<PlanCode | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const navigate = useNavigate();

  const choose = async (plan: Plan) => {
    if (!user) { navigate("/auth?mode=register&next=/plans"); return; }
    if (subscription?.plan === plan.code && subscription.status === "ACTIVE") { navigate("/account"); return; }
    setBusy(plan.code); setError(""); setMessage("");
    try {
      const result = await checkout(plan.code, yearly ? "yearly" : "monthly");
      if (result.activated) setMessage(plan.code === "FREE" ? "Your membership is now on the Free plan." : `${plan.name} is now active on your account.`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Checkout could not be started.");
    } finally { setBusy(null); }
  };

  return (
    <div className="mx-auto max-w-[1300px] px-4 pb-10 pt-24 text-center md:px-8 md:pt-32">
      <p className="text-[10px] font-bold uppercase tracking-[0.32em] text-electric-blue">Playbeat membership</p>
      <h1 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-white md:text-5xl">Choose your <span className="gradient-text">world.</span></h1>
      <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-silver-dim">One membership. Every screen. Prices are managed in the admin dashboard and charged securely through Stripe.</p>
      <div className="mx-auto mt-8 inline-flex rounded-full border border-white/10 bg-white/[0.04] p-1">
        {(["Monthly", "Yearly"] as const).map((period) => <button key={period} onClick={() => setYearly(period === "Yearly")} className={`rounded-full px-6 py-2 text-xs font-semibold transition ${(period === "Yearly") === yearly ? "bg-gradient-to-r from-electric-blue to-blue-600 text-white" : "text-silver-dim hover:text-white"}`}>{period}{period === "Yearly" && <span className="ml-1.5 text-[9px] font-bold text-emerald-300">SAVE UP TO 17%</span>}</button>)}
      </div>
      {message && <div className="mx-auto mt-5 max-w-xl rounded-xl border border-emerald-400/25 bg-emerald-400/10 px-4 py-3 text-xs text-emerald-200">{message}</div>}
      {error && <div className="mx-auto mt-5 max-w-xl rounded-xl border border-rose-400/25 bg-rose-400/10 px-4 py-3 text-xs text-rose-200">{error}</div>}

      <div className="mt-9 grid gap-4 text-left sm:grid-cols-2 lg:grid-cols-4">
        {plans.map((plan) => {
          const Icon = icons[plan.code] ?? Crown;
          const price = yearly ? plan.yearlyPrice : plan.monthlyPrice;
          const current = subscription?.plan === plan.code && subscription.status === "ACTIVE";
          return (
            <article key={plan.code} className={`relative flex flex-col rounded-2xl border p-6 transition hover:-translate-y-0.5 ${plan.code === "PREMIUM" ? "border-electric-blue/45 bg-gradient-to-b from-electric-blue/[0.1] to-white/[0.025] shadow-glow" : "border-white/[0.08] bg-white/[0.025]"}`}>
              {plan.code === "PREMIUM" && <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-gradient-to-r from-electric-blue to-electric-red px-3 py-1 text-[8px] font-extrabold tracking-[0.12em] text-white">MOST POPULAR</span>}
              <div className="flex items-center justify-between"><div className={`flex h-9 w-9 items-center justify-center rounded-xl ${plan.code === "ULTIMATE" ? "bg-amber-400/15 text-amber-300" : "bg-electric-blue/10 text-electric-blue"}`}><Icon size={17} /></div>{current && <span className="badge !border-emerald-400/30 !bg-emerald-400/10 text-emerald-300">CURRENT</span>}</div>
              <h2 className="mt-4 font-display text-xl font-extrabold text-white">{plan.name}</h2>
              <p className="mt-1 text-[11px] text-silver-dim">{plan.tagline}</p>
              <div className="mt-5"><span className="font-display text-4xl font-extrabold text-white">{formatMoney(price, plan.currency)}</span><span className="text-xs text-silver-dim">/{yearly ? "year" : "month"}</span></div>
              <p className="mt-1 text-[10px] text-silver-dim">{plan.quality} · {plan.devices} device{plan.devices === 1 ? "" : "s"}</p>
              <ul className="mt-5 flex-1 space-y-2.5">{plan.features.map((feature) => <li key={feature} className="flex gap-2 text-xs text-silver"><Check size={14} className="mt-0.5 shrink-0 text-electric-blue" />{feature}</li>)}</ul>
              <button onClick={() => choose(plan)} disabled={busy !== null} className={`mt-6 flex w-full items-center justify-center gap-2 rounded-lg py-2.5 text-xs font-bold transition ${plan.code === "PREMIUM" ? "bg-gradient-to-r from-electric-blue to-blue-600 text-white hover:brightness-110" : "border border-white/10 bg-white/[0.04] text-white hover:bg-white/[0.09]"} disabled:opacity-50`}>
                {busy === plan.code ? <LoaderCircle size={14} className="animate-spin" /> : null}
                {current ? "Manage membership" : plan.code === "FREE" ? "Use Free plan" : "Subscribe"}
              </button>
            </article>
          );
        })}
      </div>

      <div className="mx-auto mt-10 grid max-w-3xl gap-3 text-left sm:grid-cols-3">
        {[["Secure billing", "Payments are processed by Stripe. Playbeat never stores card details."], ["Cancel anytime", "Keep access until the end of the current paid period."], ["Real entitlements", "The server enforces the quality and content included with your plan."]].map(([title, text]) => <div key={title} className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-4"><p className="text-[11px] font-bold text-white">{title}</p><p className="mt-1.5 text-[10px] leading-relaxed text-silver-dim">{text}</p></div>)}
      </div>
      <p className="mt-8 text-[10px] text-silver-dim">By subscribing you agree to our <Link to="/legal/terms" className="text-electric-blue hover:underline">Terms</Link> and <Link to="/legal/refund" className="text-electric-blue hover:underline">refund policy</Link>.</p>
    </div>
  );
}
