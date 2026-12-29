import {
  cancelScheduledDowngrade,
  previewFamilyUpgrade,
  scheduleChildDowngrade,
  upgradeToFamily,
} from "@/lib/billing/home-plan-actions";
import { BillingError } from "@/lib/billing/billing-error";
import { parentBillingRoute, readJson } from "@/lib/billing/route-support";

export const maxDuration = 120;
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = await readJson(request);
  return parentBillingRoute(request, async (context) => {
    switch (body.action) {
      case "preview-upgrade":
        return previewFamilyUpgrade(context, body.quantity);
      case "upgrade":
        await upgradeToFamily(context, typeof body.prorationDate === "number" ? body.prorationDate : null, body.quantity, body.chargeTodayCents);
        return { ok: true };
      case "downgrade":
        await scheduleChildDowngrade(context, body.quantity, body.keepStudentIds);
        return { ok: true };
      case "cancel-downgrade":
        await cancelScheduledDowngrade(context);
        return { ok: true };
      default:
        throw new BillingError(400, "Unknown plan change.");
    }
  });
}
