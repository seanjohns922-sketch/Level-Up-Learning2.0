"use client";
// Bowling: the lane you play on, drawn on its own spot (behind and well below the plot) so the
// camera can be "inside". Level 1 is a backyard skittles lane on the lawn; Levels 2 to 4 are a hall with
// neighbouring lanes, a masking panel over the pins, a monitor and lights, ending in Cosmic Bowl neon.
// Still parts bake into a few draws; the pins, ball and sweep are drawn by the play.
import { LatheGeometry, Vector2 } from "three";
import { Block, Mat } from "@/components/world3d/premium-homes/HomeKit";
import { WARM } from "@/components/world3d/premium-items/ItemKit";
import { Baked, Bead, type CatalogueProps, type V3 } from "@/components/world3d/premium-items/CatalogueKit";
import { Box, BulbString } from "./mini-golf-model";
import { DECK_END_Z, GUTTER_W, HEAD_PIN_Z, LANE_W, PIN_H, PIT_Z, pinSpots } from "./bowling-physics";

/** Where the lane's foul line sits: well behind the plot, out of sight of the street. */
export const HALL_AT: V3 = [0, 0, -70];
/**
 * The lanes are played well below the plot (the whole Play scene and its camera drop this far), so in
 * the hub nothing that stands round the place can ever show inside the hall.
 */
export const HALL_DEPTH = -60;
/** Top of the lane boards (the pins and ball stand on it). */
export const LANE_TOP = 0.06;
/** Lane centres, side to side; the middle one is yours. */
export const LANE_PITCH = LANE_W + GUTTER_W * 2 + 0.7;
const NEON_PINK = "#ff4fd8", NEON_CYAN = "#3fe6ff", SUN = "#ffcc33";

export type HallStyle = { outdoor: boolean; wall: string; carpet: string; accent: string; masking: string; lane: string; neon: string | null; ball: string; side: number; bumpers: boolean; rows: 3 | 4 };
export function hallStyle(level: CatalogueProps["level"]): HallStyle {
  if (level === 1) return { outdoor: true, wall: "#c98a52", carpet: "#74c95a", accent: "#ff5e57", masking: "#ff5e57", lane: "#c98a52", neon: null, ball: "#ff5e57", side: 0, bumpers: true, rows: 3 };
  if (level === 2) return { outdoor: false, wall: "#e8eef6", carpet: "#2c5cc9", accent: "#4c8dff", masking: "#4c8dff", lane: "#e2b77c", neon: null, ball: "#4c8dff", side: 1, bumpers: true, rows: 4 };
  if (level === 3) return { outdoor: false, wall: "#ffe0a8", carpet: "#b8322f", accent: "#ff5e57", masking: "#ff5e57", lane: "#e2b77c", neon: null, ball: "#9a63ff", side: 2, bumpers: false, rows: 4 };
  return { outdoor: false, wall: "#2a1d55", carpet: "#1a1238", accent: NEON_PINK, masking: "#2d1a66", lane: "#4a3a7a", neon: NEON_CYAN, ball: NEON_PINK, side: 2, bumpers: false, rows: 4 };
}

let pinGeometry: LatheGeometry | null = null;
/** A tenpin's turned shape, about 0.64 m tall. */
export function pinShape() {
  if (pinGeometry) return pinGeometry;
  const profile = [[0, 0], [0.085, 0], [0.12, 0.08], [0.142, 0.19], [0.12, 0.31], [0.068, 0.41], [0.062, 0.47], [0.08, 0.54], [0.066, 0.61], [0, PIN_H]].map(([x, y]) => new Vector2(x, y));
  pinGeometry = new LatheGeometry(profile, 14);
  return pinGeometry;
}

/** A still rack of pins on a neighbouring lane. */
function StillPins({ x, rows, glow, night }: { x: number; rows: 3 | 4; glow: string | null; night: boolean }) {
  return (
    <group position={[x, 0.06, 0]}>
      {pinSpots(rows).map(([px, pz], i) => <group key={i} position={[px, 0, pz]}>
        <mesh geometry={pinShape()} castShadow><Mat color="#ffffff" glow={glow && night ? 0.15 : 0} rough={0.3} /></mesh>
        <mesh position={[0, 0.5, 0]}><cylinderGeometry args={[0.072, 0.075, 0.05, 12]} /><Mat color={glow ?? "#e5484d"} glow={glow ? 1.4 : 0} /></mesh>
      </group>)}
    </group>
  );
}

/** One lane: approach, boards, arrows, gutters (or bumpers), the pin deck and the dark pit. */
function LaneBed({ x, style, night, yours }: { x: number; style: HallStyle; night: boolean; yours: boolean }) {
  const len = -PIT_Z, half = LANE_W / 2;
  const edge = style.neon ? [NEON_CYAN, NEON_PINK][Math.abs(Math.round(x / LANE_PITCH)) % 2] : null;
  return (
    <group position={[x, 0, 0]}>
      <Box size={[LANE_W, 0.1, len]} pos={[0, 0.01, -len / 2]} color={style.lane} />
      {/* Boards: a few darker seams. */}
      {[-0.6, -0.3, 0.3, 0.6].map((bx) => <Box key={bx} size={[0.012, 0.004, len]} pos={[bx, 0.062, -len / 2]} color={style.neon ? "#6a58a8" : "#b88a50"} />)}
      <Box size={[LANE_W, 0.012, 1.8]} pos={[0, 0.062, (HEAD_PIN_Z + DECK_END_Z) / 2 - 0.1]} color="#f0d2a0" />
      {/* Arrows and dots to aim at. */}
      {[-0.6, -0.4, -0.2, 0, 0.2, 0.4, 0.6].map((ax) => <mesh key={ax} position={[ax, 0.065, -4.6 + Math.abs(ax) * 1.4]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.07, 3, Math.PI / 2]} /><Mat color={style.neon ? NEON_PINK : "#8f5a2e"} glow={style.neon ? (night ? 2 : 0.8) : 0} /></mesh>)}
      <Box size={[LANE_W + GUTTER_W * 2, 0.03, 0.06]} pos={[0, 0.06, 0]} color={yours ? "#e5484d" : "#22252c"} />
      {/* Approach. */}
      <Box size={[LANE_W + GUTTER_W * 2, 0.1, 5.4]} pos={[0, 0.01, 2.7]} color={style.outdoor ? "#a8703f" : "#e8cfa0"} />
      {style.bumpers ? [-1, 1].map((s) => <Block key={s} size={[GUTTER_W, 0.26, len]} pos={[s * (half + GUTTER_W / 2), 0.13, -len / 2]} color={style.outdoor ? "#8f5a2e" : SUN} r={0.1} />)
        : [-1, 1].map((s) => <group key={s}>
          <Box size={[GUTTER_W, 0.03, len]} pos={[s * (half + GUTTER_W / 2), -0.06, -len / 2]} color="#3a3f4a" />
          <Box size={[0.06, 0.12, len]} pos={[s * (half + GUTTER_W + 0.03), 0.04, -len / 2]} color={edge ?? "#3d4654"} glow={edge ? (night ? 2.2 : 0.9) : 0} />
        </group>)}
      {/* The pit: a dark drop with a cushion at the back. */}
      <Box size={[LANE_W + GUTTER_W * 2, 0.06, 1.0]} pos={[0, -0.25, PIT_Z - 0.5]} color="#14161b" />
      <Box size={[LANE_W + GUTTER_W * 2, 1.2, 0.2]} pos={[0, 0.4, PIT_Z - 1.0]} color={style.outdoor ? "#8f5a2e" : "#1b1d24"} />
    </group>
  );
}

/** The masking panel over the pins: a bright band with a big pin picture and bulbs. */
function Masking({ width, style, night }: { width: number; style: HallStyle; night: boolean }) {
  const glow = style.neon && night ? 0.8 : style.neon ? 0.3 : 0;
  return (
    <group position={[0, 0, HEAD_PIN_Z + 0.4]}>
      <Block size={[width, 2.4, 0.3]} pos={[0, 2.9, 0]} color={style.masking} r={0.08} glow={glow} />
      <Block size={[width, 0.14, 0.34]} pos={[0, 1.68, 0]} color={style.neon ? NEON_CYAN : "#ffffff"} r={0.04} glow={style.neon ? (night ? 2.4 : 1) : 0} />
      {Array.from({ length: style.side * 2 + 1 }, (_, i) => {
        const x = (i - style.side) * LANE_PITCH;
        return <group key={i} position={[x, 2.05, 0.16]} scale={2.2}>
          <mesh geometry={pinShape()}><Mat color="#ffffff" glow={style.neon ? 0.3 : 0} rough={0.3} /></mesh>
          <mesh position={[0, 0.5, 0]}><cylinderGeometry args={[0.072, 0.075, 0.05, 12]} /><Mat color={style.neon ?? "#e5484d"} glow={style.neon ? 1.4 : 0} /></mesh>
        </group>;
      })}
    </group>
  );
}

/** The hall round the lanes: floor, walls, ceiling with light panels, a seating area behind the bowler. */
function Hall({ style, night }: { style: HallStyle; night: boolean }) {
  const width = (style.side * 2 + 1) * LANE_PITCH + 1.6, back = PIT_Z - 1.4, front = 7, depth = front - back, h = 5;
  const lightPanels = Array.from({ length: 6 }, (_, i) => back + 2 + i * ((depth - 4) / 5));
  return (
    <group>
      <Box size={[width, 0.1, depth]} pos={[0, -0.04, (front + back) / 2]} color={style.carpet} />
      {[-1, 1].map((s) => <Box key={s} size={[0.3, h, depth]} pos={[s * (width / 2), h / 2, (front + back) / 2]} color={style.wall} />)}
      <Box size={[width, h, 0.3]} pos={[0, h / 2, back]} color={style.neon ? "#120b2a" : "#2b2f38"} />
      <Box size={[width, h, 0.3]} pos={[0, h / 2, front]} color={style.wall} />
      <Box size={[width, 0.2, depth]} pos={[0, h, (front + back) / 2]} color={style.neon ? "#120b2a" : "#f4f1ea"} />
      {lightPanels.map((z) => <Box key={z} size={[width - 2, 0.06, 0.5]} pos={[0, h - 0.13, z]} color={style.neon ? (Math.round(z) % 2 ? NEON_PINK : NEON_CYAN) : "#fffaf0"} glow={style.neon ? 1.6 : 0.9} />)}
      {/* Stripes along the walls, and stars at Cosmic Bowl. */}
      {[-1, 1].map((s) => <Box key={`b${s}`} size={[0.06, 0.4, depth]} pos={[s * (width / 2 - 0.16), 1.5, (front + back) / 2]} color={style.accent} glow={style.neon ? (night ? 1.6 : 0.8) : 0} />)}
      {style.neon ? Array.from({ length: 24 }, (_, i) => <Bead key={`s${i}`} pos={[(i % 2 ? 1 : -1) * (width / 2 - 0.17), 2.4 + ((i * 7) % 5) * 0.45, back + 1 + ((i * 3.7) % (depth - 2))]} r={0.05 + (i % 3) * 0.02} color={[NEON_CYAN, SUN, NEON_PINK][i % 3]} glow={2} />) : null}
      {/* Seats and a ball rack behind the approach. */}
      {[-1, 1].map((s) => <group key={`seat${s}`} position={[s * 1.8, 0, 6.1]}>
        <Block size={[2.0, 0.45, 0.7]} pos={[0, 0.23, 0]} color={style.accent} r={0.15} glow={style.neon ? 0.4 : 0} />
        <Block size={[2.0, 0.7, 0.2]} pos={[0, 0.7, 0.3]} color={style.accent} r={0.08} glow={style.neon ? 0.4 : 0} />
      </group>)}
      {Array.from({ length: style.side * 2 }, (_, i) => {
        const x = (i - style.side + 0.5) * LANE_PITCH;
        return <group key={`ret${i}`} position={[x, 0, 1.9]}>
          <Block size={[0.5, 0.6, 1.4]} pos={[0, 0.3, 0]} color={style.neon ? "#3a2f58" : "#3d4654"} r={0.2} />
          {[-0.3, 0.05, 0.4].map((z, k) => <Bead key={z} pos={[0, 0.78, z]} r={0.18} color={[SUN, "#4c8dff", NEON_PINK][(i + k) % 3]} glow={style.neon ? 0.6 : 0} />)}
        </group>;
      })}
      <Masking width={width - 0.6} style={style} night={night} />
    </group>
  );
}

/** The backyard: a timber lane on the lawn between paling fences, string lights overhead, a hay-bale backstop. */
function Backyard({ night }: { night: boolean }) {
  const len = -PIT_Z + 6;
  return (
    <group>
      {/* A lawn of its own: the backyard is played below the plot, away from the hub's ground. */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.05, PIT_Z / 2]} receiveShadow><circleGeometry args={[90, 48]} /><meshStandardMaterial color={night ? "#3d5e38" : "#6aa84f"} roughness={1} /></mesh>
      {[-1, 1].map((s) => <group key={s}>
        <Box size={[0.1, 1.5, len + 2]} pos={[s * 2.6, 0.75, PIT_Z / 2 + 1.4]} color="#d9a36a" />
        {Array.from({ length: 9 }, (_, i) => <Box key={i} size={[0.16, 1.8, 0.16]} pos={[s * 2.55, 0.9, 6 - i * 2.6]} color="#8f5a2e" />)}
        {Array.from({ length: 4 }, (_, i) => <Box key={`pole${i}`} size={[0.12, 3, 0.12]} pos={[s * 2.3, 1.5, 0.5 - i * 4.4]} color="#5b3a1e" />)}
      </group>)}
      {Array.from({ length: 4 }, (_, i) => <BulbString key={i} from={[-2.3, 2.9, 0.5 - i * 4.4]} to={[2.3, 2.9, 0.5 - i * 4.4]} n={9} sag={0.35} colours={[WARM, "#ff86b8", "#7fe3ff"]} night={night} />)}
      {[-0.9, 0, 0.9].map((x, i) => <Block key={x} size={[0.9, 0.6, 0.6]} pos={[x, 0.3 + (i === 1 ? 0.6 : 0), PIT_Z - 1.3]} color="#e8c46a" r={0.12} />)}
      {[-0.45, 0.45].map((x) => <Block key={x} size={[0.9, 0.6, 0.6]} pos={[x, 0.9, PIT_Z - 1.3]} color="#dcb85e" r={0.12} />)}
      <Block size={[0.1, 1.0, 1.6]} pos={[2.3, 1.4, -1.5]} color="#22252c" r={0.03} />
    </group>
  );
}

export function BowlingHall({ level, night }: CatalogueProps) {
  const style = hallStyle(level);
  return (
    <group position={HALL_AT}>
      <Baked level={level} night={night}>
        {style.outdoor ? <Backyard night={night} /> : <Hall style={style} night={night} />}
        {Array.from({ length: style.side * 2 + 1 }, (_, i) => {
          const x = (i - style.side) * LANE_PITCH;
          return <group key={i}>
            <LaneBed x={x} style={style} night={night} yours={x === 0} />
            {x !== 0 ? <StillPins x={x} rows={style.rows} glow={style.neon} night={night} /> : null}
          </group>;
        })}
      </Baked>
    </group>
  );
}
