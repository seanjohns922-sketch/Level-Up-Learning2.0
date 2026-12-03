"use client";

/**
 * The Battle Arena's sounds, all made on the fly: the floodlights banging on and the players' names, the
 * crowd (a roar for the big moments, an "ooh" for a miss, a kind "aww" for a near thing), the countdown, the
 * launch, the crackle of a beam surging (climbing a step with each right answer in a row), POWER UP, the
 * slow-motion crash when a top is blasted out, and the finish. Like Rex they're on unless muted on this
 * device (the speaker in the arena), since a battle is meant to be loud.
 */
import { makeSoundSwitch } from "./sound-switch";
import { noiseSource, playSynth, synthTone } from "./synth";

const battleSwitch = makeSoundSwitch("reliq:battle:muted");
export const battleSoundsOn = battleSwitch.on, setBattleMuted = battleSwitch.setMuted, subscribeBattleMute = battleSwitch.subscribe;

/** Noise through a filter with a rise and a fall: a crowd, a whoosh, a rumble. */
function filteredNoise(audio: AudioContext, at: number, { type, from, to = from, q = 0.8, rise, hold = 0, fall, volume }: { type: BiquadFilterType; from: number; to?: number; q?: number; rise: number; hold?: number; fall: number; volume: number }) {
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

function notes(audio: AudioContext, at: number, type: OscillatorType, pitches: number[], step: number, length: number, volume: number) {
  pitches.forEach((pitch, i) => synthTone(audio, at + i * step, { type, from: pitch, to: pitch, length, volume }));
}

/** How loud a cheer has to be for the crowd to roar (a low rumble and whistles under the voices). */
const ROAR_AT = 0.85;

function crowdVoice(audio: AudioContext, at: number, loud: number) {
  // A wide band of voices, with a brighter "woo" over the top.
  filteredNoise(audio, at, { type: "bandpass", from: 700, to: 900, q: 0.5, rise: 0.35, hold: 0.6, fall: 1.6, volume: 0.32 * loud });
  filteredNoise(audio, at + 0.1, { type: "bandpass", from: 1800, to: 2400, q: 1.2, rise: 0.3, hold: 0.3, fall: 1, volume: 0.12 * loud });
  if (loud < ROAR_AT) return;
  filteredNoise(audio, at, { type: "lowpass", from: 420, to: 300, rise: 0.25, hold: 0.8, fall: 1.4, volume: 0.28 * loud });
  for (const [offset, pitch] of [[0.2, 2300], [0.55, 2700]]) synthTone(audio, at + offset, { type: "sine", from: pitch, to: pitch * 1.25, length: 0.35, volume: 0.035 });
}

/** The crowd breathing in: an "ooh" for a miss, or a longer, softer "aww" when the battle's lost. */
function groanVoice(audio: AudioContext, at: number, loud: number, length: number) {
  filteredNoise(audio, at, { type: "bandpass", from: 620, to: 330, q: 2.2, rise: 0.12, hold: length * 0.3, fall: length * 0.7, volume: 0.2 * loud });
  filteredNoise(audio, at, { type: "bandpass", from: 1100, to: 640, q: 3, rise: 0.12, hold: length * 0.2, fall: length * 0.6, volume: 0.08 * loud });
}

/** A bank of floodlights banging on (`bank` 0, 1, 2, each a touch deeper): a heavy clunk and the lamps' hum. */
function floodlightVoice(audio: AudioContext, at: number, bank: number) {
  filteredNoise(audio, at, { type: "lowpass", from: 1600, to: 200, rise: 0.003, fall: 0.18, volume: 0.55 });
  synthTone(audio, at, { type: "sine", from: 70 - bank * 6, to: 38, length: 0.35, volume: 0.45 });
  synthTone(audio, at + 0.04, { type: "sawtooth", from: 100, to: 100, length: 0.9, volume: 0.025 });
}

/** A name announced: a chord stab over a thump. */
function nameVoice(audio: AudioContext, at: number, chord: number[]) {
  synthTone(audio, at, { type: "sine", from: 110, to: 45, length: 0.3, volume: 0.4 });
  notes(audio, at, "sawtooth", chord, 0, 0.55, 0.045);
  filteredNoise(audio, at, { type: "highpass", from: 3000, rise: 0.003, fall: 0.25, volume: 0.12 });
}

function launchVoice(audio: AudioContext, at: number) {
  filteredNoise(audio, at, { type: "bandpass", from: 300, to: 3200, q: 1.4, rise: 0.08, fall: 0.6, volume: 0.5 });
  synthTone(audio, at, { type: "sine", from: 120, to: 40, length: 0.4, volume: 0.5 });
}

/**
 * A beam surging: a thump, a rising zap, a ping and a crackle. `pitch` is the side's (the friend's sits
 * lower); `streak` lifts it a whole step for each right answer in a row, so a run of them climbs.
 */
function surgeVoice(audio: AudioContext, at: number, pitch: number, streak: number) {
  const lift = pitch * 2 ** (Math.min(Math.max(streak, 1) - 1, 8) / 6);
  synthTone(audio, at, { type: "sine", from: 140, to: 55, length: 0.22, volume: 0.32 * pitch });
  synthTone(audio, at, { type: "sawtooth", from: 220 * lift, to: 880 * lift, length: 0.18, volume: 0.12 });
  synthTone(audio, at + 0.06, { type: "triangle", from: 1320 * lift, to: 1320 * lift, length: 0.16, volume: 0.05 });
  for (const offset of [0, 0.05, 0.11]) filteredNoise(audio, at + offset, { type: "highpass", from: 2600, rise: 0.004, fall: 0.05, volume: 0.22 });
}

/** POWER UP: a whoosh rising into a quick arpeggio and a held chord. */
function powerVoice(audio: AudioContext, at: number) {
  filteredNoise(audio, at, { type: "bandpass", from: 400, to: 4200, q: 1.6, rise: 0.25, fall: 0.12, volume: 0.22 });
  notes(audio, at + 0.18, "square", [523, 659, 784, 1047], 0.07, 0.14, 0.1);
  notes(audio, at + 0.46, "triangle", [523, 784, 1047], 0, 0.6, 0.07);
}

/** A top blasted out, heard in slow motion: a long deep drop under the crash, then bits clattering away. */
function crashVoice(audio: AudioContext, at: number) {
  synthTone(audio, at, { type: "sine", from: 95, to: 28, length: 0.9, volume: 0.8 });
  synthTone(audio, at, { type: "sine", from: 180, to: 32, length: 1.6, volume: 0.35 });
  filteredNoise(audio, at, { type: "lowpass", from: 2400, to: 160, rise: 0.01, fall: 1.3, volume: 0.6 });
  filteredNoise(audio, at + 0.05, { type: "bandpass", from: 1800, to: 120, q: 0.7, rise: 0.08, fall: 1.5, volume: 0.25 });
  for (const offset of [0.6, 0.85, 1.05]) filteredNoise(audio, at + offset, { type: "bandpass", from: 3000, q: 3, rise: 0.003, fall: 0.06, volume: 0.25 });
}

export const battleSounds = {
  /** The crowd going up: louder for the launch, a streak and the win (a big one roars). */
  cheer: (loud = 0.7) => playSynth("battle-crowd", 0.8, (a, t) => crowdVoice(a, t, loud), battleSoundsOn),
  /** The intro: floodlight bank 0, 1 or 2 banging on. */
  floodlight: (bank: number) => playSynth(`battle-flood-${bank}`, 0.2, (a, t) => floodlightVoice(a, t, bank), battleSoundsOn),
  /** A player's name announced in the intro (`mine` for yours, a brighter chord). */
  name: (mine: boolean) => playSynth(mine ? "battle-name" : "battle-friend-name", 0.3, (a, t) => nameVoice(a, t, mine ? [523, 659, 784] : [440, 554, 659]), battleSoundsOn),
  /** 3, 2, 1 (`go` for LAUNCH). */
  count: (go = false) => playSynth(go ? "battle-go" : "battle-count", 0.5, (a, t) => synthTone(a, t, { type: "square", from: go ? 988 : 659, to: go ? 988 : 659, length: go ? 0.45 : 0.16, volume: 0.14 }), battleSoundsOn),
  launch: () => playSynth("battle-launch", 1, launchVoice, battleSoundsOn),
  /** A right answer: my beam crackles forward, climbing with my streak. The friend's surge is a little lower. */
  surge: (mine = true, streak = 1) => playSynth(mine ? "battle-surge" : "battle-friend-surge", 0.12, (a, t) => surgeVoice(a, t, mine ? 1 : 0.75, streak), battleSoundsOn),
  /** A wrong answer: a soft drop and the crowd's "ooh". */
  miss: () => playSynth("battle-miss", 0.2, (a, t) => { synthTone(a, t, { type: "sine", from: 320, to: 170, length: 0.22, volume: 0.12 }); groanVoice(a, t + 0.05, 0.8, 0.9); }, battleSoundsOn),
  powerUp: () => playSynth("battle-power", 1, powerVoice, battleSoundsOn),
  /** The last ten seconds. */
  tick: () => playSynth("battle-tick", 0.6, (a, t) => synthTone(a, t, { type: "triangle", from: 1400, to: 1300, length: 0.05, volume: 0.08 }), battleSoundsOn),
  crash: () => playSynth("battle-crash", 1, crashVoice, battleSoundsOn),
  fanfare: () => playSynth("battle-fanfare", 2, (a, t) => { notes(a, t, "triangle", [523, 659, 784], 0.12, 0.2, 0.16); notes(a, t + 0.36, "triangle", [523, 659, 784, 1047], 0, 0.9, 0.1); }, battleSoundsOn),
  /** SO CLOSE: a gentle falling phrase and the crowd's "aww" (kind, never a raspberry). */
  soClose: () => playSynth("battle-so-close", 2, (a, t) => { groanVoice(a, t, 0.7, 1.6); notes(a, t + 0.15, "triangle", [659, 587, 523], 0.22, 0.35, 0.09); }, battleSoundsOn),
  /** DRAW: dead level, two bright chords. */
  draw: () => playSynth("battle-draw", 2, (a, t) => { notes(a, t, "triangle", [523, 784], 0.14, 0.3, 0.12); notes(a, t + 0.3, "triangle", [587, 740, 880], 0, 0.8, 0.08); }, battleSoundsOn),
};
