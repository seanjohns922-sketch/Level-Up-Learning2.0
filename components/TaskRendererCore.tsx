"use client";

import { memo, useEffect, useRef, type ReactNode } from "react";
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { isNativeLessonIntro } from "@/data/lesson-guides/lower-level";
import { level1Speech } from "@/lib/level1-answer";
import { isPracticeTaskSafe } from "@/lib/task-safety";
import QuestionReadAloudBoundary from "@/components/QuestionReadAloudBoundary";

type Callbacks = {
  markCorrect: () => void;
  markCorrectSoft: () => void;
  markWrong: (studentAnswer?: string | number | null, correctAnswer?: string | null) => void;
  advanceIntro?: () => void;
  markAttempted?: () => void;
  recordAssessmentAnswer?: (correct: boolean, response: string) => void;
};

function TaskRecoveryCard({
  onRecover,
}: {
  onRecover: () => void;
}) {
  const hasRecoveredRef = useRef(false);

  useEffect(() => {
    if (hasRecoveredRef.current) return;
    const timeout = window.setTimeout(() => {
      hasRecoveredRef.current = true;
      onRecover();
    }, 450);
    return () => window.clearTimeout(timeout);
  }, [onRecover]);

  return (
    <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900 shadow-sm">
      <div className="font-bold">Loading the next challenge…</div>
      <div className="mt-1">This task was not available, so we are moving you on automatically.</div>
    </div>
  );
}

function MeasurelandsTaskFrame({
  taskKey,
  taskKind,
  assessmentMode,
  children,
}: {
  taskKey: string;
  taskKind: string;
  assessmentMode: boolean;
  children: ReactNode;
}) {
  const frameRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (process.env.NODE_ENV !== "development") return;

    let animationFrame = 0;
    const checkOverflow = () => {
      window.cancelAnimationFrame(animationFrame);
      animationFrame = window.requestAnimationFrame(() => {
        const frame = frameRef.current;
        if (!frame || !document.fullscreenElement) return;
        const rect = frame.getBoundingClientRect();
        const viewportHeight = window.innerHeight || document.documentElement.clientHeight;
        const overflows = rect.bottom > viewportHeight - 8 || frame.scrollHeight > frame.clientHeight + 8;
        if (overflows) {
          console.warn("[Measurelands fullscreen overflow]", {
            taskKind,
            taskKey,
            rectBottom: Math.round(rect.bottom),
            viewportHeight,
            scrollHeight: frame.scrollHeight,
            clientHeight: frame.clientHeight,
          });
        }
      });
    };

    checkOverflow();
    window.addEventListener("resize", checkOverflow);
    document.addEventListener("fullscreenchange", checkOverflow);
    return () => {
      window.cancelAnimationFrame(animationFrame);
      window.removeEventListener("resize", checkOverflow);
      document.removeEventListener("fullscreenchange", checkOverflow);
    };
  }, [taskKey, taskKind]);

  return (
    <div
      ref={frameRef}
      className="measurelands-task-frame"
      data-assessment-mode={assessmentMode ? "true" : "false"}
      data-measurelands-task-kind={taskKind}
    >
      {children}
    </div>
  );
}

export type TaskRendererProps = {
  task: PracticeTask;
  taskNonce: number;
  callbacks: Callbacks;
  assessmentMode?: boolean;
  editableAssessmentMode?: boolean;
  assessmentAnswer?: string;
};

export type TaskRenderContext = {
  task: PracticeTask;
  // Legacy task cards have heterogeneous payloads; preserve the existing local cast.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  t: any;
  k: string;
  onC: (response?: unknown) => void;
  onCS: () => void;
  onW: Callbacks["markWrong"];
  markAttempted: Callbacks["markAttempted"];
  recordAssessmentAnswer: Callbacks["recordAssessmentAnswer"];
  assessmentMode: boolean;
  editableAssessmentMode: boolean;
  assessmentAnswer?: string;
  wrapMeasurelands: (children: ReactNode) => ReactNode;
};

type RenderTask = (context: TaskRenderContext) => ReactNode;

function TaskRendererInner({
  renderTask,
  task,
  taskNonce,
  callbacks,
  assessmentMode = false,
  editableAssessmentMode = false,
  assessmentAnswer,
}: TaskRendererProps & { renderTask: RenderTask }) {
  const { markCorrect, markCorrectSoft, markWrong, advanceIntro, markAttempted, recordAssessmentAnswer } = callbacks;
  const isIntroTask = isNativeLessonIntro(task);
  const onC = (response?: unknown) => setTimeout(() => {
    if (assessmentMode && recordAssessmentAnswer && typeof response === "string") {
      recordAssessmentAnswer(true, response); return;
    }
    if (isIntroTask && advanceIntro) {
      advanceIntro();
      return;
    }
    markCorrect();
  }, 0);
  const onCS = () => setTimeout(() => markCorrectSoft(), 0);
  const onW = (studentAnswer?: string | number | null, correctAnswer?: string | null) => {
    if (assessmentMode && recordAssessmentAnswer && studentAnswer != null) { recordAssessmentAnswer(false, String(studentAnswer)); return; }
    markWrong(studentAnswer, correctAnswer);
  };
  // This renderer fans out across many legacy task variants with different payload shapes.
  // Keep the cast local so the switch stays compact without changing runtime behavior.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const t = task as any;
  const k = `${task.kind}-${taskNonce}`;

  if (!isPracticeTaskSafe(task)) {
    return <TaskRecoveryCard key={k} onRecover={onW} />;
  }

  const wrapMeasurelands = (children: ReactNode) => (
    <MeasurelandsTaskFrame taskKey={k} taskKind={task.kind} assessmentMode={assessmentMode}>
      {children}
    </MeasurelandsTaskFrame>
  );

  return renderTask({ task, t, k, onC, onCS, onW, markAttempted,
    recordAssessmentAnswer, assessmentMode, editableAssessmentMode,
    assessmentAnswer, wrapMeasurelands }) ?? <TaskRecoveryCard key={k} onRecover={onW} />;
}

function getTaskReadAloudText(task: PracticeTask): string {
  if ("speakText" in task && typeof task.speakText === "string" && task.speakText.trim()) {
    return task.speakText;
  }
  if ("speechText" in task && typeof task.speechText === "string" && task.speechText.trim()) {
    return task.speechText;
  }
  const spoken = level1Speech(task);
  if (spoken) return spoken;
  if ("prompt" in task && typeof task.prompt === "string" && task.prompt.trim()) {
    return task.prompt.replace(/_{2,}/g, "how many").replace(/\s*\((\w+) → (\w+)\)/, ", $1 to $2");
  }
  return "Listen to the question, then complete the activity.";
}

/** Share safety, recovery, assessment callbacks and narration across renderer entries. */
export function createTaskRenderer(renderTask: RenderTask) {
  function AccessibleTaskRenderer(props: TaskRendererProps) {
    return (
      <QuestionReadAloudBoundary
        text={getTaskReadAloudText(props.task)}
        speechKey={`lesson-question-${props.task.kind}`}
      >
        <TaskRendererInner {...props} renderTask={renderTask} />
      </QuestionReadAloudBoundary>
    );
  }
  return memo(AccessibleTaskRenderer);
}
