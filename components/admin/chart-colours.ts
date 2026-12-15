/**
 * Series colours for admin charts, checked with the dataviz palette validator on a white surface
 * (lightness band, chroma, colour-blind separation and 3:1 contrast all pass): learning is RELIQ green,
 * play is blue. Kept out of the client chart module so server pages read the real values.
 */
export const SERIES_COLOURS = { learning: "#3D7A00", play: "#257de0" } as const;
