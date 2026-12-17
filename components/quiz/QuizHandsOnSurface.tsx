"use client";

import type { ReactNode } from "react";
import ReadAloudBtn from "@/components/ReadAloudBtn";

/** The panel a weekly-quiz question's hands-on part sits in, above its usual answer box or choices. */
export default function QuizHandsOnSurface({ children, hint, action }: { children: ReactNode; hint?: string; action?: ReactNode }) {
  return (
    <div data-hands-on className="mb-4 space-y-3 rounded-lg border border-cyan-900/15 bg-[#f8fbfc] p-4 text-slate-950 shadow-[0_8px_24px_rgba(15,23,42,0.08)] sm:p-5">
      {children}
      {hint || action ? (
        <div className="flex flex-wrap items-center justify-center gap-3">
          {hint ? <p className="m-0 flex items-center gap-2 text-center text-base font-bold text-[#3f5f59]">{hint}<ReadAloudBtn text={hint} size="sm" /></p> : null}
          {action}
        </div>
      ) : null}
    </div>
  );
}
