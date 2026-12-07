"use client";
// Number Nexus realm quests in the city: the Crystal Hunt (five glowing crystals at the day's spots), Banish the
// Fog (purple fog and the Fog's seal over the plaza, three typed questions from today's lesson) and Help a villager
// (Rivet lost his gear somewhere in the city). The server checks and pays each finished quest
// (completeRealmQuest); everything here is the play. Kept cheap for old school iPads: the crystals are two
// instanced meshes, the fog one point cloud, and only the quest being played is drawn.
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState, type MutableRefObject, type ReactNode } from "react";
import * as THREE from "three";
import { CloudFog, Cog, Compass, Delete, Gem, Sparkles, X } from "lucide-react";
import ReadAloudBtn from "@/components/ReadAloudBtn";
import StrongholdSeal from "@/components/world3d/StrongholdSeal";
import { ProceduralStudentAvatar, KeyboardWorldAction } from "@/components/world3d/SharedWorldPlayer";
import { WorldInteractionPrompt } from "@/components/world3d/WorldInteractionPrompt";
import { GOLD, HEADING, LILAC } from "@/components/world3d/friends/FriendBits";
import { WORLD_AVATAR_SCALE, WORLD_AVATAR_SCALE_OFFSET } from "@/lib/world3d/world-scale";
import {
  completeRealmQuest, ensureHunt, findHuntCrystal, realmCrystalCount, realmQuestSeed, realmVillager, stopRealmQuest, useActiveRealmQuest, useHunt,
  useRealmQuests, REALM_BADGES, REALM_QUEST_XP,
} from "@/lib/realm-quests";
import { FOG_QUESTIONS, fogHelp, fogQuestions, padAnswer, type FogQuestion } from "@/lib/realm-quest-questions";
import { nearestSpot, pickQuestSpots, type QuestSpot } from "@/lib/world3d/realm-quest-spots";
import { Gear, LightBeam, LightBeams, type V3 } from "./NexusKit";
import { Beacon } from "./NexusCityLife";
import { FogCloud } from "./NexusWorlds";
import { SLAB, citizenOutfit, powerUpSpots, type NexusLevel } from "./NexusGridCity";

const TEAL = REALM_BADGES.number.colour;
const COLLECT_REACH = 2.8;
const VILLAGER_REACH = 4;
const HINT_SECONDS = 7;

/** Hand-placed spots the explorer can reach: roads between the blocks, the boulevard lanes and the plaza. */
const CITY_SPOTS: QuestSpot[] = [
  [18, 6], [-18, -6], [18, -30], [-18, -40], [18, -66], [-18, -78], [-40, -18], [40, 18], [-30, 18], [30, -54],
  [-44, -54], [44, -90], [5.5, -30], [-5.5, -64], [5.5, -100], [-7, -7], [7, 6], [54, -10], [-54, -30], [-18, 24],
];
/** Ground and Level 1 are a trail of week stones seen from above: crystals sit beside the boulevard, tapped to collect. */
const TRAIL_SPOTS: QuestSpot[] = [
  [6, -16], [-7, -40], [7, -62], [-7, -86], [7, -108], [-5, -12], [8, -32], [-8, -54], [8, -80], [-8, -100], [5, -118], [-9, -66],
];
const VILLAGER_CITY: QuestSpot = [-4.5, 10.5];
const VILLAGER_TRAIL: QuestSpot = [-7, -6];

type PlayerRef = MutableRefObject<{ x: number; z: number }>;

/* ───────────── 3D pieces ───────────── */

/** The hunt's crystals: one instanced crystal and one instanced ground ring; found ones shrink away. */
function HuntCrystals({ spots, found, onFind, player }: { spots: QuestSpot[]; found: readonly number[]; onFind: (index: number) => void; player?: PlayerRef }) {
  const crystals = useRef<THREE.InstancedMesh>(null);
  const rings = useRef<THREE.InstancedMesh>(null);
  const sent = useRef(new Set<number>());
  const shown = useRef<number[]>(spots.map((_, k) => (found.includes(k) ? 0 : 1)));
  const geo = useMemo(() => new THREE.OctahedronGeometry(0.75, 0).scale(1, 1.6, 1), []);
  const ringGeo = useMemo(() => new THREE.RingGeometry(1.1, 1.45, 6).rotateX(-Math.PI / 2), []);
  useEffect(() => () => { geo.dispose(); ringGeo.dispose(); }, [geo, ringGeo]);
  const m4 = useMemo(() => new THREE.Matrix4(), []), q = useMemo(() => new THREE.Quaternion(), []), e = useMemo(() => new THREE.Euler(), []);
  const pos = useMemo(() => new THREE.Vector3(), []), sc = useMemo(() => new THREE.Vector3(), []);
  const beams = useMemo<V3[]>(() => spots.flatMap(([x, z], k) => (found.includes(k) ? [] : [[x, SLAB, z] as V3])), [spots, found]);
  useFrame(({ clock }, delta) => {
    const t = clock.elapsedTime;
    spots.forEach(([x, z], k) => {
      const gone = found.includes(k);
      if (!gone && player && !sent.current.has(k) && Math.hypot(player.current.x - x, player.current.z - z) < COLLECT_REACH) { sent.current.add(k); onFind(k); }
      shown.current[k] = THREE.MathUtils.damp(shown.current[k] ?? 1, gone ? 0 : 1, 6, delta);
      const s = Math.max(0.0001, shown.current[k]);
      e.set(0, t * 1.4 + k, 0); q.setFromEuler(e);
      pos.set(x, SLAB + 1.7 + Math.sin(t * 2 + k) * 0.25 + (1 - s) * 2.5, z); sc.setScalar(s * (1 + Math.sin(t * 4 + k) * 0.05));
      crystals.current?.setMatrixAt(k, m4.compose(pos, q, sc));
      e.set(0, t * 0.6, 0); q.setFromEuler(e); pos.set(x, SLAB + 0.06, z); sc.setScalar(s);
      rings.current?.setMatrixAt(k, m4.compose(pos, q, sc));
    });
    if (crystals.current) crystals.current.instanceMatrix.needsUpdate = true;
    if (rings.current) rings.current.instanceMatrix.needsUpdate = true;
  });
  // Ground and Level 1 have no walking: a tap collects. In the city a tap only counts once you are close.
  const tap = (index: number | undefined) => {
    if (index === undefined || found.includes(index) || sent.current.has(index)) return;
    const [x, z] = spots[index];
    if (player && Math.hypot(player.current.x - x, player.current.z - z) > COLLECT_REACH * 3) return;
    sent.current.add(index);
    onFind(index);
  };
  return (
    <group>
      <instancedMesh ref={crystals} args={[geo, undefined, spots.length]} frustumCulled={false} onClick={(event) => { event.stopPropagation(); tap(event.instanceId); }}>
        <meshStandardMaterial color="#d8fffa" emissive={TEAL} emissiveIntensity={1.8} flatShading toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={rings} args={[ringGeo, undefined, spots.length]} frustumCulled={false}>
        <meshBasicMaterial color={TEAL} transparent opacity={0.85} toneMapped={false} depthWrite={false} />
      </instancedMesh>
      <LightBeams at={beams} colour={TEAL} width={0.35} height={36} />
    </group>
  );
}

/** The hint: an arrow at the explorer's feet turning towards the nearest crystal. */
function HintArrow({ player, target }: { player: PlayerRef; target: QuestSpot }) {
  const ref = useRef<THREE.Mesh>(null);
  const geo = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(0, 1.6); shape.lineTo(0.9, 0.3); shape.lineTo(0.35, 0.3); shape.lineTo(0.35, -1); shape.lineTo(-0.35, -1); shape.lineTo(-0.35, 0.3); shape.lineTo(-0.9, 0.3); shape.closePath();
    return new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2);
  }, []);
  useEffect(() => () => geo.dispose(), [geo]);
  useFrame(({ clock }) => {
    const mesh = ref.current; if (!mesh) return;
    const { x, z } = player.current, angle = Math.atan2(target[0] - x, target[1] - z);
    mesh.position.set(x + Math.sin(angle) * 2.4, SLAB + 0.15, z + Math.cos(angle) * 2.4);
    mesh.rotation.y = angle + Math.PI;
    mesh.scale.setScalar(1 + Math.sin(clock.elapsedTime * 6) * 0.12);
  });
  return <mesh ref={ref} geometry={geo}><meshBasicMaterial color={TEAL} transparent opacity={0.95} toneMapped={false} depthWrite={false} side={THREE.DoubleSide} /></mesh>;
}

/** Rivet, the villager: one of the city's own citizens, with a gold marker while he needs you. */
function Villager({ at, marker, onTap }: { at: QuestSpot; marker: boolean; onTap: () => void }) {
  const look = useMemo(() => citizenOutfit(11), []);
  const still = useRef(false);
  const mark = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => { if (mark.current) { mark.current.rotation.y = clock.elapsedTime * 2; mark.current.position.y = 3.3 + Math.sin(clock.elapsedTime * 3) * 0.15; } });
  return (
    <group position={[at[0], SLAB + 0.73, at[1]]} rotation={[0, 0.3, 0]} onClick={(event) => { event.stopPropagation(); onTap(); }}>
      <group scale={WORLD_AVATAR_SCALE} position={[0, WORLD_AVATAR_SCALE_OFFSET, 0]}><ProceduralStudentAvatar avatar={look} movingRef={still} /></group>
      {marker ? <mesh ref={mark} scale={[0.32, 0.5, 0.32]}><octahedronGeometry args={[1, 0]} /><meshStandardMaterial color={GOLD} emissive={GOLD} emissiveIntensity={1.6} flatShading toneMapped={false} /></mesh> : null}
    </group>
  );
}

/** Watches the explorer's distance to a spot and reports when they arrive or leave. */
function NearWatch({ player, at, reach, onChange }: { player?: PlayerRef; at: QuestSpot; reach: number; onChange: (near: boolean) => void }) {
  const near = useRef(false);
  useFrame(() => {
    if (!player) return;
    const now = Math.hypot(player.current.x - at[0], player.current.z - at[1]) < reach;
    if (now !== near.current) { near.current = now; onChange(now); }
  });
  return null;
}

/* ───────────── Cards ───────────── */

const cardStyle: React.CSSProperties = {
  boxSizing: "border-box", borderRadius: 22, color: "#fff", fontFamily: "var(--font-sans),Barlow,sans-serif", pointerEvents: "auto",
  background: "radial-gradient(120% 70% at 50% 0%,rgba(201,77,242,.3),transparent 62%),linear-gradient(180deg,rgba(40,22,78,.95),rgba(18,11,38,.96))",
  border: "1.5px solid rgba(233,184,250,.42)", boxShadow: "0 22px 54px rgba(0,0,0,.5),inset 0 1px 0 rgba(255,255,255,.14)", backdropFilter: "blur(12px)", WebkitBackdropFilter: "blur(12px)",
};
const headingStyle: React.CSSProperties = { fontFamily: HEADING, fontWeight: 900, letterSpacing: ".07em", textTransform: "uppercase" };
const iconButton: React.CSSProperties = { width: 44, height: 44, flex: "none", display: "grid", placeItems: "center", border: 0, borderRadius: 12, background: "rgba(255,255,255,.1)", color: "#fff", cursor: "pointer" };

function QuestTracker({ title, icon, children, speech, onStop }: { title: string; icon: ReactNode; children: ReactNode; speech: string; onStop: () => void }) {
  return (
    <section aria-label={title} className="rqTracker" style={{ ...cardStyle, position: "absolute", zIndex: 30, left: "max(16px, env(safe-area-inset-left))", padding: "10px 12px", width: "min(330px, calc(100vw - 32px))", display: "flex", flexDirection: "column", gap: 8, borderColor: `${TEAL}99` }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <span aria-hidden="true" style={{ color: TEAL, display: "grid" }}>{icon}</span>
        <strong style={{ ...headingStyle, flex: 1, fontSize: 14 }}>{title}</strong>
        <ReadAloudBtn text={speech} />
        <button type="button" onClick={onStop} aria-label="Stop this quest for now" title="Stop for now" style={iconButton}><X size={18} /></button>
      </div>
      {children}
    </section>
  );
}

function FogCard({ questions, lessonLabel, onWin }: { questions: FogQuestion[]; lessonLabel: string; onWin: () => void }) {
  const [index, setIndex] = useState(0);
  const [typed, setTyped] = useState("");
  const [wrong, setWrong] = useState(0);
  const [right, setRight] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const won = index >= questions.length;
  const question = questions[Math.min(index, questions.length - 1)];
  useEffect(() => { if (!won) input.current?.focus({ preventScroll: true }); }, [index, won]);
  if (!question) return null;
  const fog = Math.round((1 - index / FOG_QUESTIONS) * 100);
  const blast = () => {
    if (right || won) return;
    const answer = padAnswer(typed);
    if (answer === null) return;
    if (answer === question.answer) {
      setRight(true);
      window.setTimeout(() => {
        setRight(false); setTyped(""); setWrong(0);
        setIndex(index + 1);
        if (index + 1 >= questions.length) onWin();
      }, 700);
    } else {
      setWrong((value) => value + 1);
      setTyped("");
    }
  };
  const press = (key: string) => { if (right || won) return; setTyped((value) => (key === "back" ? value.slice(0, -1) : value.length < 7 ? value + key : value)); };
  const help = wrong ? fogHelp(question, wrong) : null;
  const prompt = question.speech ?? question.prompt;
  return (
    <section aria-label="Banish the fog" style={{ ...cardStyle, position: "absolute", zIndex: 30, right: "max(16px, env(safe-area-inset-right))", top: "max(92px, calc(env(safe-area-inset-top) + 86px))", width: "min(440px, calc(100vw - 32px))", maxHeight: "calc(100dvh - 210px)", overflowY: "auto", padding: 14, display: "flex", flexDirection: "column", gap: 10 }}>
      <header style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <span aria-hidden="true" style={{ width: 44, height: 44, display: "grid", placeItems: "center", borderRadius: 14, background: "linear-gradient(160deg,#c084fc,#7c3aed)", boxShadow: "0 3px 0 rgba(0,0,0,.3)" }}><CloudFog size={24} /></span>
        <span style={{ flex: 1, minWidth: 0 }}>
          <strong style={{ ...headingStyle, display: "block", fontSize: 18 }}>{won ? "Fog banished!" : "Banish the fog!"}</strong>
          <small style={{ display: "block", fontSize: 13, fontWeight: 700, color: LILAC }}>{won ? "The plaza is clear" : `Question ${index + 1} of ${questions.length}`}</small>
        </span>
        <ReadAloudBtn text={won ? "Fog banished! The plaza is clear." : `Banish the fog! Question ${index + 1} of ${questions.length}. ${lessonLabel}.`} />
        <button type="button" onClick={stopRealmQuest} aria-label="Stop this quest for now" title="Stop for now" style={iconButton}><X size={18} /></button>
      </header>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }} aria-label={`Fog ${fog} percent`} role="img">
        <span style={{ ...headingStyle, fontSize: 11, color: LILAC }}>Fog</span>
        <span style={{ flex: 1, height: 10, borderRadius: 99, background: "rgba(255,255,255,.12)", overflow: "hidden" }}><span style={{ display: "block", height: "100%", width: `${fog}%`, borderRadius: 99, background: "linear-gradient(90deg,#a855f7,#e9d5ff)", transition: "width .6s" }} /></span>
        <span style={{ ...headingStyle, fontSize: 12 }}>{fog}%</span>
      </div>
      <span style={{ alignSelf: "flex-start", padding: "4px 10px", borderRadius: 99, fontSize: 12, fontWeight: 700, background: "rgba(255,255,255,.08)", color: "rgba(255,255,255,.85)" }}>{lessonLabel}</span>
      {won ? null : (
        <>
          <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "12px 12px 12px 14px", borderRadius: 16, background: "rgba(255,255,255,.07)" }}>
            <p style={{ flex: 1, margin: 0, fontSize: 19, fontWeight: 800, lineHeight: 1.3 }}>{question.prompt}</p>
            <ReadAloudBtn text={prompt} size="md" />
          </div>
          {help ? (
            <div role="status" style={{ display: "flex", alignItems: "center", gap: 8, padding: "9px 11px", borderRadius: 14, background: "rgba(255,170,80,.14)", border: "1px solid rgba(255,190,110,.5)", fontSize: 14.5, fontWeight: 700 }}>
              <span style={{ flex: 1 }}>{help}</span><ReadAloudBtn text={help} />
            </div>
          ) : null}
          <div style={{ display: "flex", gap: 8 }}>
            <input ref={input} value={typed} inputMode="none" aria-label="Your answer" autoComplete="off"
              onChange={(event) => { if (!right) setTyped(event.target.value.replace(/\D/g, "").slice(0, 7)); }}
              onKeyDown={(event) => { if (event.key === "Enter") blast(); }}
              style={{ flex: 1, minWidth: 0, height: 58, boxSizing: "border-box", padding: "0 14px", borderRadius: 16, border: `3px solid ${right ? "#7dff8a" : "#c084fc"}`, background: right ? "#e9ffe9" : "#fff", color: "#1d1240", fontSize: 28, fontWeight: 900, fontFamily: HEADING }} />
            <button type="button" onClick={blast} disabled={!typed || right} style={{ display: "flex", alignItems: "center", gap: 6, padding: "0 18px", minHeight: 58, borderRadius: 16, border: 0, cursor: "pointer", ...headingStyle, fontSize: 16, color: "#2a0b4a", background: "linear-gradient(180deg,#f0d4ff,#c084fc)", boxShadow: "0 4px 0 #7c3aed", opacity: !typed || right ? 0.6 : 1 }}>
              <Sparkles size={18} aria-hidden="true" />{right ? "Right!" : "Blast"}
            </button>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: 6 }}>
            {["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"].map((key) => (
              <button key={key} type="button" onClick={() => press(key)} style={{ minHeight: 48, borderRadius: 12, border: "1px solid rgba(255,255,255,.12)", background: "rgba(255,255,255,.09)", color: "#fff", fontSize: 20, fontWeight: 900, fontFamily: HEADING, cursor: "pointer" }}>{key}</button>
            ))}
            <button type="button" onClick={() => press("back")} aria-label="Delete" style={{ gridColumn: "span 2", minHeight: 48, borderRadius: 12, border: "1px solid rgba(255,255,255,.12)", background: "rgba(255,255,255,.09)", color: "#fff", display: "grid", placeItems: "center", cursor: "pointer" }}><Delete size={22} /></button>
          </div>
        </>
      )}
    </section>
  );
}

function VillagerTalk({ name, line, action, onAction }: { name: string; line: string; action: string; onAction: () => void }) {
  return (
    <section aria-label={`${name} says`} style={{ ...cardStyle, position: "absolute", zIndex: 31, left: "50%", transform: "translateX(-50%)", bottom: "max(110px, calc(env(safe-area-inset-bottom) + 100px))", width: "min(520px, calc(100vw - 32px))", padding: 14, display: "flex", alignItems: "center", gap: 12, borderColor: "rgba(249,168,212,.6)" }}>
      <span aria-hidden="true" style={{ width: 52, height: 52, flex: "none", display: "grid", placeItems: "center", borderRadius: 16, background: "linear-gradient(160deg,#f9a8d4,#db2777)", boxShadow: "0 3px 0 rgba(0,0,0,.3)" }}><Cog size={28} /></span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <strong style={{ ...headingStyle, display: "block", fontSize: 14, color: "#f9a8d4" }}>{name}</strong>
        <span style={{ display: "block", fontSize: 16, fontWeight: 700, lineHeight: 1.3 }}>{line}</span>
      </span>
      <ReadAloudBtn text={`${name} says: ${line}`} />
      <button type="button" onClick={onAction} style={{ minHeight: 52, padding: "0 16px", borderRadius: 14, border: 0, cursor: "pointer", ...headingStyle, fontSize: 14, color: "#3a2600", background: `linear-gradient(180deg,#ffe58a,${GOLD})`, boxShadow: "0 3px 0 #a8620b", whiteSpace: "nowrap" }}>{action}</button>
    </section>
  );
}

/* ───────────── The quests, wired into the world ───────────── */

type VillagerStep = "find-rivet" | "talk" | "search" | "return" | "thanks";

/**
 * The Number Nexus realm quests for the world: `scene` goes inside the Canvas, `overlay` over it.
 * `player` is the walking explorer (absent on the Ground and Level 1 trail, where things are tapped).
 * `fallbackLesson` is used when the opening lesson is unknown (Demo): the world's own level and week.
 */
export function useNexusRealmQuests({ level, trail, canStandAt, player, fallbackLesson }: {
  level: NexusLevel; trail: boolean; canStandAt: (x: number, z: number) => boolean; player: PlayerRef; fallbackLesson: { level: string; week: number };
}) {
  const state = useRealmQuests();
  const active = useActiveRealmQuest();
  const hunt = useHunt();
  const entry = state?.realms.number ?? null;
  const day = state?.day ?? "";
  const villagerInfo = realmVillager("number");
  const playing = active?.realm === "number" && entry?.unlocked ? active.quest : null;
  const walker = trail ? undefined : player;

  // The day's spots: five crystals, then the villager's lost gear.
  const villagerAt = trail ? VILLAGER_TRAIL : VILLAGER_CITY;
  const spots = useMemo(() => {
    if (!day) return [] as QuestSpot[];
    const avoid: QuestSpot[] = [...powerUpSpots(level).map(({ at }) => [at[0], at[2]] as QuestSpot), villagerAt];
    return pickQuestSpots(trail ? TRAIL_SPOTS : CITY_SPOTS, realmCrystalCount("number") + 1, realmQuestSeed(day, `spots:${level}`), trail ? undefined : canStandAt, avoid, 5);
  }, [day, level, trail, canStandAt, villagerAt]);
  const crystalSpots = useMemo(() => spots.slice(0, realmCrystalCount("number")), [spots]);
  const gearSpot = spots[realmCrystalCount("number")] ?? null;
  useEffect(() => { if (day) ensureHunt(day); }, [day]);
  const found = hunt.day === day ? hunt.found : [];
  const finishing = useRef(new Set<string>());
  const finish = (quest: "crystal_hunt" | "banish_fog" | "help_villager") => {
    if (finishing.current.has(`${day}:${quest}`)) return;
    finishing.current.add(`${day}:${quest}`);
    void completeRealmQuest("number", quest).then((ok) => { if (!ok) finishing.current.delete(`${day}:${quest}`); });
  };

  // Crystal Hunt.
  const huntOn = playing === "crystal_hunt" && crystalSpots.length > 0;
  const [hint, setHint] = useState<{ index: number; until: number } | null>(null);
  const onFind = (index: number) => {
    const count = findHuntCrystal(day, index);
    if (count >= crystalSpots.length) finish("crystal_hunt");
  };
  useEffect(() => {
    if (!hint) return;
    const timer = window.setTimeout(() => setHint(null), Math.max(0, hint.until - Date.now()));
    return () => window.clearTimeout(timer);
  }, [hint]);
  const showHint = () => {
    const index = nearestSpot(trail ? [0, -20] : [player.current.x, player.current.z], crystalSpots, found);
    if (index !== null) setHint({ index, until: Date.now() + HINT_SECONDS * 1000 });
  };
  const hintSpot = huntOn && hint && !found.includes(hint.index) ? crystalSpots[hint.index] : null;

  // Banish the Fog.
  const fogOn = playing === "banish_fog";
  const lesson = entry?.lesson ?? { ...fallbackLesson, lesson: 1 };
  const [questions, setQuestions] = useState<{ key: string; list: FogQuestion[] } | null>(null);
  const questionKey = `${day}:${lesson.level}:${lesson.week}:${lesson.lesson}`;
  useEffect(() => {
    if (!fogOn || questions?.key === questionKey) return;
    let cancelled = false;
    void fogQuestions("number", lesson.level, lesson.week, lesson.lesson, realmQuestSeed(day, "fog")).then((list) => { if (!cancelled) setQuestions({ key: questionKey, list }); });
    return () => { cancelled = true; };
  }, [fogOn, questionKey, questions?.key, lesson.level, lesson.week, lesson.lesson, day]);
  const [banished, setBanished] = useState<string | null>(null);
  const winFog = () => {
    setBanished(day);
    window.setTimeout(() => finish("banish_fog"), 1600);
  };
  const fogCleared = banished === day;

  // Help a villager.
  const villagerOn = playing === "help_villager" && gearSpot !== null && villagerInfo !== null;
  // Each start of the quest begins with finding Rivet (the step belongs to that start).
  const [stepState, setStepState] = useState<{ run: typeof active; step: VillagerStep }>({ run: null, step: "find-rivet" });
  const step: VillagerStep = villagerOn && stepState.run === active ? stepState.step : "find-rivet";
  const setStep = (next: VillagerStep) => setStepState({ run: active, step: next });
  const [nearVillager, setNearVillager] = useState(false);
  const tapVillager = () => {
    if (!villagerOn) return;
    if (step === "find-rivet") setStep("talk");
    else if (step === "return") setStep("thanks");
  };
  const tapGear = () => { if (villagerOn && step === "search") setStep("return"); };

  const lessonLabel = entry?.lesson ? `From today's lesson: Week ${lesson.week} · Lesson ${lesson.lesson}` : `From Week ${lesson.week} of your level`;

  const scene = (
    <>
      {huntOn ? <HuntCrystals spots={crystalSpots} found={found} onFind={onFind} player={walker} /> : null}
      {hintSpot ? <><Beacon at={[hintSpot[0], SLAB, hintSpot[1]]} colour={TEAL} />{walker ? <HintArrow player={walker} target={hintSpot} /> : null}</> : null}
      {fogOn ? (
        <>
          <FogCloud at={[0, SLAB, 0]} radius={15} height={9} count={70} size={2.2} seed={41} density={fogCleared ? 0 : 1} />
          <group position={[0, 9, 0]} scale={1.7}>
            <StrongholdSeal at={[0, 0, 0]} strength={fogCleared ? 0 : 1} shattering={fogCleared} recovered={false} colour="#a463ff" />
          </group>
        </>
      ) : null}
      {villagerOn && gearSpot ? (
        <>
          <Villager at={villagerAt} marker={step === "find-rivet" || step === "return"} onTap={tapVillager} />
          <NearWatch player={walker} at={villagerAt} reach={VILLAGER_REACH} onChange={setNearVillager} />
          {(step === "find-rivet" || step === "return") && !nearVillager ? <Beacon at={[villagerAt[0], SLAB, villagerAt[1]]} colour={GOLD} /> : null}
          {step === "search" ? (
            <>
              <group onClick={trail ? (event) => { event.stopPropagation(); tapGear(); } : undefined}><Gear at={[gearSpot[0], SLAB + 1.6, gearSpot[1]]} r={0.9} colour={GOLD} spin={1.2} glow={4} /></group>
              <NearWatch player={walker} at={gearSpot} reach={COLLECT_REACH} onChange={(near) => { if (near) tapGear(); }} />
            </>
          ) : null}
          {step === "search" ? <LightBeam at={[gearSpot[0], SLAB, gearSpot[1]]} colour={GOLD} width={0.3} height={36} /> : null}
          {step === "search" && hint ? <><Beacon at={[gearSpot[0], SLAB, gearSpot[1]]} colour={GOLD} />{walker ? <HintArrow player={walker} target={gearSpot} /> : null}</> : null}
        </>
      ) : null}
    </>
  );

  const huntSpeech = `Crystal hunt. ${found.length} of ${crystalSpots.length} crystals found. ${trail ? "Tap the glowing crystals beside the path." : "Walk into the glowing crystals hidden around the city."} Press hint for an arrow to the nearest one.`;
  const villagerName = villagerInfo?.name ?? "Rivet";
  const searchSpeech = `Help ${villagerName}. Find his lost ${villagerInfo?.item ?? "gear"} somewhere in the city. ${trail ? "Tap it when you see it." : "Walk into it to pick it up."}`;
  const overlay = (
    <>
      {huntOn ? (
        <div className="rqTrackerSlot" style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 30 }}>
          <QuestTracker title={`Crystal hunt ${found.length}/${crystalSpots.length}`} icon={<Gem size={22} />} speech={huntSpeech} onStop={stopRealmQuest}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ display: "flex", gap: 5, flex: 1 }} role="img" aria-label={`${found.length} of ${crystalSpots.length} crystals found`}>
                {crystalSpots.map((_, k) => (
                  <svg key={k} width="26" height="34" viewBox="0 0 26 34" aria-hidden="true"><polygon points="13,1 25,13 13,33 1,13" fill={k < found.length ? TEAL : "rgba(255,255,255,.14)"} stroke={k < found.length ? "#ccfff8" : "rgba(255,255,255,.25)"} strokeWidth="1.5" /></svg>
                ))}
              </span>
              <button type="button" onClick={showHint} style={{ display: "flex", alignItems: "center", gap: 6, minHeight: 44, padding: "0 14px", borderRadius: 12, border: `1.5px solid ${TEAL}`, background: "rgba(45,212,191,.14)", color: "#fff", cursor: "pointer", ...headingStyle, fontSize: 13 }}>
                <Compass size={17} aria-hidden="true" />Hint
              </button>
            </div>
          </QuestTracker>
        </div>
      ) : null}
      {fogOn && questions?.key === questionKey ? <FogCard key={questionKey} questions={questions.list} lessonLabel={lessonLabel} onWin={winFog} /> : null}
      {villagerOn && step === "search" ? (
        <QuestTracker title={`Help ${villagerName}`} icon={<Cog size={22} />} speech={searchSpeech} onStop={stopRealmQuest}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ flex: 1, fontSize: 14, fontWeight: 700 }}>Find {villagerName}&apos;s {villagerInfo?.item ?? "gear"} in the city.</span>
            <button type="button" onClick={() => setHint({ index: -1, until: Date.now() + HINT_SECONDS * 1000 })} style={{ display: "flex", alignItems: "center", gap: 6, minHeight: 44, padding: "0 14px", borderRadius: 12, border: `1.5px solid ${GOLD}`, background: "rgba(255,207,74,.14)", color: "#fff", cursor: "pointer", ...headingStyle, fontSize: 13 }}>
              <Compass size={17} aria-hidden="true" />Hint
            </button>
          </div>
        </QuestTracker>
      ) : null}
      {villagerOn && step === "find-rivet" ? (
        <QuestTracker title={`Help ${villagerName}`} icon={<Cog size={22} />} speech={`Help ${villagerName}. Follow the gold light to find ${villagerName} near the plaza${trail ? ", then tap him" : ""}.`} onStop={stopRealmQuest}>
          <span style={{ fontSize: 14, fontWeight: 700 }}>Follow the gold light to find {villagerName} near the plaza.</span>
        </QuestTracker>
      ) : null}
      {villagerOn && step === "return" ? (
        <QuestTracker title={`Help ${villagerName}`} icon={<Cog size={22} />} speech={`You found ${villagerName}'s ${villagerInfo?.item ?? "gear"}! Take it back to ${villagerName}. Follow the gold light.`} onStop={stopRealmQuest}>
          <span style={{ fontSize: 14, fontWeight: 700 }}>You found the {villagerInfo?.item ?? "gear"}! Take it back to {villagerName}.</span>
        </QuestTracker>
      ) : null}
      {villagerOn && (step === "find-rivet" || step === "return") && nearVillager && !trail ? (
        <>
          <WorldInteractionPrompt location={villagerName} status={step === "return" ? `Has the ${villagerInfo?.item} back?` : "Needs your help"} actionLabel={step === "return" ? `GIVE BACK THE ${(villagerInfo?.item ?? "gear").toUpperCase()}` : `TALK TO ${villagerName.toUpperCase()}`} onAction={tapVillager} />
          <KeyboardWorldAction enabled onAction={tapVillager} />
        </>
      ) : null}
      {villagerOn && step === "talk" && villagerInfo ? <VillagerTalk name={villagerName} line={villagerInfo.lost} action="I'll find it!" onAction={() => setStep("search")} /> : null}
      {villagerOn && step === "thanks" && villagerInfo ? <VillagerTalk name={villagerName} line={villagerInfo.thanks} action={`+${REALM_QUEST_XP} XP`} onAction={() => finish("help_villager")} /> : null}
      <style>{`.rqTracker{top:max(92px,calc(env(safe-area-inset-top) + 86px))}`}</style>
    </>
  );

  return { scene, overlay, playing, nearVillager: villagerOn && nearVillager };
}
