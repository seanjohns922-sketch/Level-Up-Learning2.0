"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  ADMIN_CONTROL,
  ADMIN_ERROR,
  ADMIN_HINT,
  ADMIN_INPUT,
  ADMIN_LABEL,
  ADMIN_SUCCESS,
  AdminCard,
  Chip,
  adminButton,
} from "@/components/admin/AdminPrimitives";
import { adminCommand } from "@/components/admin/admin-command";
import { formatDateTime, formatDay, realmPosition } from "@/components/admin/admin-format";
import type { PlatformStudentControls } from "@/lib/platform-admin-server";

/**
 * Owner controls for one student. Every change needs a reason, is checked again on the server
 * (owner only) and is written to the audit log with what it was before and after.
 */

/** A form control that keeps the width it is given (ADMIN_CONTROL fills its row and is taller). */
const NARROW_CONTROL = ADMIN_CONTROL.replace("w-full", "").replace("h-11", "h-9");

const LEVELS = ["Prep", "Year 1", "Year 2", "Year 3", "Year 4", "Year 5", "Year 6", "Year 7", "Year 8"];
const HOME_STATUSES = [["active", "Active"], ["paused", "Paused"], ["expired", "Expired"], ["revoked", "Revoked"]] as const;
const BILLING = [["free", "Free"], ["trial", "Trial"], ["paid", "Paid"], ["complimentary", "Complimentary"], ["expired", "Expired"]] as const;

/** YYYY-MM-DD in the browser's own time zone, for a date input. */
const toDateInput = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-CA") : "");
const endOfDay = (date: string) => (date ? new Date(`${date}T23:59:59`).toISOString() : "");
const plusDays = (date: string, days: number) => {
  const base = date ? new Date(`${date}T12:00:00`) : new Date();
  base.setDate(base.getDate() + days);
  return base.toLocaleDateString("en-CA");
};

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-[#F1F2EE] pt-4 first:border-t-0 first:pt-0">
      <h3 className="text-[11px] font-black uppercase tracking-[0.14em] text-[#5A5E63]">{title}</h3>
      <div className="mt-3">{children}</div>
    </section>
  );
}

export default function StudentControls({ studentId, initial }: { studentId: string; initial: PlatformStudentControls }) {
  const router = useRouter();
  const [controls, setControls] = useState(initial);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const home = controls.homeAccess;
  const [homeStatus, setHomeStatus] = useState(home?.status ?? "active");
  const [billing, setBilling] = useState(home?.billingStatus ?? "free");
  const [endsOn, setEndsOn] = useState(toDateInput(home?.endsAt ?? null));
  const [battles, setBattles] = useState(controls.battlesEnabled);
  const [friends, setFriends] = useState(controls.friendsEnabled);
  const [building, setBuilding] = useState(controls.friendBuildingEnabled);
  const [newPin, setNewPin] = useState("");
  const [weeks, setWeeks] = useState<Record<string, string>>({});
  const [levels, setLevels] = useState<Record<string, string>>({});

  const ready = reason.trim().length > 0 && !busy;

  async function run(action: string, payload: Record<string, unknown>, done: string) {
    setBusy(true); setError(null); setMessage(null);
    try {
      const result = await adminCommand<{ controls: PlatformStudentControls }>({ action, studentId, reason, ...payload }, "That change did not save");
      setControls(result.controls);
      setMessage(done);
      setReason("");
      router.refresh();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "That change did not save");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminCard title="Controls" detail="Each change needs a reason and is saved to the audit log.">
      <label className={ADMIN_LABEL}>
        Reason for this change
        <input className={ADMIN_INPUT} value={reason} onChange={(event) => setReason(event.target.value)} maxLength={500} placeholder="For example: parent emailed asking for a two-week extension" />
        <span className={ADMIN_HINT}>Needed before any button below will work.</span>
      </label>
      {error ? <p className={`mt-3 ${ADMIN_ERROR}`} role="alert">{error}</p> : null}
      {message ? <p className={`mt-3 ${ADMIN_SUCCESS}`} role="status">{message}</p> : null}

      <div className="mt-5 space-y-5">
        <Section title="Home access">
          <p className="mb-3 text-sm text-[#5A5E63]">
            {home ? <>Now <b className="text-[#121314]">{home.status}</b> · {home.billingStatus} · {home.endsAt ? `ends ${formatDay(home.endsAt)}` : "no end date"}{home.current ? "" : " · not currently giving access"}</> : "No home access yet. Saving creates it."}
          </p>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className={ADMIN_LABEL}>Status<select className={ADMIN_INPUT} value={homeStatus} onChange={(event) => setHomeStatus(event.target.value)}>{HOME_STATUSES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
            <label className={ADMIN_LABEL}>Billing label<select className={ADMIN_INPUT} value={billing} onChange={(event) => setBilling(event.target.value)}>{BILLING.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
            <label className={ADMIN_LABEL}>Ends on<input type="date" className={ADMIN_INPUT} value={endsOn} onChange={(event) => setEndsOn(event.target.value)} /></label>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className={adminButton("secondary", "sm")} onClick={() => setEndsOn(plusDays(endsOn, 7))}>+7 days</button>
            <button type="button" className={adminButton("secondary", "sm")} onClick={() => setEndsOn(plusDays(endsOn, 30))}>+30 days</button>
            <button type="button" className={adminButton("secondary", "sm")} onClick={() => setEndsOn("")}>No end date</button>
            <button type="button" disabled={!ready} className={adminButton("primary", "sm")}
              onClick={() => run("setHomeAccess", { status: homeStatus, billingStatus: billing, endsAt: endOfDay(endsOn) }, "Home access saved.")}>Save home access</button>
          </div>
        </Section>

        <Section title="Battles and friends">
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
            {([["Battles", battles, setBattles], ["Friends", friends, setFriends], ["Friends can build", building, setBuilding]] as const).map(([label, value, set]) => (
              <label key={label} className="inline-flex items-center gap-2 font-bold">
                <input type="checkbox" className="h-4 w-4 accent-[#3D7A00]" checked={value} onChange={(event) => set(event.target.checked)} />{label}
              </label>
            ))}
          </div>
          <p className={ADMIN_HINT}>One switch per child, shared with teachers and parents: the latest change wins.{controls.schoolManaged ? " A school class can also turn friends off for the whole class." : ""}</p>
          <button type="button" disabled={!ready} className={`mt-3 ${adminButton("primary", "sm")}`}
            onClick={() => run("setStudentSwitches", { battles, friends, friendBuilding: building }, "Switches saved.")}>Save switches</button>
        </Section>

        <Section title="Sign-in">
          <p className="text-sm text-[#5A5E63]">
            {controls.openSignIns} open {controls.openSignIns === 1 ? "sign-in" : "sign-ins"}
            {controls.signInLockedUntil ? <> · <Chip tone="alert">Locked until {formatDateTime(controls.signInLockedUntil)}</Chip></> : " · not locked out"}
            {controls.username ? <> · username <b className="text-[#121314]">{controls.username}</b></> : null}
          </p>
          <div className="mt-3 flex flex-wrap items-end gap-3">
            <label className={ADMIN_LABEL}>New 4-digit code (optional)
              <input className={`mt-2 block ${NARROW_CONTROL} w-40`} inputMode="numeric" pattern="[0-9]{4}" maxLength={4} value={newPin} onChange={(event) => setNewPin(event.target.value.replace(/\D/g, ""))} />
            </label>
            <button type="button" disabled={!ready || (newPin.length > 0 && newPin.length !== 4)} className={adminButton("primary", "sm")}
              onClick={() => run("resetStudentSignIn", { newPin }, newPin ? "Signed out everywhere, lock cleared and code changed. Tell the family the new code." : "Signed out everywhere and lock cleared.")}>
              Reset sign-in
            </button>
          </div>
          <p className={ADMIN_HINT}>Signs the child out on every device and clears a lock-out from wrong codes. The code is never stored in the audit log.</p>
        </Section>

        <Section title="Level and week">
          {controls.realms.length === 0 ? <p className="text-sm text-[#5A5E63]">{controls.levelsPending ? "The parent has not confirmed starting levels yet." : "Not placed in any realm."}</p> : (
            <ul className="space-y-3">
              {controls.realms.map((realm) => (
                <li key={realm.realmId} className="rounded-xl border border-[#E3E5E0] p-3">
                  <p className="text-sm font-bold">{realmPosition(realm)}{realm.placementComplete ? "" : " · placement not finished"}</p>
                  <div className="mt-2 flex flex-wrap items-end gap-2">
                    {realm.placementComplete ? (
                      <>
                        <select aria-label={`Week for ${realm.realmId}`} className={`${NARROW_CONTROL} w-28`} value={weeks[realm.realmId] ?? String(realm.currentWeek ?? 1)} onChange={(event) => setWeeks({ ...weeks, [realm.realmId]: event.target.value })}>
                          {Array.from({ length: realm.weekCount }, (_, index) => <option key={index} value={index + 1}>Week {index + 1}</option>)}
                        </select>
                        <button type="button" disabled={!ready} className={adminButton("secondary", "sm")}
                          onClick={() => run("setCurrentWeek", { realmId: realm.realmId, week: Number(weeks[realm.realmId] ?? realm.currentWeek ?? 1) }, "Week moved. Finished work is kept.")}>Move week</button>
                      </>
                    ) : null}
                    {!realm.learningStarted ? (
                      <>
                        <select aria-label={`Starting level for ${realm.realmId}`} className={`${NARROW_CONTROL} w-32`} value={levels[realm.realmId] ?? realm.workingLevel} onChange={(event) => setLevels({ ...levels, [realm.realmId]: event.target.value })}>
                          {LEVELS.map((level) => <option key={level} value={level}>{level}</option>)}
                        </select>
                        <button type="button" disabled={!ready} className={adminButton("secondary", "sm")}
                          onClick={() => run("setStartingLevel", { realmId: realm.realmId, level: levels[realm.realmId] ?? realm.workingLevel }, "Starting level changed.")}>Change starting level</button>
                      </>
                    ) : <span className="text-xs text-[#858585]">Starting level locked: learning has started</span>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section title={controls.archived ? "Restore" : "Archive"}>
          <p className="text-sm text-[#5A5E63]">
            {controls.archived
              ? `Archived ${formatDay(controls.archivedAt)}. Restoring lets them sign in again with all their work.`
              : "Archiving signs the child out and stops sign-in. Every record is kept and can be restored."}
          </p>
          <button type="button" disabled={!ready} className={`mt-3 ${adminButton(controls.archived ? "secondary" : "dangerOutline", "sm")}`}
            onClick={() => {
              if (!controls.archived && !window.confirm("Archive this child? They will be signed out and unable to sign in until restored.")) return;
              void run("setStudentArchived", { archived: !controls.archived }, controls.archived ? "Restored." : "Archived.");
            }}>
            {controls.archived ? "Restore child" : "Archive child"}
          </button>
        </Section>
      </div>
    </AdminCard>
  );
}
