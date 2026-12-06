"use client";

import { CalendarPlus } from "lucide-react";
import { useState } from "react";
import {
  ADMIN_ERROR,
  ADMIN_HINT,
  ADMIN_INPUT,
  ADMIN_LABEL,
  ADMIN_TEXTAREA,
  AdminCard,
  AdminNotice,
  StatusChip,
  adminButton,
} from "@/components/admin/AdminPrimitives";
import { adminCommand } from "@/components/admin/admin-command";
import { formatDateOnly } from "@/components/admin/admin-format";
import type { PlatformSchoolLicence } from "@/lib/platform-admin-server";

const money = new Intl.NumberFormat("en-AU", { style: "currency", currency: "AUD", maximumFractionDigits: 2 });
const command = (payload: Record<string, unknown>) => adminCommand(payload, "Licence change failed");

/**
 * Every licence a school holds, by year, with renewals for the next year and
 * licence pricing. A school's next-year licence shows here before it starts.
 */
export default function SchoolLicencesPanel({ schoolId, schoolName, archived, licences }: {
  schoolId: string;
  schoolName: string;
  archived: boolean;
  licences: PlatformSchoolLicence[] | null;
}) {
  const [renewing, setRenewing] = useState(false);
  const [pricingFor, setPricingFor] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (licences == null) {
    return (
      <AdminNotice tone="warn" title="Licences by year need a database update">
        Apply the migration <span className="font-mono">20261016100000_platform_admin_licence_renewal.sql</span> in the Supabase SQL editor to add renewals and pricing.
      </AdminNotice>
    );
  }

  const latest = licences[0] ?? null;
  const nextYear = (latest?.calendarYear ?? new Date().getFullYear()) + 1;

  async function renew(formData: FormData) {
    const seatLimit = Number(formData.get("seatLimit"));
    if (!window.confirm(`Add a ${formData.get("calendarYear")} licence for ${schoolName} with ${seatLimit} seats?`)) return;
    setBusy(true);
    setError(null);
    try {
      await command({
        action: "renewLicence",
        schoolId,
        calendarYear: Number(formData.get("calendarYear")),
        seatLimit,
        status: formData.get("status"),
        startDate: formData.get("startDate"),
        endDate: formData.get("endDate"),
        billingStatus: formData.get("billingStatus"),
        pricePerSeat: formData.get("pricePerSeat"),
        contractValue: formData.get("contractValue"),
        notes: formData.get("notes"),
        reason: formData.get("reason"),
        idempotencyKey: crypto.randomUUID(),
      });
      window.location.reload();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Licence could not be added");
      setBusy(false);
    }
  }

  async function savePricing(licence: PlatformSchoolLicence, formData: FormData) {
    setBusy(true);
    setError(null);
    try {
      await command({
        action: "updatePricing",
        schoolId,
        academicYearId: licence.academicYearId,
        pricePerSeat: formData.get("pricePerSeat"),
        contractValue: formData.get("contractValue"),
        reason: formData.get("reason"),
      });
      window.location.reload();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Pricing could not be saved");
      setBusy(false);
    }
  }

  return (
    <AdminCard
      title="Licences by year"
      detail="Each year has its own seats, dates and pricing. Next year's licence takes over automatically on 1 January."
      action={!archived && !renewing ? (
        <button type="button" onClick={() => setRenewing(true)} className={adminButton("primary", "sm")}>
          <CalendarPlus className="h-4 w-4" aria-hidden="true" /> Add {nextYear} licence
        </button>
      ) : null}
    >
      {renewing ? (
        <form action={renew} className="mb-5 grid gap-4 rounded-2xl border-2 border-[#83E300] bg-[#EEFBDB]/40 p-5 sm:grid-cols-2">
          <p className="text-sm font-bold sm:col-span-2">New licence for {schoolName}. Earlier years, classes and history are not changed.</p>
          <label className={ADMIN_LABEL}>Academic year<input name="calendarYear" type="number" min="2000" max="2100" defaultValue={nextYear} required className={ADMIN_INPUT} /></label>
          <label className={ADMIN_LABEL}>Seats<input name="seatLimit" type="number" min="0" defaultValue={latest?.seatLimit ?? 30} required className={ADMIN_INPUT} /></label>
          <label className={ADMIN_LABEL}>Start date<input name="startDate" type="date" defaultValue={`${nextYear - 1}-12-01`} required className={ADMIN_INPUT} /><span className={ADMIN_HINT}>Students can&apos;t join classes before this date, so start early enough for the school to set up classes.</span></label>
          <label className={ADMIN_LABEL}>End date<input name="endDate" type="date" defaultValue={`${nextYear}-12-31`} required className={ADMIN_INPUT} /></label>
          <label className={ADMIN_LABEL}>Status<select name="status" defaultValue="active" className={ADMIN_INPUT}><option value="active">Active</option><option value="trial">Trial</option></select></label>
          <label className={ADMIN_LABEL}>Billing<select name="billingStatus" defaultValue="paid" className={ADMIN_INPUT}><option value="paid">Paid</option><option value="trial">Trial</option><option value="free">Free</option><option value="complimentary">Complimentary</option></select></label>
          <label className={ADMIN_LABEL}>Price per seat (AUD, optional)<input name="pricePerSeat" type="number" min="0" step="0.01" className={ADMIN_INPUT} /></label>
          <label className={ADMIN_LABEL}>Contract value (AUD, optional)<input name="contractValue" type="number" min="0" step="0.01" className={ADMIN_INPUT} /></label>
          <label className={`${ADMIN_LABEL} sm:col-span-2`}>Reason<input name="reason" defaultValue={`Signed for ${nextYear}`} className={ADMIN_INPUT} /></label>
          <label className={`${ADMIN_LABEL} sm:col-span-2`}>Internal notes<textarea name="notes" rows={2} className={ADMIN_TEXTAREA} /></label>
          <div className="flex justify-end gap-3 sm:col-span-2">
            <button type="button" onClick={() => setRenewing(false)} className={adminButton("secondary")}>Cancel</button>
            <button disabled={busy} className={adminButton("primary")}>{busy ? "Adding…" : "Add licence"}</button>
          </div>
        </form>
      ) : null}

      <ul className="divide-y divide-[#F1F2EE] overflow-hidden rounded-xl border border-[#E3E5E0]">
        {licences.map((licence) => (
          <li key={licence.licenceId} className="p-4">
            <div className="grid gap-3 text-sm sm:grid-cols-[80px_1fr_1fr_1fr_auto] sm:items-center">
              <p className="font-display text-xl font-black">{licence.calendarYear}</p>
              <div><StatusChip status={licence.status} /><p className="mt-1 text-xs text-[#5A5E63]">{formatDateOnly(licence.startDate)} – {formatDateOnly(licence.endDate)}</p></div>
              <p><b className="tabular-nums">{licence.used}</b> of <b className="tabular-nums">{licence.seatLimit}</b> seats<span className="block text-xs capitalize text-[#5A5E63]">{licence.billingStatus}</span></p>
              <p className="text-xs text-[#5A5E63]">
                {licence.pricePerSeat != null ? <><b className="text-sm text-[#121314]">{money.format(licence.pricePerSeat)}</b> per seat</> : "No price per seat"}
                <span className="block">{licence.contractValue != null ? `Contract ${money.format(licence.contractValue)}` : "No contract value"}</span>
              </p>
              {!archived ? <button type="button" onClick={() => setPricingFor(pricingFor === licence.licenceId ? null : licence.licenceId)} className={adminButton("secondary", "sm")}>Set pricing</button> : null}
            </div>
            {pricingFor === licence.licenceId ? (
              <form action={(formData) => savePricing(licence, formData)} className="mt-4 grid gap-3 border-t border-[#F1F2EE] pt-4 sm:grid-cols-3">
                <label className={ADMIN_LABEL}>Price per seat (AUD)<input name="pricePerSeat" type="number" min="0" step="0.01" defaultValue={licence.pricePerSeat ?? ""} className={ADMIN_INPUT} /></label>
                <label className={ADMIN_LABEL}>Contract value (AUD)<input name="contractValue" type="number" min="0" step="0.01" defaultValue={licence.contractValue ?? ""} className={ADMIN_INPUT} /></label>
                <label className={ADMIN_LABEL}>Reason<input name="reason" className={ADMIN_INPUT} placeholder="Recorded in audit history" /></label>
                <div className="flex justify-end gap-3 sm:col-span-3">
                  <button type="button" onClick={() => setPricingFor(null)} className={adminButton("secondary")}>Cancel</button>
                  <button disabled={busy} className={adminButton("primary")}>{busy ? "Saving…" : "Save pricing"}</button>
                </div>
              </form>
            ) : null}
          </li>
        ))}
        {licences.length === 0 ? <li className="p-4 text-sm text-[#5A5E63]">No licences recorded.</li> : null}
      </ul>
      {error ? <p className={`mt-4 ${ADMIN_ERROR}`}>{error}</p> : null}
    </AdminCard>
  );
}
