"use client";

/**
 * Chronorok's sounds, all made on the fly: the hall's arrival swell, a portal humming as the explorer comes
 * near, the rush through a portal, a card turning over, and the Chrono Crystal reveal (a charge building,
 * then the crystal ringing out; a whole chord blooming when a card awakens).
 *
 * The hall and the collection are on unless muted on this device (the speaker button). The crystal reveal
 * also appears over lessons in a classroom, so it follows the device sounds setting too, and stays silent
 * there unless the learner has turned sounds on.
 */
import { makeSoundSwitch } from "./sound-switch";
import { streakSoundsEnabled } from "./streak-sfx";
import { noiseSource, playSynth, synthTone } from "./synth";

const chronorokSwitch = makeSoundSwitch("reliq:chronorok:muted");
export const chronorokSoundsOn = chronorokSwitch.on, setChronorokMuted = chronorokSwitch.setMuted, subscribeChronorokMute = chronorokSwitch.subscribe;
const revealSoundsOn = () => streakSoundsEnabled() && chronorokSoundsOn();

/** Noise through a filter with a rise and a fall: a swell, a whoosh, a shimmer. */
function sweep(audio: AudioContext, at: number, { type, from, to = from, q = 0.8, rise, fall, volume }: { type: BiquadFilterType; from: number; to?: number; q?: number; rise: number; fall: number; volume: number }) {
  const filter = audio.createBiquadFilter(), gain = audio.createGain();
  filter.type = type;
  filter.Q.value = q;
  filter.frequency.setValueAtTime(from, at);
  filter.frequency.exponentialRampToValueAtTime(Math.max(20, to), at + rise + fall);
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(volume, at + rise);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + rise + fall);
  noiseSource(audio, at, rise + fall).connect(filter).connect(gain).connect(audio.destination);
}

/** A struck bell: a sine with two quieter, slightly out-of-tune partials that ring on. */
function bell(audio: AudioContext, at: number, pitch: number, volume: number, length = 1.6) {
  synthTone(audio, at, { type: "sine", from: pitch, to: pitch, length, volume });
  synthTone(audio, at, { type: "sine", from: pitch * 2.01, to: pitch * 2.01, length: length * 0.6, volume: volume * 0.35 });
  synthTone(audio, at, { type: "triangle", from: pitch * 3.02, to: pitch * 3.02, length: length * 0.3, volume: volume * 0.12 });
}

/** A quick run of tiny bright notes: sparkle. */
function sparkle(audio: AudioContext, at: number, base: number, count: number, step: number, volume: number) {
  const scale = [1, 1.25, 1.5, 2, 2.5, 3];
  for (let i = 0; i < count; i++) synthTone(audio, at + i * step, { type: "sine", from: base * scale[i % scale.length], to: base * scale[i % scale.length], length: 0.18, volume });
}

/** The crystal charging: a low hum and a filtered rise, getting brighter. */
function chargeVoice(audio: AudioContext, at: number, length: number) {
  synthTone(audio, at, { type: "sine", from: 110, to: 220, length, volume: 0.12 });
  sweep(audio, at, { type: "bandpass", from: 300, to: 3200, q: 3, rise: length * 0.9, fall: 0.1, volume: 0.1 });
}

/** The crystal appearing: a soft thump, a bell and sparkle (brighter for a milestone). */
function crystalVoice(audio: AudioContext, at: number, milestone: boolean) {
  synthTone(audio, at, { type: "sine", from: 160, to: 60, length: 0.25, volume: 0.22 });
  bell(audio, at, milestone ? 784 : 1047, 0.16, milestone ? 2.2 : 1.4);
  if (milestone) bell(audio, at + 0.12, 1175, 0.1, 1.8);
  sparkle(audio, at + 0.05, 1568, milestone ? 6 : 4, 0.05, 0.035);
}

/** A card awakening: a deep swell, the turn, then a major chord blooming over a sparkle. */
function awakenVoice(audio: AudioContext, at: number) {
  synthTone(audio, at, { type: "sine", from: 55, to: 82, length: 1.6, volume: 0.3 });
  sweep(audio, at, { type: "lowpass", from: 200, to: 2600, rise: 1.2, fall: 0.5, volume: 0.18 });
  const bloom = at + 1.2;
  synthTone(audio, bloom, { type: "sine", from: 130, to: 45, length: 0.6, volume: 0.4 });
  for (const [i, pitch] of [523, 659, 784, 1047].entries()) bell(audio, bloom + i * 0.06, pitch, 0.12, 2.6);
  sparkle(audio, bloom + 0.1, 2093, 8, 0.045, 0.03);
}

export const chronorokSounds = {
  /** The hall appearing below the arrival flyover: a warm swell and a low bell. */
  arrival: () => playSynth("chronorok-arrival", 5, (a, t) => {
    sweep(a, t, { type: "lowpass", from: 180, to: 1400, rise: 1.4, fall: 1.8, volume: 0.16 });
    bell(a, t + 0.6, 392, 0.12, 3);
    bell(a, t + 0.9, 587, 0.07, 2.6);
  }, chronorokSoundsOn),
  /** Coming near a portal: a short shimmer pitched to the portal. */
  portalNear: (pitch = 880) => playSynth("chronorok-portal-near", 1.5, (a, t) => {
    sweep(a, t, { type: "bandpass", from: pitch * 2, to: pitch * 3, q: 6, rise: 0.15, fall: 0.5, volume: 0.07 });
    sparkle(a, t, pitch, 3, 0.07, 0.04);
  }, chronorokSoundsOn),
  /** Stepping through a portal: a rising whoosh into a bright chord. */
  portalEnter: () => playSynth("chronorok-portal-enter", 1, (a, t) => {
    sweep(a, t, { type: "bandpass", from: 220, to: 4200, q: 1.2, rise: 0.4, fall: 0.25, volume: 0.32 });
    synthTone(a, t, { type: "sine", from: 90, to: 260, length: 0.5, volume: 0.22 });
    for (const pitch of [784, 988, 1175]) synthTone(a, t + 0.35, { type: "triangle", from: pitch, to: pitch, length: 0.5, volume: 0.06 });
  }, chronorokSoundsOn),
  /** A button in the hall: a soft tick. */
  tap: () => playSynth("chronorok-tap", 0.08, (a, t) => synthTone(a, t, { type: "triangle", from: 1320, to: 990, length: 0.07, volume: 0.06 }), chronorokSoundsOn),
  /** A card turning over in the collection. */
  flip: () => playSynth("chronorok-flip", 0.15, (a, t) => {
    sweep(a, t, { type: "highpass", from: 1800, to: 5200, rise: 0.03, fall: 0.14, volume: 0.14 });
    synthTone(a, t + 0.08, { type: "sine", from: 660, to: 990, length: 0.12, volume: 0.05 });
  }, chronorokSoundsOn),
  /** The Chrono Crystal reveal (device sounds setting): the charge, then the crystal or the awakening. */
  crystalCharge: (seconds: number) => playSynth("chronorok-crystal-charge", 1, (a, t) => chargeVoice(a, t, seconds), revealSoundsOn),
  crystal: (milestone: boolean) => playSynth("chronorok-crystal", 1, (a, t) => crystalVoice(a, t, milestone), revealSoundsOn),
  awaken: () => playSynth("chronorok-awaken", 3, awakenVoice, revealSoundsOn),
};
