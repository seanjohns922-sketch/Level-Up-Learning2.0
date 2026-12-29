import { createHomeCheckout } from "@/lib/billing/home-plan-actions";
import { isBillingInterval, isHomePlan } from "@/lib/billing/plans";
import { BillingError } from "@/lib/billing/billing-error";
import { parentBillingRoute, readJson } from "@/lib/billing/route-support";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const maxDuration = 120;

export async function POST(request: Request) {
  const body = await readJson(request);
  return parentBillingRoute(request, (context) => {
    if (!isHomePlan(body.plan) || !isBillingInterval(body.interval)) throw new BillingError(400, "Choose a plan.");
    return createHomeCheckout(context, body.plan, body.interval, body.quantity);
  });
}
