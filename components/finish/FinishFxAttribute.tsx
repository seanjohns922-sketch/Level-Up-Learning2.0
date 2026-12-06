"use client";

import { useEffect } from "react";
import { FINISH_FX_ATTRIBUTE, readFinishFx, subscribeFinishFx } from "./finishFx";

/** Mounted once in the root layout: keeps `<html data-fx>` in step with the device (see finishFx.ts). */
export default function FinishFxAttribute() {
  useEffect(() => {
    const apply = () => document.documentElement.setAttribute(FINISH_FX_ATTRIBUTE, readFinishFx());
    apply();
    return subscribeFinishFx(apply);
  }, []);
  return null;
}
