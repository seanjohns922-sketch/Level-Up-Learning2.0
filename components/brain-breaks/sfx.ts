"use client";

/**
 * Brain-break sounds: synthesised with Web Audio, no files. They follow the
 * device sounds switch (off until a learner turns sounds on), like every other
 * game sound, so a classroom stays quiet unless sounds are wanted.
 */
import { filteredNoise, notes, playSynth, synthTone } from "@/lib/audio/synth";

const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51, 1567.98, 1760];
const step = (n: number) => PENTATONIC[Math.max(0, Math.min(PENTATONIC.length - 1, n))]!;

export const bbSfx = {
  /** A soft glassy pop that climbs with each catch in a row. */
  catch(streak = 0) {
    playSynth("bb-catch", 0.03, (a, t) => {
      const f = step(streak);
      synthTone(a, t, { type: "sine", from: f, to: f * 1.01, length: 0.35, volume: 0.16 });
      synthTone(a, t + 0.02, { type: "triangle", from: f * 2, to: f * 2, length: 0.18, volume: 0.05 });
    });
  },
  pop() {
    playSynth("bb-pop", 0.03, (a, t) => synthTone(a, t, { type: "triangle", from: 380, to: 900, length: 0.09, volume: 0.14 }));
  },
  whoosh() {
    playSynth("bb-whoosh", 0.12, (a, t) => filteredNoise(a, t, { type: "bandpass", from: 500, to: 2600, q: 1.2, rise: 0.06, fall: 0.22, volume: 0.09 }));
  },
  rub() {
    playSynth("bb-rub", 0.09, (a, t) => filteredNoise(a, t, { type: "bandpass", from: 1400 + Math.random() * 600, q: 0.9, rise: 0.03, fall: 0.12, volume: 0.035 }));
  },
  /** A shield block: a bright clang with a low knock under it. */
  block(combo = 0) {
    playSynth("bb-block", 0.02, (a, t) => {
      const f = step(Math.min(9, 2 + Math.floor(combo / 2)));
      synthTone(a, t, { type: "square", from: f, to: f * 0.98, length: 0.07, volume: 0.05 });
      synthTone(a, t, { type: "sine", from: 180, to: 60, length: 0.16, volume: 0.22 });
      filteredNoise(a, t, { type: "highpass", from: 3000, rise: 0.003, fall: 0.06, volume: 0.06 });
    });
  },
  gold(combo = 0) {
    playSynth("bb-gold", 0.03, (a, t) => notes(a, t, "sine", [step(4 + (combo % 4)), step(6 + (combo % 4))], 0.06, 0.3, 0.12));
  },
  /** Something got through: a soft low bump, never harsh. */
  miss() {
    playSynth("bb-miss", 0.15, (a, t) => {
      synthTone(a, t, { type: "sine", from: 220, to: 110, length: 0.25, volume: 0.16 });
      filteredNoise(a, t, { type: "lowpass", from: 600, to: 200, rise: 0.01, fall: 0.2, volume: 0.08 });
    });
  },
  perfect(combo = 0) {
    playSynth("bb-perfect", 0.02, (a, t) => {
      const f = step(3 + (combo % 6));
      synthTone(a, t, { type: "triangle", from: f, to: f, length: 0.22, volume: 0.14 });
      synthTone(a, t, { type: "sine", from: f * 1.5, to: f * 1.5, length: 0.3, volume: 0.08 });
    });
  },
  good() {
    playSynth("bb-good", 0.02, (a, t) => synthTone(a, t, { type: "triangle", from: 660, to: 660, length: 0.14, volume: 0.1 }));
  },
  kick() {
    playSynth("bb-kick", 0.05, (a, t) => synthTone(a, t, { type: "sine", from: 140, to: 42, length: 0.22, volume: 0.32 }));
  },
  hat() {
    playSynth("bb-hat", 0.05, (a, t) => filteredNoise(a, t, { type: "highpass", from: 7000, rise: 0.002, fall: 0.05, volume: 0.05 }));
  },
  /** One bar of a cheerful bass-and-chord groove (Freeze Dance), on the beat it is called. */
  groove(beat: number) {
    playSynth("bb-groove", 0.08, (a, t) => {
      const bass = [130.81, 130.81, 164.81, 196][beat % 4]!;
      synthTone(a, t, { type: "sine", from: 150, to: 45, length: 0.2, volume: 0.28 });
      synthTone(a, t, { type: "triangle", from: bass, to: bass, length: 0.28, volume: 0.12 });
      if (beat % 2 === 1) notes(a, t, "triangle", [523.25, 659.25, 783.99], 0, 0.16, 0.035);
      filteredNoise(a, t + 0.25, { type: "highpass", from: 7000, rise: 0.002, fall: 0.05, volume: 0.04 });
    });
  },
  freeze() {
    playSynth("bb-freeze", 0.3, (a, t) => {
      notes(a, t, "sine", [1567.98, 1318.51, 1046.5, 783.99], 0.05, 0.5, 0.07);
      filteredNoise(a, t, { type: "highpass", from: 5000, to: 9000, rise: 0.01, fall: 0.5, volume: 0.05 });
    });
  },
  tick() {
    playSynth("bb-tick", 0.1, (a, t) => synthTone(a, t, { type: "sine", from: 880, to: 880, length: 0.06, volume: 0.07 }));
  },
  count(n: number) {
    playSynth("bb-count", 0.05, (a, t) => synthTone(a, t, { type: "triangle", from: step(n % 10), to: step(n % 10), length: 0.12, volume: 0.1 }));
  },
  /** A slow airy swell for breathing in (rising) or out (falling). */
  breath(direction: "in" | "out", seconds: number) {
    playSynth(`bb-breath-${direction}`, 1, (a, t) =>
      filteredNoise(a, t, direction === "in"
        ? { type: "lowpass", from: 300, to: 1400, rise: seconds * 0.85, fall: seconds * 0.15, volume: 0.05 }
        : { type: "lowpass", from: 1400, to: 250, rise: 0.15, fall: seconds * 0.85, volume: 0.05 }));
  },
  start() {
    playSynth("bb-start", 0.5, (a, t) => notes(a, t, "triangle", [659.25, 987.77], 0.09, 0.2, 0.1));
  },
  win() {
    playSynth("bb-win", 1, (a, t) => {
      notes(a, t, "triangle", [523.25, 659.25, 783.99, 1046.5], 0.09, 0.35, 0.12);
      notes(a, t + 0.36, "sine", [1046.5, 1318.51, 1567.98], 0, 0.9, 0.06);
    });
  },
};
