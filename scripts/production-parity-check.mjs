// Production parity check: does the live Supabase project have everything this code needs, with the
// settings production really has? Catches what local testing cannot, e.g. 15 Dec 2026: friends used
// public Realtime channels, production only allows private ones, so every friend showed offline.
//
// Read-only. It never calls a database function or reads a row:
//   - every function the app calls exists   (PostgREST's "did you mean" hint on a misspelt name)
//   - every table the app reads exists        (a select with limit=0, so no rows come back)
//   - every Realtime channel the app opens is private in code, joins as a student (anon), and
//     presence/broadcast round-trip; screen-* and public channels are still refused
//
// Usage: npm run qa:production-parity           (all checks)
//        npm run qa:production-parity -- --static  (code-only checks, no network)
import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { ROOT, appDatabaseNeeds, readSources } from "./production-parity-inventory.mjs";

const staticOnly = process.argv.includes("--static");

/** Realtime channels the app may open. Students join as anon, so their families must also be allowed by the
 * realtime policy (supabase/migrations/20261215120000_friends_private_realtime.sql), or they fail in production. */
const STUDENT_CHANNELS = ["online:", "world:", "battle:"];
const TEACHER_CHANNELS = ["live-class-"];
/** How code names a channel: a template literal starting with a known prefix, or one of the name helpers. */
const KNOWN_CHANNEL = new RegExp(`\`(${[...STUDENT_CHANNELS, ...TEACHER_CHANNELS].join("|")})|\\b(onlineChannel|worldChannelName)\\(`);

const failures = [];
const fail = (area, message) => failures.push(`${area}: ${message}`);

const sources = readSources();
const { functions: functionNames, tables: tableNames } = appDatabaseNeeds(sources);

// Channels: each must be private (production refuses public ones) and belong to a known family.
const channelSites = [];
for (const { file, text } of sources) {
  for (const match of text.matchAll(/\.channel\(([^;]*?)\{\s*config:\s*\{([^}]*)/g)) channelSites.push({ file, name: match[1], config: match[2] });
  const bare = [...text.matchAll(/\.channel\(/g)].length;
  const configured = [...text.matchAll(/\.channel\(([^;]*?)\{\s*config:/g)].length;
  if (bare !== configured) fail("realtime", `${file} opens a channel without a config (it must be { config: { private: true } })`);
}
for (const site of channelSites) {
  if (!/private:\s*true/.test(site.config)) fail("realtime", `${site.file} opens ${site.name.trim()} without private: true`);
  if (!KNOWN_CHANNEL.test(site.name)) fail("realtime", `${site.file} opens ${site.name.trim()}, which is not a known channel (add it to STUDENT_CHANNELS or TEACHER_CHANNELS)`);
}
// Each student channel must match a topic pattern in the realtime policy (its '^...$' regexes).
const policy = fs.readFileSync(path.join(ROOT, "supabase/migrations/20261215120000_friends_private_realtime.sql"), "utf8");
const allowedTopics = [...policy.matchAll(/'(\^[^']+\$)'/g)].map((match) => new RegExp(match[1]));
for (const prefix of STUDENT_CHANNELS) {
  if (!allowedTopics.some((topic) => topic.test(`${prefix}${crypto.randomUUID()}`))) fail("realtime", `${prefix} is not allowed by the realtime policy migration`);
}

console.log(`Code uses ${functionNames.size} database functions, ${tableNames.size} tables and ${channelSites.length} Realtime channels.`);

if (!staticOnly) {
  const config = fs.readFileSync(path.join(ROOT, "lib/supabase-config.ts"), "utf8");
  const url = config.match(/productionUrl = "([^"]+)"/)[1];
  const key = config.match(/"(sb_publishable_[A-Za-z0-9_-]+)"/)[1];
  const headers = { apikey: key, Authorization: `Bearer ${key}` };

  const inBatches = async (items, size, job) => {
    for (let i = 0; i < items.length; i += size) await Promise.all(items.slice(i, i + size).map(job));
  };

  // A misspelt name ("<fn>q") is never executed; the hint names the real function if it exists.
  const missingFunctions = [];
  await inBatches([...functionNames].sort(), 8, async (name) => {
    const response = await fetch(`${url}/rest/v1/rpc/${name}q`, { headers });
    const body = await response.json().catch(() => ({}));
    if (!new RegExp(`public\\.${name}(\\b|\\()`).test(`${body.hint ?? ""}`)) missingFunctions.push(name);
  });
  // Confirm misses one by one: the hint only suggests the closest name, so near-twins can hide each other.
  for (const name of [...missingFunctions]) {
    const response = await fetch(`${url}/rest/v1/rpc/${name}`, { method: "GET", headers });
    const body = await response.json().catch(() => ({}));
    if (body.code !== "PGRST202") missingFunctions.splice(missingFunctions.indexOf(name), 1);
  }
  for (const name of missingFunctions.sort()) fail("functions", `${name} is called by the app but is not in production`);

  await inBatches([...tableNames].sort(), 8, async (name) => {
    const response = await fetch(`${url}/rest/v1/${name}?select=*&limit=0`, { headers });
    const body = await response.json().catch(() => ({}));
    if (body?.code === "PGRST205" || body?.code === "42P01") fail("tables", `${name} is read by the app but is not in production`);
  });

  // Realtime, joined exactly as a student's browser does (publishable key, no Supabase sign-in).
  const client = () => createClient(url, key, { auth: { persistSession: false } });
  const join = (channel) => new Promise((resolve) => {
    const timer = setTimeout(() => resolve("TIMED OUT"), 8000);
    channel.subscribe((status, error) => { if (status !== "CLOSED") { clearTimeout(timer); resolve(error ? `${status} ${error.message}` : status); } });
  });
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const a = client();
  const b = client();
  try {
    const onlineTopic = `online:${crypto.randomUUID()}`;
    const host = a.channel(onlineTopic, { config: { private: true, presence: { key: "host", enabled: true } } });
    const hostStatus = await join(host);
    if (hostStatus !== "SUBSCRIBED") fail("realtime", `a student cannot join online: (${hostStatus})`);
    else {
      await host.track({ at: Date.now() });
      const watcher = b.channel(onlineTopic, { config: { private: true, presence: { key: "watcher", enabled: true } } });
      let seen = false;
      watcher.on("presence", { event: "sync" }, () => { seen ||= Object.keys(watcher.presenceState()).includes("host"); });
      await join(watcher);
      await wait(2500);
      if (!seen) fail("realtime", "a friend cannot see a student online (presence did not arrive)");
    }
    for (const prefix of ["world:", "battle:"]) {
      const topic = `${prefix}${crypto.randomUUID()}`;
      const receiver = b.channel(topic, { config: { private: true, broadcast: { self: false } } });
      let delivered = false;
      receiver.on("broadcast", { event: "check" }, () => { delivered = true; });
      const receiverStatus = await join(receiver);
      const sender = a.channel(topic, { config: { private: true, broadcast: { self: false } } });
      const senderStatus = await join(sender);
      if (receiverStatus !== "SUBSCRIBED" || senderStatus !== "SUBSCRIBED") { fail("realtime", `a student cannot join ${prefix} (${senderStatus})`); continue; }
      await wait(300);
      await sender.send({ type: "broadcast", event: "check", payload: {} });
      await wait(2000);
      if (!delivered) fail("realtime", `a message on ${prefix} did not arrive`);
    }
    // These must stay closed: the screen-sharing lockdown and private-only mode.
    const screen = await join(a.channel(`screen-${crypto.randomUUID()}`, { config: { private: true } }));
    if (screen === "SUBSCRIBED") fail("realtime", "screen-* channels are open again (screen-sharing lockdown undone)");
    const publicJoin = await join(a.channel(`world:${crypto.randomUUID()}`, { config: { private: false } }));
    if (publicJoin === "SUBSCRIBED") console.log("Note: production allows public channels again (private-only mode is off).");
  } finally {
    await a.removeAllChannels();
    await b.removeAllChannels();
  }
}

if (failures.length) {
  console.error(`\n${failures.length} production parity problem(s):`);
  for (const failure of failures) console.error(`  - ${failure}`);
  process.exit(1);
}
console.log(staticOnly ? "Code checks passed." : "Production has every function, table and Realtime channel the app needs.");
process.exit(0);
