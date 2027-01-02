"use client";

import { useId } from "react";

/**
 * Gradient ids unique to one drawing. A weekly quiz keeps answered cards on the page (hidden), and a fixed
 * id points every copy at the first one; a gradient inside a hidden card draws nothing, so the later
 * drawings lost their fill. `id("wood")` names a gradient and `url("wood")` fills with it.
 */
export function useSvgIds() {
  const prefix = useId().replace(/[^a-zA-Z0-9]/g, "");
  return {
    id: (name: string) => `${prefix}-${name}`,
    url: (name: string) => `url(#${prefix}-${name})`,
  };
}

/** The ids of one drawing, handed to a part of it drawn by another component. */
export type SvgIds = ReturnType<typeof useSvgIds>;
