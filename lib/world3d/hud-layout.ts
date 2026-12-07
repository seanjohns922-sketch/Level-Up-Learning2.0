/** From this screen width (an upright iPad and up) the world HUD's top is one bar that tightens to fit;
 * narrower screens (phones) give each part its own place. Shared by the HUD and the quests chip. */
export const HUD_TOP_BAR_MIN_PX = 760;
export const HUD_TOP_BAR_MEDIA = `(min-width:${HUD_TOP_BAR_MIN_PX}px)`;
export const HUD_BELOW_TOP_BAR_MEDIA = `(max-width:${HUD_TOP_BAR_MIN_PX - 1}px)`;
