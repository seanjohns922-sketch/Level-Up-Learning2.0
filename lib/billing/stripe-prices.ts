import type Stripe from "stripe";
import { EXTRA_CENTS, HOME_PLAN_PRICES, planForLookupKey, type BillingInterval, type HomePlan } from "@/lib/billing/plans";

// These public identifiers belong to the RELIQ sandbox. Never use them with a live key.
export const SANDBOX_PRICES = {
  child: { month: "price_1UhLVwJi182CyWSWSmVrF1Ht", year: "price_1UhLVwJi182CyWSWbkRUkykg" },
  family: { month: "price_1UozYAJi182CyWSWeNVOvKup", year: "price_1UozbuJi182CyWSWYuenJTLp" },
} as const;

export function identifyPrice(price: Stripe.Price) {
  if (price.livemode) return planForLookupKey(price.lookup_key);
  for (const plan of ["child", "family"] as const) {
    for (const interval of ["month", "year"] as const) {
      if (price.id === SANDBOX_PRICES[plan][interval]) return { plan, interval };
    }
  }
  return null;
}

export function validatePrice(price: Stripe.Price, plan: HomePlan, interval: BillingInterval) {
  const first = HOME_PLAN_PRICES.child[interval].cents;
  const tiers = price.tiers;
  const matches = plan === "child"
    ? price.billing_scheme === "per_unit" && price.unit_amount === first
    : price.billing_scheme === "tiered" && price.tiers_mode === "graduated" &&
      tiers?.length === 2 && tiers[0].up_to === 1 && tiers[0].unit_amount === first &&
      tiers[1].up_to === null && tiers[1].unit_amount === EXTRA_CENTS[interval] &&
      tiers.every(t => !t.flat_amount && !Number(t.flat_amount_decimal) &&
        Number(t.unit_amount_decimal ?? t.unit_amount) === t.unit_amount);
  if (!matches || !price.active || price.currency !== "aud" || price.transform_quantity ||
      price.recurring?.interval !== interval || price.recurring.interval_count !== 1 ||
      price.recurring.usage_type !== "licensed") {
    throw new Error("Stripe price does not match the agreed RELIQ plan");
  }
}

export async function priceFor(stripe: Stripe, plan: HomePlan, interval: BillingInterval) {
  const price = await stripe.prices.retrieve(SANDBOX_PRICES[plan][interval], { expand: ["tiers"] });
  if (price.livemode || price.id !== SANDBOX_PRICES[plan][interval]) throw new Error("Expected sandbox price");
  validatePrice(price, plan, interval);
  return price;
}
