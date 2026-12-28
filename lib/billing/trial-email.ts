import { createHash } from "node:crypto";
import { verificationEmail } from "@/lib/billing/trial-template";
import { serviceClient } from "@/lib/billing/store-supabase";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "@/lib/supabase-config";
import { BillingError } from "@/lib/billing/billing-error";
import { getStripe, liveBilling } from "@/lib/billing/stripe-client";
import { readSetup } from "@/lib/billing/trial";

// Use the stable branch alias, never a user-supplied Host or redirect URL.
export function trialOrigin() {
  if (liveBilling()) return "https://app.reliq.au";
  return process.env.VERCEL_BRANCH_URL ? "https://" + process.env.VERCEL_BRANCH_URL :
    "https://level-up-learning-app-git-home-stripe-6a609a-level-up-learning.vercel.app";
}

const digest = (value: string) => createHash("sha256").update(value).digest("hex");
const unavailable = () => new BillingError(503, "We couldn’t send your email. Your card setup is saved. Please try again shortly.");

async function deliver(email: string, id: string) {
  const key = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim();
  if (key && from) {
    const { data, error } = await serviceClient().auth.admin.generateLink({
      type: "magiclink", email, options: { data: { role: "parent" } },
    });
    if (error) throw unavailable();
    const content = verificationEmail(trialOrigin(), id, data.properties.email_otp);
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST", headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [email], ...content }), signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) {
      console.error("Trial verification delivery rejected", response.status);
      throw unavailable();
    }
    return "code";
  }
  // Older sandbox deployments may only have the Supabase email service.
  const auth = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  }).auth;
  const { error } = await auth.signInWithOtp({ email, options: {
    data: { role: "parent" }, emailRedirectTo: trialOrigin() + "/trial?session_id=" + id,
  } });
  if (error?.status === 429) throw new BillingError(429, "The email service has reached its sending limit. Your card setup is saved. Please try again in an hour.");
  if (error) throw unavailable();
  return "link";
}

export async function requestTrialMail(id: string, email: string, resend = false) {
  const db = serviceClient();
  const hash = digest(id);
  const { data, error } = await db.rpc("claim_home_trial_mail", {
    p_session: hash, p_recipient: digest(email), p_resend: resend,
  });
  if (error) throw unavailable();
  if (data === "wait") throw new BillingError(429, "Please wait a minute before requesting another email.");
  if (data === "pending" || data === "code" || data === "link") return data;
  if (data !== "send") throw unavailable();
  let method: "code" | "link";
  try {
    method = await deliver(email, id);
  } catch (err) {
    await db.from("home_trial_mail").update({ state: "failed" }).eq("session_hash", hash);
    throw err instanceof BillingError ? err : unavailable();
  }
  const result = await db.from("home_trial_mail").update({ state: "sent", method }).eq("session_hash", hash);
  if (result.error) throw unavailable();
  return method;
}

export async function sendSetupLink(id: string) {
  const { email } = await readSetup(getStripe(), id);
  await requestTrialMail(id, email);
}
