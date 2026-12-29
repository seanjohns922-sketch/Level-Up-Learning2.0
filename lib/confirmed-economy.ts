import type { EconomyState } from "./economy";

// Both counters are cumulative. Ignore an old read arriving after a spend or award.
export function createWalletStore() {
  const latest = new Map<string, EconomyState>();
  const listeners = new Set<() => void>();
  const purchases = new Map<string, Promise<EconomyState>>();
  const uncertain = new Set<string>();
  const reads = new Map<string, Promise<EconomyState>>();
  function publish(id: string, next: EconomyState) {
    const old = latest.get(id);
    if (old && (old.wallet.xp_spent > next.wallet.xp_spent ||
      old.wallet.xp_earned > next.wallet.xp_earned)) return old;
    latest.set(id, next);
    listeners.forEach(notify => notify());
    return next;
  }
  function read(id: string, load: () => Promise<EconomyState>, fresh = false) {
    const current = reads.get(id);
    if (current && !fresh) return current;
    const request = load().then(state => {
      if (reads.get(id) !== request && latest.has(id)) return latest.get(id)!;
      return publish(id, state);
    }).finally(() => {
      if (reads.get(id) === request) reads.delete(id);
    });
    reads.set(id, request);
    return request;
  }
  function confirmed(id: string, state: EconomyState) {
    reads.delete(id);
    return publish(id, state);
  }
  function buy(id: string, key: string, spend: () => Promise<EconomyState>, check: () => Promise<EconomyState>) {
    const scope = JSON.stringify([id, key]);
    const current = purchases.get(scope);
    if (current) return current;
    const owns = (state: EconomyState) => state.inventory.some(item => item.item_key === key);
    async function reconcile() {
      uncertain.add(scope);
      const state = await check().catch(() => { throw new Error("Purchase unconfirmed"); });
      uncertain.delete(scope);
      return owns(state) ? state : null;
    }
    async function run() {
      if (uncertain.has(scope)) {
        const recovered = await reconcile();
        if (recovered) return recovered;
      }
      const previous = latest.get(id);
      if (previous && owns(previous)) return previous;
      try {
        const state = await spend();
        if (!owns(state)) throw new Error("Purchase unconfirmed");
        return confirmed(id, state);
      } catch (error) {
        const recovered = await reconcile();
        if (recovered) return recovered;
        throw error;
      }
    }
    const pending = run().finally(() => purchases.delete(scope));
    purchases.set(scope, pending);
    return pending;
  }
  return {read, confirmed, buy, get: (id: string) => latest.get(id),
    subscribe(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }};
}

export const wallets = createWalletStore();
