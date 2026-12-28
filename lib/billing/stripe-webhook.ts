import { liveBilling } from "@/lib/billing/stripe-client";
// Stripe webhook handling. Every event is signature-checked, recorded once by id,
// and acted on by re-reading the subscription from Stripe, so nothing in the event
// body or the browser is trusted and the order events arrive in doesn't matter.
import Stripe from "stripe";
import type { BillingStore } from "@/lib/billing/store";
import type { StripeGateway } from "@/lib/billing/stripe-gateway";
import { stateFromStripeSubscription, stripeCustomerId } from "@/lib/billing/subscription-state";

/** Subscribe the Stripe webhook endpoint to exactly these. */
export const HANDLED_STRIPE_EVENTS = [
  "checkout.session.completed",
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "customer.subscription.paused",
  "customer.subscription.resumed",
  "invoice.paid",
  "invoice.payment_failed",
  "charge.refunded",
  "charge.dispute.created",
] as const;

type HandledType = (typeof HANDLED_STRIPE_EVENTS)[number];

export type WebhookDeps = {
  readonly sendSetupLink?: (id: string) => Promise<void>;
  readonly store: BillingStore;
  readonly stripe: StripeGateway;
};

export type WebhookResult = {
  readonly status: number;
  readonly body: { readonly received: boolean; readonly outcome?: string; readonly error?: string };
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isHandled(type: string): type is HandledType {
  return (HANDLED_STRIPE_EVENTS as readonly string[]).includes(type);
}

function idOf(value: string | { id: string } | null | undefined) {
  if (!value) return null;
  return typeof value === "string" ? value : value.id;
}

/** Re-reads one subscription from Stripe and applies it to the family record. */
export async function syncStripeSubscription(subscriptionId: string, deps: WebhookDeps, fallbackParentUserId?: string | null) {
  return applyStripeSubscription(await deps.stripe.retrieveSubscription(subscriptionId), deps, fallbackParentUserId);
}

/** Applies a subscription object that came straight from the Stripe API (never from an event body). */
export async function applyStripeSubscription(
  subscription: Stripe.Subscription,
  deps: WebhookDeps,
  fallbackParentUserId?: string | null,
) {
  const state = stateFromStripeSubscription(subscription);
  if (!state) return "ignored_not_home_plan";

  const knownParent = await deps.store.findParent("stripe", state.customerId, state.subscriptionId);
  const claimedParent = state.parentUserId ?? fallbackParentUserId ?? null;
  if (knownParent && claimedParent && knownParent !== claimedParent) {
    throw new Error("Subscription parent does not match the billing customer");
  }
  const parentUserId = knownParent ?? claimedParent;
  if (!parentUserId || !UUID.test(parentUserId)) return "ignored_unknown_parent";

  await deps.store.applySubscription({ ...state, parentUserId });
  return `applied_${state.status}`;
}

async function revoke(charge: Stripe.Charge, reason: string, deps: WebhookDeps) {
  const customerId = stripeCustomerId(charge.customer);
  if (!customerId) return "ignored_no_customer";
  const subscriptionId = await deps.stripe.subscriptionForCharge(charge);
  if (!subscriptionId) return "ignored_unlinked_charge";
  const revoked = await deps.store.revokeSubscription("stripe", customerId, subscriptionId, reason);
  if (!revoked) return "ignored_unmatched_subscription";
  if (revoked !== subscriptionId) throw new Error("Revocation target mismatch");
  // Access is off; stop future charges too.
  await deps.stripe.cancelSubscriptionNow(subscriptionId);
  return `revoked_${reason}`;
}

export async function handleStripeEvent(event: Stripe.Event, deps: WebhookDeps): Promise<string> {
  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object;
      if (session.mode === "setup" && session.metadata?.flow === "home_setup_v1" && deps.sendSetupLink) {
        await deps.sendSetupLink(session.id);
        return "trial_link_sent";
      }
      const subscriptionId = idOf(session.subscription);
      if (session.mode !== "subscription" || !subscriptionId) return "ignored_not_subscription";
      const sub = await deps.stripe.retrieveSubscription(subscriptionId);
      const outcome = await applyStripeSubscription(sub, deps, session.client_reference_id);
      // Checkout-created subscriptions need the same recovery behaviour as direct trials.
      if (session.metadata?.selection && (outcome === "applied_active" || outcome === "applied_trialing") &&
          sub.payment_settings?.save_default_payment_method !== "on_subscription") {
        await deps.stripe.savePaidCard?.(subscriptionId);
      }
      return outcome;
    }
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
    case "customer.subscription.paused":
    case "customer.subscription.resumed":
      return syncStripeSubscription(event.data.object.id, deps);
    case "invoice.paid":
    case "invoice.payment_failed": {
      const subscriptionId = idOf(event.data.object.parent?.subscription_details?.subscription);
      return subscriptionId ? syncStripeSubscription(subscriptionId, deps) : "ignored_not_subscription";
    }
    case "charge.refunded": {
      const charge = event.data.object;
      // Only a full refund ends access; a partial goodwill refund doesn't.
      if (!charge.refunded) return "ignored_partial_refund";
      return revoke(charge, "refund", deps);
    }
    case "charge.dispute.created": {
      const chargeId = idOf(event.data.object.charge);
      if (!chargeId) return "ignored_no_charge";
      const charge = await deps.stripe.retrieveCharge(chargeId);
      return revoke(charge, "dispute", deps);
    }
    default:
      return "ignored_event_type";
  }
}

export async function processStripeWebhook(
  input: { readonly rawBody: string; readonly signature: string | null; readonly secret: string },
  deps: WebhookDeps,
): Promise<WebhookResult> {
  if (!input.signature) return { status: 400, body: { received: false, error: "Missing signature" } };

  let event: Stripe.Event;
  try {
    event = Stripe.webhooks.constructEvent(input.rawBody, input.signature, input.secret);
  } catch {
    return { status: 400, body: { received: false, error: "Invalid signature" } };
  }

  if (event.livemode !== liveBilling()) return { status: 400, body: { received: false, error: "Wrong Stripe mode" } };
  if (!isHandled(event.type)) return { status: 200, body: { received: true, outcome: "ignored_event_type" } };

  let claim;
  try {
    claim = await deps.store.claimEvent("stripe", event.id, event.type);
  } catch {
    // Keep the request retryable without leaking database errors or webhook data.
    return { status: 500, body: { received: false, error: "Event could not be recorded" } };
  }
  if (claim === "duplicate") return { status: 200, body: { received: true, outcome: "duplicate" } };

  try {
    const outcome = await handleStripeEvent(event, deps);
    await deps.store.finishEvent("stripe", event.id, null);
    return { status: 200, body: { received: true, outcome } };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    await deps.store.finishEvent("stripe", event.id, message);
    // A 5xx makes Stripe retry later; the event stays unprocessed until then.
    return { status: 500, body: { received: false, error: "Event could not be processed" } };
  }
}

/** Nightly: every Stripe subscription for a RELIQ at Home price, re-applied. Also
 *  reports any customer paying for more than one live plan, for a person to sort out. */
export async function reconcileStripeSubscriptions(deps: WebhookDeps) {
  const totals = { checked: 0, applied: 0, ignored: 0, failed: 0 };
  const liveByCustomer = new Map<string, Set<string>>();
  for await (const subscription of deps.stripe.listSubscriptions()) {
    totals.checked += 1;
    try {
      const state = stateFromStripeSubscription(subscription);
      if (state && state.status !== "ended" && state.customerId) {
        const ids = liveByCustomer.get(state.customerId) ?? new Set<string>();
        ids.add(subscription.id);
        liveByCustomer.set(state.customerId, ids);
      }
      const outcome = await applyStripeSubscription(subscription, deps);
      if (outcome.startsWith("applied_")) totals.applied += 1;
      else totals.ignored += 1;
    } catch {
      totals.failed += 1;
    }
  }
  const duplicateCustomers = [...liveByCustomer].filter(([, ids]) => ids.size > 1).map(([customerId]) => customerId);
  return { ...totals, duplicateCustomers };
}
