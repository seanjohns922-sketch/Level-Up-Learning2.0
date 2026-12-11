"use client";

/**
 * Kart racing sounds, made in code: an engine whose note rises with speed, a boost whoosh, a landing
 * thump, countdown beeps and a finish fanfare. Silent unless the learner has turned sounds on, and
 * nothing starts until the browser allows audio (after a tap or key press).
 */
import { filteredNoise, notes, playSynth, runningAudio, synthTone } from "./synth";

export const kartSounds = {
  /** 3, 2, 1 are short beeps; GO is higher and longer. */
  countdown: (go: boolean) => playSynth(go ? "kart-go" : "kart-beep", 0.4, (a, t) => {
    synthTone(a, t, { type: "square", from: go ? 880 : 440, to: go ? 880 : 440, length: go ? 0.45 : 0.16, volume: 0.06 });
  }),
  boost: () => playSynth("kart-boost", 0.5, (a, t) => {
    filteredNoise(a, t, { type: "bandpass", from: 500, to: 3200, q: 1.2, rise: 0.08, hold: 0.12, fall: 0.45, volume: 0.16 });
    synthTone(a, t, { type: "sawtooth", from: 220, to: 660, length: 0.4, volume: 0.03 });
  }),
  /** `power` from 0 to 1: how hard the kart came down. */
  land: (power: number) => playSynth("kart-land", 0.25, (a, t) => {
    const p = Math.max(0.2, Math.min(1, power));
    synthTone(a, t, { type: "sine", from: 150, to: 45, length: 0.22, volume: 0.18 * p });
    filteredNoise(a, t, { type: "lowpass", from: 900, to: 120, rise: 0.005, fall: 0.18, volume: 0.12 * p });
  }),
  gate: () => playSynth("kart-gate", 0.2, (a, t) => notes(a, t, "triangle", [988, 1319], 0.07, 0.14, 0.05)),
  lap: () => playSynth("kart-lap", 0.5, (a, t) => notes(a, t, "square", [659, 880], 0.09, 0.16, 0.05)),
  finish: () => playSynth("kart-finish", 1, (a, t) => {
    notes(a, t, "square", [523, 659, 784, 1047], 0.12, 0.22, 0.05);
    notes(a, t + 0.5, "triangle", [523, 659, 784], 0, 0.7, 0.04);
  }),
};

/** How often the engine note is retuned, in seconds; every frame would be wasted work on old iPads. */
const ENGINE_RETUNE = 0.05;
const IDLE_PITCH = 52, TOP_PITCH = 175;

/**
 * The engine: a low buzz held for the whole race. Call `update` every frame (it only retunes now and then),
 * `hush` while paused and `stop` when the race ends. It starts itself once audio is allowed and switches off
 * if sounds are turned off mid-race.
 */
export function kartEngine() {
  let voice: { audio: AudioContext; oscs: OscillatorNode[]; filter: BiquadFilterNode; gain: GainNode } | null = null;
  let lastTune = -Infinity;

  function start(audio: AudioContext) {
    const gain = audio.createGain(), filter = audio.createBiquadFilter();
    gain.gain.value = 0.0001;
    filter.type = "lowpass";
    filter.frequency.value = 600;
    filter.Q.value = 2;
    const oscs = (["sawtooth", "square"] as const).map((type) => {
      const osc = audio.createOscillator();
      osc.type = type;
      osc.frequency.value = IDLE_PITCH;
      osc.connect(filter);
      osc.start();
      return osc;
    });
    filter.connect(gain).connect(audio.destination);
    return { audio, oscs, filter, gain };
  }

  function stop() {
    if (!voice) return;
    const { audio, oscs, filter, gain } = voice;
    voice = null;
    const now = audio.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setTargetAtTime(0.0001, now, 0.05);
    for (const osc of oscs) {
      osc.onended = () => osc.disconnect();
      osc.stop(now + 0.3);
    }
    window.setTimeout(() => { filter.disconnect(); gain.disconnect(); }, 400);
  }

  return {
    /** `speed` from 0 to 1 of top speed (more while boosting); `throttle` from 0 to 1. */
    update(speed: number, throttle: number, boosting: boolean) {
      const audio = runningAudio();
      if (!audio) { stop(); return; }
      if (!voice) voice = start(audio);
      const now = audio.currentTime;
      if (now - lastTune < ENGINE_RETUNE) return;
      lastTune = now;
      const pitch = IDLE_PITCH + (TOP_PITCH - IDLE_PITCH) * Math.min(1.3, speed);
      voice.oscs[0].frequency.setTargetAtTime(pitch, now, 0.06);
      voice.oscs[1].frequency.setTargetAtTime(pitch * 0.502, now, 0.06);
      voice.filter.frequency.setTargetAtTime(500 + 1400 * Math.min(1, speed) + (boosting ? 900 : 0), now, 0.08);
      voice.gain.gain.setTargetAtTime(0.025 + 0.02 * throttle + (boosting ? 0.015 : 0), now, 0.08);
    },
    /** Quiet while the race is paused; `update` brings it back. */
    hush() {
      if (!voice) return;
      voice.gain.gain.setTargetAtTime(0.0001, voice.audio.currentTime, 0.05);
      lastTune = -Infinity;
    },
    stop,
  };
}
