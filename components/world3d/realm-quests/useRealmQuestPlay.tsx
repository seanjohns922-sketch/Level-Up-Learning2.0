"use client";
// A realm's three quests, played in its world: the realm's own explore quest (a hunt, beat the clock, the
// explorer's map or the sealed gate), Banish the Fog (purple fog and the Fog's seal over a landmark, three typed
// questions from today's lesson) and Help a villager (one of the world's citizens lost something). Each world
// gives its places, ground and citizens; everything else is the same in every realm (one rulebook). The server
// checks and pays each finished quest (completeRealmQuest); everything here is the play.
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Check, MapPinned, Timer } from "lucide-react";
import type { AvatarOutfit } from "@/components/avatar/StudentAvatar";
import StrongholdSeal from "@/components/world3d/StrongholdSeal";
import { KeyboardWorldAction } from "@/components/world3d/SharedWorldPlayer";
import { WorldInteractionPrompt } from "@/components/world3d/WorldInteractionPrompt";
import { GOLD } from "@/components/world3d/friends/FriendBits";
import { QUEST_ICONS } from "@/components/quests/RealmQuestParts";
import { LightBeam } from "@/components/world3d/nexus-v2/NexusKit";
import { Beacon } from "@/components/world3d/nexus-v2/NexusCityLife";
import { FogCloud } from "@/components/world3d/nexus-v2/NexusWorlds";
import {
  REALM_BADGES, REALM_QUEST_XP, completeRealmQuest, ensureHunt, findHuntSpot, realmExploreQuest, realmQuestDef, realmQuestSeed, realmVillager,
  useActiveRealmQuest, useHunt, useRealmQuests, type QuestRealm, type RealmQuestId,
} from "@/lib/realm-quests";
import { fogQuestions, type FogQuestion } from "@/lib/realm-quest-questions";
import { GATE_ROUNDS, gateRounds } from "@/lib/realm-quest-puzzles";
import { nearestSpot, pickQuestSpots, type QuestSpot } from "@/lib/world3d/realm-quest-spots";
import { FogCard, GateCard, HintButton, QuestTracker, VillagerTalk } from "./RealmQuestCards";
import {
  COLLECT_REACH, HintArrow, NearWatch, QuestPickups, RuneGate, StandingVillager, SurveyFlag, type GroundAt, type PickupShape, type PlayerRef, type V3,
} from "./RealmQuestScene";

const VILLAGER_REACH = 4;
const GATE_REACH = 6;
const MAP_REACH = 4.5;
const HINT_SECONDS = 7;

/** The realm's explore quest, as this world plays it. */
export type ExploreSetup =
  /** Things hidden at the day's spots (Crystal Hunt, Lucky Clover Hunt, Star Fragment Hunt). */
  | { kind: "hunt"; shape: PickupShape; glow: string; body: string; /** "the city" */ where: string }
  /** Collect every orb along a route before the clock runs out (Beat the Clock). Starts somewhere new each day. */
  | { kind: "clock"; route: readonly QuestSpot[]; seconds: number; glow: string; body: string; where: string }
  /** Visit three named survey points (Explorer's Map). */
  | { kind: "map"; points: ReadonlyArray<{ name: string; at: QuestSpot }> }
  /** Walk to the rune gate and finish its patterns (The Sealed Gate). */
  | { kind: "gate"; at: QuestSpot; face: number; /** "beside the river" */ where: string };

export type RealmQuestWorld = {
  realm: QuestRealm;
  /** The level's key for the day's spots ("Year 3"). */
  levelKey: string;
  /** Ground and Level 1 trails: nothing walks; things are tapped. */
  trail: boolean;
  player: PlayerRef;
  canStandAt?: (x: number, z: number) => boolean;
  groundAt: GroundAt;
  /** Hand-placed spots for hunts and the villager's lost thing (reachable ones are kept). */
  spots: readonly QuestSpot[];
  avoid?: readonly QuestSpot[];
  /** On a trail, where the hint measures from. */
  trailCentre: QuestSpot;
  explore: ExploreSetup;
  fog: { at: QuestSpot; radius: number; height?: number; /** "the plaza" */ place: string };
  villager: { at: QuestSpot; face?: number; look: Required<AvatarOutfit>; /** "near the plaza" */ where: string };
  /** The villager's lost thing, drawn at a spot. */
  lostThing: (at: V3) => ReactNode;
  /** Used when the opening lesson is unknown (Demo): the world's own level and week. */
  fallbackLesson: { level: string; week: number };
};

type VillagerStep = "find" | "talk" | "search" | "return" | "thanks";

/** A realm's quests for its world: `scene` goes inside the Canvas, `overlay` over it. */
export function useRealmQuestPlay(world: RealmQuestWorld) {
  const { realm, levelKey, trail, player, canStandAt, groundAt, explore, fog, villager } = world;
  const state = useRealmQuests();
  const active = useActiveRealmQuest();
  const hunt = useHunt();
  const entry = state?.realms[realm] ?? null;
  const day = state?.day ?? "";
  const colour = REALM_BADGES[realm].colour;
  const exploreDef = realmExploreQuest(realm);
  const villagerInfo = realmVillager(realm);
  const playing = active?.realm === realm && entry?.unlocked ? active.quest : null;
  const walker = trail ? undefined : player;
  const huntCount = explore.kind === "hunt" ? exploreCount(realm, 5) : 0;

  // The day's spots: the hunt's finds (if any), then the villager's lost thing.
  const spotList = world.spots, avoidList = world.avoid;
  const spots = useMemo(() => {
    if (!day) return [] as QuestSpot[];
    const avoid: QuestSpot[] = [...(avoidList ?? []), villager.at, fog.at];
    return pickQuestSpots(spotList, huntCount + 1, realmQuestSeed(day, `spots:${realm}:${levelKey}`), trail ? undefined : canStandAt, avoid, 5);
  }, [day, realm, levelKey, trail, canStandAt, spotList, avoidList, villager.at, fog.at, huntCount]);
  const huntSpots = useMemo(() => spots.slice(0, huntCount), [spots, huntCount]);
  const lostSpot = spots[huntCount] ?? null;
  useEffect(() => { if (day) ensureHunt(realm, day); }, [realm, day]);
  const found = hunt.realm === realm && hunt.day === day ? hunt.found : [];
  const finishing = useRef(new Set<string>());
  const finish = (quest: RealmQuestId) => {
    if (finishing.current.has(`${day}:${quest}`)) return;
    finishing.current.add(`${day}:${quest}`);
    void completeRealmQuest(realm, quest).then((ok) => { if (!ok) finishing.current.delete(`${day}:${quest}`); });
  };
  const exploreOn = playing === exploreDef.id;
  const from = (): QuestSpot => (trail ? world.trailCentre : [player.current.x, player.current.z]);

  // Hints: an arrow and a light to something for a few seconds.
  const [hint, setHint] = useState<{ index: number; tick: number } | null>(null);
  useEffect(() => {
    if (!hint) return;
    const timer = window.setTimeout(() => setHint(null), HINT_SECONDS * 1000);
    return () => window.clearTimeout(timer);
  }, [hint]);
  // Each press shows the hint afresh (a new tick restarts its time).
  const hintTo = (index: number | null) => { if (index !== null) setHint((was) => ({ index, tick: (was?.tick ?? 0) + 1 })); };

  /* ── Hunt ── */
  const huntOn = exploreOn && explore.kind === "hunt" && huntSpots.length > 0;
  const onFind = (index: number) => { if (findHuntSpot(realm, day, index) >= huntSpots.length) finish(exploreDef.id); };

  /* ── Beat the Clock: the run lives on this screen only (a new try starts the clock again) ── */
  const clockOn = exploreOn && explore.kind === "clock";
  const route = explore.kind === "clock" ? explore.route : null;
  const orbCount = exploreCount(realm, 8);
  const orbs = useMemo(() => {
    if (!route || !day) return [] as QuestSpot[];
    const open = trail || !canStandAt ? [...route] : route.filter(([x, z]) => canStandAt(x, z));
    if (open.length <= orbCount) return open;
    const start = realmQuestSeed(day, `clock:${levelKey}`) % (open.length - orbCount + 1);
    return open.slice(start, start + orbCount);
  }, [route, day, trail, canStandAt, orbCount, levelKey]);
  // The clock starts when the explorer presses Go; time up ends the run (Try again starts a new one).
  const [run, setRun] = useState<{ quest: typeof active; started: number; got: number[] } | null>(null);
  const runNow = clockOn && run?.quest === active ? run : null;
  const seconds = explore.kind === "clock" ? explore.seconds : 0;
  const [now, setNow] = useState(0);
  const left = runNow ? Math.max(0, Math.ceil(seconds - (now - runNow.started) / 1000)) : seconds;
  const won = Boolean(runNow && runNow.got.length >= orbs.length);
  const over = Boolean(runNow && !won && left <= 0);
  useEffect(() => {
    if (!runNow || won) return;
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, [runNow, won]);
  const startClock = () => { const at = Date.now(); setNow(at); setRun({ quest: active, started: at, got: [] }); };
  const grabOrb = (index: number) => {
    if (!runNow || over || runNow.got.includes(index)) return;
    const got = [...runNow.got, index];
    setRun({ ...runNow, got });
    if (got.length >= orbs.length) finish(exploreDef.id);
  };

  /* ── Explorer's Map ── */
  const mapOn = exploreOn && explore.kind === "map";
  const points = explore.kind === "map" ? explore.points : [];
  const visit = (index: number) => { if (mapOn && findHuntSpot(realm, day, index) >= points.length) finish(exploreDef.id); };

  /* ── The Sealed Gate ── */
  const gateOn = exploreOn && explore.kind === "gate";
  const gate = explore.kind === "gate" ? explore : null;
  const rounds = useMemo(() => (day ? gateRounds(realmQuestSeed(day, "gate")) : []), [day]);
  const [nearGate, setNearGate] = useState(false);
  const [puzzle, setPuzzle] = useState<{ quest: typeof active; open: boolean; solved: boolean } | null>(null);
  const puzzleNow = gateOn && puzzle?.quest === active ? puzzle : null;
  const openPuzzle = () => { if (gateOn) setPuzzle({ quest: active, open: true, solved: false }); };
  const solveGate = () => {
    setPuzzle({ quest: active, open: true, solved: true });
    window.setTimeout(() => finish(exploreDef.id), 1800);
  };

  /* ── Banish the Fog ── */
  const fogOn = playing === "banish_fog";
  const lesson = entry?.lesson ?? { ...world.fallbackLesson, lesson: 1 };
  const [questions, setQuestions] = useState<{ key: string; list: FogQuestion[] } | null>(null);
  const questionKey = `${realm}:${day}:${lesson.level}:${lesson.week}:${lesson.lesson}`;
  useEffect(() => {
    if (!fogOn || questions?.key === questionKey) return;
    let cancelled = false;
    void fogQuestions(realm, lesson.level, lesson.week, lesson.lesson, realmQuestSeed(day, "fog")).then((list) => { if (!cancelled) setQuestions({ key: questionKey, list }); });
    return () => { cancelled = true; };
  }, [fogOn, questionKey, questions?.key, realm, lesson.level, lesson.week, lesson.lesson, day]);
  const [banished, setBanished] = useState<string | null>(null);
  const winFog = () => {
    setBanished(day);
    window.setTimeout(() => finish("banish_fog"), 1600);
  };
  const fogCleared = banished === day;
  const fromWeek = questions?.key === questionKey && questions.list.some((q) => q.from === "week");
  const lessonLabel = !fromWeek
    ? `Quick ${REALM_BADGES[realm].name} questions at your level`
    : entry?.lesson ? `From today's lesson: Week ${lesson.week} · Lesson ${lesson.lesson}` : `From Week ${lesson.week} of your level`;
  const fogY = groundAt(fog.at[0], fog.at[1]);

  /* ── Help a villager ── */
  const villagerOn = playing === "help_villager" && lostSpot !== null && villagerInfo !== null;
  // Each start of the quest begins with finding the villager (the step belongs to that start).
  const [stepState, setStepState] = useState<{ run: typeof active; step: VillagerStep }>({ run: null, step: "find" });
  const step: VillagerStep = villagerOn && stepState.run === active ? stepState.step : "find";
  const setStep = (next: VillagerStep) => setStepState({ run: active, step: next });
  const [nearVillager, setNearVillager] = useState(false);
  const tapVillager = () => {
    if (!villagerOn) return;
    if (step === "find") setStep("talk");
    else if (step === "return") setStep("thanks");
  };
  const tapLost = () => { if (villagerOn && step === "search") setStep("return"); };
  const villagerY = groundAt(villager.at[0], villager.at[1]);
  const lostY = lostSpot ? groundAt(lostSpot[0], lostSpot[1]) : 0;

  const hintSpot = (() => {
    if (!hint) return null;
    if (huntOn && !found.includes(hint.index)) return huntSpots[hint.index] ?? null;
    if (clockOn && runNow && !runNow.got.includes(hint.index)) return orbs[hint.index] ?? null;
    if (mapOn && !found.includes(hint.index)) return points[hint.index]?.at ?? null;
    if (gateOn && gate) return gate.at;
    if (villagerOn) return step === "search" ? lostSpot : villager.at;
    return null;
  })();
  const hintColour = villagerOn ? GOLD : colour;

  const scene = (
    <>
      {huntOn && explore.kind === "hunt" ? <QuestPickups spots={huntSpots} found={found} onFind={onFind} player={walker} groundAt={groundAt} shape={explore.shape} glow={explore.glow} body={explore.body} /> : null}
      {clockOn && explore.kind === "clock" && runNow && !over ? <QuestPickups spots={orbs} found={runNow.got} onFind={grabOrb} player={walker} groundAt={groundAt} shape="orb" glow={explore.glow} body={explore.body} lift={1.4} /> : null}
      {mapOn ? points.map((point, k) => {
        const y = groundAt(point.at[0], point.at[1]), visited = found.includes(k);
        return (
          <group key={point.name}>
            <SurveyFlag at={point.at} y={y} colour={colour} visited={visited} onTap={trail ? () => visit(k) : undefined} />
            {visited ? null : <LightBeam at={[point.at[0], y, point.at[1]]} colour={colour} width={0.45} height={60} />}
            {walker && !visited ? <NearWatch player={walker} at={point.at} reach={MAP_REACH} onChange={(near) => { if (near) visit(k); }} /> : null}
          </group>
        );
      }) : null}
      {gateOn && gate ? (
        <>
          <RuneGate at={gate.at} y={groundAt(gate.at[0], gate.at[1])} face={gate.face} colour={colour} open={Boolean(puzzleNow?.solved)} onTap={openPuzzle} />
          <NearWatch player={walker} at={gate.at} reach={GATE_REACH} onChange={setNearGate} />
          {puzzleNow?.open ? null : <LightBeam at={[gate.at[0], groundAt(gate.at[0], gate.at[1]) + 7, gate.at[1]]} colour={colour} width={0.45} height={60} />}
        </>
      ) : null}
      {hintSpot ? <>{gateOn ? null : <Beacon at={[hintSpot[0], groundAt(hintSpot[0], hintSpot[1]), hintSpot[1]]} colour={hintColour} />}{walker ? <HintArrow player={walker} target={hintSpot} groundAt={groundAt} colour={hintColour} /> : null}</> : null}
      {fogOn ? (
        <>
          <FogCloud at={[fog.at[0], fogY, fog.at[1]]} radius={fog.radius} height={fog.height ?? 9} count={70} size={2.2} seed={41} density={fogCleared ? 0 : 1} />
          <group position={[fog.at[0], fogY + 9, fog.at[1]]} scale={1.7}>
            <StrongholdSeal at={[0, 0, 0]} strength={fogCleared ? 0 : 1} shattering={fogCleared} recovered={false} colour="#a463ff" />
          </group>
        </>
      ) : null}
      {villagerOn && lostSpot ? (
        <>
          <StandingVillager at={villager.at} y={villagerY} face={villager.face} look={villager.look} marker={step === "find" || step === "return"} onTap={tapVillager} />
          <NearWatch player={walker} at={villager.at} reach={VILLAGER_REACH} onChange={setNearVillager} />
          {(step === "find" || step === "return") && !nearVillager ? <Beacon at={[villager.at[0], villagerY, villager.at[1]]} colour={GOLD} /> : null}
          {step === "search" ? (
            <>
              <group onClick={trail ? (event) => { event.stopPropagation(); tapLost(); } : undefined}>{world.lostThing([lostSpot[0], lostY + 1.6, lostSpot[1]])}</group>
              <NearWatch player={walker} at={lostSpot} reach={COLLECT_REACH} onChange={(near) => { if (near) tapLost(); }} />
              <LightBeam at={[lostSpot[0], lostY, lostSpot[1]]} colour={GOLD} width={0.3} height={36} />
            </>
          ) : null}
        </>
      ) : null}
    </>
  );

  const name = villagerInfo?.name ?? "", item = villagerInfo?.item ?? "", their = villagerInfo?.their ?? "their";
  const helperIcon = realmQuestDef(realm, "help_villager")?.icon ?? "cog";
  const ExploreIcon = QUEST_ICONS[exploreDef.icon], HelperIcon = QUEST_ICONS[helperIcon];
  const tap = (walkText: string, tapText: string) => (trail ? tapText : walkText);
  let exploreTracker: ReactNode = null;
  if (huntOn && explore.kind === "hunt") {
    const speech = `${exploreDef.title}. ${found.length} of ${huntSpots.length} ${exploreDef.unit} found. ${tap(`Walk into the glowing ${exploreDef.unit} hidden around ${explore.where}.`, `Tap the glowing ${exploreDef.unit} beside the path.`)} Press hint for a light to the nearest one.`;
    exploreTracker = (
      <QuestTracker title={`${exploreDef.title} ${found.length}/${huntSpots.length}`} icon={<ExploreIcon size={22} />} colour={colour} speech={speech}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ display: "flex", gap: 5, flex: 1 }} role="img" aria-label={`${found.length} of ${huntSpots.length} ${exploreDef.unit} found`}>
            {huntSpots.map((_, k) => (exploreDef.icon === "gem"
              ? <svg key={k} width="26" height="34" viewBox="0 0 26 34" aria-hidden="true"><polygon points="13,1 25,13 13,33 1,13" fill={k < found.length ? colour : "rgba(255,255,255,.14)"} stroke={k < found.length ? "#ffffff" : "rgba(255,255,255,.25)"} strokeWidth="1.5" /></svg>
              : <ExploreIcon key={k} size={28} strokeWidth={2} color={k < found.length ? colour : "rgba(255,255,255,.35)"} fill={k < found.length ? colour : "rgba(255,255,255,.08)"} aria-hidden="true" />))}
          </span>
          <HintButton colour={colour} onClick={() => hintTo(nearestSpot(from(), huntSpots, found))} />
        </div>
      </QuestTracker>
    );
  } else if (clockOn && explore.kind === "clock") {
    const got = runNow?.got.length ?? 0;
    const speech = !runNow
      ? `${exploreDef.title}. Collect all ${orbs.length} ${exploreDef.unit} along ${explore.where} in ${seconds} seconds. ${tap("Run into each glowing orb.", "Tap each glowing orb.")} Press go when you are ready.`
      : over ? `Time's up! You collected ${got} of ${orbs.length} ${exploreDef.unit}. Press try again for a new go.`
      : `${exploreDef.title}. ${got} of ${orbs.length} ${exploreDef.unit} collected. ${left} seconds left. Press hint for a light to the nearest orb.`;
    exploreTracker = (
      <QuestTracker title={over ? "Time's up!" : `${exploreDef.title} ${got}/${orbs.length}`} icon={<Timer size={22} />} colour={colour} speech={speech}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 5 }}>
            <span role="img" aria-label={`${left} seconds left`} style={{ height: 12, borderRadius: 99, background: "rgba(255,255,255,.14)", overflow: "hidden" }}>
              <span style={{ display: "block", height: "100%", width: `${(left / seconds) * 100}%`, borderRadius: 99, background: left <= 10 ? "#fb7185" : colour, transition: "width .25s linear" }} />
            </span>
            <span style={{ fontSize: 14, fontWeight: 800 }}>{!runNow ? `${orbs.length} orbs in ${seconds} seconds. Ready?` : over ? `You got ${got} of ${orbs.length}. Have another go!` : `${left} seconds · ${got} of ${orbs.length} orbs`}</span>
          </span>
          {!runNow ? <HintButton colour={colour} label="Go!" onClick={startClock} /> : over ? <HintButton colour={colour} label="Try again" onClick={startClock} /> : <HintButton colour={colour} onClick={() => hintTo(nearestSpot(from(), orbs, runNow.got))} />}
        </div>
      </QuestTracker>
    );
  } else if (mapOn) {
    const speech = `${exploreDef.title}. Visit the 3 survey points: ${points.map((point, k) => `${point.name}${found.includes(k) ? ", done" : ""}`).join(". ")}. ${tap("Follow the light beams and walk to each flag.", "Tap each flag.")} Press hint for an arrow to the nearest one.`;
    exploreTracker = (
      <QuestTracker title={`${exploreDef.title} ${found.length}/${points.length}`} icon={<MapPinned size={22} />} colour={colour} speech={speech}>
        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 4 }}>
          {points.map((point, k) => (
            <li key={point.name} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14, fontWeight: 800, opacity: found.includes(k) ? 0.7 : 1 }}>
              <span style={{ width: 22, height: 22, display: "grid", placeItems: "center", borderRadius: 99, border: `2px solid ${found.includes(k) ? "#7dff8a" : colour}`, color: "#7dff8a" }}>{found.includes(k) ? <Check size={14} strokeWidth={4} /> : null}</span>
              {point.name}
            </li>
          ))}
        </ul>
        <div style={{ display: "flex", justifyContent: "flex-end" }}><HintButton colour={colour} onClick={() => hintTo(nearestSpot(from(), points.map((point) => point.at), found))} /></div>
      </QuestTracker>
    );
  } else if (gateOn && gate && !puzzleNow?.open) {
    exploreTracker = (
      <QuestTracker title={exploreDef.title} icon={<ExploreIcon size={22} />} colour={colour} speech={`${exploreDef.title}. Follow the light to the rune gate ${gate.where}${trail ? ", then tap it" : ""}. Finish its patterns to open it.`}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ flex: 1, fontSize: 14, fontWeight: 700 }}>Follow the light to the rune gate {gate.where}.</span>
          <HintButton colour={colour} onClick={() => hintTo(0)} />
        </div>
      </QuestTracker>
    );
  }

  const helperTracker = (title: string, text: string, speech: string, withHint = false) => (
    <QuestTracker title={title} icon={<HelperIcon size={22} />} colour={colour} speech={speech}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <span style={{ flex: 1, fontSize: 14, fontWeight: 700 }}>{text}</span>
        {withHint ? <HintButton colour={GOLD} onClick={() => hintTo(-1)} /> : null}
      </div>
    </QuestTracker>
  );

  const overlay = (
    <>
      {exploreTracker}
      {gateOn && puzzleNow?.open ? <GateCard key={day} rounds={rounds.slice(0, GATE_ROUNDS)} colour={colour} onSolved={solveGate} /> : null}
      {gateOn && gate && nearGate && !trail && !puzzleNow?.open ? (
        <>
          <WorldInteractionPrompt location="The sealed gate" status="Finish its patterns to open it" actionLabel="OPEN THE GATE" onAction={openPuzzle} />
          <KeyboardWorldAction enabled onAction={openPuzzle} />
        </>
      ) : null}
      {fogOn && questions?.key === questionKey ? <FogCard key={questionKey} questions={questions.list} lessonLabel={lessonLabel} cleared={`${capitalise(fog.place)} is clear`} onWin={winFog} /> : null}
      {villagerOn && step === "find" ? helperTracker(`Help ${name}`, `Follow the gold light to find ${name} ${villager.where}.`, `Help ${name}. Follow the gold light to find ${name} ${villager.where}${trail ? ", then tap them" : ""}. Press hint for an arrow.`, true) : null}
      {villagerOn && step === "search" ? helperTracker(`Help ${name}`, `Find ${name}'s ${item}.`, `Help ${name}. Find ${their} lost ${item}. ${tap("Walk into it to pick it up.", "Tap it when you see it.")}`, true) : null}
      {villagerOn && step === "return" ? helperTracker(`Help ${name}`, `You found the ${item}! Take it back to ${name}.`, `You found ${name}'s ${item}! Take it back to ${name}. Follow the gold light, or press hint for an arrow.`, true) : null}
      {villagerOn && (step === "find" || step === "return") && nearVillager && !trail ? (
        <>
          <WorldInteractionPrompt location={name} status={step === "return" ? `Has the ${item} back?` : "Needs your help"} actionLabel={step === "return" ? `GIVE BACK THE ${item.toUpperCase()}` : `TALK TO ${name.toUpperCase()}`} onAction={tapVillager} />
          <KeyboardWorldAction enabled onAction={tapVillager} />
        </>
      ) : null}
      {villagerOn && step === "talk" && villagerInfo ? <VillagerTalk name={name} line={villagerInfo.lost} icon={helperIcon} action="I'll find it!" onAction={() => setStep("search")} /> : null}
      {villagerOn && step === "thanks" && villagerInfo ? <VillagerTalk name={name} line={villagerInfo.thanks} icon={helperIcon} action={`+${REALM_QUEST_XP} XP`} onAction={() => finish("help_villager")} /> : null}
    </>
  );

  // While a quest prompt shows, the world's own prompts (gates, doors) step aside.
  const prompting = (villagerOn && nearVillager && (step === "find" || step === "return")) || (gateOn && nearGate && !puzzleNow?.open);
  return { scene, overlay, playing, prompting: Boolean(prompting) && !trail };
}

/** How many things the realm's explore quest has to find. */
const exploreCount = (realm: QuestRealm, otherwise: number) => realmExploreQuest(realm).count ?? otherwise;
const capitalise = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
