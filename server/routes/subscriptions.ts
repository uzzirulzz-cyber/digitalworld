import type { Request, Response } from "express";
import { Router } from "express";
import Stripe from "stripe";
import { z } from "zod";
import { config } from "../config.js";
import { Notification, Plan, Subscription, Transaction } from "../models.js";
import { requireAuth } from "../lib/auth.js";
import { ApiError, asyncHandler } from "../lib/http.js";

export const subscriptionRouter = Router();
const stripe = config.stripeSecretKey ? new Stripe(config.stripeSecretKey) : null;
const planRank: Record<string, number> = { FREE: 0, BASIC: 1, PREMIUM: 2, ULTIMATE: 3 };
const stripeStatus: Record<string, "ACTIVE" | "PAST_DUE" | "CANCELLED" | "INCOMPLETE"> = {
  active: "ACTIVE", trialing: "ACTIVE", past_due: "PAST_DUE", canceled: "CANCELLED",
  unpaid: "PAST_DUE", incomplete: "INCOMPLETE", incomplete_expired: "CANCELLED", paused: "CANCELLED",
};

function requireStripe() {
  if (!stripe) throw new ApiError(503, "Paid checkout is not configured. Add STRIPE_SECRET_KEY and plan price IDs.", "STRIPE_NOT_CONFIGURED");
  return stripe;
}

async function activatePlan(userId: string, plan: string, providerData: { customerId?: string; subscriptionId?: string; periodEnd?: Date }) {
  return Subscription.findOneAndUpdate(
    { user: userId },
    {
      plan,
      status: "ACTIVE",
      provider: providerData.subscriptionId ? "STRIPE" : "NONE",
      providerCustomerId: providerData.customerId,
      providerSubscriptionId: providerData.subscriptionId,
      currentPeriodEnd: providerData.periodEnd,
      cancelAtPeriodEnd: false,
    },
    { upsert: true, new: true, runValidators: true },
  );
}

subscriptionRouter.get("/me", requireAuth, asyncHandler(async (req, res) => {
  const [subscription, transactions] = await Promise.all([
    Subscription.findOne({ user: req.auth!.id }).lean(),
    Transaction.find({ user: req.auth!.id }).sort({ createdAt: -1 }).limit(50).lean(),
  ]);
  res.json({ subscription, transactions });
}));

subscriptionRouter.post("/checkout", requireAuth, asyncHandler(async (req, res) => {
  const input = z.object({ plan: z.enum(["FREE", "BASIC", "PREMIUM", "ULTIMATE"]), interval: z.enum(["monthly", "yearly"]).default("monthly") }).parse(req.body);
  const plan = await Plan.findOne({ code: input.plan, active: true }).lean();
  if (!plan) throw new ApiError(404, "Plan not found.", "NOT_FOUND");
  if (plan.code === "FREE") {
    await activatePlan(req.auth!.id, "FREE", {});
    res.json({ activated: true, plan: "FREE" });
    return;
  }
  const provider = requireStripe();
  const priceId = input.interval === "yearly" ? plan.stripeYearlyPriceId : plan.stripeMonthlyPriceId;
  if (!priceId) throw new ApiError(503, `The ${plan.name} plan has no Stripe price configured. Add one in the admin dashboard.`, "PRICE_NOT_CONFIGURED");
  const existing = await Subscription.findOne({ user: req.auth!.id }).lean();
  let customerId = existing?.providerCustomerId;
  if (!customerId) {
    const customer = await provider.customers.create({ email: req.auth!.email, name: req.auth!.name, metadata: { userId: req.auth!.id } });
    customerId = customer.id;
  }
  const session = await provider.checkout.sessions.create({
    mode: "subscription",
    customer: customerId,
    line_items: [{ price: priceId, quantity: 1 }],
    allow_promotion_codes: true,
    success_url: config.stripeSuccessUrl,
    cancel_url: config.stripeCancelUrl,
    metadata: { userId: req.auth!.id, planCode: plan.code },
    subscription_data: { metadata: { userId: req.auth!.id, planCode: plan.code } },
  });
  if (!session.url) throw new ApiError(502, "Stripe did not return a checkout URL.", "STRIPE_ERROR");
  res.json({ url: session.url });
}));

subscriptionRouter.post("/cancel", requireAuth, asyncHandler(async (req, res) => {
  const subscription = await Subscription.findOne({ user: req.auth!.id });
  if (!subscription || subscription.plan === "FREE") throw new ApiError(400, "There is no paid membership to cancel.", "NO_PAID_PLAN");
  if (subscription.provider === "STRIPE" && subscription.providerSubscriptionId) {
    const updated = await requireStripe().subscriptions.update(subscription.providerSubscriptionId, { cancel_at_period_end: true });
    subscription.cancelAtPeriodEnd = true;
    subscription.currentPeriodEnd = new Date(updated.current_period_end * 1000);
    await subscription.save();
  }
  res.json({ subscription });
}));

subscriptionRouter.post("/resume", requireAuth, asyncHandler(async (req, res) => {
  const subscription = await Subscription.findOne({ user: req.auth!.id });
  if (!subscription?.providerSubscriptionId || subscription.provider !== "STRIPE") throw new ApiError(400, "There is no Stripe membership to resume.", "NO_PAID_PLAN");
  await requireStripe().subscriptions.update(subscription.providerSubscriptionId, { cancel_at_period_end: false });
  subscription.cancelAtPeriodEnd = false;
  await subscription.save();
  res.json({ subscription });
}));

subscriptionRouter.post("/change", requireAuth, asyncHandler(async (req, res) => {
  const { plan } = z.object({ plan: z.enum(["FREE", "BASIC", "PREMIUM", "ULTIMATE"]) }).parse(req.body);
  const subscription = await Subscription.findOne({ user: req.auth!.id });
  if (!subscription) throw new ApiError(404, "Membership not found.", "NOT_FOUND");
  if (plan === "FREE") {
    if (subscription.provider === "STRIPE" && subscription.providerSubscriptionId) {
      await requireStripe().subscriptions.update(subscription.providerSubscriptionId, { cancel_at_period_end: true });
    }
    subscription.cancelAtPeriodEnd = true;
    await subscription.save();
    res.json({ subscription, message: "Your paid membership will end after the current billing period." });
    return;
  }
  if (planRank[plan] <= planRank[subscription.plan]) {
    throw new ApiError(400, "Choose a higher plan to upgrade. Downgrades take effect at renewal.", "INVALID_PLAN_CHANGE");
  }
  res.status(409).json({ error: "Complete the new plan checkout to upgrade.", code: "CHECKOUT_REQUIRED", plan });
}));

export async function stripeWebhookHandler(req: Request, res: Response) {
  const provider = stripe;
  if (!provider || !config.stripeWebhookSecret) {
    res.status(503).json({ error: "Stripe webhooks are not configured.", code: "STRIPE_NOT_CONFIGURED" });
    return;
  }
  let event: Stripe.Event;
  try {
    event = provider.webhooks.constructEvent(req.body, req.headers["stripe-signature"] ?? "", config.stripeWebhookSecret);
  } catch {
    res.status(400).json({ error: "Invalid Stripe signature.", code: "INVALID_SIGNATURE" });
    return;
  }

  try {
    if (event.type === "checkout.session.completed") {
      const session = event.data.object as Stripe.Checkout.Session;
      const userId = session.metadata?.userId;
      const planCode = session.metadata?.planCode;
      if (userId && planCode && session.subscription) {
        const stripeSub = await provider.subscriptions.retrieve(String(session.subscription));
        await activatePlan(userId, planCode, {
          customerId: String(session.customer), subscriptionId: stripeSub.id,
          periodEnd: new Date(stripeSub.current_period_end * 1000),
        });
        await Notification.create({ user: userId, type: "BILLING", title: `${planCode} membership active`, body: "Your membership is ready to watch." });
      }
    }
    if (event.type === "customer.subscription.updated" || event.type === "customer.subscription.deleted") {
      const stripeSub = event.data.object as Stripe.Subscription;
      const local = await Subscription.findOne({ providerSubscriptionId: stripeSub.id });
      if (local) {
        const planCode = stripeSub.metadata?.planCode;
        if (event.type === "customer.subscription.deleted") {
          local.plan = "FREE";
          local.status = "CANCELLED";
          local.providerSubscriptionId = undefined;
          local.cancelAtPeriodEnd = false;
        } else {
          local.status = stripeStatus[stripeSub.status] ?? "INCOMPLETE";
          if (planCode) local.plan = planCode as typeof local.plan;
          local.cancelAtPeriodEnd = stripeSub.cancel_at_period_end;
          local.currentPeriodEnd = new Date(stripeSub.current_period_end * 1000);
        }
        await local.save();
      }
    }
    if (event.type === "invoice.payment_succeeded") {
      const invoice = event.data.object as Stripe.Invoice;
      const subscriptionId = typeof invoice.subscription === "string" ? invoice.subscription : invoice.subscription?.id;
      const local = subscriptionId ? await Subscription.findOne({ providerSubscriptionId: subscriptionId }) : null;
      if (local && typeof invoice.id === "string") {
        await Transaction.findOneAndUpdate(
          { providerInvoiceId: invoice.id },
          {
            user: local.user, subscription: local._id, provider: "STRIPE", providerInvoiceId: invoice.id,
            amount: (invoice.amount_paid ?? 0) / 100, currency: invoice.currency ?? "usd",
            status: "PAID", description: invoice.description ?? "Playbeat membership", invoiceUrl: invoice.hosted_invoice_url ?? undefined,
          },
          { upsert: true, new: true },
        );
      }
    }
    res.json({ received: true });
  } catch (error) {
    console.error("Stripe webhook failed", error);
    res.status(500).json({ error: "Webhook processing failed.", code: "WEBHOOK_ERROR" });
  }
}
