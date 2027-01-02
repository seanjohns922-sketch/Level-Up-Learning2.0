"use client";

import { useEffect, useSyncExternalStore } from "react";
import { isDemoPreviewMode } from "@/lib/demo-mode";
import { getActiveStudentProfile } from "@/lib/studentIdentity";
import { supabase } from "@/lib/supabase";
import { notePaidXp } from "@/lib/xp-quests";
import { QUEST_REALMS, REALM_QUEST_XP, realmQuestsFor, type QuestRealm, type RealmQuestId } from "@/lib/realm-quest-config";

export * from "@/lib/realm-quest-config";

/**
 * Realm quests on screen. The server decides and pays everything (migrations 20261208120000_realm_quests.sql
 * and 20270102100000_xp_integrity.sql): a realm's three quests open after a lesson in that realm that Melbourne
 * day; the student picks ONE of them a day per realm (+25 XP), and the other two wait for tomorrow. A badge in
 * all six realms pays the Realm Master +500 once. Before that migration runs the RPCs are missing, and
 * realm quests stay hidden (`useRealmQuests` returns null).
 */

export type RealmQuestLesson = { level: string; week: number; lesson: number };
export type RealmQuestRealm = {
  realm: QuestRealm;
  quests: { id: RealmQuestId; done: boolean }[];
  /** Open today: a lesson in this realm was finished today. */
  unlocked: boolean;
  /** Today's realm quest here is done: the realm's other quests wait for tomorrow. */
  claimedToday: boolean;
  /** The lesson that opened it (its level and week choose the Fog's questions). Demo has none. */
  lesson: RealmQuestLesson | null;
  /** Realm quests ever done here: the badge stage. */
  total: number;
};
export type RealmQuestState = { day: string; realms: Record<QuestRealm, RealmQuestRealm>; realmMaster: boolean };
/** What one finished quest paid, shown as a celebration. */
export type RealmQuestAward = { realm: QuestRealm; quest: RealmQuestId; xp: number; total: number; realmMaster: boolean; masterXp: number };
/** The quest being played now in the realm world. */
export type ActiveRealmQuest = { realm: QuestRealm; quest: RealmQuestId };

const isQuestRealm = (value: unknown): value is QuestRealm => typeof value === "string" && (QUEST_REALMS as readonly string[]).includes(value);

function parseLesson(value: unknown): RealmQuestLesson | null {
  const row = value as Partial<RealmQuestLesson> | null;
  if (!row || typeof row.level !== "string") return null;
  return { level: row.level, week: Number(row.week) || 1, lesson: Number(row.lesson) || 1 };
}

/** The server's state, keeping only quests this build knows how to show. */
export function parseRealmQuestState(value: unknown): RealmQuestState | null {
  const row = value as { day?: unknown; realms?: unknown; realmMaster?: unknown } | null;
  if (!row || !Array.isArray(row.realms)) return null;
  const realms = emptyRealms();
  for (const entry of row.realms as Array<Record<string, unknown>>) {
    if (!isQuestRealm(entry?.realm)) continue;
    const known = new Set(realmQuestsFor(entry.realm).map((quest) => quest.id));
    const quests = Array.isArray(entry.quests)
      ? (entry.quests as Array<{ id?: unknown; done?: unknown }>).filter((quest) => typeof quest?.id === "string" && known.has(quest.id as RealmQuestId))
        .map((quest) => ({ id: quest.id as RealmQuestId, done: quest.done === true }))
      : [];
    const lesson = parseLesson(entry.lesson);
    realms[entry.realm] = { realm: entry.realm, quests, unlocked: lesson !== null, claimedToday: quests.some((quest) => quest.done), lesson, total: Math.max(0, Number(entry.total) || 0) };
  }
  return { day: String(row.day ?? ""), realms, realmMaster: row.realmMaster === true };
}

function emptyRealms(): Record<QuestRealm, RealmQuestRealm> {
  const realms = {} as Record<QuestRealm, RealmQuestRealm>;
  for (const realm of QUEST_REALMS) realms[realm] = { realm, quests: [], unlocked: false, claimedToday: false, lesson: null, total: 0 };
  return realms;
}

/** Today in Melbourne, as the server counts days ("2026-12-08"). */
export const melbourneDay = (at = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "Australia/Melbourne" }).format(at);

/* ───────────── Demo and teacher preview: pretend quests, nothing saved or paid ───────────── */

const DEMO_LOCKED_KEY = "reliq:realm-quests:demo-locked";
/** Demo review only: shows the realm quests locked (as before a lesson) or open. */
export function setDemoRealmQuestsLocked(locked: boolean) {
  try { if (locked) window.sessionStorage.setItem(DEMO_LOCKED_KEY, "1"); else window.sessionStorage.removeItem(DEMO_LOCKED_KEY); } catch { /* fine to lose */ }
  current = demoState();
  emit();
}
function demoState(): RealmQuestState {
  let locked = false;
  try { locked = window.sessionStorage.getItem(DEMO_LOCKED_KEY) === "1"; } catch { /* open */ }
  const realms = emptyRealms();
  for (const realm of QUEST_REALMS) {
    realms[realm] = { realm, quests: realmQuestsFor(realm).map((quest) => ({ id: quest.id, done: false })), unlocked: !locked && realmQuestsFor(realm).length > 0, claimedToday: false, lesson: null, total: 0 };
  }
  return { day: melbourneDay(), realms, realmMaster: false };
}

/* ───────────── One shared copy for the page ───────────── */

let current: RealmQuestState | null = null;
/** The RPCs are missing (migration not run yet) or failed: realm quests stay hidden. */
let unavailable = false;
let pending: Promise<RealmQuestState | null> | null = null;
let active: ActiveRealmQuest | null = null;
let awards: readonly RealmQuestAward[] = [];
let badgeWallOpen = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());

export function subscribeRealmQuests(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export const getRealmQuests = () => current;
export const getActiveRealmQuest = () => active;
export const getRealmQuestAwards = () => awards;
export const getBadgeWallOpen = () => badgeWallOpen;

/** Asks the server for today's realm quests. Safe to call often; one request at a time. */
export function loadRealmQuests(): Promise<RealmQuestState | null> {
  if (isDemoPreviewMode()) {
    if (!current || current.day !== melbourneDay()) { current = demoState(); emit(); }
    return Promise.resolve(current);
  }
  const studentId = getActiveStudentProfile()?.studentId;
  if (!studentId || unavailable) return Promise.resolve(current);
  pending ??= (async () => {
    try {
      const { data, error } = await supabase.rpc("get_realm_quests_secure", { p_student_id: studentId });
      if (error) {
        // Before the migration is applied realm quests simply stay hidden.
        console.warn("[RealmQuests] load failed:", error);
        // A missing function (not migrated yet) hides them for this page; anything else tries again later.
        if (error.code === "PGRST202" || error.code === "42883") { unavailable = true; current = null; emit(); }
        return current;
      }
      current = parseRealmQuestState(data);
      emit();
      return current;
    } finally {
      pending = null;
    }
  })();
  return pending;
}

/**
 * Finishes today's quest in a realm: the server checks it and pays it once. The reward is queued for the
 * celebration. Returns false when it was refused (another day, still locked, or the realm's quest for today
 * was already a different one).
 */
export async function completeRealmQuest(realm: QuestRealm, quest: RealmQuestId): Promise<boolean> {
  if (active?.realm === realm && active.quest === quest) active = null;
  if (isDemoPreviewMode()) {
    const state = current ?? demoState();
    const entry = state.realms[realm];
    const already = entry.quests.find((row) => row.id === quest)?.done ?? false;
    if (entry.claimedToday && !already) { emit(); return false; }
    const total = already ? entry.total : entry.total + 1;
    current = { ...state, realms: { ...state.realms, [realm]: { ...entry, total, claimedToday: true, quests: entry.quests.map((row) => (row.id === quest ? { ...row, done: true } : row)) } } };
    awards = [...awards, { realm, quest, xp: already ? 0 : REALM_QUEST_XP, total, realmMaster: false, masterXp: 0 }];
    emit();
    return true;
  }
  const studentId = getActiveStudentProfile()?.studentId;
  if (!studentId || !current) { emit(); return false; }
  const { data, error } = await supabase.rpc("complete_realm_quest_secure", { p_student_id: studentId, p_realm: realm, p_quest: quest, p_day: current.day });
  if (error) {
    console.warn("[RealmQuests] complete failed:", error);
    // Most likely the day ended, or today's quest here was already done elsewhere: show the server's state.
    void loadRealmQuests();
    emit();
    return false;
  }
  const result = data as { state?: unknown; awarded?: { xp?: unknown; realmMaster?: unknown; masterXp?: unknown } } | null;
  const next = parseRealmQuestState(result?.state);
  if (next) current = next;
  const xp = Number(result?.awarded?.xp) || 0;
  const masterXp = Number(result?.awarded?.masterXp) || 0;
  const realmMaster = result?.awarded?.realmMaster === true;
  if (xp + masterXp > 0) notePaidXp(xp + masterXp);
  awards = [...awards, { realm, quest, xp, total: current?.realms[realm].total ?? 0, realmMaster, masterXp }];
  emit();
  return true;
}

/** Starts a quest, unless today's realm quest in that realm is already done (then the rest wait for tomorrow). */
export function startRealmQuest(realm: QuestRealm, quest: RealmQuestId) {
  if (current?.realms[realm].claimedToday) return;
  active = { realm, quest };
  emit();
}
export function stopRealmQuest() { if (active) { active = null; emit(); } }
/** Removes the celebration on screen; the next one (if any) shows after it. */
export function dismissRealmQuestAward() { awards = awards.slice(1); emit(); }
export function openBadgeWall() { badgeWallOpen = true; emit(); }
export function closeBadgeWall() { badgeWallOpen = false; emit(); }
/** Demo review only: shows a state or a celebration without asking the server. */
export function previewRealmQuests(state: RealmQuestState) { current = state; emit(); }
export function previewRealmQuestAward(award: RealmQuestAward) { awards = [...awards, award]; emit(); }

/** Today's realm quests (null while loading, or hidden before the migration). Loads once, and again on focus. */
export function useRealmQuests() {
  const state = useSyncExternalStore(subscribeRealmQuests, getRealmQuests, () => null);
  useEffect(() => {
    if (!getRealmQuests()) void loadRealmQuests();
    const refresh = () => { void loadRealmQuests(); };
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, []);
  return state;
}
export const useActiveRealmQuest = () => useSyncExternalStore(subscribeRealmQuests, getActiveRealmQuest, () => null);
const NO_AWARDS: readonly RealmQuestAward[] = [];
export const useRealmQuestAward = () => useSyncExternalStore(subscribeRealmQuests, getRealmQuestAwards, () => NO_AWARDS)[0] ?? null;
export const useBadgeWallOpen = () => useSyncExternalStore(subscribeRealmQuests, getBadgeWallOpen, () => false);

/* ───────────── Hunt and map progress: per student, realm and day on this device ───────────── */

// Number Nexus keeps the key it shipped with, so a hunt part-done on the day this ships carries on.
const huntKey = (realm: QuestRealm, day: string) => `reliq:realm-quest:hunt:v1:${realm === "number" ? "" : `${realm}:`}${getActiveStudentProfile()?.studentId ?? "demo"}:${day}`;
function readHuntFound(realm: QuestRealm, day: string): number[] {
  try {
    const saved: unknown = JSON.parse(window.localStorage.getItem(huntKey(realm, day)) ?? "[]");
    return Array.isArray(saved) ? saved.filter((index): index is number => Number.isInteger(index) && index >= 0 && index < 16) : [];
  } catch { return []; }
}
export type HuntProgress = { realm: QuestRealm | null; day: string; found: readonly number[] };
let hunt: HuntProgress = { realm: null, day: "", found: [] };
export const getHunt = () => hunt;
/** What the realm's explore quest has found today (indexes into the day's spots). Only the finished quest is saved on the server. */
export function ensureHunt(realm: QuestRealm, day: string) {
  if (hunt.realm === realm && hunt.day === day) return;
  hunt = { realm, day, found: isDemoPreviewMode() ? [] : readHuntFound(realm, day) };
  emit();
}
/** Marks a spot found; returns how many are found now. */
export function findHuntSpot(realm: QuestRealm, day: string, index: number): number {
  ensureHunt(realm, day);
  if (!hunt.found.includes(index)) {
    hunt = { realm, day, found: [...hunt.found, index] };
    if (!isDemoPreviewMode()) {
      try { window.localStorage.setItem(huntKey(realm, day), JSON.stringify(hunt.found)); } catch { /* the finds still count this visit */ }
    }
    emit();
  }
  return hunt.found.length;
}
/** How many the realm's explore quest has found today (0 when the progress on hand is another realm's or day's). */
export const huntFoundIn = (progress: HuntProgress, realm: QuestRealm, day: string) => (progress.realm === realm && progress.day === day ? progress.found.length : 0);
const NO_HUNT: HuntProgress = { realm: null, day: "", found: [] };
export const useHunt = () => useSyncExternalStore(subscribeRealmQuests, getHunt, () => NO_HUNT);

/** A seed for the day's spots and questions: the same all day for a student, different tomorrow. */
export function realmQuestSeed(day: string, salt: string) {
  const text = `${getActiveStudentProfile()?.studentId ?? "demo"}:${day}:${salt}`;
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) { hash ^= text.charCodeAt(i); hash = Math.imul(hash, 16777619); }
  return hash >>> 0;
}

/** "Seen the unlocked card today" per realm, so it shows once a day. */
const seenKey = (realm: QuestRealm, day: string) => `reliq:realm-quests:unlocked-seen:${realm}:${day}`;
export function unlockedCardSeen(realm: QuestRealm, day: string) {
  try { return window.localStorage.getItem(seenKey(realm, day)) === "1"; } catch { return false; }
}
export function markUnlockedCardSeen(realm: QuestRealm, day: string) {
  try { window.localStorage.setItem(seenKey(realm, day), "1"); } catch { /* shows again next visit */ }
}
