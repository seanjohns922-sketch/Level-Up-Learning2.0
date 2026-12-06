"use client";

import { useEffect, useState, type ComponentType } from "react";
import { Frown, Lightbulb, Meh, Smile, Zap } from "lucide-react";
import CanonicalStudentAvatar from "@/components/avatar/CanonicalStudentAvatar";
import FinishStage from "@/components/finish/FinishStage";
import { FinishActions, FinishExplorer, FinishKicker, FinishLine, FinishPanel, FinishPanelTitle, FinishStars, FinishStats, FinishTitle, FinishXp } from "@/components/finish/FinishParts";
import { supabase } from "@/lib/supabase";
import { ACTIVE_STUDENT_KEY } from "@/data/progress";
import { formatStudentLevelLabel, normalizeWorkingLevelLabel } from "@/lib/studentLevelLabel";
import Level7JourneyLinks from "./Level7JourneyLinks";
import { useBankedXp } from "./useBankedXp";

type Confidence = 1 | 2 | 3 | 4;
type ReflectionChoice =
  | "questions"
  | "understanding"
  | "speed"
  | "everything"
  | "not_sure";

const CONFIDENCE_OPTIONS: {
  value: Confidence;
  Icon: ComponentType<{ className?: string }>;
  label: string;
}[] = [
  { value: 1, Icon: Frown, label: "Really hard" },
  { value: 2, Icon: Meh, label: "A bit tricky" },
  { value: 3, Icon: Smile, label: "Got it" },
  { value: 4, Icon: Zap, label: "Too easy!" },
];

type Props = {
  lessonId: string;
  lessonTitle: string;
  level: string;
  /** Numeric level: 0 = Ground/Prep … 6 = Year 6. Drives the junior/senior split. */
  levelNumber?: number;
  week: number;
  accuracy: number;
  questionsAnswered: number;
  correctAnswers: number;
  /** Best combo chain reached this lesson. */
  bestChain?: number;
  /** Optional per-lesson skill bullets ("Finding the shortest object", …).
   *  Falls back to a single "Today you practised <lessonTitle>" line. */
  practisedSkills?: string[];
  /** What the student unlocks / does next, e.g. "Lesson 2" or "This week's Quiz". */
  nextUpLabel?: string;
  realmId?: string;
  copy?: {
    reflectionTitle?: string;
    reflectionPrompt?: string;
    reflectionOptions?: string[];
  };
  /** Resolve false to keep the student here (for example, the lesson has not saved yet). */
  onComplete: () => void | boolean | Promise<void | boolean>;
};

function bandFromProps(levelNumber: number | undefined, level: string): "junior" | "senior" {
  if (typeof levelNumber === "number") return levelNumber <= 2 ? "junior" : "senior";
  const n = Number((level || "").replace(/\D/g, ""));
  if (!Number.isFinite(n) || n === 0) return "junior"; // Prep / Ground
  return n <= 2 ? "junior" : "senior";
}

async function persistReflection(args: {
  lessonId: string;
  lessonTitle: string;
  level: string;
  week: number;
  confidence: Confidence | null;
  reflectionChoice: ReflectionChoice | null;
  accuracy: number;
  questionsAnswered: number;
}) {
  const studentId =
    typeof window !== "undefined" ? localStorage.getItem(ACTIVE_STUDENT_KEY) : null;

  // Local backup so a reflection is never lost (offline / RPC failure).
  try {
    if (typeof window !== "undefined") {
      const key = `lul:lesson-reflection:${studentId ?? "anon"}:${args.lessonId}`;
      localStorage.setItem(
        key,
        JSON.stringify({ ...args, savedAt: new Date().toISOString() })
      );
    }
  } catch {
    /* non-fatal */
  }

  if (!studentId || args.confidence === null) return;
  try {
    await supabase.rpc("save_lesson_reflection", {
      p_student_id: studentId,
      p_lesson_id: args.lessonId,
      p_lesson_title: args.lessonTitle,
      p_level: args.level,
      p_week: args.week,
      p_confidence: args.confidence,
      p_hardest_part: args.reflectionChoice,
      p_lesson_accuracy: Math.round(args.accuracy),
      p_questions_answered: args.questionsAnswered,
    });
  } catch {
    // Best-effort — don't block the student if save fails
  }
}

/** The lesson's finish screen (after Coach Review): stars, XP, how it went, and Continue. */
export default function LessonReflection({
  lessonId,
  lessonTitle,
  level,
  levelNumber,
  week,
  accuracy,
  questionsAnswered,
  correctAnswers,
  bestChain = 0,
  nextUpLabel,
  realmId,
  copy,
  onComplete,
}: Props) {
  // practisedSkills live on the Coach Review screen; this is the celebration and the confidence choice.
  const band = bandFromProps(levelNumber, level);
  const junior = band === "junior";
  const xp = useBankedXp("lesson");
  const stars = accuracy >= 85 ? 3 : accuracy >= 60 ? 2 : 1;
  const roundedAccuracy = Math.round(accuracy);
  const workingLevel = normalizeWorkingLevelLabel(level);
  const levelLabel = workingLevel ? formatStudentLevelLabel(workingLevel) : undefined;
  const title = copy?.reflectionTitle ?? (junior ? "Amazing work!" : "Nice work!");
  const where = week > 0 ? `${lessonTitle} · Week ${week}` : lessonTitle;
  const nextDetail = nextUpLabel ? `Next: ${nextUpLabel}` : undefined;

  const [saving, setSaving] = useState(false);

  // Celebration chime for juniors (best-effort; respects autoplay rules).
  useEffect(() => {
    if (band !== "junior" || typeof window === "undefined") return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const notes = [523.25, 659.25, 783.99]; // C5 E5 G5
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.value = freq;
        const start = ctx.currentTime + i * 0.12;
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(0.18, start + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.35);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.4);
      });
    } catch {
      /* audio blocked — fine */
    }
  }, [band]);

  async function finishWith(conf: Confidence | null, choice: ReflectionChoice | null) {
    setSaving(true);
    await persistReflection({
      lessonId,
      lessonTitle,
      level,
      week,
      confidence: conf,
      reflectionChoice: choice,
      accuracy,
      questionsAnswered,
    });
    if ((await onComplete()) === false) setSaving(false);
  }

  const journeyLinks = typeof levelNumber === "number" && levelNumber >= 7 && realmId
    ? <Level7JourneyLinks level={levelNumber} realm={realmId} week={week} />
    : null;
  const stage = { realmId: realmId ?? "number", levelLabel, tone: stars >= 2 ? "win" : "notyet", band } as const;

  // ── Junior: one column, huge stars and XP, one giant button ──
  if (junior) {
    const options = copy?.reflectionPrompt ? (copy.reflectionOptions?.length ? copy.reflectionOptions : ["I made a discovery!"]) : null;
    const speech = [
      `${title} Lesson complete.`,
      `${lessonTitle}.`,
      `You got ${stars} star${stars === 1 ? "" : "s"}.`,
      xp.spoken,
      options ? `${copy?.reflectionPrompt} Your choices are: ${options.join(", ")}.` : "Press Continue.",
    ].join(" ");
    return (
      <FinishStage {...stage} speech={speech}>
        <div className="flex w-full max-w-[980px] items-center justify-center gap-10">
          <div className="hidden md:block">
            <FinishExplorer><CanonicalStudentAvatar height={330} /></FinishExplorer>
          </div>
          <div className="flex flex-col items-center gap-5 text-center">
            <FinishKicker>LESSON COMPLETE</FinishKicker>
            <FinishTitle size="xl">{title}</FinishTitle>
            <FinishStars earned={stars} size={84} />
            <FinishXp xp={xp} size="lg" />
            {options ? <FinishLine delay={1.2}>{copy?.reflectionPrompt}</FinishLine> : null}
            <div className="mt-2 w-[460px] max-w-full">
              <FinishActions
                band="junior"
                disabled={saving}
                primary={{ label: options ? options[0] : "Continue", detail: options ? undefined : nextDetail, onClick: () => finishWith(null, null) }}
                secondary={(options ?? []).slice(1).map((label) => ({ label, onClick: () => finishWith(null, null) }))}
              />
            </div>
            {journeyLinks}
          </div>
        </div>
      </FinishStage>
    );
  }

  // ── Senior: the explorer and stars on the left; what happened, confidence and Continue on the right ──
  const speech = [
    `Lesson complete. ${title}`,
    `${where}.`,
    xp.spoken,
    `You got ${correctAnswers} of ${questionsAnswered} right. Your accuracy was ${roundedAccuracy} percent. Your best chain was ${bestChain}.`,
    `How confident do you feel now? Your choices are: ${CONFIDENCE_OPTIONS.map((option) => option.label).join(", ")}. Or press Continue.`,
  ].join(" ");
  return (
    <FinishStage {...stage} speech={speech}>
      <div className="grid w-full max-w-[1120px] items-center gap-8 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] md:gap-10">
        <div className="hidden flex-col items-center gap-4 md:flex">
          <FinishStars earned={stars} size={66} />
          <FinishExplorer><CanonicalStudentAvatar height={300} /></FinishExplorer>
        </div>
        <div className="flex flex-col gap-4">
          <div><FinishKicker>LESSON COMPLETE</FinishKicker></div>
          <div className="flex flex-wrap items-end gap-x-5 gap-y-3">
            <FinishTitle>{title}</FinishTitle>
            <FinishXp xp={xp} />
          </div>
          <FinishLine>{where}</FinishLine>
          <FinishStats
            stats={[
              { label: "Accuracy", value: `${roundedAccuracy}%`, accent: stars === 3 },
              { label: "Right", value: `${correctAnswers} of ${questionsAnswered}` },
              { label: "Best chain", value: String(bestChain) },
            ]}
          />
          <FinishPanel delay={0.95} className="!p-4">
            <FinishPanelTitle icon={Lightbulb}>How confident do you feel now?</FinishPanelTitle>
            <div className="mt-3 grid grid-cols-4 gap-2">
              {CONFIDENCE_OPTIONS.map(({ value, Icon, label }) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => finishWith(value, null)}
                  disabled={saving}
                  className="flex flex-col items-center gap-1.5 rounded-2xl border-2 border-white/15 bg-white/5 px-2 py-3 font-[family-name:var(--font-display)] text-sm font-extrabold text-[var(--ink)] transition hover:border-[#ffd76a] hover:bg-[#ffd76a]/15 active:scale-95 disabled:opacity-50"
                >
                  <Icon className="h-8 w-8" />
                  {label}
                </button>
              ))}
            </div>
          </FinishPanel>
          <FinishActions
            delay={1.15}
            disabled={saving}
            primary={{ label: "Continue", detail: nextDetail, onClick: () => finishWith(null, null) }}
          />
          {journeyLinks}
        </div>
      </div>
    </FinishStage>
  );
}
