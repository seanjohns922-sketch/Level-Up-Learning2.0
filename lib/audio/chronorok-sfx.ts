"use client";

/**
 * Chronorok's sounds, all made on the fly (no files).
 *
 * The games: the start, jumps and landings, near misses,
 * distance chimes, a new best, flips, the stone rolling, switches and bridges, the portal, the finish, stars
 * on the results card, a wipeout and a fall, and Relic Rider's engine. Like the Battle Arena they're on
 * unless muted on this device (the speaker button in every game's header), and nothing plays until the
 * learner has tapped or pressed a key.
 *
 * The hall and collection: the arrival swell, a portal humming as the explorer comes near, the rush through a
 * portal, a card turning over, and the Chrono Crystal reveal (a charge building, then the crystal ringing out;
 * a whole chord blooming when a card awakens). They share the games' mute switch. The crystal reveal also
 * appears over lessons in a classroom, so it follows the device sounds setting too, and stays silent there
 * unless the learner has turned sounds on.
 */
import { makeSoundSwitch } from "./sound-switch";
import { streakSoundsEnabled } from "./streak-sfx";
import { filteredNoise, noiseSource, notes, playSynth, runningAudio, synthTone } from "./synth";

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

// ---- The hall, the collection and the crystal reveal ----

const revealSoundsOn = () => streakSoundsEnabled() && chronoSoundsOn();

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
  }, chronoSoundsOn),
  /** Coming near a portal: a short shimmer pitched to the portal. */
  portalNear: (pitch = 880) => playSynth("chronorok-portal-near", 1.5, (a, t) => {
    sweep(a, t, { type: "bandpass", from: pitch * 2, to: pitch * 3, q: 6, rise: 0.15, fall: 0.5, volume: 0.07 });
    sparkle(a, t, pitch, 3, 0.07, 0.04);
  }, chronoSoundsOn),
  /** Stepping through a portal: a rising whoosh into a bright chord. */
  portalEnter: () => playSynth("chronorok-portal-enter", 1, (a, t) => {
    sweep(a, t, { type: "bandpass", from: 220, to: 4200, q: 1.2, rise: 0.4, fall: 0.25, volume: 0.32 });
    synthTone(a, t, { type: "sine", from: 90, to: 260, length: 0.5, volume: 0.22 });
    for (const pitch of [784, 988, 1175]) synthTone(a, t + 0.35, { type: "triangle", from: pitch, to: pitch, length: 0.5, volume: 0.06 });
  }, chronoSoundsOn),
  /** A button in the hall: a soft tick. */
  tap: () => playSynth("chronorok-tap", 0.08, (a, t) => synthTone(a, t, { type: "triangle", from: 1320, to: 990, length: 0.07, volume: 0.06 }), chronoSoundsOn),
  /** A card turning over in the collection. */
  flip: () => playSynth("chronorok-flip", 0.15, (a, t) => {
    sweep(a, t, { type: "highpass", from: 1800, to: 5200, rise: 0.03, fall: 0.14, volume: 0.14 });
    synthTone(a, t + 0.08, { type: "sine", from: 660, to: 990, length: 0.12, volume: 0.05 });
  }, chronoSoundsOn),
  /** The Chrono Crystal reveal (device sounds setting): the charge, then the crystal or the awakening. */
  crystalCharge: (seconds: number) => playSynth("chronorok-crystal-charge", 1, (a, t) => chargeVoice(a, t, seconds), revealSoundsOn),
  crystal: (milestone: boolean) => playSynth("chronorok-crystal", 1, (a, t) => crystalVoice(a, t, milestone), revealSoundsOn),
  awaken: () => playSynth("chronorok-awaken", 3, awakenVoice, revealSoundsOn),
};
