"use client";

import { Check, Compass, Globe2 } from "lucide-react";
import ReadAloudBtn from "@/components/ReadAloudBtn";
import FinishStage from "@/components/finish/FinishStage";
import { FinishActions, FinishKicker, FinishLine, FinishMedal, FinishPanel, FinishTitle } from "@/components/finish/FinishParts";
import { realmFixture } from "./realmFixtures";
import type { PreviewOptions } from "./types";

/** Levels 7–8 assessment end. pass = Level 7 post-test passed; not yet = Level 7 pre-test done. */
export function ExtensionScreen({ v, band, result, realm, replay }: PreviewOptions & { replay: () => void }) {
  const post = result === "pass";
  const fx = realmFixture(realm, band);
  if (v === "today") {
    // Copy of the inline "saved" screen in components/assessment/*ExtensionAssessment.tsx (six copies).
    return (
      <main className="grid min-h-screen place-items-center bg-[#001b18] p-6 text-white">
        <div className="max-w-lg text-center">
          <h1 className="text-3xl font-black">Level 7 {post ? "post-test" : "pre-test"} saved</h1>
          <p className="my-5">Your teacher can review your answers and progress.</p>
          <button className="rounded-xl bg-teal-400 px-5 py-3 font-bold text-teal-950" onClick={replay}>Back to my world</button>
        </div>
      </main>
    );
  }
  return (
    <FinishStage realmId={fx.realm} levelLabel={`Level 7 ${post ? "post-test" : "pre-test"}`} tone={post ? "best" : "win"} speech={post ? "Level 7 mastered. You scored 27 out of 30. The Expedition's next cave is open." : "Pre-test done. Your Level 7 Expedition is ready. Start with Cave 1."}>
      <div className="grid w-full max-w-[1120px] grid-cols-[minmax(0,0.75fr)_minmax(0,1.25fr)] items-center gap-10">
        <div className="flex flex-col items-center gap-4">
          <FinishMedal percent={post ? 90 : 53} score={post ? 27 : 16} total={30} tone={post ? "win" : "notyet"} size={250} />
        </div>
        <div className="flex flex-col gap-4">
          <div><FinishKicker icon={Compass}>{post ? "POST-TEST PASSED" : "PRE-TEST DONE"}</FinishKicker></div>
          <FinishTitle>{post ? "Level 7 mastered!" : "Your Expedition is ready!"}</FinishTitle>
          <FinishLine>{post ? `${fx.name}, Level 7. The stronghold of Level 8 is open.` : "Seven caves to explore. Your teacher can see your answers too."}</FinishLine>
          <FinishActions delay={1} primary={post ? { label: "Into Level 8", detail: `The ${fx.name} stronghold`, onClick: replay } : { label: "Start Cave 1", detail: `Week 1 · ${fx.unit} 1`, onClick: replay }} secondary={[{ label: "My world", onClick: replay, icon: Globe2 }]} />
        </div>
      </div>
    </FinishStage>
  );
}

const STRANDS = ["Number", "Measurement", "Space", "Statistics", "Patterns", "Chance"];

/** The school diagnostic, all six strands finished. */
export function DiagnosticScreen({ v, realm, replay }: PreviewOptions & { replay: () => void }) {
  if (v === "today") {
    const completionText = "Diagnostic complete. Your six strand results and overall maths level are saved for your teacher.";
    return (
      <main className="grid min-h-screen place-items-center bg-slate-950 p-6 text-center text-white">
        <div>
          <h1 className="text-3xl font-black">Diagnostic complete</h1>
          <p className="mt-2 text-slate-300">Your six strand results and overall maths level are saved for your teacher.</p>
          <ReadAloudBtn text={completionText} className="mt-4" />
          <button type="button" onClick={replay} className="mt-5 block w-full rounded-xl bg-teal-400 px-5 py-3 font-black text-slate-950">Return to my world</button>
        </div>
      </main>
    );
  }
  return (
    <FinishStage realmId={realm} levelLabel="Maths check" tone="win" speech="Maths check complete. All six strands are done and saved. Well done for trying every question.">
      <div className="flex w-full max-w-[820px] flex-col items-center gap-5 text-center">
        <FinishKicker>MATHS CHECK</FinishKicker>
        <FinishTitle>All six done!</FinishTitle>
        <FinishLine>You tried every strand. Your results are saved, so your lessons can start in the right place.</FinishLine>
        <FinishPanel delay={0.7} className="w-full !p-4">
          <div className="grid grid-cols-6 gap-2">
            {STRANDS.map((strand, i) => (
              <div key={strand} className="flex flex-col items-center gap-2 rounded-2xl bg-white/5 px-2 py-3">
                <span className="grid h-11 w-11 place-items-center rounded-full bg-gradient-to-b from-[#ffe9a6] to-[#f5a524] text-[#2a1600] shadow-[0_0_18px_rgb(255_215_106/0.5)]" style={{ animation: `none` }}><Check className="h-6 w-6" strokeWidth={3.5} aria-hidden /></span>
                <span className="font-[family-name:var(--font-display)] text-sm font-black text-white">{strand}</span>
                <span className="sr-only">{i + 1} of 6 done</span>
              </div>
            ))}
          </div>
        </FinishPanel>
        <div className="w-full max-w-[560px]"><FinishActions band="junior" delay={1} primary={{ label: "Back to my world", detail: "Your realms are waiting", onClick: replay }} /></div>
      </div>
    </FinishStage>
  );
}
