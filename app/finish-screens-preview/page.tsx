import { notFound } from "next/navigation";
import { Suspense } from "react";
import FinishScreensPreview from "./FinishScreensPreview";

/**
 * Review page for the finish screens (6 Dec 2026): every end-of-activity screen, today vs new, in every
 * realm. Fixture props only: nothing is saved. Not served on the production deployment.
 */
export default function Page() {
  if (process.env.VERCEL_ENV === "production") notFound();
  return (
    <Suspense fallback={null}>
      <FinishScreensPreview />
    </Suspense>
  );
}
