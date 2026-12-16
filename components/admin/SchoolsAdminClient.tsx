"use client";

import { Plus, Search, X } from "lucide-react";
import Link from "next/link";
import { type ReactNode, useMemo, useState } from "react";
import {
  ADMIN_CONTROL,
  ADMIN_ERROR,
  ADMIN_HINT,
  ADMIN_INPUT,
  ADMIN_LABEL,
  ADMIN_SUCCESS,
  ADMIN_TD,
  ADMIN_TEXTAREA,
  AdminTable,
  AdminTableHeader,
  Chip,
  Meter,
  StatusChip,
  adminButton,
} from "@/components/admin/AdminPrimitives";
import { adminCommand } from "@/components/admin/admin-command";
import { formatDay } from "@/components/admin/admin-format";
import { schoolAdminInviteMailto } from "@/lib/admin/school-admin-invite";
import type { PlatformSchoolSummary } from "@/lib/platform-admin-server";

type Filter = "current" | "active" | "trial" | "paused" | "archived";

type CreationResult = {
  schoolId: string;
  name: string;
  schoolCode: string;
  status: string;
  academicYear: number;
  seatLimit: number;
  billingStatus: string;
  initialAdminStatus: string;
  initialAdminEmail: string | null;
  emailDelivery: string;
  similarSchools: Array<{ id: string; name: string; code: string }>;
};

const FILTERS: Array<[Filter, string]> = [
  ["current", "All current"], ["active", "Active"], ["trial", "Trial"],
  ["paused", "Paused"], ["archived", "Archived"],
];

const STATES = ["ACT", "NSW", "NT", "QLD", "SA", "TAS", "VIC", "WA", "Other"];
const SECTORS = ["Government", "Catholic", "Independent", "Other"];

export default function SchoolsAdminClient({ schools, startCreating = false }: { schools: PlatformSchoolSummary[]; startCreating?: boolean }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("current");
  const [creating, setCreating] = useState(startCreating);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<CreationResult | null>(null);
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [archiveReason, setArchiveReason] = useState("");
  const [archiving, setArchiving] = useState(false);
  const [archiveResult, setArchiveResult] = useState<{ archived: string[]; failed: string[] } | null>(null);
  const year = new Date().getFullYear();

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return schools.filter((school) => {
      if (filter === "current" && school.status === "archived") return false;
      if (filter === "archived" && school.status !== "archived") return false;
      if (term && !school.name.toLowerCase().includes(term) && !school.code.toLowerCase().includes(term)) return false;
      if (filter === "active" || filter === "trial" || filter === "paused") return school.status === filter;
      return true;
    });
  }, [filter, query, schools]);

  const selectedSchools = schools.filter((school) => selected.has(school.id));

  function toggleSelected(schoolId: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(schoolId)) next.delete(schoolId);
      else next.add(schoolId);
      return next;
    });
  }

  /** Archives each selected school through the same audited command as the school page, one at a time. */
  async function archiveSelected() {
    const reason = archiveReason.trim();
    if (!reason || selectedSchools.length === 0) return;
    if (!window.confirm(`Archive ${selectedSchools.length} ${selectedSchools.length === 1 ? "school" : "schools"}?\n\n${selectedSchools.map((school) => school.name).join("\n")}\n\nTeachers there lose access and pending invites are cancelled. Each school can be restored later.`)) return;
    setArchiving(true);
    const archived: string[] = [];
    const failed: string[] = [];
    for (const school of selectedSchools) {
      try {
        await adminCommand({ action: "transitionSchool", schoolId: school.id, transition: "archive", reason }, "School could not be archived");
        archived.push(school.name);
      } catch (cause) {
        failed.push(`${school.name}: ${cause instanceof Error ? cause.message : "could not be archived"}`);
      }
    }
    setArchiving(false);
    setArchiveResult({ archived, failed });
    setSelected(new Set());
    setArchiveReason("");
  }

  async function createSchool(formData: FormData) {
    setSubmitting(true);
    setError(null);
    const proposedName = String(formData.get("name") ?? "").trim();
    const normalisedName = proposedName.toLowerCase().replace(/[^a-z0-9]/g, "");
    const similarSchools = schools.filter((school) => {
      const existingName = school.name.toLowerCase().replace(/[^a-z0-9]/g, "");
      return normalisedName.length >= 4 && (
        existingName.includes(normalisedName)
        || normalisedName.includes(existingName)
      );
    });
    if (similarSchools.length > 0 && !window.confirm(
      `A similarly named school already exists: ${similarSchools.map((school) => school.name).join(", ")}. Create this school anyway?`,
    )) {
      setSubmitting(false);
      return;
    }
    const initialAdminEmail = String(formData.get("initialAdminEmail") ?? "").trim();
    if (initialAdminEmail && !window.confirm(
      `Assign or invite ${initialAdminEmail} as the initial School Administrator for ${proposedName}?`,
    )) {
      setSubmitting(false);
      return;
    }
    try {
      const result = await adminCommand<CreationResult>({
        action: "createSchool",
        name: formData.get("name"),
        schoolCode: formData.get("schoolCode"),
        academicYear: Number(formData.get("academicYear")),
        seatLimit: Number(formData.get("seatLimit")),
        status: formData.get("status"),
        state: formData.get("state"),
        sector: formData.get("sector"),
        startDate: formData.get("startDate"),
        endDate: formData.get("endDate"),
        billingStatus: formData.get("billingStatus"),
        initialAdminEmail,
        notes: formData.get("notes"),
        idempotencyKey: crypto.randomUUID(),
      }, "School could not be created");
      if (!result.schoolId) throw new Error("School could not be created");
      setCreated({ ...result, initialAdminEmail: initialAdminEmail || null });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "School could not be created");
    }
    setSubmitting(false);
  }

  const field = (name: string, label: ReactNode, input: ReactNode, wide = false, hint?: ReactNode) => (
    <label key={name} className={`${ADMIN_LABEL} ${wide ? "sm:col-span-2" : ""}`}>
      {label}
      {input}
      {hint ? <span className={ADMIN_HINT}>{hint}</span> : null}
    </label>
  );

  return (
    <>
      <div className="mb-5 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <label className="relative block w-full md:w-80">
            <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#858585]" aria-hidden="true" />
            <span className="sr-only">Search schools</span>
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search school name or code" className="h-10 w-full rounded-full border border-[#C9CCC6] bg-white pl-10 pr-4 text-sm outline-none focus:border-[#121314] focus:ring-2 focus:ring-[#83E300]/50" />
          </label>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter schools">
            {FILTERS.map(([value, label]) => (
              <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)} className={`rounded-full border-2 border-[#121314] px-3.5 py-1.5 text-xs font-black ${filter === value ? "bg-[#121314] text-[#83E300]" : "bg-white text-[#121314] hover:bg-[#EEFBDB]"}`}>
                {label}
              </button>
            ))}
          </div>
        </div>
        <button type="button" onClick={() => setCreating(true)} className={adminButton("primary")}>
          <Plus className="h-4 w-4" aria-hidden="true" /> Create school
        </button>
      </div>

      {archiveResult ? (
        <div className="mb-5 grid gap-2">
          {archiveResult.archived.length ? <p className={ADMIN_SUCCESS}>Archived: {archiveResult.archived.join(", ")}.</p> : null}
          {archiveResult.failed.length ? <p className={ADMIN_ERROR}>Not archived: {archiveResult.failed.join("; ")}</p> : null}
          <button type="button" onClick={() => window.location.reload()} className={`justify-self-start ${adminButton("secondary", "sm")}`}>Refresh list</button>
        </div>
      ) : null}

      <AdminTable
        columns={["", "School", "Status", "Students", "Seats", "Available", "Admins", "Last active"]}
        minWidthClass="min-w-[1020px]"
        isEmpty={filtered.length === 0}
        empty="No schools match this view."
        header={selectedSchools.length ? (
          <AdminTableHeader title={`${selectedSchools.length} selected`} detail={selectedSchools.map((school) => school.name).join(", ")}>
            <label className="sr-only" htmlFor="archive-reason">Reason for archiving</label>
            <span className="block w-64"><input id="archive-reason" value={archiveReason} onChange={(event) => setArchiveReason(event.target.value)} placeholder="Reason, e.g. Trial ended 2026" className={ADMIN_CONTROL} /></span>
            {archiveReason.trim() ? null : <span className="text-xs font-semibold text-[#5A5E63]">Type a reason to archive</span>}
            <button type="button" disabled={archiving || !archiveReason.trim()} onClick={archiveSelected} className={adminButton("danger", "sm")}>
              {archiving ? "Archiving…" : `Archive ${selectedSchools.length}`}
            </button>
            <button type="button" disabled={archiving} onClick={() => setSelected(new Set())} className={adminButton("secondary", "sm")}>Clear</button>
          </AdminTableHeader>
        ) : undefined}
      >
        {filtered.map((school) => (
          <tr key={school.id} className={selected.has(school.id) ? "bg-[#EEFBDB]" : "hover:bg-[#FAFBF8]"}>
            <td className={`${ADMIN_TD} w-10`}>
              {school.status === "archived" ? null : (
                <input type="checkbox" checked={selected.has(school.id)} onChange={() => toggleSelected(school.id)} aria-label={`Select ${school.name}`} className="h-4 w-4 accent-[#121314]" />
              )}
            </td>
            <td className={ADMIN_TD}>
              <Link href={`/admin/schools/${school.id}`} className="font-bold hover:underline">{school.name}</Link>
              <p className="mt-0.5 text-xs text-[#858585]">{school.code}</p>
              {school.attention.length ? <div className="mt-2 flex flex-wrap gap-1">{school.attention.map((item) => <Chip key={item} tone="warn">{item}</Chip>)}</div> : null}
            </td>
            <td className={ADMIN_TD}><StatusChip status={school.status} /></td>
            <td className={`${ADMIN_TD} tabular-nums`}>{school.students}</td>
            <td className={`${ADMIN_TD} w-44`}>
              <span className="block text-xs font-semibold tabular-nums">{school.used} / {school.seatLimit}</span>
              <span className="mt-1 block"><Meter percent={school.utilisationPercent} warnAt={90} /></span>
            </td>
            <td className={`${ADMIN_TD} tabular-nums`}>{school.available}</td>
            <td className={`${ADMIN_TD} tabular-nums`}>{school.schoolAdmins || <Chip tone="alert">None</Chip>}</td>
            <td className={`${ADMIN_TD} whitespace-nowrap text-[#5A5E63]`}>{formatDay(school.lastActive, "No activity")}</td>
          </tr>
        ))}
      </AdminTable>

      {creating ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#121314]/60 p-4" role="dialog" aria-modal="true" aria-labelledby="create-school-title">
          <div className="w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between bg-[#121314] px-6 py-5 text-white">
              <div>
                <h2 id="create-school-title" className="font-display text-lg font-black uppercase tracking-wide">Create school</h2>
                <p className="mt-1 text-sm text-white/60">Access is free during the 2026 rollout.</p>
              </div>
              <button type="button" onClick={() => setCreating(false)} className="rounded-full p-2 text-white/70 hover:bg-white/10 hover:text-white" aria-label="Close"><X className="h-5 w-5" /></button>
            </div>
            {created ? (
              <div className="p-6">
                <div className="rounded-2xl border border-[#E3E5E0] border-l-4 border-l-[#83E300] p-5">
                  <h3 className="font-display text-base font-black uppercase">School created</h3>
                  <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                    {([
                      ["School", `${created.name} (${created.schoolCode})`],
                      ["Status", created.status],
                      ["Academic year", created.academicYear],
                      ["Seats", created.seatLimit],
                      ["Billing", created.billingStatus],
                      ["Initial administrator", created.initialAdminStatus.replaceAll("_", " ")],
                    ] as const).map(([label, value]) => (
                      <div key={label}><dt className="text-xs font-bold text-[#5A5E63]">{label}</dt><dd className="font-bold capitalize">{value}</dd></div>
                    ))}
                  </dl>
                  {created.emailDelivery !== "not_required" ? (
                    <div className="mt-5 rounded-xl bg-[#F4F5F1] p-4 text-sm">
                      <p className="font-bold">
                        {created.emailDelivery === "sent" ? (created.initialAdminStatus === "membership_added" ? "Access email sent." : "Invite email sent.") : created.emailDelivery === "failed" ? "Email could not be sent." : "Email sending is not configured yet."}
                      </p>
                      <p className="mt-2 text-[#3F4246]">{created.emailDelivery === "sent" ? (created.initialAdminStatus === "membership_added" ? "The existing account has been told to log in with their current password." : "The initial administrator has also received these activation details:") : "Send the initial administrator these details manually:"}</p>
                      <dl className="mt-3 grid gap-2 sm:grid-cols-2">
                        <div><dt className="text-xs font-bold uppercase text-[#5A5E63]">Email invited</dt><dd className="font-semibold">{created.initialAdminEmail ?? "Not recorded"}</dd></div>
                        <div><dt className="text-xs font-bold uppercase text-[#5A5E63]">School code</dt><dd className="font-semibold tracking-wide">{created.schoolCode}</dd></div>
                      </dl>
                      <p className="mt-3 font-semibold">They choose Activate Invite, enter that email, create their own password, then enter the school code.</p>
                      {created.initialAdminEmail ? (
                        <a href={schoolAdminInviteMailto(created.initialAdminEmail, created.name, created.schoolCode)} className={`mt-4 ${adminButton("dark", "sm")}`}>
                          Draft email to admin
                        </a>
                      ) : null}
                    </div>
                  ) : null}
                </div>
                {created.similarSchools.length ? <p className="mt-4 text-sm font-bold text-[#7A4D00]">Review recommended: a similarly named school already exists.</p> : null}
                <div className="mt-6 flex flex-wrap justify-end gap-3">
                  <button type="button" onClick={() => { setCreated(null); setError(null); }} className={adminButton("secondary")}>Create another</button>
                  <button type="button" onClick={() => { setCreating(false); setCreated(null); window.location.reload(); }} className={adminButton("secondary")}>Return to schools</button>
                  <Link href={`/admin/schools/${created.schoolId}`} className={adminButton("primary")}>Open school</Link>
                </div>
              </div>
            ) : (
              <form action={createSchool} className="grid max-h-[75vh] gap-5 overflow-y-auto p-6 sm:grid-cols-2">
                {field("name", "School name", <input name="name" required className={ADMIN_INPUT} />, true)}
                {field("schoolCode", "School code", <input name="schoolCode" required minLength={5} maxLength={16} className={`${ADMIN_INPUT} uppercase`} />)}
                {field("state", "State / Territory", <select name="state" required defaultValue="VIC" className={ADMIN_INPUT}>{STATES.map((value) => <option key={value}>{value}</option>)}</select>)}
                {field("sector", "Sector", <select name="sector" required defaultValue="Government" className={ADMIN_INPUT}>{SECTORS.map((value) => <option key={value}>{value}</option>)}</select>)}
                {field("academicYear", "Academic year", <input name="academicYear" type="number" defaultValue={year} min="2000" max="2100" required className={ADMIN_INPUT} />)}
                {field("seatLimit", "Seat entitlement", <input name="seatLimit" type="number" defaultValue="30" min="0" required className={ADMIN_INPUT} />)}
                {field("status", "Status", <select name="status" defaultValue="trial" className={ADMIN_INPUT}><option value="trial">Trial</option><option value="active">Active</option></select>)}
                {field("billingStatus", "Billing classification", <select name="billingStatus" defaultValue="free" className={ADMIN_INPUT}><option value="free">Free</option><option value="trial">Trial</option><option value="complimentary">Complimentary</option><option value="paid">Paid</option><option value="expired">Expired</option></select>)}
                {field("startDate", "Start date", <input name="startDate" type="date" defaultValue={`${year}-01-01`} required className={ADMIN_INPUT} />, false, <>Students can&apos;t join classes before this date. For a school starting next year, set it to when they&apos;ll set up classes (for example 1 December).</>)}
                {field("endDate", <>End date <span className="font-normal text-[#5A5E63]">(optional)</span></>, <input name="endDate" type="date" className={ADMIN_INPUT} />)}
                {field("initialAdminEmail", <>Initial school administrator email <span className="font-normal text-[#5A5E63]">(optional)</span></>, <input name="initialAdminEmail" type="email" className={ADMIN_INPUT} />, true, "We will create an invitation or link an existing account. Passwords are never created here.")}
                {field("notes", "Internal notes", <textarea name="notes" rows={3} className={ADMIN_TEXTAREA} />, true)}
                {error ? <p className={`${ADMIN_ERROR} sm:col-span-2`}>{error}</p> : null}
                <div className="flex justify-end gap-3 sm:col-span-2">
                  <button type="button" onClick={() => setCreating(false)} className={adminButton("secondary")}>Cancel</button>
                  <button disabled={submitting} className={adminButton("primary")}>{submitting ? "Creating…" : "Create school"}</button>
                </div>
              </form>
            )}
          </div>
        </div>
      ) : null}
    </>
  );
}
