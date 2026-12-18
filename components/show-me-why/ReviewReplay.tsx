"use client";

import { useState } from "react";
import { RotateCcw } from "lucide-react";
import { ReplayStage } from "@/components/show-me-why/ReplayStage";
import type { ReplayPlan } from "@/lib/show-me-why";

/** A "Show me why" replay on a light review card: a dark stage and its own Watch again. */
export function ReviewReplay({ plan }: { plan: ReplayPlan }) {
  const [plays, setPlays] = useState(0);
  return (
    <div className="mt-3 rounded-2xl bg-slate-900 p-2 text-white">
      <ReplayStage key={plays} plan={plan} />
      <div className="mt-2 flex justify-end">
        <button type="button" onClick={() => setPlays((n) => n + 1)} className="inline-flex min-h-11 items-center gap-2 rounded-xl border-2 border-white/30 bg-white/10 px-3 text-sm font-extrabold text-white transition hover:bg-white/20">
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          Watch again
        </button>
      </div>
    </div>
  );
}
