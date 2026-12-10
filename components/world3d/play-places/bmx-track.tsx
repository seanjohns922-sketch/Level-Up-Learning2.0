"use client";
// BMX Track (play places mockup): STUB, replaced by the real play.
import { useEffect } from "react";
import { CATALOGUE_SPORT_SHOP_MODELS } from "@/components/world3d/premium-items/CatalogueSportShopItems";
import type { PlayPlace, PlayProps } from "./play-kit";

function Play({ hudRef }: PlayProps) {
  useEffect(() => { hudRef.current = { line: "BMX Track: play coming soon.", action: null }; }, [hudRef]);
  return null;
}

export const BMX_TRACK_PLACE: PlayPlace = {
  key: "bmx_track",
  name: "BMX Track",
  levels: ["Dirt Jumps", "Pump Track", "BMX Track", "Floodlit BMX Arena"],
  plot: [20, 18],
  play: "Ride the track on a BMX and hit the jumps.",
  Model: CATALOGUE_SPORT_SHOP_MODELS.bmx_track,
  Play,
};
