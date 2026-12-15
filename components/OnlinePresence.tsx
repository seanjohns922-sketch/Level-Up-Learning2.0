"use client";

import { useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { useAnnounceOnline } from "@/lib/battles";
import { isDemoPreviewMode } from "@/lib/demo-mode";
import { getActiveStudentIdentity } from "@/lib/studentIdentity";

function subscribeStorage(onChange: () => void) {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}

const signedInStudent = () => (isDemoPreviewMode() ? null : getActiveStudentIdentity().studentId);

/** The real signed-in student on this device, or null for adults, demo and teacher previews. */
export function useSignedInStudentId() {
  return useSyncExternalStore(subscribeStorage, signedInStudent, () => null);
}

/**
 * Tells friends this explorer is online while RELIQ is open on any page, so Battles can offer a live
 * match wherever they are. Reading the page path re-renders on every page change, so signing in or out
 * (which swaps the student without reloading the app) is picked up; demo and teacher-preview sessions
 * never show as online.
 */
export default function OnlinePresence() {
  usePathname();
  useAnnounceOnline(useSignedInStudentId());
  return null;
}
