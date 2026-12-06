// RELIQ at Home plans. Prices are totals (any GST included) and must match the
// Stripe prices with these lookup keys. Quantity is always 1: the Family plan is a
// flat price for 2 to 5 children.

export type HomePlan = "child" | "family";
export type BillingInterval = "month" | "year";

export const HOME_PLAN_CHILD_LIMIT: Readonly<Record<HomePlan, number>> = { child: 1, family: 5 };

export const HOME_TRIAL_DAYS = 7;

type PlanPrice = { readonly lookupKey: string; readonly cents: number };

export const HOME_PLAN_PRICES: Readonly<Record<HomePlan, Readonly<Record<BillingInterval, PlanPrice>>>> = {
  child: {
    month: { lookupKey: "reliq_home_child_monthly", cents: 1250 },
    year: { lookupKey: "reliq_home_child_yearly", cents: 12900 },
  },
  family: {
    month: { lookupKey: "reliq_home_family_monthly", cents: 1500 },
    year: { lookupKey: "reliq_home_family_yearly", cents: 14900 },
  },
};

export const HOME_PLAN_NAMES: Readonly<Record<HomePlan, string>> = { child: "1 Child", family: "Family" };

export function isHomePlan(value: unknown): value is HomePlan {
  return value === "child" || value === "family";
}

export function isBillingInterval(value: unknown): value is BillingInterval {
  return value === "month" || value === "year";
}

export function lookupKeyFor(plan: HomePlan, interval: BillingInterval) {
  return HOME_PLAN_PRICES[plan][interval].lookupKey;
}

/** The plan and interval a Stripe price lookup key stands for, or null if it isn't one of ours. */
export function planForLookupKey(lookupKey: string | null | undefined): { plan: HomePlan; interval: BillingInterval } | null {
  for (const plan of Object.keys(HOME_PLAN_PRICES) as HomePlan[]) {
    for (const interval of Object.keys(HOME_PLAN_PRICES[plan]) as BillingInterval[]) {
      if (HOME_PLAN_PRICES[plan][interval].lookupKey === lookupKey) return { plan, interval };
    }
  }
  return null;
}

export function formatAud(cents: number) {
  return `$${(cents / 100).toFixed(cents % 100 === 0 ? 0 : 2)}`;
}

export function planPriceLabel(plan: HomePlan, interval: BillingInterval) {
  return `${formatAud(HOME_PLAN_PRICES[plan][interval].cents)}/${interval}`;
}
