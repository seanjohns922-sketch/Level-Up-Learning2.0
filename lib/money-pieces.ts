/** Australian notes and coins with their pictures in public/coins, biggest first. */
export const COINS = [
  { value: 20, src: "/coins/note-20.png", label: "$20", type: "note" as const },
  { value: 10, src: "/coins/note-10.png", label: "$10", type: "note" as const },
  { value: 5, src: "/coins/note-5.png", label: "$5", type: "note" as const },
  { value: 2, src: "/coins/coin-2.png", label: "$2", type: "coin" as const },
  { value: 1, src: "/coins/coin-1.png", label: "$1", type: "coin" as const },
];

export type MoneyPiece = (typeof COINS)[number];

// The coin pictures sit on white, so they blend into the card. A real $1 coin is bigger than a $2 coin.
export function moneyClass(coin: { type: "coin" | "note"; value: number }) {
  if (coin.type === "note") return "h-[72px] w-36 object-contain drop-shadow";
  return `${coin.value === 2 ? "h-14 w-14" : "h-[68px] w-[68px]"} object-contain mix-blend-multiply`;
}

/** Whether a money task works in cents: its question writes cents ("$2.50") or a choice has some. */
export function moneyShowsCents(prompt: string, options: Array<string | number>) {
  return /\$\d+\.\d\d/.test(prompt) || options.some((option) => !Number.isInteger(Number(option)));
}

/**
 * An answer option with its prefix. Money in a task that works in cents always reads with two
 * decimal places ("$14.50", never "$14.5"); whole-dollar tasks keep "$5".
 */
export function prefixedOption(option: string | number, prefix = "", cents = false) {
  if (prefix === "$" && cents && Number.isFinite(Number(option))) return `$${Number(option).toFixed(2)}`;
  return `${prefix}${option}`;
}
