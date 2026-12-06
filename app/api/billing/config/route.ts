import { NextResponse } from "next/server";
import { isHomeBillingEnabled } from "@/lib/billing/route-support";

export const dynamic = "force-dynamic";

/** Whether the parent dashboard should offer plans. Reveals nothing else. */
export function GET() {
  return NextResponse.json({ enabled: isHomeBillingEnabled() });
}
