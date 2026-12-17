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

/** The silver coins, biggest first, with their real pictures in public/coins. */
export const CENT_COINS = [
  { value: 0.5, src: "/coins/coin-50c.png", label: "50c", type: "coin" as const },
  { value: 0.2, src: "/coins/coin-20c.png", label: "20c", type: "coin" as const },
  { value: 0.1, src: "/coins/coin-10c.png", label: "10c", type: "coin" as const },
  { value: 0.05, src: "/coins/coin-5c.png", label: "5c", type: "coin" as const },
];

/** Every Australian note and coin with a real picture, biggest first. */
export const ALL_MONEY = [
  { value: 100, src: "/coins/note-100.png", label: "$100", type: "note" as const },
  { value: 50, src: "/coins/note-50.png", label: "$50", type: "note" as const },
  ...COINS,
  ...CENT_COINS,
];

export const toCents = (dollars: number) => Math.round(dollars * 100);

/** The real note or coin for a value in dollars, or undefined when there is no picture for it. */
export const moneyPieceFor = (dollars: number) => ALL_MONEY.find((piece) => toCents(piece.value) === toCents(dollars));

/** Coin sizes follow the real coins (the 50c is the biggest, the 5c the smallest); notes are all one size. */
const COIN_PX: Record<number, number> = { 200: 58, 100: 70, 50: 84, 20: 76, 10: 64, 5: 54 };
export function realMoneyStyle(piece: { type: "coin" | "note"; value: number }) {
  return piece.type === "note" ? { width: 148, height: 74 } : { width: COIN_PX[toCents(piece.value)] ?? 64, height: COIN_PX[toCents(piece.value)] ?? 64 };
}
