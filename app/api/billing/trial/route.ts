import { NextResponse } from "next/server";
import { BillingError, billingErrorResponseBody } from "@/lib/billing/billing-error";
import { getStripe } from "@/lib/billing/stripe-client";
import { isHomeBillingEnabled, parentBillingRoute, readJson } from "@/lib/billing/route-support";
import { activateTrial, beginTrial, readSetup } from "@/lib/billing/trial";
import { requestTrialMail, trialOrigin } from "@/lib/billing/trial-email";

export const maxDuration = 120;

export async function POST(request: Request) {
  try {
    if (!isHomeBillingEnabled()) throw new BillingError(503, "Trials are unavailable here.");
    if (!request.headers.get("content-type")?.startsWith("application/json")) throw new BillingError(400, "Invalid request.");
    const body = await readJson(request);
    const stripe = getStripe();
    if (body.action === "begin") return NextResponse.json(await beginTrial(stripe, trialOrigin(), body));
    if ((body.action === "resend" || body.action === "send") && typeof body.id === "string") {
      const { email } = await readSetup(stripe, body.id);
      return NextResponse.json({ method: await requestTrialMail(body.id, email, body.action === "resend") });
    }
    if (body.action === "activate") return parentBillingRoute(request, async context =>
      activateTrial(context, await readSetup(stripe, body.id)));
    if (body.action === "review") {
      const { email, label } = await readSetup(stripe, body.id);
      return NextResponse.json({ email, label }, { headers: { "Cache-Control": "no-store" } });
    }
    throw new BillingError(400, "Invalid action.");
  } catch (error) {
    const { body, status } = billingErrorResponseBody(error);
    return NextResponse.json(body, { status });
  }
}
