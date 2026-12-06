// Which screens the "School's out!" check runs on. The server enforces school
// hours on every student read and write; this only decides when to tell the child.

const ADULT_OR_PUBLIC = /^\/(?:login|join|parent|teacher|school|admin|onboarding|credits|demo-review)(?:\/|$)/;
const MID_ACTIVITY = /(?:^|\/)(?:lesson|quiz|weekly-quiz|pretest|posttest|diagnostic|assessment)s?(?:\/|$)/;

/** Shown and read aloud. Deliberately no price: grown-ups find that on the parent side. */
export const SCHOOLS_OUT_MESSAGE = "School's out! Ask a grown-up about RELIQ at home.";

export const SCHOOL_HOURS_CHECK_INTERVAL_MS = 5 * 60 * 1000;

export function schoolHoursGateApplies(pathname: string) {
  return pathname !== "/" && !ADULT_OR_PUBLIC.test(pathname);
}

/** A lesson, quiz or test in progress at 4pm may be finished before the screen shows. */
export function isMidActivityPath(pathname: string) {
  return MID_ACTIVITY.test(pathname);
}

export type LearningWindow = { readonly allowed: boolean; readonly reason: string };

export function parseLearningWindow(value: unknown): LearningWindow | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  if (typeof row.allowed !== "boolean") return null;
  return { allowed: row.allowed, reason: typeof row.reason === "string" ? row.reason : "" };
}
