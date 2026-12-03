import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { Router } from "express";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { config } from "../config.js";
import { Channel, Media, Notification, Profile, Subscription, Transaction, User, WatchProgress } from "../models.js";
import { requireAuth } from "../lib/auth.js";
import { ApiError, asyncHandler } from "../lib/http.js";

export const userRouter = Router();
userRouter.use(requireAuth);

userRouter.post("/uploads/avatar", asyncHandler(async (req, res) => {
  const { contentType } = z.object({ contentType: z.enum(["image/jpeg", "image/png", "image/webp"]) }).parse(req.body);
  if (!config.s3.bucket || !config.s3.accessKeyId || !config.s3.secretAccessKey) {
    throw new ApiError(503, "Object storage is not configured. Set the S3 environment variables.", "STORAGE_NOT_CONFIGURED");
  }
  const client = new S3Client({
    region: config.s3.region,
    endpoint: config.s3.endpoint || undefined,
    credentials: { accessKeyId: config.s3.accessKeyId, secretAccessKey: config.s3.secretAccessKey },
  });
  const extension = contentType.split("/")[1];
  const key = `avatars/${req.auth!.id}/${randomUUID()}.${extension}`;
  const uploadUrl = await getSignedUrl(client, new PutObjectCommand({ Bucket: config.s3.bucket, Key: key, ContentType: contentType }), { expiresIn: 300 });
  const publicUrl = config.s3.publicUrl ? `${config.s3.publicUrl.replace(/\/$/, "")}/${key}` : `${config.s3.endpoint.replace(/\/$/, "")}/${config.s3.bucket}/${key}`;
  res.json({ uploadUrl, publicUrl, headers: { "Content-Type": contentType } });
}));

userRouter.patch("/account", asyncHandler(async (req, res) => {
  const input = z.object({ name: z.string().trim().min(2).max(80).optional(), avatarUrl: z.string().url().max(1000).optional(), locale: z.string().min(2).max(10).optional() }).parse(req.body);
  const user = await User.findByIdAndUpdate(req.auth!.id, input, { new: true, runValidators: true });
  res.json({ user });
}));

userRouter.get("/watchlist", asyncHandler(async (req, res) => {
  const user = await User.findById(req.auth!.id).lean();
  const items = await Media.find({ slug: { $in: user!.watchlist }, published: true }).select("-streamUrl -seasons.episodes.streamUrl").lean();
  res.json({ items });
}));

userRouter.post("/watchlist/:slug", asyncHandler(async (req, res) => {
  if (!await Media.exists({ slug: req.params.slug })) throw new ApiError(404, "Title not found.", "NOT_FOUND");
  await User.findByIdAndUpdate(req.auth!.id, { $addToSet: { watchlist: req.params.slug } });
  res.json({ saved: true });
}));

userRouter.delete("/watchlist/:slug", asyncHandler(async (req, res) => {
  await User.findByIdAndUpdate(req.auth!.id, { $pull: { watchlist: req.params.slug } });
  res.json({ saved: false });
}));

userRouter.post("/channels/:slug/favorite", asyncHandler(async (req, res) => {
  const slug = String(req.params.slug);
  if (!await Channel.exists({ slug, licensed: true })) throw new ApiError(404, "Channel not found.", "NOT_FOUND");
  const user = await User.findById(req.auth!.id);
  const saved = !user!.favoriteChannels.includes(slug);
  await user!.updateOne(saved ? { $addToSet: { favoriteChannels: slug } } : { $pull: { favoriteChannels: slug } });
  res.json({ saved });
}));

userRouter.get("/profiles", asyncHandler(async (req, res) => {
  res.json({ items: await Profile.find({ user: req.auth!.id }).lean() });
}));

userRouter.post("/profiles", asyncHandler(async (req, res) => {
  if (await Profile.countDocuments({ user: req.auth!.id }) >= 5) throw new ApiError(400, "An account can have up to five profiles.", "PROFILE_LIMIT");
  const input = z.object({ name: z.string().trim().min(1).max(40), avatarUrl: z.string().url().optional(), isKids: z.boolean().default(false), language: z.string().min(2).max(10).default("en") }).parse(req.body);
  const profile = await Profile.create({ ...input, user: req.auth!.id });
  res.status(201).json({ profile });
}));

userRouter.patch("/profiles/:id", asyncHandler(async (req, res) => {
  const input = z.object({ name: z.string().trim().min(1).max(40).optional(), avatarUrl: z.string().url().optional(), isKids: z.boolean().optional(), language: z.string().min(2).max(10).optional() }).parse(req.body);
  const profile = await Profile.findOneAndUpdate({ _id: req.params.id, user: req.auth!.id }, input, { new: true, runValidators: true });
  if (!profile) throw new ApiError(404, "Profile not found.", "NOT_FOUND");
  res.json({ profile });
}));

userRouter.delete("/profiles/:id", asyncHandler(async (req, res) => {
  if (await Profile.countDocuments({ user: req.auth!.id }) <= 1) throw new ApiError(400, "Keep at least one profile on your account.", "LAST_PROFILE");
  const result = await Profile.findOneAndDelete({ _id: req.params.id, user: req.auth!.id });
  if (!result) throw new ApiError(404, "Profile not found.", "NOT_FOUND");
  res.status(204).end();
}));

userRouter.get("/progress", asyncHandler(async (req, res) => {
  const items = await WatchProgress.find({ user: req.auth!.id, percent: { $lt: 98 } }).sort({ updatedAt: -1 }).limit(30).lean();
  res.json({ items });
}));

userRouter.get("/history", asyncHandler(async (req, res) => {
  const items = await WatchProgress.find({ user: req.auth!.id }).sort({ updatedAt: -1 }).limit(100).lean();
  res.json({ items });
}));

userRouter.put("/progress", asyncHandler(async (req, res) => {
  const input = z.object({
    media: z.string().min(1), episodeKey: z.string().optional(), profile: z.string().optional(),
    seconds: z.number().min(0), duration: z.number().min(0), percent: z.number().min(0).max(100),
  }).parse(req.body);
  if (!await Media.exists({ slug: input.media })) throw new ApiError(404, "Title not found.", "NOT_FOUND");
  const progress = await WatchProgress.findOneAndUpdate(
    { user: req.auth!.id, media: input.media, episodeKey: input.episodeKey ?? "" },
    { ...input, profile: input.profile || undefined },
    { new: true, upsert: true, runValidators: true },
  );
  res.json({ progress });
}));

userRouter.get("/membership", asyncHandler(async (req, res) => {
  const [subscription, transactions] = await Promise.all([
    Subscription.findOne({ user: req.auth!.id }).lean(),
    Transaction.find({ user: req.auth!.id }).sort({ createdAt: -1 }).limit(50).lean(),
  ]);
  res.json({ subscription, transactions });
}));

userRouter.get("/notifications", asyncHandler(async (req, res) => {
  const items = await Notification.find({ user: req.auth!.id }).sort({ createdAt: -1 }).limit(50).lean();
  res.json({ items });
}));

userRouter.post("/notifications/read", asyncHandler(async (req, res) => {
  await Notification.updateMany({ user: req.auth!.id, readAt: null }, { readAt: new Date() });
  res.json({ read: true });
}));
