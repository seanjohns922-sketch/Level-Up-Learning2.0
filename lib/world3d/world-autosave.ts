// No network imports here. The layout writer must journal edits synchronously.
export type Build = { placements: unknown[]; groundTiles: unknown[] };
export type Version = Build & { revision: number };
type Draft = Build & { base: number };
type Status = "idle" | "saving" | "saved" | "offline" | "conflict" | "storage" | "blocked";
type Reply = {revision: number; conflict?: false} | (Version & {conflict:true});
type Sender = (scope: string, draft: Draft) => Promise<Reply>;
let sender: Sender | undefined;
const queues = new Map<string, Queue>();
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function worldIds(scope: string) {
  if (UUID.test(scope)) return { actor: scope, owner: scope };
  const [kind, owner, actor, extra] = scope.split(":");
  return kind === "visit" && !extra && UUID.test(owner) && UUID.test(actor) ? {actor,owner} : null;
}

class Queue {
  key: string;
  draft?: Draft;
  revision = 0;
  conflict?: Version;
  backup?: Build;
  status: Status = "idle";
  durable = true;
  busy = false;
  retry = 0;
  timer?: ReturnType<typeof setTimeout>;
  listeners = new Set<() => void>();
  readonly scope: string;
  /** A visitor's edits to a friend's world. They never outlive the visit that made them. */
  readonly visit: boolean;
  constructor(scope: string) {
    this.scope = scope;
    this.visit = scope.startsWith("visit:");
    this.key = "reliq:autosave:1:" + scope;
    try {
      const record = JSON.parse(localStorage.getItem(this.key) || "{}");
      // A visitor's unsent edits from an earlier visit are stale: the friend's
      // real world must win when the next visit loads it.
      this.draft = this.visit ? undefined : record.draft;
      this.revision = record.revision ?? 0;
      this.backup = record.backup;
    } catch { this.durable = false; }
  }
  notify(status: Status) {
    this.status = status;
    // Some scene edits originate in React state updaters. Notify after the edit.
    queueMicrotask(() => this.listeners.forEach(fn => fn()));
  }
  persist() {
    const {revision, draft, backup} = this;
    try {
      localStorage.setItem(this.key, JSON.stringify({revision, draft, backup}));
      this.durable = true;
    } catch { this.durable = false; }
  }
  accept(revision: number) {
    if (this.draft || this.busy || !Number.isInteger(revision) || revision < this.revision) return false;
    this.revision = revision;
    this.persist();
    return true;
  }
  edit(build: Build) {
    this.draft = {placements:build.placements, groundTiles:build.groundTiles, base:this.revision};
    this.persist();
    if (this.conflict) return;
    this.notify(!this.durable ? "storage" : navigator.onLine === false || this.retry ? "offline" : "saving");
    // Leading deadline: continuous painting cannot keep pushing the save back.
    this.schedule(450);
  }
  schedule(ms: number) {
    if (this.timer !== undefined || this.busy || !this.draft || this.conflict) return;
    this.timer = setTimeout(() => void this.flush(), ms);
  }
  async flush() {
    clearTimeout(this.timer);
    this.timer = undefined;
    const sent = this.draft;
    if (!sent || this.busy || this.conflict || !sender) return;
    if (navigator.onLine === false) { this.notify(this.durable ? "offline" : "storage"); return; }
    this.busy = true;
    this.notify(this.durable ? "saving" : "storage");
    try {
      const reply = await sender(this.scope,sent);
      if (!Number.isInteger(reply?.revision) || (!reply.conflict && reply.revision <= sent.base)) throw Error("Missing acknowledgement");
      if (reply.conflict) {
        this.conflict = reply;
        this.notify("conflict");
        return;
      }
      this.retry = 0;
      this.revision = reply.revision;
      if (this.draft === sent) this.draft = undefined;
      else if (this.draft) this.draft.base = this.revision;
      this.persist();
      if (!this.draft) this.notify("saved");
      saved.forEach(fn => fn(this.scope));
    } catch (error) {
      const code = (error as {code?:string})?.code;
      if (code === "42501" || code === "22023") {
        // Refused for good. A visitor's refused edits are dropped (the visit
        // ended, or building was switched off), so they can never stand in for
        // the friend's world later. The owner's own draft is kept.
        if (this.visit) this.discard();
        this.notify("blocked");
        return;
      }
      this.retry = Math.min(30000, this.retry * 2 || 1000);
      this.notify(this.durable ? "offline" : "storage");
    } finally {
      this.busy = false;
      if (this.status !== "blocked") this.schedule(this.retry || 50);
    }
  }
  /** Forgets unsent edits (and any version choice) without sending them. */
  discard() {
    clearTimeout(this.timer);
    this.timer = undefined;
    this.draft = undefined;
    this.conflict = undefined;
    this.persist();
  }
  /** Sends what is waiting and resolves once nothing is in flight (or after `ms`). */
  async settle(ms: number) {
    const deadline = Date.now() + ms;
    while ((this.busy || this.draft) && !this.conflict && this.status !== "blocked" && Date.now() < deadline) {
      if (!this.busy) await this.flush();
      if (this.busy || this.draft) await new Promise(resolve => setTimeout(resolve, 100));
    }
  }
  choose(local: boolean, apply: (build: Build) => void) {
    if (!this.conflict || !this.draft) return;
    const remote = this.conflict, previous = this.draft;
    this.revision = remote.revision;
    this.conflict = undefined;
    this.backup = local ? remote : previous;
    if (local) this.edit(previous);
    else {
      this.draft = undefined;
      this.persist();
      apply(remote);
      this.notify("saved");
    }
  }
  restore(current: Build, apply: (build: Build) => void) {
    if (!this.backup || this.draft || this.busy) return;
    const copy = this.backup;
    this.backup = current;
    this.edit(copy);
    apply(copy);
  }
}
export function worldQueue(scope: string) {
  if (typeof window === "undefined" || !worldIds(scope)) return;
  let queue = queues.get(scope);
  if (!queue) { queue = new Queue(scope); queues.set(scope,queue); }
  return queue;
}
export function connectWorldSender(fn: Sender) { sender = fn; }
const saved = new Set<(scope:string)=>void>();
export function onWorldSaved(fn: (scope:string)=>void) {
  saved.add(fn);
  return () => { saved.delete(fn); };
}
/**
 * Leaving a friend's world: waits for an edit already being sent (up to `ms`),
 * then drops anything that could not be sent, so it never replaces the friend's
 * world on a later visit.
 */
export async function leaveVisitWorld(scope: string, ms = 4000) {
  const queue = worldQueue(scope);
  if (!queue?.visit) return;
  await queue.settle(ms);
  if (!queue.busy) queue.discard();
}
/** Starting a visit: edits left from an earlier visit in this tab are stale. */
export function startVisitWorld(scope: string) {
  const queue = worldQueue(scope);
  if (queue?.visit && !queue.busy) queue.discard();
}
export function flushWorldLayoutSaves() { queues.forEach(queue => void queue.flush()); }
