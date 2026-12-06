"use client";

import { Library, Map as MapIcon, RotateCcw, BookOpen, TrendingUp } from "lucide-react";
import { PostTestNotYet } from "@/components/assessment/PostTestNotYet";
import FinishStage from "@/components/finish/FinishStage";
import StudentAvatar from "@/components/avatar/StudentAvatar";
import { FinishActions, FinishExplorer, FinishKicker, FinishLine, FinishMedal, FinishPanel, FinishReward, FinishTitle } from "@/components/finish/FinishParts";
import { realmFixture } from "./realmFixtures";
import { levelFor, levelLabelFor, type PreviewOptions } from "./types";

const REALM_QUERY = (realm: string) => (realm === "number" ? "" : `&realm_id=${realm}`);

/** Strips the RELIQ card (and the fog cinematic) from the live results page in the iframe, so "today" shows the page itself. */
function TodayResults({ query }: { query: string }) {
  return <iframe title="Results today" src={`/results?${query}&teacher_preview=1`} className="fixed inset-0 h-dvh w-screen border-0" />;
}

/** Pre-test results: the page under the RELIQ card (reached when the card has been seen, or from the level map). */
export function PretestScreen({ v, band, result, realm, replay }: PreviewOptions & { replay: () => void }) {
  const level = levelFor(band);
  const passed = result === "pass";
  const score = passed ? 27 : 11;
  if (v === "today") return <TodayResults query={`year=${encodeURIComponent(level)}&score=${score}&total=30${REALM_QUERY(realm)}`} />;
  const percent = Math.round((score / 30) * 100);
  const levelLabel = levelLabelFor(band);
  const next = band === "junior" ? "Level 2" : "Level 5";
  const weeks = Array.from({ length: 12 }, (_, i) => i + 1);
  const junior = band === "junior";

  if (junior) {
    return (
      <FinishStage realmId={realm} levelLabel={`${levelLabel} pre-test`} band="junior" tone={passed ? "win" : "notyet"} speech={passed ? `You know ${levelLabel} already! Next, the ${next} pre-test.` : `Your path is ready. Start with Week 1.`}>
        <div className="flex flex-col items-center gap-5 text-center">
          <FinishKicker>{passed ? "PRE-TEST PASSED" : "PRE-TEST DONE"}</FinishKicker>
          <FinishTitle size="xl">{passed ? "You know this!" : "Your path is ready!"}</FinishTitle>
          {/* Juniors don't see a placement percentage when the path starts: the explorer instead. */}
          {passed ? <FinishMedal percent={percent} tone="win" size={200} /> : <FinishExplorer><StudentAvatar height={220} /></FinishExplorer>}
          <div className="mt-1 w-[540px] max-w-full">
            <FinishActions band="junior" primary={passed ? { label: `${next} pre-test`, detail: "Show what you know", onClick: replay } : { label: "Start Week 1", detail: "Your first lesson", onClick: replay, icon: MapIcon }} />
          </div>
        </div>
      </FinishStage>
    );
  }

  return (
    <FinishStage realmId={realm} levelLabel={`${levelLabel} pre-test`} tone={passed ? "win" : "notyet"} speech={passed ? `Pre-test passed. You scored ${score} out of 30. Up next: the ${next} pre-test.` : `Your path is ready. You scored ${score} out of 30. Your ${levelLabel} pathway starts at Week 1.`}>
      <div className="grid w-full max-w-[1120px] grid-cols-[minmax(0,0.75fr)_minmax(0,1.25fr)] items-center gap-10">
        <div className="flex flex-col items-center gap-4">
          <FinishMedal percent={percent} score={score} total={30} tone={passed ? "win" : "notyet"} size={250} />
        </div>
        <div className="flex flex-col gap-4">
          <div><FinishKicker>{passed ? "PRE-TEST PASSED" : `${levelLabel.toUpperCase()} PRE-TEST`}</FinishKicker></div>
          <FinishTitle>{passed ? `${levelLabel} mastered!` : "Your path is ready!"}</FinishTitle>
          <FinishLine>{passed ? `Strong result. You can skip ${levelLabel} and try ${next}.` : "Every week below is your adventure. Start with Week 1."}</FinishLine>
          {passed ? null : (
            <FinishPanel delay={0.8} className="!p-4">
              <div className="font-[family-name:var(--font-display)] text-[11px] font-black tracking-[0.16em] text-[var(--ink-dim)]">YOUR {levelLabel.toUpperCase()} PATH · 12 WEEKS</div>
              <div className="mt-3 grid grid-cols-12 gap-1.5">
                {weeks.map((week) => (
                  <div key={week} className={`grid h-11 place-items-center rounded-xl font-[family-name:var(--font-display)] text-base font-black ${week === 1 ? "bg-gradient-to-b from-[var(--btn-hi)] to-[var(--btn-lo)] text-[var(--btn-ink)] shadow-[0_0_0_2px_#ffd76a]" : "bg-white/8 text-white/70"}`}>{week}</div>
                ))}
              </div>
              <p className="mt-2.5 text-sm font-bold text-[var(--ink)]">3 lessons and a quiz each week. Your RELIQ card waits at the end.</p>
            </FinishPanel>
          )}
          <FinishActions
            delay={1.1}
            primary={passed ? { label: `${next} pre-test`, detail: "Show what you know", onClick: replay } : { label: "Start Week 1", detail: "Go to the Week 1 gate", onClick: replay, icon: MapIcon }}
            secondary={[{ label: "My RELIQS", onClick: replay, icon: Library }]}
          />
        </div>
      </div>
    </FinishStage>
  );
}

/** Post-test results: pass (level mastered, growth, next level) or not yet (the plan to try again). */
export function PosttestScreen({ v, band, result, realm, replay }: PreviewOptions & { replay: () => void }) {
  const level = levelFor(band);
  const levelLabel = levelLabelFor(band);
  const passed = result === "pass";
  const score = passed ? 27 : 22;
  const percent = Math.round((score / 30) * 100);
  const next = band === "junior" ? "Level 2" : "Level 5";
  const fx = realmFixture(realm, band);
  const [first, second] = fx.posttestPlan;
  if (v === "today") {
    if (passed) return <TodayResults query={`year=${encodeURIComponent(level)}&score=${score}&total=30&posttest=1${REALM_QUERY(realm)}`} />;
    return (
      <PostTestNotYet
        realmId={realm as never} realmName={fx.name} levelLabel={levelLabel} levelNumber={band === "junior" ? 1 : 4} year={level}
        score={score} total={30} percent={percent}
        planWeeks={fx.posttestPlan}
        strengths={fx.strengths}
        growth={{ from: 37, to: percent, ...fx.growth }}
        speech="Post-test result." speechKey="preview-posttest"
        onStartWeek={replay} onPractise={replay} onReview={replay} onRetry={replay} onBack={replay}
      />
    );
  }
  const junior = band === "junior";
  if (passed) {
    return (
      <FinishStage realmId={realm} levelLabel={`${levelLabel} post-test`} band={band} tone="best" speech={`Level mastered. You scored ${score} out of 30. You grew from 37 percent to ${percent} percent. ${next} is now open.`}>
        <div className={junior ? "flex flex-col items-center gap-5 text-center" : "grid w-full max-w-[1120px] grid-cols-[minmax(0,0.75fr)_minmax(0,1.25fr)] items-center gap-10"}>
          <div className="flex flex-col items-center gap-4">
            {junior ? <><FinishKicker>POST-TEST PASSED</FinishKicker><FinishTitle size="xl">{levelLabel} done!</FinishTitle></> : null}
            <FinishMedal percent={percent} score={junior ? undefined : score} total={30} size={junior ? 200 : 250} />
            <FinishReward amount={1000} delay={1.2} size={junior ? "lg" : "md"} />
          </div>
          <div className={`flex flex-col gap-4 ${junior ? "items-center" : ""}`}>
            {junior ? null : <><div><FinishKicker>POST-TEST PASSED</FinishKicker></div><FinishTitle>{levelLabel} mastered!</FinishTitle><FinishLine>Your RELIQ card is yours and {next} is open.</FinishLine></>}
            {junior ? null : (
              <FinishPanel delay={0.8} className="!p-4">
                <div className="flex items-center gap-2 font-[family-name:var(--font-display)] text-sm font-black tracking-[0.14em] text-[#ffd76a]"><TrendingUp className="h-4 w-4" />HOW MUCH YOU GREW</div>
                <div className="mt-3 flex items-center gap-4">
                  <div className="text-center"><div className="font-[family-name:var(--font-display)] text-[11px] font-black tracking-[0.14em] text-[var(--ink-dim)]">PRE-TEST</div><div className="font-[family-name:var(--font-display)] text-3xl font-black text-white/70">37%</div></div>
                  <div className="relative h-3 flex-1 overflow-hidden rounded-full bg-white/10"><div className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-[var(--btn-mid)] to-[#ffd76a]" style={{ width: `${percent}%` }} /><div className="absolute inset-y-0 rounded-full bg-white/50" style={{ left: "37%", width: 3 }} /></div>
                  <div className="text-center"><div className="font-[family-name:var(--font-display)] text-[11px] font-black tracking-[0.14em] text-[var(--ink-dim)]">POST-TEST</div><div className="font-[family-name:var(--font-display)] text-3xl font-black text-[#ffd76a]">{percent}%</div></div>
                </div>
                <p className="mt-2 text-sm font-bold text-[var(--ink)]">Biggest jump: {fx.growth.strongest}. Keep practising: {fx.growth.keepPractising}.</p>
              </FinishPanel>
            )}
            <div className={junior ? "w-[540px] max-w-full" : ""}>
              <FinishActions band={band} delay={1.3} primary={{ label: `Start ${next}`, detail: "Week 1 · Lesson 1", onClick: replay }} secondary={[{ label: "My RELIQS", onClick: replay, icon: Library }]} />
            </div>
          </div>
        </div>
      </FinishStage>
    );
  }
  return (
    <FinishStage realmId={realm} levelLabel={`${levelLabel} post-test`} band={band} tone="notyet" speech={`So close. You scored ${score} out of 30. You need 26 to pass. That's 4 more. Practise Week ${first!.week} and Week ${second!.week}, then try again whenever you're ready.`}>
      <div className="grid w-full max-w-[1120px] grid-cols-[minmax(0,0.75fr)_minmax(0,1.25fr)] items-center gap-10">
        <div className="flex flex-col items-center gap-4">
          <FinishMedal percent={percent} score={score} total={30} tone="notyet" size={250} />
          <span className="rounded-full border-2 border-[#ffc46b]/50 bg-[#ffc46b]/10 px-4 py-2 font-[family-name:var(--font-display)] font-black text-[#ffe2bd]">4 more right to pass</span>
        </div>
        <div className="flex flex-col gap-4">
          <div><FinishKicker>{levelLabel.toUpperCase()} POST-TEST</FinishKicker></div>
          <FinishTitle>So close!</FinishTitle>
          <FinishLine>You grew from 37% to {percent}%. Two weeks to practise, then try again whenever you like.</FinishLine>
          <div className="grid grid-cols-2 gap-2.5">
            {fx.posttestPlan.map((plan, i) => (
              <FinishPanel key={plan.week} delay={0.8 + i * 0.08} className="!p-3.5">
                <div className="font-[family-name:var(--font-display)] text-[11px] font-black tracking-[0.14em] text-[#ffc46b]">{i === 0 ? "UP NEXT" : "THEN"} · WEEK {plan.week}</div>
                <div className="mt-1 text-[15px] font-bold leading-snug text-white">{plan.skill}</div>
              </FinishPanel>
            ))}
          </div>
          <FinishActions delay={1.1} primary={{ label: `Practise Week ${first!.week}`, detail: first!.skill, onClick: replay }}
            secondary={[{ label: "My answers", onClick: replay, icon: BookOpen }, { label: "Try again", onClick: replay, icon: RotateCcw }]} />
        </div>
      </div>
    </FinishStage>
  );
}
