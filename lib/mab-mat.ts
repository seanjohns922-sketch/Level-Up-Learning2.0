"use client";

// The pieces on a Tens | Ones mat, kept apart from the mat so the marking can be tested without a browser.
import { useState } from "react";

export type MabPlace = "tens" | "ones";
const MAX = 9;

/** The pieces on a mat. Nine is the most of each: a tenth one is a ten, so the child is told to trade. */
export function useMabMat(maxTens = MAX, maxOnes = MAX) {
  const limit: Record<MabPlace, number> = { tens: Math.min(MAX, Math.max(0, maxTens)), ones: Math.min(MAX, Math.max(0, maxOnes)) };
  const [mat, setMat] = useState<Record<MabPlace, number>>({ tens: 0, ones: 0 });
  const [note, setNote] = useState("");
  return {
    mat,
    note,
    total: mat.tens * 10 + mat.ones,
    add(place: MabPlace) {
      if (mat[place] >= limit[place]) return setNote(place === "ones" ? "10 ones make a ten. Use a ten rod instead." : "That is as many tens as this mat holds.");
      setNote("");
      setMat((current) => ({ ...current, [place]: current[place] + 1 }));
    },
    remove(place: MabPlace) {
      setNote("");
      setMat((current) => ({ ...current, [place]: Math.max(0, current[place] - 1) }));
    },
    clear() {
      setNote("");
      setMat({ tens: 0, ones: 0 });
    },
  };
}
