"use client";

/**
 * Sounds for the hub's courts and rides, made in code (no files): a swish through the net, a rim clang,
 * a kick, a referee's whistle, a throw, a cheer for a streak and a carousel chime. Silent unless the
 * learner has turned sounds on.
 */
import { filteredNoise, notes, playSynth, synthTone } from "./synth";

export const sportSounds = {
  /** Nothing but net: a soft airy brush. */
  swish: () => playSynth("sport-swish", 0.1, (a, t) => {
    filteredNoise(a, t, { type: "bandpass", from: 2600, to: 5200, q: 1.4, rise: 0.04, hold: 0.06, fall: 0.22, volume: 0.22 });
  }),
  /** Off the rim: a bright metal ring with a quick knock. */
  clang: () => playSynth("sport-clang", 0.1, (a, t) => {
    synthTone(a, t, { type: "triangle", from: 880, to: 840, length: 0.45, volume: 0.1 });
    synthTone(a, t, { type: "sine", from: 1320, to: 1250, length: 0.3, volume: 0.06 });
    filteredNoise(a, t, { type: "highpass", from: 3000, rise: 0.005, fall: 0.05, volume: 0.12 });
  }),
  /** A boot on a ball (or a racquet on a serve, higher). */
  kick: (high = false) => playSynth("sport-kick", 0.08, (a, t) => {
    synthTone(a, t, { type: "sine", from: high ? 420 : 180, to: high ? 220 : 60, length: 0.14, volume: 0.32 });
    filteredNoise(a, t, { type: "lowpass", from: high ? 2400 : 900, rise: 0.004, fall: 0.07, volume: 0.18 });
  }),
  /** The ball leaving the hands: a short whoosh. */
  throw: () => playSynth("sport-throw", 0.08, (a, t) => {
    filteredNoise(a, t, { type: "bandpass", from: 500, to: 1400, q: 0.9, rise: 0.05, fall: 0.18, volume: 0.1 });
  }),
  /** A referee's whistle: two quick trilled peeps. */
  whistle: () => playSynth("sport-whistle", 0.6, (a, t) => {
    for (const start of [0, 0.2]) {
      const osc = a.createOscillator(), trill = a.createOscillator(), depth = a.createGain(), gain = a.createGain();
      osc.type = "sine";
      osc.frequency.value = 2900;
      trill.frequency.value = 38;
      depth.gain.value = 140;
      trill.connect(depth).connect(osc.frequency);
      gain.gain.setValueAtTime(0.0001, t + start);
      gain.gain.exponentialRampToValueAtTime(0.09, t + start + 0.02);
      gain.gain.setValueAtTime(0.09, t + start + 0.12);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + start + 0.17);
      osc.connect(gain).connect(a.destination);
      for (const voice of [osc, trill]) { voice.start(t + start); voice.stop(t + start + 0.2); }
    }
  }),
  /** On fire: a quick rising run. */
  streak: () => playSynth("sport-streak", 0.3, (a, t) => notes(a, t, "triangle", [523, 659, 784, 1047], 0.06, 0.16, 0.08)),
  /** All aboard: a little fairground chime. */
  chime: () => playSynth("sport-chime", 0.5, (a, t) => notes(a, t, "sine", [784, 988, 1175, 988, 784], 0.12, 0.3, 0.07)),
};
