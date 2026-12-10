"use client";
// Airport (play places mockup): the catalogue Airport as it stands in the world, with its show planes
// (the little plane hopping along the strip, the airliner's trip round the sky, the big airport's
// approach strobe) put away while the explorer is flying, so nothing taxis through the player's plane.
// The flight draws its own runway beacons, so the strobe isn't missed.
import { useFrame } from "@react-three/fiber";
import { memo, useRef } from "react";
import type * as THREE from "three";
import { CATALOGUE_CITY_NATURE_MODELS } from "@/components/world3d/premium-items/CatalogueCityNatureItems";
import type { PlayModelProps } from "./play-kit";

const CatalogueAirport = CATALOGUE_CITY_NATURE_MODELS.airport;

function AirportModelScene({ level, night, playing = false }: PlayModelProps) {
  const holder = useRef<THREE.Group>(null);
  // The catalogue model keeps everything that moves in <Live> groups straight under its root (the
  // still parts are baked); at the airport those are the show planes and the strobe. Parked parts
  // (the planes standing by the hangar, the windsock) sit elsewhere and stay.
  useFrame(() => {
    const root = holder.current?.children[0];
    root?.children.forEach((part) => { if (part.userData.keepLive) part.visible = !playing; });
  });
  return <group ref={holder}><CatalogueAirport level={level} night={night} /></group>;
}

/** Memoised: the page re-renders a few times a second to show the hud, and the model only needs `playing`. */
export const AirportModel = memo(AirportModelScene);
