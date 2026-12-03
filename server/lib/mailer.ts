import nodemailer from "nodemailer";
import { config } from "../config.js";
import { ApiError } from "./http.js";

export async function sendMail(to: string, subject: string, html: string) {
  if (!config.smtp.host || !config.smtp.user || !config.smtp.pass) {
    throw new ApiError(503, "Email delivery is not configured. Set the SMTP environment variables.", "EMAIL_NOT_CONFIGURED");
  }
  const transport = nodemailer.createTransport({
    host: config.smtp.host,
    port: config.smtp.port,
    secure: config.smtp.port === 465,
    auth: { user: config.smtp.user, pass: config.smtp.pass },
  });
  await transport.sendMail({ from: config.smtp.from, to, subject, html });
}

export const authEmail = (title: string, url: string, action: string) =>
  `<div style="font-family:Arial,sans-serif;background:#05080f;color:#fff;padding:32px"><h1>${title}</h1><p>Use the secure link below to continue. It expires in one hour.</p><p><a href="${url}" style="color:#38bdf8">${action}</a></p><p>If you did not request this, you can ignore this email.</p></div>`;
