import type { NextFunction, Request, RequestHandler, Response } from "express";
import { ZodError } from "zod";

export class ApiError extends Error {
  constructor(public status: number, message: string, public code = "API_ERROR") {
    super(message);
  }
}

export const asyncHandler = (handler: (req: Request, res: Response, next: NextFunction) => Promise<unknown>): RequestHandler =>
  (req, res, next) => { void Promise.resolve(handler(req, res, next)).catch(next); };

export function errorHandler(error: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (error instanceof ZodError) {
    res.status(400).json({ error: "Please check the submitted fields.", code: "VALIDATION_ERROR", details: error.flatten() });
    return;
  }
  if (error instanceof ApiError) {
    res.status(error.status).json({ error: error.message, code: error.code });
    return;
  }
  if (typeof error === "object" && error !== null && "code" in error && error.code === 11000) {
    res.status(409).json({ error: "A record with that unique value already exists.", code: "DUPLICATE_RECORD" });
    return;
  }
  console.error(error);
  res.status(500).json({ error: "The server could not complete this request.", code: "INTERNAL_ERROR" });
}
