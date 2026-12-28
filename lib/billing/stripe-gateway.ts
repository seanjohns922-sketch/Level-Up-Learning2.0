// The few Stripe calls the webhook and reconciliation make, behind an interface so
// tests can stand in for Stripe without a key or network.
import type Stripe from "stripe";

export interface StripeGateway {
  savePaidCard?(id: string): Promise<void>;
  retrieveSubscription(id: string): Promise<Stripe.Subscription>;
  /** Ends the subscription now, with no further charges. Safe to repeat. */
  cancelSubscriptionNow(id: string): Promise<void>;
  retrieveCharge(id: string): Promise<Stripe.Charge>;
  listSubscriptions(): AsyncIterable<Stripe.Subscription>;
  /** Every subscription one customer has, in any state. */
  listCustomerSubscriptions(customerId: string): AsyncIterable<Stripe.Subscription>;
}

export function stripeGateway(stripe: Stripe): StripeGateway {
  return {
    savePaidCard: async (id) => {
      await stripe.subscriptions.update(id, { payment_settings: { save_default_payment_method: "on_subscription" } });
    },
    retrieveSubscription: (id) => stripe.subscriptions.retrieve(id),
    cancelSubscriptionNow: async (id) => {
      const subscription = await stripe.subscriptions.retrieve(id);
      if (subscription.status === "canceled" || subscription.status === "incomplete_expired") return;
      await stripe.subscriptions.cancel(id, { prorate: false });
    },
    retrieveCharge: (id) => stripe.charges.retrieve(id),
    listSubscriptions: () => stripe.subscriptions.list({ status: "all", limit: 100 }),
    listCustomerSubscriptions: (customerId) => stripe.subscriptions.list({ customer: customerId, status: "all", limit: 100 }),
  };
}
