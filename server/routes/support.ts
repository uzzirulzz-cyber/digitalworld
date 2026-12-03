import { Router } from "express";
import { z } from "zod";
import { SupportTicket } from "../models.js";
import { optionalAuth } from "../lib/auth.js";
import { asyncHandler } from "../lib/http.js";

export const supportRouter = Router();
supportRouter.post("/tickets", optionalAuth, asyncHandler(async (req, res) => {
  const input = z.object({
    name: z.string().trim().min(2).max(80), email: z.string().email().max(160),
    subject: z.string().trim().min(3).max(120), message: z.string().trim().min(10).max(5000),
  }).parse(req.body);
  const ticket = await SupportTicket.create({ ...input, user: req.auth?.id });
  res.status(201).json({ ticket: { id: ticket._id, status: ticket.status }, message: "Your support request has been received." });
}));
