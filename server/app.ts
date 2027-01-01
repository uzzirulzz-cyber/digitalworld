import path from "node:path";
import { fileURLToPath } from "node:url";
import compression from "compression";
import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import mongoose from "mongoose";
import { config } from "./config.js";
import { adminRouter } from "./routes/admin.js";
import { authRouter } from "./routes/auth.js";
import { catalogRouter } from "./routes/catalog.js";
import { playbackRouter } from "./routes/playback.js";
import { stripeWebhookHandler, subscriptionRouter } from "./routes/subscriptions.js";
import { supportRouter } from "./routes/support.js";
import { userRouter } from "./routes/user.js";
import { ApiError, errorHandler } from "./lib/http.js";
import { getExclusiveBroadcastConfig } from "./lib/exclusiveBroadcast.js";

const here = path.dirname(fileURLToPath(import.meta.url));

export function createApp() {
  const app = express();
  app.set("trust proxy", 1);
  app.use(helmet({
    contentSecurityPolicy: config.production ? {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "https://accounts.google.com"],
        styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
        fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
        imgSrc: ["'self'", "data:", "blob:", "https:"],
        mediaSrc: ["'self'", "blob:", "https:"],
        connectSrc: ["'self'", "https:", "wss:"],
        frameSrc: ["'self'", "https://accounts.google.com"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: ["'self'"],
        upgradeInsecureRequests: null,
      },
    } : false,
    crossOriginResourcePolicy: { policy: "cross-origin" },
  }));
  app.use(cors({ origin: config.clientUrl, credentials: true }));
  app.use(compression());
  app.use(cookieParser());

  app.post("/api/subscriptions/webhook", express.raw({ type: "application/json" }), stripeWebhookHandler);

  app.use(express.json({ limit: "1mb" }));
  app.use(express.urlencoded({ extended: false, limit: "100kb" }));
  app.use("/api", rateLimit({ windowMs: 15 * 60 * 1000, limit: config.production ? 500 : 5000, standardHeaders: true, legacyHeaders: false }));
  app.use("/api/auth", rateLimit({ windowMs: 15 * 60 * 1000, limit: 40, standardHeaders: true, legacyHeaders: false }));
  app.use((req, _res, next) => {
    if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
    const origin = req.get("origin");
    if (origin && origin !== config.clientUrl) return next(new ApiError(403, "Request origin rejected.", "ORIGIN_REJECTED"));
    next();
  });

  app.get("/api/health", (_req, res) => {
    const connected = mongoose.connection.readyState === 1;
    res.status(connected ? 200 : 503).json({ status: connected ? "ok" : "database_unavailable", database: connected });
  });
  app.get("/api/exclusive-broadcast", (_req, res) => {
    res.set("Cache-Control", "no-store");
    res.json(getExclusiveBroadcastConfig());
  });
  app.use("/api/auth", authRouter);
  app.use("/api", catalogRouter);
  app.use("/api/playback", playbackRouter);
  app.use("/api/user", userRouter);
  app.use("/api/subscriptions", subscriptionRouter);
  app.use("/api/support", supportRouter);
  app.use("/api/admin", adminRouter);
  app.use("/api", (_req, res) => res.status(404).json({ error: "API route not found.", code: "NOT_FOUND" }));

  if (config.production) {
    const clientPath = path.resolve(here, "../dist");
    app.use(express.static(clientPath, {
      maxAge: "1y",
      index: false,
      setHeaders: (res, filePath) => {
        if (/[\\/](sw\.js|manifest\.webmanifest|offline\.html)$/.test(filePath)) res.setHeader("Cache-Control", "no-cache");
        else res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
      },
    }));
    app.get("*", (_req, res) => res.sendFile(path.join(clientPath, "index.html")));
  }
  app.use(errorHandler);
  return app;
}
