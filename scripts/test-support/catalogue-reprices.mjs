// Catalogue rows repriced by later migrations. Each audit still checks the row its original
// migration inserted (at the first price), then that the last repricing lands on the code's price,
// so the database and the code catalogue always charge the same XP.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

// 20261230100000_free_basics.sql: these became free for every child (old prices from its rollback note).
const FREE_BASICS = {
  train_steam: 400,
  central_world_car_hatch: 300,
  central_world_boat_kayak: 300,
  central_world_plot_1_city_park_bbq: 200,
  central_world_plot_1_city_outdoor_setting: 200,
  central_world_plot_1_sport_footy: 400,
  central_world_kit_skate: 400,
  central_world_kit_race: 500,
};
const freeBasics = read("supabase/migrations/20261230100000_free_basics.sql");
for (const key of Object.keys(FREE_BASICS)) assert.ok(freeBasics.includes(`'${key}'`), `free_basics.sql frees ${key}`);

/** item_key -> { from, to }: the first price and the one the database charges now. */
export const REPRICES = new Map(Object.entries(FREE_BASICS).map(([key, from]) => [key, { from, to: 0 }]));
// 20270102114500_shop_tidy.sql: ('item_key', old_price, new_price) rows.
for (const [, key, from, to] of read("supabase/migrations/20270102114500_shop_tidy.sql").matchAll(/\('([a-z0-9_]+)', (\d+), (\d+)\)/g)) {
  const earlier = REPRICES.get(key);
  REPRICES.set(key, { from: earlier?.from ?? Number(from), to: Number(to) });
}

/** The price a row's original migration inserted. Asserts the database ends at the catalogue's price. */
export function insertedPrice(row) {
  const change = REPRICES.get(row.item_key);
  if (!change) return row.price;
  assert.equal(change.to, row.price, `${row.item_key}: the database is repriced to ${change.to} XP but the code charges ${row.price}`);
  return change.from;
}

/** Strictly dearer at every level; a Level 1 of 0 XP is a free basic. */
export function risesEveryLevel(prices) {
  return prices.every((price, index) => Number.isInteger(price) && price >= 0 && (index === 0 || price > prices[index - 1]));
}
