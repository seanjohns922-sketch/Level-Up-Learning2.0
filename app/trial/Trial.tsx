"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { PlanChooser } from "@/components/parent/ParentBilling";
import { ADULT_CARD, ADULT_ERROR, ADULT_PRIMARY_BUTTON } from "@/components/parent/adult-styles";
import { supabase } from "@/lib/supabase";

async function request(action: string, fields: Record<string, unknown>, token?: string) {
  const response = await fetch("/api/billing/trial", {
    method: "POST", headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) },
    body: JSON.stringify({ action, ...fields }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Please try again.");
  return data;
}

export default function Trial({ id }: { id: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [setup, setSetup] = useState<{ email: string; label: string }>();
  const [signedIn, setSignedIn] = useState("");
  const [existing, setExisting] = useState(false);
  const [saved, setSaved] = useState(false);
  const verified = setup && setup.email === signedIn;
  useEffect(() => {
    if (!id) return;
    let active = true;
    void request("review", { id }).then(data => { if (active) setSetup(data); })
      .catch(err => { if (active) setError(err.message); });
    const { data } = supabase.auth.onAuthStateChange((_, session) => {
      const user = session?.user;
      setSignedIn(user?.email_confirmed_at ? user.email?.toLowerCase() ?? "" : "");
      setExisting(Boolean(user?.user_metadata?.display_name));
    });
    return () => { active = false; data.subscription.unsubscribe(); };
  }, [id]);

  async function run(task: () => Promise<void>) {
    setBusy(true);
    setError("");
    setNotice("");
    try { await task(); } catch (err) {
      setError(err instanceof Error ? err.message : "Please try again.");
    } finally { setBusy(false); }
  }

  async function finish(form: FormData) {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session || session.user.email?.toLowerCase() !== setup?.email) throw new Error("Reopen the link from your email.");
    if (!existing && !saved) {
      const name = String(form.get("name") ?? "").trim();
      if (!name) throw new Error("Enter your name.");
      const [first, ...last] = name.split(/\s+/);
      const { error } = await supabase.auth.updateUser({
        password: String(form.get("password")),
        data: { first_name: first, last_name: last.join(" "), display_name: name },
      });
      if (error) throw error;
      setSaved(true);
    }
    const { data } = await supabase.auth.getSession();
    await request("activate", { id }, data.session?.access_token);
    window.location.replace("/parent/add-child");
  }

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-12 text-[#121314]">
      <section className={ADULT_CARD + " mx-auto max-w-xl shadow-sm"}>
        <p className="mb-6 flex items-center justify-between font-black">RELIQ HOME
          <span className="rounded-full bg-lime-100 px-3 py-1 text-xs">Sandbox · Test cards only</span>
        </p>
        <h1 className="mb-3 text-3xl font-black">{!id ? "Choose your 7-day free trial" : verified ? "Welcome to RELIQ" : "Finish setting up your account"}</h1>
        {!id ? <>
          <p>A$0 today. Enter your email and card at Stripe, then come back to set up your family.</p>
          <fieldset disabled={busy}>
            <PlanChooser billing={{ linkedChildren: 0, trialUsed: false }} busy={busy}
              onStart={(plan, interval, quantity) => void run(async () => {
                const { url } = await request("begin", { plan, interval, quantity });
                window.location.assign(url);
              })} />
          </fieldset>
        </> : setup ? <>
          <p className="mb-3 font-semibold">{setup.label} after 7 days free</p>
          <p className="break-all">{setup.email}</p>
          {!verified ? <>
            <p className="my-4">Open the link in your email to confirm this address and continue. Your trial starts when you finish setup. No payment has been taken.</p>
            <button type="button" disabled={busy} className="font-bold underline" onClick={() => void run(async () => {
              await request("resend", { id });
              setNotice("Check your inbox for a fresh link.");
            })}>Resend verification link</button>
          </> : (
            <form className="mt-4 grid gap-4" onSubmit={event => {
              event.preventDefault();
              const fields = new FormData(event.currentTarget);
              void run(() => finish(fields));
            }}>
              {!existing && !saved && <>
                <label>Your name<input name="name" required maxLength={100} autoComplete="name" className="mt-1 block w-full rounded-lg border p-3" /></label>
                <label>Create a password<input name="password" type="password" minLength={8} required autoComplete="new-password" className="mt-1 block w-full rounded-lg border p-3" /></label>
              </>}
              <p>Your card will be charged automatically after the trial unless you cancel before it ends.</p>
              <button disabled={busy} className={ADULT_PRIMARY_BUTTON}>{busy ? "Setting up…" : "Start my trial and add children"}</button>
            </form>
          )}
        </> : !error && <p>Checking your card setup…</p>}
        {notice && <p role="status">{notice}</p>}
        {error && <p role="alert" className={ADULT_ERROR + " mt-4"}>{error}</p>}
        <div className="mt-6 flex flex-wrap gap-5 text-sm font-bold underline">
          {id && <Link href="/trial">Start again</Link>}
          <Link href={verified ? "/parent" : "/login?as=parent"}>{verified ? "Parent dashboard" : "Already have an account? Sign in"}</Link>
        </div>
      </section>
    </main>
  );
}
