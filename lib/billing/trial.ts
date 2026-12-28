import { liveBilling } from "@/lib/billing/stripe-client";
import type Stripe from "stripe";
import { BillingError } from "@/lib/billing/billing-error";
import { HOME_TRIAL_DAYS, isBillingInterval, isHomePlan, planPriceLabel, validQuantity } from "@/lib/billing/plans";
import { priceFor } from "@/lib/billing/stripe-prices";
import { ensureCustomer, withPlanChange, type PlanActionContext } from "@/lib/billing/home-plan-actions";
import { PARENT_USER_METADATA_KEY } from "@/lib/billing/subscription-state";
import { applyStripeSubscription } from "@/lib/billing/stripe-webhook";
import { stripeGateway } from "@/lib/billing/stripe-gateway";

export const TRIAL_FLOW = "home_setup_v1";

function selection(plan: unknown, interval: unknown, quantity: unknown) {
  if (!isHomePlan(plan) || !isBillingInterval(interval) || !validQuantity(plan, quantity)) {
    throw new BillingError(400, "Choose a plan and number of children.");
  }
  const label = `${quantity} child${quantity === 1 ? "" : "ren"} · A${planPriceLabel(plan, interval, quantity)}`;
  return { plan, interval, quantity, label };
}

// Setup mode cannot charge an abandoned checkout. Only an authenticated claim
// can start the subscription, giving the family seven full days from activation.
export async function beginTrial(stripe: Stripe, origin: string, body: Record<string, unknown>) {
  const { plan, interval, quantity, label } = selection(body.plan, body.interval, body.quantity);
  const price = await priceFor(stripe, plan, interval);
  const session = await stripe.checkout.sessions.create({
    branding_settings: { display_name: "RELIQ" },
    mode: "setup", currency: "aud", allowed_payment_method_types: ["card"],
    metadata: { flow: TRIAL_FLOW, plan, interval, quantity: String(quantity), price: price.id },
    custom_text: { submit: { message: `RELIQ Home · ${label}. A$0 today. Save your card for automatic renewals after your ${HOME_TRIAL_DAYS}-day free trial. Finish your RELIQ account to start. Cancel before the trial ends to avoid charges.` } },
    success_url: origin + "/trial?session_id={CHECKOUT_SESSION_ID}",
    cancel_url: origin + "/trial",
  });
  if (!session.url) throw new Error("Missing Checkout URL");
  return { url: session.url };
}

export async function readSetup(stripe: Stripe, id: unknown) {
  const invalid = new BillingError(400, "This setup is incomplete or expired. Please start again.");
  if (typeof id !== "string" || !id.startsWith(liveBilling() ? "cs_live_" : "cs_test_") || !/^cs_(test|live)_[A-Za-z0-9_]{10,180}$/.test(id)) throw invalid;
  const session = await stripe.checkout.sessions.retrieve(id, { expand: ["setup_intent"] });
  const intent = session.setup_intent;
  const meta = session.metadata;
  const email = session.customer_details?.email?.trim().toLowerCase();
  if (session.livemode !== liveBilling() || session.mode !== "setup" || session.status !== "complete" ||
      meta?.flow !== TRIAL_FLOW || !email || !intent || typeof intent === "string" ||
      intent.status !== "succeeded" || typeof intent.payment_method !== "string" ||
      Date.now() >= (session.created + 86400) * 1000) throw invalid;
  return { ...selection(meta.plan, meta.interval, Number(meta.quantity)), email, id,
    method: intent.payment_method, priceId: meta.price };
}

export async function activateTrial(context: PlanActionContext, setup: Awaited<ReturnType<typeof readSetup>>) {
  return withPlanChange(context, () => activateTrialLocked(context, setup));
}

async function activateTrialLocked(context: PlanActionContext, setup: Awaited<ReturnType<typeof readSetup>>) {
  const { stripe, parent, store } = context;
  const { user, billing } = parent;
  if (!user.email_confirmed_at || user.email?.trim().toLowerCase() !== setup.email) {
    throw new BillingError(403, "Open the verification link sent to the Stripe email address.");
  }
  const blocked = new BillingError(409, "A subscription or previous trial already exists. Open your parent dashboard to manage your plan.");
  if (billing.hasAccess || billing.trialUsed) throw blocked;
  if (billing.linkedChildren > setup.quantity) throw new BillingError(409, "Choose enough licences for your children.");
  const price = await priceFor(stripe, setup.plan, setup.interval);
  if (price.id !== setup.priceId) throw new BillingError(409, "Plan changed. Please start again.");
  const { customerId, account } = await ensureCustomer(context);
  if (account.hasAccess || account.trialUsed || account.subscriptionId || account.status === "past_due") throw blocked;
  const open = await stripe.checkout.sessions.list({ customer: customerId, status: "open", limit: 100 });
  const history = await stripe.subscriptions.list({ customer: customerId, status: "all", limit: 1 });
  if (history.data.length) throw blocked;
  if (open.has_more || open.data.some(item => item.mode === "subscription")) {
    throw new BillingError(409, "Finish or close the other checkout in your dashboard first.");
  }
  await stripe.paymentMethods.attach(setup.method, { customer: customerId }, { idempotencyKey: "setup-" + setup.id });
  const subscription = await stripe.subscriptions.create({
    customer: customerId, default_payment_method: setup.method,
    payment_settings: { save_default_payment_method: "on_subscription" },
    items: [{ price: price.id, quantity: setup.quantity }],
    trial_period_days: HOME_TRIAL_DAYS,
    trial_settings: { end_behavior: { missing_payment_method: "cancel" } },
    metadata: { [PARENT_USER_METADATA_KEY]: user.id },
  }, { idempotencyKey: "home-first-trial-" + user.id });
  const outcome = await applyStripeSubscription(subscription, { store, stripe: stripeGateway(stripe) });
  if (outcome !== "applied_trialing") throw new Error("Trial activation pending");
  return { ok: true };
}
