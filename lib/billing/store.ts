// What the billing code needs from the database. The live implementation
// (service-role RPCs) is in store-supabase.ts; tests use an in-memory one.
import type { BillingProvider, ProviderSubscriptionState } from "@/lib/billing/subscription-state";

export type EventClaim = "new" | "retry" | "duplicate";

export type HomeBillingAccount = {
  readonly accountId: string;
  readonly provider: BillingProvider | "manual" | null;
  readonly customerId: string | null;
  readonly subscriptionId: string | null;
  readonly status: string;
  readonly plan: string | null;
  readonly hasAccess: boolean;
  readonly trialUsed: boolean;
  readonly linkedChildren: number;
};

export type AppliedSubscription = ProviderSubscriptionState & { readonly parentUserId: string };

export interface BillingStore {
  tryPlanChange(parentId: string, token: string): Promise<boolean>;
  releasePlanChange(parentId: string, token: string): Promise<void>;
  claimEvent(provider: BillingProvider, eventId: string, eventType: string): Promise<EventClaim>;
  finishEvent(provider: BillingProvider, eventId: string, error: string | null): Promise<void>;
  findParent(provider: BillingProvider, customerId: string | null, subscriptionId: string | null): Promise<string | null>;
  applySubscription(state: AppliedSubscription): Promise<void>;
  /** Access off now. Returns the subscription that was revoked, if any. */
  revokeSubscription(provider: BillingProvider, customerId: string, subscriptionId: string, reason: string): Promise<string | null>;
  getAccount(parentUserId: string): Promise<HomeBillingAccount>;
  setCustomer(parentUserId: string, provider: BillingProvider, customerId: string): Promise<void>;
}
