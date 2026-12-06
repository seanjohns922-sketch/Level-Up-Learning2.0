import type { CSSProperties } from "react";
import type { FinishFx } from "./finishFx";
import styles from "./finish.module.css";

const COLOURS = ["#ffd76a", "#c4b5fd", "#7ff0ff", "#ff9ad5", "#86efac", "#ffffff"];

/**
 * One burst of confetti for a win: `pieces` on a good device, about half on a slow one, none for reduced
 * motion. Positions are fixed (no randomness) so server and client render the same thing.
 */
export function FinishConfetti({ fx, pieces, spread }: { fx: FinishFx; pieces: number; spread: number }) {
  if (fx === "off") return null;
  const count = fx === "full" ? pieces : Math.round(pieces / 2);
  return Array.from({ length: count }, (_, i) => (
    <i
      key={i}
      className={styles.confetti}
      aria-hidden
      style={{
        left: `${(i * 31 + 7) % 100}%`,
        background: COLOURS[i % COLOURS.length],
        ["--delay" as string]: `${0.3 + ((i * 47) % 700) / 1000}s`,
        ["--x" as string]: `${((i * 29) % spread) - spread / 2}px`,
        ["--spin" as string]: `${(i % 2 ? 1 : -1) * (250 + i * 19)}deg`,
      } as CSSProperties}
    />
  ));
}
