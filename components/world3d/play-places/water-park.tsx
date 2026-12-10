"use client";
// Water Park (play places mockup): STUB, replaced by the real play.
import { useEffect } from "react";
import { CATALOGUE_FUN_MODELS } from "@/components/world3d/premium-items/CatalogueFunItems";
import type { PlayPlace, PlayProps } from "./play-kit";

function Play({ hudRef }: PlayProps) {
  useEffect(() => { hudRef.current = { line: "Water Park: play coming soon.", action: null }; }, [hudRef]);
  return null;
}

export const WATER_PARK_PLACE: PlayPlace = {
  key: "water_park",
  name: "Water Park",
  levels: ["Splash Pad", "Slide & Splash", "Twister Slides", "Mega Splash Park"],
  plot: [24, 20],
  play: "Climb the tower and slide down into the pool.",
  Model: CATALOGUE_FUN_MODELS.water_park,
  Play,
};
