import { useSyncExternalStore } from "react";

/**
 * The children who have signed in on this device, for the Welcome back screen.
 *
 * Trust boundary: only display data and the non-secret half of a login live
 * here (first name, year label, username, and the class code for school
 * logins). Never passwords, session tokens or student ids: anyone holding the
 * device can read localStorage. Signing in still needs the child's password,
 * checked by the same login RPCs as before.
 */

export type StudentLoginMethod = "school" | "home";

export type RememberedExplorer = {
  firstName: string;
  yearLabel: string;
  username: string;
  method: StudentLoginMethod;
  /** Normalised class code; null for home logins. */
  classCode: string | null;
};

const STORAGE_KEY = "reliq_remembered_explorers_v1";
const CHANGE_EVENT = "reliq:remembered-explorers";
const MAX_REMEMBERED = 6;
const MAX_TEXT = 60;
const EMPTY: readonly RememberedExplorer[] = Object.freeze([]);

export function rememberedExplorerKey(explorer: Pick<RememberedExplorer, "method" | "classCode" | "username">) {
  return [explorer.method, explorer.classCode ?? "", explorer.username.trim().toLowerCase()].join("|");
}

function cleanText(value: unknown) {
  return typeof value === "string" ? value.trim().slice(0, MAX_TEXT) : "";
}

function parseExplorer(value: unknown): RememberedExplorer | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const method = record.method === "school" || record.method === "home" ? record.method : null;
  const username = cleanText(record.username);
  const classCode = cleanText(record.classCode) || null;
  if (!method || !username || (method === "school" && !classCode)) return null;
  return Object.freeze({
    firstName: cleanText(record.firstName) || username,
    yearLabel: cleanText(record.yearLabel),
    username,
    method,
    classCode: method === "school" ? classCode : null,
  });
}

function parseList(raw: string | null): readonly RememberedExplorer[] {
  if (!raw) return EMPTY;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return EMPTY;
    const explorers = parsed.map(parseExplorer).filter((explorer): explorer is RememberedExplorer => explorer !== null);
    return Object.freeze(explorers.slice(0, MAX_REMEMBERED));
  } catch {
    return EMPTY;
  }
}

function readRaw() {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeList(explorers: readonly RememberedExplorer[]) {
  try {
    if (explorers.length) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(explorers));
    } else {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // Storage blocked or full: Welcome back is a convenience, sign-in still works.
    return;
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/** Puts this child first, replacing any older entry for the same login. */
export function rememberExplorer(explorer: RememberedExplorer) {
  const entry = parseExplorer(explorer);
  if (!entry) return;
  const key = rememberedExplorerKey(entry);
  const others = parseList(readRaw()).filter((existing) => rememberedExplorerKey(existing) !== key);
  writeList([entry, ...others].slice(0, MAX_REMEMBERED));
}

export function forgetExplorer(key: string) {
  writeList(parseList(readRaw()).filter((existing) => rememberedExplorerKey(existing) !== key));
}

// useSyncExternalStore needs the same array back while storage is unchanged.
let cachedRaw: string | null = null;
let cachedList: readonly RememberedExplorer[] = EMPTY;

function getSnapshot() {
  const raw = readRaw();
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedList = parseList(raw);
  }
  return cachedList;
}

// null: this device's list has not been read yet (the server render, and the browser's
// first render while it hydrates that HTML), so the page can wait instead of guessing.
function getServerSnapshot() {
  return null;
}

function subscribe(onChange: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === STORAGE_KEY) onChange();
  };
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onStorage);
  };
}

/** Most recent first, at most six; null until this device's list has been read. */
export function useRememberedExplorers(): readonly RememberedExplorer[] | null {
  return useSyncExternalStore<readonly RememberedExplorer[] | null>(subscribe, getSnapshot, getServerSnapshot);
}
