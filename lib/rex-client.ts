"use client";
// Rex in the hub: reads the visit a teacher or parent sent from the server, tames him (which sends him
// home), and lets adults call him home. Demo and
// teacher-preview sessions keep a pretend visit in this tab only (add ?rex=now to see him).
import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { claimXpRewards } from "@/lib/xp-quests";
import { REX_XP } from "@/lib/rex";

export type RexVisit = { id: string; source: "teacher" | "parent"; tamed: boolean };
/** away: no Rex. chasing: he's after you. answering: you're facing him. tamed: he says goodbye, then goes. */
export type RexPhase = "away" | "chasing" | "answering" | "tamed";

const DEMO_VISIT_KEY = "reliq:rex:demo-visit";

/** Only visits an adult sent count; leftovers from the old hub timer are ignored. */
const toVisit = (row: { id: string; source: string; tamed: boolean } | undefined): RexVisit | null =>
  row && (row.source === "teacher" || row.source === "parent") ? { id: row.id, source: row.source, tamed: Boolean(row.tamed) } : null;
function readDemoVisit(): RexVisit | null {
  try { const raw = sessionStorage.getItem(DEMO_VISIT_KEY); return raw ? toVisit(JSON.parse(raw)) : null; } catch { return null; }
}
function writeDemoVisit(visit: RexVisit | null) {
  try { if (visit) sessionStorage.setItem(DEMO_VISIT_KEY, JSON.stringify(visit)); else sessionStorage.removeItem(DEMO_VISIT_KEY); } catch { /* tab-only pretend visit */ }
}

/**
 * The explorer's Rex. He only comes when a teacher or parent sends him. `demoVisit` starts a pretend
 * visit in the demo. Returns the phase, the visit, and what the panels can do.
 */
export function useRexVisit({ studentId, demo, demoVisit = false }: { studentId: string | null; demo: boolean; demoVisit?: boolean }) {
  const [visit, setVisit] = useState<RexVisit | null>(null);
  const [answering, setAnswering] = useState(false);
  const [paidXp, setPaidXp] = useState<number | null>(null);

  // Load the open visit (a teacher or parent may have sent him).
  useEffect(() => {
    let cancelled = false;
    if (demo) {
      const saved = readDemoVisit() ?? (demoVisit ? { id: "demo", source: "teacher" as const, tamed: false } : null);
      writeDemoVisit(saved);
      queueMicrotask(() => { if (!cancelled) setVisit(saved); });
      return () => { cancelled = true; };
    }
    if (!studentId) return;
    const load = async () => {
      const { data, error } = await supabase.rpc("get_rex_visit_secure", { p_student_id: studentId });
      if (cancelled) return;
      if (error) console.warn("[Rex] couldn't check for a visit:", error.message);
      // Keep a tamed Rex on screen for his goodbye; the server has already sent him home.
      else setVisit((current) => (current?.tamed ? current : toVisit((data as RexVisit[] | null)?.[0])));
    };
    void load();
    // A teacher or parent can send him while the explorer is already in the hub: check every 20 seconds,
    // and straight away when the explorer comes back to the tab.
    const poll = setInterval(load, 20_000);
    const onVisible = () => { if (document.visibilityState === "visible") void load(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => { cancelled = true; clearInterval(poll); document.removeEventListener("visibilitychange", onVisible); };
  }, [studentId, demo, demoVisit]);

  /** Five right: tame him on the server (which pays the XP, up to its daily limit, and sends him home). */
  const tame = useCallback(async (correct: number) => {
    if (!visit) return;
    setAnswering(false);
    if (demo) {
      const next = { ...visit, tamed: true };
      writeDemoVisit(next); setVisit(next); setPaidXp(REX_XP);
      return;
    }
    if (!studentId) return;
    const { data, error } = await supabase.rpc("tame_rex_secure", { p_student_id: studentId, p_visit_id: visit.id, p_correct: correct });
    setVisit({ ...visit, tamed: true });
    setPaidXp(error ? 0 : Number(data ?? 0));
    if (!error) void claimXpRewards();
  }, [visit, demo, studentId]);

  /** After the reward: wave him off. */
  const sayGoodbye = useCallback(() => {
    if (demo) writeDemoVisit(null);
    setVisit(null);
    setPaidXp(null);
  }, [demo]);

  const phase: RexPhase = !visit ? "away" : visit.tamed ? "tamed" : answering ? "answering" : "chasing";
  return { phase, visit, paidXp, startAnswering: () => setAnswering(true), stopAnswering: () => setAnswering(false), tame, sayGoodbye };
}
export type RexState = ReturnType<typeof useRexVisit>;

/** A teacher sends Rex to their class or chosen students, or a parent to their child. Returns how many he went to. */
export async function sendRex(target: { classId: string } | { studentIds: string[] } | { studentId: string }): Promise<number> {
  const { data, error } = "classId" in target
    ? await supabase.rpc("send_rex_secure", { p_class_id: target.classId, p_student_id: null })
    : "studentIds" in target
      ? await supabase.rpc("send_rex_to_students_secure", { p_student_ids: target.studentIds })
      : await supabase.rpc("send_rex_secure", { p_class_id: null, p_student_id: target.studentId });
  if (error) throw error;
  return Number(data ?? 0);
}

/** A teacher calls Rex home from their class or chosen students, or a parent from their child. Returns how many he left. */
export async function callRexHome(target: { classId: string } | { studentIds: string[] }): Promise<number> {
  const { data, error } = await supabase.rpc("call_rex_home_secure", "classId" in target
    ? { p_class_id: target.classId, p_student_ids: null }
    : { p_class_id: null, p_student_ids: target.studentIds });
  if (error) throw error;
  return Number(data ?? 0);
}
