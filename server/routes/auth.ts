import { createHash, randomBytes } from "node:crypto";
import { Router } from "express";
import bcrypt from "bcryptjs";
import { OAuth2Client } from "google-auth-library";
import { z } from "zod";
import { config } from "../config.js";
import { Profile, Subscription, User } from "../models.js";
import { clearSession, issueSession, optionalAuth, requireAuth } from "../lib/auth.js";
import { ApiError, asyncHandler } from "../lib/http.js";
import { authEmail, sendMail } from "../lib/mailer.js";

export const authRouter = Router();
const googleClient = new OAuth2Client(config.googleClientId);
const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");
const credentials = z.object({ email: z.string().email().max(160), password: z.string().min(8).max(128) });
const registerSchema = credentials.extend({ name: z.string().trim().min(2).max(80) });

function publicUser(user: { _id: unknown; email: string; name: string; roles: string[]; avatarUrl?: string | null; watchlist: string[]; favoriteChannels: string[]; locale?: string | null; emailVerifiedAt?: Date | null }) {
  return { id: String(user._id), email: user.email, name: user.name, roles: user.roles, avatarUrl: user.avatarUrl, watchlist: user.watchlist, favoriteChannels: user.favoriteChannels, locale: user.locale, emailVerified: Boolean(user.emailVerifiedAt) };
}

async function initializeAccount(userId: unknown, name: string) {
  await Promise.all([
    Profile.create({ user: userId, name, language: "en" }),
    Subscription.create({ user: userId, plan: "FREE", status: "ACTIVE", provider: "NONE" }),
  ]);
}

async function sendVerification(user: { _id: unknown; email: string }) {
  const token = randomBytes(32).toString("hex");
  await User.findByIdAndUpdate(user._id, { verificationTokenHash: hashToken(token) });
  const url = `${config.clientUrl}/auth?verify=${token}`;
  await sendMail(user.email, "Verify your Playbeat account", authEmail("Welcome to Playbeat", url, "Verify my email"));
}

authRouter.post("/register", asyncHandler(async (req, res) => {
  const input = registerSchema.parse(req.body);
  const email = input.email.toLowerCase();
  if (await User.exists({ email })) throw new ApiError(409, "An account already uses this email.", "EMAIL_IN_USE");
  const user = await User.create({
    ...input,
    email,
    passwordHash: await bcrypt.hash(input.password, 12),
    emailVerifiedAt: config.requireVerification ? undefined : new Date(),
  });
  await initializeAccount(user._id, user.name);
  if (config.requireVerification) {
    await sendVerification(user);
    res.status(201).json({ message: "Account created. Check your email to verify your account.", requiresVerification: true });
    return;
  }
  issueSession(res, user);
  res.status(201).json({ user: publicUser(user) });
}));

authRouter.post("/login", asyncHandler(async (req, res) => {
  const input = credentials.parse(req.body);
  const user = await User.findOne({ email: input.email.toLowerCase() }).select("+passwordHash");
  if (!user?.passwordHash || !await bcrypt.compare(input.password, user.passwordHash)) {
    throw new ApiError(401, "Email or password is incorrect.", "INVALID_CREDENTIALS");
  }
  if (config.requireVerification && !user.emailVerifiedAt) throw new ApiError(403, "Verify your email before signing in.", "EMAIL_NOT_VERIFIED");
  issueSession(res, user);
  res.json({ user: publicUser(user) });
}));

authRouter.post("/google", asyncHandler(async (req, res) => {
  if (!config.googleClientId) throw new ApiError(503, "Google sign-in is not configured.", "GOOGLE_NOT_CONFIGURED");
  const { credential } = z.object({ credential: z.string().min(20) }).parse(req.body);
  const ticket = await googleClient.verifyIdToken({ idToken: credential, audience: config.googleClientId });
  const payload = ticket.getPayload();
  if (!payload?.sub || !payload.email || !payload.email_verified) throw new ApiError(401, "Google could not verify this account.", "GOOGLE_INVALID");
  let user = await User.findOne({ email: payload.email.toLowerCase() }).select("+googleId");
  if (!user) {
    user = await User.create({ email: payload.email.toLowerCase(), name: payload.name ?? payload.email.split("@")[0], googleId: payload.sub, avatarUrl: payload.picture, emailVerifiedAt: new Date() });
    await initializeAccount(user._id, user.name);
  } else if (!user.googleId) {
    user.googleId = payload.sub;
    user.emailVerifiedAt = user.emailVerifiedAt ?? new Date();
    await user.save();
  }
  issueSession(res, user);
  res.json({ user: publicUser(user) });
}));

authRouter.post("/verify-email", asyncHandler(async (req, res) => {
  const { token } = z.object({ token: z.string().length(64) }).parse(req.body);
  const user = await User.findOne({ verificationTokenHash: hashToken(token) }).select("+verificationTokenHash");
  if (!user) throw new ApiError(400, "This verification link is invalid or has already been used.", "INVALID_TOKEN");
  user.emailVerifiedAt = new Date();
  user.verificationTokenHash = undefined;
  await user.save();
  issueSession(res, user);
  res.json({ user: publicUser(user) });
}));

authRouter.post("/resend-verification", asyncHandler(async (req, res) => {
  const { email } = z.object({ email: z.string().email() }).parse(req.body);
  const user = await User.findOne({ email: email.toLowerCase() });
  if (user && !user.emailVerifiedAt) await sendVerification(user);
  res.status(202).json({ message: "If the account needs verification, an email has been sent." });
}));

authRouter.post("/forgot-password", asyncHandler(async (req, res) => {
  const { email } = z.object({ email: z.string().email() }).parse(req.body);
  const user = await User.findOne({ email: email.toLowerCase() });
  if (user) {
    const token = randomBytes(32).toString("hex");
    user.resetTokenHash = hashToken(token);
    user.resetTokenExpiresAt = new Date(Date.now() + 60 * 60 * 1000);
    await user.save();
    const url = `${config.clientUrl}/auth?reset=${token}`;
    await sendMail(user.email, "Reset your Playbeat password", authEmail("Reset your password", url, "Choose a new password"));
  }
  res.status(202).json({ message: "If an account matches that email, a reset link has been sent." });
}));

authRouter.post("/reset-password", asyncHandler(async (req, res) => {
  const { token, password } = z.object({ token: z.string().length(64), password: z.string().min(8).max(128) }).parse(req.body);
  const user = await User.findOne({ resetTokenHash: hashToken(token), resetTokenExpiresAt: { $gt: new Date() } }).select("+resetTokenHash +resetTokenExpiresAt");
  if (!user) throw new ApiError(400, "This reset link is invalid or expired.", "INVALID_TOKEN");
  user.passwordHash = await bcrypt.hash(password, 12);
  user.resetTokenHash = undefined;
  user.resetTokenExpiresAt = undefined;
  user.tokenVersion += 1;
  await user.save();
  clearSession(res);
  res.json({ message: "Password updated. Sign in with your new password." });
}));

authRouter.get("/me", requireAuth, asyncHandler(async (req, res) => {
  const [user, subscription, profiles] = await Promise.all([
    User.findById(req.auth!.id),
    Subscription.findOne({ user: req.auth!.id }).lean(),
    Profile.find({ user: req.auth!.id }).lean(),
  ]);
  res.json({ user: publicUser(user!), subscription, profiles });
}));

authRouter.post("/logout", optionalAuth, (_req, res) => {
  clearSession(res);
  res.json({ message: "Signed out." });
});
