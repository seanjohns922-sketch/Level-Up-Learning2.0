import { createClient } from "@supabase/supabase-js";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "@/lib/supabase-config";
import { BillingError } from "@/lib/billing/billing-error";
import { getStripe } from "@/lib/billing/stripe-client";
import { readSetup } from "@/lib/billing/trial";

// Use the stable branch alias, never a user-supplied Host or redirect URL.
export function trialOrigin() {
  return process.env.VERCEL_BRANCH_URL ? "https://" + process.env.VERCEL_BRANCH_URL :
    "https://level-up-learning-app-git-home-stripe-6a609a-level-up-learning.vercel.app";
}

export async function sendSetupLink(id: string) {
  const { email } = await readSetup(getStripe(), id);
  const auth = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  }).auth;
  const { error } = await auth.signInWithOtp({ email, options: {
    data: { role: "parent" }, emailRedirectTo: trialOrigin() + "/trial?session_id=" + id,
  } });
  if (error) throw new BillingError(error.status === 429 ? 429 : 503,
    "Unable to send another link. Check your inbox and spam folder, then try again in a minute.");
}
