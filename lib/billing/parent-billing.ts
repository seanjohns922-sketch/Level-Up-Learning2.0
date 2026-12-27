// The family billing summary a parent sees (get_my_home_billing), shared by the
// parent dashboard and the server routes.
import { HOME_PLAN_NAMES, isBillingInterval, isHomePlan, type BillingInterval, type HomePlan } from "@/lib/billing/plans";

export type HomeBillingStatus = "none" | "trialing" | "active" | "past_due" | "ended" | "revoked";

export type ParentHomeBilling = {
  readonly status: HomeBillingStatus;
  readonly provider: string | null;
  readonly plan: HomePlan | null;
  readonly scheduledQuantity: number | null;
  readonly scheduledPlan: HomePlan | null;
  readonly interval: BillingInterval | null;
  readonly hasAccess: boolean;
  readonly accessUntil: string | null;
  readonly cancelAtPeriodEnd: boolean;
  readonly trialEndsAt: string | null;
  readonly trialUsed: boolean;
  readonly hasCustomer: boolean;
  readonly childLimit: number;
  readonly keepStudentId: string | null;
  readonly coveredStudentIds: readonly string[];
  readonly linkedChildren: number;
};

const STATUSES: readonly HomeBillingStatus[] = ["none", "trialing", "active", "past_due", "ended", "revoked"];

export function parseParentHomeBilling(value: unknown): ParentHomeBilling {
  const row = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  const text = (key: string) => (typeof row[key] === "string" ? (row[key] as string) : null);
  const status = STATUSES.find((candidate) => candidate === row.status) ?? "none";
  return {
    status,
    provider: text("provider"),
    plan: isHomePlan(row.plan) ? row.plan : null,
    scheduledQuantity: typeof row.scheduledQuantity === "number" ? row.scheduledQuantity : null,
    scheduledPlan: isHomePlan(row.scheduledPlan) ? row.scheduledPlan : null,
    interval: isBillingInterval(row.interval) ? row.interval : null,
    hasAccess: row.hasAccess === true,
    accessUntil: text("accessUntil"),
    cancelAtPeriodEnd: row.cancelAtPeriodEnd === true,
    trialEndsAt: text("trialEndsAt"),
    trialUsed: row.trialUsed === true,
    hasCustomer: row.hasCustomer === true,
    childLimit: typeof row.childLimit === "number" ? row.childLimit : 0,
    keepStudentId: text("keepStudentId"),
    coveredStudentIds: Array.isArray(row.coveredStudentIds)
      ? row.coveredStudentIds.filter((id): id is string => typeof id === "string")
      : [],
    linkedChildren: typeof row.linkedChildren === "number" ? row.linkedChildren : 0,
  };
}

export function childAccessLabel(status: string | null) {
  if (status === "trial") return "Free Trial";
  if (status === "complimentary") return "Free Access";
  return "Active";
}

export function licenceUsage(billing: ParentHomeBilling) {
  const total = billing.childLimit;
  // Linked pupils can also have school access or be outside this plan.
  return `${billing.coveredStudentIds.length} of ${total} ${total === 1 ? "licence" : "licences"} used`;
}

/** One short line for the billing card, e.g. "Free trial until 13 Dec". */
export function billingStatusLine(billing: ParentHomeBilling, now = new Date()) {
  const date = (iso: string | null) =>
    iso ? new Date(iso).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: new Date(iso).getFullYear() === now.getFullYear() ? undefined : "numeric" }) : "";
  switch (billing.status) {
    case "trialing":
      if (!billing.cancelAtPeriodEnd && billing.scheduledQuantity) return `Free trial until ${date(billing.trialEndsAt)}, then ${billing.scheduledQuantity} licence(s)`;
      return billing.cancelAtPeriodEnd ? `Free trial ends ${date(billing.trialEndsAt)}. Your plan won't start.` : `Free trial until ${date(billing.trialEndsAt)}`;
    case "active":
      if (billing.cancelAtPeriodEnd) return `Cancelled. Access until ${date(billing.accessUntil)}`;
      if (billing.scheduledQuantity) return `Changes to ${billing.scheduledQuantity} licence(s) on ${date(billing.accessUntil)}`;
      if (billing.scheduledPlan && billing.scheduledPlan !== billing.plan) return `Changes to ${HOME_PLAN_NAMES[billing.scheduledPlan]} on ${date(billing.accessUntil)}`;
      return `Renews ${date(billing.accessUntil)}`;
    case "past_due":
      return billing.hasAccess ? `Payment failed. Update your card before access ends on ${date(billing.accessUntil)}.` : "Payment failed. Update your card in Manage billing to restore access.";
    case "ended":
      return "Your plan has ended. Your children's progress is saved.";
    case "revoked":
      return "This plan was refunded. Start a new plan to switch access back on.";
    default:
      return "No plan yet";
  }
}
