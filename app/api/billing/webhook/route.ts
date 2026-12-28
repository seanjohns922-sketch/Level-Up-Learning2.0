import { sendSetupLink } from "@/lib/billing/trial-email";
import { NextResponse } from "next/server";
import { getStripe, getWebhookSecret } from "@/lib/billing/stripe-client";
import { stripeGateway } from "@/lib/billing/stripe-gateway";
import { processStripeWebhook } from "@/lib/billing/stripe-webhook";
import { supabaseBillingStore } from "@/lib/billing/store-supabase";
import { isBillingReceiverEnabled } from "@/lib/billing/route-support";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!isBillingReceiverEnabled() || !process.env.STRIPE_WEBHOOK_SECRET?.trim()) {
    console.warn("Stripe webhook unavailable: billing configuration");
    return NextResponse.json({ received: false, error: "Billing isn't switched on" }, { status: 503 });
  }
  // The signature covers the exact bytes Stripe sent, so read the raw body.
  const rawBody = await request.text();
  const result = await processStripeWebhook(
    { rawBody, signature: request.headers.get("stripe-signature"), secret: getWebhookSecret() },
    { sendSetupLink, store: supabaseBillingStore, stripe: stripeGateway(getStripe()) },
  );
  // Only fixed result labels, never the request, credentials or customer details.
  if (result.status === 400) console.warn("Stripe webhook rejected", result.body.error);
  if (result.status >= 500) console.error("Stripe webhook failed", result.body.error);
  return NextResponse.json(result.body, { status: result.status });
}
