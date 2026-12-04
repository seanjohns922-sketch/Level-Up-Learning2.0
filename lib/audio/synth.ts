"use client";

/**
 * Tiny synthesised sound effects: no audio files. They follow the device sounds setting the streak
 * sounds use, so they stay silent unless the learner has turned sounds on (important in a classroom).
 */
import { streakSoundsEnabled } from "./streak-sfx";

let ctx: AudioContext | null = null;
const lastPlayed = new Map<string, number>();

function context(enabled: () => boolean): AudioContext | null {
  if (typeof window === "undefined" || !enabled()) return null;
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

/**
 * The shared audio context when sound is on and the browser has let it start, else null. Browsers hold audio
 * until the learner has tapped or pressed a key; until then nothing plays (and nothing counts as played, so
 * the first sound after that isn't skipped). For voices that hold a note (an engine), not one-shot sounds.
 */
export function runningAudio(enabled: () => boolean = streakSoundsEnabled): AudioContext | null {
  const audio = context(enabled);
  return audio && audio.state === "running" ? audio : null;
}

/**
 * Plays at most once per `gap` seconds, so a learner standing at a fence doesn't get a wall of noise. True if it played.
 * `enabled` decides whether sound is on: the device sounds setting unless a sound has its own (Rex does).
 */
export function playSynth(name: string, gap: number, voice: (audio: AudioContext, at: number) => void, enabled: () => boolean = streakSoundsEnabled): boolean {
  const audio = runningAudio(enabled);
  if (!audio) return false;
  const now = audio.currentTime;
  if (now - (lastPlayed.get(name) ?? -Infinity) < gap) return false;
  lastPlayed.set(name, now);
  voice(audio, now);
  return true;
}

export function synthTone(audio: AudioContext, at: number, { type, from, to, length, volume }: { type: OscillatorType; from: number; to: number; length: number; volume: number }) {
  const osc = audio.createOscillator(), gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, at);
  osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), at + length);
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(volume, at + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  osc.connect(gain).connect(audio.destination);
  osc.start(at);
  osc.stop(at + length + 0.02);
}

let noise: AudioBuffer | null = null;
/** Two seconds of white noise, made once and shared. */
function noiseBuffer(audio: AudioContext) {
  if (noise && noise.sampleRate === audio.sampleRate) return noise;
  noise = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return noise;
}
export function noiseSource(audio: AudioContext, at: number, length: number) {
  const source = audio.createBufferSource();
  source.buffer = noiseBuffer(audio);
  source.start(at, Math.random());
  source.stop(at + length + 0.05);
  return source;
}

/** Noise through a filter with a rise and a fall: a crowd, a whoosh, a rumble, a thud. */
export function filteredNoise(audio: AudioContext, at: number, { type, from, to = from, q = 0.8, rise, hold = 0, fall, volume }: { type: BiquadFilterType; from: number; to?: number; q?: number; rise: number; hold?: number; fall: number; volume: number }) {
  const length = rise + hold + fall;
  const filter = audio.createBiquadFilter(), gain = audio.createGain();
  filter.type = type;
  filter.Q.value = q;
  filter.frequency.setValueAtTime(from, at);
  filter.frequency.exponentialRampToValueAtTime(Math.max(20, to), at + length);
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(volume, at + rise);
  gain.gain.setValueAtTime(volume, at + rise + hold);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  noiseSource(audio, at, length).connect(filter).connect(gain).connect(audio.destination);
}

/** A run of notes `step` seconds apart (0 for a chord). */
export function notes(audio: AudioContext, at: number, type: OscillatorType, pitches: readonly number[], step: number, length: number, volume: number) {
  pitches.forEach((pitch, i) => synthTone(audio, at + i * step, { type, from: pitch, to: pitch, length, volume }));
}
