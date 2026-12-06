/** Seniors' personal bests, kept on this device per student (a brain break is a rest, not a leaderboard). */
import type { BreakId } from "@/lib/brain-breaks/catalogue";

const key = (studentId: string | null, id: BreakId) => `reliq:brain-break-best:v1:${studentId ?? "device"}:${id}`;

export function readBest(studentId: string | null, id: BreakId): number | null {
  try {
    const raw = window.localStorage.getItem(key(studentId, id));
    const n = raw === null ? NaN : Number(raw);
    return Number.isFinite(n) ? n : null;
  } catch {
    return null;
  }
}

export function saveBest(studentId: string | null, id: BreakId, score: number) {
  try {
    window.localStorage.setItem(key(studentId, id), String(Math.round(score)));
  } catch {
    /* storage blocked: the best just isn't remembered */
  }
}
