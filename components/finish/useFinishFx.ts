"use client";

import { useSyncExternalStore } from "react";
import { readFinishFx, subscribeFinishFx, type FinishFx } from "./finishFx";

/** The device's finish-screen tier, for choices CSS can't make (how much confetti to render). */
export function useFinishFx(): FinishFx {
  return useSyncExternalStore(subscribeFinishFx, readFinishFx, () => "full");
}
