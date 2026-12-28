import { notFound } from "next/navigation";
import { liveBilling } from "@/lib/billing/stripe-client";
import { isHomeBillingEnabled } from "@/lib/billing/route-support";
import Trial from "./Trial";

export const dynamic = "force-dynamic";
export const metadata = { title: "Start your free trial | RELIQ Home", robots: { index: false }, referrer: "no-referrer" as const };

export default async function TrialPage({ searchParams }: { searchParams: Promise<{ session_id?: string }> }) {
  if (!isHomeBillingEnabled()) notFound();
  const { session_id } = await searchParams;
  return <Trial sandbox={!liveBilling()} id={typeof session_id === "string" ? session_id : ""} />;
}
