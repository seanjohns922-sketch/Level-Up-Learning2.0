"use client";

import { isDemoPreviewMode } from "@/lib/demo-mode";
import { planCrystalReveal, type CrystalMilestone, type SeenCrystals } from "@/lib/chrono-crystal-plan";
import { cardById, claimChronorok, clearNewlyAwakened, onChronorokAwakened, type ChronorokState } from "@/lib/chronorok-cards";
import { getActiveStudentProfile } from "@/lib/studentIdentity";
import { chronorokForGrade } from "@/lib/chronorok";

/** Chrono Crystal reveals. After a lesson or quiz saves, the server re-counts this school year's learning days
 *  (and awakens a card when it's due). What to show is planned in lib/chrono-crystal-plan from that count and
 *  what this browser last showed the learner (kept per student): the crystals earned since, the hall opening
 *  once a year, the first crystal. Crystals earned long before the first check are recorded quietly.
 *  An awakening always shows. */

export type CrystalReveal = {
  crystals: number; learningDays: number; chronorok: string; milestone: CrystalMilestone;
  /** The count the reveal ticks up from, and how many crystals were earned since (one if not given). */
  from?: number;
  gained?: number;
  /** On a first awakening: the earlier grades' Chronoroks that woke up too. */
  catchUp?: string[];
};

let current: CrystalReveal | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());

export function subscribeCrystalReveal(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; }
export function getCrystalReveal() { return current; }
export function dismissCrystalReveal() { current = null; emit(); }

const readJson = <T,>(key: string): T | null => {
  const raw = localStorage.getItem(key);
  return raw ? JSON.parse(raw) as T : null;
};

/** The server just awakened cards: the grade card first, then any catch-up. */
onChronorokAwakened((state: ChronorokState) => {
  const [grade, ...catchUp] = state.newly;
  const card = cardById(grade);
  if (!card) return;
  current = { crystals: state.crystals, learningDays: state.learningDays, chronorok: card.name, milestone: "awaken", catchUp: catchUp.map((id) => cardById(id)?.name ?? "").filter(Boolean) };
  clearNewlyAwakened();
  emit();
});

export async function checkChronoCrystal(studentId: string) {
  if (isDemoPreviewMode()) return;
  const key = `lul:chrono-crystals:seen:${studentId}`;
  const openKey = `lul:chrono-crystals:open-seen:${studentId}`;
  try {
    const progress = await claimChronorok();
    if (!progress) return;
    // An awakening is showing: it says the hall is open too, so the open moment is spent.
    if (current?.milestone === "awaken") {
      if (progress.open) localStorage.setItem(openKey, String(progress.year));
      return;
    }
    const plan = planCrystalReveal(progress, readJson<SeenCrystals>(key), readJson<number>(openKey));
    localStorage.setItem(key, JSON.stringify(plan.seen));
    if (plan.openSeenYear !== null) localStorage.setItem(openKey, String(plan.openSeenYear));
    if (!plan.reveal) return;
    current = { ...plan.reveal, chronorok: chronorokForGrade(getActiveStudentProfile()?.yearLevel).name };
    emit();
  } catch {
    /* a reveal is a bonus; never block a lesson */
  }
}

/** Review pages only: show a reveal without touching any data. */
export function previewCrystalReveal(reveal: CrystalReveal) { current = reveal; emit(); }
