import { monitorRecovery } from "@/lib/billing/recovery-monitor";
import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { getStripe } from "@/lib/billing/stripe-client";
import { stripeGateway } from "@/lib/billing/stripe-gateway";
import { reconcileStripeSubscriptions } from "@/lib/billing/stripe-webhook";
import { supabaseBillingStore } from "@/lib/billing/store-supabase";
import { isHomeBillingEnabled } from "@/lib/billing/route-support";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

function authorised(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  const supplied = request.headers.get("authorization") ?? "";
  if (!secret) return false;
  const expected = Buffer.from(`Bearer ${secret}`);
  const actual = Buffer.from(supplied);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

/** Nightly (Vercel Cron): re-applies every RELIQ at Home subscription from Stripe. */
export async function GET(request: Request) {
  if (!authorised(request)) return NextResponse.json({ error: "Not allowed" }, { status: 401 });
  if (!isHomeBillingEnabled()) return NextResponse.json({ error: "Billing isn't switched on" }, { status: 503 });
  const { body, status } = await monitorRecovery(() =>
    reconcileStripeSubscriptions({ store: supabaseBillingStore, stripe: stripeGateway(getStripe()) })
  );
  return NextResponse.json(body, { status });
}
