/**
 * The zoom rule behind FitToScreen, kept free of the DOM so it can be tested.
 *
 * Shrink straight away; only grow back for a real change, so reflow can't make it flicker.
 * Some screens reflow with the zoom itself (a row that wraps at full size fits on one line
 * when zoomed out), so growing back makes them too tall again and the zoom would flip
 * between two values forever. When the zoom bounces back to where it was twice in a row,
 * it settles on the smaller value until the content's own height changes.
 */

/** Never shrink below this, so text stays comfortable for young readers; taller pages scroll. */
export const FIT_MIN_ZOOM = 0.75;
/** Only grow back for a change at least this big, so the page doesn't flicker as content reflows. */
export const FIT_GROW_STEP = 0.02;
/** A shrink this soon after a grow, back to the zoom before it, is a bounce. */
export const FIT_BOUNCE_WINDOW_MS = 1500;
/** Bounces in a row before the zoom settles on the smaller value. */
export const FIT_BOUNCES_TO_SETTLE = 2;
/** A settled zoom is released once the content's unzoomed height moves by more than this (px). */
export const FIT_NATURAL_TOLERANCE = 2;

export type FitZoomState = {
  readonly zoom: number;
  /** The last grow: the zoom it grew from and when. */
  readonly lastGrow: { readonly from: number; readonly at: number } | null;
  readonly bounces: number;
  /** While set, the zoom never grows above this. */
  readonly ceiling: number | null;
  /** The content's unzoomed height once settled at the ceiling. */
  readonly ceilingNatural: number | null;
};

export const INITIAL_FIT_ZOOM: FitZoomState = { zoom: 1, lastGrow: null, bounces: 0, ceiling: null, ceilingNatural: null };

/** The zoom that fits `natural` px of content into `available` px. */
export function fitZoomFor(available: number, natural: number) {
  return Math.min(1, Math.max(FIT_MIN_ZOOM, available / natural));
}

/**
 * The next state after one measurement.
 * @param fit the zoom that would fit the content as it is laid out now (fitZoomFor)
 * @param natural the content's height at zoom 1 as laid out now (px)
 * @param current the zoom the page was measured at
 * @param now a timestamp in ms
 * @param holdSmallest never grow back (a page that keeps one zoom from question to question)
 */
export function nextFitZoom(
  state: FitZoomState,
  { fit, natural, current, now, holdSmallest = false }: { fit: number; natural: number; current: number; now: number; holdSmallest?: boolean },
): FitZoomState {
  const previous = state.zoom;
  const { ceiling } = state;
  if (ceiling !== null && state.ceilingNatural !== null && Math.abs(natural - state.ceilingNatural) > FIT_NATURAL_TOLERANCE) {
    // The content changed: start fresh.
    return nextFitZoom({ ...INITIAL_FIT_ZOOM, zoom: previous }, { fit, natural, current, now, holdSmallest });
  }
  // Note the content's height the first time it is measured at the settled zoom.
  const ceilingNatural = ceiling !== null && state.ceilingNatural === null && Math.abs(current - ceiling) < 1e-6 ? natural : state.ceilingNatural;
  const next = ceiling === null ? fit : Math.min(fit, ceiling);

  if (next < previous) {
    const bounced = state.lastGrow !== null && now - state.lastGrow.at <= FIT_BOUNCE_WINDOW_MS && Math.abs(next - state.lastGrow.from) < FIT_GROW_STEP;
    const bounces = bounced ? state.bounces + 1 : 0;
    if (bounces >= FIT_BOUNCES_TO_SETTLE) return { zoom: next, lastGrow: null, bounces, ceiling: next, ceilingNatural: null };
    return { zoom: next, lastGrow: null, bounces, ceiling, ceilingNatural };
  }
  if (!holdSmallest && (next - previous >= FIT_GROW_STEP || (next === 1 && previous !== 1))) {
    return { zoom: next, lastGrow: { from: previous, at: now }, bounces: state.bounces, ceiling, ceilingNatural };
  }
  return ceilingNatural === state.ceilingNatural ? state : { ...state, ceilingNatural };
}
