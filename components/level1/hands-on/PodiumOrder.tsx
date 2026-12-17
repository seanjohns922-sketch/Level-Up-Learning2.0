"use client";

import { useState } from "react";
import { DragCheckButton, DragHintBar, DragSecondaryButton } from "@/components/drag/DragTaskKit";
import PodiumBoard from "@/components/ground/hands-on/PodiumBoard";

/** Put three numbers in order on the podium, then check the order built. */
export default function PodiumOrder({ numbers, descending, onCheck }: { numbers: number[]; descending: boolean; onCheck: (order: number[]) => void }) {
  const [steps, setSteps] = useState<Array<number | null>>(() => numbers.map(() => null));
  const full = steps.every((value) => value !== null);
  return (
    <div className="flex flex-col gap-3">
      <PodiumBoard
        tray={numbers}
        steps={steps}
        descending={descending}
        onPlace={(value, step) => setSteps(steps.map((current, i) => (i === step ? value : current)))}
        onLift={(step) => setSteps(steps.map((current, i) => (i === step ? null : current)))}
      />
      <DragHintBar actions={<>
        <DragSecondaryButton onClick={() => setSteps(numbers.map(() => null))} disabled={steps.every((value) => value === null)}>Start again</DragSecondaryButton>
        <DragCheckButton onClick={() => onCheck(steps as number[])} disabled={!full} />
      </>}>
        Drag each number onto a step, or tap it to fill the next step.
      </DragHintBar>
    </div>
  );
}
