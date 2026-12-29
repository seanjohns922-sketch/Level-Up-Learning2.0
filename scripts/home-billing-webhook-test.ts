import { monitorRecovery } from "@/lib/billing/recovery-monitor";
import { billingErrorResponseBody } from "@/lib/billing/billing-error";
import { verificationEmail } from "@/lib/billing/trial-template";
import { beginTrial, readSetup, activateTrial, TRIAL_FLOW } from "@/lib/billing/trial";
// Stripe webhook handling with a stand-in Stripe and database: no key, no network.
// Signatures are made with a throwaway test secret, the way Stripe signs them.
import assert from "node:assert/strict";
import Stripe from "stripe";
import { cancelScheduledDowngrade, createBillingPortal, createHomeCheckout, previewFamilyUpgrade, upgradeToFamily, scheduleChildDowngrade, type PlanActionContext } from "@/lib/billing/home-plan-actions";
import { LIVE_PRICES, priceFor, SANDBOX_PRICES, validatePrice } from "@/lib/billing/stripe-prices";
import { totalCents } from "@/lib/billing/plans";
import { HOME_PLAN_PRICES, formatAud, lookupKeyFor, planForLookupKey, planPriceLabel } from "@/lib/billing/plans";
import { billingStatusLine, childAccessLabel, licenceUsage, parseParentHomeBilling } from "@/lib/billing/parent-billing";
import { billingEnvironmentAllowed, stripeKeyAllowed } from "@/lib/billing/stripe-client";
import { endHomeBillingForDeletion } from "@/lib/billing/account-deletion";
import type { BillingStore, EventClaim, AppliedSubscription, HomeBillingAccount } from "@/lib/billing/store";
import { stripeGateway, type StripeGateway } from "@/lib/billing/stripe-gateway";
import { HANDLED_STRIPE_EVENTS, processStripeWebhook, reconcileStripeSubscriptions } from "@/lib/billing/stripe-webhook";
import { stateFromStripeSubscription } from "@/lib/billing/subscription-state";
import { isMidActivityPath, parseLearningWindow, schoolHoursGateApplies, SCHOOLS_OUT_MESSAGE } from "@/lib/school-hours-gate";

const SECRET = "whsec_test_only_not_a_real_secret";
const PARENT = "00000000-0000-4000-8000-000000000001";
const OTHER_PARENT = "00000000-0000-4000-8000-000000000002";
const NOW = 1_796_000_000;

let passed = 0;
async function check(name: string, run: () => Promise<void> | void) {
  await run();
  passed += 1;
  console.log(`PASS ${name}`);
}

function subscription(overrides: Partial<Stripe.Subscription> & { lookupKey?: string; periodEnd?: number } = {}): Stripe.Subscription {
  const { lookupKey = "reliq_home_child_monthly", periodEnd = NOW + 30 * 86_400, ...rest } = overrides;
  return {
    id: "sub_1",
    object: "subscription",
    customer: "cus_1",
    status: "active",
    metadata: { parent_user_id: PARENT },
    cancel_at_period_end: false,
    cancel_at: null,
    canceled_at: null,
    ended_at: null,
    trial_start: null,
    trial_end: null,
    schedule: null,
    items: { object: "list", data: [{ id: "si_1", current_period_start: NOW, current_period_end: periodEnd,
      quantity: lookupKey.includes("family") ? 2 : 1,
      price: { id: lookupKey === "reliq_home_child_monthly" ? SANDBOX_PRICES.child.month :
        lookupKey === "reliq_home_family_monthly" ? SANDBOX_PRICES.family.month : "price_other",
        recurring: { interval: "month" }, lookup_key: lookupKey } }] },
    ...rest,
  } as unknown as Stripe.Subscription;
}

class MemoryStore implements BillingStore {
  locks = new Map<string, string>();
  async tryPlanChange(parent: string, token: string) {
    if (this.locks.has(parent)) return false;
    this.locks.set(parent, token);
    return true;
  }
  async releasePlanChange(parent: string, token: string) {
    if (this.locks.get(parent) === token) this.locks.delete(parent);
  }
  events = new Map<string, { processed: boolean; error: string | null }>();
  applied: AppliedSubscription[] = [];
  revoked: Array<{ customerId: string; reason: string }> = [];
  customers = new Map<string, string>();
  failApply = false;

  async claimEvent(_provider: string, eventId: string): Promise<EventClaim> {
    const existing = this.events.get(eventId);
    if (!existing) {
      this.events.set(eventId, { processed: false, error: null });
      return "new";
    }
    return existing.processed ? "duplicate" : "retry";
  }
  async finishEvent(_provider: string, eventId: string, error: string | null) {
    this.events.set(eventId, { processed: error === null, error });
  }
  async findParent(_provider: string, customerId: string | null) {
    return (customerId && this.customers.get(customerId)) || null;
  }
  async applySubscription(state: AppliedSubscription) {
    if (this.failApply) throw new Error("database unavailable");
    this.applied.push(state);
  }
  async revokeSubscription(_provider: string, customerId: string, subscriptionId: string, reason: string) {
    if (subscriptionId !== "sub_1") return null;
    this.revoked.push({ customerId, reason });
    return this.customers.has(customerId) ? "sub_1" : null;
  }
  account: HomeBillingAccount | null = null;
  async getAccount(): Promise<HomeBillingAccount> {
    if (!this.account) throw new Error("not used");
    return this.account;
  }
  async setCustomer() {}
}

class FakeStripe implements StripeGateway {
  saved: string[] = [];
  async savePaidCard(id: string) { this.saved.push(id); }
  subscriptions = new Map<string, Stripe.Subscription>();
  charges = new Map<string, Stripe.Charge>();
  cancelled: string[] = [];
  retrieved: string[] = [];
  async retrieveSubscription(id: string) {
    this.retrieved.push(id);
    const found = this.subscriptions.get(id);
    if (!found) throw new Error(`No such subscription: ${id}`);
    return found;
  }
  async cancelSubscriptionNow(id: string) {
    this.cancelled.push(id);
    const found = this.subscriptions.get(id);
    if (found) this.subscriptions.set(id, { ...found, status: "canceled", ended_at: NOW } as Stripe.Subscription);
  }
  async subscriptionForCharge(charge: Stripe.Charge): Promise<string | null> {
    return charge.id === "ch_old" ? "sub_old" : "sub_1";
  }
  async retrieveCharge(id: string) {
    const found = this.charges.get(id);
    if (!found) throw new Error(`No such charge: ${id}`);
    return found;
  }
  async *listSubscriptions() {
    yield* this.subscriptions.values();
  }
  async *listCustomerSubscriptions(customerId: string) {
    for (const found of this.subscriptions.values()) if (found.customer === customerId) yield found;
  }
}

function setup() {
  const store = new MemoryStore();
  const stripe = new FakeStripe();
  return { store, stripe, deps: { store, stripe } };
}

let eventCounter = 0;
function signedEvent(type: string, object: Record<string, unknown>, id = `evt_${(eventCounter += 1)}`) {
  const rawBody = JSON.stringify({ id, object: "event", livemode: false, type, api_version: "2026-11-18.endive", created: NOW, data: { object } });
  const signature = Stripe.webhooks.generateTestHeaderString({ payload: rawBody, secret: SECRET });
  return { rawBody, signature, secret: SECRET };
}

// ---------------------------------------------------------------------------

await check("plans: lookup keys, prices and limits match the agreed plans", () => {
  assert.equal(lookupKeyFor("child", "month"), "reliq_home_child_monthly");
  assert.equal(lookupKeyFor("family", "year"), "reliq_home_family_yearly");
  assert.deepEqual(planForLookupKey("reliq_home_family_monthly"), { plan: "family", interval: "month" });
  assert.equal(planForLookupKey("someone_elses_price"), null);
  assert.equal(HOME_PLAN_PRICES.child.month.cents, 1250);
  assert.equal(HOME_PLAN_PRICES.child.year.cents, 12900);
  assert.equal(HOME_PLAN_PRICES.family.month.cents, 1500);
  assert.equal(HOME_PLAN_PRICES.family.year.cents, 15400);
  assert.equal(planPriceLabel("child", "month"), "$12.50/month");
  assert.equal(formatAud(15400), "$154");
});

await check("Stripe keys: test keys allowed, live keys refused unless live billing is switched on", () => {
  assert.equal(stripeKeyAllowed("sk_test_x", false), true);
  assert.equal(stripeKeyAllowed("sk_live_x", false), false);
  assert.equal(stripeKeyAllowed("rk_live_x", false), false);
  assert.equal(stripeKeyAllowed("sk_live_x", true), true);
  assert.equal(stripeKeyAllowed("", true), false);
});

await check("subscription state: Stripe statuses map to access", () => {
  const status = (value: Stripe.Subscription.Status) => stateFromStripeSubscription(subscription({ status: value }))?.status;
  assert.equal(status("trialing"), "trialing");
  assert.equal(status("active"), "active");
  assert.equal(status("past_due"), "past_due");
  for (const off of ["unpaid", "canceled", "incomplete", "incomplete_expired", "paused"] as const) assert.equal(status(off), "ended");
  const state = stateFromStripeSubscription(subscription({ trial_start: NOW, trial_end: NOW + 7 * 86_400, status: "trialing", periodEnd: NOW + 7 * 86_400 }));
  assert.equal(state?.trialStarted, true);
  assert.equal(state?.accessUntil, new Date((NOW + 7 * 86_400) * 1000).toISOString());
  assert.equal(stateFromStripeSubscription(subscription({ lookupKey: "not_ours" })), null);
  assert.equal(stateFromStripeSubscription(subscription({ cancel_at_period_end: true }))?.cancelAtPeriodEnd, true);
  assert.equal(stateFromStripeSubscription(subscription({ lookupKey: "reliq_home_family_monthly", schedule: "sched_1", metadata: { parent_user_id: PARENT, scheduled_plan: "child" } }))?.scheduledPlan, "child");
  assert.equal(stateFromStripeSubscription(subscription({ metadata: { parent_user_id: PARENT, scheduled_plan: "child" } }))?.scheduledPlan, null);
});

await check("signature: a missing or forged signature is refused and nothing is recorded", async () => {
  const { store, deps } = setup();
  const event = signedEvent("customer.subscription.updated", { id: "sub_1" });
  assert.equal((await processStripeWebhook({ ...event, signature: null }, deps)).status, 400);
  assert.equal((await processStripeWebhook({ ...event, secret: "whsec_wrong" }, deps)).status, 400);
  const tampered = event.rawBody.replace("sub_1", "sub_2");
  assert.equal((await processStripeWebhook({ ...event, rawBody: tampered }, deps)).status, 400);
  assert.equal(store.events.size, 0);
  assert.equal(store.applied.length, 0);
});

await check("an unavailable event store is retryable and leaks no database error", async () => {
  const { store, deps } = setup();
  store.claimEvent = async () => { throw new Error("private database detail"); };
  const result = await processStripeWebhook(signedEvent("customer.subscription.updated", { id: "sub_1" }), deps);
  assert.equal(result.status, 500);
  assert.deepEqual(result.body, { received: false, error: "Event could not be recorded" });
  assert.equal(store.applied.length, 0);
});

await check("events we don't handle are acknowledged and not stored", async () => {
  const { store, deps } = setup();
  const result = await processStripeWebhook(signedEvent("customer.created", { id: "cus_1" }), deps);
  assert.equal(result.status, 200);
  assert.equal(result.body.outcome, "ignored_event_type");
  assert.equal(store.events.size, 0);
  assert.ok(HANDLED_STRIPE_EVENTS.includes("invoice.payment_failed"));
});

await check("duplicate delivery: processed once, the repeat is skipped", async () => {
  const { store, stripe, deps } = setup();
  stripe.subscriptions.set("sub_1", subscription());
  const event = signedEvent("customer.subscription.updated", { id: "sub_1" }, "evt_dup");
  assert.equal((await processStripeWebhook(event, deps)).body.outcome, "applied_active");
  const repeat = await processStripeWebhook(event, deps);
  assert.equal(repeat.status, 200);
  assert.equal(repeat.body.outcome, "duplicate");
  assert.equal(store.applied.length, 1);
});

await check("a failure returns 500 so Stripe retries, and the retry is processed", async () => {
  const { store, stripe, deps } = setup();
  stripe.subscriptions.set("sub_1", subscription());
  const event = signedEvent("customer.subscription.updated", { id: "sub_1" }, "evt_retry");
  store.failApply = true;
  assert.equal((await processStripeWebhook(event, deps)).status, 500);
  assert.equal(store.events.get("evt_retry")?.processed, false);
  store.failApply = false;
  assert.equal((await processStripeWebhook(event, deps)).body.outcome, "applied_active");
  assert.equal(store.events.get("evt_retry")?.processed, true);
});

await check("the event body is never trusted: the subscription is re-read from Stripe", async () => {
  const { store, stripe, deps } = setup();
  stripe.subscriptions.set("sub_1", subscription({ status: "canceled", ended_at: NOW }));
  // The body claims active; Stripe says cancelled.
  await processStripeWebhook(signedEvent("customer.subscription.updated", { id: "sub_1", status: "active" }), deps);
  assert.deepEqual(stripe.retrieved, ["sub_1"]);
  assert.equal(store.applied[0].status, "ended");
});

await check("checkout completed: the new subscription is applied for the right parent", async () => {
  const { store, stripe, deps } = setup();
  stripe.subscriptions.set("sub_1", subscription({ status: "trialing", trial_start: NOW, trial_end: NOW + 604_800 }));
  const result = await processStripeWebhook(signedEvent("checkout.session.completed", {
    id: "cs_1", metadata: { selection: "price:1" }, mode: "subscription", subscription: "sub_1", client_reference_id: PARENT,
  }), deps);
  assert.equal(result.body.outcome, "applied_trialing");
  assert.equal(store.applied[0].parentUserId, PARENT);
  assert.equal(store.applied[0].trialStarted, true);
  assert.deepEqual(stripe.saved, ["sub_1"]);
  const payment = await processStripeWebhook(signedEvent("checkout.session.completed", { id: "cs_2", mode: "payment" }), deps);
  assert.equal(payment.body.outcome, "ignored_not_subscription");
});

await check("lifecycle: renew, failed payment, cancel at period end, end, resubscribe", async () => {
  const { store, stripe, deps } = setup();
  const send = async (type: string, sub: Stripe.Subscription, object: Record<string, unknown> = { id: sub.id }) => {
    stripe.subscriptions.set(sub.id, sub);
    return (await processStripeWebhook(signedEvent(type, object), deps)).body.outcome;
  };
  const invoice = (sub: string) => ({ id: "in_1", parent: { type: "subscription_details", subscription_details: { subscription: sub } } });
  assert.equal(await send("invoice.paid", subscription({ periodEnd: NOW + 60 * 86_400 }), invoice("sub_1")), "applied_active");
  assert.equal(store.applied.at(-1)?.accessUntil, new Date((NOW + 60 * 86_400) * 1000).toISOString());
  assert.equal(await send("invoice.payment_failed", subscription({ status: "past_due" }), invoice("sub_1")), "applied_past_due");
  assert.equal(await send("customer.subscription.updated", subscription({ cancel_at_period_end: true })), "applied_active");
  assert.equal(store.applied.at(-1)?.cancelAtPeriodEnd, true);
  assert.equal(await send("customer.subscription.deleted", subscription({ status: "canceled", ended_at: NOW })), "applied_ended");
  assert.equal(await send("customer.subscription.created", subscription({ id: "sub_2" })), "applied_active");
  assert.equal(store.applied.at(-1)?.subscriptionId, "sub_2");
  assert.equal((await processStripeWebhook(signedEvent("invoice.paid", { id: "in_2", parent: null }), deps)).body.outcome, "ignored_not_subscription");
});

await check("refund: a full refund turns access off and stops future charges; a partial one doesn't", async () => {
  const { store, stripe, deps } = setup();
  store.customers.set("cus_1", PARENT);
  const partial = await processStripeWebhook(signedEvent("charge.refunded", { id: "ch_1", customer: "cus_1", refunded: false }), deps);
  assert.equal(partial.body.outcome, "ignored_partial_refund");
  const full = await processStripeWebhook(signedEvent("charge.refunded", { id: "ch_1", customer: "cus_1", refunded: true }), deps);
  assert.equal(full.body.outcome, "revoked_refund");
  assert.deepEqual(stripe.cancelled, ["sub_1"]);
  const unknown = await processStripeWebhook(signedEvent("charge.refunded", { id: "ch_2", customer: "cus_unknown", refunded: true }), deps);
  assert.equal(unknown.body.outcome, "ignored_unmatched_subscription");
});

await check("dispute: the charge's customer loses access", async () => {
  const { store, stripe, deps } = setup();
  store.customers.set("cus_1", PARENT);
  stripe.charges.set("ch_9", { id: "ch_9", customer: "cus_1" } as unknown as Stripe.Charge);
  const result = await processStripeWebhook(signedEvent("charge.dispute.created", { id: "dp_1", charge: "ch_9" }), deps);
  assert.equal(result.body.outcome, "revoked_dispute");
  assert.deepEqual(store.revoked, [{ customerId: "cus_1", reason: "dispute" }]);
  assert.deepEqual(stripe.cancelled, ["sub_1"]);
});

await check("historical refunds and disputes cannot cancel a replacement plan", async () => {
  const { store, stripe, deps } = setup();
  store.customers.set("cus_1", PARENT);
  const charge = { id: "ch_old", customer: "cus_1", refunded: true } as Stripe.Charge;
  stripe.charges.set(charge.id, charge);
  for (const event of [signedEvent("charge.refunded", { ...charge }),
      signedEvent("charge.dispute.created", { id: "dp_old", charge: charge.id })]) {
    assert.equal((await processStripeWebhook(event, deps)).body.outcome, "ignored_unmatched_subscription");
  }
  assert.deepEqual(store.revoked, []);
  assert.deepEqual(stripe.cancelled, []);
});

await check("a failed invoice lookup is retryable and an unlinked charge leaves access alone", async () => {
  const { store, stripe, deps } = setup();
  store.customers.set("cus_1", PARENT);
  const event = signedEvent("charge.refunded", { id: "ch_orphan", customer: "cus_1", refunded: true });
  stripe.subscriptionForCharge = async () => { throw new Error("Stripe unavailable"); };
  assert.equal((await processStripeWebhook(event, deps)).status, 500);
  stripe.subscriptionForCharge = async () => null;
  assert.equal((await processStripeWebhook(event, deps)).body.outcome, "ignored_unlinked_charge");
  assert.deepEqual(store.revoked, []);
  assert.deepEqual(stripe.cancelled, []);
});

await check("only a unique subscription invoice for this payment and customer identifies a plan", async () => {
  const charge = { customer: "cus_1", payment_intent: "pi_1" } as Stripe.Charge;
  const invoice = { customer: "cus_1", parent: { subscription_details: { subscription: "sub_old" } } };
  let data: unknown[] = [{ invoice }];
  const gateway = stripeGateway({ invoicePayments: { list: async (args: Stripe.InvoicePaymentListParams) => {
    assert.deepEqual(args.payment, { type: "payment_intent", payment_intent: "pi_1" });
    return { data, has_more: false };
  } } } as unknown as Stripe);
  assert.equal(await gateway.subscriptionForCharge(charge), "sub_old");
  for (data of [[], [{ invoice }, { invoice }], [{ invoice: { ...invoice, customer: "cus_2" } }],
      [{ invoice: { ...invoice, parent: null } }]]) {
    assert.equal(await gateway.subscriptionForCharge(charge), null);
  }
  assert.equal(await gateway.subscriptionForCharge({ ...charge, payment_intent: null }), null);
});

await check("a subscription claiming another family's customer is refused", async () => {
  const { store, stripe, deps } = setup();
  store.customers.set("cus_1", OTHER_PARENT);
  stripe.subscriptions.set("sub_1", subscription());
  const result = await processStripeWebhook(signedEvent("customer.subscription.updated", { id: "sub_1" }), deps);
  assert.equal(result.status, 500);
  assert.equal(store.applied.length, 0);
});

await check("subscriptions that aren't RELIQ at Home, or have no known parent, are ignored", async () => {
  const { store, stripe, deps } = setup();
  stripe.subscriptions.set("sub_x", subscription({ id: "sub_x", lookupKey: "other_product" }));
  stripe.subscriptions.set("sub_y", subscription({ id: "sub_y", metadata: {} }));
  assert.equal((await processStripeWebhook(signedEvent("customer.subscription.updated", { id: "sub_x" }), deps)).body.outcome, "ignored_not_home_plan");
  assert.equal((await processStripeWebhook(signedEvent("customer.subscription.updated", { id: "sub_y" }), deps)).body.outcome, "ignored_unknown_parent");
  assert.equal(store.applied.length, 0);
});

await check("nightly recovery alerts on partial failures, duplicates and aborted scans only", async () => {
  const alerts: string[] = [];
  const notify = async (message: string) => { alerts.push(message); };
  const clean = { checked: 2, applied: 2, ignored: 0, failed: 0, duplicateCustomers: [] };
  assert.equal((await monitorRecovery(async () => clean, notify)).status, 200);
  assert.equal(alerts.length, 0);
  const partial = { ...clean, applied: 1, failed: 1 };
  assert.deepEqual(await monitorRecovery(async () => partial, notify), { status: 500, body: partial });
  assert.equal((await monitorRecovery(async () => ({ ...clean, duplicateCustomers: ["cus_private"] }), notify)).status, 500);
  const aborted = await monitorRecovery(async () => { throw new Error("secret_error"); }, notify);
  assert.equal(aborted.status, 500);
  assert.equal(alerts.length, 3);
  assert.doesNotMatch(JSON.stringify([alerts, aborted]), /cus_private|secret_error/);
});

await check("re-reading the same subscription does not trigger a duplicate alert", async () => {
  const { stripe, deps } = setup();
  const current = subscription();
  stripe.subscriptions.set("first", current);
  stripe.subscriptions.set("second", current);
  const totals = await reconcileStripeSubscriptions(deps);
  assert.equal(totals.checked, 2);
  assert.deepEqual(totals.duplicateCustomers, []);
});

await check("nightly reconciliation re-applies every plan and flags double subscriptions", async () => {
  const { store, stripe, deps } = setup();
  stripe.subscriptions.set("sub_1", subscription());
  stripe.subscriptions.set("sub_2", subscription({ id: "sub_2" }));
  stripe.subscriptions.set("sub_3", subscription({ id: "sub_3", customer: "cus_3", status: "canceled", ended_at: NOW }));
  stripe.subscriptions.set("sub_x", subscription({ id: "sub_x", lookupKey: "other_product" }));
  const totals = await reconcileStripeSubscriptions(deps);
  assert.deepEqual(totals, { checked: 4, applied: 3, ignored: 1, failed: 0, duplicateCustomers: ["cus_1"] });
  assert.equal(stripe.retrieved.length, 0, "reconciliation uses the listed objects without re-reading");
  assert.equal(store.applied.length, 3);
});

await check("account deletion: every live plan the parent pays for is cancelled now and recorded as ended", async () => {
  const { store, stripe, deps } = setup();
  stripe.subscriptions.set("sub_1", subscription());
  stripe.subscriptions.set("sub_old", subscription({ id: "sub_old", status: "canceled" }));
  stripe.subscriptions.set("sub_other", subscription({ id: "sub_other", customer: "cus_2" }));
  store.account = { accountId: "a1", provider: "stripe", customerId: "cus_1", subscriptionId: "sub_1", status: "active", plan: "child", hasAccess: true, trialUsed: true, linkedChildren: 1 };
  assert.deepEqual(await endHomeBillingForDeletion(PARENT, deps), ["sub_1"]);
  assert.deepEqual(stripe.cancelled, ["sub_1"], "only this customer's live plan; never someone else's");
  assert.equal(store.applied.at(-1)?.status, "ended");
  assert.equal(store.applied.at(-1)?.parentUserId, PARENT);

  const none = setup();
  none.store.account = { accountId: "a2", provider: null, customerId: null, subscriptionId: null, status: "none", plan: null, hasAccess: false, trialUsed: false, linkedChildren: 0 };
  assert.deepEqual(await endHomeBillingForDeletion(PARENT, none.deps), [], "no plan: nothing to cancel");
});

await check("parent billing summary: parsed defensively and described in one line", () => {
  const empty = parseParentHomeBilling(null);
  assert.equal(empty.status, "none");
  assert.equal(billingStatusLine(empty), "No plan yet");
  const now = new Date("2026-12-06T10:00:00+11:00");
  const trial = parseParentHomeBilling({ status: "trialing", plan: "child", interval: "month", hasAccess: true, trialEndsAt: "2026-12-13T09:00:00Z", coveredStudentIds: ["a", 7] });
  assert.deepEqual(trial.coveredStudentIds, ["a"]);
  assert.equal(billingStatusLine(trial, now), "Free trial until 13 Dec");
  const downgrade = parseParentHomeBilling({ status: "active", plan: "family", scheduledPlan: "child", accessUntil: "2027-01-06T00:00:00Z" });
  assert.equal(billingStatusLine(downgrade, now), "Changes to 1 Child on 6 Jan 2027");
  assert.match(billingStatusLine(parseParentHomeBilling({ status: "past_due" })), /Payment failed/);
  assert.match(billingStatusLine(parseParentHomeBilling({ status: "ended" })), /progress is saved/);
});

await check("School's out screen: student screens only, never mid-lesson, and no price", () => {
  for (const adult of ["/", "/login", "/parent", "/parent/children/x", "/teacher", "/school/abc", "/admin"]) assert.equal(schoolHoursGateApplies(adult), false, adult);
  for (const student of ["/home-base", "/world", "/number-nexus", "/student"]) assert.equal(schoolHoursGateApplies(student), true, student);
  for (const busy of ["/lesson/3", "/number-nexus/lesson/2", "/pretest", "/posttest/number", "/diagnostic", "/starpath/weekly-quiz/4"]) assert.equal(isMidActivityPath(busy), true, busy);
  for (const idle of ["/world", "/home-base", "/lessons-overview-map"]) assert.equal(isMidActivityPath(idle), false, idle);
  assert.deepEqual(parseLearningWindow({ allowed: false, reason: "school_closed" }), { allowed: false, reason: "school_closed" });
  assert.equal(parseLearningWindow({ reason: "x" }), null);
  assert.doesNotMatch(SCHOOLS_OUT_MESSAGE, /\$|price|\d/);
});


function testPrice(id: string) {
  const annual = id === SANDBOX_PRICES.family.year || id === SANDBOX_PRICES.child.year;
  const family = id === SANDBOX_PRICES.family.year || id === SANDBOX_PRICES.family.month;
  const base = annual ? 12900 : 1250;
  return {
    id, active: true, currency: "aud", livemode: false,
    recurring: { interval: annual ? "year" : "month", usage_type: "licensed", interval_count: 1 },
    billing_scheme: family ? "tiered" : "per_unit", unit_amount: family ? null : base,
    tiers_mode: family ? "graduated" : null,
    tiers: family ? [{ up_to: 1, unit_amount: base }, { up_to: null, unit_amount: annual ? 2500 : 250 }] : undefined,
  } as unknown as Stripe.Price;
}

await check("live mode requires production, matching project, keys and URL and refuses sandbox events", async () => {
  const prior = process.env;
  try {
    process.env = { ...prior, BILLING_LIVE_MODE: "true", VERCEL_ENV: "production", NEXT_PUBLIC_APP_ENV: "production",
      NEXT_PUBLIC_APP_URL: "https://app.reliq.au", STRIPE_SECRET_KEY: "sk_live_fake", RESEND_API_KEY: "fake", EMAIL_FROM: "qa@example.test" };
    const project = "dqncplrxjxvjqbmwcyia";
    assert.equal(billingEnvironmentAllowed(project), true);
    assert.equal(billingEnvironmentAllowed("xlysruwxbpabaqozcgiu"), false);
    for (const [key, wrong] of Object.entries({ STRIPE_SECRET_KEY: "sk_test_fake", VERCEL_ENV: "preview",
      NEXT_PUBLIC_APP_URL: "https://preview.vercel.app", BILLING_LIVE_MODE: "false", EMAIL_FROM: "" })) {
      const original = process.env[key];
      process.env[key] = wrong;
      assert.equal(billingEnvironmentAllowed(project), false);
      process.env[key] = original;
    }
    const { deps } = setup();
    assert.equal((await processStripeWebhook(signedEvent("invoice.paid", {}), deps)).status, 400);
    for (const plan of ["family", "child"] as const) for (const interval of ["year", "month"] as const) {
      const price = { ...testPrice(SANDBOX_PRICES[plan][interval]), id: LIVE_PRICES[plan][interval],
        livemode: true, lookup_key: lookupKeyFor(plan, interval) };
      const stripe = { prices: { retrieve: (id: string) => { assert.equal(id, price.id); return price; } } } as unknown as Stripe;
      await priceFor(stripe, plan, interval);
      price.lookup_key = "wrong";
      await assert.rejects(priceFor(stripe, plan, interval));
    }
  } finally { process.env = prior; }
});

await check("verified email links never cross environments", () => {
  verificationEmail("https://app.reliq.au", "cs_live_sample", "123456");
  assert.throws(() => verificationEmail("https://app.reliq.au", "cs_test_sample", "123456"));
  assert.throws(() => verificationEmail("https://example.vercel.app", "cs_live_sample", "123456"));
});

await check("exact licence totals and seven-day grace are independent of retry delivery", () => {
  assert.deepEqual([1,2,3,4,5].map(n => totalCents("month", n)), [1250,1500,1750,2000,2250]);
  assert.deepEqual([1,2,3,4,5].map(n => totalCents("year", n)), [12900,15400,17900,20400,22900]);
  const price = testPrice(SANDBOX_PRICES.family.year);
  assert.throws(() => validatePrice({ ...price, tiers_mode: "volume" }, "family", "year"));
  assert.throws(() => validatePrice({ ...price, currency: "usd" }, "family", "year"));
  const failed = subscription({status:"past_due"});
  assert.equal(stateFromStripeSubscription(failed)?.accessUntil, new Date((NOW + 604800)*1000).toISOString());
  failed.items.data[0].quantity = 2;
  assert.throws(() => stateFromStripeSubscription(failed));
});

await check("portal returns parents to RELIQ billing on the same deployment", async () => {
  const context = {
    origin: "https://preview.example.test",
    parent: { user: { id: PARENT } },
    store: { getAccount: async () => ({ customerId: "cus_test" }) },
    stripe: { billingPortal: { sessions: { create: async (args: Stripe.BillingPortal.SessionCreateParams) => {
      assert.equal(args.return_url, "https://preview.example.test/parent#billing");
      return { url: "https://billing.stripe.com/test" };
    } } } },
  } as unknown as PlanActionContext;
  assert.equal((await createBillingPortal(context)).url, "https://billing.stripe.com/test");
});

await check("sandbox Checkout sends exact quantities, blocks duplicate plans and does not repeat trials", async () => {
  const store = new MemoryStore();
  store.account = { accountId:"a", customerId:"cus_1", provider:"stripe", subscriptionId:null,
    status:"none", plan:null, hasAccess:false, trialUsed:false, linkedChildren:0 };
  const sessions: Stripe.Checkout.SessionCreateParams[] = [];
  const earlier: Stripe.Subscription[] = [];
  const context = {
    store, origin:"https://example.test", parent:{user:{id:PARENT}, billing:parseParentHomeBilling({})},
    stripe:{
      prices:{retrieve:testPrice}, subscriptions:{list:()=>({data:earlier})},
      checkout:{sessions:{list:()=>({data:[]}),create:(args:Stripe.Checkout.SessionCreateParams)=>{
        sessions.push(args); return { url:"https://example.test/checkout" };
      }}},
    },
  } as unknown as PlanActionContext;
  for (const interval of ["month","year"] as const) {
    for (let n=1;n<=5;n++) {
      const plan = n===1 ? "child" : "family";
      await createHomeCheckout(context,plan,interval,n);
      assert.equal(sessions.at(-1)?.branding_settings?.display_name, "RELIQ");
      assert.deepEqual(sessions.at(-1)?.line_items,[{price:SANDBOX_PRICES[plan][interval],quantity:n}]);
      assert.equal(sessions.at(-1)?.subscription_data?.trial_period_days,7);
    }
  }
  for (const n of [undefined,0,1,2.5,"3",6]) await assert.rejects(createHomeCheckout(context,"family","year",n));
  earlier.push(subscription({status:"canceled"}));
  assert.equal((await createHomeCheckout(context,"child","month",1)).trial,false);
  earlier.push(subscription());
  await assert.rejects(createHomeCheckout(context,"family","month",2));
});

await check("returning families can have only one open checkout across competing devices and plan switches", async () => {
  const store = new MemoryStore();
  store.account = {accountId:"a", customerId:"cus_1", provider:"stripe", subscriptionId:"sub_1",
    status:"ended", plan:"child", hasAccess:false, trialUsed:true, linkedChildren:1};
  const open = new Map<string, Stripe.Checkout.SessionCreateParams>();
  const keys = new Set<string>();
  let refuseExpiry = false;
  const context = {
    store, origin:"https://example.test", parent:{user:{id:PARENT}, billing:parseParentHomeBilling({})},
    stripe:{
      prices:{retrieve:testPrice}, subscriptions:{list:()=>({data:[subscription({status:"canceled"})]})},
      checkout:{sessions:{
        list:()=>({data:Array.from(open, ([id, params])=>({...params, id, url:"https://checkout.stripe.com/"+id}))}),
        create:(params:Stripe.Checkout.SessionCreateParams, options:Stripe.RequestOptions)=>{
          const key = options.idempotencyKey!;
          assert.ok(key && !keys.has(key));
          keys.add(key);
          assert.equal(open.size, 0);
          const id = "cs_" + keys.size;
          open.set(id, params);
          return {url:"https://checkout.stripe.com/"+id};
        },
        expire:(id:string)=>{
          if (refuseExpiry) throw new Error("session completing");
          assert.ok(open.delete(id));
        },
      }},
    },
  } as unknown as PlanActionContext;
  const checkout = (n:number) => createHomeCheckout(context,"family","month",n);
  const [first] = await Promise.all([
    checkout(2), assert.rejects(checkout(3), {status:409}), assert.rejects(checkout(2), {status:409}),
  ]);
  assert.equal(first.trial, false);
  assert.equal(keys.size, 1);
  open.set("legacy", {...open.get("cs_1")!});
  assert.deepEqual(await checkout(2), first);
  assert.equal(open.size, 1);
  refuseExpiry = true;
  await assert.rejects(checkout(3), /session completing/);
  assert.equal(keys.size, 1);
  refuseExpiry = false;
  await checkout(3);
  assert.notEqual((await checkout(2)).url, first.url);
  assert.equal(open.size, 1);
  assert.equal(keys.size, 3);
  assert.equal(store.locks.size, 0);
});

await check("trial upgrades preserve trial, take no payment, and sync purchased seats", async () => {
  const store = new MemoryStore();
  store.account = {accountId:"a",customerId:"cus_1",provider:"stripe",subscriptionId:"sub_1",
    status:"trialing",plan:"family",hasAccess:true,trialUsed:true,linkedChildren:2};
  const current = subscription({status:"trialing",lookupKey:"reliq_home_family_monthly",trial_end:NOW+604800});
  const context = {store, parent:{user:{id:PARENT},billing:parseParentHomeBilling({coveredStudentIds:["a","b"]})},
    stripe:{prices:{retrieve:testPrice},subscriptions:{retrieve:()=>current,update:(_id:string, changes:Stripe.SubscriptionUpdateParams)=>{
      assert.equal(changes.proration_behavior,"none");
      assert.equal(changes.trial_end,undefined);
      current.items.data[0].quantity = changes.items?.[0].quantity;
      return current;
    }}},
  } as unknown as PlanActionContext;
  const preview = await previewFamilyUpgrade(context,undefined);
  assert.equal(preview.renewalCents,1750);
  assert.equal(preview.chargeTodayCents,0);
  await upgradeToFamily(context,preview.prorationDate,3,0);
  assert.equal(store.applied[0].quantity,3);
  await assert.rejects(scheduleChildDowngrade(context,1,["other"]));
  await assert.rejects(scheduleChildDowngrade(context,2,["a","a"]));
});

await check("only confirmed upgrade declines tell parents their subscription is unchanged", async () => {
  const store = new MemoryStore();
  store.account = { accountId: "a", customerId: "cus_1", provider: "stripe", subscriptionId: "sub_1",
    status: "active", plan: "child", hasAccess: true, trialUsed: true, linkedChildren: 1 };
  const current = subscription();
  let failure: Error = new Stripe.errors.StripeCardError({ type: "card_error", code: "card_declined", message: "Issuer detail" });
  const context = { store, parent: { user: { id: PARENT } }, stripe: {
    prices: { retrieve: testPrice }, invoices: { createPreview: () => ({ amount_due: 250 }) },
    subscriptions: { retrieve: () => current, update: () => { throw failure; } },
  } } as unknown as PlanActionContext;
  const attempt = () => upgradeToFamily(context, Math.floor(Date.now() / 1000), 2, 250);
  await assert.rejects(attempt(), (error: unknown) => {
    assert.deepEqual(billingErrorResponseBody(error), { status: 402, body: {
      error: "Your card was declined. Your current subscription hasn't changed. Please update your payment method and try again.",
    } });
    return true;
  });
  for (failure of [new Error("Connection lost"), new Stripe.errors.StripeCardError({ type: "card_error", code: "authentication_required" })]) {
    await assert.rejects(attempt(), (error: unknown) => error === failure);
  }
  assert.equal(store.applied.length, 0);
});

await check("overlapping licence changes allow just one writer through account sync", async () => {
  for (const [first, second] of [[5, 4], [4, 5], [4, 4]]) {
    const store = new MemoryStore();
    store.account = { accountId:"a", customerId:"cus_1", provider:"stripe", subscriptionId:"sub_1",
      status:"active", plan:"family", hasAccess:true, trialUsed:true, linkedChildren:1 };
    const current = subscription({ lookupKey:"reliq_home_family_monthly" });
    current.items.data[0].quantity = 3;
    const writes: number[] = [];
    let reads = 0;
    const context = { store, parent:{ user:{ id:PARENT }, billing:parseParentHomeBilling({}) },
      stripe:{ prices:{retrieve:testPrice}, invoices:{createPreview:()=>({amount_due:250})},
        subscriptions:{retrieve:()=>{ reads++; return current; },
          update:(_id:string, params: Stripe.SubscriptionUpdateParams)=>{
            const n = params.items![0].quantity!;
            writes.push(n);
            current.items.data[0].quantity = n;
            return current;
          }},
      },
    } as unknown as PlanActionContext;
    const date = Math.floor(Date.now()/1000);
    const upgrade = (n:number) => upgradeToFamily(context, date, n, 250);
    const busy = { status:409, message:/already in progress/ };
    const apply = store.applySubscription.bind(store);
    store.applySubscription = async state => {
      await assert.rejects(upgrade(second), busy);
      await apply(state);
    };
    await Promise.all([
      upgrade(first),
      assert.rejects(upgrade(second), busy),
      assert.rejects(scheduleChildDowngrade(context, 1, []), busy),
      assert.rejects(cancelScheduledDowngrade(context), busy),
    ]);
    assert.equal(reads, 1);
    assert.deepEqual(writes, [first]);
    assert.equal(store.applied[0].quantity, first);
    assert.equal(store.locks.size, 0);
    await assert.rejects(upgrade(first), {status:400});
    assert.equal(store.locks.size, 0);
  }
});

await check("paid upgrades recheck the amount and licence reductions take effect at renewal", async () => {
  const store = new MemoryStore();
  store.account = {accountId:"a",customerId:"cus_1",provider:"stripe",subscriptionId:"sub_1",
    status:"active",plan:"family",hasAccess:true,trialUsed:true,linkedChildren:2};
  const current = subscription({lookupKey:"reliq_home_family_monthly"});
  let amount = 155;
  let phases: Stripe.SubscriptionScheduleUpdateParams.Phase[] = [];
  const context = {store, parent:{user:{id:PARENT},billing:parseParentHomeBilling({coveredStudentIds:["a","b"]})},
    stripe:{prices:{retrieve:testPrice},invoices:{createPreview:()=>({amount_due:amount})},
      subscriptions:{retrieve:()=>current,update:(_id:string, changes:Stripe.SubscriptionUpdateParams)=>{
        if (changes.items) {
          assert.equal(changes.proration_behavior,"always_invoice");
          assert.equal(changes.payment_behavior,"error_if_incomplete");
          current.items.data[0].quantity = changes.items[0].quantity;
        }
        if (changes.metadata) Object.assign(current.metadata, changes.metadata);
        return current;
      }},
      subscriptionSchedules:{
        create:()=>{current.schedule="sched_1";return {id:"sched_1",current_phase:{start_date:NOW}};},
        update:(_id:string, change:Stripe.SubscriptionScheduleUpdateParams)=>{phases=change.phases ?? [];},
      },
    },
  } as unknown as PlanActionContext;
  const quote = await previewFamilyUpgrade(context,3);
  amount++;
  await assert.rejects(upgradeToFamily(context,quote.prorationDate,3,quote.chargeTodayCents));
  assert.equal(store.applied.length,0);
  await upgradeToFamily(context,quote.prorationDate,3,amount);
  assert.equal(store.applied[0].quantity,3);
  const original = globalThis.fetch;
  try {
    globalThis.fetch = async (_, init) => {
      assert.deepEqual(JSON.parse(String(init?.body)),{p_ids:["b"]});
      return new Response(null,{status:204});
    };
    await scheduleChildDowngrade(context,1,["b"]);
  } finally {
    globalThis.fetch=original;
  }
  assert.deepEqual(phases.map(p=>p.items),[[{price:SANDBOX_PRICES.family.month,quantity:3}],[{price:SANDBOX_PRICES.child.month,quantity:1}]]);
  assert.equal(phases[0].end_date,current.items.data[0].current_period_end);
  assert.equal(store.applied.at(-1)?.quantity,3);
  assert.equal(store.applied.at(-1)?.scheduledQuantity,1);
  await assert.rejects(previewFamilyUpgrade(context,4));
  current.items.data[0].quantity = 1;
  current.items.data[0].price = testPrice(SANDBOX_PRICES.child.month);
  Object.assign(current.metadata,phases[1].metadata);
  assert.equal((await previewFamilyUpgrade(context,2)).renewalCents,1500);
  current.schedule = "other_schedule";
  await assert.rejects(previewFamilyUpgrade(context,2));
});

await check("setup webhook sends one finish link without granting access", async () => {
  const { store, deps } = setup();
  let sent = 0;
  const event = signedEvent("checkout.session.completed", { id: "cs_test_checkout", mode: "setup", metadata: { flow: TRIAL_FLOW } });
  const hooks = { ...deps, sendSetupLink: async () => { sent++; } };
  await processStripeWebhook(event, hooks);
  await processStripeWebhook(event, hooks);
  assert.equal(sent, 1);
  assert.equal(store.applied.length, 0);
});

await check("checkout precedes identity, only a matching verified parent starts one seven-day trial", async () => {
  const store = new MemoryStore();
  store.account = { accountId:"a", customerId:"cus_1", provider:"stripe", subscriptionId:null,
    status:"none", plan:null, hasAccess:false, trialUsed:false, linkedChildren:0 };
  const sessions: Stripe.Checkout.SessionCreateParams[] = [];
  const created: Stripe.SubscriptionCreateParams[] = [];
  const id = "cs_test_123456789012";
  const stripe = {
    prices: { retrieve: testPrice },
    checkout: { sessions: {
      create: async (params: Stripe.Checkout.SessionCreateParams) => { sessions.push(params); return { url: "https://checkout.stripe.com/test" }; },
      retrieve: async () => ({ livemode: false, mode: "setup", created: Date.now()/1000, status: "complete",
        customer_details: { email: "parent@example.test" }, metadata: sessions[0].metadata,
        setup_intent: { status: "succeeded", payment_method: "pm_test" } }),
      list: async () => ({ data: [] }),
    } },
    paymentMethods: { attach: async () => ({}) },
    subscriptions: {
      list: async () => ({ data: created }),
      create: async (params: Stripe.SubscriptionCreateParams) => {
        created.push(params);
        return subscription({ status: "trialing", lookupKey: "reliq_home_family_monthly" });
      },
    },
  } as unknown as Stripe;
  const origin = "https://example.test";
  await assert.rejects(beginTrial(stripe, origin, { plan: "family", interval: "month", quantity: 6 }));
  await beginTrial(stripe, origin, { plan: "family", interval: "month", quantity: 2 });
  assert.equal(sessions[0].mode, "setup");
  assert.equal(sessions[0].branding_settings?.display_name, "RELIQ");
  assert.equal(created.length, 0);
  await assert.rejects(readSetup(stripe, "cs_live_invalid"));
  const details = await readSetup(stripe, id);
  const user = { id: PARENT, email: "parent@example.test", email_confirmed_at: "" };
  const context = { origin, store, stripe, parent: { user, accessToken: "", billing: parseParentHomeBilling({}) } };
  await assert.rejects(activateTrial(context, details));
  user.email_confirmed_at = new Date().toISOString();
  await assert.rejects(activateTrial(context, { ...details, email: "other@example.test" }));
  assert.equal(created.length, 0);
  await Promise.all([
    activateTrial(context, details),
    assert.rejects(activateTrial(context, { ...details, id: id + "2" }), {status:409}),
    assert.rejects(createHomeCheckout(context, "family", "month", 2), {status:409}),
  ]);
  await assert.rejects(activateTrial(context, details));
  assert.equal(created.length, 1);
  assert.equal(created[0].payment_settings?.save_default_payment_method, "on_subscription");
  assert.equal(created[0].trial_period_days, 7);
  assert.deepEqual(created[0].items, [{ price: SANDBOX_PRICES.family.month, quantity: 2 }]);
  assert.equal(store.applied[0].quantity, 2);
});

await check("child badges distinguish a free trial from paid and complimentary access", () => {
  assert.equal(childAccessLabel("trial"), "Free Trial");
  assert.equal(childAccessLabel("paid"), "Active");
  assert.equal(childAccessLabel("complimentary"), "Free Access");
  assert.equal(childAccessLabel(null), "Active");
});

await check("licence usage counts current coverage, excluding uncovered linked pupils", () => {
  const family = parseParentHomeBilling({ childLimit: 2, coveredStudentIds: ["a"], linkedChildren: 3, scheduledQuantity: 1 });
  assert.equal(licenceUsage(family), "1 of 2 licences used");
  assert.equal(licenceUsage({ ...family, coveredStudentIds: ["a", "b"] }), "2 of 2 licences used");
  assert.equal(licenceUsage({ ...family, childLimit: 1, coveredStudentIds: [] }), "0 of 1 licence used");
});

await check("branded verification uses a plain code, a clean setup URL and trusted markup only", () => {
  const origin = "https://reliq-preview.vercel.app";
  const id = "cs_test_example";
  const email = verificationEmail(origin, id, "01234567");
  assert.match(email.subject, /RELIQ Home/);
  assert.match(email.html, /<h1[^>]*>Verify your email<\/h1>/);
  assert.ok(email.html.includes('width="204" height="36" src="cid:' + email.attachments[0].content_id + '"'));
  assert.equal(email.attachments[0].content_type, "image/png");
  assert.ok(email.attachments[0].content.startsWith("iVBORw0KGgo"));
  assert.ok(!email.html.includes("/verify.png"));
  for (const content of [email.text, email.html]) {
    assert.ok(content.includes("01234567"));
    assert.ok(content.includes(origin + "/trial?session_id=" + id));
    assert.ok(!content.includes("token="));
  }
  assert.throws(() => verificationEmail(origin, id, "<script>"));
  assert.throws(() => verificationEmail("https://example.test", id, "123456"));
  assert.throws(() => verificationEmail(origin, id + '"', "123456"));
});

console.log(`${passed} home billing checks passed.`);
