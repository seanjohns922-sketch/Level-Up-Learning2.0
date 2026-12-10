"use client";
// Roller Coaster (play places mockup): STUB, replaced by the real play.
import { useEffect } from "react";
import { CATALOGUE_FUN_MODELS } from "@/components/world3d/premium-items/CatalogueFunItems";
import type { PlayPlace, PlayProps } from "./play-kit";

function Play({ hudRef }: PlayProps) {
  useEffect(() => { hudRef.current = { line: "Roller Coaster: play coming soon.", action: null }; }, [hudRef]);
  return null;
}

export const ROLLER_COASTER_PLACE: PlayPlace = {
  key: "roller_coaster",
  name: "Roller Coaster",
  levels: ["Kiddie Coaster", "Timber Hills", "Steel Coaster", "Neon Loop Coaster"],
  plot: [36, 24],
  play: "Hop in and ride a lap of the track.",
  Model: CATALOGUE_FUN_MODELS.roller_coaster,
  Play,
};
