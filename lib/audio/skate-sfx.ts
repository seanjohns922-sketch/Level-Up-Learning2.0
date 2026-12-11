"use client";

/**
 * Skating and swimming sounds made in code (no audio files): wheels rolling louder with speed, a metal
 * grind, an ollie pop, a landing, and splashes. They follow the device sounds setting like the hub's other
 * sounds, and stay silent until the learner's first tap or key press lets the browser start audio.
 */
import { filteredNoise, noiseSource, playSynth, runningAudio, synthTone } from "./synth";
import { streakSoundsEnabled } from "./streak-sfx";

/** Long enough that a held voice never runs out while skating (it loops and is stopped when done). */
const HELD_SECONDS = 3600;

type HeldNoise = { source: AudioBufferSourceNode; filter: BiquadFilterNode; gain: GainNode };
function heldNoise(audio: AudioContext, type: BiquadFilterType, frequency: number, q: number): HeldNoise {
  const source = noiseSource(audio, audio.currentTime, HELD_SECONDS), filter = audio.createBiquadFilter(), gain = audio.createGain();
  source.loop = true;
  filter.type = type;
  filter.frequency.value = frequency;
  filter.Q.value = q;
  gain.gain.value = 0.0001;
  source.connect(filter).connect(gain).connect(audio.destination);
  return { source, filter, gain };
}

/**
 * The board's held sounds: a low wheel rumble that grows with speed, and a bright scrape while grinding.
 * Started on the first `set` once audio may play; `set` only moves levels (cheap to call every frame).
 */
export function makeSkateVoices() {
  let voice: { audio: AudioContext; roll: HeldNoise; grind: HeldNoise } | null = null;
  // The sounds setting lives in local storage: read it at most once a second, not every frame.
  let soundsOn = false, checkedAt = -Infinity;
  const allowed = () => {
    const now = performance.now();
    if (now - checkedAt > 1000) { soundsOn = streakSoundsEnabled(); checkedAt = now; }
    return soundsOn;
  };
  const stop = () => {
    if (!voice) return;
    const { audio, roll, grind } = voice, now = audio.currentTime;
    for (const held of [roll, grind]) {
      held.gain.gain.setTargetAtTime(0.0001, now, 0.05);
      held.source.stop(now + 0.3);
    }
    voice = null;
  };
  return {
    /** `speed` in metres a second (0 when off the board or in the air); `grinding` while on a rail. */
    set(speed: number, grinding: boolean) {
      if (!voice && speed <= 0 && !grinding) return;
      if (!allowed()) { stop(); return; }
      if (!voice) {
        const audio = runningAudio();
        if (!audio) return;
        voice = { audio, roll: heldNoise(audio, "lowpass", 300, 0.9), grind: heldNoise(audio, "bandpass", 2600, 5) };
      }
      const { audio, roll, grind } = voice, now = audio.currentTime, pace = Math.min(1, speed / 10);
      roll.filter.frequency.setTargetAtTime(180 + pace * 520, now, 0.08);
      roll.gain.gain.setTargetAtTime(grinding || speed <= 0 ? 0.0001 : 0.012 + pace * 0.05, now, 0.08);
      grind.filter.frequency.setTargetAtTime(2200 + pace * 900, now, 0.05);
      grind.gain.gain.setTargetAtTime(grinding ? 0.05 : 0.0001, now, 0.04);
    },
    stop,
  };
}

export const skateSounds = {
  /** The tail snapping down for an ollie or a launch. */
  pop: () => playSynth("skate-pop", 0.12, (a, t) => {
    synthTone(a, t, { type: "triangle", from: 520, to: 140, length: 0.08, volume: 0.12 });
    filteredNoise(a, t, { type: "highpass", from: 1800, rise: 0.004, fall: 0.06, volume: 0.06 });
  }),
  /** Wheels slapping down; harder landings thud deeper. `drop` is the fall in metres. */
  land: (drop: number) => playSynth("skate-land", 0.15, (a, t) => {
    const hard = Math.min(1, drop / 3);
    synthTone(a, t, { type: "sine", from: 140 - hard * 50, to: 50, length: 0.16 + hard * 0.1, volume: 0.1 + hard * 0.08 });
    filteredNoise(a, t, { type: "lowpass", from: 900, to: 300, rise: 0.005, fall: 0.12, volume: 0.08 + hard * 0.05 });
  }),
  /** A short clink as the board locks onto a rail. */
  lock: () => playSynth("skate-lock", 0.2, (a, t) => {
    synthTone(a, t, { type: "square", from: 1320, to: 1180, length: 0.07, volume: 0.04 });
    synthTone(a, t, { type: "triangle", from: 1980, to: 1760, length: 0.1, volume: 0.03 });
  }),
};

export const swimSounds = {
  /** A splash going into the water: a burst of white noise falling away, with a low plunge. */
  splash: () => playSynth("swim-splash", 0.5, (a, t) => {
    filteredNoise(a, t, { type: "bandpass", from: 2400, to: 700, q: 0.7, rise: 0.01, fall: 0.5, volume: 0.16 });
    synthTone(a, t, { type: "sine", from: 220, to: 70, length: 0.25, volume: 0.06 });
  }),
  /** One arm stroke: a soft swish. */
  stroke: () => playSynth("swim-stroke", 0.3, (a, t) => {
    filteredNoise(a, t, { type: "bandpass", from: 900, to: 1600, q: 1.1, rise: 0.06, fall: 0.18, volume: 0.035 });
  }),
};
