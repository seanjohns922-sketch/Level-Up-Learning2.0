"use client";

import { supabase } from "@/lib/supabase";
import { getActiveStudentIdentity } from "@/lib/studentIdentity";
import { connectWorldSender, flushWorldLayoutSaves, worldIds, worldQueue, type Version } from "./world-autosave";
export { onWorldSaved, flushWorldLayoutSaves } from "./world-autosave";

export type ServerWorldLayout = Version & { updatedAt: string };
export function isSyncedWorldScope(scope: string) { return Boolean(worldIds(scope)); }
export function hasPendingWorldLayoutSave(scope: string) { return Boolean(worldQueue(scope)?.draft); }

export async function fetchServerWorldLayout(studentId: string): Promise<ServerWorldLayout | null> {
  const { data, error } = await supabase.rpc("get_student_world_layout_secure", { p_student_id: studentId });
  if (error) throw error;
  if (data === null) return null;
  const layout = data as ServerWorldLayout;
  if (!Array.isArray(layout?.placements) || !Array.isArray(layout.groundTiles) || !Number.isInteger(layout.revision)) {
    throw Error("Incomplete account layout");
  }
  return layout;
}

connectWorldSender(async (scope, draft) => {
  const ids = worldIds(scope);
  if (!ids || getActiveStudentIdentity().studentId !== ids.actor) throw {code:"42501"};
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const {data,error} = await supabase.rpc("save_student_world_layout_secure_v2", {
      p_student_id: ids.actor, p_owner: ids.owner, p_expected_revision: draft.base,
      p_placements: draft.placements, p_ground_tiles: draft.groundTiles,
    }).abortSignal(controller.signal);
    if (error) throw error;
    return data;
  } finally { clearTimeout(timeout); }
});

if (typeof window !== "undefined") {
  window.addEventListener("pagehide", flushWorldLayoutSaves);
  window.addEventListener("online", flushWorldLayoutSaves);
  window.addEventListener("pageshow", flushWorldLayoutSaves);
  document.addEventListener("visibilitychange", flushWorldLayoutSaves);
}
