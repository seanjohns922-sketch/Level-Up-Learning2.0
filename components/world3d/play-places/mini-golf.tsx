"use client";
// Mini Golf (play places mockup): STUB, replaced by the real play.
import { useEffect } from "react";
import { CATALOGUE_SPORT_SHOP_MODELS } from "@/components/world3d/premium-items/CatalogueSportShopItems";
import type { PlayPlace, PlayProps } from "./play-kit";

function Play({ hudRef }: PlayProps) {
  useEffect(() => { hudRef.current = { line: "Mini Golf: play coming soon.", action: null }; }, [hudRef]);
  return null;
}

export const MINI_GOLF_PLACE: PlayPlace = {
  key: "mini_golf",
  name: "Mini Golf",
  levels: ["Putting Green", "Three Holes", "Adventure Golf", "Glow Golf"],
  plot: [16, 16],
  play: "Aim and putt your way round the course.",
  Model: CATALOGUE_SPORT_SHOP_MODELS.mini_golf,
  Play,
};
