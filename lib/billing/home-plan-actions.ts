// Server only: the parent's billing actions. Every limit is re-checked here from the
// database and Stripe; nothing the browser sends is trusted beyond the plan choice.
import Stripe from "stripe";
import { BillingError } from "@/lib/billing/billing-error";
import {
  validQuantity,
  HOME_TRIAL_DAYS,
  totalCents,
  type BillingInterval,
  type HomePlan,
} from "@/lib/billing/plans";
import type { BillingStore } from "@/lib/billing/store";
import { stripeGateway } from "@/lib/billing/stripe-gateway";
import { applyStripeSubscription } from "@/lib/billing/stripe-webhook";
import { PARENT_USER_METADATA_KEY, SCHEDULED_PLAN_METADATA_KEY, stripeCustomerId } from "@/lib/billing/subscription-state";
import { parentRpc, type ParentSession } from "@/lib/billing/parent-session";
import { identifyPrice, priceFor } from "@/lib/billing/stripe-prices";

export type PlanActionContext = {
  readonly stripe: Stripe;
  readonly store: BillingStore;
  readonly parent: ParentSession;
  readonly origin: string;
};


export async function ensureCustomer({ stripe, store, parent }: PlanActionContext) {
  const account = await store.getAccount(parent.user.id);
  if (account.customerId) return { account, customerId: account.customerId };
  const customer = await stripe.customers.create(
    { email: parent.user.email, metadata: { [PARENT_USER_METADATA_KEY]: parent.user.id } },
    { idempotencyKey: `reliq-home-customer-${parent.user.id}` },
  );
  await store.setCustomer(parent.user.id, "stripe", customer.id);
  return { account, customerId: customer.id };
}

export async function createHomeCheckout(context: PlanActionContext, plan: HomePlan, interval: BillingInterval, quantity: unknown) {
  return withPlanChange(context, () => checkoutLocked(context, plan, interval, quantity));
}

async function checkoutLocked(context: PlanActionContext, plan: HomePlan, interval: BillingInterval, quantity: unknown) {
  if (!validQuantity(plan, quantity)) throw new BillingError(400, "Choose a valid number of licences.");
  const { stripe, parent, origin } = context;
  if (parent.billing.hasAccess) {
    throw new BillingError(409, "You already have a plan. Use Manage billing to change it.");
  }
  if (parent.billing.linkedChildren > quantity) {
    throw new BillingError(400, "Select a licence for each linked child.");
  }
  const { account, customerId } = await ensureCustomer(context);
  const price = await priceFor(stripe, plan, interval);
  // Check open sessions first. If one completes during the lookup, either
  // subscription history catches it or Stripe refuses to expire it.
  const open = await stripe.checkout.sessions.list({ customer: customerId, status: "open", limit: 100 });
  const earlier = await stripe.subscriptions.list({ customer: customerId, status: "all", limit: 100 });
  if (account.hasAccess || account.status === "past_due" ||
      earlier.data.some(sub => !["canceled", "incomplete_expired"].includes(sub.status))) {
    throw new BillingError(409, "You already have a subscription. Open Manage billing.");
  }
  if (open.has_more || earlier.has_more) {
    throw new BillingError(409, "We couldn't confirm your subscription history. Please contact support.");
  }
  const offerTrial = !account.trialUsed && earlier.data.length === 0;
  let reusable: string | null = null;
  for (const session of open.data) {
    if (session.mode !== "subscription" || session.client_reference_id !== parent.user.id) continue;
    if (!reusable && session.url && session.metadata?.selection === price.id + ":" + quantity &&
        session.metadata.trial === (offerTrial ? "yes" : "no")) {
      reusable = session.url;
    } else {
      await stripe.checkout.sessions.expire(session.id);
    }
  }
  if (reusable) return { url: reusable, trial: offerTrial };
  const metadata = { [PARENT_USER_METADATA_KEY]: parent.user.id };

  // Use a fresh key per locked request so switching back cannot replay an expired session.
  const session = await stripe.checkout.sessions.create({
    branding_settings: { display_name: "RELIQ" },
    mode: "subscription",
    customer: customerId,
    client_reference_id: parent.user.id,
    line_items: [{ price: price.id, quantity }],
    // Card up front, even for the free trial.
    payment_method_collection: "always",
    subscription_data: {
      metadata,
      ...(offerTrial
        ? { trial_period_days: HOME_TRIAL_DAYS, trial_settings: { end_behavior: { missing_payment_method: "cancel" } } }
        : {}),
    },
    metadata: { ...metadata, selection: price.id + ":" + quantity, trial: offerTrial ? "yes" : "no" },
    success_url: `${origin}/parent?billing=started`,
    cancel_url: `${origin}/parent?billing=cancelled`,
  }, { idempotencyKey: `home-${customerId}-${crypto.randomUUID()}` });
  if (!session.url) throw new Error("Stripe Checkout did not return a URL");
  return { url: session.url, trial: offerTrial };
}

export async function createBillingPortal({ stripe, store, parent, origin }: PlanActionContext) {
  const account = await store.getAccount(parent.user.id);
  if (!account.customerId) throw new BillingError(400, "There's no billing to manage yet.");
  const session = await stripe.billingPortal.sessions.create({ customer: account.customerId, return_url: `${origin}/parent#billing` });
  return { url: session.url };
}

async function currentSubscription({ stripe, store, parent }: PlanActionContext) {
  const account = await store.getAccount(parent.user.id);
  if (account.provider !== "stripe" || !account.subscriptionId || !account.hasAccess) {
    throw new BillingError(400, "There's no active plan to change.");
  }
  const subscription = await stripe.subscriptions.retrieve(account.subscriptionId);
  const item = subscription.items.data[0];
  if (!item || subscription.items.data.length !== 1) throw new Error("Unexpected subscription items");
  const match = identifyPrice(item.price);
  if (!match || !validQuantity(match.plan, item.quantity) || stripeCustomerId(subscription.customer) !== account.customerId ||
      subscription.cancel_at_period_end || subscription.cancel_at || !["active", "trialing"].includes(subscription.status)) {
    throw new BillingError(409, "Check your current subscription in Manage billing before changing licences.");
  }
  const interval = item.price.recurring?.interval;
  if (interval !== "month" && interval !== "year") throw new Error("Unexpected billing interval");
  return { subscription, item, current: item.quantity, interval: interval as BillingInterval };
}

// Stripe keeps the final phase attached for another billing cycle. Once the
// reduction has taken effect, only release a schedule marked by our own phase.
function appliedSchedule(subscription: Stripe.Subscription) {
  const id = typeof subscription.schedule === "string" ? subscription.schedule : subscription.schedule?.id;
  return id && subscription.metadata.reliq_applied_schedule === id &&
    !subscription.metadata[SCHEDULED_PLAN_METADATA_KEY] ? id : null;
}

async function upgradeQuote(context: PlanActionContext, requested: unknown, prorationDate: number) {
  const { subscription, item, current, interval } = await currentSubscription(context);
  const quantity = requested === undefined ? current + 1 : requested;
  if (!validQuantity("family", quantity) || quantity <= current || (subscription.schedule && !appliedSchedule(subscription))) {
    throw new BillingError(400, "Choose more licences (up to five) and cancel any pending change first.");
  }
  const price = await priceFor(context.stripe, "family", interval);
  const items = [{ id: item.id, price: price.id, quantity }];
  const trialing = subscription.status === "trialing";
  const preview = trialing ? null : await context.stripe.invoices.createPreview({
    customer: stripeCustomerId(subscription.customer) ?? undefined,
    subscription: subscription.id,
    subscription_details: { items, proration_behavior: "always_invoice", proration_date: prorationDate },
  });
  const quote = {
    quantity, trialing, interval, prorationDate, renewalCents: totalCents(interval, quantity),
    chargeTodayCents: Math.max(0, preview?.amount_due ?? 0),
  };
  return { quote, subscription, items };
}

export async function previewFamilyUpgrade(context: PlanActionContext, quantity: unknown) {
  return (await upgradeQuote(context, quantity, Math.floor(Date.now() / 1000))).quote;
}

// Acquire before reading Stripe and hold through the local entitlement update.
export async function withPlanChange<T>({ store, parent }: PlanActionContext, change: () => Promise<T>) {
  const userId = parent.user.id;
  const token = crypto.randomUUID();
  if (!await store.tryPlanChange(userId, token)) {
    throw new BillingError(409, "A billing change is already in progress. Please wait a moment and try again.");
  }
  try {
    return await change();
  } finally {
    // A failed unlock must not turn a completed charge into an apparent failure.
    try {
      await store.releasePlanChange(userId, token);
    } catch {
      console.error("Billing plan lock release failed. The lease will expire automatically.");
    }
  }
}

export async function upgradeToFamily(context: PlanActionContext, date: number | null, quantity: unknown, amount: unknown) {
  return withPlanChange(context, () => upgradeToFamilyLocked(context, date, quantity, amount));
}

async function upgradeToFamilyLocked(context: PlanActionContext, date: number | null, quantity: unknown, amount: unknown) {
  const now = Math.floor(Date.now() / 1000);
  if (!date || !Number.isInteger(date) || date > now || now - date > 900 || !validQuantity("family", quantity)) {
    throw new BillingError(400, "Please refresh the price before confirming.");
  }
  const { quote, subscription, items } = await upgradeQuote(context, quantity, date);
  if (quote.chargeTodayCents !== amount) throw new BillingError(409, "Price changed. Review the new quote.");
  const finished = appliedSchedule(subscription);
  if (finished) await context.stripe.subscriptionSchedules.release(finished);
  let updated: Stripe.Subscription;
  try {
    updated = await context.stripe.subscriptions.update(subscription.id, {
      items,
      ...(quote.trialing ? { proration_behavior: "none" as const } :
        { proration_behavior: "always_invoice" as const, proration_date: date }),
      payment_behavior: "error_if_incomplete",
    }, { idempotencyKey: `licences-${subscription.id}-${date}-${quantity}` });
  } catch (error) {
    if (error instanceof Stripe.errors.StripeCardError && error.code === "card_declined") {
      throw new BillingError(402, "Your card was declined. Your current subscription hasn't changed. Please update your payment method and try again.");
    }
    throw error;
  }
  await applyStripeSubscription(updated, { store: context.store, stripe: stripeGateway(context.stripe) });
}

export async function scheduleChildDowngrade(context: PlanActionContext, quantity: unknown, keep: unknown) {
  return withPlanChange(context, () => scheduleChildDowngradeLocked(context, quantity, keep));
}

async function scheduleChildDowngradeLocked(context: PlanActionContext, quantity: unknown, keep: unknown) {
  const { stripe, parent } = context;
  const { subscription, item, current, interval } = await currentSubscription(context);
  const plan = quantity === 1 ? "child" : "family";
  if (!validQuantity(plan, quantity) || quantity >= current || (subscription.schedule && !appliedSchedule(subscription))) {
    throw new BillingError(400, "Choose fewer licences or cancel the pending change first.");
  }
  if (!Array.isArray(keep) || new Set(keep).size !== keep.length ||
      keep.length !== Math.min(quantity, parent.billing.coveredStudentIds.length) ||
      keep.some(id => typeof id !== "string" || !parent.billing.coveredStudentIds.includes(id))) {
    throw new BillingError(400, "Choose the children keeping access.");
  }
  const childPrice = await priceFor(stripe, plan, interval);
  await parentRpc(parent.accessToken, "parent_prioritise_home_children", { p_ids: keep });
  const finished = appliedSchedule(subscription);
  if (finished) await stripe.subscriptionSchedules.release(finished);
  const schedule = await stripe.subscriptionSchedules.create({ from_subscription: subscription.id });
  try {
    const phase = schedule.current_phase;
    if (!phase) throw new Error("The subscription has no current billing period");
    const currentTrialEnd = subscription.status === "trialing" && subscription.trial_end && subscription.trial_end > phase.start_date ? subscription.trial_end : undefined;

    await stripe.subscriptionSchedules.update(schedule.id, {
      end_behavior: "release",
      proration_behavior: "none",
      phases: [
        {
          items: [{ price: item.price.id, quantity: current }],
          start_date: phase.start_date,
          end_date: currentTrialEnd ?? item.current_period_end,
          trial_end: currentTrialEnd,
        },
        {
          items: [{ price: childPrice.id, quantity }],
          duration: { interval, interval_count: 1 },
          metadata: { [SCHEDULED_PLAN_METADATA_KEY]: "", scheduled_quantity: "", reliq_applied_schedule: schedule.id },
        },
      ],
    });
    await stripe.subscriptions.update(subscription.id, {
      metadata: { [SCHEDULED_PLAN_METADATA_KEY]: plan, scheduled_quantity: String(quantity) },
    });
  } catch (error) {
    await stripe.subscriptionSchedules.release(schedule.id);
    throw error;
  }
  await applyStripeSubscription(await stripe.subscriptions.retrieve(subscription.id), { store: context.store, stripe: stripeGateway(stripe) });
}

export async function cancelScheduledDowngrade(context: PlanActionContext) {
  return withPlanChange(context, () => cancelScheduledDowngradeLocked(context));
}

async function cancelScheduledDowngradeLocked(context: PlanActionContext) {
  const { subscription } = await currentSubscription(context);
  const scheduleId = typeof subscription.schedule === "string" ? subscription.schedule : subscription.schedule?.id;
  if (!scheduleId || !subscription.metadata[SCHEDULED_PLAN_METADATA_KEY]) {
    throw new BillingError(409, "There is no pending licence reduction.");
  }
  await context.stripe.subscriptionSchedules.release(scheduleId);
  const updated = await context.stripe.subscriptions.update(subscription.id, {
    metadata: { [SCHEDULED_PLAN_METADATA_KEY]: "", scheduled_quantity: "" },
  });
  await applyStripeSubscription(updated, { store: context.store, stripe: stripeGateway(context.stripe) });
}
