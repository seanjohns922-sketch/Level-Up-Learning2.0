import { NextResponse } from "next/server";
import { endHomeBillingForDeletion } from "@/lib/billing/account-deletion";
import { BillingError } from "@/lib/billing/billing-error";
import { parentRpc, requireAdult } from "@/lib/billing/parent-session";
import { isHomeBillingEnabled, readJson } from "@/lib/billing/route-support";
import { supabaseBillingStore } from "@/lib/billing/store-supabase";
import { getStripe } from "@/lib/billing/stripe-client";
import { stripeGateway } from "@/lib/billing/stripe-gateway";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CONFIRM_WORD = "DELETE";

/**
 * Deletes the signed-in parent's account (delete_my_parent_account), after cancelling any
 * RELIQ at Home plan they pay for. Checks first, so a mistyped word or a staff account
 * never cancels a plan without deleting.
 */
export async function POST(request: Request) {
  try {
    const { user, accessToken } = await requireAdult(request);
    const confirmation = String((await readJson(request)).confirmation ?? "").trim().toUpperCase();
    if (confirmation !== CONFIRM_WORD) throw new BillingError(400, `Type ${CONFIRM_WORD} to confirm.`);
    const preview = await parentRpc<{ staff?: boolean }>(accessToken, "get_my_account_deletion_preview");
    if (preview?.staff) throw new BillingError(403, "This account is used at a school, so your school removes it.");

    if (isHomeBillingEnabled()) {
      await endHomeBillingForDeletion(user.id, { store: supabaseBillingStore, stripe: stripeGateway(getStripe()) });
    }
    return NextResponse.json(await parentRpc(accessToken, "delete_my_parent_account", { p_confirmation: confirmation }));
  } catch (error) {
    if (error instanceof BillingError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("Account deletion failed", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Your account couldn't be deleted." }, { status: 500 });
  }
}
