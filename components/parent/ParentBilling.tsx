"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, CreditCard, ExternalLink, LoaderCircle, LockKeyhole } from "lucide-react";
import { supabase } from "@/lib/supabase";
import {
  HOME_PLAN_NAMES,
  EXTRA_CENTS,
  HOME_TRIAL_DAYS,
  formatAud,
  planPriceLabel,
  type BillingInterval,
  type HomePlan,
} from "@/lib/billing/plans";
import { billingStatusLine, licenceUsage, parseParentHomeBilling, type ParentHomeBilling } from "@/lib/billing/parent-billing";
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

  const portalOpen = useRef(false);

  // Keep the dashboard available even when Stripe hides its return link.
  async function manageBilling() {
    // Open synchronously during the click, before requesting a private session.
    const tab = window.open("about:blank", "_blank");
    if (!tab) throw new Error("Allow pop-ups for RELIQ, then select Manage billing again.");
    try {
      tab.opener = null;
      tab.document.title = "RELIQ Home billing";
      tab.document.body.textContent = "Opening secure billing… Close this tab to return to RELIQ.";
      const { url } = await billingRequest<{ url: string }>("/api/billing/portal");
      if (tab.closed) return;
      tab.location.replace(url);
      portalOpen.current = true;
    } catch (failure) {
      tab.close();
      throw failure;
    }
  }

  useEffect(() => {
    let timer: number | undefined;
    function refreshOnReturn() {
      if (!portalOpen.current || document.hidden || !document.hasFocus()) return;
      window.clearTimeout(timer);
      // Give the subscription webhook time to reach the dashboard.
      timer = window.setTimeout(() => {
        if (document.hidden || !document.hasFocus()) return;
        portalOpen.current = false;
        void onChanged();
      }, 1000);
    }
    window.addEventListener("focus", refreshOnReturn);
    document.addEventListener("visibilitychange", refreshOnReturn);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("focus", refreshOnReturn);
      document.removeEventListener("visibilitychange", refreshOnReturn);
    };
  }, [onChanged]);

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
    // ParentHome remounts the billing card with fresh data after loading.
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
              {HOME_PLAN_NAMES[billing.plan!]}{billing.interval ? ` · ${planPriceLabel(billing.plan!, billing.interval, billing.childLimit)}` : ""}
            </p>
          ) : null}
          <p className={`mt-1 text-sm ${billing.status === "past_due" ? "font-bold text-red-800" : "text-slate-600"}`}>{billingStatusLine(billing)}</p>
          {current && billing.childLimit > 0 ? (
            <div className="mt-3 flex flex-wrap items-center gap-2 text-sm font-bold text-[#121314]">
              <span aria-hidden="true" className="flex gap-1">
                {Array.from({ length: billing.childLimit }, (_, index) => (
                  <span key={index} className={`h-2 w-6 rounded-full ${index < billing.coveredStudentIds.length ? "bg-[var(--reliq-lime)]" : "bg-slate-200"}`} />
                ))}
              </span>
              {licenceUsage(billing)}
            </div>
          ) : null}
          {notice ? <p role="status" className="mt-2 text-sm font-bold text-[var(--reliq-lime-ink)]">{notice}</p> : null}
        </div>
        {manageable ? (
          <div className="flex flex-col items-start gap-2 sm:items-end">
            <button type="button" disabled={busy} onClick={() => void run(manageBilling)} className={ADULT_SECONDARY_BUTTON} aria-label="Manage billing (opens in a new tab)">
              Manage billing <ExternalLink className="ml-2 inline h-4 w-4" aria-hidden="true" />
            </button>
            <p className="text-sm text-slate-600">Close the billing tab to return to RELIQ.</p>
          </div>
        ) : null}
      </div>

      {error ? <p role="alert" className={`mt-4 ${ADULT_ERROR}`}>{error}</p> : null}

      {current && manageable && !billing.cancelAtPeriodEnd && billing.status !== "past_due" && !panel ? (
        <div className="mt-4 flex flex-wrap gap-2">
          {billing.scheduledPlan ? (
            <button type="button" disabled={busy} onClick={() => void run(async () => { await billingRequest("/api/billing/plan", { action: "cancel-downgrade" }); await changed(); })} className={ADULT_SECONDARY_BUTTON}>Keep current licences</button>
          ) : (
            <>
              {billing.childLimit < 5 && <button type="button" disabled={busy} onClick={() => setPanel("upgrade")} className={ADULT_PRIMARY_BUTTON}>Add a licence</button>}
              {billing.childLimit > 1 && <button type="button" disabled={busy} onClick={() => setPanel("downgrade")} className={ADULT_SECONDARY_BUTTON}>Reduce licences at renewal</button>}
            </>
          )}
        </div>
      ) : null}

      {panel === "upgrade" ? <FamilyUpgradeConfirm onDone={changed} onCancel={() => setPanel(null)} /> : null}
      {panel === "downgrade" ? <ChildDowngrade childList={childList} billing={billing} onDone={changed} onCancel={() => setPanel(null)} /> : null}

      {!billing.hasAccess && billing.status !== "past_due" ? <PlanChooser billing={billing} busy={busy} onStart={(plan, interval, quantity) => void run(() => openStripePage("/api/billing/checkout", { plan, interval, quantity }))} /> : null}
    </section>
  );
}

export function PlanChooser({ billing, busy, onStart }: { billing: Pick<ParentHomeBilling, "linkedChildren" | "trialUsed">; busy: boolean; onStart: (plan: HomePlan, interval: BillingInterval, quantity: number) => void }) {
  const [interval, setPayInterval] = useState<BillingInterval>("month");
  const childAllowed = billing.linkedChildren <= 1;
  const [plan, setPlan] = useState<HomePlan>(childAllowed ? "child" : "family");
  const [familySize, setFamilySize] = useState(Math.min(5, Math.max(2, billing.linkedChildren)));
  const quantity = plan === "child" ? 1 : familySize;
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
              <span className="mt-1 block text-2xl font-black">{planPriceLabel(option, interval, option === "child" ? 1 : familySize)}</span>
              <span className="mt-1 block text-sm text-slate-600">
                {option === "child" ? (disabled ? "You have more than one child" : "One child") : `${familySize} children · ${formatAud(EXTRA_CENTS[interval])} per extra child per ${interval}`}
              </span>
            </button>
          );
        })}
      </div>
      {plan === "family" && (
        <label className="mt-4 block font-bold">Children in your household
          <select className="ml-3 rounded-lg border p-2" disabled={busy} value={familySize} onChange={event => setFamilySize(Number(event.target.value))}>
            {[2, 3, 4, 5].map(n => <option key={n} value={n} disabled={n < billing.linkedChildren}>{n}</option>)}
          </select>
        </label>
      )}
      <p className="mt-3 text-sm text-slate-600">
        {trial
          ? `${HOME_TRIAL_DAYS} days free, then ${planPriceLabel(plan, interval, quantity)}. We ask for a card to start. Cancel before the trial ends and you won't be charged.`
          : `${planPriceLabel(plan, interval, quantity)}. Cancel any time. Access lasts to the end of the period you've paid for.`}
        {" "}Prices include any GST.
      </p>
      <button
        type="button"
        disabled={busy}
        aria-busy={busy}
        onClick={() => onStart(plan, interval, quantity)}
        className={trial
          ? "group mt-5 flex min-h-14 w-full cursor-pointer items-center justify-center gap-3 rounded-full border border-[#76c400] bg-[#8ce600] px-5 py-3 text-lg font-black text-[#121314] shadow-[0_4px_0_#538900] transition hover:bg-[#a0f521] focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-black active:translate-y-1 active:shadow-none disabled:cursor-wait disabled:opacity-70 motion-reduce:transition-none"
          : `mt-4 ${ADULT_PRIMARY_BUTTON}`}
      >
        {busy ? "Opening Stripe…" : trial ? `Start my ${HOME_TRIAL_DAYS}-day free trial` : "Subscribe"}
        {trial && (busy
          ? <LoaderCircle aria-hidden="true" className="size-5 motion-safe:animate-spin" />
          : <ArrowRight aria-hidden="true" strokeWidth={3} className="size-5 shrink-0 motion-safe:transition-transform motion-safe:group-hover:translate-x-1" />)}
      </button>
      {trial && <p className="mt-4 flex items-center justify-center gap-1.5 text-sm font-medium text-slate-600">
        <LockKeyhole aria-hidden="true" className="size-4" /> Secure checkout with Stripe · A$0 today
      </p>}
    </div>
  );
}

type UpgradePreview = { quantity: number; chargeTodayCents: number; trialing: boolean; renewalCents: number; interval: BillingInterval; prorationDate: number };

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
      await billingRequest("/api/billing/plan", { action: "upgrade", prorationDate: preview.prorationDate, quantity: preview.quantity, chargeTodayCents: preview.chargeTodayCents });
      await onDone();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "The plan could not be changed.");
      setBusy(false);
    }
  }

  return (
    <div role="group" aria-label="Add a licence" className="mt-4 rounded-xl border-2 border-[#121314] p-4">
      <p className="font-display font-black uppercase">Add a licence</p>
      <p className="mt-1 text-sm text-slate-600">{preview ? `Your plan will cover ${preview.quantity} children in your household.` : "One additional child in your household."}</p>
      {preview ? (
        <p className="mt-3 font-bold">
          {preview.trialing
            ? "Nothing to pay today. Your trial end date stays the same."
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
  const [quantity, setQuantity] = useState(billing.childLimit - 1);
  const covered = childList.filter(child => billing.coveredStudentIds.includes(child.studentId));
  const [keep, setKeep] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const needsChoice = covered.length > quantity;

  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      await billingRequest("/api/billing/plan", { action: "downgrade", quantity, keepStudentIds: needsChoice ? keep : covered.map(child => child.studentId) });
      await onDone();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "The plan could not be changed.");
      setBusy(false);
    }
  }

  return (
    <div role="group" aria-label="Reduce licences" className="mt-4 rounded-xl border-2 border-[#121314] p-4">
      <p className="font-display font-black uppercase">Reduce licences at renewal</p>
      <p className="mt-1 text-sm text-slate-600">Nothing changes until your plan renews. Every child&apos;s progress is kept.</p>
      <label className="mt-3 block font-bold">Licences at renewal
        <select disabled={busy} className="ml-3 rounded border p-2" value={quantity} onChange={event => { setKeep([]); setQuantity(Number(event.target.value)); }}>
          {[1, 2, 3, 4].filter(n => n < billing.childLimit).map(n =>
            <option key={n} value={n}>{n} · {planPriceLabel(n === 1 ? "child" : "family", billing.interval!, n)}</option>)}
        </select>
      </label>
      {needsChoice ? (
        <fieldset className="mt-3">
          <legend className="text-sm font-bold">Choose {quantity} to keep access</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {covered.map((child) => (
              <label key={child.studentId} className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border-2 px-4 font-bold ${keep.includes(child.studentId) ? "border-[#121314] bg-[var(--reliq-lime-tint)]" : "border-slate-200"}`}>
                <input type="checkbox" disabled={busy} value={child.studentId} checked={keep.includes(child.studentId)} onChange={event => setKeep(event.target.checked ? [...keep, child.studentId] : keep.filter(id => id !== child.studentId))} />
                {child.firstName}
              </label>
            ))}
          </div>
        </fieldset>
      ) : null}
      {error ? <p role="alert" className={`mt-3 ${ADULT_ERROR}`}>{error}</p> : null}
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" disabled={busy || (needsChoice && keep.length !== quantity)} onClick={() => void confirm()} className={ADULT_PRIMARY_BUTTON}>{busy ? "Saving…" : "Confirm"}</button>
        <button type="button" disabled={busy} onClick={onCancel} className={ADULT_SECONDARY_BUTTON}>Not now</button>
      </div>
    </div>
  );
}
