/**
 * Level 6 Number Nexus wrong-answer reasons. After a wrong answer the sheet showed the tip the child had
 * already read; this works the question out instead ("3/4 = 9/12 and 5/6 = 10/12, so ..."), from the
 * question's own numbers. A question that already carries its own explanation keeps it. A question this
 * cannot work out from its numbers (a "which method" choice) gets null, and the sheet keeps its tip.
 * Pure: it only reads the question.
 */

type Question = {
  kind: string;
  prompt?: string;
  answer?: unknown;
  options?: readonly string[];
  numbers?: readonly number[];
  fractions?: readonly string[];
  correctOrder?: readonly string[];
  visual?: Record<string, unknown> & { type?: string };
};

const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));
const lcm = (a: number, b: number) => (a / gcd(a, b)) * b;

type Frac = { n: number; d: number };
const simplify = ({ n, d }: Frac): Frac => {
  const g = gcd(n, d) || 1;
  return { n: n / g, d: d / g };
};
const fracText = ({ n, d }: Frac) => (d === 1 ? String(n) : `${n}/${d}`);
/** "2 3/4" or "11/4" or "5" to an improper fraction. */
function parseFrac(text: string): Frac | null {
  const mixed = text.trim().match(/^(\d+)\s+(\d+)\/(\d+)$/);
  if (mixed) return { n: Number(mixed[1]) * Number(mixed[3]) + Number(mixed[2]), d: Number(mixed[3]) };
  const plain = text.trim().match(/^(\d+)\/(\d+)$/);
  if (plain) return { n: Number(plain[1]), d: Number(plain[2]) };
  const whole = text.trim().match(/^(\d+)$/);
  return whole ? { n: Number(whole[1]), d: 1 } : null;
}

/** Decimal text without float noise: 0.1 + 0.2 reads 0.3. */
const dec = (value: number) => String(Number(value.toFixed(6)));
const places = (text: string) => (text.split(".")[1] ?? "").length;
const PLACE = ["", "one place", "two places", "three places"];
const POWER: Record<string, number> = { "10": 1, "100": 2, "1000": 3 };

function factorPair(n: number): [number, number] | null {
  for (let f = 2; f * f <= n; f += 1) if (n % f === 0) return [f, n / f];
  return null;
}

const signed = (n: number) => String(n);
const money = (n: number) => `$${Number.isInteger(n) ? n : n.toFixed(2)}`;
const move = (from: number, by: number) => `Start at ${signed(from)} and move ${Math.abs(by)} ${by >= 0 ? "right" : "left"}: you land on ${signed(from + by)}.`;
/** An upright scale (a thermometer, a lift, height above and below sea level) moves up and down, not left and right. */
const moveUpright = (from: number, by: number, unit = "") => `Start at ${signed(from)}${unit} and move ${Math.abs(by)} ${by >= 0 ? "up" : "down"}: you land on ${signed(from + by)}${unit}.`;
const UPRIGHT = new Set(["temperature", "elevator", "elevation"]);

function fractionSum(prompt: string): string | null {
  const m = prompt.match(/^Solve ((?:\d+ )?\d+\/\d+) ([+-]) ((?:\d+ )?\d+\/\d+)\.$/);
  if (!m) return null;
  const a = parseFrac(m[1]!), b = parseFrac(m[3]!);
  if (!a || !b) return null;
  const d = lcm(a.d, b.d);
  const an = (a.n * d) / a.d, bn = (b.n * d) / b.d;
  const rn = m[2] === "+" ? an + bn : an - bn;
  const sign = m[2] === "+" ? "+" : "−";
  const mixed = /\s/.test(m[1]!) || /\s/.test(m[3]!) ? `Write each as an improper fraction first. ` : "";
  const simple = simplify({ n: rn, d });
  return `${mixed}Use ${d} as the denominator: ${an}/${d} ${sign} ${bn}/${d} = ${rn}/${d}${simple.d !== d ? `, which simplifies to ${fracText(simple)}` : ""}.`;
}

function scale(prompt: string): string | null {
  // 0.32 × 100 = ?   or   Type the answer: 0.49 × 100 = ?
  let m = prompt.match(/(\d+(?:\.\d+)?) ([×÷]) (10|100|1000) = \?/);
  if (m) {
    const value = Number(m[1]), times = m[2] === "×", shift = POWER[m[3]!]!;
    const result = times ? value * Number(m[3]) : value / Number(m[3]);
    return `${times ? "×" : "÷"} ${m[3]} moves every digit ${PLACE[shift]} to the ${times ? "left" : "right"}, so ${m[1]} ${m[2]} ${m[3]} = ${dec(result)}.`;
  }
  // __ × 10 = 25.8   /   __ ÷ 100 = 0.47
  m = prompt.match(/__ ([×÷]) (10|100|1000) = (\d+(?:\.\d+)?)/);
  if (m) {
    const times = m[1] === "×", by = Number(m[2]), target = Number(m[3]);
    const start = times ? target / by : target * by;
    return `Undo it: ${m[3]} ${times ? "÷" : "×"} ${m[2]} = ${dec(start)}. Check: ${dec(start)} ${m[1]} ${m[2]} = ${m[3]}.`;
  }
  // A number is multiplied by 1000 and becomes 8. / divided by 100. It becomes 4.5.
  m = prompt.match(/A number is (multiplied|divided) by (10|100|1000)\.? (?:and|It) becomes (\d+(?:\.\d+)?)/i);
  if (m) {
    const times = m[1] === "multiplied", by = Number(m[2]), target = Number(m[3]);
    const start = times ? target / by : target * by;
    return `Work backwards: ${m[3]} ${times ? "÷" : "×"} ${m[2]} = ${dec(start)}.`;
  }
  // What operation? 5.6 → 0.56
  m = prompt.match(/(\d+(?:\.\d+)?) → (\d+(?:\.\d+)?)/);
  if (m && /operation/i.test(prompt)) {
    const from = Number(m[1]), to = Number(m[2]);
    const ratio = to > from ? to / from : from / to;
    const shift = Math.round(Math.log10(ratio));
    return `${m[1]} becomes ${m[2]}: the digits move ${PLACE[shift] ?? `${shift} places`} to the ${to > from ? "left" : "right"}, so it is ${to > from ? "×" : "÷"} ${10 ** shift}.`;
  }
  // 2.4 × 300 = ?  /  8.4 ÷ 20 = ?
  m = prompt.match(/^(\d+(?:\.\d+)?) ([×÷]) ([2-9])(0{1,2}) = \?$/);
  if (m) {
    const value = Number(m[1]), small = Number(m[3]), zeros = m[4]!, by = 10 ** zeros.length;
    const step = m[2] === "×" ? value * small : value / small;
    const result = m[2] === "×" ? step * by : step / by;
    return `${m[1]} ${m[2]} ${small} = ${dec(step)}, then ${m[2]} ${by}: ${dec(result)}.`;
  }
  return null;
}

function decimalSum(prompt: string): string | null {
  const m = prompt.match(/^(\d+(?:\.\d+)?) ([+-]) (\d+(?:\.\d+)?)(?: =)?$/);
  if (!m) return null;
  const dp = Math.max(places(m[1]!), places(m[3]!));
  const a = Number(m[1]).toFixed(dp), b = Number(m[3]).toFixed(dp);
  const result = m[2] === "+" ? Number(a) + Number(b) : Number(a) - Number(b);
  return `Line up the decimal points and fill the gaps with zeros: ${a} ${m[2] === "+" ? "+" : "−"} ${b} = ${result.toFixed(dp)}.`;
}

function fractionOf(prompt: string): string | null {
  let m = prompt.match(/(?:Find )?(\d+)\/(\d+) of (\d+)(?: = \?|\.)?$/);
  if (m) {
    const [n, d, q] = [Number(m[1]), Number(m[2]), Number(m[3])];
    if (q % d === 0) return `${q} ÷ ${d} = ${q / d}, so 1/${d} of ${q} is ${q / d}. Then ${q / d} × ${n} = ${(q / d) * n}.`;
    return null;
  }
  m = prompt.match(/(\d+)\/(\d+) of a number is (\d+)/i);
  if (m) {
    const [n, d, part] = [Number(m[1]), Number(m[2]), Number(m[3])];
    if (part % n !== 0) return null;
    return `${n}/${d} is ${part}, so 1/${d} is ${part} ÷ ${n} = ${part / n}. The whole is ${d}/${d}: ${part / n} × ${d} = ${(part / n) * d}.`;
  }
  return null;
}

function percentOf(prompt: string): string | null {
  const m = prompt.match(/(?:Find )?(\d+(?:\.\d+)?)% of (\d+)(?: = \?|\.)?$/);
  if (!m) return null;
  const p = Number(m[1]), q = Number(m[2]);
  const result = dec((p * q) / 100);
  const named: Record<number, string> = { 50: "half", 25: "a quarter", 75: "three quarters", 10: "one tenth", 20: "one fifth", 12.5: "one eighth" };
  if (named[p]) return `${p}% is ${named[p]}, so ${p}% of ${q} = ${result}.`;
  const ten = q / 10;
  if (p % 10 === 0) return `10% of ${q} is ${dec(ten)}, so ${p}% is ${p / 10} × ${dec(ten)} = ${result}.`;
  if (p % 5 === 0) return `10% of ${q} is ${dec(ten)} and 5% is ${dec(ten / 2)}. ${p}% = ${Math.floor(p / 10)} × 10% + 5% = ${result}.`;
  return `1% of ${q} is ${dec(q / 100)}, so ${p}% is ${p} × ${dec(q / 100)} = ${result}.`;
}

function squares(prompt: string): string | null {
  let m = prompt.match(/What is (\d+)²\?/);
  if (m) return `${m[1]}² means ${m[1]} × ${m[1]} = ${Number(m[1]) ** 2}.`;
  m = prompt.match(/What is √(\d+)\?/);
  if (m) return `${Math.round(Math.sqrt(Number(m[1])))} × ${Math.round(Math.sqrt(Number(m[1])))} = ${m[1]}, so √${m[1]} = ${Math.round(Math.sqrt(Number(m[1])))}.`;
  m = prompt.match(/__² = (\d+)/);
  if (m) return `${Math.round(Math.sqrt(Number(m[1])))} × ${Math.round(Math.sqrt(Number(m[1])))} = ${m[1]}.`;
  m = prompt.match(/area of (\d+) ?(m|cm)²/);
  if (m) return `A square's side times itself gives its area: ${Math.round(Math.sqrt(Number(m[1])))} × ${Math.round(Math.sqrt(Number(m[1])))} = ${m[1]}, so the side is ${Math.round(Math.sqrt(Number(m[1])))} ${m[2]}.`;
  m = prompt.match(/Which square number is closest to (\d+)\?/);
  if (m) {
    const t = Number(m[1]), r = Math.floor(Math.sqrt(t));
    return `${r}² = ${r * r} and ${r + 1}² = ${(r + 1) ** 2}. ${t} is ${t - r * r} from ${r * r} and ${(r + 1) ** 2 - t} from ${(r + 1) ** 2}.`;
  }
  m = prompt.match(/√(\d+) is closest to which whole number\?/);
  if (m) {
    const t = Number(m[1]), r = Math.floor(Math.sqrt(t));
    return `${r}² = ${r * r} and ${r + 1}² = ${(r + 1) ** 2}. ${t} is closer to ${t - r * r < (r + 1) ** 2 - t ? r * r : (r + 1) ** 2}.`;
  }
  return null;
}

function primes(prompt: string, answer: string, options: readonly string[]): string | null {
  const explain = (n: number) => {
    if (n === 1) return "1 has only one factor, so it is neither prime nor composite.";
    const pair = factorPair(n);
    return pair ? `${n} = ${pair[0]} × ${pair[1]}, so ${n} is composite.` : `${n} has only the factors 1 and ${n}, so it is prime.`;
  };
  let m = prompt.match(/^Is (\d+) prime, composite, or neither\?/);
  if (m) return explain(Number(m[1]));
  if (/^Which (?:number )?(?:is prime|is NOT composite|cannot be prime|is composite|is NOT prime)\??/i.test(prompt) && /^\d+$/.test(answer)) {
    return options.filter((o) => /^\d+$/.test(o)).map((o) => explain(Number(o))).join(" ");
  }
  m = prompt.match(/^Why is (\d+) (prime|composite)\?/);
  if (m) return explain(Number(m[1]));
  m = prompt.match(/quick check proves (\d+) is composite/);
  if (m) return explain(Number(m[1]));
  return null;
}

function factorsMultiples(prompt: string, answer: string): string | null {
  let m = prompt.match(/Which of these is (NOT )?a (multiple|factor) of (\d+)\?/);
  if (m) {
    const k = Number(m[3]);
    const n = Number(answer);
    if (m[2] === "multiple") return n % k === 0 ? `${n} = ${k} × ${n / k}, so ${n} is a multiple of ${k}.` : `${n} ÷ ${k} leaves a remainder, so ${n} is not a multiple of ${k}.`;
    return k % n === 0 ? `${k} ÷ ${n} = ${k / n}, so ${n} is a factor of ${k}.` : `${k} ÷ ${n} leaves a remainder, so ${n} is not a factor of ${k}.`;
  }
  m = prompt.match(/common multiple of (\d+) and (\d+)|multiple of both (\d+) and (\d+)/);
  if (m && /^\d+$/.test(answer)) {
    const a = Number(m[1] ?? m[3]), b = Number(m[2] ?? m[4]), n = Number(answer);
    return `${n} = ${a} × ${n / a} and ${n} = ${b} × ${n / b}, so it is a multiple of both.`;
  }
  m = prompt.match(/common factor of (\d+) and (\d+)/);
  if (m && /^\d+$/.test(answer)) {
    const a = Number(m[1]), b = Number(m[2]), n = Number(answer);
    return `${a} ÷ ${n} = ${a / n} and ${b} ÷ ${n} = ${b / n}, so ${n} goes into both.`;
  }
  m = prompt.match(/every (\d+) (?:seconds|minutes|days) and (\d+) (seconds|minutes|days)/);
  if (m) {
    const a = Number(m[1]), b = Number(m[2]), l = lcm(a, b);
    return `Count in ${b}s until ${a} also fits: ${Array.from({ length: l / b }, (_, i) => b * (i + 1)).join(", ")}. The first shared one is ${l}.`;
  }
  m = prompt.match(/(\d+) \w+ (?:are shared|are split|lines up)[^.]*?(?:groups|rows) of (\d+)/) ?? prompt.match(/rows of (\d+)\. If there are (\d+)/);
  if (m) {
    const [x, y] = [Number(m[1]), Number(m[2])];
    const total = Math.max(x, y), size = Math.min(x, y);
    return `${total} ÷ ${size} = ${total / size}.`;
  }
  return null;
}

function integers(question: Question, prompt: string): string | null {
  const visual = question.visual ?? {};
  let m = prompt.match(/(?:start at|is on) (-?\d+)[^.]*?(?:and )?moves? (\d+) (?:spaces |places )?(?:to the )?(right|left)/i);
  if (m) return move(Number(m[1]), Number(m[2]) * (m[3]!.toLowerCase() === "right" ? 1 : -1));
  if (visual.type === "integer_context") {
    const start = Number(visual.currentValue), change = Number(visual.change), second = visual.secondaryChange as number | undefined;
    if (/change\?/i.test(prompt) && typeof visual.endValue === "number") {
      const end = visual.endValue as number;
      return `From ${start} to ${end} is ${Math.abs(end - start)} ${end >= start ? "up" : "down"}, so the change is ${end - start}.`;
    }
    if (/What was the start/i.test(prompt)) {
      // The card shows where it ended and the change, so the start is found by undoing the change.
      return `Work backwards from ${start}: undo the ${change >= 0 ? "rise" : "drop"} of ${Math.abs(change)}. ${start} ${change >= 0 ? "−" : "+"} ${Math.abs(change)} = ${start - change}.`;
    }
    if (typeof second === "number") return `${start} then ${change >= 0 ? "+" : "−"}${Math.abs(change)} is ${start + change}, then ${second >= 0 ? "+" : "−"}${Math.abs(second)} is ${start + change + second}.`;
    if (Number.isFinite(start) && Number.isFinite(change)) {
      return UPRIGHT.has(String(visual.context)) ? moveUpright(start, change, visual.context === "temperature" ? "°C" : "") : move(start, change);
    }
  }
  if (visual.type === "integer_number_line" && typeof visual.startValue === "number" && typeof visual.movement === "number") {
    return move(visual.startValue, visual.movement);
  }
  m = prompt.match(/Which (?:integer|number) is (smallest|greatest|furthest left|furthest right)\?|Which is (greatest|smallest)\?/);
  if (m && question.options?.length) {
    const nums = question.options.map(Number).filter(Number.isFinite).sort((a, b) => a - b);
    return `On the number line, from left to right: ${nums.join(", ")}. Numbers further left are smaller.`;
  }
  return null;
}

function mixedNumbers(prompt: string): string | null {
  let m = prompt.match(/Write (\d+)\/(\d+) as a mixed numer(?:al|al)\.?/) ?? prompt.match(/Write (\d+)\/(\d+) as a mixed number/);
  if (m) {
    const n = Number(m[1]), d = Number(m[2]);
    return `${n} ÷ ${d} = ${Math.floor(n / d)} remainder ${n % d}, so ${n}/${d} = ${Math.floor(n / d)} ${n % d}/${d}.`;
  }
  m = prompt.match(/(?:Write|Convert) (\d+) (\d+)\/(\d+) (?:as|to) an improper fraction/) ?? prompt.match(/improper fraction matches (\d+) (\d+)\/(\d+)/);
  if (m) {
    const w = Number(m[1]), n = Number(m[2]), d = Number(m[3]);
    return `${w} ${w === 1 ? "whole is" : "wholes are"} ${w * d}/${d}, plus ${n}/${d}: ${w * d + n}/${d}.`;
  }
  m = prompt.match(/Complete the equivalent fraction: (\d+)\/(\d+) = \? \/ (\d+)/);
  if (m) {
    const n = Number(m[1]), d = Number(m[2]), t = Number(m[3]);
    return `${t} ÷ ${d} = ${t / d}, so multiply the top by ${t / d} too: ${n} × ${t / d} = ${(n * t) / d}.`;
  }
  m = prompt.match(/Simplify (\d+)\/(\d+)\./);
  if (m) {
    const n = Number(m[1]), d = Number(m[2]), g = gcd(n, d);
    return `Divide the top and bottom by ${g}: ${n} ÷ ${g} = ${n / g} and ${d} ÷ ${g} = ${d / g}.`;
  }
  return null;
}

function discounts(prompt: string): string | null {
  const m = prompt.match(/A \$(\d+) item has (\d+)% off, then (\d+)% off/);
  if (m) {
    const price = Number(m[1]), p1 = Number(m[2]), p2 = Number(m[3]);
    const a = price - (price * p1) / 100, b = a - (a * p2) / 100;
    return `${p1}% of ${money(price)} is ${money((price * p1) / 100)}, leaving ${money(a)}. Then ${p2}% of ${money(a)} is ${money((a * p2) / 100)}, leaving ${money(b)}.`;
  }
  const afford = prompt.match(/You have \$(\d+)\. An? [^$]*costs \$(\d+) with (\d+)% off/);
  if (afford) {
    const budget = Number(afford[1]), price = Number(afford[2]), p = Number(afford[3]);
    const sale = price - (price * p) / 100;
    return `${p}% of ${money(price)} is ${money((price * p) / 100)}, so it costs ${money(sale)}. That is ${sale <= budget ? "within" : "more than"} ${money(budget)}.`;
  }
  return null;
}

type PriceCard = { label: string; price: number; unitRateLabel?: string; unitRate?: number; quantityLabel: string; chunkCount?: number; chunkLabel?: string };
/** How many units a card's price covers: its 100 g lots, or the number that starts its quantity ("5 L", "8 batteries"). */
const unitCount = (card: PriceCard) => card.chunkCount ?? Number(card.quantityLabel.match(/^(\d+) /)?.[1]);

function bestBuy(question: Question): string | null {
  const visual = question.visual;
  if (visual?.type !== "best_buy_card_comparison") return null;
  const given = (visual.cards as PriceCard[]) ?? [];
  // A card without its rate is worked from its own numbers: price ÷ the number of units (or 100 g lots).
  const cards = given.map((card) => (typeof card.unitRate === "number" || !(unitCount(card) > 0) ? card : { ...card, unitRate: card.price / unitCount(card) }));
  // Only a "per ..." rate in whole cents is worked; a total for a need, or a rate like $2.625, keeps the tip.
  const unit = (cards[0]?.unitRateLabel ?? "").trim();
  if (cards.length === 1) return unitPriceWorking(given[0]!, unit, String(question.answer ?? ""));
  if (/^total for /i.test(unit)) return buyWhatYouNeed(given, unit);
  if (cards.length < 2 || !/^per /i.test(unit) || cards.some((card) => typeof card.unitRate !== "number" || !Number.isInteger(Math.round(card.unitRate * 1e6) / 1e4))) return null;
  return `${cards.map((card) => `${card.label}: ${money(card.price)} for ${card.quantityLabel} is ${money(Number(card.unitRate))} ${unit.replace(/^Per/, "per")}`).join(". ")}. Compare the same unit, not the totals.`;
}

/**
 * "You need 20 cans": each option's packs make the amount needed, and its price is the total for it.
 * "Option A: 4 packs of 5 make 20 cans for $36. Option B: 5 packs of 4 make 20 cans for $34. $34 is less, so Option B is cheaper."
 */
function buyWhatYouNeed(cards: PriceCard[], unit: string): string | null {
  const need = unit.match(/^total for (\d+) (.+)$/i);
  if (!need || cards.length !== 2) return null;
  const count = Number(need[1]), noun = need[2]!;
  const lines = cards.map((card) => {
    const packs = card.quantityLabel.match(/^(\d+) packs? of (\d+)$/);
    if (!packs || Number(packs[1]) * Number(packs[2]) !== count) return null;
    return `${card.label}: ${card.quantityLabel} ${Number(packs[1]) === 1 ? "makes" : "make"} ${count} ${noun} for ${money(card.price)}`;
  });
  if (lines.some((line) => line === null)) return null;
  const [a, b] = cards as [PriceCard, PriceCard];
  const verdict = a.price === b.price ? `Both cost ${money(a.price)}, so they cost the same` : `${money(Math.min(a.price, b.price))} is less, so ${(a.price < b.price ? a : b).label} is cheaper`;
  return `${lines.join(". ")}. ${verdict}.`;
}

/** One typed unit price, worked as a division: "$14 ÷ 5 = $2.80, so it is $2.80 per L." */
function unitPriceWorking(card: PriceCard, unit: string, answer: string): string | null {
  const count = unitCount(card);
  if (!/^per /i.test(unit) || !Number.isInteger(count) || count < 1) return null;
  const rate = Math.round((card.price / count) * 100) / 100;
  if (Math.abs(rate - Number(answer)) > 1e-9) return null;
  const lots = card.chunkCount ? `${card.quantityLabel} is ${count} lots of ${card.chunkLabel ?? "100 g"}. ` : "";
  return `${lots}${money(card.price)} ÷ ${count} = ${money(rate)}, so it is ${money(rate)} ${unit.replace(/^Per/, "per")}.`;
}

/** "Which is greater: 13/15 or 17/20?": both renamed to one denominator (60ths), or, past 72, each fraction's gap to 1. */
function fractionCompare(prompt: string, answer: string): string | null {
  const m = prompt.match(/^Which (?:fraction )?is (greater|larger|bigger|smaller): ((?:\d+ )?\d+\/\d+) or ((?:\d+ )?\d+\/\d+)\?$/);
  if (!m) return null;
  const [word, aText, bText] = [m[1]!, m[2]!, m[3]!];
  const a = parseFrac(aText), b = parseFrac(bText);
  if (!a || !b) return null;
  const wantSmaller = word === "smaller";
  const diff = a.n * b.d - b.n * a.d;
  const winner = diff === 0 ? null : (diff > 0) !== wantSmaller ? aText : bText;
  if (winner === null ? !/equal|same/i.test(answer) : winner !== answer) return null;
  const d = lcm(a.d, b.d);
  if (d <= 72) {
    const an = (a.n * d) / a.d, bn = (b.n * d) / b.d;
    const name = (text: string, n: number) => (text === `${n}/${d}` ? text : `${text} = ${n}/${d}`);
    const renamed = `${name(aText, an)} and ${name(bText, bn)}`;
    if (winner === null) return `${renamed}, so they are equal.`;
    const [hi, lo] = [Math.max(an, bn), Math.min(an, bn)];
    return `${renamed}. ${wantSmaller ? `${lo}/${d} is less than ${hi}/${d}` : `${hi}/${d} is more than ${lo}/${d}`}, so ${winner} is ${word}.`;
  }
  // Fractions one part short of a whole: the smaller gap to 1 is the bigger fraction.
  if (winner !== null && a.d - a.n === 1 && b.d - b.n === 1) {
    return `${aText} is 1/${a.d} short of 1 and ${bText} is 1/${b.d} short of 1. The smaller gap is the bigger fraction, so ${winner} is ${word}.`;
  }
  return null;
}

/** A story with fraction amounts added and taken away: everything renamed to one denominator, then combined in order. */
function fractionStory(question: Question, prompt: string): string | null {
  if (question.kind !== "typed_response") return null;
  const visual = question.visual;
  let start: Frac | null = null;
  let steps: Array<{ add: boolean; f: Frac }> = [];
  let target: Frac | null = null;
  if (visual?.type === "fraction_context") {
    start = parseFrac(String(visual.start ?? "0"));
    const shown = (visual.steps as Array<{ kind?: string; fraction?: string }> | undefined) ?? [];
    const parsed = shown.map((step) => ({ add: step.kind === "add", f: parseFrac(String(step.fraction ?? "")) }));
    if (!parsed.length || parsed.some((step) => !step.f)) return null;
    steps = parsed as Array<{ add: boolean; f: Frac }>;
    if (visual.target) target = parseFrac(String(visual.target));
  } else {
    const found = [...prompt.matchAll(/(\d+\/\d+)/g)].map((match) => parseFrac(match[1]!)!);
    if (found.length !== 2 || !/\b(km|m|litres?|L|hours?|cups?|book|task|report|project|trail|tank|full)\b/i.test(prompt)) return null;
    const takeAway = /cut|used|removed|drained|emptied|poured out|left|remain/i.test(prompt);
    start = takeAway ? found[0]! : { n: 0, d: 1 };
    steps = takeAway ? [{ add: false, f: found[1]! }] : found.map((f) => ({ add: true, f }));
  }
  if (!start) return null;
  const all = [start, ...steps.map((step) => step.f), ...(target ? [target] : [])];
  const d = all.reduce((acc, f) => lcm(acc, f.d), 1);
  const at = (f: Frac) => (f.n * d) / f.d;
  let total = at(start);
  const parts = start.n ? [`${total}/${d}`] : [];
  for (const step of steps) {
    total += step.add ? at(step.f) : -at(step.f);
    parts.push(`${parts.length ? (step.add ? "+ " : "− ") : ""}${at(step.f)}/${d}`);
  }
  let line = `In ${d}ths: ${parts.join(" ")} = ${total}/${d}`;
  if (target) {
    line += `. ${at(target)}/${d} − ${total}/${d} = ${at(target) - total}/${d}`;
    total = at(target) - total;
  }
  const simple = simplify({ n: total, d });
  return `${line}${simple.d !== d ? `, which is ${fracText(simple)}` : ""}.`.replace(/^In (\d+)ths/, (_, n) => `Using ${n} as the denominator`);
}

function ordering(question: Question): string | null {
  if (question.kind !== "number_order") return null;
  const order = question.correctOrder?.length
    ? [...question.correctOrder]
    : question.fractions?.length
      ? null
      : [...(question.numbers ?? [])].sort((a, b) => a - b).map(String);
  if (!order?.length) return null;
  const fractions = order.every((value) => /\//.test(value));
  if (fractions) {
    const parsed = order.map((value) => parseFrac(value));
    if (parsed.every(Boolean)) {
      const d = parsed.reduce((acc, f) => lcm(acc, f!.d), 1);
      // A fraction already in the shared denominator is not renamed ("5/4", not "5/4 = 5/4").
      const renamed = (value: string, f: Frac) => { const text = `${(f.n * d) / f.d}/${d}`; return text === value ? value : `${value} = ${text}`; };
      if (d <= 60) return `With denominator ${d}: ${order.map((value, i) => renamed(value, parsed[i]!)).join(", ")}. Smallest to largest: ${order.join(", ")}.`;
    }
  }
  return `From smallest to largest: ${order.join(", ")}.`;
}

/** The worked reason for a Level 6 Number Nexus lesson question, or null when its numbers cannot show one. */
export function level6WorkedReason(question: Question): string | null {
  const prompt = String(question.prompt ?? "").replace(/^Type the answer:\s*/, "").trim();
  const answer = String(question.answer ?? "").trim();
  const options = question.options ?? [];
  const reason = workedReason(question, prompt, answer, options);
  // A worked number answer must end at the question's own answer; any reason that does not is dropped.
  // A money answer may be written as dollars and cents: "2.8" ends the working as "$2.80".
  const asMoney = /^\d+\.\d$/.test(answer) ? Number(answer).toFixed(2) : answer;
  return reason && (!/^-?\d+(?:\.\d+)?$|^\d+(?: \d+)?\/\d+$/.test(answer) || mentions(reason, answer) || mentions(reason, asMoney)) ? reason : null;
}

function mentions(text: string, value: string) {
  const escaped = value.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
  return new RegExp(`(^|[^\\d./-])${escaped}(?![\\d/]|\\.\\d)`).test(text);
}

function workedReason(question: Question, prompt: string, answer: string, options: readonly string[]): string | null {
  return (
    ordering(question) ??
    fractionCompare(prompt, answer) ??
    fractionSum(prompt) ??
    scale(prompt) ??
    decimalSum(prompt) ??
    fractionOf(prompt) ??
    percentOf(prompt) ??
    squares(prompt) ??
    primes(prompt, answer, options) ??
    factorsMultiples(prompt, answer) ??
    discounts(prompt) ??
    mixedNumbers(prompt) ??
    integers(question, prompt) ??
    fractionStory(question, prompt) ??
    bestBuy(question)
  );
}
