'use client';

import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';

/** How far a finger must travel before a press counts as a drag rather than a tap. */
const DRAG_THRESHOLD_PX = 8;
const SNAP_BACK_MS = 180;

type DragState = {
  pointerId: number;
  startX: number;
  startY: number;
  x: number;
  y: number;
  moved: boolean;
  ghost: HTMLElement | null;
  over: HTMLElement | null;
  frame: number;
};

/** The drop target under a point, skipping the piece itself and any target this piece cannot land on. */
function dropTargetAt(x: number, y: number, piece: HTMLElement, accepts?: (target: string) => boolean): HTMLElement | null {
  for (const element of document.elementsFromPoint(x, y)) {
    if (piece.contains(element)) continue;
    const target = element.closest<HTMLElement>('[data-drop-target]');
    if (target && (!accepts || accepts(target.dataset.dropTarget ?? ''))) return target;
  }
  return null;
}

/**
 * A floating copy of the piece on <body>, so no scrolling or overflow-hidden parent can clip it
 * while it travels. The real piece keeps its place in the layout underneath.
 */
function liftGhost(piece: HTMLElement): HTMLElement {
  const rect = piece.getBoundingClientRect();
  const computed = getComputedStyle(piece);
  const ghost = piece.cloneNode(true) as HTMLElement;
  ghost.removeAttribute('id');
  ghost.setAttribute('aria-hidden', 'true');
  // Inherited values and theme variables come from the piece's old parents, so carry them across.
  for (let i = 0; i < computed.length; i += 1) {
    const name = computed[i];
    if (name.startsWith('--')) ghost.style.setProperty(name, computed.getPropertyValue(name));
  }
  Object.assign(ghost.style, {
    position: 'fixed',
    left: `${rect.left}px`,
    top: `${rect.top}px`,
    width: `${rect.width}px`,
    height: `${rect.height}px`,
    margin: '0',
    boxSizing: 'border-box',
    color: computed.color,
    font: computed.font,
    pointerEvents: 'none',
    zIndex: '1000',
    willChange: 'transform',
  });
  document.body.appendChild(ghost);
  return ghost;
}

function setOver(drag: DragState, next: HTMLElement | null) {
  if (drag.over === next) return;
  drag.over?.removeAttribute('data-drag-over');
  next?.setAttribute('data-drag-over', '');
  drag.over = next;
}

/** Ends a drag: drops the floating copy and shows the real piece again, unless a newer drag owns it. */
function release(drag: DragState, piece: HTMLElement | null, active: { current: DragState | null }) {
  cancelAnimationFrame(drag.frame);
  setOver(drag, null);
  drag.ghost?.remove();
  if (active.current === drag) active.current = null;
  if (piece && !active.current) piece.style.visibility = '';
}

/** A missed drop glides back to where the piece came from. */
function snapBack(drag: DragState, piece: HTMLElement | null, active: { current: DragState | null }) {
  if (active.current === drag) active.current = null;
  cancelAnimationFrame(drag.frame);
  setOver(drag, null);
  const ghost = drag.ghost;
  if (!ghost) return release(drag, piece, active);
  ghost.style.transition = `transform ${SNAP_BACK_MS}ms ease-out`;
  ghost.style.transform = 'translate(0px, 0px)';
  window.setTimeout(() => release(drag, piece, active), SNAP_BACK_MS);
}

/**
 * A piece a child can drag with a finger or a mouse. Drop targets are any element with
 * data-drop-target="<id>"; the one under the piece lights up while it is held there.
 *
 * - A plain tap (or Enter/Space) calls onPlace(null), so the card can deal the piece to the
 *   obvious or next target and no child gets stuck because dragging is still hard for them.
 * - A drop on a target calls onPlace(id, point), with the point where it was let go, for targets
 *   such as a number line where the exact spot matters. A drop anywhere else glides back.
 * - Movement runs off a ref and requestAnimationFrame, never React state, so old iPads keep up.
 */
export default function DragPiece({ onPlace, label, children, disabled = false, className = '', style, accepts }: {
  onPlace: (target: string | null, at?: { x: number; y: number }) => void;
  label: string;
  children: ReactNode;
  disabled?: boolean;
  className?: string;
  style?: CSSProperties;
  /** Limits which targets light up and take the piece. Without it every target does. */
  accepts?: (target: string) => boolean;
}) {
  const pieceRef = useRef<HTMLButtonElement>(null);
  const dragRef = useRef<DragState | null>(null);

  // A piece that unmounts mid-drag (the card moved on) must not leave its floating copy behind.
  useEffect(() => {
    const piece = pieceRef.current;
    return () => { if (dragRef.current) release(dragRef.current, piece, dragRef); };
  }, []);

  function paint() {
    const drag = dragRef.current;
    const piece = pieceRef.current;
    if (!drag || !piece) return;
    drag.frame = 0;
    if (!drag.ghost) {
      drag.ghost = liftGhost(piece);
      piece.style.visibility = 'hidden';
    }
    drag.ghost.style.transform = `translate(${drag.x - drag.startX}px, ${drag.y - drag.startY}px) scale(1.08) rotate(-4deg)`;
    setOver(drag, dropTargetAt(drag.x, drag.y, piece, accepts));
  }

  return <button
    ref={pieceRef}
    type="button"
    aria-label={label}
    disabled={disabled}
    data-drag-piece
    className={`touch-none select-none cursor-grab active:cursor-grabbing ${className}`}
    style={style}
    onPointerDown={event => {
      if (dragRef.current || (event.pointerType === 'mouse' && event.button !== 0)) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      dragRef.current = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, x: event.clientX, y: event.clientY, moved: false, ghost: null, over: null, frame: 0 };
    }}
    onPointerMove={event => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== event.pointerId) return;
      drag.x = event.clientX;
      drag.y = event.clientY;
      if (!drag.moved && Math.hypot(drag.x - drag.startX, drag.y - drag.startY) > DRAG_THRESHOLD_PX) drag.moved = true;
      if (drag.moved && !drag.frame) drag.frame = requestAnimationFrame(paint);
    }}
    onPointerUp={event => {
      const drag = dragRef.current;
      const piece = pieceRef.current;
      if (!drag || drag.pointerId !== event.pointerId || !piece) return;
      if (!drag.moved) {
        release(drag, piece, dragRef);
        return onPlace(null);
      }
      const target = dropTargetAt(event.clientX, event.clientY, piece, accepts);
      if (!target) return snapBack(drag, piece, dragRef);
      release(drag, piece, dragRef);
      onPlace(target.dataset.dropTarget ?? '', { x: event.clientX, y: event.clientY });
    }}
    onPointerCancel={event => {
      const drag = dragRef.current;
      if (drag && drag.pointerId === event.pointerId) snapBack(drag, pieceRef.current, dragRef);
    }}
    onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onPlace(null); } }}
  >{children}</button>;
}
