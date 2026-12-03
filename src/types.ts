export type Role = "USER" | "SUPER_ADMIN" | "CONTENT_MANAGER" | "MODERATOR" | "CUSTOMER_SUPPORT";
export type PlanCode = "FREE" | "BASIC" | "PREMIUM" | "ULTIMATE";

export interface Episode {
  key: string;
  number: number;
  title: string;
  synopsis: string;
  duration: number;
  thumbnailUrl?: string;
  introStart?: number;
  introEnd?: number;
  recapEnd?: number;
}

export interface Season { number: number; episodes: Episode[] }

export interface Media {
  _id: string;
  slug: string;
  kind: "movie" | "series";
  title: string;
  synopsis: string;
  year: number;
  genres: string[];
  region: string;
  language: string;
  audioLanguages: string[];
  rating: number;
  duration: number;
  quality: string;
  posterUrl?: string;
  backdropUrl?: string;
  trailerUrl?: string;
  subtitles?: { language: string; label: string; url: string }[];
  seasons?: Season[];
  tags: string[];
  minimumPlan: PlanCode;
  isDemo: boolean;
  published?: boolean;
  views?: number;
}

export interface Channel {
  _id: string;
  slug: string;
  name: string;
  logoUrl?: string;
  category: string;
  country: string;
  language: string;
  licensed: boolean;
  publicStream?: boolean;
  source?: string;
  isDemo: boolean;
  minimumPlan: PlanCode;
  epg: { title: string; startAt: string; endAt: string }[];
}

export interface SportEvent {
  _id: string;
  slug: string;
  home: string;
  away: string;
  league: string;
  sport: string;
  venue?: string;
  startAt: string;
  endAt?: string;
  score?: string;
  status: "UPCOMING" | "LIVE" | "FINISHED";
  posterUrl?: string;
  minimumPlan: PlanCode;
  isDemo: boolean;
}

export interface Plan {
  _id: string;
  code: PlanCode;
  name: string;
  tagline?: string;
  monthlyPrice: number;
  yearlyPrice: number;
  currency: string;
  quality: string;
  devices: number;
  features: string[];
  rank: number;
  stripeMonthlyPriceId?: string;
  stripeYearlyPriceId?: string;
  active?: boolean;
}

export interface User {
  id: string;
  email: string;
  name: string;
  roles: Role[];
  avatarUrl?: string | null;
  watchlist: string[];
  favoriteChannels: string[];
  locale?: string;
  emailVerified: boolean;
}

export interface Profile { _id: string; name: string; avatarUrl?: string; isKids: boolean; language: string }
export interface Subscription {
  _id: string;
  plan: PlanCode;
  status: "ACTIVE" | "PAST_DUE" | "CANCELLED" | "INCOMPLETE";
  provider: "NONE" | "STRIPE";
  currentPeriodEnd?: string;
  cancelAtPeriodEnd: boolean;
}
export interface Transaction { _id: string; amount: number; currency: string; status: string; description?: string; invoiceUrl?: string; createdAt: string }
export interface Progress { _id: string; media: string; episodeKey?: string; seconds: number; duration: number; percent: number; updatedAt: string }
export interface Notification { _id: string; type: string; title: string; body?: string; readAt?: string; createdAt: string }
export interface Banner { _id: string; media?: string; title?: string; subtitle?: string }
export interface Features { googleSignIn: boolean; emailDelivery: boolean; paidCheckout: boolean; uploads: boolean }
export interface HomeData { items: Media[]; channels: Channel[]; events: SportEvent[]; banners: Banner[] }
