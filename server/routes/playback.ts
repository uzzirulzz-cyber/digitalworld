import { Router } from "express";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { config } from "../config.js";
import { Channel, Media, Plan, SportEvent, Subscription } from "../models.js";
import { optionalAuth } from "../lib/auth.js";
import { ApiError, asyncHandler } from "../lib/http.js";

export const playbackRouter = Router();
const ranks: Record<string, number> = { FREE: 0, BASIC: 1, PREMIUM: 2, ULTIMATE: 3 };
type PlaybackType = "media" | "channel" | "event";
interface PlaybackToken { type: PlaybackType; slug: string; episodeKey?: string; trailer?: boolean }

async function assertEntitlement(userId: string | undefined, minimumPlan: string) {
  if (minimumPlan === "FREE") return;
  if (!userId) throw new ApiError(401, "Sign in with an eligible membership to watch this.", "AUTH_REQUIRED");
  const subscription = await Subscription.findOne({ user: userId, status: "ACTIVE" }).lean();
  const expired = subscription?.currentPeriodEnd && subscription.currentPeriodEnd < new Date();
  if (!subscription || expired || ranks[subscription.plan] < ranks[minimumPlan]) {
    throw new ApiError(403, `This stream requires the ${minimumPlan} plan.`, "PLAN_REQUIRED");
  }
}

async function getSource(type: PlaybackType, slug: string, episodeKey?: string, trailer = false) {
  if (type === "media") {
    const media = await Media.findOne({ slug, published: true }).lean();
    if (!media) throw new ApiError(404, "Title not found.", "NOT_FOUND");
    const episode = media.seasons?.flatMap((season) => season.episodes).find((item) => item.key === episodeKey);
    const streamUrl = trailer ? media.trailerUrl : episode?.streamUrl ?? media.streamUrl;
    if (!streamUrl) throw new ApiError(404, "No stream is configured for this title.", "STREAM_NOT_FOUND");
    return { streamUrl, minimumPlan: media.minimumPlan, isDemo: media.isDemo };
  }
  if (type === "channel") {
    const channel = await Channel.findOne({ slug, published: true, $or: [{ licensed: true }, { publicStream: true }] }).lean();
    if (!channel) throw new ApiError(404, "Channel not found.", "NOT_FOUND");
    return { streamUrl: channel.streamUrl, minimumPlan: channel.minimumPlan, isDemo: channel.isDemo };
  }
  const event = await SportEvent.findOne({ slug, published: true, licensed: true }).lean();
  if (!event?.streamUrl) throw new ApiError(404, "Licensed event stream not found.", "NOT_FOUND");
  return { streamUrl: event.streamUrl, minimumPlan: event.minimumPlan, isDemo: event.isDemo };
}

playbackRouter.post("/session", optionalAuth, asyncHandler(async (req, res) => {
  const input = z.object({ type: z.enum(["media", "channel", "event"]), slug: z.string().min(1).max(160), episodeKey: z.string().max(160).optional(), trailer: z.boolean().optional() }).parse(req.body);
  const source = await getSource(input.type, input.slug, input.episodeKey, input.trailer);
  if (!input.trailer) await assertEntitlement(req.auth?.id, source.minimumPlan);
  const token = jwt.sign({ type: input.type, slug: input.slug, episodeKey: input.episodeKey, trailer: input.trailer } satisfies PlaybackToken, config.streamSecret, { expiresIn: "5m", audience: "playbeat-playback" });
  if (input.type === "media" && !input.trailer) await Media.updateOne({ slug: input.slug }, { $inc: { views: 1 } });
  res.json({ url: `/api/playback/stream/${token}`, expiresIn: 300, isDemo: source.isDemo });
}));

playbackRouter.get("/stream/:token", asyncHandler(async (req, res) => {
  let payload: PlaybackToken;
  try {
    payload = jwt.verify(String(req.params.token), config.streamSecret, { audience: "playbeat-playback" }) as unknown as PlaybackToken;
  } catch {
    throw new ApiError(403, "The playback session expired. Restart the stream.", "PLAYBACK_EXPIRED");
  }
  const source = await getSource(payload.type, payload.slug, payload.episodeKey, payload.trailer);
  const url = new URL(source.streamUrl);
  if (!["https:", "http:"].includes(url.protocol)) throw new ApiError(400, "Unsupported stream protocol.", "INVALID_STREAM");
  res.redirect(307, url.toString());
}));

playbackRouter.get("/plans", asyncHandler(async (_req, res) => {
  const plans = await Plan.find({ active: true }).select("code rank").lean();
  res.json({ items: plans });
}));
