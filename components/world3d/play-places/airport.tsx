"use client";
// Airport (play places mockup): STUB, replaced by the real play.
import { useEffect } from "react";
import { CATALOGUE_CITY_NATURE_MODELS } from "@/components/world3d/premium-items/CatalogueCityNatureItems";
import type { PlayPlace, PlayProps } from "./play-kit";

function Play({ hudRef }: PlayProps) {
  useEffect(() => { hudRef.current = { line: "Airport: play coming soon.", action: null }; }, [hudRef]);
  return null;
}

export const AIRPORT_PLACE: PlayPlace = {
  key: "airport",
  name: "Airport",
  levels: ["Grass Airstrip", "Country Airport", "City Airport", "International Airport"],
  plot: [48, 28],
  play: "Take off, fly the plane yourself and land it back on the runway.",
  Model: CATALOGUE_CITY_NATURE_MODELS.airport,
  Play,
};
