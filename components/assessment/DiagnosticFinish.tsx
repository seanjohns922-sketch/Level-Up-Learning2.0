"use client";

import { Check } from "lucide-react";
import FinishStage from "@/components/finish/FinishStage";
import { FinishActions, FinishKicker, FinishLine, FinishPanel, FinishTitle } from "@/components/finish/FinishParts";
import { AC_STRANDS } from "@/lib/curriculum/ac-standards";

/**
 * The end of the whole-maths diagnostic (all six strands saved), or the "session closed" pause between
 * school sessions. A whole-program moment, so it stands in the kids' violet rather than one realm.
 */
export default function DiagnosticFinish({ closed = false, onContinue }: { closed?: boolean; onContinue: () => void }) {
  const title = closed ? "Saved for next time" : "All six done!";
  const line = closed
    ? "Your maths check is safely saved. You can carry on at school when your teacher opens the next session."
    : "You tried every strand. Your results are saved, so your lessons can start in the right place.";
  return (
    <FinishStage realmId={null} levelLabel="Maths check" tone={closed ? "calm" : "win"} band="junior" speech={`${title} ${line} Press Back to my world.`}>
      <div className="flex w-full max-w-[820px] flex-col items-center gap-5 text-center">
        <FinishKicker>{closed ? "SCHOOL MATHS CHECK" : "MATHS CHECK"}</FinishKicker>
        <FinishTitle>{title}</FinishTitle>
        <FinishLine>{line}</FinishLine>
        {closed ? null : (
          <FinishPanel delay={0.7} className="w-full !p-4">
            <ul className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {Object.values(AC_STRANDS).map((strand) => (
                <li key={strand.label} className="flex flex-col items-center gap-2 rounded-2xl bg-white/5 px-2 py-3">
                  <span className="grid h-11 w-11 place-items-center rounded-full bg-gradient-to-b from-[#ffe9a6] to-[#f5a524] text-[#2a1600] shadow-[0_0_18px_rgb(255_215_106/0.5)]">
                    <Check className="h-6 w-6" strokeWidth={3.5} aria-hidden />
                  </span>
                  <span className="font-[family-name:var(--font-display)] text-sm font-black text-white">{strand.label}</span>
                </li>
              ))}
            </ul>
          </FinishPanel>
        )}
        <div className="w-full max-w-[560px]">
          <FinishActions band="junior" delay={1} primary={{ label: "Back to my world", detail: "Your realms are waiting", onClick: onContinue }} />
        </div>
      </div>
    </FinishStage>
  );
}
