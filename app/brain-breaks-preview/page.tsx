import { Suspense } from "react";
import BrainBreaksPreview from "./BrainBreaksPreview";

/** Mockup review (brain breaks, 6 Dec 2026): the new junior and senior sets beside today's. Nothing is saved. */
export default function Page() {
  return (
    <Suspense fallback={null}>
      <BrainBreaksPreview />
    </Suspense>
  );
}
