"use client";
import { useEffect, useSyncExternalStore } from "react";
import { wallets } from "./confirmed-economy";
import { fetchStudentEconomy } from "./economy";
import { getXpPaidSinceLoad, subscribeXpQuests } from "./xp-quests";

const active = new Map<string, { count: number; dispose: () => void }>();

// A quest notification invalidates the balance. Its XP may already be in the
// purchase response, so never add the amount locally.
export function useConfirmedEconomy(id?: string | null) {
  const state = useSyncExternalStore(wallets.subscribe, () => id ? wallets.get(id) : undefined, () => undefined);
  useEffect(() => {
    if (!id) return;
    const release = () => {
      const entry = active.get(id);
      if (entry && --entry.count === 0) {
        entry.dispose();
        active.delete(id);
      }
    };
    const existing = active.get(id);
    if (existing) {
      existing.count++;
      return release;
    }
    let paid = getXpPaidSinceLoad();
    const refresh = () => {
      if (document.visibilityState !== "hidden") void fetchStudentEconomy(id, true).catch(() => undefined);
    };
    const unsubscribe = subscribeXpQuests(() => {
      if (paid === getXpPaidSinceLoad()) return;
      paid = getXpPaidSinceLoad();
      refresh();
    });
    window.addEventListener("online", refresh);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    const dispose = () => {
      unsubscribe();
      window.removeEventListener("online", refresh);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
    active.set(id, { count: 1, dispose });
    return release;
  }, [id]);
  return state;
}
