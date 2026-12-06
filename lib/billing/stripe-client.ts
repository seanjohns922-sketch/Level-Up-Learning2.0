// Server only. Keys come from the environment (Vercel, marked sensitive) and are
// never logged or sent to the browser.
import Stripe from "stripe";

let stripe: Stripe | null = null;

/** Live keys are refused unless live billing has been switched on deliberately. */
export function stripeKeyAllowed(key: string, liveModeEnabled: boolean) {
  const live = /^(sk|rk)_live_/.test(key);
  return key.length > 0 && (!live || liveModeEnabled);
}

export function isStripeConfigured() {
  return Boolean(process.env.STRIPE_SECRET_KEY?.trim());
}

export function getStripe() {
  if (typeof window !== "undefined") throw new Error("Stripe is server only");
  if (stripe) return stripe;
  const key = process.env.STRIPE_SECRET_KEY?.trim() ?? "";
  if (!stripeKeyAllowed(key, process.env.BILLING_LIVE_MODE === "true")) {
    throw new Error("Stripe is not configured for this environment");
  }
  stripe = new Stripe(key, { maxNetworkRetries: 2, appInfo: { name: "RELIQ" } });
  return stripe;
}

export function getWebhookSecret() {
  const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!secret) throw new Error("STRIPE_WEBHOOK_SECRET is not set");
  return secret;
}
