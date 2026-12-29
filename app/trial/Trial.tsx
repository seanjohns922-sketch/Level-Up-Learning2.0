"use client";

import { ArrowRight, Check, Mail, ShieldCheck } from "lucide-react";
import ReliqAdultLogo from "@/components/brand/ReliqAdultLogo";
import Link from "next/link";
import { useEffect, useState } from "react";
import { PlanChooser } from "@/components/parent/ParentBilling";
import { ADULT_ERROR } from "@/components/parent/adult-styles";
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

export default function Trial({ id, sandbox }: { id: string; sandbox: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [method, setMethod] = useState("");
  const [seconds, setSeconds] = useState(0);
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

  useEffect(() => {
    if (!setup || verified) return;
    let active = true;
    let timer: number;
    async function send() {
      try {
        const result = await request("send", { id });
        if (!active) return;
        if (result.method === "pending") timer = window.setTimeout(send, 2500);
        else setMethod(result.method);
      } catch (err) {
        if (active) {
          setMethod("failed");
          setError(err instanceof Error ? err.message : "Email unavailable. Try again shortly.");
        }
      }
    }
    void send();
    return () => { active = false; window.clearTimeout(timer); };
  }, [id, setup, verified]);

  useEffect(() => {
    if (!seconds) return;
    const timer = window.setTimeout(() => setSeconds(seconds - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [seconds]);

  async function run(task: () => Promise<void>) {
    setBusy(true);
    setError("");

    try { await task(); } catch (err) {
      setError(err instanceof Error ? err.message : "Please try again.");
    } finally { setBusy(false); }
  }

  async function finish(form: FormData) {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session || session.user.email?.toLowerCase() !== setup?.email) throw new Error("Please verify your email again.");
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

  const step = !id ? 0 : verified ? 2 : 1;
  const button = "flex min-h-14 w-full cursor-pointer items-center justify-center gap-3 rounded-full bg-[#8ce600] px-4 py-3 font-black text-black shadow-[0_4px_0_#538900] hover:bg-[#a0f521] focus-visible:outline-offset-4 active:translate-y-1 active:shadow-none disabled:opacity-60";
  const input = "mt-2 w-full rounded-xl border border-slate-300 bg-white p-3.5 focus:outline-2 focus:outline-[#548000]";
  return (
    <main className="min-h-screen bg-[#f1f4ed] px-3 py-5 text-[#121314] sm:px-6 sm:py-12 lg:grid lg:place-items-center">
      <div className="mx-auto grid w-full max-w-5xl overflow-hidden rounded-[28px] bg-white shadow-[0_20px_70px_#162f161c] lg:grid-cols-[39%_61%]">
        <aside className="flex min-h-32 flex-col justify-between bg-[#15251b] bg-cover bg-center p-6 text-white lg:min-h-[620px] lg:p-9"
          style={{ backgroundImage: "linear-gradient(180deg,rgba(9,23,34,.65),rgba(13,29,19,.06) 42%,rgba(7,19,15,.93)),url('/images/central-valley-stylised/section-1.webp')" }}>
          <div className="flex items-center justify-between">
            <ReliqAdultLogo className="w-32 lg:w-40" />
            {sandbox && <span className="rounded-full bg-black/60 px-3 py-1 text-xs font-bold">Sandbox</span>}
          </div>
          <div>
            <p className="hidden text-xs font-black uppercase tracking-[.22em] text-[#acff33] lg:block">RELIQ Home</p>
            <p className="mt-3 hidden text-4xl font-black leading-tight lg:block">Your family’s adventure starts here.</p>
            <p className="mt-4 flex items-center gap-2 text-sm font-semibold"><ShieldCheck className="size-5 text-[#acff33]" />{setup ? "Card saved · A$0 charged" : sandbox ? "Test cards only · A$0 today" : "Secure checkout · A$0 today"}</p>
          </div>
        </aside>
        <section className="my-auto min-w-0 p-5 sm:p-10 lg:p-12">
          <ol className="mb-8 flex items-center justify-between gap-1 text-[11px] font-bold sm:gap-2 sm:text-sm" aria-label="Trial setup">
            {["Plan", "Email", "Account", "Children"].map((name, i) => (
              <li key={name} aria-current={i === step ? "step" : undefined} className={`flex flex-col items-center gap-1.5 sm:flex-row ${i > step ? "text-slate-500" : ""} ${i < 3 ? "sm:grow after:hidden after:h-px after:grow after:bg-slate-200 sm:after:block" : ""}`}>
                <span className={`grid size-6 place-items-center rounded-full ${i < step ? "bg-[#8ce600]" : i === step ? "bg-black text-white" : "bg-slate-100"}`}>
                  {i < step ? <Check className="size-4" strokeWidth={3} /> : i + 1}
                </span>{name}
              </li>
            ))}
          </ol>
          {setup && !verified && <div className="mb-4 grid size-14 place-items-center rounded-2xl bg-[#eaffca]"><Mail className="size-7" /></div>}
          <h1 className="mb-3 text-3xl font-black leading-tight tracking-tight sm:text-4xl">{!id ? "Choose your plan" : verified ? "Welcome to RELIQ" : !setup ? "Checking your setup" : method === "failed" ? "Let’s try that again" : "Verify your email"}</h1>
          {!id ? <>
            <p>Enjoy 7 days free. Save your card with Stripe, then set up your parent account.</p>
            <fieldset disabled={busy}>
              <PlanChooser billing={{ linkedChildren: 0, trialUsed: false }} busy={busy}
                onStart={(plan, interval, quantity) => void run(async () => {
                  const { url } = await request("begin", { plan, interval, quantity });
                  window.location.assign(url);
                })} />
            </fieldset>
          </> : setup ? <>
            {!verified ? <>
              <p aria-live="polite" className="text-slate-600">{method === "link" ? "Open the verification link sent to" : method === "code" ? "Enter the code sent to" : method === "failed" ? "Your checkout email" : "Requesting verification for"}</p>
              <p className="mt-1 break-all text-lg font-bold">{setup.email}</p>
              {method === "code" && <form className="mt-5 space-y-4" onSubmit={event => {
                event.preventDefault();
                const token = String(new FormData(event.currentTarget).get("code")).trim();
                void run(async () => {
                  const { error } = await supabase.auth.verifyOtp({ type: "email", email: setup.email, token });
                  if (error) throw new Error("That code didn’t work. Check the latest email or request a new code.");
                });
              }}>
                <label className="block font-bold">Verification code
                  <input className={input + " text-center font-mono text-xl tracking-[.22em]"} name="code" required inputMode="numeric" pattern="[0-9]{6,10}" maxLength={10} autoComplete="one-time-code" />
                </label>
                <button type="submit" className={button} disabled={busy}>{busy ? "Checking…" : "Verify and continue"} <ArrowRight className="size-5" /></button>
              </form>}
              {method && <div className="mt-5 text-sm text-slate-600">
                {method !== "failed" && <p className="mb-1">Can’t find it? Check your junk folder.</p>}
                <button type="button" disabled={busy || seconds > 0} className="min-h-11 cursor-pointer rounded-full border border-slate-300 px-5 font-bold text-black hover:bg-lime-50 disabled:opacity-60" onClick={() => void run(async () => {
                  const result = await request("resend", { id });
                  if (result.method === "pending") throw new Error("Your email is being prepared. Please wait a moment.");
                  setMethod(result.method);
                  setSeconds(60);
                })}>{seconds ? `Resend in ${seconds}s` : method === "failed" ? "Try sending again" : "Resend email"}</button>
              </div>}
            </> : (
              <form className="grid gap-5" onSubmit={event => {
                event.preventDefault();
                const fields = new FormData(event.currentTarget);
                void run(() => finish(fields));
              }}>
                <p className="break-all font-semibold">{setup.email}</p>
                {!existing && !saved && <>
                  <label>Your name<input name="name" required maxLength={100} autoComplete="name" className={input} /></label>
                  <label>Create a password<input name="password" type="password" minLength={8} required autoComplete="new-password" className={input} placeholder="At least 8 characters" /></label>
                </>}
                <p>Your card will be charged automatically after the trial unless you cancel before it ends.</p>
                <button disabled={busy} className={button}>{busy ? "Setting up…" : "Start my trial and add children"}</button>
              </form>
            )}
            <div className="mt-6 rounded-2xl bg-[#f3f7ed] p-4 text-sm">
              <p className="font-bold">7 days free, then {setup.label.split(" · ")[1]}</p>
              <p className="mt-1 text-slate-600">{setup.label.split(" · ")[0]} · Trial starts after account setup.</p>
            </div>
          </> : !error && <p>Please wait while we check your Stripe details.</p>}
          {error && <p role="alert" className={ADULT_ERROR + " mt-4"}>{error}</p>}
          <div className="mt-6 flex flex-wrap justify-between gap-4 text-sm font-bold underline underline-offset-4">
            {id && <Link href="/trial">Start again</Link>}
            <Link href={verified ? "/parent" : "/login?as=parent"}>{verified ? "Parent dashboard" : "Already have an account? Sign in"}</Link>
          </div>
        </section>
      </div>
    </main>
  );
}
