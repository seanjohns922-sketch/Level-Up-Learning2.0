// The few Stripe calls the webhook and reconciliation make, behind an interface so
// tests can stand in for Stripe without a key or network.
import type Stripe from "stripe";

export interface StripeGateway {
  savePaidCard?(id: string): Promise<void>;
  retrieveSubscription(id: string): Promise<Stripe.Subscription>;
  /** Ends the subscription now, with no further charges. Safe to repeat. */
  cancelSubscriptionNow(id: string): Promise<void>;
  subscriptionForCharge(charge: Stripe.Charge): Promise<string | null>;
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
    subscriptionForCharge: async (charge) => {
      // The same customer can have unrelated purchases and multiple generations of plans.
      const intent = typeof charge.payment_intent === "string" ? charge.payment_intent : charge.payment_intent?.id;
      const customer = typeof charge.customer === "string" ? charge.customer : charge.customer?.id;
      if (!intent || !customer) return null;
      const payments = await stripe.invoicePayments.list({
        payment: { type: "payment_intent", payment_intent: intent },
        expand: ["data.invoice"], limit: 2,
      });
      if (payments.has_more || payments.data.length !== 1) return null;
      const invoice = payments.data[0].invoice;
      if (typeof invoice === "string") throw new Error("Invoice expansion failed");
      if (invoice.deleted || (typeof invoice.customer === "string" ? invoice.customer : invoice.customer?.id) !== customer) return null;
      const sub = invoice.parent?.subscription_details?.subscription;
      return typeof sub === "string" ? sub : sub?.id ?? null;
    },
    retrieveCharge: (id) => stripe.charges.retrieve(id),
    listSubscriptions: () => stripe.subscriptions.list({ status: "all", limit: 100 }),
    listCustomerSubscriptions: (customerId) => stripe.subscriptions.list({ customer: customerId, status: "all", limit: 100 }),
  };
}
