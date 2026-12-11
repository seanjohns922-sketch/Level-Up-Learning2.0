"use client";

/**
 * Playground sounds made in code (no audio files): the trampoline's boing, a perfect-bounce chime and a
 * whoosh for tricks. They follow the device sounds setting like the hub's other sounds, and stay silent
 * until the learner's first tap or key press lets the browser start audio.
 */
import { filteredNoise, notes, playSynth } from "./synth";

/** A springy boing: a rising note with a wobble that dies away. Higher bounces sing higher. */
function boingVoice(audio: AudioContext, at: number, height: number) {
  const lift = Math.max(0, Math.min(1, height / 5.5));
  const base = 150 + lift * 170;
  const length = 0.32 + lift * 0.12;
  const osc = audio.createOscillator(), wobble = audio.createOscillator(), depth = audio.createGain(), gain = audio.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(base, at);
  osc.frequency.exponentialRampToValueAtTime(base * 2.1, at + length * 0.45);
  osc.frequency.exponentialRampToValueAtTime(base * 1.6, at + length);
  // The wobble: a fast vibrato that fades with the note, like a spring settling.
  wobble.frequency.value = 16;
  depth.gain.setValueAtTime(base * 0.18, at);
  depth.gain.exponentialRampToValueAtTime(1, at + length);
  wobble.connect(depth).connect(osc.frequency);
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(0.2, at + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  osc.connect(gain).connect(audio.destination);
  for (const node of [osc, wobble]) { node.start(at); node.stop(at + length + 0.02); }
  // A soft thump of the mat under it.
  filteredNoise(audio, at, { type: "lowpass", from: 420, to: 160, rise: 0.005, fall: 0.09, volume: 0.12 });
}

export const playSfx = {
  /** The trampoline boing; `height` is how high this bounce goes (metres). */
  boing: (height: number) => playSynth("play-boing", 0.12, (audio, at) => boingVoice(audio, at, height)),
  /** A bright chime for a perfectly timed bounce, climbing a step for each one in a row. */
  perfect: (chain: number) => playSynth("play-perfect", 0.1, (audio, at) => {
    const root = 660 * 2 ** (Math.min(chain, 4) / 12 * 2);
    notes(audio, at, "triangle", [root, root * 1.25, root * 1.5], 0.05, 0.16, 0.07);
  }),
  /** A quick whoosh as a flip or spin starts. */
  whoosh: () => playSynth("play-whoosh", 0.15, (audio, at) => filteredNoise(audio, at, { type: "bandpass", from: 500, to: 2200, q: 1.4, rise: 0.08, fall: 0.22, volume: 0.1 })),
};
