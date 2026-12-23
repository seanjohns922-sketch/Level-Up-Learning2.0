import { isHomeBillingEnabled } from "@/lib/billing/route-support";
import { trialOrigin } from "@/lib/billing/trial-email";
import { verificationEmail } from "@/lib/billing/trial-template";

export const dynamic = "force-dynamic";

// Render the actual mail template with fixed sample data only. No auth or send.
export function GET() {
  if (!isHomeBillingEnabled()) return new Response(null, { status: 404 });
  const origin = trialOrigin();
  const sample = verificationEmail(origin, "cs_test_sample", "123456");
  const delivery = process.env.RESEND_API_KEY?.trim() && process.env.EMAIL_FROM?.trim()
    ? "Resend settings detected" : "Resend settings missing · using default email links";
  const html = sample.html.replace("<body ", '<head><meta name="viewport" content="width=device-width, initial-scale=1"><title>RELIQ Home email preview</title></head><body ')
    .replace("<table ", '<p style="text-align:center;font:14px Arial">Sample only · ' + delivery + '</p><table ')
    .replace("/trial?session_id=cs_test_sample", "/trial");
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex", "Content-Security-Policy": "default-src 'none'; img-src https:; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'" } });
}
