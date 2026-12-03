import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { config } from "../config.js";
import { User } from "../models.js";
import { ApiError } from "./http.js";

export type Role = "USER" | "SUPER_ADMIN" | "CONTENT_MANAGER" | "MODERATOR" | "CUSTOMER_SUPPORT";
export interface AuthUser { id: string; email: string; name: string; roles: Role[] }

declare global {
  namespace Express { interface Request { auth?: AuthUser } }
}

interface TokenPayload { sub: string; tokenVersion: number }

export function issueSession(res: Response, user: { _id: unknown; tokenVersion?: number }) {
  const token = jwt.sign({ sub: String(user._id), tokenVersion: user.tokenVersion ?? 0 }, config.jwtSecret, { expiresIn: "7d" });
  res.cookie("pb_session", token, {
    httpOnly: true,
    secure: config.production,
    sameSite: "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: "/",
  });
}

export function clearSession(res: Response) {
  res.clearCookie("pb_session", { httpOnly: true, secure: config.production, sameSite: "lax", path: "/" });
}

async function resolveUser(req: Request): Promise<AuthUser | null> {
  const token = req.cookies?.pb_session as string | undefined;
  if (!token) return null;
  try {
    const payload = jwt.verify(token, config.jwtSecret) as TokenPayload;
    const user = await User.findById(payload.sub).select("email name roles tokenVersion").lean();
    if (!user || user.tokenVersion !== payload.tokenVersion) return null;
    return { id: String(user._id), email: user.email, name: user.name, roles: user.roles as Role[] };
  } catch {
    return null;
  }
}

export async function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  req.auth = await resolveUser(req) ?? undefined;
  next();
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  req.auth = await resolveUser(req) ?? undefined;
  if (!req.auth) return next(new ApiError(401, "Please sign in to continue.", "AUTH_REQUIRED"));
  next();
}

export const requireRoles = (...roles: Role[]) => [requireAuth, (req: Request, _res: Response, next: NextFunction) => {
  if (!req.auth?.roles.some((role) => roles.includes(role))) return next(new ApiError(403, "Your role does not allow this action.", "FORBIDDEN"));
  next();
}];
