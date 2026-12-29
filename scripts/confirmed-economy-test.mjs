import assert from "node:assert/strict";
import { createWalletStore } from "../lib/confirmed-economy.ts";

const store = createWalletStore();
function state(spent, earned = 715) {
  return {
    wallet: { xp_spent: spent, xp_earned: earned, xp_balance: earned - spent },
    inventory: spent ? [{ item_key: "kart" }] : [],
  };
}
const before = state(0), bought = state(400);
const visible = [];
const stop = store.subscribe(() => visible.push(store.get("A")?.wallet.xp_balance));
store.confirmed("A", before);
const lag = Promise.withResolvers();
const late = store.read("A", () => lag.promise);
let spends = 0;
const lost = async () => { spends++; throw Error("Lost reply"); };
const check = () => store.read("A", async () => bought, true);
const tap = () => store.buy("A", "kart", lost, check);
assert.deepEqual(await Promise.all([tap(), tap()]), [bought, bought]);
lag.resolve(before);
assert.equal(await late, bought);
assert.equal(await tap(), bought);
assert.equal(spends, 1);
assert.equal(store.get("B"), undefined);
store.confirmed("A", state(400, 745));
store.confirmed("A", bought);
assert.deepEqual(visible, [715, 315, 345]);
stop();
const offline = () => store.buy("B", "kart", lost, async () => { throw Error("offline"); });
await assert.rejects(offline(), /unconfirmed/);
await assert.rejects(offline(), /unconfirmed/);
assert.equal(spends, 2);
assert.equal(await store.buy("B", "kart", lost, async () => bought), bought);
assert.equal(spends, 2);
assert.equal(store.get("A").wallet.xp_balance, 345);
await assert.rejects(store.buy("C", "kart", lost, async () => before), /Lost reply/);
assert.equal(await store.buy("C", "kart", async () => bought, async () => before), bought);
console.log("PASS duplicate taps, lost replies, stale reads, quest refresh, offline checks and learner isolation");
