"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { hasJunior, REALMS } from "./screens/realmFixtures";
import { SCREENS, type PreviewOptions } from "./screens";

type OptionKey = "screen" | "v" | "band" | "result" | "realm";

/**
 * Review switcher for the finish-screen mockups. `?screen=…&v=today|new&band=junior|senior&result=pass|notyet`;
 * `&bare=1` hides the switcher for screenshots. Fixture props only: nothing is saved and no progress changes.
 */
export default function FinishScreensPreview() {
  const router = useRouter();
  const params = useSearchParams();
  const [run, setRun] = useState(0);
  const options: PreviewOptions = {
    screen: params.get("screen") ?? SCREENS[0].id,
    v: params.get("v") === "today" ? "today" : "new",
    // Pattern Peaks and Chance Hollow start at Level 3: they have no junior screens.
    band: params.get("band") === "junior" && hasJunior(params.get("realm") ?? "number") ? "junior" : "senior",
    result: params.get("result") === "notyet" ? "notyet" : "pass",
    realm: params.get("realm") ?? "number",
  };
  const bare = params.get("bare") === "1";
  const screen = SCREENS.find((candidate) => candidate.id === options.screen) ?? SCREENS[0];

  const set = useMemo(() => (key: OptionKey, value: string) => {
    const next = new URLSearchParams(params.toString());
    next.set(key, value);
    router.replace(`/finish-screens-preview?${next.toString()}`);
    setRun((n) => n + 1);
  }, [params, router]);

  return (
    <div className="min-h-dvh bg-[#07040f]">
      <screen.Render key={`${screen.id}-${options.v}-${options.band}-${options.result}-${options.realm}-${run}`} {...options} replay={() => setRun((n) => n + 1)} />
      {bare ? null : (
        <nav className="fixed bottom-3 left-3 z-[10050] flex max-w-[calc(100vw-180px)] flex-wrap items-center gap-1.5 rounded-2xl border border-white/15 bg-black/80 p-2 text-xs font-bold text-white shadow-2xl">
          <select value={screen.id} onChange={(event) => set("screen", event.target.value)} className="rounded-lg bg-white/10 px-2 py-1.5">
            {SCREENS.map((candidate) => <option key={candidate.id} value={candidate.id} className="bg-black">{candidate.label}</option>)}
          </select>
          {([["v", ["today", "new"]], ["band", ["junior", "senior"]], ["result", ["pass", "notyet"]]] as const).map(([key, values]) => (
            <span key={key} className="flex overflow-hidden rounded-lg border border-white/15">
              {values.map((value) => (
                <button key={value} type="button" onClick={() => set(key, value)} disabled={value === "junior" && !hasJunior(options.realm)} title={value === "junior" && !hasJunior(options.realm) ? "This realm starts at Level 3" : undefined} className={`px-2.5 py-1.5 disabled:opacity-30 ${options[key] === value ? "bg-violet-500 text-white" : "text-white/70"}`}>
                  {value === "notyet" ? "not yet" : value}
                </button>
              ))}
            </span>
          ))}
          <select value={options.realm} onChange={(event) => set("realm", event.target.value)} className="rounded-lg bg-white/10 px-2 py-1.5">
            {REALMS.map((realm) => <option key={realm.id} value={realm.id} className="bg-black">{realm.name}</option>)}
          </select>
          <button type="button" onClick={() => setRun((n) => n + 1)} className="rounded-lg bg-white/10 px-2.5 py-1.5">Replay</button>
        </nav>
      )}
    </div>
  );
}
