import bcrypt from "bcryptjs";
import type { Express } from "express";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Channel, Media, Plan, Subscription, User } from "./models.js";

let mongo: MongoMemoryServer;
let app: Express;
let server: Server;
let baseUrl: string;
let viewer: ReturnType<typeof request.agent>;
let admin: ReturnType<typeof request.agent>;

beforeAll(async () => {
  process.env.NODE_ENV = "test";
  process.env.JWT_SECRET = "test-jwt-secret-that-is-long-enough-123";
  process.env.STREAM_SECRET = "test-stream-secret-that-is-long-enough";
  process.env.AUTH_REQUIRE_VERIFICATION = "false";
  process.env.CLIENT_URL = "http://localhost:5173";
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  const { createApp } = await import("./app.js");
  app = createApp();
  await new Promise<void>((resolve) => { server = app.listen(0, () => resolve()); });
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  viewer = request.agent(baseUrl);
  admin = request.agent(baseUrl);

  await Plan.insertMany([
    { code: "FREE", name: "Free", monthlyPrice: 0, yearlyPrice: 0, rank: 0, quality: "SD", devices: 1, features: [] },
    { code: "BASIC", name: "Basic", monthlyPrice: 6.99, yearlyPrice: 69.99, rank: 1, quality: "HD", devices: 2, features: [] },
    { code: "PREMIUM", name: "Premium", monthlyPrice: 12.99, yearlyPrice: 129.99, rank: 2, quality: "FHD", devices: 4, features: [] },
    { code: "ULTIMATE", name: "Ultimate", monthlyPrice: 19.99, yearlyPrice: 199.99, rank: 3, quality: "4K", devices: 6, features: [] },
  ]);
  await Media.create([
    {
      slug: "free-film", kind: "movie", title: "Free Film", year: 2026, genres: ["Drama"], region: "International",
      language: "English", rating: 8, duration: 100, minimumPlan: "FREE", published: true,
      streamUrl: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8", isDemo: true, tags: ["trending"],
    },
    {
      slug: "premium-film", kind: "movie", title: "Premium Film", year: 2026, genres: ["Thriller"], region: "Hollywood",
      language: "English", rating: 9, duration: 110, minimumPlan: "PREMIUM", published: true,
      streamUrl: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8", isDemo: true,
    },
  ]);
  await Channel.create({
    slug: "public-news", name: "Public News", category: "News", country: "United States",
    language: "English", streamUrl: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8",
    licensed: false, publicStream: true, source: "Free-TV/IPTV", published: true, minimumPlan: "FREE",
  });
  const adminUser = await User.create({
    email: "admin@example.com", name: "Test Admin", passwordHash: await bcrypt.hash("secure-pass-123", 12),
    roles: ["USER", "SUPER_ADMIN"], emailVerifiedAt: new Date(),
  });
  await Subscription.create({ user: adminUser._id, plan: "ULTIMATE", status: "ACTIVE", provider: "NONE" });
});

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await mongoose.disconnect();
  await mongo.stop();
});

describe("Playbeat API", () => {
  let premiumSlug = "";
  let premiumToken = "";

  it("serves public health, catalogue, and plans", async () => {
    expect((await request(baseUrl).get("/api/health")).status).toBe(200);
    const content = await request(baseUrl).get("/api/content?kind=movie");
    expect(content.status).toBe(200);
    expect(content.body.items).toHaveLength(2);
    expect(content.body.items[0].streamUrl).toBeUndefined();
    const plans = await request(baseUrl).get("/api/plans");
    expect(plans.body.items).toHaveLength(4);
  });

  it("registers, persists a secure session, and rejects duplicates", async () => {
    const response = await viewer.post("/api/auth/register").send({ name: "Ayesha Viewer", email: "viewer@example.com", password: "viewer-pass-123" });
    expect(response.status).toBe(201);
    expect(response.headers["set-cookie"]?.[0]).toContain("HttpOnly");
    const me = await viewer.get("/api/auth/me");
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe("viewer@example.com");
    expect(me.body.subscription.plan).toBe("FREE");
    expect(me.body.profiles).toHaveLength(1);
    const duplicate = await request(baseUrl).post("/api/auth/register").send({ name: "Someone Else", email: "viewer@example.com", password: "viewer-pass-123" });
    expect(duplicate.status).toBe(409);
  });

  it("validates credentials and persists watchlist and progress", async () => {
    expect((await request(baseUrl).post("/api/auth/login").send({ email: "viewer@example.com", password: "wrong-password" })).status).toBe(401);
    expect((await viewer.post("/api/user/watchlist/free-film")).status).toBe(200);
    const watchlist = await viewer.get("/api/user/watchlist");
    expect(watchlist.body.items[0].slug).toBe("free-film");
    const progress = await viewer.put("/api/user/progress").send({ media: "free-film", seconds: 300, duration: 1000, percent: 30 });
    expect(progress.status).toBe(200);
    expect((await viewer.get("/api/user/progress")).body.items[0].percent).toBe(30);
  });

  it("enforces plan entitlements server-side and issues short-lived playback tokens", async () => {
    const denied = await viewer.post("/api/playback/session").send({ type: "media", slug: "premium-film" });
    expect(denied.status).toBe(403);
    const allowed = await viewer.post("/api/playback/session").send({ type: "media", slug: "free-film" });
    expect(allowed.status).toBe(200);
    expect(allowed.body.url).toMatch(/^\/api\/playback\/stream\//);
    premiumSlug = "premium-film";
    premiumToken = allowed.body.url;
    const expiredOrTampered = await request(baseUrl).get("/api/playback/stream/not-a-token");
    expect(expiredOrTampered.status).toBe(403);
  });

  it("changes access after a plan update", async () => {
    await Subscription.updateOne({ user: (await User.findOne({ email: "viewer@example.com" }))!._id }, { plan: "PREMIUM", status: "ACTIVE" });
    const allowed = await viewer.post("/api/playback/session").send({ type: "media", slug: premiumSlug });
    expect(allowed.status).toBe(200);
    expect(premiumToken).toContain("/api/playback/stream/");
  });

  it("serves public IPTV channels and issues playback sessions", async () => {
    const channels = await request(baseUrl).get("/api/channels?q=public");
    expect(channels.status).toBe(200);
    expect(channels.body.items.some((channel: { slug: string }) => channel.slug === "public-news")).toBe(true);
    expect(channels.body.items[0].streamUrl).toBeUndefined();
    const session = await request(baseUrl).post("/api/playback/session").send({ type: "channel", slug: "public-news" });
    expect(session.status).toBe(200);
    expect(session.body.url).toMatch(/^\/api\/playback\/stream\//);
  });

  it("returns 403 from admin APIs for viewers", async () => {
    expect((await viewer.get("/api/admin/analytics")).status).toBe(403);
    expect((await viewer.get("/api/admin/content")).status).toBe(403);
  });

  it("lets a super admin read analytics, manage content, and edit pricing", async () => {
    expect((await admin.post("/api/auth/login").send({ email: "admin@example.com", password: "secure-pass-123" })).status).toBe(200);
    const analytics = await admin.get("/api/admin/analytics");
    expect(analytics.status).toBe(200);
    expect(analytics.body.users).toBeGreaterThanOrEqual(2);
    const created = await admin.post("/api/admin/content").send({
      title: "Admin Added Film", kind: "movie", year: 2026, genres: ["Drama"], region: "International",
      language: "English", rating: 7.5, value: "ignored", synopsis: "Created through the protected API.",
      streamUrl: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8", published: true, minimumPlan: "FREE",
    });
    expect(created.status).toBe(201);
    expect(created.body.item.slug).toBe("admin-added-film");
    const price = await admin.patch("/api/admin/plans/PREMIUM").send({ monthlyPrice: 14.99 });
    expect(price.status).toBe(200);
    expect((await request(baseUrl).get("/api/plans")).body.items.find((plan: { code: string }) => plan.code === "PREMIUM").monthlyPrice).toBe(14.99);
  });

  it("creates a real support ticket and rejects cross-origin mutations", async () => {
    const ticket = await request(baseUrl).post("/api/support/tickets").send({
      name: "Ayesha", email: "viewer@example.com", subject: "Subtitles", message: "Subtitles are not appearing on my television.",
    });
    expect(ticket.status).toBe(201);
    const crossOrigin = await request(baseUrl).post("/api/support/tickets").set("Origin", "https://attacker.example").send({
      name: "Ayesha", email: "viewer@example.com", subject: "Blocked", message: "This should not be accepted by the API.",
    });
    expect(crossOrigin.status).toBe(403);
  });
});
