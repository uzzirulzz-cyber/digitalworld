import { Schema, model } from "mongoose";

const options = { timestamps: true, versionKey: false } as const;
const roles = ["USER", "SUPER_ADMIN", "CONTENT_MANAGER", "MODERATOR", "CUSTOMER_SUPPORT"] as const;
const planCodes = ["FREE", "BASIC", "PREMIUM", "ULTIMATE"] as const;

const userSchema = new Schema({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
  name: { type: String, required: true, trim: true, maxlength: 80 },
  passwordHash: { type: String, select: false },
  googleId: { type: String, select: false },
  roles: { type: [String], enum: roles, default: ["USER"] },
  avatarUrl: String,
  emailVerifiedAt: Date,
  verificationTokenHash: { type: String, select: false },
  resetTokenHash: { type: String, select: false },
  resetTokenExpiresAt: { type: Date, select: false },
  watchlist: { type: [String], default: [] },
  favoriteChannels: { type: [String], default: [] },
  locale: { type: String, default: "en" },
  tokenVersion: { type: Number, default: 0 },
}, options);

const profileSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  name: { type: String, required: true, maxlength: 40 },
  avatarUrl: String,
  isKids: { type: Boolean, default: false },
  language: { type: String, default: "en" },
}, options);

const subtitleSchema = new Schema({ language: String, label: String, url: String }, { _id: false });
const episodeSchema = new Schema({
  key: { type: String, required: true },
  number: { type: Number, required: true },
  title: { type: String, required: true },
  synopsis: { type: String, default: "" },
  duration: { type: Number, default: 0 },
  thumbnailUrl: String,
  streamUrl: { type: String, required: true },
  introStart: { type: Number, default: 0 },
  introEnd: { type: Number, default: 0 },
  recapEnd: { type: Number, default: 0 },
}, { _id: false });
const seasonSchema = new Schema({ number: { type: Number, required: true }, episodes: [episodeSchema] }, { _id: false });

const mediaSchema = new Schema({
  slug: { type: String, required: true, unique: true, index: true },
  kind: { type: String, enum: ["movie", "series"], required: true, index: true },
  title: { type: String, required: true },
  synopsis: { type: String, default: "" },
  year: { type: Number, required: true },
  genres: { type: [String], default: [], index: true },
  region: { type: String, default: "International", index: true },
  language: { type: String, default: "English" },
  audioLanguages: { type: [String], default: ["English"] },
  rating: { type: Number, min: 0, max: 10, default: 0 },
  duration: { type: Number, default: 0 },
  quality: { type: String, default: "FHD" },
  posterUrl: String,
  backdropUrl: String,
  streamUrl: String,
  trailerUrl: String,
  subtitles: [subtitleSchema],
  seasons: [seasonSchema],
  tags: { type: [String], default: [], index: true },
  countries: { type: [String], default: ["ALL"] },
  minimumPlan: { type: String, enum: planCodes, default: "FREE" },
  isDemo: { type: Boolean, default: false },
  published: { type: Boolean, default: true, index: true },
  views: { type: Number, default: 0 },
}, options);

const channelSchema = new Schema({
  slug: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  logoUrl: String,
  category: { type: String, required: true, index: true },
  country: { type: String, default: "International" },
  language: { type: String, default: "English" },
  streamUrl: { type: String, required: true },
  licensed: { type: Boolean, default: false },
  publicStream: { type: Boolean, default: false, index: true },
  source: { type: String, default: "manual" },
  tvgId: String,
  isDemo: { type: Boolean, default: false },
  published: { type: Boolean, default: true },
  epg: [{ _id: false, title: String, startAt: Date, endAt: Date }],
  minimumPlan: { type: String, enum: planCodes, default: "FREE" },
}, options);

const sportEventSchema = new Schema({
  slug: { type: String, required: true, unique: true },
  home: { type: String, required: true },
  away: { type: String, required: true },
  league: { type: String, required: true },
  sport: { type: String, required: true, index: true },
  venue: String,
  startAt: { type: Date, required: true },
  endAt: Date,
  score: String,
  status: { type: String, enum: ["UPCOMING", "LIVE", "FINISHED"], default: "UPCOMING", index: true },
  posterUrl: String,
  streamUrl: String,
  licensed: { type: Boolean, default: false },
  isDemo: { type: Boolean, default: false },
  published: { type: Boolean, default: true },
  minimumPlan: { type: String, enum: planCodes, default: "PREMIUM" },
}, options);

const planSchema = new Schema({
  code: { type: String, enum: planCodes, required: true, unique: true },
  name: { type: String, required: true },
  tagline: String,
  monthlyPrice: { type: Number, min: 0, required: true },
  yearlyPrice: { type: Number, min: 0, required: true },
  currency: { type: String, default: "usd" },
  quality: String,
  devices: { type: Number, default: 1 },
  features: [String],
  rank: { type: Number, required: true },
  stripeMonthlyPriceId: String,
  stripeYearlyPriceId: String,
  active: { type: Boolean, default: true },
}, options);

const subscriptionSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true, index: true },
  plan: { type: String, enum: planCodes, default: "FREE" },
  status: { type: String, enum: ["ACTIVE", "PAST_DUE", "CANCELLED", "INCOMPLETE"], default: "ACTIVE" },
  provider: { type: String, enum: ["NONE", "STRIPE"], default: "NONE" },
  providerCustomerId: String,
  providerSubscriptionId: { type: String, sparse: true, unique: true },
  currentPeriodEnd: Date,
  cancelAtPeriodEnd: { type: Boolean, default: false },
}, options);

const transactionSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  subscription: { type: Schema.Types.ObjectId, ref: "Subscription" },
  provider: { type: String, default: "STRIPE" },
  providerSessionId: String,
  providerInvoiceId: { type: String, sparse: true, unique: true },
  amount: { type: Number, required: true },
  currency: { type: String, default: "usd" },
  status: { type: String, enum: ["PENDING", "PAID", "FAILED", "REFUNDED"], default: "PENDING" },
  description: String,
  invoiceUrl: String,
}, options);

const watchProgressSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  profile: { type: Schema.Types.ObjectId, ref: "Profile" },
  media: { type: String, required: true },
  episodeKey: String,
  seconds: { type: Number, min: 0, default: 0 },
  duration: { type: Number, min: 0, default: 0 },
  percent: { type: Number, min: 0, max: 100, default: 0 },
}, options);
watchProgressSchema.index({ user: 1, media: 1, episodeKey: 1 }, { unique: true });

const notificationSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  type: { type: String, default: "SYSTEM" },
  title: { type: String, required: true },
  body: String,
  readAt: Date,
}, options);

const supportTicketSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: "User" },
  name: { type: String, required: true },
  email: { type: String, required: true },
  subject: { type: String, required: true },
  message: { type: String, required: true },
  status: { type: String, enum: ["OPEN", "PENDING", "CLOSED"], default: "OPEN" },
}, options);

const bannerSchema = new Schema({
  media: { type: String, ref: "Media" },
  title: String,
  subtitle: String,
  position: { type: Number, default: 0 },
  active: { type: Boolean, default: true },
}, options);

const promoCodeSchema = new Schema({
  code: { type: String, required: true, unique: true, uppercase: true },
  percentOff: { type: Number, min: 1, max: 100, required: true },
  active: { type: Boolean, default: true },
  expiresAt: Date,
  maxRedemptions: Number,
}, options);

const advertisementSchema = new Schema({
  name: { type: String, required: true },
  mediaUrl: { type: String, required: true },
  targetUrl: String,
  active: { type: Boolean, default: true },
  startsAt: Date,
  endsAt: Date,
}, options);

export const User = model("User", userSchema);
export const Profile = model("Profile", profileSchema);
export const Media = model("Media", mediaSchema);
export const Channel = model("Channel", channelSchema);
export const SportEvent = model("SportEvent", sportEventSchema);
export const Plan = model("Plan", planSchema);
export const Subscription = model("Subscription", subscriptionSchema);
export const Transaction = model("Transaction", transactionSchema);
export const WatchProgress = model("WatchProgress", watchProgressSchema);
export const Notification = model("Notification", notificationSchema);
export const SupportTicket = model("SupportTicket", supportTicketSchema);
export const Banner = model("Banner", bannerSchema);
export const PromoCode = model("PromoCode", promoCodeSchema);
export const Advertisement = model("Advertisement", advertisementSchema);
export { planCodes, roles };
