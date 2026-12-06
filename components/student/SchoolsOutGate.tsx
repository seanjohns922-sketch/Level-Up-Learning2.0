"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Moon } from "lucide-react";
import ReadAloudBtn from "@/components/ReadAloudBtn";
import { supabase } from "@/lib/supabase";
import { clearActiveStudentSession, getActiveStudentIdentity, getStudentSessionToken } from "@/lib/studentIdentity";
import {
  SCHOOL_HOURS_CHECK_INTERVAL_MS,
  SCHOOLS_OUT_MESSAGE,
  isMidActivityPath,
  parseLearningWindow,
  schoolHoursGateApplies,
} from "@/lib/school-hours-gate";

/** The friendly screen a school student sees outside school hours without home access. No prices. */
export function SchoolsOutScreen({ onDone }: { onDone: () => void }) {
  return (
    <div className="fixed inset-0 z-[2147483200] grid place-items-center bg-[#140a2e]/90 p-4" role="dialog" aria-modal="true" aria-labelledby="schools-out-title">
      <div className="w-full max-w-md rounded-3xl bg-[radial-gradient(90%_60%_at_50%_25%,#5b3fd1_0%,#2a1a6e_60%,#160d3d_100%)] p-7 text-center text-white shadow-2xl">
        <div className="flex justify-end"><ReadAloudBtn text={SCHOOLS_OUT_MESSAGE} /></div>
        <span className="mx-auto grid h-24 w-24 place-items-center rounded-[28px] bg-white/10 text-amber-200">
          <Moon className="h-14 w-14" aria-hidden="true" />
        </span>
        <h2 id="schools-out-title" className="mt-5 text-4xl font-black leading-none">School&apos;s out!</h2>
        <p className="mx-auto mt-3 max-w-xs text-lg font-bold text-white/85">Ask a grown-up about RELIQ at home.</p>
        <p className="mx-auto mt-2 max-w-xs text-sm font-semibold text-white/65">Your learning is saved. See you at school!</p>
        <button type="button" onClick={onDone} className="mt-6 min-h-12 rounded-2xl bg-amber-300 px-8 text-lg font-black text-[#2a1a6e] hover:bg-amber-200">OK</button>
      </div>
    </div>
  );
}

/** Asks the server, now and then, whether a signed-in student may keep learning. */
export default function SchoolsOutGate() {
  const pathname = usePathname() ?? "/";
  const router = useRouter();
  const [closed, setClosed] = useState(false);
  const lastChecked = useRef(0);

  const check = useCallback(async (force = true) => {
    const { studentId } = getActiveStudentIdentity();
    if (!studentId || !getStudentSessionToken()) return;
    // Moving between screens re-checks at most once a minute.
    if (!force && Date.now() - lastChecked.current < 60_000) return;
    lastChecked.current = Date.now();
    const { data, error } = await supabase.rpc("get_student_learning_window_secure", { p_student_id: studentId });
    // The server enforces the rule; if it can't answer here, don't block the child.
    if (error) return;
    setClosed(parseLearningWindow(data)?.allowed === false);
  }, []);

  useEffect(() => {
    if (!schoolHoursGateApplies(pathname)) return;
    const first = window.setTimeout(() => void check(false), 0);
    const timer = window.setInterval(() => void check(), SCHOOL_HOURS_CHECK_INTERVAL_MS);
    const onVisible = () => { if (document.visibilityState === "visible") void check(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [pathname, check]);

  if (!closed || !schoolHoursGateApplies(pathname) || isMidActivityPath(pathname)) return null;
  return (
    <SchoolsOutScreen
      onDone={() => {
        clearActiveStudentSession();
        setClosed(false);
        router.replace("/login");
      }}
    />
  );
}
