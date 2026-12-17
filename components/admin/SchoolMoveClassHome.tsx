"use client";

import { useState } from "react";
import {
  ADMIN_CONTROL,
  ADMIN_ERROR,
  ADMIN_SUCCESS,
  AdminCard,
  AdminEmpty,
  AdminNotice,
  adminButton,
} from "@/components/admin/AdminPrimitives";
import { adminCommand } from "@/components/admin/admin-command";
import type { PlatformSchoolClass } from "@/lib/platform-admin-server";

type MoveResult = {
  moved: number;
  homeAccessNow: number;
  renamed: Array<{ studentId: string; name: string; from: string | null; to: string }>;
};

const children = (count: number) => `${count} ${count === 1 ? "child" : "children"}`;

/**
 * For a school that stops using RELIQ: moves a class's children to home learning so their
 * parents can link them and carry on (20261217100000_move_class_to_home.sql).
 */
export default function SchoolMoveClassHome({ schoolName, classes }: { schoolName: string; classes: PlatformSchoolClass[] | null }) {
  const [reason, setReason] = useState("");
  const [busyClassId, setBusyClassId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ classId: string; className: string; outcome: MoveResult } | null>(null);

  if (classes == null) {
    return (
      <AdminNotice tone="warn" title="Moving a class to home needs a database update">
        Apply the migration <span className="font-mono">20261217100000_move_class_to_home.sql</span> in the Supabase SQL editor.
      </AdminNotice>
    );
  }

  async function move(schoolClass: PlatformSchoolClass) {
    const why = reason.trim();
    if (!why) return;
    if (!window.confirm(`Move ${schoolClass.name} (${children(schoolClass.students)}) from ${schoolName} to home?\n\nThey leave the school and can no longer sign in with the class code. Their progress is kept. Each child gets Home access once a parent with a RELIQ at Home plan links them (${schoolClass.parentLinked} already linked).`)) return;
    setBusyClassId(schoolClass.classId);
    setError(null);
    setResult(null);
    try {
      const outcome = await adminCommand<MoveResult>({ action: "moveClassToHome", classId: schoolClass.classId, reason: why }, "The class could not be moved");
      setResult({ classId: schoolClass.classId, className: schoolClass.name, outcome });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The class could not be moved");
    } finally {
      setBusyClassId(null);
    }
  }

  const visible = result ? classes.filter((schoolClass) => schoolClass.classId !== result.classId) : classes;

  return (
    <AdminCard
      title="Move a class to home"
      detail="When a school stops using RELIQ, its children can carry on at home. Everything they've done is kept; they get Home access when a parent with a RELIQ at Home plan links them with their Explorer Code. Do this only after the school's last day."
    >
      {result ? (
        <div className={`${ADMIN_SUCCESS} mb-4`}>
          <p>Moved {children(result.outcome.moved)} from {result.className}. {result.outcome.homeAccessNow} {result.outcome.homeAccessNow === 1 ? "has" : "have"} Home access now from a family&apos;s plan.</p>
          {result.outcome.renamed.length ? (
            <>
              <p className="mt-2 font-normal text-[#121314]">These usernames were shared with another child, so each has a new one for signing in at home. Parents see it on the child&apos;s Login page.</p>
              <ul className="mt-1 list-disc pl-5 font-normal text-[#121314]">
                {result.outcome.renamed.map((entry) => <li key={entry.studentId}>{entry.name}: {entry.from ?? "no username"} → <span className="font-mono">{entry.to}</span></li>)}
              </ul>
            </>
          ) : null}
        </div>
      ) : null}
      {error ? <p role="alert" className={`${ADMIN_ERROR} mb-4`}>{error}</p> : null}
      {visible.length ? (
        <>
          <label className="mb-4 flex flex-wrap items-center gap-3 text-sm font-bold">
            Reason
            <input value={reason} onChange={(event) => setReason(event.target.value)} placeholder="e.g. School not continuing in 2027" className={`${ADMIN_CONTROL} w-72`} />
            {reason.trim() ? null : <span className="text-xs font-semibold text-[#5A5E63]">Type a reason to move a class</span>}
          </label>
          <ul className="divide-y divide-[#F1F2EE] overflow-hidden rounded-xl border border-[#E3E5E0]">
            {visible.map((schoolClass) => (
              <li key={schoolClass.classId} className="grid gap-3 p-4 text-sm sm:grid-cols-[1fr_auto] sm:items-center">
                <p>
                  <b>{schoolClass.name}</b>{schoolClass.academicYear ? <span className="text-[#5A5E63]"> · {schoolClass.academicYear}</span> : null}
                  <span className="block text-xs text-[#5A5E63]">{children(schoolClass.students)} · {schoolClass.parentLinked} linked by a parent</span>
                </p>
                <button type="button" disabled={!reason.trim() || busyClassId !== null} onClick={() => move(schoolClass)} className={adminButton("danger", "sm")}>
                  {busyClassId === schoolClass.classId ? "Moving…" : "Move to home"}
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <AdminEmpty>No classes with children in them.</AdminEmpty>
      )}
    </AdminCard>
  );
}
