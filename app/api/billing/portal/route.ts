import { createBillingPortal } from "@/lib/billing/home-plan-actions";
import { parentBillingRoute } from "@/lib/billing/route-support";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function POST(request: Request) {
  return parentBillingRoute(request, createBillingPortal);
}
