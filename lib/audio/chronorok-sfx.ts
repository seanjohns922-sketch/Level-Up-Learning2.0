"use client";

/**
 * The Chronorok games' sounds, all made on the fly (no files): the start, jumps and landings, near misses,
 * distance chimes, a new best, flips, the stone rolling, switches and bridges, the portal, the finish, stars
 * on the results card, a wipeout and a fall, and Relic Rider's engine. Like the Battle Arena they're on
 * unless muted on this device (the speaker button in every game's header), and nothing plays until the
 * learner has tapped or pressed a key.
 */
import { makeSoundSwitch } from "./sound-switch";
import { filteredNoise, notes, playSynth, runningAudio, synthTone } from "./synth";

const chronoSwitch = makeSoundSwitch("reliq:chronorok:muted");
export const chronoSoundsOn = chronoSwitch.on, setChronoMuted = chronoSwitch.setMuted, subscribeChronoMute = chronoSwitch.subscribe;

const play = (name: string, gap: number, voice: (audio: AudioContext, at: number) => void, delay = 0) =>
  playSynth(name, gap, (a, t) => voice(a, t + delay), chronoSoundsOn);

// C major pentatonic from C5: every chime and star climbs this ladder, so runs of them always sound happy.
const LADDER = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568, 1760] as const;
const rung = (n: number) => LADDER[Math.min(Math.max(n, 0), LADDER.length - 1)];

function thud(audio: AudioContext, at: number, weight: number, pitch = 1) {
  synthTone(audio, at, { type: "sine", from: 150 * pitch, to: 48 * pitch, length: 0.16 + weight * 0.12, volume: 0.22 + weight * 0.28 });
  filteredNoise(audio, at, { type: "lowpass", from: 900 * pitch, to: 160, rise: 0.003, fall: 0.1 + weight * 0.1, volume: 0.12 + weight * 0.22 });
}

function whoosh(audio: AudioContext, at: number, from: number, to: number, length: number, volume: number) {
  filteredNoise(audio, at, { type: "bandpass", from, to, q: 1.3, rise: length * 0.35, fall: length * 0.65, volume });
}

export const chronoSounds = {
  /** A run, ride or level starting: a whoosh into a bright rising chord. */
  go: () => play("chrono-go", 0.4, (a, t) => {
    whoosh(a, t, 300, 2600, 0.45, 0.22);
    notes(a, t + 0.12, "triangle", [523, 659, 784, 1047], 0.05, 0.3, 0.07);
  }),
  jump: () => play("chrono-jump", 0.08, (a, t) => {
    synthTone(a, t, { type: "sine", from: 280, to: 720, length: 0.14, volume: 0.13 });
    whoosh(a, t, 900, 2400, 0.16, 0.05);
  }),
  /** Touching down: `weight` 0 (a hop) to 1 (a big drop). */
  land: (weight = 0.3) => play("chrono-land", 0.1, (a, t) => thud(a, t, Math.min(1, Math.max(0, weight)))),
  /** A close call: a fast whoosh past the ear and a bright ping. */
  nearMiss: () => play("chrono-near", 0.25, (a, t) => {
    whoosh(a, t, 1800, 500, 0.22, 0.2);
    synthTone(a, t + 0.05, { type: "triangle", from: 1568, to: 1760, length: 0.22, volume: 0.06 });
  }),
  /** A distance marker passed: a bell that climbs a step each time (`n` = how many so far). */
  milestone: (n: number) => play("chrono-mile", 0.3, (a, t) => {
    const pitch = rung(n % LADDER.length);
    synthTone(a, t, { type: "sine", from: pitch * 2, to: pitch * 2, length: 0.6, volume: 0.08 });
    synthTone(a, t, { type: "sine", from: pitch * 5.4, to: pitch * 5.4, length: 0.25, volume: 0.015 });
  }),
  /** A new place (Chrono Run's next era): a shimmer rising into an open chord. */
  era: () => play("chrono-era", 1, (a, t) => {
    whoosh(a, t, 600, 6000, 0.7, 0.1);
    notes(a, t + 0.15, "sine", [784, 988, 1175, 1568], 0.08, 0.9, 0.05);
  }),
  /** Passing your best mid-run, or a new best at the end: a short fanfare. */
  newBest: (delay = 0) => play("chrono-best", 1.5, (a, t) => {
    notes(a, t, "square", [523, 659, 784], 0.09, 0.12, 0.06);
    notes(a, t + 0.27, "triangle", [523, 659, 784, 1047], 0, 0.8, 0.09);
    synthTone(a, t + 0.27, { type: "sine", from: 2093, to: 2093, length: 0.5, volume: 0.03 });
  }, delay),
  /** A flip in the air; a combo (`n` flips in one jump) climbs. */
  flip: (n = 1) => play("chrono-flip", 0.15, (a, t) => {
    const base = rung(Math.min(n - 1, 4) * 2);
    notes(a, t, "triangle", [base, base * 1.25, base * 1.5, base * 2], 0.045, 0.14, 0.08);
    whoosh(a, t, 600, 3600, 0.3, 0.1);
  }),
  /** Landing a jump cleanly, level and on both wheels. */
  perfect: () => play("chrono-perfect", 0.4, (a, t) => notes(a, t, "sine", [1047, 1568], 0.07, 0.35, 0.07)),
  /** The rune stone landing after a roll: stone on stone, a little heavier when it lands standing up. */
  roll: (standing: boolean) => play("chrono-roll", 0.06, (a, t) => {
    thud(a, t, standing ? 0.55 : 0.3, standing ? 0.85 : 1.1);
    filteredNoise(a, t, { type: "bandpass", from: 2400, to: 1400, q: 2, rise: 0.003, fall: 0.06, volume: 0.06 });
  }),
  /** A switch pressed and the glass bridges moving. */
  bridge: (open: boolean) => play("chrono-bridge", 0.3, (a, t) => {
    filteredNoise(a, t, { type: "highpass", from: 3000, rise: 0.002, fall: 0.04, volume: 0.15 });
    notes(a, t + 0.06, "sine", open ? [1175, 1568, 2093] : [2093, 1568, 1175], 0.06, 0.4, 0.06);
  }),
  /** Crumbling stone giving way. */
  crumble: () => play("chrono-crumble", 0.5, (a, t) => {
    filteredNoise(a, t, { type: "lowpass", from: 2200, to: 220, rise: 0.01, fall: 0.7, volume: 0.35 });
    for (const offset of [0.05, 0.16, 0.3, 0.42]) filteredNoise(a, t + offset, { type: "bandpass", from: 1600, q: 2.5, rise: 0.003, fall: 0.05, volume: 0.12 });
  }),
  /** Falling away (off the board, the track or the tunnel): a long falling whistle. Kind, never a raspberry. */
  fall: () => play("chrono-fall", 0.8, (a, t) => {
    synthTone(a, t, { type: "sine", from: 880, to: 140, length: 1.1, volume: 0.09 });
    whoosh(a, t, 1800, 260, 1.1, 0.1);
  }),
  /** A wipeout or a hit: a boom, a crunch and bits clattering away. */
  crash: () => play("chrono-crash", 0.6, (a, t) => {
    synthTone(a, t, { type: "sine", from: 120, to: 30, length: 0.6, volume: 0.55 });
    filteredNoise(a, t, { type: "lowpass", from: 3200, to: 180, rise: 0.004, fall: 0.6, volume: 0.45 });
    for (const offset of [0.22, 0.38, 0.5]) filteredNoise(a, t + offset, { type: "bandpass", from: 2800, q: 3, rise: 0.003, fall: 0.05, volume: 0.14 });
  }),
  /** Into the portal or over the line: a swirl up and a held chord. */
  finish: () => play("chrono-finish", 1.5, (a, t) => {
    whoosh(a, t, 400, 5200, 0.5, 0.16);
    notes(a, t + 0.1, "triangle", [523, 659, 784, 1047, 1319], 0.06, 0.18, 0.08);
    notes(a, t + 0.42, "triangle", [523, 784, 1047], 0, 1, 0.07);
  }),
  /** The results card's stars landing one by one (`delay` seconds from now, `gap` apart). */
  stars: (count: number, delay: number, gap: number) => play("chrono-stars", 0.5, (a, t) => {
    for (let i = 0; i < count; i += 1) {
      const pitch = rung(2 + i * 2);
      synthTone(a, t + i * gap, { type: "triangle", from: pitch, to: pitch, length: 0.3, volume: 0.09 });
      synthTone(a, t + i * gap, { type: "sine", from: pitch * 3, to: pitch * 3, length: 0.18, volume: 0.025 });
    }
  }, delay),
  /** A soft click for the cards' buttons. */
  tap: () => play("chrono-tap", 0.05, (a, t) => synthTone(a, t, { type: "triangle", from: 900, to: 700, length: 0.05, volume: 0.05 })),
};

/** Wakes the audio on a tap or key press (iPads only let it start inside one), so the first sound of a
 *  game isn't lost while it starts up. */
export function unlockChronoSounds() {
  runningAudio(chronoSoundsOn);
}

/**
 * Relic Rider's engine: a low buzz that rises with speed and growls when the throttle is held. One voice,
 * started with the ride and stopped at the end; `set` only moves the pitch and level (cheap to call often).
 */
export function makeEngine() {
  let voice: { osc: OscillatorNode; filter: BiquadFilterNode; gain: GainNode; audio: AudioContext } | null = null;
  const silence = () => {
    if (!voice) return;
    const { osc, gain, audio } = voice;
    gain.gain.setTargetAtTime(0.0001, audio.currentTime, 0.06);
    osc.stop(audio.currentTime + 0.4);
    voice = null;
  };
  return {
    /** `speed` in m/s; `throttle` held or not. */
    set(speed: number, throttle: boolean) {
      if (!chronoSoundsOn()) { silence(); return; }
      if (!voice) {
        const audio = runningAudio(chronoSoundsOn);
        if (!audio) return;
        const osc = audio.createOscillator(), filter = audio.createBiquadFilter(), gain = audio.createGain();
        osc.type = "sawtooth";
        filter.type = "lowpass";
        filter.Q.value = 2;
        gain.gain.value = 0.0001;
        osc.connect(filter).connect(gain).connect(audio.destination);
        osc.start();
        voice = { osc, filter, gain, audio };
      }
      const { osc, filter, gain, audio } = voice;
      const now = audio.currentTime, pace = Math.min(1, Math.abs(speed) / 26);
      osc.frequency.setTargetAtTime(52 + pace * 70 + (throttle ? 10 : 0), now, 0.08);
      filter.frequency.setTargetAtTime(throttle ? 520 + pace * 700 : 260 + pace * 300, now, 0.08);
      gain.gain.setTargetAtTime(throttle ? 0.05 : 0.02 + pace * 0.02, now, 0.1);
    },
    stop: silence,
  };
}
