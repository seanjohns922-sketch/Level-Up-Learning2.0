import { notFound } from "next/navigation";
import { Suspense } from "react";
import BrainBreaksPreview from "./BrainBreaksPreview";

/** Review page for the brain breaks: every break for juniors and seniors in every realm. Nothing is saved. Not served on the production deployment. */
export default function Page() {
  if (process.env.VERCEL_ENV === "production") notFound();
  return (
    <Suspense fallback={null}>
      <BrainBreaksPreview />
    </Suspense>
  );
}
