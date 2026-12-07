"use client";

import { useEffect, useRef } from "react";
import { speak, useAutoReadSetting, useSpeechInteractionReady } from "@/lib/speak";

/**
 * Juniors (Ground to Level 2) hear a finish screen's main line read once as it opens, when the child has
 * read-aloud on and the browser will play sound. Listen still reads the whole screen.
 */
export function useJuniorAutoRead(junior: boolean, text: string) {
  const { autoReadEnabled } = useAutoReadSetting();
  const speechReady = useSpeechInteractionReady();
  const readOnce = useRef(false);

  useEffect(() => {
    if (!junior || !autoReadEnabled || !speechReady || readOnce.current) return;
    readOnce.current = true;
    void speak(text, undefined, "auto");
  }, [junior, autoReadEnabled, speechReady, text]);
}
