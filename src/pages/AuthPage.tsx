import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { CheckCircle2, Eye, EyeOff, LoaderCircle, Lock, Mail, UserRound } from "lucide-react";
import GoogleButton from "../components/GoogleButton";
import { useApp } from "../context/AppContext";
import { api } from "../lib/api";

type Mode = "login" | "register" | "forgot" | "reset";

export default function AuthPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { user, features, login, register, googleLogin, refresh } = useApp();
  const [mode, setMode] = useState<Mode>(params.get("mode") === "register" ? "register" : "login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [verified, setVerified] = useState(false);
  const [resetToken, setResetToken] = useState("");

  const next = params.get("next") ?? "/";
  const verifyToken = params.get("verify");
  const reset = params.get("reset");

  useEffect(() => { if (user && !verifyToken && !reset) navigate(next, { replace: true }); }, [user, navigate, next, verifyToken, reset]);
  useEffect(() => {
    if (!verifyToken) return;
    setBusy(true);
    api("/auth/verify-email", { method: "POST", body: JSON.stringify({ token: verifyToken }) })
      .then(async () => { await refresh(); setVerified(true); setNotice("Your email is verified. Welcome to Playbeat."); setMode("login"); })
      .catch((reason: Error) => setError(reason.message))
      .finally(() => setBusy(false));
  }, [verifyToken, refresh]);
  useEffect(() => { if (reset) { setResetToken(reset); setMode("reset"); } }, [reset]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(""); setNotice(""); setBusy(true);
    try {
      if (mode === "login") { await login(email, password); navigate(next, { replace: true }); }
      else if (mode === "register") {
        const result = await register(name.trim(), email, password);
        if (result.requiresVerification) setNotice(result.message ?? "Check your email to verify your account.");
        else navigate(next, { replace: true });
      } else if (mode === "forgot") {
        const result = await api<{ message: string }>("/auth/forgot-password", { method: "POST", body: JSON.stringify({ email }) });
        setNotice(result.message);
      } else {
        const result = await api<{ message: string }>("/auth/reset-password", { method: "POST", body: JSON.stringify({ token: resetToken, password }) });
        setNotice(result.message); setMode("login"); setPassword("");
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to continue.");
    } finally { setBusy(false); }
  };

  const google = async (credential: string) => {
    setBusy(true); setError("");
    try { await googleLogin(credential); navigate(next, { replace: true }); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Google sign-in failed."); }
    finally { setBusy(false); }
  };

  const title = mode === "register" ? "Create your world" : mode === "forgot" ? "Reset your password" : mode === "reset" ? "Choose a new password" : "Welcome back";
  const subtitle = mode === "register" ? "Films, series, sport and live TV in one membership." : mode === "forgot" ? "We'll send a secure link if the account exists." : mode === "reset" ? "Use at least eight characters." : "Your world. Your entertainment.";

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 pb-12 pt-24">
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(70%_60%_at_50%_0%,rgba(56,189,248,0.14),transparent_60%)]" />
      <div className="absolute left-1/2 top-24 -z-10 h-72 w-72 -translate-x-1/2 rounded-full bg-electric-red/[0.07] blur-3xl" />
      <div className="w-full max-w-md rounded-3xl border border-white/[0.1] bg-navy/85 p-7 shadow-card backdrop-blur-2xl md:p-9">
        <div className="mb-7 flex items-center justify-center gap-2.5"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-electric-blue to-electric-red"><span className="ml-0.5 h-0 w-0 border-y-[7px] border-l-[10px] border-y-transparent border-l-white" /></span><span className="font-display text-base font-extrabold tracking-tight text-white">PLAYBEAT DIGITAL WORLD</span></div>
        {verified && <div className="mb-5 flex items-center gap-2 rounded-xl border border-emerald-400/25 bg-emerald-400/10 px-4 py-3 text-xs text-emerald-200"><CheckCircle2 size={16} />Email verified. Sign in to continue.</div>}
        <h1 className="text-center font-display text-2xl font-extrabold text-white">{title}</h1>
        <p className="mt-1.5 text-center text-xs text-silver-dim">{subtitle}</p>

        {mode === "login" && <div className="mt-6"><GoogleButton enabled={features.googleSignIn} onCredential={google} /></div>}
        {mode === "login" && !features.googleSignIn && <div className="my-5 flex items-center gap-3"><span className="h-px flex-1 bg-white/10" /><span className="text-[10px] text-silver-dim">or use email</span><span className="h-px flex-1 bg-white/10" /></div>}

        <form onSubmit={submit} className="mt-5 space-y-3.5">
          {mode === "register" && <Field icon={<UserRound size={15} />}><input value={name} onChange={(event) => setName(event.target.value)} placeholder="Full name" autoComplete="name" className="input !pl-10" required /></Field>}
          {mode !== "reset" && <Field icon={<Mail size={15} />}><input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="Email address" autoComplete="email" className="input !pl-10" required /></Field>}
          {(mode === "login" || mode === "register" || mode === "reset") && <Field icon={<Lock size={15} />}><input type={show ? "text" : "password"} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Password" autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={8} className="input !px-10" required /><button type="button" onClick={() => setShow((value) => !value)} aria-label="Toggle password visibility" className="absolute right-3 top-1/2 -translate-y-1/2 text-silver-dim hover:text-white">{show ? <EyeOff size={15} /> : <Eye size={15} />}</button></Field>}
          {error && <p className="rounded-lg border border-rose-400/20 bg-rose-400/[0.07] px-3 py-2 text-[11px] text-rose-200">{error}</p>}
          {notice && <p className="rounded-lg border border-emerald-400/20 bg-emerald-400/[0.07] px-3 py-2 text-[11px] leading-relaxed text-emerald-200">{notice}</p>}
          {mode === "login" && <div className="text-right"><button type="button" onClick={() => { setMode("forgot"); setError(""); setNotice(""); }} className="text-[11px] text-electric-blue hover:underline">Forgot password?</button></div>}
          <button type="submit" disabled={busy} className="btn-primary w-full justify-center !py-3">{busy && <LoaderCircle size={15} className="animate-spin" />}{mode === "login" ? "Sign in" : mode === "register" ? "Create account" : mode === "forgot" ? "Send reset link" : "Update password"}</button>
        </form>

        {mode !== "reset" && <p className="mt-6 text-center text-xs text-silver-dim">{mode === "register" ? "Already a member?" : "New to Playbeat?"}{" "}<button onClick={() => { setMode(mode === "register" ? "login" : "register"); setError(""); setNotice(""); }} className="font-semibold text-electric-blue hover:underline">{mode === "register" ? "Sign in" : "Create an account"}</button></p>}
        {mode === "forgot" && <button onClick={() => setMode("login")} className="mt-4 w-full text-center text-[11px] text-silver-dim hover:text-white">Back to sign in</button>}
        <p className="mt-6 text-center text-[9px] leading-relaxed text-silver-dim/70">Protected by secure, http-only sessions. By continuing you agree to our <Link to="/legal/terms" className="text-electric-blue hover:underline">terms</Link> and <Link to="/legal/privacy" className="text-electric-blue hover:underline">privacy policy</Link>.</p>
      </div>
    </div>
  );
}

function Field({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return <div className="relative"><span className="pointer-events-none absolute left-3.5 top-1/2 z-10 -translate-y-1/2 text-silver-dim">{icon}</span>{children}</div>;
}
