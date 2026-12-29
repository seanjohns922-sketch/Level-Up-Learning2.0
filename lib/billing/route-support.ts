// Server only: shared plumbing for the parent billing routes.
import { SUPABASE_PROJECT_REF } from "@/lib/supabase-config";
import { NextResponse } from "next/server";
import { billingErrorResponseBody, BillingError } from "@/lib/billing/billing-error";
import type { PlanActionContext } from "@/lib/billing/home-plan-actions";
import { requireParent } from "@/lib/billing/parent-session";
import { getStripe, billingEnvironmentAllowed, liveBilling } from "@/lib/billing/stripe-client";
import { isBillingStoreConfigured, supabaseBillingStore } from "@/lib/billing/store-supabase";

export function isBillingReceiverEnabled() {
  return billingEnvironmentAllowed(SUPABASE_PROJECT_REF) && isBillingStoreConfigured() &&
    Boolean(process.env.STRIPE_WEBHOOK_SECRET?.trim());
}

export function isHomeBillingEnabled() {
  return isBillingReceiverEnabled() && (!liveBilling() || process.env.RELIQ_HOME_LAUNCH === "true");
}

function appOrigin(request: Request) {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  return (configured || new URL(request.url).origin).replace(/\/$/, "");
}

export async function readJson(request: Request): Promise<Record<string, unknown>> {
  const body = await request.json().catch(() => null);
  return body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : {};
}

/** Runs a parent billing action and turns failures into safe JSON responses. */
export async function parentBillingRoute(request: Request, action: (context: PlanActionContext) => Promise<unknown>) {
  try {
    if (!isHomeBillingEnabled()) throw new BillingError(503, "Billing isn't switched on yet.");
    const parent = await requireParent(request);
    const result = await action({ stripe: getStripe(), store: supabaseBillingStore, parent, origin: appOrigin(request) });
    return NextResponse.json(result ?? { ok: true });
  } catch (error) {
    if (!(error instanceof BillingError)) console.error("Home billing action failed", error instanceof Error ? error.message : error);
    const { status, body } = billingErrorResponseBody(error);
    return NextResponse.json(body, { status });
  }
}
