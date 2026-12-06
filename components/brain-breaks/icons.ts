import { BrickWall, Drum, Gem, Hand, Orbit, Route, Shield, Sparkles, type LucideIcon } from "lucide-react";
import type { BreakId } from "@/lib/brain-breaks/catalogue";

/** One icon per brain break, for chips, galleries and the How to Play guide. */
export const BREAK_ICONS: Record<BreakId, LucideIcon> = {
  "firefly-jar": Sparkles, "misty-window": Hand, "gem-tidy": Gem, "fog-guard": Shield, "beat-keeper": Drum, "comet-hop": Orbit,
  "glow-trail": Route, "fog-breaker": BrickWall,
};
