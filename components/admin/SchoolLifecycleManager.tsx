"use client";

import { Archive, Pause, Play, RotateCcw } from "lucide-react";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  ADMIN_CONTROL,
  ADMIN_ERROR,
  ADMIN_INPUT,
  ADMIN_LABEL,
  ADMIN_SUCCESS,
  ADMIN_TEXTAREA,
  AdminCard,
  Chip,
  adminButton,
} from "@/components/admin/AdminPrimitives";
import { adminCommand } from "@/components/admin/admin-command";
import { schoolAdminInviteMailto } from "@/lib/admin/school-admin-invite";
import type { PlatformSchoolDetail } from "@/lib/platform-admin-server";

type CommandResult = { administrator?: { emailDelivery?: string; status?: string } };
const command = (payload: Record<string, unknown>) => adminCommand<CommandResult>(payload, "Platform Admin command failed");

const STATES = ["ACT", "NSW", "NT", "QLD", "SA", "TAS", "VIC", "WA", "Other"];
const SECTORS = ["Government", "Catholic", "Independent", "Other"];
const ARCHIVE_REASONS = ["School no longer using RELIQ", "Trial ended", "School merged/closed", "Duplicate school record", "Administrative decision", "Other"];


// Cache the one-shot storage snapshot for this mount, including Strict Mode's
// repeated subscriptions. Consuming storage must not erase the visible message.
function createSchoolMessageStore(key: string) {
  let snapshot: string | null | undefined;
  return {
    subscribe: () => () => {},
    getSnapshot: () => {
      if (snapshot === undefined) snapshot = window.sessionStorage.getItem(key);
      return snapshot;
    },
    getServerSnapshot: () => null,
  };
}

function useSchoolAdminMessage(key: string) {
  const store = useMemo(() => createSchoolMessageStore(key), [key]);
  const saved = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);
  const [dismissedKey, setDismissedKey] = useState<string | null>(null);
  useEffect(() => {
    if (saved) window.sessionStorage.removeItem(key);
  }, [key, saved]);
  return { message: dismissedKey === key ? null : saved, clearMessage: () => setDismissedKey(key) };
}

export default function SchoolLifecycleManager({ detail }: { detail: PlatformSchoolDetail }) {
  const messageKey = `lul-platform-school-admin-message:${detail.school.id}`;
  const archived = detail.school.status === "archived";
  const paused = detail.school.status === "paused";
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { message, clearMessage } = useSchoolAdminMessage(messageKey);

  async function run(payload: Record<string, unknown>, success: string) {
    setBusy(true); setError(null); clearMessage();
    try {
      const result = await command(payload);
      const delivery = result?.administrator?.emailDelivery;
      const adminStatus = result?.administrator?.status;
      const nextMessage = delivery === "sent"
        ? adminStatus === "membership_added"
          ? `${success}. Existing account linked directly. Access email sent.`
          : `${success}. Invite email sent.`
        : delivery === "failed"
          ? adminStatus === "membership_added"
            ? `${success}. Existing account linked directly. Access email could not be sent.`
            : `${success}. Invite email could not be sent; use Draft email.`
          : delivery === "unconfigured"
            ? adminStatus === "membership_added"
              ? `${success}. Existing account linked directly. Email sending is not configured.`
              : `${success}. Email sending is not configured; use Draft email.`
            : adminStatus === "membership_added"
              ? `${success}. Existing account linked directly; no invite email needed.`
              : success;
      window.sessionStorage.setItem(messageKey, nextMessage);
      window.location.reload();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Command failed");
      setBusy(false);
    }
  }

  async function editSchool(formData: FormData) {
    const nextCode = String(formData.get("schoolCode") ?? "").trim().toUpperCase();
    if (nextCode !== detail.school.code && !window.confirm(
      `Change the school code from ${detail.school.code} to ${nextCode}? Existing linked staff will remain attached to the same school.`,
    )) return;
    await run({
      action: "updateSchool", schoolId: detail.school.id,
      name: formData.get("name"), schoolCode: formData.get("schoolCode"),
      state: formData.get("state"), sector: formData.get("sector"), reason: formData.get("reason"),
    }, "School details updated");
  }

  async function transition(formData: FormData) {
    const transitionName = String(formData.get("transition"));
    const reasonChoice = String(formData.get("reasonChoice") ?? "").trim();
    const reasonNotes = String(formData.get("reasonNotes") ?? "").trim();
    const reason = transitionName === "archive"
      ? `${reasonChoice}${reasonNotes ? `: ${reasonNotes}` : ""}`
      : String(formData.get("reason") ?? "").trim();
    if (transitionName === "archive" && (!reasonChoice || (reasonChoice === "Other" && !reasonNotes))) {
      setError("Select an archive reason. Notes are required when Other is selected.");
      return;
    }
    if (transitionName === "archive" && !window.confirm(`Archive ${detail.school.name}? Current school access will stop, but identities and history will be preserved.`)) return;
    if (transitionName === "restore" && !window.confirm(`Restore ${detail.school.name} with the configured licence?`)) return;
    await run({
      action: "transitionSchool", schoolId: detail.school.id, transition: transitionName,
      reason, restoreStatus: formData.get("restoreStatus"),
      startDate: formData.get("startDate"), endDate: formData.get("endDate"),
    }, `School ${transitionName} completed`);
  }

  async function addAdmin(formData: FormData) {
    const email = String(formData.get("email") ?? "").trim();
    if (!window.confirm(`Assign or invite ${email} as a School Administrator for ${detail.school.name}?`)) return;
    await run({
      action: "assignSchoolAdmin", schoolId: detail.school.id, email,
      schoolName: detail.school.name, schoolCode: detail.school.code,
      idempotencyKey: crypto.randomUUID(),
    }, "Administrator assignment recorded");
  }

  async function manageAdmin(adminAction: string, userId?: string, invitationId?: string) {
    let confirmFinalAdmin = false;
    if (adminAction === "deactivate") {
      confirmFinalAdmin = window.confirm("Deactivate this administrator? If this is the school's only active administrator, this confirms the school may temporarily have no administrator.");
      if (!confirmFinalAdmin) return;
    }
    await run({
      action: "manageSchoolAdmin", schoolId: detail.school.id, adminAction,
      userId: userId ?? null, invitationId: invitationId ?? null,
      invitationEmail: adminAction === "resend_invitation" ? detail.adminInvitations.find((invitation) => invitation.id === invitationId)?.email ?? null : null,
      schoolName: detail.school.name, schoolCode: detail.school.code,
      reason: `Platform Owner ${adminAction.replaceAll("_", " ")}`,
      confirmFinalAdmin,
    }, "Administrator record updated");
  }

  const pendingInvitations = detail.adminInvitations.filter((invitation) => invitation.status === "pending");

  return (
    <div className="space-y-5">
      {!archived ? (
        <AdminCard
          title="School details"
          action={!editing ? <button type="button" onClick={() => setEditing(true)} className={adminButton("secondary", "sm")}>Edit school</button> : null}
        >
          {editing ? (
            <form action={editSchool} className="grid gap-4 sm:grid-cols-2">
              <label className={`${ADMIN_LABEL} sm:col-span-2`}>School name<input name="name" defaultValue={detail.school.name} required className={ADMIN_INPUT} /></label>
              <label className={ADMIN_LABEL}>School code<input name="schoolCode" defaultValue={detail.school.code} required minLength={5} maxLength={16} className={`${ADMIN_INPUT} uppercase`} /></label>
              <label className={ADMIN_LABEL}>Reason for code or detail change<input name="reason" className={ADMIN_INPUT} /></label>
              <label className={ADMIN_LABEL}>State / Territory<select name="state" defaultValue={detail.school.state ?? "VIC"} className={ADMIN_INPUT}>{STATES.map((value) => <option key={value}>{value}</option>)}</select></label>
              <label className={ADMIN_LABEL}>Sector<select name="sector" defaultValue={detail.school.sector ?? "Government"} className={ADMIN_INPUT}>{SECTORS.map((value) => <option key={value}>{value}</option>)}</select></label>
              <div className="flex justify-end gap-3 sm:col-span-2">
                <button type="button" onClick={() => setEditing(false)} className={adminButton("secondary")}>Cancel</button>
                <button disabled={busy} className={adminButton("primary")}>Save school</button>
              </div>
            </form>
          ) : (
            <dl className="grid gap-4 text-sm sm:grid-cols-4">
              <div><dt className="text-xs font-bold text-[#5A5E63]">Code</dt><dd className="mt-1 font-bold">{detail.school.code}</dd></div>
              <div><dt className="text-xs font-bold text-[#5A5E63]">State</dt><dd className="mt-1 font-bold">{detail.school.state ?? "Not set"}</dd></div>
              <div><dt className="text-xs font-bold text-[#5A5E63]">Sector</dt><dd className="mt-1 font-bold">{detail.school.sector ?? "Not set"}</dd></div>
              <div><dt className="text-xs font-bold text-[#5A5E63]">Canonical ID</dt><dd className="mt-1 truncate font-mono text-xs">{detail.school.id}</dd></div>
            </dl>
          )}
        </AdminCard>
      ) : null}

      <AdminCard title="School administrators" detail="Existing accounts are linked directly. New admins activate with their invited email, their own password and this school code.">
        {!archived ? (
          <form action={addAdmin} className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <input name="email" type="email" required aria-label="Administrator email" placeholder="administrator@school.edu.au" className={`${ADMIN_CONTROL} flex-1`} />
            <button disabled={busy} className={adminButton("primary")}>Add administrator</button>
          </form>
        ) : null}
        <ul className="mt-4 divide-y divide-[#F1F2EE] overflow-hidden rounded-xl border border-[#E3E5E0]">
          {detail.administrators.map((admin) => (
            <li key={admin.userId} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-bold">{admin.name}</p>
                <p className="text-sm text-[#5A5E63]">{admin.email ?? "No email"} · {admin.role.replace("_", " ")} · <span className="capitalize">{admin.status}</span></p>
              </div>
              {!archived ? <button type="button" disabled={busy} onClick={() => manageAdmin(admin.status === "active" ? "deactivate" : "restore", admin.userId)} className={adminButton(admin.status === "active" ? "dangerOutline" : "secondary", "sm")}>{admin.status === "active" ? "Deactivate" : "Restore"}</button> : null}
            </li>
          ))}
          {pendingInvitations.map((invitation) => (
            <li key={invitation.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="flex flex-wrap items-center gap-2 font-bold">{invitation.email}<Chip tone="warn">Pending invite</Chip></p>
                <p className="text-sm text-[#5A5E63]">Expires {invitation.expiresAt.slice(0, 10)} · code {detail.school.code}</p>
              </div>
              {!archived ? (
                <div className="flex flex-wrap gap-2">
                  <a href={schoolAdminInviteMailto(invitation.email, detail.school.name, detail.school.code)} className={adminButton("secondary", "sm")}>Draft email</a>
                  <button type="button" disabled={busy} onClick={() => manageAdmin("resend_invitation", undefined, invitation.id)} className={adminButton("secondary", "sm")}>Resend email</button>
                  <button type="button" disabled={busy} onClick={() => manageAdmin("revoke_invitation", undefined, invitation.id)} className={adminButton("dangerOutline", "sm")}>Revoke</button>
                </div>
              ) : null}
            </li>
          ))}
          {!detail.administrators.length && !pendingInvitations.length ? <li className="p-4 text-sm font-bold text-[#B42318]">No school administrator is assigned.</li> : null}
        </ul>
      </AdminCard>

      <section className={`rounded-2xl border-2 bg-white p-5 ${archived ? "border-[#83E300]" : "border-[#D92D20]"}`}>
        <h2 className="font-display text-[15px] font-black uppercase tracking-[0.04em]">{archived ? "Restore school" : "School lifecycle"}</h2>
        <p className="mt-1 text-sm text-[#5A5E63]">Lifecycle commands preserve identities, learning history, parent links, Explorer Codes and Home access.</p>
        <form action={transition} className="mt-5 grid gap-4 sm:grid-cols-2">
          <input type="hidden" name="transition" value={archived ? "restore" : paused ? "reactivate" : "archive"} />
          {archived || paused ? (
            <>
              <label className={ADMIN_LABEL}>Access after {archived ? "restoration" : "reactivation"}<select name="restoreStatus" defaultValue={detail.school.previousLicenceStatus === "trial" ? "trial" : "active"} className={ADMIN_INPUT}><option value="active">Active</option><option value="trial">Trial</option></select></label>
              <label className={ADMIN_LABEL}>Licence start<input name="startDate" type="date" defaultValue={detail.licence.startDate} required className={ADMIN_INPUT} /></label>
              <label className={ADMIN_LABEL}>Licence end<input name="endDate" type="date" defaultValue={detail.licence.endDate} required className={ADMIN_INPUT} /></label>
              <label className={`${ADMIN_LABEL} sm:col-span-2`}>Reason<textarea name="reason" required rows={3} defaultValue={archived ? "Restore operational school access" : "Reactivate operational school access"} className={ADMIN_TEXTAREA} placeholder={archived ? "Why is this school being restored?" : "Why is this school being reactivated?"} /></label>
            </>
          ) : (
            <>
              <label className={`${ADMIN_LABEL} sm:col-span-2`}>Archive reason<select name="reasonChoice" required defaultValue="" className={ADMIN_INPUT}><option value="" disabled>Select a reason</option>{ARCHIVE_REASONS.map((reason) => <option key={reason} value={reason}>{reason}</option>)}</select></label>
              <label className={`${ADMIN_LABEL} sm:col-span-2`}>Notes <span className="font-normal text-[#5A5E63]">(required for Other)</span><textarea name="reasonNotes" rows={3} className={ADMIN_TEXTAREA} /></label>
            </>
          )}
          <div className="flex flex-wrap justify-end gap-3 sm:col-span-2">
            {!archived && !paused ? <button type="button" disabled={busy} onClick={() => {
              const reason = window.prompt("Reason for pausing this school");
              if (reason) void run({ action: "transitionSchool", schoolId: detail.school.id, transition: "pause", reason }, "School paused");
            }} className={adminButton("secondary")}><Pause className="h-4 w-4" aria-hidden="true" /> Pause school</button> : null}
            <button disabled={busy} className={adminButton(archived || paused ? "primary" : "danger")}>{archived ? <RotateCcw className="h-4 w-4" aria-hidden="true" /> : paused ? <Play className="h-4 w-4" aria-hidden="true" /> : <Archive className="h-4 w-4" aria-hidden="true" />}{archived ? "Restore school" : paused ? "Reactivate school" : "Archive school"}</button>
          </div>
        </form>
      </section>

      {message ? <p className={ADMIN_SUCCESS}>{message}</p> : null}
      {error ? <p className={ADMIN_ERROR}>{error}</p> : null}
    </div>
  );
}
