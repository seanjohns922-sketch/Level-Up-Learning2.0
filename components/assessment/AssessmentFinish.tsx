"use client";

import { TrendingUp } from "lucide-react";
import CanonicalStudentAvatar from "@/components/avatar/CanonicalStudentAvatar";
import FinishStage from "@/components/finish/FinishStage";
import { FinishActions, FinishExplorer, FinishKicker, FinishLine, FinishMedal, FinishPanel, FinishPanelTitle, FinishTitle, type FinishAction } from "@/components/finish/FinishParts";

/** Pre-test to post-test growth; `note` qualifies it (for example, how long between the two tests). */
export type AssessmentGrowth = { from: number; to: number; strongest?: string; keepPractising?: string; note?: string };

/**
 * The end of a pre-test or a passed post-test, in the realm it belongs to: the score medal (juniors starting
 * a path see their explorer instead of a placement percentage), what it means, the weeks ahead or how much
 * the child grew, and one big way forward.
 */
export default function AssessmentFinish({
  realmId,
  levelLabel,
  kicker,
  title,
  line,
  passed,
  junior,
  score,
  total,
  percent,
  path,
  growth,
  primary,
  secondary,
  speech,
  speechKey,
}: {
  realmId: string;
  /** "Level 3", "Ground Level". */
  levelLabel: string;
  kicker: string;
  title: string;
  line: string;
  passed: boolean;
  junior: boolean;
  score: number;
  total: number;
  percent: number;
  /** The weeks the pathway covers, with the one it starts at. */
  path?: { weeks: number[]; start: number } | null;
  growth?: AssessmentGrowth | null;
  primary: FinishAction;
  secondary: FinishAction[];
  speech: string;
  speechKey: string;
}) {
  const band = junior ? "junior" : "senior";
  const stage = { realmId, levelLabel, band, tone: passed ? "best" : "notyet", speech, speechKey } as const;
  const medal = <FinishMedal percent={percent} score={junior ? undefined : score} total={total} tone={passed ? "win" : "notyet"} size={junior ? 200 : 240} />;

  if (junior) {
    return (
      <FinishStage {...stage}>
        <div className="flex flex-col items-center gap-5 text-center">
          <FinishKicker>{kicker}</FinishKicker>
          <FinishTitle size="xl">{title}</FinishTitle>
          {passed ? medal : <FinishExplorer><CanonicalStudentAvatar height={220} /></FinishExplorer>}
          <FinishLine>{line}</FinishLine>
          <div className="mt-1 w-[540px] max-w-full">
            <FinishActions band="junior" primary={primary} secondary={secondary.slice(0, 1)} />
          </div>
        </div>
      </FinishStage>
    );
  }

  return (
    <FinishStage {...stage}>
      <div className="grid w-full max-w-[1120px] items-center gap-8 md:grid-cols-[minmax(0,0.75fr)_minmax(0,1.25fr)] md:gap-10">
        <div className="flex flex-col items-center gap-4">{medal}</div>
        <div className="flex min-w-0 flex-col gap-4">
          <div><FinishKicker>{kicker}</FinishKicker></div>
          <FinishTitle>{title}</FinishTitle>
          <FinishLine>{line}</FinishLine>
          {path && path.weeks.length > 0 ? (
            <FinishPanel delay={0.8} className="!p-4">
              <div className="font-[family-name:var(--font-display)] text-[11px] font-black uppercase tracking-[0.16em] text-[var(--ink-dim)]">
                Your {levelLabel} path · {path.weeks.length} week{path.weeks.length === 1 ? "" : "s"}
              </div>
              <div className="mt-3 grid gap-1.5" style={{ gridTemplateColumns: `repeat(${Math.min(12, path.weeks.length)}, minmax(0, 1fr))` }}>
                {path.weeks.map((week) => (
                  <div
                    key={week}
                    className={`grid h-11 place-items-center rounded-xl font-[family-name:var(--font-display)] text-base font-black ${week === path.start ? "bg-gradient-to-b from-[var(--btn-hi)] to-[var(--btn-lo)] text-[var(--btn-ink)] shadow-[0_0_0_2px_#ffd76a]" : "bg-white/10 text-white/70"}`}
                  >
                    {week}
                  </div>
                ))}
              </div>
              <p className="mt-2.5 text-sm font-bold text-[var(--ink)]">3 lessons and a quiz each week. Your RELIQ card waits at the end.</p>
            </FinishPanel>
          ) : null}
          {growth ? (
            <FinishPanel delay={0.8} className="!p-4">
              <FinishPanelTitle icon={TrendingUp}>How much you grew</FinishPanelTitle>
              <div className="mt-3 flex items-center gap-4">
                <div className="text-center">
                  <div className="font-[family-name:var(--font-display)] text-[11px] font-black tracking-[0.14em] text-[var(--ink-dim)]">PRE-TEST</div>
                  <div className="font-[family-name:var(--font-display)] text-3xl font-black text-white/70">{growth.from}%</div>
                </div>
                <div className="relative h-3 flex-1 overflow-hidden rounded-full bg-white/10" aria-hidden>
                  <div className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-[var(--btn-mid)] to-[#ffd76a]" style={{ width: `${growth.to}%` }} />
                  <div className="absolute inset-y-0 w-[3px] rounded-full bg-white/50" style={{ left: `${growth.from}%` }} />
                </div>
                <div className="text-center">
                  <div className="font-[family-name:var(--font-display)] text-[11px] font-black tracking-[0.14em] text-[var(--ink-dim)]">POST-TEST</div>
                  <div className="font-[family-name:var(--font-display)] text-3xl font-black text-[#ffd76a]">{growth.to}%</div>
                </div>
              </div>
              {growth.strongest || growth.keepPractising ? (
                <p className="mt-2 text-sm font-bold text-[var(--ink)]">
                  {growth.strongest ? `Biggest jump: ${growth.strongest}.` : ""} {growth.keepPractising ? `Keep practising: ${growth.keepPractising}.` : ""}
                </p>
              ) : null}
              {growth.note ? <p className="mt-1 text-xs font-semibold text-[var(--ink-dim)]">{growth.note}</p> : null}
            </FinishPanel>
          ) : null}
          <FinishActions delay={1.1} primary={primary} secondary={secondary.slice(0, 2)} />
        </div>
      </div>
    </FinishStage>
  );
}
