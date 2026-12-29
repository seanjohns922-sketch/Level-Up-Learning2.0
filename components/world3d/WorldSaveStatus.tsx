"use client";

import { useEffect, useState } from "react";
import { CloudCheck, CloudOff, LoaderCircle } from "lucide-react";
import { worldQueue, type Build } from "@/lib/world3d/world-autosave";

export function WorldSaveStatus({ scope, current, apply }: {
  scope: string; current: Build; apply: (build: Build) => void;
}) {
  const queue = worldQueue(scope);
  const [, redraw] = useState(0);
  const [quiet, setQuiet] = useState(true);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!queue) return;
    let timer: ReturnType<typeof setTimeout>;
    const update = () => {
      clearTimeout(timer);
      redraw(i => i + 1);
      setQuiet(queue.status === "idle");
      if (queue.status === "saved") timer = setTimeout(() => setQuiet(true), 2000);
    };
    queue.listeners.add(update);
    update();
    void queue.flush();
    return () => { queue.listeners.delete(update); clearTimeout(timer); void queue.flush(); };
  }, [queue]);
  if (!queue) return null;
  const {status, backup, conflict} = queue;
  if (conflict) return (
    <div className="fixed inset-0 z-[200] grid place-items-center bg-black/50 p-4">
      <section role="dialog" aria-modal="true" aria-label="Choose your build" className="w-full max-w-sm rounded-3xl bg-slate-900 p-6 text-white shadow-xl">
        <h2 className="text-xl font-black">Two versions of this world</h2>
        <p className="my-4">Another build was saved too. Which one should we use?</p>
        <button type="button" className="w-full rounded-xl bg-lime-400 p-3 font-bold text-black" onClick={() => queue.choose(true,apply)}>Keep my build</button>
        <button type="button" className="mt-2 w-full rounded-xl bg-slate-700 p-3 font-bold" onClick={() => queue.choose(false,apply)}>Use the other build</button>
      </section>
    </div>
  );
  const waiting = status === "storage" || status === "offline" || status === "blocked";
  const Icon = waiting ? CloudOff : status === "saving" ? LoaderCircle : CloudCheck;
  if (quiet && !backup && !open) return null;
  return (
    <div className="fixed right-4 z-[90] grid justify-items-end gap-2 text-white" style={{top:"calc(env(safe-area-inset-top) + 5rem)"}}>
      <button type="button" aria-label="World save status" aria-expanded={open} onClick={() => setOpen(!open)}
        className="flex min-h-11 items-center gap-2 rounded-full bg-slate-900/95 px-4 text-sm font-bold shadow-lg">
        <Icon size={18} className={waiting ? "text-amber-300" : status === "saving" ? "animate-spin" : "text-emerald-300"} />
        <span role="status">{quiet ? "" : status === "saving" ? "Saving…" : status === "offline" ? "Saved on this device" :
          status === "blocked" ? "Couldn’t sync" : status === "storage" ? "Keep this window open" : "World saved"}</span>
      </button>
      {open && <div className="max-w-64 rounded-2xl bg-slate-900 p-4 text-sm">
        {waiting ? <><p>{status === "storage" ? "Device storage is full." : status === "blocked" ? "Check your access or world size." : "We’ll retry automatically."}</p>
          <button type="button" className="mt-2 min-h-11 underline" onClick={() => void queue.flush()}>Try again</button></> :
          <p>{queue.draft ? "You can keep building." : "Your build is saved."}</p>}
        {backup && !queue.draft && <button type="button" className="mt-2 min-h-11 underline" onClick={() => { queue.restore(current,apply); setOpen(false); }}>Restore other build</button>}
      </div>}
    </div>
  );
}
