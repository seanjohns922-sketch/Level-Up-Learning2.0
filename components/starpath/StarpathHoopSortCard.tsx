"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import SortHoops from "@/components/drag/SortHoops";
import { movePlacement } from "@/lib/sort-placement";
import { ShapeVisual, TaskHeading } from "@/components/starpath/StarpathShapeTaskCard";
import { sortShapeName } from "@/data/activities/starpath/level1/week2Lessons";
import type { PracticeTask } from "@/data/activities/year1/practice-task";

type Task = Extract<PracticeTask, { kind: "starpathHoopSort" }>;

/**
 * Level 1 shape sorting in hoops (Statistica's sorting hoops, L1-18). "choose": pick a rule, then sort
 * by it. "resort": sort by the first rule, Check, then sort the same shapes by the second. A wrong
 * Check records where each shape went.
 */
export default function StarpathHoopSortCard({ task, onCorrect, onWrong }: { task: Task; onCorrect: (response?: string) => void; onWrong: (answer?: string) => void }) {
  const [ruleIndex, setRuleIndex] = useState<number | null>(task.mode === "resort" ? 0 : null);
  const [placement, setPlacement] = useState<Record<string, string>>({});
  const [settled, setSettled] = useState(false);
  const rule = ruleIndex === null ? null : task.rules[ruleIndex]!;
  const items = task.shapes.map((shape) => ({ ...shape, label: sortShapeName(shape.shape) }));
  const left = task.shapes.length - Object.keys(placement).length;

  function check() {
    if (!rule || settled || left) return;
    if (!task.shapes.every((shape) => placement[shape.id] === rule.groupOf[shape.id])) {
      setSettled(true);
      onWrong(rule.hoops.map((hoop) => `${hoop.label}: ${items.filter((item) => placement[item.id] === hoop.id).map((item) => item.label).join(", ")}`).join(". "));
      return;
    }
    if (task.mode === "resort" && ruleIndex === 0) {
      setRuleIndex(1);
      setPlacement({});
      return;
    }
    setSettled(true);
    onCorrect(JSON.stringify(placement));
  }

  return (
    <div className="space-y-4">
      <TaskHeading prompt={task.prompt} speech={task.speakText} />
      {rule === null ? (
        <div className="mx-auto grid max-w-2xl gap-3 sm:grid-cols-2">
          {task.rules.map((option, index) => (
            <button key={option.id} type="button" onClick={() => setRuleIndex(index)}
              className="min-h-[64px] rounded-2xl border-2 border-b-[6px] border-[#a5b4fc] bg-white px-4 text-lg font-black text-[#312e81] active:translate-y-[3px]">
              {option.label}
            </button>
          ))}
        </div>
      ) : (
        <>
          <p className="text-center text-lg font-black text-[#312e81]">
            {task.mode === "resort" && ruleIndex === 1 ? "Now sort the same shapes another way: " : "Sort "}{rule.label.toLowerCase()}
          </p>
          <SortHoops key={rule.id} items={items} hoops={rule.hoops} placement={placement} locked={settled} trayLabel="Shapes"
            onPlace={(id, hoop) => setPlacement((current) => movePlacement(current, id, hoop))}
            renderItem={(item) => <><ShapeVisual shape={item.shape} colour={item.colour} className="h-14 w-14" /><span className="text-sm font-black capitalize text-[#312e81]">{item.label}</span></>} />
          <div className="flex flex-wrap items-center justify-center gap-3">
            <span className="text-sm font-bold text-[#4338ca]">{left ? "Drag each shape into its hoop, or tap a shape and then a hoop." : "Every shape has a hoop. Check your sorting."}</span>
            <button type="button" onClick={check} disabled={settled || left > 0} className="flex h-12 items-center gap-2 rounded-xl bg-[#059669] px-7 font-black text-white shadow-md disabled:opacity-40"><Check className="h-5 w-5" /> Check</button>
          </div>
        </>
      )}
    </div>
  );
}
