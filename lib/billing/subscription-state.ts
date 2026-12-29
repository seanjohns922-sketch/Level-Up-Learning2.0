// Provider-neutral subscription state: what the family record needs to know,
// whichever store sold the plan. Stripe maps into it here; Apple App Store Server
// Notifications and Google Play RTDN would map into the same shape.
import { identifyPrice } from "@/lib/billing/stripe-prices";
import type Stripe from "stripe";
import { isHomePlan, validQuantity, type BillingInterval, type HomePlan } from "@/lib/billing/plans";

export type BillingProvider = "stripe" | "apple" | "google";

/** trialing / active / past_due grant access; ended does not. */
export type HomeAccessStatus = "trialing" | "active" | "past_due" | "ended";

export type ProviderSubscriptionState = {
  readonly provider: BillingProvider;
  readonly parentUserId: string | null;
  readonly customerId: string | null;
  readonly subscriptionId: string;
  readonly quantity: number;
  readonly scheduledQuantity: number | null;
  readonly plan: HomePlan;
  readonly interval: BillingInterval;
  readonly status: HomeAccessStatus;
  readonly accessUntil: string | null;
  readonly cancelAtPeriodEnd: boolean;
  readonly trialEndsAt: string | null;
  readonly trialStarted: boolean;
  /** A plan change booked for the next renewal, if it differs from the current plan. */
  readonly scheduledPlan: HomePlan | null;
};

export const PARENT_USER_METADATA_KEY = "parent_user_id";
/** Set by our server (secret key only) when a downgrade is booked for renewal. */
export const SCHEDULED_PLAN_METADATA_KEY = "scheduled_plan";

const STRIPE_STATUS: Readonly<Record<Stripe.Subscription.Status, HomeAccessStatus>> = {
  trialing: "trialing",
  active: "active",
  // Stripe is retrying a failed payment: access stays on until it gives up.
  past_due: "past_due",
  unpaid: "ended",
  canceled: "ended",
  incomplete: "ended",
  incomplete_expired: "ended",
  paused: "ended",
};

const isoFromUnix = (seconds: number | null | undefined) =>
  typeof seconds === "number" ? new Date(seconds * 1000).toISOString() : null;

export function stripeCustomerId(customer: string | { id: string } | null | undefined) {
  if (!customer) return null;
  return typeof customer === "string" ? customer : customer.id;
}

/** Our view of a Stripe subscription, or null if it isn't for a RELIQ at Home price. */
export function stateFromStripeSubscription(subscription: Stripe.Subscription): ProviderSubscriptionState | null {
  const items = subscription.items?.data ?? [];
  const match = items.map((item) => identifyPrice(item.price)).find(Boolean);
  if (!match) return null;

  const item = items[0];
  const quantity = item.quantity;
  if (items.length !== 1 || subscription.items.has_more || !validQuantity(match.plan, quantity)) {
    throw new Error("Unexpected RELIQ subscription quantity");
  }
  const status = STRIPE_STATUS[subscription.status] ?? "ended";
  const periodEnds = items.map((item) => item.current_period_end).filter((value) => typeof value === "number");
  const periodEnd = periodEnds.length ? Math.max(...periodEnds) : null;
  // Anchor the retry window to the unpaid renewal, never to webhook delivery time.
  const accessUntil = status === "past_due"
    ? isoFromUnix(item.current_period_start + 7 * 86400)
    : status === "ended"
    ? isoFromUnix(subscription.ended_at ?? subscription.canceled_at) ?? new Date().toISOString()
    : isoFromUnix(periodEnd ?? subscription.trial_end);

  const parentUserId = subscription.metadata?.[PARENT_USER_METADATA_KEY]?.trim() || null;
  const scheduled = subscription.metadata?.[SCHEDULED_PLAN_METADATA_KEY];
  const next = Number(subscription.metadata?.scheduled_quantity ?? (scheduled === "child" ? 1 : 0));
  const scheduledPlan = isHomePlan(scheduled) && validQuantity(scheduled, next) && next < quantity &&
    status !== "ended" && subscription.schedule ? scheduled : null;
  return {
    provider: "stripe",
    parentUserId,
    customerId: stripeCustomerId(subscription.customer),
    subscriptionId: subscription.id,
    plan: match.plan,
    interval: match.interval,
    status,
    accessUntil,
    cancelAtPeriodEnd: Boolean(subscription.cancel_at_period_end || subscription.cancel_at),
    trialEndsAt: isoFromUnix(subscription.trial_end),
    trialStarted: subscription.trial_start != null,
    quantity,
    scheduledQuantity: scheduledPlan ? next : null,
    scheduledPlan,
  };
}
