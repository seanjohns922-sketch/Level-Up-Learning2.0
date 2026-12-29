import type { reconcileStripeSubscriptions } from "@/lib/billing/stripe-webhook";

type Totals = Awaited<ReturnType<typeof reconcileStripeSubscriptions>>;

async function alertOperator(message: string) {
  console.error("RELIQ billing recovery:", message);
  if (process.env.VERCEL_ENV !== "production") return;
  const key = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim();
  if (!key || !from) throw new Error("Missing mail configuration");
  const result = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
    body: JSON.stringify({
      from, to: ["sean@brightupeducation.com.au"],
      subject: "RELIQ billing recovery needs attention",
      text: message + "\nCheck /api/billing/reconcile in Vercel logs and compare affected subscriptions in Stripe before retrying.",
    }),
    signal: AbortSignal.timeout(8000),
  });
  if (!result.ok) throw new Error("Mail rejected");
}

export async function monitorRecovery(run: () => Promise<Totals>, notify = alertOperator) {
  let totals: Totals | undefined;
  try {
    totals = await run();
  } catch {
    // Never include exceptions, credentials or Stripe identifiers in the alert.
  }
  if (totals && !totals.failed && !totals.duplicateCustomers.length) {
    return { status: 200, body: totals };
  }
  const message = totals
    ? `Checked ${totals.checked} subscriptions. Failed updates: ${totals.failed}. Customers with multiple current subscriptions: ${totals.duplicateCustomers.length}.`
    : "The subscription scan stopped before completion. Some accounts may be out of sync.";
  try {
    await notify(message);
  } catch {
    console.error("RELIQ billing recovery alert could not be sent");
  }
  return { status: 500, body: totals ?? { error: "Subscription scan failed" } };
}
