// Play places: the six city places the explorer can actually play in, in preview order.
import { MINI_GOLF_PLACE } from "./mini-golf";
import { WATER_PARK_PLACE } from "./water-park";
import { AIRPORT_PLACE } from "./airport";
import { ROLLER_COASTER_PLACE } from "./roller-coaster";
import { BMX_TRACK_PLACE } from "./bmx-track";
import { BOWLING_PLACE } from "./bowling";
import type { PlayPlace } from "./play-kit";

export const PLAY_PLACES: readonly PlayPlace[] = [MINI_GOLF_PLACE, WATER_PARK_PLACE, AIRPORT_PLACE, ROLLER_COASTER_PLACE, BMX_TRACK_PLACE, BOWLING_PLACE];

/** A play place by its key (the same as its premium style: "mini_golf", "water_park"...). */
export function playPlace(key: string): PlayPlace {
  const place = PLAY_PLACES.find((candidate) => candidate.key === key);
  if (!place) throw new Error(`No play place "${key}"`);
  return place;
}
