// Server only: the service-role key never reaches the browser. The billing_*
// functions are granted to service_role alone.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "@/lib/supabase-config";
import type { BillingStore, EventClaim, HomeBillingAccount } from "@/lib/billing/store";

let client: SupabaseClient | null = null;

export function isBillingStoreConfigured() {
  return Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY?.trim());
}

export function serviceClient() {
  if (typeof window !== "undefined") throw new Error("The billing store is server only");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!key) throw new Error("SUPABASE_SERVICE_ROLE_KEY is not set");
  client ??= createClient(SUPABASE_URL, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return client;
}

async function rpc<T>(name: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await serviceClient().rpc(name, args);
  if (error) throw new Error(`${name}: ${error.message}`);
  return data as T;
}

export const supabaseBillingStore: BillingStore = {
  tryPlanChange: (parentId, token) =>
    rpc<boolean>("billing_try_plan_change", { p_parent: parentId, p_token: token }),
  releasePlanChange: (parentId, token) =>
    rpc<void>("billing_release_plan_change", { p_parent: parentId, p_token: token }),
  claimEvent: (provider, eventId, eventType) =>
    rpc<EventClaim>("billing_claim_event", { p_provider: provider, p_event_id: eventId, p_event_type: eventType }),
  finishEvent: async (provider, eventId, error) => {
    await rpc("billing_finish_event", { p_provider: provider, p_event_id: eventId, p_error: error });
  },
  findParent: (provider, customerId, subscriptionId) =>
    rpc<string | null>("billing_find_parent", { p_provider: provider, p_customer_id: customerId, p_subscription_id: subscriptionId }),
  applySubscription: async (state) => {
    await rpc("billing_apply_subscription", {
      p_parent_user_id: state.parentUserId,
      p_provider: state.provider,
      p_customer_id: state.customerId,
      p_subscription_id: state.subscriptionId,
      p_plan: state.plan,
      p_quantity: state.quantity,
      p_scheduled_quantity: state.scheduledQuantity,
      p_interval: state.interval,
      p_status: state.status,
      p_access_until: state.accessUntil,
      p_cancel_at_period_end: state.cancelAtPeriodEnd,
      p_trial_ends_at: state.trialEndsAt,
      p_trial_started: state.trialStarted,
      p_scheduled_plan: state.scheduledPlan,
    });
  },
  revokeSubscription: (provider, customerId, subscriptionId, reason) =>
    rpc<string | null>("billing_revoke_subscription", { p_provider: provider, p_customer_id: customerId, p_subscription_id: subscriptionId, p_reason: reason }),
  getAccount: (parentUserId) => rpc<HomeBillingAccount>("billing_get_account", { p_parent_user_id: parentUserId }),
  setCustomer: async (parentUserId, provider, customerId) => {
    await rpc("billing_set_customer", { p_parent_user_id: parentUserId, p_provider: provider, p_customer_id: customerId });
  },
};
