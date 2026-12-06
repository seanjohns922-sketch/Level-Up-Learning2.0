import type { ComponentType } from "react";

export type PreviewOptions = {
  screen: string;
  v: "today" | "new";
  band: "junior" | "senior";
  result: "pass" | "notyet";
  realm: string;
};

export type PreviewScreen = { id: string; label: string; Render: ComponentType<PreviewOptions & { replay: () => void }> };

/** Junior fixtures sit at Level 1, senior at Level 4. */
export const levelFor = (band: PreviewOptions["band"]) => (band === "junior" ? "Year 1" : "Year 4");
export const levelLabelFor = (band: PreviewOptions["band"]) => (band === "junior" ? "Level 1" : "Level 4");
