"use client";

import { useSyncExternalStore } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { chronorokSounds, chronoSoundsOn, setChronoMuted, subscribeChronoMute } from "@/lib/audio/chronorok-sfx";

/** The speaker for the Chronorok hall and collection: on unless muted on this device. */
export function ChronorokSoundButton({ className = "" }: { className?: string }) {
  const on = useSyncExternalStore(subscribeChronoMute, chronoSoundsOn, () => true);
  const label = on ? "Mute Chronorok" : "Hear Chronorok";
  return (
    <button
      type="button"
      onClick={() => { setChronoMuted(on); if (!on) window.setTimeout(() => chronorokSounds.tap(), 30); }}
      aria-pressed={!on}
      aria-label={label}
      title={label}
      className={`grid h-12 w-12 place-items-center rounded-full ${className}`}
    >
      {on ? <Volume2 className="h-5 w-5" aria-hidden="true" /> : <VolumeX className="h-5 w-5" aria-hidden="true" />}
    </button>
  );
}
