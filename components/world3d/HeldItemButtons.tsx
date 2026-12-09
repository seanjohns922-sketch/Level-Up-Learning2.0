"use client";
// The big buttons that float beside the item in hand while building from above: put it down, turn it,
// or let it go. They sit on the camera's side of the item so they never cover it.
import { Check, RotateCw, X } from "lucide-react";

const stop = (event: React.PointerEvent) => event.stopPropagation();

export function HeldItemButtons({ name, fits, laysLine, onPlace, onTurn, onCancel }: {
  name: string;
  fits: boolean;
  /** Fences and walls are laid by dragging along the ground, so they have no Place button. */
  laysLine: boolean;
  onPlace: () => void;
  onTurn: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="worldHeldButtons" data-fits={fits ? "true" : "false"} role="group" aria-label={`${name} in hand`} onPointerDown={stop} onPointerUp={stop}>
      {laysLine ? null : (
        <button type="button" className="worldHeldPlace" disabled={!fits} onClick={onPlace} aria-label={fits ? `Put the ${name} here` : `The ${name} doesn't fit here`}>
          <Check size={30} strokeWidth={3.5} aria-hidden="true" />
        </button>
      )}
      <button type="button" onClick={onTurn} aria-label={`Turn the ${name}`}><RotateCw size={24} strokeWidth={2.6} aria-hidden="true" /></button>
      <button type="button" className="worldHeldCancel" onClick={onCancel} aria-label={`Stop holding the ${name}`}><X size={24} strokeWidth={2.8} aria-hidden="true" /></button>
    </div>
  );
}
