"use client";

import World3DUnavailable from "@/components/world3d/World3DUnavailable";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useDemoPreviewMode } from "@/lib/demo-mode";
import { getActiveStudentProfile } from "@/lib/studentIdentity";
import { resolveRealm3DAccess } from "@/lib/world3d/access";
import { restoreCanonicalWorldState } from "@/lib/world3d/canonical-bootstrap";
import { StudentRestoreSupersededError } from "@/lib/student-progress-sync";
import { fetchPendingStudentDiagnostic } from "@/lib/whole-maths-diagnostic-client";
import { isDiagnosticHandoffPaused } from "@/lib/diagnostic-handoff";

const CentralWorld = dynamic(() => import("@/components/world3d/CentralWorld"), {
  ssr: false,
  loading: () => <div className="grid min-h-screen place-items-center bg-[#263225] font-bold text-amber-100">Entering RELIQ World...</div>,
});

export default function CentralWorld3DEntry({ teacherPreview = false }: { teacherPreview?: boolean }) {
  const router = useRouter();
  const storedPreview = useDemoPreviewMode();
  const [{ access, signedIn }] = useState(() => {
    const profile = getActiveStudentProfile();
    return { access: resolveRealm3DAccess({ realmId: "number", classId: profile?.classId, studentId: profile?.studentId }), signedIn: Boolean(profile?.studentId) };
  });
  // ?teacher_preview=1 never skips a signed-in student's restore (useDemoPreviewMode allows the demo scope).
  const preview = storedPreview || (teacherPreview && !signedIn);
  const [status, setStatus] = useState<"loading" | "ready" | "error">(preview || !access.canExplore3D ? "ready" : "loading");

  useEffect(() => {
    if (preview || !access.canExplore3D) return;
    const profile = getActiveStudentProfile();
    if (!profile?.studentId) {
      router.replace("/login");
      return;
    }
    let cancelled = false;
    const restore = async () => {
      try {
        const pendingDiagnostic = await fetchPendingStudentDiagnostic(profile.studentId);
        if (cancelled) return;
        if (pendingDiagnostic && !isDiagnosticHandoffPaused(pendingDiagnostic.sitting_id)) {
          router.replace("/diagnostic");
          return;
        }
        // Download/parse the scene while canonical progress restores. Importing
        // does not mount it: the existing diagnostic/access/restore gates still apply.
        void import("@/components/world3d/CentralWorld").catch(() => {
          // Speculative loading must not break progress restoration; next/dynamic
          // remains responsible for loading/rendering the scene when it is needed.
        });
        const restored = await restoreCanonicalWorldState(profile.studentId);
        if (cancelled) return;
        if (!restored.get("number")?.progress) {
          router.replace("/home");
          return;
        }
        setStatus("ready");
      } catch (error) {
        if (cancelled || error instanceof StudentRestoreSupersededError) return;
        console.warn("[CentralWorld3D] Canonical restore failed", error);
        setStatus("error");
      }
    };
    void restore();
    const onFocus = () => { void restore(); };
    window.addEventListener("focus", onFocus);
    return () => { cancelled = true; window.removeEventListener("focus", onFocus); };
  }, [access.canExplore3D, preview, router]);

  if (!access.canExplore3D && !preview) {
    return <World3DUnavailable place="RELIQ World" reason={access.reason} background="#263225" />;
  }
  if (status === "loading") return <div className="grid min-h-screen place-items-center bg-[#263225] font-bold text-amber-100">Restoring your journey...</div>;
  if (status === "error") return <World3DUnavailable place="RELIQ World" reason={access.reason} background="#263225" />;
  return <CentralWorld />;
}
