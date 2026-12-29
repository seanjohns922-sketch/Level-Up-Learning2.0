// Server only: deleting a parent account must also stop their RELIQ at Home billing,
// so a deleted family is never charged again (delete_my_parent_account refuses while
// a paid plan is still running).
import type { BillingStore } from "@/lib/billing/store";
import type { StripeGateway } from "@/lib/billing/stripe-gateway";
import { applyStripeSubscription } from "@/lib/billing/stripe-webhook";

const FINISHED = new Set(["canceled", "incomplete_expired"]);

/** Cancels, now, every live Stripe subscription the parent has and records each as ended. Returns the ids cancelled. */
export async function endHomeBillingForDeletion(
  parentUserId: string,
  deps: { readonly store: BillingStore; readonly stripe: StripeGateway },
): Promise<string[]> {
  const account = await deps.store.getAccount(parentUserId);
  if (account.provider !== "stripe" || !account.customerId) return [];
  const live = [];
  for await (const subscription of deps.stripe.listCustomerSubscriptions(account.customerId)) {
    if (!FINISHED.has(subscription.status)) live.push(subscription.id);
  }
  for (const id of live) await deps.stripe.cancelSubscriptionNow(id);
  // Re-read after cancelling so the family record shows the plan has ended.
  for (const id of live) await applyStripeSubscription(await deps.stripe.retrieveSubscription(id), deps, parentUserId);
  return live;
}
