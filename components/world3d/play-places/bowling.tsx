"use client";
// Bowling (play places mockup): STUB, replaced by the real play.
import { useEffect } from "react";
import { CATALOGUE_FUN_MODELS } from "@/components/world3d/premium-items/CatalogueFunItems";
import type { PlayPlace, PlayProps } from "./play-kit";

function Play({ hudRef }: PlayProps) {
  useEffect(() => { hudRef.current = { line: "Bowling: play coming soon.", action: null }; }, [hudRef]);
  return null;
}

export const BOWLING_PLACE: PlayPlace = {
  key: "bowling",
  name: "Bowling",
  levels: ["Backyard Skittles", "Bowling Lanes", "Tenpin Centre", "Cosmic Bowl"],
  plot: [14, 10],
  play: "Aim, roll and knock the pins down.",
  Model: CATALOGUE_FUN_MODELS.bowling,
  Play,
};
