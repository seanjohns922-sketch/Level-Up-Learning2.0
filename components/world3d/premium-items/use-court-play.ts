"use client";
// The game on the hub's courts (basketball, the Driveway Hoop and the Sports set): press SHOOT, KICK or
// SERVE and the explorer turns to the target while a power meter rises and falls; let go (or tap again)
// in the green zone to score. Scores are kept per court for the visit, bests per kind of court on this
// device, a streak multiplies the points, and basketball courts have Around the World against the clock.
import { useCallback, useEffect, useRef, useState } from "react";
import { sportSounds } from "@/lib/audio/sport-sfx";
import { AROUND_THE_WORLD, AROUND_THE_WORLD_RING, COURT_SCALE, planShot, type Shot, type Vec3 } from "@/lib/world3d/basketball";
import { readCourtBests, withCourtBest, writeCourtBests, type CourtBests } from "@/lib/world3d/court-bests";
import { judgeRelease, powerAt, streakMultiplier, sweetZone, TAP_SECONDS, type ShotGame } from "@/lib/world3d/shot-skill";
import { chooseTarget, planSportShot, type SportKind, type SportShot } from "@/lib/world3d/sports";

/** A court, pitch or hoop the explorer can play on, its targets (and any Around the World spots) in world space. */
export type CourtTarget = {
  id: string;
  kind: ShotGame;
  /** Which best it counts towards: the kind of court ("basketball", "driveway_hoop", "soccer", ...). */
  game: string;
  court: { x: number; z: number; reach: number; targets: readonly Vec3[]; spots?: readonly (readonly [number, number])[] };
};
export type ShotInFlight = { id: number; plan: Shot | SportShot; courtId: string; game: string; releasedAt: number };
/** Lining up a shot: where from, at what, how the meter is judged, and when charging began (performance.now ms). */
export type CourtAim = { court: CourtTarget; from: Vec3; target: Vec3; metres: number; zone: { spot: number; half: number }; heading: number; startedAt: number; held: boolean; pressedAt: number };
export type CourtMessage = { text: string; sub?: string; good: boolean; id: number };
export type AroundTheWorld = { courtId: string; game: string; spots: readonly (readonly [number, number])[]; spot: number; startedAt: number };

/** Where the ball leaves from: overhead for throws and serves, at the boot for kicks. */
const releaseHeight = (kind: ShotGame) => (kind === "soccer" || kind === "footy" ? 0.3 : 1.9);
const throws = (kind: ShotGame) => kind === "basketball" || kind === "netball";
/** The court's hoops are drawn bigger than real size; the Driveway Hoop is real size. */
const hoopScale = (court: CourtTarget) => (court.game === "basketball" ? COURT_SCALE : 1);

function targetFor(court: CourtTarget, x: number, z: number): Vec3 | null {
  if (court.kind !== "basketball") return chooseTarget(court.kind, x, z, court.court.targets);
  let best: Vec3 | null = null, bestDistance = Infinity;
  for (const target of court.court.targets) {
    const distance = Math.hypot(target[0] - x, target[2] - z);
    if (distance < bestDistance) { best = target; bestDistance = distance; }
  }
  return best;
}

export function useCourtPlay({ scope, avatarPosRef, face }: {
  /** Whose bests these are (the layout scope). */
  scope: string;
  avatarPosRef: React.MutableRefObject<{ x: number; z: number }>;
  /** Turns the explorer to a heading (0 faces +z), the camera swinging round behind them. */
  face: (heading: number) => void;
}) {
  const [aim, setAim] = useState<CourtAim | null>(null);
  const [shot, setShot] = useState<ShotInFlight | null>(null);
  const [scores, setScores] = useState<Readonly<Record<string, number>>>({});
  const [streak, setStreak] = useState(0);
  const [message, setMessage] = useState<CourtMessage | null>(null);
  const [bests, setBests] = useState<CourtBests>({});
  const [around, setAround] = useState<AroundTheWorld | null>(null);
  // Bests load after mounting (the server render has no storage) and whenever the scope changes.
  useEffect(() => { setBests(readCourtBests(scope)); }, [scope]);
  const aimRef = useRef(aim);
  useEffect(() => { aimRef.current = aim; }, [aim]);
  const nextId = useRef(1);
  const say = useCallback((text: string, good: boolean, sub?: string) => setMessage({ text, good, sub, id: nextId.current++ }), []);
  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => setMessage(null), message.sub ? 2200 : 1500);
    return () => window.clearTimeout(timer);
  }, [message]);
  const saveBest = useCallback((game: string, score: { points?: number; aroundSeconds?: number }) => {
    setBests((was) => {
      const next = withCourtBest(was, game, score);
      if (next !== was) writeCourtBests(scope, next);
      return next;
    });
  }, [scope]);

  /** The meter right now, 0 to 1. */
  const power = useCallback((now = performance.now()) => {
    const current = aimRef.current;
    return current ? powerAt((now - current.startedAt) / 1000) : 0;
  }, []);

  const begin = useCallback((court: CourtTarget, held: boolean) => {
    const { x, z } = avatarPosRef.current;
    const target = targetFor(court, x, z);
    if (!target) return;
    const metres = Math.hypot(target[0] - x, target[2] - z);
    const heading = Math.atan2(target[0] - x, target[2] - z);
    face(heading);
    const now = performance.now();
    // Judged on the real-size court for basketball (the hub draws it bigger).
    const judged = court.kind === "basketball" ? metres / hoopScale(court) : metres;
    setAim({ court, from: [x, releaseHeight(court.kind), z], target, metres: judged, zone: sweetZone(court.kind, judged), heading, startedAt: now, held, pressedAt: now });
  }, [avatarPosRef, face]);

  const release = useCallback(() => {
    const current = aimRef.current;
    if (!current) return;
    const now = performance.now();
    const outcome = judgeRelease(current.court.kind, current.metres, power(now));
    const { court, from, target } = current;
    const plan = court.kind === "basketball" ? planShot(from, target, outcome, hoopScale(court)) : planSportShot(court.kind as SportKind, from, target, outcome);
    aimRef.current = null;
    setAim(null);
    setShot({ id: nextId.current++, plan, courtId: court.id, game: court.game, releasedAt: now });
    if (throws(court.kind)) sportSounds.throw();
    else sportSounds.kick(court.kind === "tennis");
  }, [power]);

  /** The button (or Space, E, Enter) goes down: start lining up, or throw if a tap already started the meter. */
  const press = useCallback((court: CourtTarget | null) => {
    if (shot || !court) return;
    const current = aimRef.current;
    if (!current) begin(court, true);
    else if (!current.held) release();
  }, [shot, begin, release]);
  /** The button comes up: a long hold throws; a quick tap leaves the meter running for the next press. */
  const letGo = useCallback(() => {
    const current = aimRef.current;
    if (!current?.held) return;
    if ((performance.now() - current.pressedAt) / 1000 < TAP_SECONDS) setAim({ ...current, held: false });
    else release();
  }, [release]);
  /** A single press with no hold (a keyboard click on the button): start the meter, or throw. */
  const tap = useCallback((court: CourtTarget | null) => {
    if (shot || !court) return;
    if (aimRef.current) release();
    else begin(court, false);
  }, [shot, begin, release]);
  const cancel = useCallback(() => { aimRef.current = null; setAim(null); }, []);

  const finishShot = useCallback((done: ShotInFlight) => {
    setShot(null);
    const { plan } = done;
    const kind = "sport" in plan ? plan.sport : "basketball";
    if (plan.outcome === "make") (kind === "soccer" || kind === "footy" ? sportSounds.whistle : kind === "tennis" ? () => sportSounds.kick(true) : sportSounds.swish)();
    else if (plan.outcome === "near" && kind !== "tennis" && kind !== "footy") sportSounds.clang();
    const scored = plan.outcome === "make";
    const nextStreak = scored ? streak + 1 : 0;
    const multiplier = scored ? streakMultiplier(nextStreak) : 1;
    const points = plan.points * multiplier;
    setStreak(nextStreak);
    if (scored && multiplier > streakMultiplier(streak)) sportSounds.streak();
    if (points) {
      const total = (scores[done.courtId] ?? 0) + points;
      setScores((was) => ({ ...was, [done.courtId]: (was[done.courtId] ?? 0) + points }));
      saveBest(done.game, { points: total });
    }
    const fire = multiplier >= 3 ? `ON FIRE x${multiplier}` : multiplier === 2 ? "HEATING UP x2" : undefined;
    // Around the World: a make from inside the lit ring moves you on to the next spot.
    const round = around?.courtId === done.courtId ? around : null;
    const ring = round?.spots[round.spot];
    if (round && ring && scored) {
      if (Math.hypot(plan.from[0] - ring[0], plan.from[2] - ring[1]) > AROUND_THE_WORLD_RING) {
        say(`${plan.label} +${points}`, true, "Stand in the lit ring to move on");
        return;
      }
      const next = round.spot + 1;
      if (next >= round.spots.length) {
        const seconds = Math.round((performance.now() - round.startedAt) / 100) / 10;
        setAround(null);
        saveBest(round.game, { aroundSeconds: seconds });
        sportSounds.whistle();
        say(`Around the World in ${seconds} s!`, true, fire);
        return;
      }
      setAround({ ...round, spot: next });
    }
    say(points ? `${plan.label} +${points}` : plan.label, plan.points > 0, fire);
  }, [around, scores, streak, saveBest, say]);

  const startAround = useCallback((court: CourtTarget) => {
    const spots = court.court.spots;
    if (!spots?.length) return;
    setAround({ courtId: court.id, game: court.game, spots, spot: 0, startedAt: performance.now() });
    sportSounds.whistle();
    say("Around the World!", true, "Score from each ring in turn");
  }, [say]);
  const stopAround = useCallback(() => setAround(null), []);
  // Out of time: the round ends where you got to.
  useEffect(() => {
    if (!around) return;
    const left = around.startedAt + AROUND_THE_WORLD.seconds * 1000 - performance.now();
    const timer = window.setTimeout(() => {
      setAround(null);
      sportSounds.whistle();
      say("Time's up!", false, `${around.spot} of ${around.spots.length} spots`);
    }, Math.max(0, left));
    return () => window.clearTimeout(timer);
  }, [around, say]);

  return { aim, shot, scores, streak, multiplier: streakMultiplier(streak), message, bests, around, power, press, letGo, tap, cancel, finishShot, startAround, stopAround, busy: Boolean(aim || shot) };
}
export type CourtPlay = ReturnType<typeof useCourtPlay>;
