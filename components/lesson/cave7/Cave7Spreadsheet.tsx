'use client';
import {useState} from 'react';
import {getRealmTheme} from '@/lib/useRealmTheme';
import type {Cave7Visual} from '@/data/activities/cave7/shared';

type Sheet = Extract<Cave7Visual, {kind: 'sheet'}>;
const product = (values: number[]) => Math.round(values.reduce((p, v) => p * v, 1) * 1000) / 1000;

/** Read-aloud for the spreadsheet as it starts: its cells, which ones can be changed, and the output. */
export function cave7SheetSpeech(v: Sheet) {
  return `${v.title}. ${v.inputs.map((c) => `${c.label}: ${c.value}${c.editable ? ', you can change this cell' : ''}`).join('. ')}. ${v.output}: ${product(v.inputs.map((c) => c.value))}. ${v.caption}`;
}

/**
 * A one-row spreadsheet (Pattern Peaks Week 11, AC9M7A06 digital tools): the student changes an input cell and the
 * output cell recalculates. It is a tool, not an answer box; the question's typed answer is what is marked.
 */
export default function Cave7Spreadsheet({visual: v, realm}: {visual: Sheet; realm: string}) {
  const t = getRealmTheme(realm);
  const [cells, setCells] = useState(() => v.inputs.map((c) => String(c.value)));
  const values = cells.map((s, i) => (s.trim() === '' || !Number.isFinite(Number(s)) ? v.inputs[i].value : Number(s)));
  const ready = cells.every((s) => s.trim() !== '' && Number.isFinite(Number(s)));
  return <div data-cave7-sheet>
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-center text-lg">
        <thead><tr>{v.inputs.map((c) => <th key={c.label} className="border border-slate-300 bg-slate-100 p-2 font-bold">{c.label}</th>)}<th className="border border-slate-300 bg-slate-100 p-2 font-bold">{v.output}</th></tr></thead>
        <tbody><tr>
          {v.inputs.map((c, i) => <td key={c.label} className="border border-slate-300 p-1.5">
            {c.editable
              ? <input aria-label={`Change ${c.label}`} inputMode="decimal" value={cells[i]} onChange={(e) => setCells((xs) => xs.map((x, j) => (j === i ? e.target.value : x)))} className="min-h-12 w-full min-w-16 rounded-lg border-2 bg-sky-50 p-2 text-center text-xl font-bold outline-offset-2" style={{borderColor: '#0284c7', outlineColor: t.ctaFrom}} />
              : <span className="text-xl font-bold">{c.value}</span>}
          </td>)}
          <td className="border border-slate-300 bg-amber-50 p-2 text-xl font-black" aria-live="polite">{ready ? product(values) : '…'}</td>
        </tr></tbody>
      </table>
    </div>
    <p className="mt-2 text-center">{v.caption}</p>
  </div>;
}
