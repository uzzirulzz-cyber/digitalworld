import dotenv from "dotenv";

dotenv.config();

const production = process.env.NODE_ENV === "production";

if (production) {
  for (const key of ["MONGODB_URI", "JWT_SECRET", "STREAM_SECRET"]) {
    if (!process.env[key] || process.env[key]!.length < 32 && key !== "MONGODB_URI") {
      throw new Error(`${key} must be configured for production.`);
    }
  }
}

export const config = {
  production,
  port: Number(process.env.PORT ?? 4000),
  mongoUri: process.env.MONGODB_URI ?? "mongodb://127.0.0.1:27017/playbeat",
  clientUrl: process.env.CLIENT_URL ?? "http://localhost:5173",
  jwtSecret: process.env.JWT_SECRET ?? "development-only-jwt-secret-change-me",
  streamSecret: process.env.STREAM_SECRET ?? "development-only-stream-secret-change",
  requireVerification: process.env.AUTH_REQUIRE_VERIFICATION === "true" || production,
  googleClientId: process.env.GOOGLE_CLIENT_ID ?? "",
  stripeSecretKey: process.env.STRIPE_SECRET_KEY ?? "",
  stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET ?? "",
  stripeSuccessUrl: process.env.STRIPE_SUCCESS_URL ?? "http://localhost:5173/account?checkout=success",
  stripeCancelUrl: process.env.STRIPE_CANCEL_URL ?? "http://localhost:5173/plans?checkout=cancelled",
  smtp: {
    host: process.env.SMTP_HOST ?? "",
    port: Number(process.env.SMTP_PORT ?? 587),
    user: process.env.SMTP_USER ?? "",
    pass: process.env.SMTP_PASS ?? "",
    from: process.env.SMTP_FROM ?? "Playbeat <no-reply@playbeatdigital.world>",
  },
  s3: {
    endpoint: process.env.S3_ENDPOINT ?? "",
    region: process.env.S3_REGION ?? "auto",
    bucket: process.env.S3_BUCKET ?? "",
    accessKeyId: process.env.S3_ACCESS_KEY_ID ?? "",
    secretAccessKey: process.env.S3_SECRET_ACCESS_KEY ?? "",
    publicUrl: process.env.S3_PUBLIC_URL ?? "",
  },
};
