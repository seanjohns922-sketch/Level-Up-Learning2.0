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

/**
 * Tells friends this explorer is online while RELIQ is open on any page, so Battles can offer a live
 * match wherever they are. Reading the page path re-renders on every page change, so signing in or out
 * (which swaps the student without reloading the app) is picked up; demo and teacher-preview sessions
 * never show as online.
 */
export default function OnlinePresence() {
  usePathname();
  const studentId = useSyncExternalStore(subscribeStorage, signedInStudent, () => null);
  useAnnounceOnline(studentId);
  return null;
}
