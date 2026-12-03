import { Router } from "express";
import { z } from "zod";
import { Advertisement, Banner, Channel, Media, Plan, PromoCode, SportEvent, Subscription, SupportTicket, Transaction, User } from "../models.js";
import { requireRoles } from "../lib/auth.js";
import { ApiError, asyncHandler } from "../lib/http.js";

export const adminRouter = Router();
adminRouter.use(requireRoles("SUPER_ADMIN", "CONTENT_MANAGER", "MODERATOR", "CUSTOMER_SUPPORT"));

const url = z.string().url().max(2000);
const episode = z.object({
  key: z.string().min(1).max(160), number: z.number().int().min(1), title: z.string().min(1).max(160),
  synopsis: z.string().max(2000).default(""), duration: z.number().min(0).default(0),
  thumbnailUrl: url.optional(), streamUrl: url, introStart: z.number().min(0).default(0),
  introEnd: z.number().min(0).default(0), recapEnd: z.number().min(0).default(0),
});
const mediaSchema = z.object({
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(160).optional(), kind: z.enum(["movie", "series"]),
  title: z.string().min(1).max(200), synopsis: z.string().max(5000).default(""), year: z.number().int().min(1900).max(2100),
  genres: z.array(z.string().min(1).max(40)).default([]), region: z.string().min(1).max(50), language: z.string().min(1).max(50),
  audioLanguages: z.array(z.string()).default(["English"]), rating: z.number().min(0).max(10),
  duration: z.number().min(0).default(0), quality: z.string().max(20).default("FHD"),
  posterUrl: url.optional(), backdropUrl: url.optional(), streamUrl: url.optional(), trailerUrl: url.optional(),
  subtitles: z.array(z.object({ language: z.string(), label: z.string(), url })).default([]),
  seasons: z.array(z.object({ number: z.number().int().min(1), episodes: z.array(episode) })).default([]),
  tags: z.array(z.string()).default([]), countries: z.array(z.string()).default(["ALL"]),
  minimumPlan: z.enum(["FREE", "BASIC", "PREMIUM", "ULTIMATE"]).default("FREE"),
  isDemo: z.boolean().default(false), published: z.boolean().default(true),
});
const channelSchema = z.object({
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/), name: z.string().min(1).max(120), logoUrl: url.optional(),
  category: z.string().min(1).max(60), country: z.string().min(1).max(60), language: z.string().min(1).max(60),
  streamUrl: url, licensed: z.boolean(), isDemo: z.boolean().default(false), published: z.boolean().default(true),
  minimumPlan: z.enum(["FREE", "BASIC", "PREMIUM", "ULTIMATE"]).default("FREE"),
  epg: z.array(z.object({ title: z.string(), startAt: z.coerce.date(), endAt: z.coerce.date() })).default([]),
});
const eventSchema = z.object({
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/), home: z.string().min(1).max(100), away: z.string().min(1).max(100),
  league: z.string().min(1).max(100), sport: z.string().min(1).max(50), venue: z.string().max(160).optional(),
  startAt: z.coerce.date(), endAt: z.coerce.date().optional(), score: z.string().max(50).optional(),
  status: z.enum(["UPCOMING", "LIVE", "FINISHED"]), posterUrl: url.optional(), streamUrl: url.optional(),
  licensed: z.boolean(), isDemo: z.boolean().default(false), published: z.boolean().default(true),
  minimumPlan: z.enum(["FREE", "BASIC", "PREMIUM", "ULTIMATE"]).default("PREMIUM"),
});
const planPatch = z.object({
  name: z.string().min(1).max(80).optional(), tagline: z.string().max(200).optional(),
  monthlyPrice: z.number().min(0).optional(), yearlyPrice: z.number().min(0).optional(),
  quality: z.string().max(30).optional(), devices: z.number().int().min(1).max(20).optional(),
  features: z.array(z.string()).optional(), stripeMonthlyPriceId: z.string().max(200).optional(),
  stripeYearlyPriceId: z.string().max(200).optional(), active: z.boolean().optional(),
});

adminRouter.get("/analytics", requireRoles("SUPER_ADMIN"), asyncHandler(async (_req, res) => {
  const [users, subs, transactions, media, channels, events] = await Promise.all([
    User.countDocuments(), Subscription.find().lean(), Transaction.find({ status: "PAID" }).lean(),
    Media.countDocuments(), Channel.countDocuments(), SportEvent.countDocuments(),
  ]);
  const revenue = transactions.reduce((sum, item) => sum + item.amount, 0);
  const byPlan = subs.reduce<Record<string, number>>((out, item) => { out[item.plan] = (out[item.plan] ?? 0) + 1; return out; }, {});
  const monthly = transactions.reduce<Record<string, number>>((out, item) => {
    const key = item.createdAt.toISOString().slice(0, 7); out[key] = (out[key] ?? 0) + item.amount; return out;
  }, {});
  res.json({ users, subscribers: subs.filter((s) => s.plan !== "FREE" && s.status === "ACTIVE").length, revenue, media, channels, events, byPlan, monthly });
}));

adminRouter.get("/content", requireRoles("SUPER_ADMIN", "CONTENT_MANAGER"), asyncHandler(async (_req, res) => {
  res.json({ items: await Media.find().sort({ createdAt: -1 }).lean() });
}));

adminRouter.post("/content", requireRoles("SUPER_ADMIN", "CONTENT_MANAGER"), asyncHandler(async (req, res) => {
  const input = mediaSchema.parse(req.body);
  const slug = input.slug ?? input.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const item = await Media.create({ ...input, slug });
  res.status(201).json({ item });
}));

adminRouter.patch("/content/:id", requireRoles("SUPER_ADMIN", "CONTENT_MANAGER"), asyncHandler(async (req, res) => {
  const input = mediaSchema.partial().parse(req.body);
  const item = await Media.findByIdAndUpdate(req.params.id, input, { new: true, runValidators: true });
  if (!item) throw new ApiError(404, "Title not found.", "NOT_FOUND");
  res.json({ item });
}));

adminRouter.delete("/content/:id", requireRoles("SUPER_ADMIN", "CONTENT_MANAGER"), asyncHandler(async (req, res) => {
  const item = await Media.findByIdAndDelete(req.params.id);
  if (!item) throw new ApiError(404, "Title not found.", "NOT_FOUND");
  res.status(204).end();
}));

adminRouter.get("/channels", requireRoles("SUPER_ADMIN", "CONTENT_MANAGER"), asyncHandler(async (_req, res) => {
  res.json({ items: await Channel.find().sort({ name: 1 }).lean() });
}));
adminRouter.post("/channels", requireRoles("SUPER_ADMIN", "CONTENT_MANAGER"), asyncHandler(async (req, res) => {
  res.status(201).json({ item: await Channel.create(channelSchema.parse(req.body)) });
}));
adminRouter.patch("/channels/:id", requireRoles("SUPER_ADMIN", "CONTENT_MANAGER"), asyncHandler(async (req, res) => {
  const item = await Channel.findByIdAndUpdate(req.params.id, channelSchema.partial().parse(req.body), { new: true, runValidators: true });
  if (!item) throw new ApiError(404, "Channel not found.", "NOT_FOUND");
  res.json({ item });
}));
adminRouter.delete("/channels/:id", requireRoles("SUPER_ADMIN", "CONTENT_MANAGER"), asyncHandler(async (req, res) => {
  await Channel.findByIdAndDelete(req.params.id); res.status(204).end();
}));

adminRouter.get("/events", requireRoles("SUPER_ADMIN", "CONTENT_MANAGER"), asyncHandler(async (_req, res) => {
  res.json({ items: await SportEvent.find().sort({ startAt: 1 }).lean() });
}));
adminRouter.post("/events", requireRoles("SUPER_ADMIN", "CONTENT_MANAGER"), asyncHandler(async (req, res) => {
  res.status(201).json({ item: await SportEvent.create(eventSchema.parse(req.body)) });
}));
adminRouter.patch("/events/:id", requireRoles("SUPER_ADMIN", "CONTENT_MANAGER"), asyncHandler(async (req, res) => {
  const item = await SportEvent.findByIdAndUpdate(req.params.id, eventSchema.partial().parse(req.body), { new: true, runValidators: true });
  if (!item) throw new ApiError(404, "Event not found.", "NOT_FOUND");
  res.json({ item });
}));
adminRouter.delete("/events/:id", requireRoles("SUPER_ADMIN", "CONTENT_MANAGER"), asyncHandler(async (req, res) => {
  await SportEvent.findByIdAndDelete(req.params.id); res.status(204).end();
}));

adminRouter.get("/plans", requireRoles("SUPER_ADMIN"), asyncHandler(async (_req, res) => {
  res.json({ items: await Plan.find().sort({ rank: 1 }).lean() });
}));
adminRouter.patch("/plans/:code", requireRoles("SUPER_ADMIN"), asyncHandler(async (req, res) => {
  const item = await Plan.findOneAndUpdate({ code: req.params.code }, planPatch.parse(req.body), { new: true, runValidators: true });
  if (!item) throw new ApiError(404, "Plan not found.", "NOT_FOUND");
  res.json({ item });
}));

adminRouter.get("/users", requireRoles("SUPER_ADMIN", "MODERATOR", "CUSTOMER_SUPPORT"), asyncHandler(async (req, res) => {
  const q = String(req.query.q ?? "").slice(0, 100);
  const filter = q ? { $or: [{ email: { $regex: q, $options: "i" } }, { name: { $regex: q, $options: "i" } }] } : {};
  const users = await User.find(filter).select("-passwordHash -googleId -verificationTokenHash -resetTokenHash").limit(200).lean();
  res.json({ items: users });
}));
adminRouter.patch("/users/:id/roles", requireRoles("SUPER_ADMIN"), asyncHandler(async (req, res) => {
  const { roles } = z.object({ roles: z.array(z.enum(["USER", "SUPER_ADMIN", "CONTENT_MANAGER", "MODERATOR", "CUSTOMER_SUPPORT"])).min(1) }).parse(req.body);
  const user = await User.findByIdAndUpdate(req.params.id, { roles, $inc: { tokenVersion: 1 } }, { new: true, runValidators: true }).select("email name roles");
  if (!user) throw new ApiError(404, "User not found.", "NOT_FOUND");
  res.json({ user });
}));

adminRouter.get("/support", requireRoles("SUPER_ADMIN", "CUSTOMER_SUPPORT"), asyncHandler(async (_req, res) => {
  res.json({ items: await SupportTicket.find().sort({ createdAt: -1 }).limit(200).lean() });
}));
adminRouter.patch("/support/:id", requireRoles("SUPER_ADMIN", "CUSTOMER_SUPPORT"), asyncHandler(async (req, res) => {
  const { status } = z.object({ status: z.enum(["OPEN", "PENDING", "CLOSED"]) }).parse(req.body);
  const ticket = await SupportTicket.findByIdAndUpdate(req.params.id, { status }, { new: true });
  if (!ticket) throw new ApiError(404, "Ticket not found.", "NOT_FOUND");
  res.json({ ticket });
}));

adminRouter.get("/promotions", requireRoles("SUPER_ADMIN"), asyncHandler(async (_req, res) => {
  const [promos, banners, ads] = await Promise.all([PromoCode.find().lean(), Banner.find().lean(), Advertisement.find().lean()]);
  res.json({ promos, banners, ads });
}));
adminRouter.post("/promotions", requireRoles("SUPER_ADMIN"), asyncHandler(async (req, res) => {
  const input = z.object({ code: z.string().min(2).max(40), percentOff: z.number().min(1).max(100), expiresAt: z.coerce.date().optional(), maxRedemptions: z.number().int().positive().optional() }).parse(req.body);
  res.status(201).json({ item: await PromoCode.create(input) });
}));
adminRouter.delete("/promotions/:id", requireRoles("SUPER_ADMIN"), asyncHandler(async (req, res) => {
  await PromoCode.findByIdAndDelete(req.params.id); res.status(204).end();
}));
adminRouter.post("/banners", requireRoles("SUPER_ADMIN", "CONTENT_MANAGER"), asyncHandler(async (req, res) => {
  const input = z.object({ media: z.string().optional(), title: z.string().max(160).optional(), subtitle: z.string().max(300).optional(), position: z.number().int().default(0), active: z.boolean().default(true) }).parse(req.body);
  res.status(201).json({ item: await Banner.create(input) });
}));
adminRouter.delete("/banners/:id", requireRoles("SUPER_ADMIN", "CONTENT_MANAGER"), asyncHandler(async (req, res) => {
  await Banner.findByIdAndDelete(req.params.id); res.status(204).end();
}));
adminRouter.post("/advertisements", requireRoles("SUPER_ADMIN"), asyncHandler(async (req, res) => {
  const input = z.object({ name: z.string().min(1), mediaUrl: z.string().url(), targetUrl: z.string().url().optional(), active: z.boolean().default(true), startsAt: z.coerce.date().optional(), endsAt: z.coerce.date().optional() }).parse(req.body);
  res.status(201).json({ item: await Advertisement.create(input) });
}));
adminRouter.delete("/advertisements/:id", requireRoles("SUPER_ADMIN"), asyncHandler(async (req, res) => {
  await Advertisement.findByIdAndDelete(req.params.id); res.status(204).end();
}));
