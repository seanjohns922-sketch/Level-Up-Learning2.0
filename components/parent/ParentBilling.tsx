"use client";

import { useCallback, useEffect, useState } from "react";
import { CreditCard } from "lucide-react";
import { supabase } from "@/lib/supabase";
import {
  HOME_PLAN_NAMES,
  HOME_TRIAL_DAYS,
  formatAud,
  planPriceLabel,
  type BillingInterval,
  type HomePlan,
} from "@/lib/billing/plans";
import { billingStatusLine, parseParentHomeBilling, type ParentHomeBilling } from "@/lib/billing/parent-billing";
import { ADULT_CARD, ADULT_ERROR, ADULT_PRIMARY_BUTTON, ADULT_SECONDARY_BUTTON } from "@/components/parent/adult-styles";

type BillingChild = { readonly studentId: string; readonly firstName: string };

/** Calls a parent billing route with the parent's own sign-in. */
async function billingRequest<T>(path: string, body: Record<string, unknown> = {}): Promise<T> {
  const { data } = await supabase.auth.getSession();
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.session?.access_token ?? ""}` },
    body: JSON.stringify(body),
  });
  const result = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) throw new Error(result.error ?? "Billing is unavailable right now. Please try again shortly.");
  return result;
}

async function openStripePage(path: string, body: Record<string, unknown> = {}) {
  const { url } = await billingRequest<{ url: string }>(path, body);
  window.location.assign(url);
}

function useHomeBilling() {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [billing, setBilling] = useState<ParentHomeBilling | null>(null);

  const load = useCallback(async () => {
    const config = await fetch("/api/billing/config", { cache: "no-store" }).then((response) => response.json()).catch(() => null);
    const on = config?.enabled === true;
    setEnabled(on);
    if (!on) return null;
    const { data, error } = await supabase.rpc("get_my_home_billing");
    const loaded = error ? null : parseParentHomeBilling(data);
    setBilling(loaded);
    return loaded;
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  return { enabled, billing, reload: load };
}

/** The RELIQ at Home card on Parent Home: plan, status, renewal and Manage billing. */
export default function ParentBilling({ childList, onChanged }: { childList: readonly BillingChild[]; onChanged: () => Promise<void> }) {
  const { enabled, billing, reload } = useHomeBilling();
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [panel, setPanel] = useState<"upgrade" | "downgrade" | null>(null);

  // Back from Stripe Checkout: the webhook may take a few seconds to arrive.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const result = params.get("billing");
    if (!result) return;
    window.history.replaceState(null, "", window.location.pathname);
    let live = true;
    const wait = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));
    void (async () => {
      await wait(0);
      if (result === "cancelled") {
        if (live) setNotice("No plan was started.");
        return;
      }
      if (result !== "started" || !live) return;
      setNotice("Thanks! Your plan is being set up. This takes a few seconds.");
      for (const delay of [2000, 4000, 8000, 15000]) {
        await wait(delay);
        if (!live) return;
        const loaded = await reload();
        if (loaded?.hasAccess) {
          setNotice("Your plan is on. Your children can sign in at home.");
          await onChanged();
          return;
        }
      }
    })();
    return () => { live = false; };
  }, [reload, onChanged]);

  if (!enabled || !billing) return null;

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Something went wrong. Please try again.");
    }
    setBusy(false);
  }

  async function changed() {
    setPanel(null);
    await reload();
    await onChanged();
  }

  const current = billing.hasAccess && billing.plan;
  const manageable = billing.hasCustomer && billing.provider === "stripe";

  return (
    <section id="billing" aria-labelledby="billing-title" className={ADULT_CARD}>
      <div className="flex flex-wrap items-start gap-4">
        <CreditCard className="h-8 w-8 shrink-0 text-[#121314]" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <h2 id="billing-title" className="font-display text-lg font-black uppercase tracking-wide">RELIQ at Home</h2>
          {current ? (
            <p className="mt-1 font-bold text-[#121314]">
              {HOME_PLAN_NAMES[billing.plan!]} plan{billing.interval ? ` · ${planPriceLabel(billing.plan!, billing.interval)}` : ""}
            </p>
          ) : null}
          <p className={`mt-1 text-sm ${billing.status === "past_due" ? "font-bold text-red-800" : "text-slate-600"}`}>{billingStatusLine(billing)}</p>
          {notice ? <p role="status" className="mt-2 text-sm font-bold text-[var(--reliq-lime-ink)]">{notice}</p> : null}
        </div>
        {manageable ? (
          <button type="button" disabled={busy} onClick={() => void run(() => openStripePage("/api/billing/portal"))} className={ADULT_SECONDARY_BUTTON}>
            Manage billing
          </button>
        ) : null}
      </div>

      {error ? <p role="alert" className={`mt-4 ${ADULT_ERROR}`}>{error}</p> : null}

      {current && billing.provider === "stripe" ? (
        <div className="mt-4 flex flex-wrap gap-2">
          {billing.plan === "child" ? (
            <button type="button" disabled={busy} onClick={() => setPanel("upgrade")} className={ADULT_PRIMARY_BUTTON}>Upgrade to Family</button>
          ) : billing.scheduledPlan === "child" ? (
            <button type="button" disabled={busy} onClick={() => void run(async () => { await billingRequest("/api/billing/plan", { action: "cancel-downgrade" }); await changed(); })} className={ADULT_SECONDARY_BUTTON}>Stay on Family</button>
          ) : (
            <button type="button" disabled={busy} onClick={() => setPanel("downgrade")} className={ADULT_SECONDARY_BUTTON}>Move to 1 Child at renewal</button>
          )}
        </div>
      ) : null}

      {panel === "upgrade" ? <FamilyUpgradeConfirm onDone={changed} onCancel={() => setPanel(null)} /> : null}
      {panel === "downgrade" ? <ChildDowngrade childList={childList} billing={billing} onDone={changed} onCancel={() => setPanel(null)} /> : null}

      {!billing.hasAccess ? <PlanChooser billing={billing} busy={busy} onStart={(plan, interval) => void run(() => openStripePage("/api/billing/checkout", { plan, interval }))} /> : null}
    </section>
  );
}

function PlanChooser({ billing, busy, onStart }: { billing: ParentHomeBilling; busy: boolean; onStart: (plan: HomePlan, interval: BillingInterval) => void }) {
  const [interval, setPayInterval] = useState<BillingInterval>("month");
  const childAllowed = billing.linkedChildren <= 1;
  const [plan, setPlan] = useState<HomePlan>(childAllowed ? "child" : "family");
  const trial = !billing.trialUsed;

  return (
    <div className="mt-5">
      <div role="radiogroup" aria-label="How often to pay" className="inline-flex rounded-md border border-slate-300 p-1">
        {(["month", "year"] as const).map((option) => (
          <button key={option} type="button" role="radio" aria-checked={interval === option} onClick={() => setPayInterval(option)}
            className={`min-h-10 rounded px-4 text-sm font-bold ${interval === option ? "bg-[#121314] text-white" : "text-slate-700"}`}>
            {option === "month" ? "Monthly" : "Yearly"}
          </button>
        ))}
      </div>
      <div role="radiogroup" aria-label="Plan" className="mt-3 grid gap-3 sm:grid-cols-2">
        {(["child", "family"] as const).map((option) => {
          const disabled = option === "child" && !childAllowed;
          const selected = plan === option;
          return (
            <button key={option} type="button" role="radio" aria-checked={selected} disabled={disabled} onClick={() => setPlan(option)}
              className={`rounded-xl border-2 p-4 text-left transition disabled:opacity-50 ${selected ? "border-[#121314] bg-[var(--reliq-lime-tint)]" : "border-slate-200 hover:border-slate-400"}`}>
              <span className="block font-display font-black uppercase">{HOME_PLAN_NAMES[option]}</span>
              <span className="mt-1 block text-2xl font-black">{planPriceLabel(option, interval)}</span>
              <span className="mt-1 block text-sm text-slate-600">
                {option === "child" ? (disabled ? "You have more than one child" : "One child") : "2 to 5 children, one price"}
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-sm text-slate-600">
        {trial
          ? `${HOME_TRIAL_DAYS} days free, then ${planPriceLabel(plan, interval)}. We ask for a card to start. Cancel before the trial ends and you won't be charged.`
          : `${planPriceLabel(plan, interval)}. Cancel any time; access lasts to the end of the period you've paid for.`}
        {" "}Prices include any GST.
      </p>
      <button type="button" disabled={busy} onClick={() => onStart(plan, interval)} className={`mt-4 ${ADULT_PRIMARY_BUTTON}`}>
        {busy ? "Opening…" : trial ? "Start free trial" : "Subscribe"}
      </button>
    </div>
  );
}

type UpgradePreview = { chargeTodayCents: number; trialing: boolean; renewalCents: number; interval: BillingInterval; prorationDate: number };

/** Shows what moving to the Family plan costs before the parent confirms it. */
export function FamilyUpgradeConfirm({ onDone, onCancel }: { onDone: () => Promise<void>; onCancel: () => void }) {
  const [preview, setPreview] = useState<UpgradePreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    billingRequest<UpgradePreview>("/api/billing/plan", { action: "preview-upgrade" })
      .then((result) => { if (live) setPreview(result); })
      .catch((failure: Error) => { if (live) setError(failure.message); });
    return () => { live = false; };
  }, []);

  async function confirm() {
    if (!preview) return;
    setBusy(true);
    setError(null);
    try {
      await billingRequest("/api/billing/plan", { action: "upgrade", prorationDate: preview.prorationDate });
      await onDone();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "The plan could not be changed.");
      setBusy(false);
    }
  }

  return (
    <div role="group" aria-label="Upgrade to Family" className="mt-4 rounded-xl border-2 border-[#121314] p-4">
      <p className="font-display font-black uppercase">Upgrade to Family</p>
      <p className="mt-1 text-sm text-slate-600">Up to five children, one price.</p>
      {preview ? (
        <p className="mt-3 font-bold">
          {preview.trialing
            ? "Nothing to pay today: your free trial carries on."
            : preview.chargeTodayCents > 0
              ? `${formatAud(preview.chargeTodayCents)} today for the rest of this ${preview.interval}.`
              : "Nothing to pay today."}
          {` Then ${formatAud(preview.renewalCents)}/${preview.interval}.`}
        </p>
      ) : error ? null : <p className="mt-3 text-sm text-slate-600">Working out the price…</p>}
      {error ? <p role="alert" className={`mt-3 ${ADULT_ERROR}`}>{error}</p> : null}
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" disabled={!preview || busy} onClick={() => void confirm()} className={ADULT_PRIMARY_BUTTON}>{busy ? "Upgrading…" : "Confirm upgrade"}</button>
        <button type="button" disabled={busy} onClick={onCancel} className={ADULT_SECONDARY_BUTTON}>Not now</button>
      </div>
    </div>
  );
}

function ChildDowngrade({ childList, billing, onDone, onCancel }: {
  childList: readonly BillingChild[];
  billing: ParentHomeBilling;
  onDone: () => Promise<void>;
  onCancel: () => void;
}) {
  const [keep, setKeep] = useState(billing.keepStudentId ?? (childList.length === 1 ? childList[0]!.studentId : ""));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const needsChoice = childList.length > 1;

  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      await billingRequest("/api/billing/plan", { action: "downgrade", keepStudentId: keep || null });
      await onDone();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "The plan could not be changed.");
      setBusy(false);
    }
  }

  return (
    <div role="group" aria-label="Move to 1 Child" className="mt-4 rounded-xl border-2 border-[#121314] p-4">
      <p className="font-display font-black uppercase">Move to 1 Child at renewal</p>
      <p className="mt-1 text-sm text-slate-600">Nothing changes until your plan renews. Every child&apos;s progress is kept.</p>
      {needsChoice ? (
        <fieldset className="mt-3">
          <legend className="text-sm font-bold">Who keeps access?</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {childList.map((child) => (
              <label key={child.studentId} className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border-2 px-4 font-bold ${keep === child.studentId ? "border-[#121314] bg-[var(--reliq-lime-tint)]" : "border-slate-200"}`}>
                <input type="radio" name="keep-child" value={child.studentId} checked={keep === child.studentId} onChange={() => setKeep(child.studentId)} className="sr-only" />
                {child.firstName}
              </label>
            ))}
          </div>
        </fieldset>
      ) : null}
      {error ? <p role="alert" className={`mt-3 ${ADULT_ERROR}`}>{error}</p> : null}
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" disabled={busy || (needsChoice && !keep)} onClick={() => void confirm()} className={ADULT_PRIMARY_BUTTON}>{busy ? "Saving…" : "Confirm"}</button>
        <button type="button" disabled={busy} onClick={onCancel} className={ADULT_SECONDARY_BUTTON}>Not now</button>
      </div>
    </div>
  );
}
