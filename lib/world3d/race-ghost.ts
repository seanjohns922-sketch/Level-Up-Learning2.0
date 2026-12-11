// What a learner keeps from racing their own track, on this device only: the best lap, the best
// whole race and a ghost of the best lap to race against. All are tied to a short fingerprint of the
// track, so changing the track starts fresh records rather than comparing with a different course.
import type { CentralWorldGroundTile } from "./central-world-layout";
import type { PlacedRaceItem } from "./race-driving";
import { TRACK_TILE } from "./race-kit";

/* ───────── Track fingerprint ───────── */

/** A short fingerprint of a track: its start line, every Race Kit piece and every painted tarmac square. */
export function raceTrackHash(start: PlacedRaceItem, items: readonly PlacedRaceItem[], tiles: readonly CentralWorldGroundTile[]): string {
  const tarmac = tiles.filter((tile) => tile.tileType === TRACK_TILE);
  const piece = (item: PlacedRaceItem) => `${item.assetKey}@${item.gridX},${item.gridZ},${item.rotation}`;
  const text = [
    piece(start),
    items.map(piece).sort().join(";"),
    tarmac.map((t) => `${t.gridX},${t.gridZ}`).sort().join(";"),
  ].join("|");
  // FNV-1a, 32 bits: plenty to tell a learner's tracks apart.
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36);
}

/* ───────── Ghost laps ───────── */

/** Poses recorded per second of a lap. */
export const GHOST_RATE = 10;
/** Laps longer than this (three minutes) aren't kept as a ghost. */
const GHOST_MAX_FRAMES = 1800;
const VERSION = "g1";
/** Each frame is x, z, y and heading. */
const CHANNELS = 4;
/** Stored as whole numbers: tenths of a metre, hundredths of a radian. */
const SCALE = [10, 10, 10, 100] as const;

/** A recorded lap: `frames` holds x, z, y, heading for each pose, GHOST_RATE poses a second. */
export type RaceGhost = { frames: Float32Array; seconds: number };
export type GhostPose = { x: number; z: number; y: number; heading: number };

const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Builds a ghost lap as it is driven: one pose every 1/GHOST_RATE seconds, up to the three-minute cap. */
export function ghostRecorder() {
  const values: number[] = [];
  return {
    /** Adds the pose for lap time `seconds` to every frame that's due (more than one after a slow frame, so time stays true). */
    sample(seconds: number, pose: GhostPose) {
      for (let due = values.length / CHANNELS; due < GHOST_MAX_FRAMES && seconds >= due / GHOST_RATE; due++) {
        values.push(pose.x, pose.z, pose.y, wrapAngle(pose.heading));
      }
    },
    /** The lap so far as a ghost, or null when there's nothing to keep. */
    finish(seconds: number): RaceGhost | null {
      const count = values.length / CHANNELS;
      return count >= 2 && count < GHOST_MAX_FRAMES ? { frames: Float32Array.from(values), seconds } : null;
    },
    reset() { values.length = 0; },
  };
}

/** A ghost as a short string: whole numbers, each channel stored as the change from the frame before. */
export function encodeGhost(ghost: RaceGhost): string {
  const out: number[] = [];
  const last = [0, 0, 0, 0];
  for (let i = 0; i < ghost.frames.length; i++) {
    const c = i % CHANNELS;
    const value = Math.round(ghost.frames[i] * SCALE[c]);
    out.push(value - last[c]);
    last[c] = value;
  }
  return `${VERSION}|${ghost.seconds.toFixed(2)}|${out.join(",")}`;
}

export function decodeGhost(text: string | null): RaceGhost | null {
  if (!text) return null;
  const [version, secondsText, body] = text.split("|");
  const seconds = Number(secondsText);
  if (version !== VERSION || !body || !(seconds > 0)) return null;
  const deltas = body.split(",").map(Number);
  if (deltas.length % CHANNELS || deltas.length < CHANNELS * 2 || deltas.some((d) => !Number.isInteger(d))) return null;
  const frames = new Float32Array(deltas.length);
  const last = [0, 0, 0, 0];
  for (let i = 0; i < deltas.length; i++) {
    const c = i % CHANNELS;
    last[c] += deltas[i];
    frames[i] = last[c] / SCALE[c];
  }
  return { frames, seconds };
}

/** Writes the ghost's pose at lap time `seconds` into `out`, blending between frames. False once the ghost has finished its lap. */
export function ghostPoseAt(ghost: RaceGhost, seconds: number, out: GhostPose): boolean {
  const count = ghost.frames.length / CHANNELS;
  const at = Math.max(0, seconds) * GHOST_RATE;
  if (seconds > ghost.seconds || at > count - 1) return false;
  const i = Math.min(count - 2, Math.floor(at)), t = at - i;
  const f = ghost.frames, a = i * CHANNELS, b = a + CHANNELS;
  out.x = f[a] + (f[b] - f[a]) * t;
  out.z = f[a + 1] + (f[b + 1] - f[a + 1]) * t;
  out.y = f[a + 2] + (f[b + 2] - f[a + 2]) * t;
  out.heading = f[a + 3] + wrapAngle(f[b + 3] - f[a + 3]) * t;
  return true;
}

/* ───────── Records on this device ───────── */

/** Best times in seconds, and the ghost of the best lap, for one track. */
export type RaceRecords = { track: string; bestLap: number | null; bestRace: number | null; ghost: RaceGhost | null };
/** Something new to keep: a best lap (with its ghost) or a best whole race. */
export type RaceRecord = { track: string } & ({ kind: "lap"; seconds: number; ghost: RaceGhost | null } | { kind: "race"; seconds: number });

const bestKey = (scope: string, kind: "lap" | "race", track: string) => `lul:central-world:race-best-${kind}:v2:${scope}:${track}`;
/** One ghost per explorer, for the track last raced; a new track's ghost replaces it. */
const ghostKey = (scope: string) => `lul:central-world:race-ghost:v1:${scope}`;
/** Best laps from before they were tied to a track. */
const oldBestKey = (scope: string) => `lul:central-world:race-best:v1:${scope}`;

function readSeconds(key: string): number | null {
  const value = Number(window.localStorage.getItem(key));
  return Number.isFinite(value) && value > 0 ? value : null;
}

export function readRaceRecords(scope: string, track: string): RaceRecords {
  const records: RaceRecords = { track, bestLap: null, bestRace: null, ghost: null };
  try {
    const saved = window.localStorage.getItem(ghostKey(scope));
    const split = saved?.indexOf(":") ?? -1;
    return {
      ...records,
      bestLap: readSeconds(bestKey(scope, "lap", track)),
      bestRace: readSeconds(bestKey(scope, "race", track)),
      ghost: saved && split > 0 && saved.slice(0, split) === track ? decodeGhost(saved.slice(split + 1)) : null,
    };
  } catch { return records; }
}

/** Keeps a record if it beats the one stored. True if it was kept. */
export function saveRaceRecord(scope: string, record: RaceRecord): boolean {
  try {
    const key = bestKey(scope, record.kind, record.track);
    const best = readSeconds(key);
    if (best !== null && best <= record.seconds) return false;
    window.localStorage.setItem(key, record.seconds.toFixed(3));
    window.localStorage.removeItem(oldBestKey(scope));
    if (record.kind === "lap" && record.ghost) window.localStorage.setItem(ghostKey(scope), `${record.track}:${encodeGhost(record.ghost)}`);
    return true;
  } catch { return false; /* the record just isn't kept */ }
}
