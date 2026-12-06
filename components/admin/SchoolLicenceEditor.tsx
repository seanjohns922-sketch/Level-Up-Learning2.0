"use client";

import { useState } from "react";
import { ADMIN_ERROR, ADMIN_HINT, ADMIN_INPUT, ADMIN_LABEL, ADMIN_TEXTAREA, adminButton } from "@/components/admin/AdminPrimitives";
import { adminCommand } from "@/components/admin/admin-command";
import type { PlatformSchoolDetail } from "@/lib/platform-admin-server";

export default function SchoolLicenceEditor({ detail }: { detail: PlatformSchoolDetail }) {
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(formData: FormData) {
    setSaving(true); setError(null);
    try {
      await adminCommand({
        action: "updateLicence", schoolId: detail.school.id,
        academicYearId: detail.licence.academicYearId,
        seatLimit: Number(formData.get("seatLimit")),
        startDate: formData.get("startDate"), endDate: formData.get("endDate"),
        billingStatus: formData.get("billingStatus"), notes: formData.get("notes"),
        reason: formData.get("reason"),
      }, "Licence could not be updated");
      window.location.reload();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Licence could not be updated");
      setSaving(false);
    }
  }

  if (!editing) {
    return <button type="button" onClick={() => setEditing(true)} className={adminButton("secondary", "sm")}>Edit access</button>;
  }

  return (
    <form action={save} className="mt-2 grid w-full gap-4 border-t border-[#F1F2EE] pt-5 sm:grid-cols-2">
      <label className={ADMIN_LABEL}>Seat entitlement<input name="seatLimit" type="number" min={detail.licence.used} defaultValue={detail.licence.seatLimit} required className={ADMIN_INPUT} /><span className={ADMIN_HINT}>Cannot be below {detail.licence.used} active students.</span></label>
      <label className={ADMIN_LABEL}>Start date<input name="startDate" type="date" defaultValue={detail.licence.startDate} required className={ADMIN_INPUT} /></label>
      <label className={ADMIN_LABEL}>End date<input name="endDate" type="date" defaultValue={detail.licence.endDate} required className={ADMIN_INPUT} /></label>
      <label className={ADMIN_LABEL}>Billing classification<select name="billingStatus" defaultValue={detail.licence.billingStatus} className={ADMIN_INPUT}><option value="free">Free</option><option value="trial">Trial</option><option value="complimentary">Complimentary</option><option value="paid">Paid</option><option value="expired">Expired</option></select></label>
      <label className={ADMIN_LABEL}>Reason for change<input name="reason" className={ADMIN_INPUT} placeholder="Recorded in audit history" /></label>
      <label className={`${ADMIN_LABEL} sm:col-span-2`}>Internal notes<textarea name="notes" rows={3} defaultValue={detail.licence.notes ?? ""} className={ADMIN_TEXTAREA} /></label>
      {error ? <p className={`${ADMIN_ERROR} sm:col-span-2`}>{error}</p> : null}
      <div className="flex justify-end gap-3 sm:col-span-2">
        <button type="button" onClick={() => setEditing(false)} className={adminButton("secondary")}>Cancel</button>
        <button disabled={saving} className={adminButton("primary")}>{saving ? "Saving…" : "Save access"}</button>
      </div>
    </form>
  );
}
