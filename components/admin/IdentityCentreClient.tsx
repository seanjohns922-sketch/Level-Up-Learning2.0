"use client";

import { useState } from "react";
import { ADMIN_CONTROL, ADMIN_INPUT, ADMIN_LABEL, AdminCard, AdminEmpty, adminButton } from "@/components/admin/AdminPrimitives";
import { adminCommand } from "@/components/admin/admin-command";
import { formatDay, titleCase } from "@/components/admin/admin-format";
import type { PlatformIdentityCentre } from "@/lib/platform-admin-server";

type StudentResult = { id: string; name: string; explorerCode: string | null; schoolName: string | null; detail: string | null };
type SearchResponse = { items?: StudentResult[] };
type PendingLink = PlatformIdentityCentre["pendingLinks"][number];

const command = (payload: Record<string, unknown>) => adminCommand(payload, "Identity command failed");

function IdentityRequestQueue({ title, detail, items, emptyMessage }: { title: string; detail: string; items: PendingLink[]; emptyMessage: string }) {
  return (
    <AdminCard title={title} detail={detail} bodyClassName="">
      {items.length ? (
        <ul className="divide-y divide-[#F1F2EE] border-t border-[#F1F2EE]">
          {items.map((item) => (
            <li key={item.id} className="flex flex-wrap items-start justify-between gap-3 px-5 py-4">
              <div>
                <p className="font-bold">{item.studentName ?? item.schoolName ?? "Identity review"}</p>
                <p className="mt-0.5 text-sm text-[#3F4246]">{item.reason ?? titleCase(item.requestType)}</p>
                <p className="mt-0.5 text-xs text-[#5A5E63]">{item.schoolName ?? "No school attached"}</p>
              </div>
              <span className="text-xs text-[#5A5E63]">{formatDay(item.createdAt)}</span>
            </li>
          ))}
        </ul>
      ) : <AdminEmpty>{emptyMessage}</AdminEmpty>}
    </AdminCard>
  );
}

function StudentSearch({ label, selected, onSelect }: { label: string; selected: StudentResult | null; onSelect: (student: StudentResult | null) => void }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<StudentResult[]>([]);
  const [busy, setBusy] = useState(false);
  async function search() {
    if (query.trim().length < 2) return;
    setBusy(true);
    try {
      const result = await command({ action: "searchIdentityStudents", query });
      setResults(((result as SearchResponse).items ?? []).filter((item) => item.id !== selected?.id));
    } finally { setBusy(false); }
  }
  return (
    <div className="space-y-2">
      <p className={ADMIN_LABEL}>{label}</p>
      {selected ? (
        <div className="flex items-center justify-between rounded-xl border-2 border-[#83E300] bg-[#EEFBDB]/50 p-3">
          <div><b>{selected.name}</b><p className="text-xs text-[#5A5E63]">{selected.schoolName ?? "No school"} · {selected.explorerCode ?? "No Explorer Code"}</p></div>
          <button type="button" onClick={() => onSelect(null)} className="text-sm font-black text-[#3D6600] hover:underline">Change</button>
        </div>
      ) : (
        <>
          <div className="flex gap-2">
            <input value={query} aria-label={`${label}: search`} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") void search(); }} className={`${ADMIN_CONTROL} min-w-0 flex-1`} placeholder="Name, username or Explorer Code" />
            <button type="button" onClick={() => void search()} disabled={busy || query.trim().length < 2} className={`${adminButton("dark")} h-11`}>{busy ? "Searching" : "Search"}</button>
          </div>
          {results.length ? (
            <ul className="divide-y divide-[#F1F2EE] overflow-hidden rounded-xl border border-[#E3E5E0]">
              {results.map((student) => (
                <li key={student.id}>
                  <button type="button" onClick={() => { onSelect(student); setResults([]); }} className="flex w-full items-center justify-between p-3 text-left hover:bg-[#FAFBF8]">
                    <span><b>{student.name}</b><span className="ml-2 text-xs text-[#5A5E63]">{student.schoolName ?? "No school"}</span></span>
                    <span className="text-xs font-black text-[#3D6600]">Select</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </>
      )}
    </div>
  );
}

export default function IdentityCentreClient({ initialSnapshot }: { initialSnapshot: PlatformIdentityCentre }) {
  const [snapshot, setSnapshot] = useState(initialSnapshot);
  const [survivor, setSurvivor] = useState<StudentResult | null>(null);
  const [duplicate, setDuplicate] = useState<StudentResult | null>(null);
  const [reason, setReason] = useState("");
  const [preview, setPreview] = useState<{ requestId: string; preview: Record<string, unknown> } | null>(null);
  const [reviewReason, setReviewReason] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const parentLinks = snapshot.pendingLinks.filter((item) => item.requestType === "parent_link" || item.requestType === "recovery");
  const duplicateChecks = snapshot.pendingLinks.filter((item) => item.requestType === "duplicate_review");
  const schoolLinks = snapshot.pendingLinks.filter((item) => item.requestType === "school_link");
  const previewConflicts = Array.isArray(preview?.preview.conflicts)
    ? preview.preview.conflicts as Array<{ code?: string; label?: string; detail?: string }>
    : [];
  const previewIsMergeable = preview?.preview.mergeable === true;

  async function requestMerge() {
    if (!survivor || !duplicate || !reason.trim()) return;
    setBusy(true); setMessage("");
    try {
      const result = await command({ action: "requestIdentityMerge", survivorStudentId: survivor.id, duplicateStudentId: duplicate.id, reason });
      setPreview({ requestId: String(result.requestId), preview: (result.preview ?? {}) as Record<string, unknown> });
    } catch (error) { setMessage(error instanceof Error ? error.message : "Merge preview failed"); }
    finally { setBusy(false); }
  }

  async function resolve(requestId: string, approve: boolean, decisionReason: string) {
    if (!decisionReason.trim()) { setMessage("A review reason is required."); return; }
    setBusy(true); setMessage("");
    try {
      await command({ action: "resolveIdentityMerge", requestId, approve, reason: decisionReason });
      setSnapshot((current) => ({ ...current, mergeRequests: current.mergeRequests.filter((item) => item.id !== requestId) }));
      setPreview(null); setSurvivor(null); setDuplicate(null); setReason(""); setReviewReason("");
      setMessage(approve ? "Duplicate identity merged into the survivor." : "Merge request rejected.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Merge review failed"); }
    finally { setBusy(false); }
  }

  return (
    <div className="space-y-5">
      {message ? <p role="status" className="rounded-xl border border-[#121314] bg-white px-4 py-3 text-sm font-bold">{message}</p> : null}

      <AdminCard title="Merge confirmed duplicates" detail="The survivor keeps the active identity. The duplicate is retired after records and relationships are preserved.">
        <div className="grid gap-5 lg:grid-cols-2">
          <StudentSearch label="Surviving student" selected={survivor} onSelect={setSurvivor} />
          <StudentSearch label="Duplicate to retire" selected={duplicate} onSelect={setDuplicate} />
        </div>
        <label className={`mt-5 block ${ADMIN_LABEL}`}>Reason<input value={reason} onChange={(event) => setReason(event.target.value)} className={ADMIN_INPUT} placeholder="Why these records represent the same child" /></label>
        <button type="button" disabled={busy || !survivor || !duplicate || survivor.id === duplicate.id || !reason.trim()} onClick={() => void requestMerge()} className={`mt-4 ${adminButton("primary")}`}>Preview merge</button>
        {preview ? (
          <div className={`mt-5 rounded-2xl border-2 p-5 ${previewIsMergeable ? "border-[#E5A000]" : "border-[#D92D20]"}`}>
            <h3 className="font-display text-sm font-black uppercase tracking-[0.04em]">{previewIsMergeable ? "Final review required" : "Merge blocked"}</h3>
            <p className="mt-1 text-sm text-[#3F4246]">{previewIsMergeable ? "Only one identity owns state in each protected domain. Approval retires the duplicate and transfers that one-sided state." : "Both identities own canonical state in one or more protected domains. Resolve these conflicts outside the automatic merge before creating a new request."}</p>
            {previewConflicts.length ? (
              <ul className="mt-3 space-y-2">
                {previewConflicts.map((conflict) => (
                  <li key={conflict.code ?? conflict.label} className="rounded-xl border border-[#D92D20] bg-white p-3">
                    <p className="font-bold text-[#B42318]">{conflict.label ?? conflict.code}</p>
                    <p className="mt-1 text-sm text-[#3F4246]">{conflict.detail}</p>
                  </li>
                ))}
              </ul>
            ) : null}
            <pre className="mt-3 max-h-56 overflow-auto rounded-xl bg-[#F4F5F1] p-3 text-xs">{JSON.stringify(preview.preview, null, 2)}</pre>
            {previewIsMergeable ? (
              <>
                <input value={reviewReason} onChange={(event) => setReviewReason(event.target.value)} aria-label="Final review reason" className={`mt-3 ${ADMIN_CONTROL}`} placeholder="Final review reason" />
                <div className="mt-3 flex gap-2">
                  <button type="button" disabled={busy || !reviewReason.trim()} onClick={() => void resolve(preview.requestId, true, reviewReason)} className={adminButton("danger")}>Approve merge</button>
                  <button type="button" onClick={() => setPreview(null)} className={adminButton("secondary")}>Cancel</button>
                </div>
              </>
            ) : (
              <div className="mt-3 flex gap-2">
                <button type="button" onClick={() => setPreview(null)} className={adminButton("secondary")}>Close</button>
                <button type="button" onClick={() => void resolve(preview.requestId, false, "Blocked by unresolved identity conflicts")} className={adminButton("dangerOutline")}>Reject request</button>
              </div>
            )}
          </div>
        ) : null}
      </AdminCard>

      <AdminCard title="Pending merge reviews" bodyClassName="">
        {snapshot.mergeRequests.length ? (
          <ul className="divide-y divide-[#F1F2EE] border-t border-[#F1F2EE]">
            {snapshot.mergeRequests.map((request) => (
              <li key={request.id} className="px-5 py-4">
                <div className="flex flex-wrap justify-between gap-3">
                  <div><b>{request.duplicateName}</b> → <b>{request.survivorName}</b><p className="mt-1 text-sm text-[#3F4246]">{request.reason}</p></div>
                  <span className="text-xs text-[#5A5E63]">{formatDay(request.createdAt)}</span>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" onClick={() => { setPreview({ requestId: request.id, preview: request.preview }); window.scrollTo({ top: 0, behavior: "smooth" }); }} className={adminButton("dark", "sm")}>Review</button>
                  <button type="button" onClick={() => { const value = window.prompt("Reason for rejecting this merge"); if (value) void resolve(request.id, false, value); }} className={adminButton("secondary", "sm")}>Reject</button>
                </div>
              </li>
            ))}
          </ul>
        ) : <AdminEmpty>No merge requests are waiting for review.</AdminEmpty>}
      </AdminCard>

      <div className="grid gap-5 lg:grid-cols-2">
        <IdentityRequestQueue title="Pending parent links" detail="Manual recovery requests only. Verified Explorer Code links complete automatically." items={parentLinks} emptyMessage="No parent link or recovery requests require review." />
        <IdentityRequestQueue title="Potential duplicates" detail="Creation warnings awaiting a school decision. Similar names are never merged automatically." items={duplicateChecks} emptyMessage="No duplicate warnings are waiting for review." />
        <IdentityRequestQueue title="Pending school links" detail="Explorer Code previews not yet completed by the school operator." items={schoolLinks} emptyMessage="No school link previews are pending." />
        <AdminCard title="Retired and merged identities" detail="Retired records remain traceable to the canonical survivor." bodyClassName="">
          {snapshot.retiredIdentities.length ? (
            <ul className="divide-y divide-[#F1F2EE] border-t border-[#F1F2EE]">
              {snapshot.retiredIdentities.map((identity) => (
                <li key={identity.studentId} className="px-5 py-4">
                  <p className="font-bold">{identity.displayName}</p>
                  <p className="mt-0.5 text-xs text-[#5A5E63]">Survivor ID: {identity.mergedInto}</p>
                  <p className="mt-0.5 text-xs text-[#5A5E63]">Merged {formatDay(identity.mergedAt)}</p>
                </li>
              ))}
            </ul>
          ) : <AdminEmpty>No duplicate identities have been retired.</AdminEmpty>}
        </AdminCard>
      </div>

      <AdminCard title="School transfers" detail="Recent membership changes preserve the child identity and learning history." bodyClassName="">
        {snapshot.recentTransfers.length ? (
          <ul className="divide-y divide-[#F1F2EE] border-t border-[#F1F2EE]">
            {snapshot.recentTransfers.map((transfer) => (
              <li key={transfer.id} className="flex flex-wrap items-start justify-between gap-3 px-5 py-4">
                <div>
                  <p className="font-bold">{transfer.studentName}</p>
                  <p className="mt-0.5 text-sm text-[#3F4246]">{transfer.fromSchoolName ?? "No previous school"} → {transfer.toSchoolName}</p>
                  {transfer.reason ? <p className="mt-0.5 text-xs text-[#5A5E63]">{transfer.reason}</p> : null}
                </div>
                <span className="text-xs text-[#5A5E63]">{formatDay(transfer.createdAt)}</span>
              </li>
            ))}
          </ul>
        ) : <AdminEmpty>No school transfers have been recorded.</AdminEmpty>}
      </AdminCard>
    </div>
  );
}
