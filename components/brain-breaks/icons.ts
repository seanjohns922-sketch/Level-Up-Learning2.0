import { Drum, Dumbbell, Gem, Hand, Music, Orbit, PersonStanding, Shield, Sparkles, Square, Wind, type LucideIcon } from "lucide-react";
import type { BreakId } from "@/lib/brain-breaks/catalogue";

/** One icon per brain break, for chips, galleries and the How to Play guide. */
export const BREAK_ICONS: Record<BreakId, LucideIcon> = {
  "firefly-jar": Sparkles, "misty-window": Hand, "gem-tidy": Gem, "copy-the-explorer": PersonStanding, "freeze-dance": Music,
  "balloon-breathing": Wind, "fog-guard": Shield, "beat-keeper": Drum, "comet-hop": Orbit, "power-moves": Dumbbell, "box-breathing": Square,
};
