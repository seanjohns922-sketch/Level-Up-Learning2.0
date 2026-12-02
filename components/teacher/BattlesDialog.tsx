"use client";
// Teachers choose which students can battle friends: the whole class or the students they tick.
// Each student has one battle switch, shared with their parent: whoever changes it last wins.
import { Swords, X } from "lucide-react";
import { useState } from "react";
import { setStudentsBattles } from "@/lib/battles";

type Student = { id: string; display_name: string; battles_enabled?: boolean | null };

export const battlesOn = (student: Student) => student.battles_enabled !== false;

export function BattlesDialog({ className, students, onClose, onSaved }: { className: string; students: readonly Student[]; onClose: () => void; onSaved: (on: ReadonlySet<string>, message: string) => void }) {
  const [picked, setPicked] = useState<ReadonlySet<string>>(() => new Set(students.filter(battlesOn).map((student) => student.id)));
  const [busy, setBusy] = useState(false);
  const everyone = picked.size === students.length;
  const turnOn = students.filter((student) => picked.has(student.id) && !battlesOn(student)).map((student) => student.id);
  const turnOff = students.filter((student) => !picked.has(student.id) && battlesOn(student)).map((student) => student.id);
  const toggle = (id: string) => setPicked((current) => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  const save = async () => {
    setBusy(true);
    // What is saved so far, so a failed second call still shows the first call's change.
    let saved: ReadonlySet<string> = new Set(students.filter(battlesOn).map((student) => student.id));
    try {
      if (turnOn.length) {
        await setStudentsBattles(turnOn, true);
        saved = new Set([...saved, ...turnOn]);
      }
      if (turnOff.length) {
        await setStudentsBattles(turnOff, false);
        saved = new Set([...saved].filter((id) => !turnOff.includes(id)));
      }
      onSaved(saved, `Battles are on for ${saved.size} of ${students.length} students.`);
    } catch (error) {
      onSaved(saved, `Battles couldn't be saved: ${error instanceof Error ? error.message : (error as { message?: string })?.message ?? "please try again"}`);
    }
    setBusy(false);
    onClose();
  };
  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-[#121314]/45 p-4" role="dialog" aria-modal="true" aria-labelledby="battles-title" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="flex max-h-[85dvh] w-full max-w-md flex-col rounded-2xl border border-[#E3E5E0] bg-white p-6 shadow-[0_24px_70px_-24px_rgba(15,23,42,0.55)]">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="battles-title" className="flex items-center gap-2 text-xl font-black text-[#121314]"><Swords className="h-5 w-5" aria-hidden="true" />Friend battles</h2>
            <p className="mt-1 text-sm text-[#5A5E63]">Ticked students can battle their friends. Parents can change this at home too, and the latest change wins.</p>
          </div>
          <button type="button" onClick={onClose} className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-[#E3E5E0] text-[#5A5E63] hover:bg-[#FAFBF8]" aria-label="Close"><X className="h-5 w-5" /></button>
        </div>
        <div className="mt-5 flex items-center justify-between gap-3 border-b border-[#EDEEE9] pb-3">
          <p className="text-sm font-bold text-[#121314]">{className} · {picked.size} of {students.length} on</p>
          <button type="button" onClick={() => setPicked(everyone ? new Set() : new Set(students.map((student) => student.id)))} className="text-sm font-bold text-[#3D6600] hover:underline">{everyone ? "Clear all" : "Whole class"}</button>
        </div>
        <ul className="mt-2 min-h-0 flex-1 overflow-y-auto">
          {students.map((student) => (
            <li key={student.id}>
              <label className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2 hover:bg-[#F1F2EE]">
                <input type="checkbox" checked={picked.has(student.id)} onChange={() => toggle(student.id)} className="h-4 w-4 accent-[#121314]" />
                <span className="text-sm font-semibold text-[#121314]">{student.display_name}</span>
              </label>
            </li>
          ))}
        </ul>
        <button type="button" disabled={busy || (turnOn.length === 0 && turnOff.length === 0)} onClick={() => void save()} className="mt-4 min-h-12 rounded-xl bg-[#83E300] font-black uppercase tracking-wide text-[#121314] disabled:opacity-50">
          Save
        </button>
      </div>
    </div>
  );
}
