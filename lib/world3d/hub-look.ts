/**
 * The bigger hub's look-and-feel touches, each one separable: switch any of them off here and the hub
 * draws exactly as it did before that touch. None of them changes what explorers have built, where
 * anything stands or what is saved.
 */
export const HUB_LOOK = {
  /** The river mirrors the sky at a glance and sparkles where the sun catches it. No extra draws. */
  riverSheen: true,
  /** Soft cloud shade drifts across the meadow by day. No extra draws. */
  cloudShade: true,
  /** Grass and flowers lean and ripple in a light breeze. No extra draws. */
  breeze: true,
  /** A few flocks of birds circle high over the valley by day. One extra draw. */
  birds: true,
  /**
   * Butterflies flutter round the explorer by day. One extra draw. Off: without real wing art they read as
   * scraps of coloured paper on the grass in a still frame. Set true to see them.
   */
  butterflies: false,
} as const;
