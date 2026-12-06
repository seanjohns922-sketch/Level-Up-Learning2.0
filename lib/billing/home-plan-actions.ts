// Server only: the parent's billing actions. Every limit is re-checked here from the
// database and Stripe; nothing the browser sends is trusted beyond the plan choice.
import type Stripe from "stripe";
import { BillingError } from "@/lib/billing/billing-error";
import {
  HOME_PLAN_PRICES,
  HOME_TRIAL_DAYS,
  lookupKeyFor,
  type BillingInterval,
  type HomePlan,
} from "@/lib/billing/plans";
import type { BillingStore } from "@/lib/billing/store";
import { stripeGateway } from "@/lib/billing/stripe-gateway";
import { applyStripeSubscription } from "@/lib/billing/stripe-webhook";
import { PARENT_USER_METADATA_KEY, SCHEDULED_PLAN_METADATA_KEY, stripeCustomerId } from "@/lib/billing/subscription-state";
import { parentRpc, type ParentSession } from "@/lib/billing/parent-session";

export type PlanActionContext = {
  readonly stripe: Stripe;
  readonly store: BillingStore;
  readonly parent: ParentSession;
  readonly origin: string;
};

const priceCache = new Map<string, Stripe.Price>();

/** The live Stripe price for a plan, checked against the agreed amount. */
async function priceFor(stripe: Stripe, plan: HomePlan, interval: BillingInterval) {
  const lookupKey = lookupKeyFor(plan, interval);
  const cached = priceCache.get(lookupKey);
  if (cached) return cached;
  const { data } = await stripe.prices.list({ lookup_keys: [lookupKey], active: true, limit: 1 });
  const price = data[0];
  const expected = HOME_PLAN_PRICES[plan][interval];
  if (!price || price.unit_amount !== expected.cents || price.currency !== "aud" || price.recurring?.interval !== interval) {
    throw new Error(`Stripe price ${lookupKey} is missing or does not match the agreed amount`);
  }
  priceCache.set(lookupKey, price);
  return price;
}

async function ensureCustomer({ stripe, store, parent }: PlanActionContext) {
  const account = await store.getAccount(parent.user.id);
  if (account.customerId) return { account, customerId: account.customerId };
  const customer = await stripe.customers.create(
    { email: parent.user.email, metadata: { [PARENT_USER_METADATA_KEY]: parent.user.id } },
    { idempotencyKey: `reliq-home-customer-${parent.user.id}` },
  );
  await store.setCustomer(parent.user.id, "stripe", customer.id);
  return { account, customerId: customer.id };
}

export async function createHomeCheckout(context: PlanActionContext, plan: HomePlan, interval: BillingInterval) {
  const { stripe, parent, origin } = context;
  if (parent.billing.hasAccess) {
    throw new BillingError(409, "You already have a plan. Use Manage billing to change it.");
  }
  if (plan === "child" && parent.billing.linkedChildren > 1) {
    throw new BillingError(400, "You have more than one child. Choose the Family plan.");
  }
  const { account, customerId } = await ensureCustomer(context);
  const price = await priceFor(stripe, plan, interval);
  // One free trial per family: our record, and Stripe's own history for the customer.
  const earlier = await stripe.subscriptions.list({ customer: customerId, status: "all", limit: 1 });
  const offerTrial = !account.trialUsed && earlier.data.length === 0;
  const metadata = { [PARENT_USER_METADATA_KEY]: parent.user.id };

  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    customer: customerId,
    client_reference_id: parent.user.id,
    line_items: [{ price: price.id, quantity: 1 }],
    // Card up front, even for the free trial.
    payment_method_collection: "always",
    subscription_data: {
      metadata,
      ...(offerTrial
        ? { trial_period_days: HOME_TRIAL_DAYS, trial_settings: { end_behavior: { missing_payment_method: "cancel" } } }
        : {}),
    },
    metadata,
    success_url: `${origin}/parent?billing=started`,
    cancel_url: `${origin}/parent?billing=cancelled`,
  });
  if (!session.url) throw new Error("Stripe Checkout did not return a URL");
  return { url: session.url, trial: offerTrial };
}

export async function createBillingPortal({ stripe, store, parent, origin }: PlanActionContext) {
  const account = await store.getAccount(parent.user.id);
  if (!account.customerId) throw new BillingError(400, "There's no billing to manage yet.");
  const session = await stripe.billingPortal.sessions.create({ customer: account.customerId, return_url: `${origin}/parent` });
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
  const interval = item.price.recurring?.interval;
  if (interval !== "month" && interval !== "year") throw new Error("Unexpected billing interval");
  return { subscription, item, interval: interval as BillingInterval };
}

function familyPlanCheck(parent: ParentSession) {
  if (parent.billing.plan === "family") throw new BillingError(400, "You're already on the Family plan.");
}

/** What upgrading to Family would charge today. Shown before the parent confirms. */
export async function previewFamilyUpgrade(context: PlanActionContext) {
  familyPlanCheck(context.parent);
  const { subscription, item, interval } = await currentSubscription(context);
  const price = await priceFor(context.stripe, "family", interval);
  const prorationDate = Math.floor(Date.now() / 1000);
  const preview = await context.stripe.invoices.createPreview({
    customer: stripeCustomerId(subscription.customer) ?? undefined,
    subscription: subscription.id,
    subscription_details: {
      items: [{ id: item.id, price: price.id, quantity: 1 }],
      proration_behavior: "always_invoice",
      proration_date: prorationDate,
    },
  });
  return {
    chargeTodayCents: Math.max(0, preview.amount_due),
    currency: preview.currency,
    trialing: subscription.status === "trialing",
    renewalCents: HOME_PLAN_PRICES.family[interval].cents,
    interval,
    prorationDate,
  };
}

/** Upgrades now. During the free trial nothing is charged and the trial keeps its end date. */
export async function upgradeToFamily(context: PlanActionContext, prorationDate: number | null) {
  familyPlanCheck(context.parent);
  const { subscription, item, interval } = await currentSubscription(context);
  const price = await priceFor(context.stripe, "family", interval);
  const now = Math.floor(Date.now() / 1000);
  const usablePreview = prorationDate && prorationDate <= now && now - prorationDate < 60 * 60 ? prorationDate : undefined;
  const scheduleId = typeof subscription.schedule === "string" ? subscription.schedule : subscription.schedule?.id;
  if (scheduleId) await context.stripe.subscriptionSchedules.release(scheduleId);

  const updated = await context.stripe.subscriptions.update(subscription.id, {
    items: [{ id: item.id, price: price.id, quantity: 1 }],
    proration_behavior: "always_invoice",
    proration_date: usablePreview,
    payment_behavior: "error_if_incomplete",
    metadata: { [SCHEDULED_PLAN_METADATA_KEY]: "" },
  });
  await applyStripeSubscription(updated, { store: context.store, stripe: stripeGateway(context.stripe) });
}

/** Books the change to 1 Child for the next renewal. The family keeps everything until then. */
export async function scheduleChildDowngrade(context: PlanActionContext, keepStudentId: string | null) {
  const { stripe, parent } = context;
  if (parent.billing.plan !== "family") throw new BillingError(400, "Only the Family plan can move to 1 Child.");
  if (parent.billing.linkedChildren > 1) {
    if (!keepStudentId) throw new BillingError(400, "Choose which child keeps access.");
    await parentRpc(parent.accessToken, "parent_choose_home_access_child", { p_student_id: keepStudentId });
  }
  const { subscription, item, interval } = await currentSubscription(context);
  const childPrice = await priceFor(stripe, "child", interval);

  const existing = typeof subscription.schedule === "string" ? subscription.schedule : subscription.schedule?.id;
  const schedule = existing
    ? await stripe.subscriptionSchedules.retrieve(existing)
    : await stripe.subscriptionSchedules.create({ from_subscription: subscription.id });
  const phase = schedule.current_phase;
  if (!phase) throw new Error("The subscription has no current billing period");
  const currentTrialEnd = subscription.trial_end && subscription.trial_end > phase.start_date ? subscription.trial_end : undefined;

  await stripe.subscriptionSchedules.update(schedule.id, {
    end_behavior: "release",
    proration_behavior: "none",
    phases: [
      {
        items: [{ price: item.price.id, quantity: 1 }],
        start_date: phase.start_date,
        end_date: phase.end_date,
        trial_end: currentTrialEnd,
      },
      {
        items: [{ price: childPrice.id, quantity: 1 }],
        duration: { interval, interval_count: 1 },
        metadata: { [SCHEDULED_PLAN_METADATA_KEY]: "" },
      },
    ],
  });
  const updated = await stripe.subscriptions.update(subscription.id, {
    metadata: { [SCHEDULED_PLAN_METADATA_KEY]: "child" },
  });
  await applyStripeSubscription(updated, { store: context.store, stripe: stripeGateway(stripe) });
}

export async function cancelScheduledDowngrade(context: PlanActionContext) {
  const { subscription } = await currentSubscription(context);
  const scheduleId = typeof subscription.schedule === "string" ? subscription.schedule : subscription.schedule?.id;
  if (scheduleId) await context.stripe.subscriptionSchedules.release(scheduleId);
  const updated = await context.stripe.subscriptions.update(subscription.id, {
    metadata: { [SCHEDULED_PLAN_METADATA_KEY]: "" },
  });
  await applyStripeSubscription(updated, { store: context.store, stripe: stripeGateway(context.stripe) });
}
