"use client";

import { useMemo, useState } from "react";
import OptionReadAloudButton from "@/components/OptionReadAloudButton";
import ShapeTracePad from "@/components/starpath/ShapeTracePad";
import { TaskHeading } from "@/components/starpath/StarpathShapeTaskCard";
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { getL2Shape, l2ShapeSvg } from "@/data/activities/starpath/level2/l2-shapes";
import { useLessonLevel } from "@/lib/level1-look";

type FeatureTask = Extract<PracticeTask, { kind: "starpathShapeFeature" }>;

export function L2Shape({ id, colour, className }: { id: string; colour?: string; className?: string }) {
  const markup = useMemo(() => l2ShapeSvg(getL2Shape(id), { size: 120, colour }), [id, colour]);
  return (
    <span
      className={`${className ?? "h-24 w-24"} flex shrink-0 items-center justify-center [&>svg]:block [&>svg]:h-full [&>svg]:w-full`}
      role="img"
      aria-label={getL2Shape(id).label}
      dangerouslySetInnerHTML={{ __html: markup }}
    />
  );
}

const shapeCaption = (task: FeatureTask, index: number) => (task.shapes.length === 2 ? (index === 0 ? "Shape A" : "Shape B") : undefined);

/** The traced picture of a question, for a quiz review: its shape (or both), or the right answer's shape. */
export function ShapeFeatureReviewPicture({ task }: { task: FeatureTask }) {
  const shapeIds = task.shapes.length ? task.shapes.map((shape) => shape.id) : [task.options.find((option) => option.id === task.correctOptionId)?.shapeId].filter((id): id is string => Boolean(id));
  if (!shapeIds.length) return null;
  return <div className="mt-3 flex flex-wrap justify-center gap-4" data-trace-review>
    {shapeIds.map((id, index) => <ShapeTracePad key={`${id}-${index}`} shapeId={id} colour={task.shapes[index]?.colour} size={200} mode={task.mode} finished caption={shapeCaption(task, index)} />)}
  </div>;
}

/**
 * Level 2 lessons: trace the shape. One shape (or both, to compare) is traced before the choices
 * wake; when the choices are shapes, each can be traced to check it before choosing. Marking is as
 * before: the choice is the answer.
 */
function TraceFeatureTask({ task, onCorrect, onWrong }: { task: FeatureTask; onCorrect: (response?: string) => void; onWrong: (response?: string) => void }) {
  const [traced, setTraced] = useState<number[]>([]);
  const iconOptions = task.options.some((option) => option.shapeId);
  const awake = iconOptions || traced.length === task.shapes.length;
  const choose = (id: string) => (id === task.correctOptionId ? onCorrect(id) : onWrong(id));
  const pads = task.shapes.map((shape, index) => (
    <ShapeTracePad key={`${shape.id}-${index}`} shapeId={shape.id} colour={shape.colour} size={task.shapes.length === 2 ? 270 : 340} mode={task.mode}
      caption={shapeCaption(task, index)} onTraced={() => setTraced((done) => (done.includes(index) ? done : [...done, index]))} />
  ));

  if (iconOptions) {
    return <div className="mx-auto grid max-w-4xl grid-cols-3 gap-4" data-trace-options>
      {task.options.map((option) => (
        <div key={option.id} className="flex flex-col items-center gap-2 rounded-2xl border-2 border-violet-200 bg-white p-3 shadow-sm">
          <ShapeTracePad shapeId={option.shapeId!} size={190} mode={task.mode} />
          <button type="button" data-trace-choice={option.id} onClick={() => choose(option.id)}
            className="relative flex min-h-14 w-full items-center justify-center gap-2 rounded-xl border-2 border-violet-300 bg-violet-50 px-3 text-lg font-black text-indigo-950 transition hover:border-violet-500 active:scale-[0.98]">
            This one
          </button>
          <OptionReadAloudButton text={option.label} />
        </div>
      ))}
    </div>;
  }

  return <div className={`mx-auto flex max-w-5xl flex-col items-center gap-5 ${task.shapes.length === 1 ? "lg:flex-row lg:items-start" : ""}`}>
    <div className="flex flex-wrap justify-center gap-5">{pads}</div>
    <div className="flex w-full min-w-0 flex-1 flex-col gap-3">
      <div data-trace-choices={awake ? "awake" : "asleep"} className={`grid gap-3 ${task.options.length <= 2 ? "grid-cols-2" : "grid-cols-1 sm:grid-cols-3"}`}>
        {task.options.map((option) => (
          <button key={option.id} type="button" disabled={!awake} onClick={() => choose(option.id)}
            className="relative flex min-h-20 items-center justify-center gap-2 rounded-2xl border-2 border-violet-200 bg-white px-4 py-3 shadow-sm transition hover:-translate-y-0.5 hover:border-violet-400 active:scale-[0.98] disabled:opacity-45 disabled:hover:translate-y-0">
            <span className="text-lg font-black leading-snug text-indigo-950 sm:text-xl">{option.label}</span>
            <OptionReadAloudButton text={option.label} />
          </button>
        ))}
      </div>
      {awake ? null : <p className="m-0 text-center text-base font-bold text-[#4c4570]">{task.shapes.length === 2 ? "The choices wake up when both shapes are traced." : "The choices wake up when the trace is finished."}</p>}
    </div>
  </div>;
}

export function StarpathShapeFeatureCard({
  task,
  onCorrect,
  onWrong,
  editableAssessmentMode = false,
  assessmentAnswer,
  onAssessmentAnswer,
}: {
  task: FeatureTask;
  onCorrect: (response?: string) => void;
  onWrong: (response?: string) => void;
  editableAssessmentMode?: boolean;
  assessmentAnswer?: string;
  onAssessmentAnswer?: (correct: boolean, response: string) => void;
}) {
  const twoUp = task.mode === "compare" && task.shapes.length === 2;
  const iconOptions = task.options.some((option) => option.shapeId);
  const levelTwo = useLessonLevel() === 2;
  const trace = levelTwo && !editableAssessmentMode;

  if (trace) return <div><TaskHeading prompt={task.prompt} speech={task.speakText} /><TraceFeatureTask task={task} onCorrect={onCorrect} onWrong={onWrong} /></div>;

  return (
    <div>
      <TaskHeading prompt={task.prompt} speech={task.speakText} />

      {task.shapes.length > 0 ? (
        <div className={["mx-auto mb-5 flex items-center justify-center gap-6"].join(" ")}>
          {task.shapes.map((shape, index) => (
            <div
              key={`${shape.id}-${index}`}
              className="flex flex-col items-center gap-2 rounded-2xl border-2 border-violet-200 bg-white p-4 shadow-sm"
            >
              {twoUp ? (
                <span className="text-xs font-black uppercase tracking-[0.16em] text-violet-700">
                  {index === 0 ? "Shape A" : "Shape B"}
                </span>
              ) : null}
              {/* Level 2 weekly quizzes draw the shapes big enough to count sides and spot parallel ones. */}
              <L2Shape id={shape.id} colour={shape.colour} className={levelTwo ? "block h-44 w-44 sm:h-52 sm:w-52" : "block h-28 w-28 sm:h-32 sm:w-32"} />
            </div>
          ))}
        </div>
      ) : null}

      <div
        className={[
          "mx-auto grid gap-3",
          iconOptions
            ? "max-w-lg grid-cols-2 sm:grid-cols-3"
            : task.options.length <= 2
              ? "max-w-xl grid-cols-2"
              : "max-w-3xl grid-cols-1 sm:grid-cols-3",
        ].join(" ")}
      >
        {task.options.map((option) => (
          <button
            key={option.id}
            type="button"
            aria-pressed={editableAssessmentMode ? assessmentAnswer === option.id : undefined}
            onClick={() => {
              if (editableAssessmentMode && onAssessmentAnswer) {
                onAssessmentAnswer(option.id === task.correctOptionId, option.id);
                return;
              }
              if (option.id === task.correctOptionId) onCorrect(option.id);
              else onWrong();
            }}
            className={[
              "relative flex items-center justify-center rounded-2xl border-2 border-violet-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:border-cyan-400 hover:shadow-lg active:scale-[0.98]",
              editableAssessmentMode && assessmentAnswer === option.id
                ? "border-cyan-600 bg-cyan-50 ring-4 ring-cyan-200"
                : "",
              option.shapeId ? "min-h-28 p-3" : "min-h-24 px-4 py-3",
            ].join(" ")}
          >
            {option.shapeId ? (
              <>
                <OptionReadAloudButton text={option.label} className="absolute right-2 top-2" />
                <L2Shape id={option.shapeId} className="block h-20 w-20" />
              </>
            ) : (
              <span className="flex flex-col items-center gap-2">
                <span className="text-lg font-black leading-snug text-indigo-950 sm:text-xl">{option.label}</span>
                <OptionReadAloudButton text={option.label} />
              </span>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}
