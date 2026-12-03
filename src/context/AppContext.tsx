import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api } from "../lib/api";
import type { Features, Plan, Profile, Subscription, User } from "../types";

interface SessionResponse {
  user: User;
  subscription: Subscription;
  profiles: Profile[];
}

interface AppContextValue {
  user: User | null;
  profiles: Profile[];
  subscription: Subscription | null;
  plans: Plan[];
  features: Features;
  ready: boolean;
  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
  refresh: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<{ requiresVerification: boolean; message?: string }>;
  googleLogin: (credential: string) => Promise<void>;
  logout: () => Promise<void>;
  toggleWatchlist: (slug: string) => Promise<boolean>;
  saveProgress: (input: { media: string; episodeKey?: string; seconds: number; duration: number; percent: number }) => Promise<void>;
  checkout: (plan: string, interval: "monthly" | "yearly") => Promise<{ activated?: boolean }>;
  cancelMembership: () => Promise<void>;
  resumeMembership: () => Promise<void>;
  refreshMembership: () => Promise<void>;
}

const defaults: Features = { googleSignIn: false, emailDelivery: false, paidCheckout: false, uploads: false };
const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [features, setFeatures] = useState<Features>(defaults);
  const [ready, setReady] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const refresh = useCallback(async () => {
    const session = await api<SessionResponse>("/auth/me").catch(() => null);
    setUser(session?.user ?? null);
    setProfiles(session?.profiles ?? []);
    setSubscription(session?.subscription ?? null);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      api<SessionResponse>("/auth/me").catch(() => null),
      api<{ items: Plan[] }>("/plans").catch(() => ({ items: [] })),
      api<{ features: Features }>("/config").catch(() => ({ features: defaults })),
    ]).then(([session, planData, config]) => {
      if (!active) return;
      setUser(session?.user ?? null);
      setProfiles(session?.profiles ?? []);
      setSubscription(session?.subscription ?? null);
      setPlans(planData.items);
      setFeatures(config.features);
    }).finally(() => { if (active) setReady(true); });
    return () => { active = false; };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    await api("/auth/login", { method: "POST", body: JSON.stringify({ email, password }) });
    await refresh();
  }, [refresh]);

  const register = useCallback(async (name: string, email: string, password: string) => {
    const result = await api<{ requiresVerification?: boolean; message?: string }>("/auth/register", { method: "POST", body: JSON.stringify({ name, email, password }) });
    if (!result.requiresVerification) await refresh();
    return { requiresVerification: Boolean(result.requiresVerification), message: result.message };
  }, [refresh]);

  const googleLogin = useCallback(async (credential: string) => {
    await api("/auth/google", { method: "POST", body: JSON.stringify({ credential }) });
    await refresh();
  }, [refresh]);

  const logout = useCallback(async () => {
    await api("/auth/logout", { method: "POST" });
    setUser(null);
    setProfiles([]);
    setSubscription(null);
  }, []);

  const toggleWatchlist = useCallback(async (slug: string) => {
    if (!user) throw new Error("Sign in to save titles.");
    const saved = user.watchlist.includes(slug);
    await api(`/user/watchlist/${slug}`, { method: saved ? "DELETE" : "POST" });
    setUser((current) => current ? { ...current, watchlist: saved ? current.watchlist.filter((id) => id !== slug) : [...current.watchlist, slug] } : current);
    return !saved;
  }, [user]);

  const saveProgress = useCallback(async (input: { media: string; episodeKey?: string; seconds: number; duration: number; percent: number }) => {
    if (!user || !Number.isFinite(input.seconds) || input.duration <= 0) return;
    await api("/user/progress", { method: "PUT", body: JSON.stringify(input) }).catch(() => undefined);
  }, [user]);

  const refreshMembership = useCallback(async () => {
    const data = await api<{ subscription: Subscription }>("/subscriptions/me").catch(() => null);
    if (data) setSubscription(data.subscription);
  }, []);

  const checkout = useCallback(async (plan: string, interval: "monthly" | "yearly") => {
    const result = await api<{ activated?: boolean; url?: string }>("/subscriptions/checkout", { method: "POST", body: JSON.stringify({ plan, interval }) });
    if (result.url) {
      window.location.assign(result.url);
      return {};
    }
    await refreshMembership();
    return { activated: result.activated };
  }, [refreshMembership]);

  const cancelMembership = useCallback(async () => {
    await api("/subscriptions/cancel", { method: "POST" });
    await refreshMembership();
  }, [refreshMembership]);

  const resumeMembership = useCallback(async () => {
    await api("/subscriptions/resume", { method: "POST" });
    await refreshMembership();
  }, [refreshMembership]);

  const value = useMemo<AppContextValue>(() => ({
    user, profiles, subscription, plans, features, ready, searchOpen, setSearchOpen,
    refresh, login, register, googleLogin, logout, toggleWatchlist, saveProgress,
    checkout, cancelMembership, resumeMembership, refreshMembership,
  }), [user, profiles, subscription, plans, features, ready, searchOpen, refresh, login, register, googleLogin, logout, toggleWatchlist, saveProgress, checkout, cancelMembership, resumeMembership, refreshMembership]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error("useApp must be used inside AppProvider");
  return context;
}
