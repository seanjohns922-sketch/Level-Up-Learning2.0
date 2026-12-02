"use client";

import { FullscreenToggle } from "@/components/FullscreenToggle";
import { getProgramWeekCount } from "@/lib/program-weeks";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, X, KeyRound, Brain, Building2, ChevronDown, ClipboardList, Copy, Download, Footprints, Printer, Lock, LockOpen, SquareCheck, UserPlus, Users, type LucideIcon } from "lucide-react";
import { SupportLink } from "@/components/adult/SupportLink";
import { SendRexDialog } from "@/components/teacher/SendRexDialog";
import { BattlesDialog, battlesOn } from "@/components/teacher/BattlesDialog";
import { setClassFriends } from "@/lib/friends";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { useAuthGuard } from "@/lib/useAuthGuard";
import CurriculumExplorer from "@/components/teacher/CurriculumExplorer";
import LiveClassPanel from "@/components/teacher/LiveClassPanel";
import StrandStudentsPanel from "@/components/teacher/StrandStudentsPanel";
import PlacementManager from "@/components/teacher/PlacementManager";
import { classScopeFilter, schoolAdminSchoolIds } from "@/lib/teacher-class-scope";
import WholeMathsDiagnosticPanel from "@/components/teacher/WholeMathsDiagnosticPanel";
import { fetchRealmCompatProgressForClass } from "@/lib/realm-progress-compat";
import {
  BRAIN_BREAK_FREQUENCIES,
  BRAIN_BREAK_FREQUENCY_LABEL,
  isBrainBreakFrequency,
  type BrainBreakFrequency,
} from "@/lib/brain-break-settings";
import { formatAccuracy } from "@/lib/learning-score";
import {
  getRealmDefinition,
  LIVE_REALM_IDS,
  type LiveRealmId,
} from "@/lib/realms/realm-registry";
import { getSchoolLogo } from "@/lib/school-logos";
import { classLoginCardsHtml, singleLoginCardHtml } from "@/lib/documents/login-cards";
import { assetUrl, openDocumentWindow, writeDocument } from "@/lib/documents/reliq-document";
import { getRealmWeekNumbers, selectCanonicalTeacherProgressRow } from "@/lib/teacher/teacher-student-snapshot";
import { normalizeClassCurriculumYear } from "@/lib/class-curriculum-year";
import ReliqAdultLogo from "@/components/brand/ReliqAdultLogo";

/* ── types ─────────────────────────────────────────── */
type ClassRow = {
  id: string;
  class_code: string;
  name: string;
  year_level: string;
  school_id?: string | null;
  brain_break_frequency?: string | null;
  friends_enabled?: boolean | null;
  friend_building_enabled?: boolean | null;
};
type StudentRow = { id: string; display_name: string; first_name?: string | null; last_name?: string | null; username?: string | null; class_id: string; user_id: string; pin?: string | null; qr_token?: string | null; school_year_level?: string | null; working_level?: string | null; year_level?: string | null; brain_break_frequency?: string | null; battles_enabled?: boolean | null; archived_at?: string | null };
type ProgressRow = {
  student_id: string;
  realm_id?: string;
  year: string;
  is_current?: boolean | null;
  week: number | null;
  status: string;
  pretest_score: number | null;
  completed_lesson_ids: unknown;
  unlocked_legends: unknown;
  quiz_scores: unknown;
  lesson_attempts?: unknown;
  teacher_advanced_weeks?: number[];
  updated_at?: string | null;
};

type LiveStudentActivityRow = {
  student_id: string;
  class_id: string;
  current_level?: string | null;
  current_week?: number | null;
  current_lesson?: string | null;
  current_lesson_title?: string | null;
  current_activity_label?: string | null;
  progress_percent?: number | null;
  progress_label?: string | null;
  latest_event_type?: string | null;
  current_lesson_status?: string | null;
  last_active_at?: string | null;
  updated_at?: string | null;
};

function TeacherDashboardSkeleton() {
  return (
    <main className="reliq-adult min-h-screen" aria-busy="true" aria-label="Loading class dashboard">
      <header className="bg-[#121314] px-6 py-3">
        <div className="mx-auto flex max-w-[1800px] items-center gap-3">
          <div className="h-9 w-9 animate-pulse rounded-lg bg-[#121314]/15" />
          <div className="h-6 w-48 animate-pulse rounded bg-slate-200" />
          <div className="h-5 w-20 animate-pulse rounded bg-slate-100" />
          <div className="ml-auto h-9 w-40 animate-pulse rounded-lg bg-slate-100" />
        </div>
      </header>
      <div className="mx-auto max-w-[1800px] px-6 py-8">
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-5">
          {Array.from({ length: 5 }, (_, index) => (
            <div key={index} className="h-40 animate-pulse rounded-lg border border-slate-200 bg-white/90" />
          ))}
        </div>
        <div className="mt-8 grid gap-5 xl:grid-cols-[1.6fr_1fr]">
          <div className="h-72 animate-pulse rounded-lg border border-slate-200 bg-white/90" />
          <div className="h-72 animate-pulse rounded-lg border border-slate-200 bg-white/90" />
        </div>
      </div>
      <span className="sr-only">Loading dashboard</span>
    </main>
  );
}

const YEAR_LEVELS = ["Prep", "Year 1", "Year 2", "Year 3", "Year 4", "Year 5", "Year 6", "Year 7", "Year 8"];

/* ── helpers ───────────────────────────────────────── */
type JsonObject = Record<string, unknown>;

function parseCompletedLessons(raw: unknown): string[] {
  if (Array.isArray(raw)) return raw as string[];
  if (typeof raw === "string") try { return JSON.parse(raw); } catch { return []; }
  return [];
}

function parseQuizScores(raw: unknown): Record<string, JsonObject> {
  if (raw && typeof raw === "object" && !Array.isArray(raw)) return raw as Record<string, JsonObject>;
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed)
        ? (parsed as Record<string, JsonObject>)
        : {};
    } catch {
      return {};
    }
  }
  return {};
}

type LessonAttemptSummary = {
  completedAt?: string | null;
  questionsAnswered?: number | null;
  correctAnswers?: number | null;
  correctCount?: number | null;
  totalQuestions?: number | null;
};

type LessonAttemptRecord = {
  latestSummary?: LessonAttemptSummary | null;
  attempts?: LessonAttemptSummary[] | null;
};

function parseLessonAttempts(raw: unknown): Record<string, LessonAttemptRecord> {
  if (raw && typeof raw === "object" && !Array.isArray(raw)) return raw as Record<string, LessonAttemptRecord>;
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed)
        ? (parsed as Record<string, LessonAttemptRecord>)
        : {};
    } catch {
      return {};
    }
  }
  return {};
}

function weekCompletionCount(completedIds: string[], week: number): number {
  // lesson ids like "y1-w3-l1", "y1-w3-l2", "y1-w3-l3"
  const prefix = `-w${week}-`;
  return completedIds.filter((id) => id.includes(prefix)).length;
}

/* ── QR section for expanded student panel ─── */
function StudentQRSection({ student, classCode, className2, schoolName, schoolLogo, onRegenerate }: {
  student: StudentRow;
  classCode: string;
  className2: string;
  schoolName: string | null;
  schoolLogo: { src: string; alt: string } | null;
  onRegenerate: (token: string) => void;
}) {
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [regenerating, setRegenerating] = useState(false);
  const token = student.qr_token ?? "";

  useEffect(() => {
    if (!token) return;
    const url = `${window.location.origin}/student?token=${token}`;
    import("qrcode").then((QRCode) => {
      QRCode.toDataURL(url, { width: 180, margin: 1 }).then((dataUrl: string) => {
        setQrDataUrl(dataUrl);
      });
    });
  }, [token]);

  async function handleRegenerate() {
    setRegenerating(true);
    const { data, error } = await supabase.rpc("regenerate_student_qr", { student_uuid: student.id });
    if (data && !error) {
      onRegenerate(data);
    }
    setRegenerating(false);
  }

  function handlePrint() {
    if (!qrDataUrl) return;
    const printWindow = openDocumentWindow();
    if (!printWindow) return;
    writeDocument(printWindow, singleLoginCardHtml({
      schoolName,
      schoolLogo: schoolLogo ? { src: assetUrl(schoolLogo.src, window.location.origin), alt: schoolLogo.alt } : null,
      className: className2,
      classCode,
      websiteHost: window.location.host,
      qrSrc: qrDataUrl,
      student: { name: student.display_name, username: student.username ?? student.display_name, password: student.pin ?? null },
    }));
  }

  return (
    <div className="grid gap-3">
      <div className="flex justify-between items-center">
        <span className="text-gray-500 text-sm">PIN</span>
        <span className="font-mono font-bold text-lg text-gray-900">{student.pin ?? "—"}</span>
      </div>
      {qrDataUrl ? (
        <div className="flex justify-center">
          <img src={qrDataUrl} alt="Student QR Code" className="w-32 h-32 rounded-lg" />
        </div>
      ) : token ? (
        <p className="text-xs text-gray-400 text-center">Generating QR…</p>
      ) : (
        <p className="text-xs text-gray-400 text-center">No QR token</p>
      )}
      <div className="flex gap-2 justify-center">
        <button
          onClick={handleRegenerate}
          disabled={regenerating}
          className="text-xs px-3 py-1.5 rounded-full bg-blue-50 text-blue-700 font-bold hover:bg-blue-100 transition disabled:opacity-50"
        >
          {regenerating ? "Regenerating…" : "Regenerate QR"}
        </button>
        <button
          onClick={handlePrint}
          disabled={!qrDataUrl}
          className="text-xs px-3 py-1.5 rounded-full bg-gray-100 text-gray-700 font-bold hover:bg-gray-200 transition disabled:opacity-50 inline-flex items-center gap-1"
        >
          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M6 9V2h12v7M6 18H4a2 2 0 01-2-2v-5a2 2 0 012-2h16a2 2 0 012 2v5a2 2 0 01-2 2h-2" />
            <rect x="6" y="14" width="12" height="8" />
          </svg>
          Print Card
        </button>
      </div>
    </div>
  );
}

/* ── component ─────────────────────────────────────── */
// Brain breaks run from least to most in the Manage class menu.
const BRAIN_BREAK_MENU_ORDER = ["minimal", "normal", "frequent"] as const;

function ClassMenuItem({ icon: Icon, title, detail, onClick }: { icon: LucideIcon; title: string; detail: string; onClick: () => void }) {
  return (
    <button type="button" role="menuitem" onClick={onClick} className="flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-[#F1F2EE]">
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <span>
        <span className="block text-sm font-bold">{title}</span>
        <span className="block text-xs text-[#5A5E63]">{detail}</span>
      </span>
    </button>
  );
}

export default function TeacherDashboardPage() {
  const router = useRouter();
  const [schoolPreviewClassId, setSchoolPreviewClassId] = useState<
    string | null
  >(null);
  const [schoolPreviewSchoolId, setSchoolPreviewSchoolId] = useState<
    string | null
  >(null);
  const [schoolName, setSchoolName] = useState<string | null>(null);
  const isSchoolPreview = Boolean(schoolPreviewClassId);
  const [loading, setLoading] = useState(true);
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<string | null>(null);
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [progress, setProgress] = useState<ProgressRow[]>([]);
  const [progressLoadError, setProgressLoadError] = useState<string | null>(null);
  const [liveRows, setLiveRows] = useState<LiveStudentActivityRow[]>([]);
  const [progressLoading, setProgressLoading] = useState(true);
  const [expandedStudent, setExpandedStudent] = useState<string | null>(null);
  const [activeYear, setActiveYear] = useState("Year 1");
  const [activeTab, setActiveTab] = useState<"live" | "students" | "diagnostic" | "curriculum">("live");
  const [analyticsRealmId, setAnalyticsRealmId] = useState<LiveRealmId>(LIVE_REALM_IDS[0] ?? "number");
  const [showPlacements, setShowPlacements] = useState(false);
  const [pinToast, setPinToast] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [showLoginDetailsActions, setShowLoginDetailsActions] = useState(false);
  const [showSettingsMenu, setShowSettingsMenu] = useState(false);
  const [showClassMenu, setShowClassMenu] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordSuccess, setPasswordSuccess] = useState(false);
  const [openingSchoolPreview, setOpeningSchoolPreview] = useState(false);
  const [schoolPreviewError, setSchoolPreviewError] = useState<string | null>(
    null,
  );

  // Refs to prevent duplicate fetches and stale closures
  const mountedRef = useRef(false);
  const selectedClassRef = useRef<string | null>(null);
  const fetchingRef = useRef(false);
  const classLoadVersionRef = useRef(0);
  const classLoadRef = useRef<{ classId: string; version: number; promise: Promise<void> } | null>(null);
  const renderCount = useRef(0);
  renderCount.current++;
  if (process.env.NODE_ENV === "development") {
    console.log("[TeacherDashboard] render #", renderCount.current);
  }

  // Keep ref in sync
  selectedClassRef.current = selectedClassId;

  const { user: authUser, loading: authLoading } = useAuthGuard();

  useEffect(() => {
    if (authLoading || !authUser) return;
    if (mountedRef.current) return;
    mountedRef.current = true;
    const previewParams = new URLSearchParams(window.location.search);
    const requestedClassId =
      previewParams.get("schoolPreview") === "1"
        ? previewParams.get("classId")
        : null;
    const requestedSchoolId = requestedClassId
      ? previewParams.get("schoolId")
      : null;
    setSchoolPreviewClassId(requestedClassId);
    setSchoolPreviewSchoolId(requestedSchoolId);
    loadClasses(authUser.id, requestedClassId, requestedSchoolId);
  }, [authLoading, authUser]);

  // Re-fetch students when tab gains focus — uses ref to avoid dep on selectedClassId
  useEffect(() => {
    function handleFocus() {
      const cid = selectedClassRef.current;
      if (cid) loadClassData(cid, true);
    }
    window.addEventListener("focus", handleFocus);
    return () => window.removeEventListener("focus", handleFocus);
  }, []); // stable — no deps needed thanks to ref

  // Poll class progress so the student roster stays in sync with live lesson activity.
  useEffect(() => {
    const cid = selectedClassRef.current;
    if (!cid) return;

    const intervalId = window.setInterval(() => {
      const currentClassId = selectedClassRef.current;
      if (currentClassId) {
        void loadClassData(currentClassId, true);
      }
    }, 30000);

    return () => window.clearInterval(intervalId);
  }, [selectedClassId]);

  async function loadClasses(
    teacherId: string,
    requestedClassId: string | null = null,
    requestedSchoolId: string | null = null,
  ) {
    if (fetchingRef.current) return;
    fetchingRef.current = true;
    console.log("[TeacherDashboard] loadClasses()");

    try {
      if (requestedClassId) {
        if (!requestedSchoolId) {
          window.location.replace("/teacher/dashboard");
          return;
        }
        const accessResponse = await fetch(
          `/api/school/${requestedSchoolId}/class-access?classId=${encodeURIComponent(requestedClassId)}`,
          { cache: "no-store" },
        );
        if (!accessResponse.ok) {
          window.location.replace("/teacher/dashboard");
          return;
        }
      }

      // Load classes for current authenticated teacher id
      console.log("[TeacherDashboard] teacher_id from auth:", teacherId);

      let classQuery = supabase.from("classes").select("*");
      classQuery = requestedClassId
        ? classQuery.eq("id", requestedClassId)
        : classQuery.or(classScopeFilter(teacherId, await schoolAdminSchoolIds(teacherId)));
      const { data: cls, error: clsErr } = await classQuery.order(
        "created_at",
        { ascending: false },
      );

      console.log(
        "[TeacherDashboard] classes loaded:",
        (cls ?? []).map((c) => ({ id: c.id, code: c.class_code, name: c.name })),
        "error:",
        clsErr
      );

      setClasses(cls ?? []);
      if (cls && cls.length > 0) {
        const firstClassId = cls[0].id;
        setSelectedClassId(firstClassId);
        selectedClassRef.current = firstClassId;
        setActiveYear(normalizeClassCurriculumYear(cls[0].year_level));
        // The class shell can render immediately. Historical attempts and live
        // telemetry hydrate in the background instead of delaying first paint.
        setLoading(false);
        void loadClassData(firstClassId, false);
      } else {
        setSelectedClassId(null);
        selectedClassRef.current = null;
        setStudents([]);
        setProgress([]);
        setLiveRows([]);
        setProgressLoading(false);
      }
      setLoading(false);
    } finally {
      fetchingRef.current = false;
    }
  }

  function loadClassData(classId: string, diffOnly: boolean): Promise<void> {
    // Focus and polling must not multiply an in-flight class read. An explicit
    // refresh after an edit starts a new generation, superseding older results.
    if (diffOnly && classLoadRef.current?.classId === classId) return classLoadRef.current.promise;
    const version = ++classLoadVersionRef.current;
    const isCurrent = () => selectedClassRef.current === classId && classLoadVersionRef.current === version;
    if (!diffOnly) {
      setProgressLoading(true);
      setProgressLoadError(null);
      setProgress([]);
      setLiveRows([]);
    }
    const promise = (async () => {
      try {
        const { data: studs, error: studErr } = await supabase
          .from("students")
          .select("*")
          .eq("class_id", classId)
          .is("archived_at", null);
        if (studErr) throw studErr;
        if (!isCurrent()) return;
        const newStuds = studs ?? [];
        setStudents((previous) => JSON.stringify(previous) === JSON.stringify(newStuds) ? previous : newStuds);
        const ids = newStuds.map((student) => student.id);

        // Publish canonical results as soon as they arrive. Live status is a
        // separate stream; the Students panel needs no activity-event history.
        const progressTask = async () => {
          try {
            const realmProgress = ids.length ? await Promise.all(LIVE_REALM_IDS.map(
              (realmId) => fetchRealmCompatProgressForClass(realmId, classId, ids),
            )) : [];
            if (!isCurrent()) return;
            const rows = realmProgress.flat();
            setProgress((previous) => JSON.stringify(previous) === JSON.stringify(rows) ? previous : rows);
            setProgressLoadError(null);
          } catch (error) {
            if (isCurrent()) setProgressLoadError(error instanceof Error ? error.message : "Canonical student progress could not be loaded.");
          } finally {
            if (isCurrent()) setProgressLoading(false);
          }
        };
        const activityTask = async () => {
          try {
            if (!ids.length) {
              if (isCurrent()) setLiveRows([]);
              return;
            }
            const { data, error } = await supabase.from("live_student_activity").select("*").in("student_id", ids).eq("class_id", classId);
            if (error) throw error;
            if (isCurrent()) {
              const rows = (data ?? []) as LiveStudentActivityRow[];
              setLiveRows((previous) => JSON.stringify(previous) === JSON.stringify(rows) ? previous : rows);
            }
          } catch (error) {
            console.warn("[TeacherDashboard] live student activity unavailable", error);
          }
        };
        await Promise.all([progressTask(), activityTask()]);
      } catch (error) {
        if (!isCurrent()) return;
        const message = error && typeof error === "object" && "message" in error
          ? String(error.message) : "Student data could not be loaded.";
        setProgressLoadError(message);
        setProgressLoading(false);
      }
    })().finally(() => {
      if (classLoadRef.current?.version === version) classLoadRef.current = null;
    });
    classLoadRef.current = { classId, version, promise };
    return promise;
  }

  function selectClass(classId: string) {
    const cls = classes.find(c => c.id === classId);
    console.log("[TeacherDashboard] selectedClassId:", classId, "code:", cls?.class_code);
    selectedClassRef.current = classId;
    setSelectedClassId(classId);
    setStudents([]);
    setActiveYear(normalizeClassCurriculumYear(cls?.year_level));
    setExpandedStudent(null);
    loadClassData(classId, false);
  }

  const selectedClass = classes.find((c) => c.id === selectedClassId);
  const schoolHomeId =
    schoolPreviewSchoolId ?? selectedClass?.school_id ?? null;
  const schoolLogo = getSchoolLogo({ name: schoolName });
  const classStudents = students.filter(
    (student) => student.class_id === selectedClassId && !student.archived_at,
  );

  useEffect(() => {
    let cancelled = false;

    if (!schoolHomeId) {
      setSchoolName(null);
      return;
    }

    void supabase
      .from("schools")
      .select("name")
      .eq("id", schoolHomeId)
      .maybeSingle()
      .then(({ data }) => {
        if (!cancelled) {
          setSchoolName(typeof data?.name === "string" ? data.name : null);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [schoolHomeId]);

  function copyCode() {
    if (!selectedClass) return;
    navigator.clipboard.writeText(selectedClass.class_code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  }

  async function changePassword() {
    setPasswordError(null);
    if (newPassword.length < 6) { setPasswordError("Password must be at least 6 characters."); return; }
    if (newPassword !== confirmPassword) { setPasswordError("Passwords don't match."); return; }
    setPasswordSaving(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setPasswordSaving(false);
    if (error) { setPasswordError(error.message); return; }
    setPasswordSuccess(true);
    setNewPassword("");
    setConfirmPassword("");
    setTimeout(() => {
      setPasswordSuccess(false);
      setShowPasswordModal(false);
    }, 2000);
  }

  async function printAllLoginCards() {
    if (!selectedClass || classStudents.length === 0) return;

    // Open synchronously from the click event so browsers do not block the
    // window after the asynchronous QR-code generation has completed.
    const printWindow = openDocumentWindow();
    if (!printWindow) {
      setPinToast("Allow pop-ups to open student login details.");
      window.setTimeout(() => setPinToast(null), 3200);
      return;
    }

    try {
      const QRCode = await import("qrcode");
      const classQrUrl = `${window.location.origin}/login?code=${selectedClass.class_code}`;
      const qrSrc = await QRCode.toDataURL(classQrUrl, { width: 300, margin: 1 });
      writeDocument(printWindow, classLoginCardsHtml({
        schoolName,
        schoolLogo: schoolLogo ? { src: assetUrl(schoolLogo.src, window.location.origin), alt: schoolLogo.alt } : null,
        className: selectedClass.name,
        classCode: selectedClass.class_code,
        websiteHost: window.location.host,
        qrSrc,
        students: classStudents.map((student) => ({
          name: student.display_name,
          username: student.username ?? student.display_name,
          password: student.pin ?? null,
        })),
      }));
    } catch (error) {
      console.error("Unable to prepare student login details", error);
      printWindow.close();
      setPinToast("Student login details could not be prepared. Please try again.");
      window.setTimeout(() => setPinToast(null), 3200);
    }
  }

  async function handleResetPin(student: StudentRow) {
    // One-click random passcode (avoids collisions within the class).
    const existing = new Set(
      students
        .filter((s) => s.class_id === student.class_id && s.id !== student.id)
        .map((s) => s.pin)
        .filter((value): value is string => Boolean(value))
    );
    let newPin = "";
    do {
      newPin = Math.floor(Math.random() * 10000).toString().padStart(4, "0");
    } while (existing.has(newPin));
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await supabase.from("students").update({ pin: newPin } as any).eq("id", student.id);
    setStudents((prev) =>
      prev.map((s) => (s.id === student.id ? { ...s, pin: newPin } : s))
    );
    setPinToast(`New passcode for ${student.display_name}: ${newPin}`);
    window.setTimeout(() => setPinToast(null), 2600);
  }

  // Rex the maths T-rex: sent to the whole class or chosen students from Manage class.
  const [showSendRex, setShowSendRex] = useState(false);
  function rexSent(message: string) {
    setPinToast(message);
    window.setTimeout(() => setPinToast(null), 3200);
  }

  // Friends: whether this class can add friends and visit worlds, and whether friends can help build.
  async function setClassFriendsSetting(enabled: boolean, building: boolean) {
    if (!selectedClassId) return;
    try {
      await setClassFriends(selectedClassId, enabled, building);
      setClasses((prev) => prev.map((c) => (c.id === selectedClassId ? { ...c, friends_enabled: enabled, friend_building_enabled: building } : c)));
    } catch {
      rexSent("Friends settings couldn't be saved just now. Try again in a moment.");
    }
  }

  // Friend battles: each student has one switch, shared with their parent.
  const [showBattles, setShowBattles] = useState(false);
  function battlesSaved(on: ReadonlySet<string>, message: string) {
    setStudents((prev) => prev.map((s) => (s.class_id === selectedClassId ? { ...s, battles_enabled: on.has(s.id) } : s)));
    rexSent(message);
  }

  // Brain-break frequency: class default + per-student override (null = inherit).
  async function setClassBrainBreak(value: BrainBreakFrequency) {
    if (!selectedClassId) return;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await supabase.from("classes").update({ brain_break_frequency: value } as any).eq("id", selectedClassId);
    setClasses((prev) => prev.map((c) => (c.id === selectedClassId ? { ...c, brain_break_frequency: value } : c)));
  }
  async function setStudentBrainBreak(student: StudentRow, value: BrainBreakFrequency | null) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await supabase.from("students").update({ brain_break_frequency: value } as any).eq("id", student.id);
    setStudents((prev) => prev.map((s) => (s.id === student.id ? { ...s, brain_break_frequency: value } : s)));
  }

  /* ── segment bar for a student's level ─── */
  function renderWeekBar(prog: ProgressRow | undefined) {
    const realmDefinition = getRealmDefinition(analyticsRealmId);
    const realmWeeks = getRealmWeekNumbers(analyticsRealmId, prog?.year);
    const lessonsPerWeek = realmDefinition.lessonsPerWeek;
    if (!prog || lessonsPerWeek == null || realmWeeks.length === 0) {
      return <span className="text-xs font-semibold text-slate-400">Progress unavailable</span>;
    }
    const completedIds = prog ? parseCompletedLessons(prog.completed_lesson_ids) : [];
    const currentWeek = prog.week;
    const totalLessons = realmWeeks.reduce(
      (sum, week) => sum + Math.min(lessonsPerWeek, weekCompletionCount(completedIds, week)),
      0,
    );
    const overallPct = Math.round((totalLessons / (realmWeeks.length * lessonsPerWeek)) * 100);

    return (
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-[3px] flex-1">
          {realmWeeks.map((w) => {
            const lessonsCompleted = weekCompletionCount(completedIds, w);
            const isComplete = lessonsCompleted >= lessonsPerWeek;
            const isCurrent = w === currentWeek && !isComplete;

            let bg = "bg-slate-200/70"; // locked
            if (isComplete) bg = "bg-teal-500";
            else if (isCurrent) {
              if (lessonsCompleted === 0) bg = "bg-amber-300";
              else if (lessonsCompleted === 1) bg = "bg-amber-400";
              else bg = "bg-amber-500";
            }

            return (
              <div
                key={w}
                className={`h-2 flex-1 rounded-full ${bg} transition-colors relative`}
                title={`Week ${w}: ${isComplete ? "Complete" : isCurrent ? `${lessonsCompleted}/${lessonsPerWeek} lessons` : "Locked"}`}
              >
                {isCurrent && (
                  <div className="absolute -inset-y-1 inset-x-0 rounded-full ring-2 ring-amber-500/60" />
                )}
              </div>
            );
          })}
        </div>
        <div className="flex items-center gap-2 min-w-[88px] justify-end">
          <span className="tabular-nums text-xs font-bold text-slate-700">{overallPct}%</span>
        </div>
      </div>
    );
  }

  /* ── expanded student detail panel ─── */
  function renderExpandedPanel(student: StudentRow) {
    if (progressLoadError) {
      return (
        <div className="border-t border-gray-100 bg-gray-50 px-6 py-5 text-sm font-semibold text-slate-500">
          Progress unavailable for {getRealmDefinition(analyticsRealmId).name}.
        </div>
      );
    }

    const prog = selectCanonicalTeacherProgressRow(student.id, analyticsRealmId, progress);
    if (!prog || prog.week == null) {
      return (
        <div className="border-t border-gray-100 bg-gray-50 px-6 py-5 text-sm font-semibold text-slate-500">
          Not placed in {getRealmDefinition(analyticsRealmId).name}.
        </div>
      );
    }
    const completedIds = prog ? parseCompletedLessons(prog.completed_lesson_ids) : [];
    const currentWeek = prog.week;
    const realmDefinition = getRealmDefinition(analyticsRealmId);
    const lessonsPerWeek = realmDefinition.lessonsPerWeek ?? 0;

    const lessonsThisWeek = weekCompletionCount(completedIds, currentWeek);
    const l1 = lessonsThisWeek >= 1;
    const l2 = lessonsThisWeek >= 2;
    const l3 = lessonsThisWeek >= Math.min(3, lessonsPerWeek);
    const quizUnlocked = lessonsThisWeek >= lessonsPerWeek;
    const pretestScore = prog?.pretest_score;

    return (
      <div
        className="bg-gray-50 border-t border-gray-100 px-6 py-4 grid md:grid-cols-3 gap-6"
        style={{ animation: "fadeIn 0.2s ease" }}
      >
        {/* Current Status */}
        <div>
          <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">Current Status</h4>
          <div className="grid gap-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-500">Level</span>
              <span className="font-bold text-gray-900">{prog.year}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Week</span>
              <span className="font-bold text-gray-900">{currentWeek} / {realmDefinition.totalWeeks == null ? "—" : getProgramWeekCount(analyticsRealmId, prog.year)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Pre-test</span>
              <span className={`font-bold ${pretestScore != null ? "text-gray-900" : "text-gray-400"}`}>
                {pretestScore != null ? `${pretestScore}%` : "Not completed"}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-gray-500">PIN</span>
              <div className="flex items-center gap-2">
                <span className="font-mono font-bold text-gray-900">{student.pin ?? "—"}</span>
                <button
                  onClick={(e) => { e.stopPropagation(); handleResetPin(student); }}
                  className="text-xs px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 font-bold hover:bg-amber-200 transition"
                >
                  Reset
                </button>
              </div>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-gray-500">Brain breaks</span>
              <select
                value={isBrainBreakFrequency(student.brain_break_frequency) ? student.brain_break_frequency : ""}
                onClick={(e) => e.stopPropagation()}
                onChange={(e) => {
                  const v = e.target.value;
                  void setStudentBrainBreak(student, isBrainBreakFrequency(v) ? v : null);
                }}
                className="rounded-full border border-gray-200 bg-white px-2 py-1 text-xs font-bold text-gray-900"
              >
                <option value="">Class default</option>
                {BRAIN_BREAK_FREQUENCIES.map((f) => (
                  <option key={f} value={f}>{BRAIN_BREAK_FREQUENCY_LABEL[f]}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Lesson pills */}
          <div className="flex gap-2 mt-4">
            {[
              { label: "L1", done: l1 },
              { label: "L2", done: l2 },
              { label: "L3", done: l3 },
            ].map(({ label, done }) => (
              <span
                key={label}
                className={[
                  "px-3 py-1 rounded-full text-xs font-bold",
                  done ? "bg-emerald-100 text-emerald-700" : "bg-gray-200 text-gray-400",
                ].join(" ")}
              >
                <span className="inline-flex items-center gap-1">{label} {done ? <Check className="h-3 w-3" /> : <Lock className="h-3 w-3" />}</span>
              </span>
            ))}
            <span
              className={[
                "px-3 py-1 rounded-full text-xs font-bold",
                quizUnlocked ? "bg-blue-100 text-blue-700" : "bg-gray-200 text-gray-400",
              ].join(" ")}
            >
              <span className="inline-flex items-center gap-1">Quiz {quizUnlocked ? <LockOpen className="h-3 w-3" /> : <Lock className="h-3 w-3" />}</span>
            </span>
          </div>

        </div>

        {/* Login Details - QR + PIN */}
        <div>
          <h4 className="flex items-center gap-1.5 text-xs font-bold text-gray-400 uppercase tracking-wider mb-3"><KeyRound className="h-3.5 w-3.5" /> Login Details</h4>
          <StudentQRSection student={student} classCode={selectedClass?.class_code ?? ""} className2={selectedClass?.name ?? ""} schoolName={schoolName} schoolLogo={schoolLogo} onRegenerate={(newToken) => {
            setStudents((prev) => prev.map((s) => s.id === student.id ? { ...s, qr_token: newToken } : s));
          }} />
        </div>

        {/* Quiz History */}
        <div>
          <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">Quiz History</h4>
          {(() => {
            /* eslint-disable @typescript-eslint/no-explicit-any */
            const qs: Record<string, any> = (prog?.quiz_scores && typeof prog.quiz_scores === "object") ? prog.quiz_scores as any : {};
            const weekKeys = Object.keys(qs).map(Number).filter(n => !isNaN(n)).sort((a, b) => a - b);

            if (weekKeys.length === 0) {
              return <p className="text-gray-400 text-xs">No quiz attempts yet.</p>;
            }

            return (
              <div className="grid gap-1.5 text-sm max-h-48 overflow-y-auto">
                {(() => {
                  const allAttempts = weekKeys.flatMap((w) => {
                    const wd = qs[String(w)];
                    return wd?.attempts ?? [];
                  });
                  if (allAttempts.length === 0) return null;
                  const passedCount = allAttempts.filter((a: any) => a.passed).length;
                  const passRate = Math.round((passedCount / allAttempts.length) * 100);
                  return (
                    <div className="mb-2 rounded-lg bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900">
                      Quiz pass rate: {passedCount}/{allAttempts.length} ({passRate}%)
                    </div>
                  );
                })()}
                {weekKeys.map((w) => {
                  const wd = qs[String(w)];
                  const attempts: any[] = wd?.attempts ?? [];

                  return (
                    <div key={w}>
                      <div className="text-xs font-bold text-gray-500 mt-1 mb-0.5">Week {w}</div>
                      {attempts.length > 0 ? (
                        attempts.map((a: any, i: number) => (
                          <div key={i} className="py-1.5 px-3 rounded-lg bg-white mb-0.5">
                            <div className="flex items-center justify-between">
                              <span className="text-gray-600 text-xs">
                                Attempt {i + 1} — {a.score}/{a.total} ({formatAccuracy(a.score, a.total, `${a.percent}%`)})
                              </span>
                              <span className={["inline-flex items-center gap-1 font-bold text-xs px-2 py-0.5 rounded-full", a.passed ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-600"].join(" ")}>
                                {a.passed ? <><Check className="h-3 w-3" /> Pass</> : <><X className="h-3 w-3" /> Fail</>}
                              </span>
                            </div>
                            <div className="mt-1 text-[11px] text-gray-500">
                              Pass rate: {a.passRate ?? a.percent ?? 0}%
                            </div>
                            {Array.isArray(a.lessonBreakdown) && a.lessonBreakdown.length > 0 ? (
                              <div className="mt-1 grid gap-1">
                                {a.lessonBreakdown.map((item: any) => (
                                  <div key={item.lessonNumber} className="text-[11px] text-gray-500">
                                    Lesson {item.lessonNumber}: {item.correct}/{item.total} (
                                    {formatAccuracy(item.correct, item.total, `${item.percent}%`)})
                                  </div>
                                ))}
                              </div>
                            ) : null}
                          </div>
                        ))
                      ) : (
                        <div className="flex items-center justify-between py-1.5 px-3 rounded-lg bg-white">
                          <span className="text-gray-600">
                            Score: {wd?.score}/{wd?.total} ({formatAccuracy(wd?.score, wd?.total, `${wd?.percent}%`)})
                          </span>
                          <span className={["inline-flex items-center gap-1 font-bold text-xs px-2 py-0.5 rounded-full", wd?.passed ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-600"].join(" ")}>
                            {wd?.passed ? <><Check className="h-3 w-3" /> Pass</> : <><X className="h-3 w-3" /> Fail</>}
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            );
            /* eslint-enable @typescript-eslint/no-explicit-any */
          })()}
        </div>
      </div>
    );
  }

  if (loading) {
    return <TeacherDashboardSkeleton />;
  }

  const isDev = process.env.NODE_ENV !== "production";

  async function openSchoolPreview(destinationSchoolId?: string | null) {
    setOpeningSchoolPreview(true);
    setSchoolPreviewError(null);

    try {
      const { data } = await supabase.auth.getSession();
      const accessToken = data.session?.access_token;
      if (!accessToken) {
        setSchoolPreviewError("Please sign in again before opening School Home.");
        return;
      }

      const response = await fetch("/api/school-preview-session", {
        method: "POST",
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const result = (await response.json().catch(() => null)) as
        | {
            error?: string;
            schools?: Array<{ id: string; name: string; role: string }>;
          }
        | null;

      if (!response.ok || !result?.schools?.length) {
        setSchoolPreviewError(
          result?.error ??
            "School Home is unavailable. Check that the preview migration is deployed.",
        );
        return;
      }

      const destinationSchool =
        (destinationSchoolId
          ? result.schools.find((school) => school.id === destinationSchoolId)
          : null) ?? result.schools[0];
      window.location.assign(`/school/${destinationSchool.id}`);
    } catch {
      setSchoolPreviewError(
        "School Home could not be opened. Please try again.",
      );
    } finally {
      setOpeningSchoolPreview(false);
    }
  }

  return (
    <main className="reliq-adult min-h-screen" data-teacher-dashboard>
      {/* Header: RELIQ and the class on the left; School Home and one Manage class menu on the right */}
      <header className="sticky top-0 z-20 bg-[#121314] px-4 py-3 text-white xl:px-6 xl:py-4">
        <div className="mx-auto flex w-full min-w-0 items-center gap-4 xl:gap-6">
          <ReliqAdultLogo className="hidden w-[110px] shrink-0 lg:block xl:w-[150px]" />
          <span className="hidden h-12 w-px shrink-0 bg-[#34373A] lg:block" />

          <div className="flex min-w-0 items-center gap-3 xl:gap-4">
            {schoolLogo?.wide ? (
              <div className="flex h-[68px] max-w-[190px] shrink-0 items-center rounded-xl bg-white px-3 py-2 xl:h-[74px]">
                <Image src={schoolLogo.src} alt={schoolLogo.alt} width={160} height={69} priority className="h-full w-auto object-contain" />
              </div>
            ) : schoolLogo ? (
              <Image
                src={schoolLogo.src}
                alt={schoolLogo.alt}
                width={74}
                height={74}
                priority
                className="h-[68px] w-[68px] shrink-0 rounded-xl object-cover xl:h-[74px] xl:w-[74px]"
              />
            ) : (
              <div className="flex h-[68px] w-[68px] shrink-0 items-center justify-center rounded-xl bg-[#2A2C2E] xl:h-[74px] xl:w-[74px]">
                <svg viewBox="0 0 24 24" className="h-6 w-6 text-white" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <path d="M3 12l9-9 9 9M5 10v10h14V10" />
                </svg>
              </div>
            )}
            <div className="min-w-0">
              {/* Logo height = this block: label 10 + 6 + name 24/30 + 8 + details 20 */}
              <p className="text-[10px] font-black uppercase leading-none tracking-[0.22em] text-[#8F948C]">Class</p>
              <div className="mt-1.5 flex min-w-0 items-center gap-2">
                <h1 className="truncate font-display text-2xl font-black leading-none tracking-tight text-white xl:text-3xl">
                  {selectedClass?.name ?? "Class Dashboard"}
                </h1>
                {classes.length > 1 ? (
                  <select
                    value={selectedClassId ?? ""}
                    onChange={(e) => selectClass(e.target.value)}
                    aria-label="Switch class"
                    className="max-w-40 rounded-md border border-[#34373A] bg-[#1C1E20] px-2 py-1 text-xs font-bold text-[#C9CCC6] transition hover:border-[#5A5E63]"
                  >
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                ) : null}
              </div>
              {selectedClass ? (
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold text-[#A9ADA6]">
                  <span className="inline-flex items-center gap-1.5">
                    Class code
                    <button
                      type="button"
                      onClick={copyCode}
                      title="Copy class code"
                      className="inline-flex items-center gap-1 rounded-md bg-[#1E2022] px-1.5 py-0.5 font-mono font-extrabold text-[var(--reliq-lime)] transition hover:bg-[#2A2C2E]"
                    >
                      {copiedCode ? "Copied!" : selectedClass.class_code}
                      <Copy className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Users className="h-3.5 w-3.5" aria-hidden="true" />
                    {classStudents.length} student{classStudents.length === 1 ? "" : "s"}
                  </span>
                  {isDev ? <span className="font-mono text-[10px] text-[#8A8E89]">id:{selectedClass.id.slice(0, 8)}</span> : null}
                </div>
              ) : null}
            </div>
          </div>

          <div className="ml-auto flex shrink-0 items-center gap-2">
            {isDev && !isSchoolPreview && (
              <button
                onClick={() => void openSchoolPreview()}
                disabled={openingSchoolPreview}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#34373A] px-3 py-2 text-sm font-bold text-white transition hover:bg-[#222426] disabled:cursor-wait disabled:opacity-60"
                type="button"
              >
                <Building2 className="h-4 w-4" />
                {openingSchoolPreview ? "Opening..." : "School Home Preview"}
              </button>
            )}
            {schoolHomeId ? (
              <button
                type="button"
                onClick={() => void openSchoolPreview(schoolHomeId)}
                disabled={openingSchoolPreview}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#34373A] px-3 py-2 text-sm font-bold text-[#C9CCC6] transition hover:border-[#5A5E63] hover:bg-[#222426] hover:text-white active:scale-[0.98] disabled:cursor-wait disabled:opacity-60"
                aria-label="Back to School Home"
              >
                <ArrowLeft className="h-4 w-4" />
                {openingSchoolPreview ? "Opening..." : "School Home"}
              </button>
            ) : null}

            {selectedClass ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => { setShowClassMenu((v) => !v); setShowSettingsMenu(false); }}
                  aria-haspopup="menu"
                  aria-expanded={showClassMenu}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-black text-[#121314] transition active:scale-[0.98] ${showClassMenu ? "bg-[var(--reliq-lime-hover)]" : "bg-[var(--reliq-lime)] hover:bg-[var(--reliq-lime-hover)]"}`}
                >
                  <Users className="h-4 w-4" aria-hidden="true" />
                  Manage class
                  <ChevronDown className={`h-4 w-4 transition ${showClassMenu ? "rotate-180" : ""}`} aria-hidden="true" />
                </button>
                {showClassMenu ? (
                  <>
                    <div className="fixed inset-0 z-20" onClick={() => setShowClassMenu(false)} />
                    <div role="menu" className="absolute right-0 top-full z-30 mt-2 w-80 rounded-2xl border border-[#E3E5E0] bg-white p-2 text-[#121314] shadow-2xl">
                      <p className="px-3 pb-1 pt-2 text-[10px] font-black uppercase tracking-[0.2em] text-[#8F948C]">Class {selectedClass.name}</p>
                      {classStudents.length > 0 ? (
                        <>
                          <ClassMenuItem icon={SquareCheck} title="Placements" detail="Set each student's starting level and realm" onClick={() => { setShowClassMenu(false); setShowPlacements(true); }} />
                          <ClassMenuItem icon={ClipboardList} title="Login details" detail="Print or share student login cards" onClick={() => { setShowClassMenu(false); setShowLoginDetailsActions(true); }} />
                          <ClassMenuItem icon={Footprints} title="Send Rex" detail="The maths T-rex visits the whole class or students you pick" onClick={() => { setShowClassMenu(false); setShowSendRex(true); }} />
                        </>
                      ) : null}
                      <ClassMenuItem icon={UserPlus} title="Add / edit students" detail="Names, levels and class list" onClick={() => { setShowClassMenu(false); router.push("/teacher/classes"); }} />
                      <div className="my-1 h-px bg-[#EDEEE9]" />
                      <div className="px-3 py-2.5">
                        <p className="flex items-center gap-2 text-sm font-bold"><Users className="h-4 w-4" aria-hidden="true" />Friends</p>
                        <p className="mt-0.5 pl-6 text-xs text-[#5A5E63]">Students add friends with a friend code and visit each other&apos;s worlds. No chat.</p>
                        {([["Friends and visits", selectedClass.friends_enabled !== false, (on: boolean) => void setClassFriendsSetting(on, on && selectedClass.friend_building_enabled !== false)], ["Friends can help build", selectedClass.friends_enabled !== false && selectedClass.friend_building_enabled !== false, (on: boolean) => void setClassFriendsSetting(selectedClass.friends_enabled !== false || on, on)]] as const).map(([label, on, change]) => (
                          <button key={label} type="button" role="switch" aria-checked={on} onClick={() => change(!on)} className="ml-6 mt-2 flex w-[calc(100%-1.5rem)] items-center justify-between rounded-xl border border-[#E3E5E0] px-3 py-2 text-xs font-bold">
                            <span>{label}</span>
                            <span className={`rounded-full px-2.5 py-0.5 ${on ? "bg-[#83E300] text-[#121314]" : "bg-[#F1F2EE] text-[#5A5E63]"}`}>{on ? "ON" : "OFF"}</span>
                          </button>
                        ))}
                        {classStudents.length > 0 ? (() => {
                          const battling = classStudents.filter(battlesOn).length;
                          return (
                            <button type="button" onClick={() => { setShowClassMenu(false); setShowBattles(true); }} className="ml-6 mt-2 flex w-[calc(100%-1.5rem)] items-center justify-between rounded-xl border border-[#E3E5E0] px-3 py-2 text-xs font-bold">
                              <span>Friend battles</span>
                              <span className={`rounded-full px-2.5 py-0.5 ${battling ? "bg-[#83E300] text-[#121314]" : "bg-[#F1F2EE] text-[#5A5E63]"}`}>{battling === classStudents.length ? "ALL ON" : battling ? `${battling} OF ${classStudents.length} ON` : "OFF"}</span>
                            </button>
                          );
                        })() : null}
                      </div>
                      <div className="my-1 h-px bg-[#EDEEE9]" />
                      <div className="px-3 py-2.5">
                        <p className="flex items-center gap-2 text-sm font-bold"><Brain className="h-4 w-4" aria-hidden="true" />Brain breaks</p>
                        <p className="mt-0.5 pl-6 text-xs text-[#5A5E63]">How often mini-games appear mid-lesson. Override per student in their card.</p>
                        <div role="radiogroup" aria-label="Brain breaks" className="ml-6 mt-2 grid grid-cols-3 gap-1 rounded-full bg-[#F1F2EE] p-1 text-xs font-bold">
                          {BRAIN_BREAK_MENU_ORDER.map((f) => {
                            const current = isBrainBreakFrequency(selectedClass.brain_break_frequency) ? selectedClass.brain_break_frequency : "normal";
                            return (
                              <button
                                key={f}
                                type="button"
                                role="radio"
                                aria-checked={current === f}
                                onClick={() => void setClassBrainBreak(f)}
                                className={`rounded-full py-1.5 transition ${current === f ? "bg-[#121314] text-white" : "text-[#5A5E63] hover:text-[#121314]"}`}
                              >
                                {BRAIN_BREAK_FREQUENCY_LABEL[f]}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </>
                ) : null}
              </div>
            ) : null}

            {/* Settings gear */}
            <div className="relative">
              <button
                onClick={() => { setShowSettingsMenu((v) => !v); setShowClassMenu(false); }}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#8F948C] transition hover:bg-[#222426] hover:text-white"
                type="button"
                aria-label="Settings"
                title="Settings"
              >
                <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="3" />
                  <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83 0 2 2 0 010-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 010-2.83 2 2 0 012.83 0l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 0 2 2 0 010 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z" />
                </svg>
              </button>
              {showSettingsMenu && (
                <div className="absolute right-0 top-full mt-1 w-52 bg-white rounded-xl border border-[#E3E5E0] shadow-lg z-30 py-1">
                  <div className="px-4 py-2 border-b border-[#F1F2EE]">
                    <p className="text-xs font-bold text-[#121314]">Account Settings</p>
                    <p className="text-[11px] text-[#8A8E89] truncate">{authUser?.email}</p>
                  </div>
                  <button
                    onClick={() => { setShowSettingsMenu(false); setShowPasswordModal(true); }}
                    className="w-full text-left px-4 py-2.5 text-sm font-semibold text-[#121314] hover:bg-[#FAFBF8] flex items-center gap-2"
                  >
                    <svg viewBox="0 0 24 24" className="h-4 w-4 text-[#5A5E63]" fill="none" stroke="currentColor" strokeWidth="2">
                      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0110 0v4" />
                    </svg>
                    Change Password
                  </button>
                  <button
                    onClick={() => { setShowSettingsMenu(false); router.push("/teacher/classes"); }}
                    className="w-full text-left px-4 py-2.5 text-sm font-semibold text-[#121314] hover:bg-[#FAFBF8] flex items-center gap-2"
                  >
                    <svg viewBox="0 0 24 24" className="h-4 w-4 text-[#5A5E63]" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M17 20h5v-2a4 4 0 00-3-3.87M9 20H4v-2a4 4 0 013-3.87m3-5.13a4 4 0 100-8 4 4 0 000 8zm6-2a3 3 0 100-6 3 3 0 000 6z" />
                    </svg>
                    Manage Classes
                  </button>
                </div>
              )}
              {showSettingsMenu && (
                <div className="fixed inset-0 z-20" onClick={() => setShowSettingsMenu(false)} />
              )}
            </div>

            <SupportLink icon className="flex h-9 w-9 items-center justify-center rounded-lg text-[#8F948C] transition hover:bg-[#222426] hover:text-white" />
            <FullscreenToggle icon className="h-9 w-9 rounded-lg text-[#8F948C] transition hover:bg-[#222426] hover:text-white" />
            <button
              onClick={async () => {
                await supabase.auth.signOut();
                router.push("/login");
              }}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-[#8F948C] transition hover:bg-[#222426] hover:text-white"
              type="button"
              aria-label="Log out"
              title="Log out"
            >
              <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2.25"><path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9" /></svg>
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-6 py-6 space-y-6">
        {schoolPreviewError && (
          <div
            className="rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900"
            role="alert"
          >
            {schoolPreviewError}
          </div>
        )}
        {progressLoadError && (
          <div className="rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm font-semibold text-red-800" role="alert">
            Student progress is temporarily unavailable. Existing results have not been replaced. {progressLoadError}
          </div>
        )}
        {classes.length === 0 ? (
          <div className="text-center py-20 bg-white rounded-2xl border border-[#E3E5E0]">
            <div className="mx-auto h-12 w-12 rounded-xl bg-teal-50 flex items-center justify-center mb-3">
              <svg viewBox="0 0 24 24" className="h-6 w-6 text-teal-600" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17 20h5v-2a4 4 0 00-3-3.87M9 20H4v-2a4 4 0 013-3.87m3-5.13a4 4 0 100-8 4 4 0 000 8zm6-2a3 3 0 100-6 3 3 0 000 6z" /></svg>
            </div>
            <p className="text-[#121314] font-bold mb-1">No classes yet</p>
            <p className="text-sm text-[#5A5E63] mb-5">Create your first class to start tracking students.</p>
            <button
              onClick={() => router.push("/teacher/classes/new")}
              className="px-5 py-2.5 rounded-lg bg-[#121314] text-white font-bold text-sm hover:bg-[#1E293B] transition"
            >
              Create Your First Class
            </button>
          </div>
        ) : (
          <>
            {/* View tabs on the left; year pills (curriculum) or roll count fill the right */}
            <div className="flex items-center justify-between gap-3 flex-wrap rounded-2xl border border-[#E3E5E0] bg-white px-3 py-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
              <div className="flex w-fit items-center gap-1 rounded-xl bg-[#F1F2EE] p-1">
                {([
                  { id: "live",       label: "Live Class" },
                  { id: "students",   label: "Students" },
                  { id: "diagnostic", label: "Diagnostic" },
                  { id: "curriculum", label: "Curriculum" },
                ] as const).map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setActiveTab(t.id)}
                    className={[
                      "px-4 py-1.5 rounded-lg font-bold text-sm whitespace-nowrap transition",
                      activeTab === t.id
                        ? "bg-[#121314] text-[var(--reliq-lime)] shadow-sm"
                        : "text-[#5A5E63] hover:text-[#121314]",
                    ].join(" ")}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {activeTab === "curriculum" ? (
                <div className="flex items-center gap-2">
                  <span className="shrink-0 text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#8A8E89]">Year</span>
                  <div className="flex w-fit items-center gap-0.5 overflow-x-auto rounded-xl bg-[#F1F2EE] p-1">
                    {YEAR_LEVELS.map((yr) => (
                      <button
                        key={yr}
                        onClick={() => setActiveYear(yr)}
                        className={[
                          "px-3 py-1.5 rounded-lg font-bold text-sm whitespace-nowrap transition",
                          activeYear === yr
                            ? "bg-[#121314] text-white shadow-sm"
                            : "text-[#5A5E63] hover:text-[#121314] hover:bg-white",
                        ].join(" ")}
                      >
                        {yr === "Prep" ? "Prep" : yr.replace("Year ", "Y")}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <span className="pr-1 text-xs font-semibold text-[#5A5E63]">
                  {classStudents.length} student{classStudents.length === 1 ? "" : "s"}
                </span>
              )}
            </div>

            {/* eslint-disable @typescript-eslint/no-explicit-any */}
            {activeTab === "live" ? (
              <LiveClassPanel
                key={selectedClass?.id ?? "none"}
                selectedClass={selectedClass ?? null}
                students={classStudents as any}
                progressRows={progress}
              />
            ) : activeTab === "curriculum" ? (
              <CurriculumExplorer
                yearLabel={activeYear}
                studentCount={classStudents.length}
                studentIds={classStudents.map((student) => student.id)}
                progress={progress as any}
                progressAvailable={!progressLoading && !progressLoadError}
              />
            ) : activeTab === "diagnostic" ? (
              <WholeMathsDiagnosticPanel
                selectedClass={selectedClass ?? null}
                students={classStudents}
                schoolName={schoolName}
                schoolLogo={schoolLogo}
              />
            ) : (
              <StrandStudentsPanel
                yearLabel={activeYear}
                students={classStudents as any}
                progress={progress as any}
                liveRows={liveRows as any}
                progressLoading={progressLoading}
                onRealmChange={setAnalyticsRealmId}
                onProgressChanged={() => selectedClassId ? loadClassData(selectedClassId, false) : undefined}
                progressAvailable={!progressLoading && !progressLoadError}
                report={{ className: selectedClass?.name ?? null, schoolName, schoolLogo }}
              />
            )}
            {/* eslint-enable @typescript-eslint/no-explicit-any */}
          </>
        )}
      </div>

      <style jsx global>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(-4px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>

      {/* ── Change Password Modal ── */}
      {showPasswordModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => { setShowPasswordModal(false); setPasswordError(null); setNewPassword(""); setConfirmPassword(""); }} />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6 z-10">
            <h2 className="text-lg font-black text-[#121314] mb-1">Change Password</h2>
            <p className="text-sm text-[#5A5E63] mb-5">Enter a new password for your account.</p>

            <div className="grid gap-3">
              <label className="grid gap-1">
                <span className="text-xs font-bold text-[#5A5E63]">New Password</span>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min. 6 characters"
                  className="w-full px-3 py-2.5 rounded-xl border border-[#E3E5E0] text-sm font-medium text-[#121314] outline-none focus:border-[#121314] transition"
                  autoFocus
                />
              </label>
              <label className="grid gap-1">
                <span className="text-xs font-bold text-[#5A5E63]">Confirm Password</span>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repeat new password"
                  className="w-full px-3 py-2.5 rounded-xl border border-[#E3E5E0] text-sm font-medium text-[#121314] outline-none focus:border-[#121314] transition"
                  onKeyDown={(e) => e.key === "Enter" && changePassword()}
                />
              </label>

              {passwordError && (
                <p className="text-sm font-bold text-red-600 text-center">{passwordError}</p>
              )}
              {passwordSuccess && (
                <p className="text-sm font-bold text-emerald-600 text-center">Password updated!</p>
              )}

              <div className="flex gap-2 mt-1">
                <button
                  type="button"
                  onClick={changePassword}
                  disabled={passwordSaving || passwordSuccess}
                  className="flex-1 py-2.5 rounded-xl bg-[#121314] text-white font-bold text-sm hover:bg-[#1E293B] transition disabled:opacity-50"
                >
                  {passwordSaving ? "Saving…" : passwordSuccess ? "Saved!" : "Save Password"}
                </button>
                <button
                  type="button"
                  onClick={() => { setShowPasswordModal(false); setPasswordError(null); setNewPassword(""); setConfirmPassword(""); }}
                  className="px-4 py-2.5 rounded-xl border border-[#E3E5E0] text-sm font-bold text-[#5A5E63] hover:bg-[#FAFBF8] transition"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showPlacements && (
        <PlacementManager
          selectedClass={selectedClass ? { id: selectedClass.id, name: selectedClass.name } : null}
          students={classStudents}
          onClose={() => setShowPlacements(false)}
        />
      )}

      {showSendRex && selectedClass ? <SendRexDialog classId={selectedClass.id} className={selectedClass.name} students={classStudents} onClose={() => setShowSendRex(false)} onSent={rexSent} /> : null}
      {showBattles && selectedClass ? <BattlesDialog className={selectedClass.name} students={classStudents} onClose={() => setShowBattles(false)} onSaved={battlesSaved} /> : null}
      {showLoginDetailsActions && selectedClass && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-[#121314]/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="student-login-details-title"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setShowLoginDetailsActions(false);
          }}
        >
          <div className="w-full max-w-md rounded-2xl border border-[#E3E5E0] bg-white p-6 shadow-[0_24px_70px_-24px_rgba(15,23,42,0.55)]">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="student-login-details-title" className="text-xl font-black text-[#121314]">
                  Student Login Details
                </h2>
                <p className="mt-1 text-sm text-[#5A5E63]">
                  {selectedClass.name} · {classStudents.length} students
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowLoginDetailsActions(false)}
                className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-[#E3E5E0] text-[#5A5E63] hover:bg-[#FAFBF8]"
                aria-label="Close student login details"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => {
                  setShowLoginDetailsActions(false);
                  void printAllLoginCards();
                }}
                className="flex min-h-28 flex-col items-start justify-between rounded-xl border border-[#C9CCC6] bg-white p-4 text-left hover:border-[#3D6600] hover:bg-[#F0FDFA]"
              >
                <Download className="h-6 w-6 text-[#3D6600]" />
                <span>
                  <span className="block font-black text-[#121314]">Save as PDF</span>
                  <span className="mt-1 block text-xs text-[#5A5E63]">Opens the cards; choose “Save as PDF” as the printer.</span>
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowLoginDetailsActions(false);
                  void printAllLoginCards();
                }}
                className="flex min-h-28 flex-col items-start justify-between rounded-xl border border-[#C9CCC6] bg-white p-4 text-left hover:border-[#3D6600] hover:bg-[#F0FDFA]"
              >
                <Printer className="h-6 w-6 text-[#3D6600]" />
                <span>
                  <span className="block font-black text-[#121314]">Print</span>
                  <span className="mt-1 block text-xs text-[#5A5E63]">Open the printable login cards.</span>
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {pinToast && (
        <div className="fixed bottom-6 left-1/2 z-[70] -translate-x-1/2 rounded-xl bg-[#121314] px-4 py-2.5 text-sm font-bold text-white shadow-[0_12px_32px_-8px_rgba(15,23,42,0.5)]">
          {pinToast}
        </div>
      )}
    </main>
  );
}
