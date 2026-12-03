import { Router } from "express";
import { z } from "zod";
import { Banner, Channel, Media, Plan, SportEvent } from "../models.js";
import { ApiError, asyncHandler } from "../lib/http.js";

export const catalogRouter = Router();
const publicMedia = "-streamUrl -trailerUrl -seasons.episodes.streamUrl";
const visibleChannel = { published: true, $or: [{ licensed: true }, { publicStream: true }] };

catalogRouter.get("/config", (_req, res) => {
  res.json({
    features: {
      googleSignIn: Boolean(process.env.GOOGLE_CLIENT_ID),
      emailDelivery: Boolean(process.env.SMTP_HOST && process.env.SMTP_USER),
      paidCheckout: Boolean(process.env.STRIPE_SECRET_KEY),
      uploads: Boolean(process.env.S3_BUCKET && process.env.S3_ACCESS_KEY_ID),
    },
  });
});
const querySchema = z.object({
  kind: z.enum(["movie", "series"]).optional(),
  q: z.string().max(100).optional(),
  genre: z.string().max(50).optional(),
  region: z.string().max(50).optional(),
  tag: z.string().max(50).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(100),
});

catalogRouter.get("/content", asyncHandler(async (req, res) => {
  const query = querySchema.parse(req.query);
  const filter: Record<string, unknown> = { published: true };
  if (query.kind) filter.kind = query.kind;
  if (query.genre && query.genre !== "All") filter.genres = query.genre;
  if (query.region && query.region !== "All") filter.region = query.region;
  if (query.tag) filter.tags = query.tag;
  if (query.q) filter.$or = ["title", "synopsis"].map((field) => ({ [field]: { $regex: query.q!.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" } }));
  const items = await Media.find(filter).select(publicMedia).sort({ createdAt: -1 }).limit(query.limit).lean();
  res.json({ items });
}));

catalogRouter.get("/content/:slug", asyncHandler(async (req, res) => {
  const item = await Media.findOne({ slug: req.params.slug, published: true }).select(publicMedia).lean();
  if (!item) throw new ApiError(404, "This title is not available.", "NOT_FOUND");
  const related = await Media.find({ _id: { $ne: item._id }, published: true, $or: [{ genres: { $in: item.genres } }, { region: item.region }] }).select(publicMedia).limit(12).lean();
  res.json({ item, related });
}));

catalogRouter.get("/home", asyncHandler(async (_req, res) => {
  const [items, channels, events, banners] = await Promise.all([
    Media.find({ published: true }).select(publicMedia).sort({ createdAt: -1 }).lean(),
    Channel.find(visibleChannel).select("-streamUrl").sort({ name: 1 }).limit(120).lean(),
    SportEvent.find({ published: true }).select("-streamUrl").sort({ startAt: 1 }).lean(),
    Banner.find({ active: true }).sort({ position: 1 }).lean(),
  ]);
  res.json({ items, channels, events, banners });
}));

catalogRouter.get("/channels", asyncHandler(async (req, res) => {
  const query = z.object({
    category: z.string().max(60).optional(),
    country: z.string().max(80).optional(),
    language: z.string().max(60).optional(),
    q: z.string().max(100).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(120).default(60),
  }).parse(req.query);

  const clauses: Record<string, unknown>[] = [{ $or: [{ licensed: true }, { publicStream: true }] }];
  for (const key of ["category", "country", "language"] as const) {
    if (query[key] && query[key] !== "All") clauses.push({ [key]: query[key] });
  }
  if (query.q) {
    const pattern = query.q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    clauses.push({ $or: ["name", "country", "category"].map((field) => ({ [field]: { $regex: pattern, $options: "i" } })) });
  }

  const filter = { published: true, $and: clauses };
  const facetFilter = { published: true, $or: [{ licensed: true }, { publicStream: true }] };
  const [items, total, categories, countries, languages] = await Promise.all([
    Channel.find(filter).select("-streamUrl").sort({ name: 1 }).skip((query.page - 1) * query.limit).limit(query.limit).lean(),
    Channel.countDocuments(filter),
    Channel.distinct("category", facetFilter),
    Channel.distinct("country", facetFilter),
    Channel.distinct("language", facetFilter),
  ]);

  res.json({
    items,
    total,
    page: query.page,
    pages: Math.max(1, Math.ceil(total / query.limit)),
    facets: {
      categories: categories.sort(),
      countries: countries.sort(),
      languages: languages.sort(),
    },
  });
}));

catalogRouter.get("/channels/:slug", asyncHandler(async (req, res) => {
  const channel = await Channel.findOne({ ...visibleChannel, slug: req.params.slug }).select("-streamUrl").lean();
  if (!channel) throw new ApiError(404, "Channel not found.", "NOT_FOUND");
  res.json({ item: channel });
}));

catalogRouter.get("/sports", asyncHandler(async (_req, res) => {
  const items = await SportEvent.find({ published: true }).select("-streamUrl").sort({ startAt: 1 }).lean();
  res.json({ items });
}));

catalogRouter.get("/plans", asyncHandler(async (_req, res) => {
  const items = await Plan.find({ active: true }).sort({ rank: 1 }).lean();
  res.json({ items });
}));
