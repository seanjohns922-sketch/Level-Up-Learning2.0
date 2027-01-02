"use client";

import { useSyncExternalStore } from "react";

const thisYear = () => new Date().getFullYear();
const neverChanges = () => () => {};
// Built pages leave the year out, so the browser never disagrees with the HTML it is handed.
const noYearWhenBuilt = () => null;

/**
 * This year, read in the visitor's browser. Pages are built ahead of time, so a year worked out
 * while building is frozen at the last deploy; the browser fills it in, so a copyright line is
 * right after New Year without a redeploy.
 */
export default function CurrentYear() {
  return <>{useSyncExternalStore(neverChanges, thisYear, noYearWhenBuilt)}</>;
}
