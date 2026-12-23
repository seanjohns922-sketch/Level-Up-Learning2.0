"use client";

import { use, useEffect, useRef, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import {
  AdultField,
  AdultForgotPassword,
  AdultForm,
  AdultInfo,
  AdultLoginShell,
  AdultMessages,
  AdultModeLink,
  AdultModeSwitch,
  AdultSubmit,
} from "@/components/login/AdultLogin";
import { ExplorerSignIn, KidsSceneLoading, WelcomeBack, WhosHere } from "@/components/login/KidsLogin";
import { brandFontScope } from "@/lib/brand-fonts";
import { NEW_SIGN_IN_ENABLED } from "@/lib/new-sign-in";
import { forgetExplorer, rememberExplorer, rememberedExplorerKey, useRememberedExplorers, type RememberedExplorer } from "@/lib/remembered-explorers";
import { parseLoginAudience, type LoginAudience } from "@/lib/login-audience";
import { WEBSITE_URL } from "@/lib/website";
import ProductTagline from "@/components/brand/ProductTagline";
import ProductWordmark from "@/components/brand/ProductWordmark";
import { useRouter } from "next/navigation";
import { getAuthErrorMessage, isServiceUnavailableError, recoverAuthSessionError, supabase } from "@/lib/supabase";
import { clearActiveStudentSession, getActiveStudentIdentity, getActiveStudentProfile, hasActiveStudentSeenIntro, setActiveStudentProfile, setStudentSessionToken } from "@/lib/studentIdentity";
import { restoreStudentStateFromServer, StudentRestoreSupersededError } from "@/lib/student-progress-sync";
import { clearScopedProgress, isPlacementComplete, readProgress } from "@/data/progress";
import { clearScopedProgramStore } from "@/lib/program-progress";
import { resolveStudentNameParts } from "@/lib/studentName";
import { normalizeSchoolYearLabel, normalizeWorkingLevelLabel } from "@/lib/studentLevelLabel";
import { deactivateDemoPreviewMode, isDemoAccessFeatureEnabled } from "@/lib/demo-mode";
import { bootstrapDemoPreview } from "@/lib/demo-preview-bootstrap";
import { resolveStudentDestination } from "@/lib/student-destination";
import { fetchPendingStudentDiagnostic } from "@/lib/whole-maths-diagnostic-client";
import { clearDiagnosticHandoffPause } from "@/lib/diagnostic-handoff";
import { tryNormalizeStarpathLevel } from "@/lib/starpath-levels";
import { buildStarpathWorldHref, STARPATH_REALM_ID } from "@/lib/starpath-routes";
import { SCHOOLS_EMAIL, SUPPORT_EMAIL, supportMailto } from "@/lib/contact";
import { SCHOOLS_OUT_MESSAGE } from "@/lib/school-hours-gate";

type DemoAccessDebug = {
  featureEnabledRaw?: string | null;
  hasExpectedCode?: boolean;
  expectedCodeLength?: number;
  submittedCodeLength?: number;
  submittedTrimmedLength?: number;
  trimmedComparisonPasses?: boolean;
  status?: number;
  contentType?: string | null;
  rawText?: string | null;
  error?: string | null;
  message?: string | null;
};

function normalizeClassCode(code: string) {
  return code.replace(/\s+/g, "").trim().toUpperCase();
}

const PENDING_PARENT_EXPLORER_CODE_KEY = "lul_pending_parent_explorer_code_v1";
// Set by the student login guards after too many wrong access codes
// (migration 20261126110000_student_login_attempt_limits).
const STUDENT_LOGIN_LOCKED_HINT = "student_login_locked";
const HOME_LEVELS_NEEDED_HINT = "home_levels_needed";
const SCHOOL_HOURS_CLOSED_HINT = "school_hours_closed";

function normalizeExplorerCode(code: string) {
  return code.toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 13);
}

function retainPendingParentExplorerCode(code: string) {
  if (typeof window === "undefined") return;
  const normalized = normalizeExplorerCode(code);
  if (normalized) window.sessionStorage.setItem(PENDING_PARENT_EXPLORER_CODE_KEY, normalized);
}

function hasPendingParentExplorerCode() {
  if (typeof window === "undefined") return false;
  return Boolean(window.sessionStorage.getItem(PENDING_PARENT_EXPLORER_CODE_KEY)?.trim());
}

function persistStudentIdentity(args: {
  studentId: string;
  classId: string | null;
  displayName: string;
  yearLevel: string;
}) {
  try {
    setActiveStudentProfile(args.studentId, args.classId, {
      displayName: args.displayName,
      yearLevel: args.yearLevel,
    });
    const activeIdentity = getActiveStudentIdentity();
    const activeProfile = getActiveStudentProfile();
    if (activeIdentity.studentId !== args.studentId || activeProfile?.studentId !== args.studentId) {
      throw new Error("active student profile did not persist");
    }

    return true;
  } catch (error) {
    console.warn("[Login] Student bootstrap storage failed", error);
    clearActiveStudentSession();
    return false;
  }
}

function summarizeProgress(progress: ReturnType<typeof readProgress>) {
  return progress
    ? {
        status: progress.status ?? null,
        year: progress.year ?? null,
        week: progress.assignedWeek ?? null,
        placementComplete: progress.placementComplete ?? null,
      }
    : null;
}

/* ── Shared input wrapper (defined outside LoginPage to avoid remounts) ── */
function InputField({ children }: { children: React.ReactNode }) {
  return <div className="relative">{children}</div>;
}

type LoginSearchParams = Promise<Record<string, string | string[] | undefined>>;

const AUDIENCE_TABS: ReadonlyArray<{ value: LoginAudience; label: string }> = [
  { value: "student", label: "Student" },
  { value: "teacher", label: "Educator" },
  { value: "parent", label: "Parent" },
];

/** Links that already say who is signing in (or carry a reset, class code, error or demo) skip "Who's here?". */
function linkSkipsWhosHere(params: Awaited<LoginSearchParams>) {
  return ["as", "recovery", "code", "error"].some((key) => params[key] !== undefined) || params.demo === "1";
}

// The Capacitor target is iPad-only. Safari on the same device uses web sign-in.
// The bridge stays fixed for the document lifetime. Hydrate from the student loading scene.
function subscribeToPlatform() {
  return () => {};
}

function isNativeIPad() {
  const bridge = (globalThis as { Capacitor?: { getPlatform?: () => string } }).Capacitor;
  return bridge?.getPlatform?.() === "ios";
}

export default function LoginPage({ searchParams }: { searchParams: LoginSearchParams }) {
  const router = useRouter();
  // Website and email links choose the screen (?as=student|educator|parent), and
  // reset links do too (?recovery=). Reading them here, not in an effect, means
  // the server sends the right screen first. Invite emails add &invite=1.
  const params = use(searchParams);
  const linkedAudience = parseLoginAudience(params.as) ?? parseLoginAudience(params.recovery);
  const [tab, setTab] = useState<LoginAudience>(linkedAudience ?? "student");
  const [teacherMode, setTeacherMode] = useState<"login" | "activate">(
    linkedAudience === "teacher" && params.invite === "1" ? "activate" : "login",
  );
  const [teacherEmail, setTeacherEmail] = useState("");
  const [teacherPassword, setTeacherPassword] = useState("");
  const [teacherName, setTeacherName] = useState("");
  const [teacherSchoolCode, setTeacherSchoolCode] = useState("");
  const [teacherResetNotice, setTeacherResetNotice] = useState<string | null>(null);
  const [teacherResetLoading, setTeacherResetLoading] = useState(false);
  const [parentMode, setParentMode] = useState<"login" | "signup">("login");
  const [parentFirstName, setParentFirstName] = useState("");
  const [parentLastName, setParentLastName] = useState("");
  const [parentEmail, setParentEmail] = useState("");
  const [parentPassword, setParentPassword] = useState("");
  const [parentError, setParentError] = useState<string | null>(null);
  const [parentNotice, setParentNotice] = useState<string | null>(null);
  const [parentLoading, setParentLoading] = useState(false);
  const [parentResetLoading, setParentResetLoading] = useState(false);
  const [parentLinkExisting, setParentLinkExisting] = useState(false);
  const [parentExplorerCode, setParentExplorerCode] = useState("");
  const [parentStudentPin, setParentStudentPin] = useState("");
  const [passwordRecoveryMode, setPasswordRecoveryMode] = useState(false);
  const [recoveryAudience, setRecoveryAudience] = useState<"teacher" | "parent">("teacher");
  const [recoveryPassword, setRecoveryPassword] = useState("");
  const [recoveryConfirmPassword, setRecoveryConfirmPassword] = useState("");
  const [recoveryError, setRecoveryError] = useState<string | null>(null);
  const [recoverySaving, setRecoverySaving] = useState(false);
  const [recoverySuccess, setRecoverySuccess] = useState<string | null>(null);

  const [studentCode, setStudentCode] = useState(() => {
    if (typeof window === "undefined") return "";
    return new URLSearchParams(window.location.search).get("code") ?? "";
  });
  const [studentLoginMode, setStudentLoginMode] = useState<"school" | "home">("school");
  const [studentName, setStudentName] = useState("");
  const [studentPin, setStudentPin] = useState("");
  const [studentError, setStudentError] = useState<string | null>(null);
  const [studentBootstrapState, setStudentBootstrapState] = useState<"idle" | "loading" | "resolved" | "error">("idle");
  const studentLoginAttemptRef = useRef(0);
  const [showPin, setShowPin] = useState(false);
  const doorTapCountRef = useRef(0);
  const lastDoorTapAtRef = useRef(0);
  const [showDemoModal, setShowDemoModal] = useState(false);
  const [demoCode, setDemoCode] = useState("");
  const [demoError, setDemoError] = useState<string | null>(null);
  const [demoDebug, setDemoDebug] = useState<DemoAccessDebug | null>(null);
  const [demoSubmitting, setDemoSubmitting] = useState(false);
  const demoQueryHandledRef = useRef(false);

  const [teacherError, setTeacherError] = useState<string | null>(null);
  const [teacherLoading, setTeacherLoading] = useState(false);
  const demoAccessEnabled = isDemoAccessFeatureEnabled();

  // The new sign-in (lib/new-sign-in.ts; on unless the flag is "false").
  const nativeIPad = useSyncExternalStore(subscribeToPlatform, isNativeIPad, () => false);
  const [showWhosHere, setShowWhosHere] = useState(() => NEW_SIGN_IN_ENABLED && !linkSkipsWhosHere(params));
  // A class code link goes straight to the Explorer sign-in, past Welcome back.
  const [kidsScreen, setKidsScreen] = useState<"welcome" | "explorer">(params.code === undefined ? "welcome" : "explorer");
  const [selectedExplorerKey, setSelectedExplorerKey] = useState<string | null>(null);
  const rememberedExplorers = useRememberedExplorers();

  useEffect(() => {
    console.log("[DemoAccess] demo enabled:", demoAccessEnabled);
  }, [demoAccessEnabled]);

  useEffect(() => {
    if (!demoAccessEnabled || demoQueryHandledRef.current || typeof window === "undefined") return;
    demoQueryHandledRef.current = true;
    if (new URLSearchParams(window.location.search).get("demo") === "1") {
      queueMicrotask(() => setShowDemoModal(true));
    }
  }, [demoAccessEnabled]);

  useEffect(() => {
    if (showDemoModal) {
      console.log("[DemoAccess] modal opened");
    }
  }, [showDemoModal]);

  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        const audience =
          typeof window !== "undefined" &&
          new URLSearchParams(window.location.search).get("recovery") === "parent"
            ? "parent"
            : "teacher";
        setRecoveryAudience(audience);
        setTab(audience);
        if (audience === "parent") {
          setParentMode("login");
        } else {
          setTeacherMode("login");
        }
        setPasswordRecoveryMode(true);
        setTeacherError(null);
        setTeacherResetNotice(null);
        setParentError(null);
        setParentNotice(null);
        setRecoveryError(null);
        setRecoverySuccess(null);
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  async function handleTeacherSignup() {
    if (
      !teacherEmail ||
      !teacherPassword ||
      !teacherName.trim() ||
      !teacherSchoolCode.trim()
    ) {
      setTeacherError(
        "Enter your name, invited email, new password and School Code.",
      );
      return;
    }
    setTeacherError(null);
    setTeacherResetNotice(null);
    setTeacherLoading(true);
    const { data: signUpData, error: signUpErr } = await supabase.auth.signUp({
      email: teacherEmail,
      password: teacherPassword,
      options: { data: { display_name: teacherName || teacherEmail, role: "teacher" } },
    });
    // An email that already has a RELIQ account (a parent login, or another
    // school) can't be activated again: Supabase either rejects it or returns a
    // user with no identities and sends nothing. Those staff join by logging in
    // with their existing password and the School Code instead.
    const existingAccount = signUpErr
      ? /already (been )?registered|already exists/i.test(signUpErr.message)
      : signUpData.user?.identities?.length === 0;
    if (existingAccount) {
      setTeacherMode("login");
      setTeacherPassword("");
      setTeacherResetNotice(
        "This email already has a RELIQ account. Log in with your existing password and the same School Code to join the school. Use Forgot password if you need a new one.",
      );
      setTeacherLoading(false);
      return;
    }
    if (signUpErr) {
      setTeacherError(getAuthErrorMessage(signUpErr, "Account activation failed. Please try again."));
      setTeacherLoading(false);
      return;
    }
    const userId = signUpData.user?.id;
    if (!userId) { setTeacherError("Account activation failed. Please try again."); setTeacherLoading(false); return; }

    if (!signUpData.session?.access_token) {
      setTeacherMode("login");
      setTeacherResetNotice(
        "Check your email to verify the account, then log in with the password you created and the same School Code.",
      );
      setTeacherLoading(false);
      return;
    }

    const activated = await activateSchoolMembership();
    if (!activated) {
      setTeacherLoading(false);
      return;
    }
    await routeAuthenticatedEducator(signUpData.session.access_token);
  }

  async function routeAuthenticatedEducator(accessToken: string) {
    try {
      const adminResponse = await fetch("/api/admin-session", {
        method: "POST",
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (adminResponse.ok) {
        window.location.assign("/admin");
        return true;
      }

      const response = await fetch("/api/school-preview-session", {
        method: "POST",
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const result = (await response.json().catch(() => null)) as
        | { destination?: string; error?: unknown }
        | null;
      if (response.ok && result?.destination) {
        window.location.assign(result.destination);
        return true;
      }
      setTeacherError(getAuthErrorMessage(
        result?.error,
        "No active school membership was found. Use Activate Invite if this is your first login.",
      ));
    } catch {
      setTeacherError("School access could not be verified. Please try again.");
    }
    setTeacherLoading(false);
    return false;
  }

  async function activateSchoolMembership() {
    const schoolCode = teacherSchoolCode.trim().toUpperCase();
    if (!schoolCode) {
      setTeacherError("Enter the School Code from your invitation.");
      return false;
    }
    const { error } = await supabase.rpc(
      "activate_school_membership_with_code",
      { p_school_code: schoolCode },
    );
    if (error) {
      setTeacherError(getAuthErrorMessage(error, "School activation failed. Check the School Code and try again."));
      return false;
    }
    return true;
  }

  async function handleTeacherLogin() {
    if (!teacherEmail || !teacherPassword) {
      setTeacherError("Enter your email and password.");
      return;
    }
    setTeacherError(null);
    setTeacherLoading(true);
    let { data, error: signInErr } = await supabase.auth.signInWithPassword({ email: teacherEmail, password: teacherPassword });
    if (signInErr && recoverAuthSessionError(signInErr)) {
      ({ data, error: signInErr } = await supabase.auth.signInWithPassword({ email: teacherEmail, password: teacherPassword }));
    }
    if (signInErr) {
      setTeacherError(getAuthErrorMessage(signInErr, "Login could not be completed. Please try again."));
      setTeacherLoading(false);
      return;
    }
    if (data?.user && data.session?.access_token) {
      if (data.user.app_metadata?.demo_access === true) {
        const activated = await activateDemoAccount(
          data.session.access_token,
          typeof data.user.user_metadata?.display_name === "string"
            ? data.user.user_metadata.display_name
            : "Demo Preview",
        );
        if (!activated) setTeacherLoading(false);
        return;
      }
      if (teacherSchoolCode.trim()) {
        const activated = await activateSchoolMembership();
        if (!activated) {
          setTeacherLoading(false);
          return;
        }
      }
      await routeAuthenticatedEducator(data.session.access_token);
      return;
    }
    setTeacherError("Login failed.");
    setTeacherLoading(false);
  }

  async function activateDemoAccount(accessToken: string, fallbackDisplayName: string) {
    try {
      const response = await fetch("/api/demo-access", {
        method: "POST",
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const result = (await response.json().catch(() => null)) as
        | { displayName?: string; error?: unknown }
        | null;
      if (!response.ok) {
        setTeacherError(getAuthErrorMessage(result?.error, "Demo access could not be verified."));
        return false;
      }

      bootstrapDemoPreview(result?.displayName || fallbackDisplayName);
      const { error: signOutError } = await supabase.auth.signOut({ scope: "local" });
      if (signOutError) {
        deactivateDemoPreviewMode();
        setTeacherError("Demo access could not be isolated from the login session. Please try again.");
        return false;
      }
      router.push("/world?teacher_preview=1");
      return true;
    } catch {
      setTeacherError("Demo access could not be activated. Please try again.");
      return false;
    }
  }

  async function handlePasswordReset(audience: "teacher" | "parent") {
    const email = (audience === "parent" ? parentEmail : teacherEmail).trim();
    if (!email) {
      if (audience === "parent") {
        setParentError("Enter your parent email first.");
      } else {
        setTeacherError("Enter your email first.");
      }
      return;
    }

    if (audience === "parent") {
      setParentError(null);
      setParentNotice(null);
      setParentResetLoading(true);
    } else {
      setTeacherError(null);
      setTeacherResetNotice(null);
      setTeacherResetLoading(true);
    }
    const redirectTo =
      typeof window !== "undefined"
        ? `${window.location.origin}/login?recovery=${audience}`
        : undefined;
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo,
    });
    if (audience === "parent") {
      setParentResetLoading(false);
    } else {
      setTeacherResetLoading(false);
    }

    if (error) {
      const message = getAuthErrorMessage(error, "The reset link could not be sent. Please try again.");
      if (audience === "parent") {
        setParentError(message);
      } else {
        setTeacherError(message);
      }
      return;
    }

    const notice = "If an account exists for that email, a reset link has been sent.";
    if (audience === "parent") {
      setParentNotice(notice);
    } else {
      setTeacherResetNotice(notice);
    }
  }

  async function handleTeacherPasswordReset() {
    await handlePasswordReset("teacher");
  }

  async function handleParentPasswordReset() {
    await handlePasswordReset("parent");
  }

  async function handleParentAuthentication() {
    const email = parentEmail.trim();
    const firstName = parentFirstName.trim();
    const lastName = parentLastName.trim();
    if (!email || !parentPassword) {
      setParentError("Enter your parent email and password.");
      return;
    }
    if (parentMode === "signup" && (!firstName || !lastName)) {
      setParentError("Enter your first and last name.");
      return;
    }
    if (
      parentMode === "signup" &&
      parentLinkExisting &&
      (parentExplorerCode.replace(/-/g, "").length !== 11 || parentStudentPin.length !== 4)
    ) {
      setParentError("Enter the child’s complete Explorer Code and 4-digit password.");
      return;
    }

    setParentError(null);
    setParentNotice(null);
    setParentLoading(true);

    if (parentMode === "signup") {
      const { data, error } = await supabase.auth.signUp({
        email,
        password: parentPassword,
        options: {
          data: {
            role: "parent",
            first_name: firstName,
            last_name: lastName,
            display_name: `${firstName} ${lastName}`,
          },
        },
      });

      if (error) {
        setParentError(getAuthErrorMessage(error, "Parent account creation failed. Please try again."));
        setParentLoading(false);
        return;
      }

      if (!data.session) {
        if (parentLinkExisting) {
          retainPendingParentExplorerCode(parentExplorerCode);
          setParentStudentPin("");
        }
        setParentMode("login");
        setParentNotice(
          parentLinkExisting
            ? "Check your email to verify your account, then log in. You’ll re-enter the child’s 4-digit password to finish linking."
            : "Check your email to verify your account, then log in."
        );
        setParentLoading(false);
        return;
      }

      if (parentLinkExisting) {
        const { data: preview, error: previewError } = await supabase.rpc("preview_parent_child_link", {
          p_explorer_code: parentExplorerCode,
        });
        if (previewError || !preview || preview.matched !== true) {
          retainPendingParentExplorerCode(parentExplorerCode);
          setParentStudentPin("");
          router.push("/parent/link");
          return;
        }

        if (preview.alreadyLinked !== true) {
          const { data: linked, error: linkError } = await supabase.rpc("confirm_parent_child_link", {
            p_explorer_code: parentExplorerCode,
            p_student_pin: parentStudentPin,
            p_relationship: "guardian",
          });
          if (linkError || !linked || linked.linked !== true) {
            retainPendingParentExplorerCode(parentExplorerCode);
            setParentStudentPin("");
            router.push("/parent/link");
            return;
          }
        }
        window.sessionStorage.removeItem(PENDING_PARENT_EXPLORER_CODE_KEY);
        setParentStudentPin("");
      }

      router.push("/parent");
      return;
    }

    let { data, error } = await supabase.auth.signInWithPassword({
      email,
      password: parentPassword,
    });
    if (error && recoverAuthSessionError(error)) {
      ({ data, error } = await supabase.auth.signInWithPassword({
        email,
        password: parentPassword,
      }));
    }

    if (error || !data.session) {
      setParentError(getAuthErrorMessage(error, "Parent login failed. Please try again."));
      setParentLoading(false);
      return;
    }

    // A correct password is not enough: the account must be a parent account.
    // Ask the parent gate directly; only its refusals stop sign-in (a network
    // hiccup lets a real parent through to Parent Home, which shows its own error).
    const { error: accessError } = await supabase.rpc("get_parent_home_snapshot");
    const refusal = accessError?.message ?? "";
    if (refusal.includes("Parent access required") || refusal.includes("Account unavailable")) {
      await supabase.auth.signOut();
      setParentError(refusal.includes("Parent access required")
        ? "That email belongs to a teacher or school account, not a parent account. Use Educator log in, or create a parent account."
        : `This account isn't active yet. Email ${SUPPORT_EMAIL} and we'll switch it on.`);
      setParentLoading(false);
      return;
    }

    router.push(hasPendingParentExplorerCode() ? "/parent/link" : "/parent");
  }

  async function handleRecoveredPasswordUpdate() {
    setRecoveryError(null);
    setRecoverySuccess(null);

    if (recoveryPassword.length < 6) {
      setRecoveryError("Password must be at least 6 characters.");
      return;
    }

    if (recoveryPassword !== recoveryConfirmPassword) {
      setRecoveryError("Passwords do not match.");
      return;
    }

    setRecoverySaving(true);
    const { error } = await supabase.auth.updateUser({ password: recoveryPassword });
    setRecoverySaving(false);

    if (error) {
      setRecoveryError(getAuthErrorMessage(error, "Password update failed. Please try again."));
      return;
    }

    setRecoverySuccess("Password updated. Redirecting...");
    setRecoveryPassword("");
    setRecoveryConfirmPassword("");
    setTimeout(() => {
      router.replace(recoveryAudience === "parent" ? "/parent" : "/teacher/dashboard");
    }, 900);
  }

  async function handleStudentLogin() {
    if (studentBootstrapState === "loading") return;

    const loginAttempt = ++studentLoginAttemptRef.current;
    const isCurrentAttempt = () => studentLoginAttemptRef.current === loginAttempt;
    const failCurrentAttempt = (message: string, clearSession = false) => {
      if (!isCurrentAttempt()) return;
      if (clearSession) clearActiveStudentSession();
      setStudentError(message);
      setStudentBootstrapState("error");
    };

    setStudentError(null);
    setStudentBootstrapState("loading");
    const normalizedCode = normalizeClassCode(studentCode);
    const displayName = studentName.trim();
    const name = displayName;
    const pin = studentPin.trim();

    if ((studentLoginMode === "school" && !normalizedCode) || !name || pin.length !== 4) {
      failCurrentAttempt(studentLoginMode === "school" ? "Please enter class code, username, and password." : "Please enter username and password.");
      return;
    }

    let studentRows;
    let studentErr;
    if (studentLoginMode === "home") {
      ({ data: studentRows, error: studentErr } = await supabase.rpc("home_student_login_lookup", {
        p_username: displayName.trim(),
        p_pin: pin,
      }));
    } else {
      const { data: lookupRows, error: classLookupError } = await supabase.rpc("find_class_by_code", { input_code: normalizedCode });
      const cls = Array.isArray(lookupRows) ? lookupRows[0] ?? null : null;
      if (!isCurrentAttempt()) return;
      if (classLookupError) {
        failCurrentAttempt(isServiceUnavailableError(classLookupError) ? "The login service is temporarily unavailable. Please try again shortly." : "The class could not be checked. Please try again.");
        return;
      }
      if (!cls) {
        failCurrentAttempt("Class code not found.");
        return;
      }
      ({ data: studentRows, error: studentErr } = await supabase.rpc("student_login_lookup", {
        p_class_id: cls.id,
        p_display_name: displayName.trim(),
        p_pin: pin,
      }));
    }

    const student = Array.isArray(studentRows) ? studentRows[0] : studentRows;
    if (!isCurrentAttempt()) return;
    if (studentErr?.hint === SCHOOL_HOURS_CLOSED_HINT) {
      failCurrentAttempt(SCHOOLS_OUT_MESSAGE);
      return;
    }
    if (studentErr?.hint === HOME_LEVELS_NEEDED_HINT) {
      failCurrentAttempt("You're almost ready! Ask your parent to choose your starting levels in RELIQ, then try again.");
      return;
    }
    if (studentErr) {
      failCurrentAttempt(
        studentErr.hint === STUDENT_LOGIN_LOCKED_HINT
          ? studentLoginMode === "home"
            ? "Too many tries. Wait 15 minutes, or ask your parent to check your login details."
            : "Too many tries. Wait 15 minutes, or ask your teacher to check your login details."
          : isServiceUnavailableError(studentErr)
            ? "The login service is temporarily unavailable. Please try again shortly."
            : "Your login details could not be checked. Please try again.",
      );
      return;
    }
    if (!student?.student_id) {
      failCurrentAttempt(studentLoginMode === "home" ? "Username or password not recognised. Ask your parent to check your login details." : "Username or password not recognised. Ask your teacher to check your details.");
      return;
    }
    if (!student.session_token) {
      failCurrentAttempt("A secure student session could not be created. Please try again.");
      return;
    }

    const explicitWorkingYear = normalizeWorkingLevelLabel(student.working_level) ?? null;
    const legacyWorkingYear = normalizeWorkingLevelLabel(student.year_level) ?? null;
    const studentWorkingYear = explicitWorkingYear ?? legacyWorkingYear;
    const studentSchoolYear =
      normalizeSchoolYearLabel(student.school_year_level) ??
      normalizeSchoolYearLabel(student.year_level) ??
      null;
    const resolvedStudentName = resolveStudentNameParts(student).displayName || displayName;
    const resolvedYearLevel = studentSchoolYear ?? studentWorkingYear ?? "Year 1";

    // A real student session must never inherit Demo Mode from another user of
    // the same browser. Clear both the local preview marker and demo cookie
    // before establishing the student's canonical identity.
    deactivateDemoPreviewMode();

    // An educator or parent still signed in on this browser would be sent instead of
    // the student's session, and the database would refuse the student's own data.
    const { error: adultSignOutError } = await supabase.auth.signOut({ scope: "local" });
    if (!isCurrentAttempt()) return;
    if (adultSignOutError) {
      failCurrentAttempt("Another account is signed in on this device. Please refresh and try again.");
      return;
    }

    // Clear only the incoming student's cache. Other students' scoped records
    // remain isolated and available for their own next login.
    clearScopedProgress(student.student_id);
    clearScopedProgramStore(student.student_id);
    setStudentSessionToken(student.session_token);
    if (!persistStudentIdentity({
      studentId: student.student_id,
      classId: student.class_id,
      displayName: resolvedStudentName,
      yearLevel: resolvedYearLevel,
    })) {
      failCurrentAttempt("This device could not save your session. Please allow browser storage, refresh, and try again.", true);
      return;
    }
    if (NEW_SIGN_IN_ENABLED) {
      rememberExplorer({
        firstName: resolveStudentNameParts(student).firstName || displayName,
        yearLabel: resolvedYearLevel,
        username: displayName,
        method: studentLoginMode,
        classCode: studentLoginMode === "school" ? normalizedCode : null,
      });
    }

    try {
      clearDiagnosticHandoffPause();
      const pendingDiagnostic = await fetchPendingStudentDiagnostic(student.student_id);
      if (!isCurrentAttempt()) return;
      if (pendingDiagnostic) {
        setStudentBootstrapState("resolved");
        router.push("/diagnostic");
        return;
      }
    } catch (error) {
      console.warn("[Login] Could not check assigned diagnostic", error);
      failCurrentAttempt("We could not check your assigned school assessment. Please try again.", true);
      return;
    }

    let progress: ReturnType<typeof readProgress> = null;
    let introSeen = false;
    let progressSource: "progress_snapshot" | "none" = "none";
    let restoredRowsSummary: unknown[] = [];
    try {
      const restored = await restoreStudentStateFromServer(student.student_id, "number");
      if (!isCurrentAttempt()) return;
      const measurementRestored = await restoreStudentStateFromServer(student.student_id, "measurement");
      if (!isCurrentAttempt()) return;
      const spaceRestored = await restoreStudentStateFromServer(student.student_id, "space");
      if (!isCurrentAttempt()) return;
      if (restored.progress) {
        progress = restored.progress;
        progressSource = "progress_snapshot";
      }
      introSeen = restored.introSeen;
      restoredRowsSummary = restored.rows.map((row) => ({
        realm_id: row.realm_id,
        is_current: row.is_current,
        year: row.year,
        status: row.status,
        week: row.week,
        placement_complete: row.placement_complete,
        assigned_week: row.assigned_week,
        has_seen_intro: row.has_seen_intro,
        pretest_score: row.pretest_score,
      }));
      restoredRowsSummary.push(...measurementRestored.rows.map((row) => ({
        realm_id: row.realm_id,
        is_current: row.is_current,
        year: row.year,
        status: row.status,
        week: row.week,
        placement_complete: row.placement_complete,
        assigned_week: row.assigned_week,
        pretest_score: row.pretest_score,
      })));
      restoredRowsSummary.push(...spaceRestored.rows.map((row) => ({
        realm_id: row.realm_id,
        is_current: row.is_current,
        year: row.year,
        status: row.status,
        week: row.week,
        placement_complete: row.placement_complete,
        assigned_week: row.assigned_week,
        pretest_score: row.pretest_score,
      })));
    } catch (error) {
      if (error instanceof StudentRestoreSupersededError || !isCurrentAttempt()) return;
      console.warn("[Login] Authoritative student progress restore failed", error);
      failCurrentAttempt("We could not load your saved progress. Please try again.", true);
      return;
    }

    if (!progress) {
      failCurrentAttempt("Your learning placement is not ready yet. Please ask your teacher to check your starting level, then try again.", true);
      return;
    }

    const placementComplete = isPlacementComplete(progress);

    const dest = resolveStudentDestination({
      progress,
      introSeen,
      fallbackYear: studentWorkingYear ?? studentSchoolYear ?? "Year 1",
    });
    console.log("[LoginRouteDebug]", {
      student_id: student.student_id,
      student_table: {
        working_level: student.working_level ?? null,
        school_year_level: student.school_year_level ?? null,
      },
      localStorage_after_switch: {
        introSeenForStudent: hasActiveStudentSeenIntro(student.student_id),
        progress: summarizeProgress(readProgress()),
      },
      progress_snapshot_rows: restoredRowsSummary,
      resolved: {
        hasSeenIntro: introSeen,
        hasSeenIntroSource: "students_table",
        placementComplete,
        placementCompleteSource: progressSource === "progress_snapshot" ? "progress_snapshot.placement_complete" : progressSource,
        progressStatus: progress?.status ?? null,
        progressStatusSource: progressSource,
        progressYear: progress?.year ?? null,
        progressYearSource: progressSource === "progress_snapshot" ? "progress_snapshot.year" : progressSource,
        progressWeek: progress?.assignedWeek ?? null,
        progressWeekSource: progressSource === "progress_snapshot" ? "progress_snapshot.assigned_week/week" : progressSource,
      },
      route: dest,
    });
    if (!isCurrentAttempt() || getActiveStudentIdentity().studentId !== student.student_id) return;
    setStudentBootstrapState("resolved");
    router.push(dest);
  }

  function registerSecretDoorTap(source: "click" | "pointer" | "touch") {
    if (!demoAccessEnabled) {
      console.log("[DemoAccess] tap ignored because feature is disabled");
      return;
    }

    const now = Date.now();
    if (now - lastDoorTapAtRef.current < 300) {
      return;
    }
    lastDoorTapAtRef.current = now;

    setDemoError(null);
    doorTapCountRef.current += 1;
    console.log("[DemoAccess] hotspot click count", {
      source,
      count: doorTapCountRef.current,
    });
    if (doorTapCountRef.current >= 5) {
      doorTapCountRef.current = 0;
      setShowDemoModal(true);
    }
  }

  async function handleDemoAccess() {
    if (!demoAccessEnabled || !demoCode.trim()) return;
    setDemoSubmitting(true);
    setDemoError(null);
    setDemoDebug(null);
    try {
      const response = await fetch("/api/demo-access", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: demoCode.trim() }),
      });
      const contentType = response.headers.get("content-type");
      let payload: { ok?: boolean; debug?: DemoAccessDebug; error?: string; message?: string } | null = null;
      let rawText: string | null = null;

      if (contentType?.includes("application/json")) {
        payload = (await response.json()) as { ok?: boolean; debug?: DemoAccessDebug; error?: string; message?: string };
      } else {
        rawText = await response.text();
      }

      if (!response.ok) {
        setDemoDebug({
          ...(payload?.debug ?? {}),
          status: response.status,
          contentType,
          rawText,
          error: payload?.error ?? null,
          message: payload?.message ?? null,
        });
        setDemoError("Access code not recognised.");
        setDemoSubmitting(false);
        return;
      }

      bootstrapDemoPreview();
      setShowDemoModal(false);
      setDemoCode("");
      const search = new URLSearchParams(window.location.search);
      const requestedReturn = search.get("returnTo");
      let demoDestination = "/world?teacher_preview=1";
      if (requestedReturn?.startsWith("/") && !requestedReturn.startsWith("//")) {
        const candidate = new URL(requestedReturn, window.location.origin);
        const selectedLevel = tryNormalizeStarpathLevel(candidate.searchParams.get("level"));
        if (
          candidate.origin === window.location.origin &&
          candidate.pathname === "/starpath" &&
          candidate.searchParams.get("realm_id") === STARPATH_REALM_ID &&
          candidate.searchParams.get("destination") === "world" &&
          selectedLevel
        ) {
          demoDestination = buildStarpathWorldHref({ selectedLevel });
        }
      }
      router.push(demoDestination);
    } catch {
      setDemoError("Demo access could not be activated.");
    } finally {
      setDemoSubmitting(false);
    }
  }

  const inputCls =
    "w-full px-4 py-3 rounded-xl text-[15px] text-white font-medium placeholder-white/30 bg-transparent border border-white/15 focus:outline-none focus:border-amber-400/50 focus:bg-white/[0.03] transition-all duration-200";

  function openStudentSignIn() {
    setShowWhosHere(false);
    setTab("student");
  }

  function openGrownUpSignIn(audience: "teacher" | "parent" = "parent") {
    setShowWhosHere(false);
    setTab(audience);
  }

  function changeParentMode(mode: "login" | "signup") {
    if (mode === "signup" && process.env.NEXT_PUBLIC_APP_ENV === "staging") {
      window.location.assign("/trial");
      return;
    }
    setParentMode(mode);
    setParentError(null);
    setParentNotice(null);
  }

  function changeTeacherMode(mode: "login" | "activate") {
    setTeacherMode(mode);
    setTeacherError(null);
    setTeacherResetNotice(null);
  }

  function startFreeTrial() {
    openGrownUpSignIn("parent");
    changeParentMode("signup");
  }

  function changeStudentLoginMode(mode: "school" | "home") {
    setStudentLoginMode(mode);
    setStudentError(null);
  }

  function selectRememberedExplorer(explorer: RememberedExplorer) {
    setSelectedExplorerKey(rememberedExplorerKey(explorer));
    setStudentLoginMode(explorer.method);
    setStudentCode(explorer.classCode ?? "");
    setStudentName(explorer.username);
    setStudentPin("");
    setStudentError(null);
  }

  function forgetRememberedExplorer(key: string) {
    forgetExplorer(key);
    if (key === selectedExplorerKey) {
      setSelectedExplorerKey(null);
      setStudentPin("");
      setStudentError(null);
    }
  }

  function signInSomeoneElse() {
    setSelectedExplorerKey(null);
    setStudentCode("");
    setStudentName("");
    setStudentPin("");
    setStudentError(null);
    setKidsScreen("explorer");
  }

  const demoModal = showDemoModal ? (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/55 px-6">
      <div className="w-full max-w-md rounded-[28px] border border-white/12 bg-[#111827]/95 p-6 shadow-[0_24px_80px_rgba(0,0,0,0.45)] backdrop-blur-xl">
        <div className="mb-5">
          <div className="text-[11px] font-bold uppercase tracking-[0.24em] text-amber-300/70">Demo Access</div>
          <h2 className="mt-2 text-2xl font-black text-white">Enter access code</h2>
        </div>

        <label className="grid gap-1.5">
          <span className="text-[11px] font-bold text-white/45 uppercase tracking-widest pl-1">Access Code</span>
          <input
            value={demoCode}
            onChange={(event) => setDemoCode(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") void handleDemoAccess();
            }}
            placeholder="Enter code"
            className={inputCls}
          />
        </label>

        {demoError ? (
          <div className="mt-4 rounded-xl bg-red-500/10 px-4 py-3 text-center text-sm font-bold text-red-200">
            <div>{demoError}</div>
            {demoDebug ? (
              <div className="mt-2 space-y-1 text-[11px] font-semibold tracking-[0.04em] text-red-100/80">
                <div>status: {demoDebug.status ?? 0}</div>
                <div>content type: {demoDebug.contentType ?? "null"}</div>
                <div>feature enabled: {String(demoDebug.featureEnabledRaw ?? "null")}</div>
                <div>has expected code: {String(Boolean(demoDebug.hasExpectedCode))}</div>
                <div>expected length: {demoDebug.expectedCodeLength ?? 0}</div>
                <div>submitted length: {demoDebug.submittedCodeLength ?? 0}</div>
                <div>submitted trimmed length: {demoDebug.submittedTrimmedLength ?? 0}</div>
                <div>trimmed match: {String(Boolean(demoDebug.trimmedComparisonPasses))}</div>
                {demoDebug.error ? <div>error: {demoDebug.error}</div> : null}
                {demoDebug.message ? <div>message: {demoDebug.message}</div> : null}
                {demoDebug.rawText ? <div>raw: {demoDebug.rawText.slice(0, 120)}</div> : null}
              </div>
            ) : null}
          </div>
        ) : null}

        <div className="mt-5 flex gap-3">
          <button
            type="button"
            onClick={() => {
              setShowDemoModal(false);
              setDemoCode("");
              setDemoError(null);
              setDemoDebug(null);
            }}
            className="flex-1 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm font-bold text-white/80 transition hover:bg-white/10"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void handleDemoAccess()}
            disabled={demoSubmitting || !demoCode.trim()}
            className="flex-1 rounded-2xl bg-amber-400 px-4 py-3 text-sm font-black text-slate-950 transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {demoSubmitting ? "Checking..." : "Unlock"}
          </button>
        </div>
      </div>
    </div>
  ) : null;

  // The hidden five-tap demo door sits on the kids' RELIQ logo on every kids' screen.
  const demoLogoHotspot = demoAccessEnabled ? (
    <button
      type="button"
      aria-hidden="true"
      tabIndex={-1}
      onClick={() => registerSecretDoorTap("click")}
      onPointerDown={() => registerSecretDoorTap("pointer")}
      onTouchStart={() => registerSecretDoorTap("touch")}
      className="absolute inset-0 cursor-default bg-transparent opacity-0 [touch-action:manipulation]"
    >
      Hidden demo access hotspot
    </button>
  ) : undefined;

  if (nativeIPad && showWhosHere && !passwordRecoveryMode) {
    return <WhosHere onStudent={openStudentSignIn} onGrownUp={() => openGrownUpSignIn()} onStartTrial={startFreeTrial} logoHotspot={demoLogoHotspot} overlay={demoModal} />;
  }

  // Password reset emails only go to adults, so recovery always has an adult tab.
  if (tab !== "student") {
    // The new sign-in's card has one switch (Parent / Educator), so the heading says which step this is.
    const grownUpTitle = !NEW_SIGN_IN_ENABLED
      ? undefined
      : tab === "parent" && parentMode === "signup"
        ? "Start a free trial"
        : tab === "teacher" && teacherMode === "activate"
          ? "Activate your invite"
          : undefined;
    return (
      <AdultLoginShell
        audience={tab}
        title={passwordRecoveryMode ? "Set a new password" : grownUpTitle}
        onSwitch={passwordRecoveryMode || NEW_SIGN_IN_ENABLED ? undefined : setTab}
        grownUp={
          passwordRecoveryMode || !NEW_SIGN_IN_ENABLED
            ? undefined
            : { onAudienceChange: setTab, onStudent: openStudentSignIn }
        }
      >
        {passwordRecoveryMode ? (
          <AdultForm onSubmit={handleRecoveredPasswordUpdate}>
            <AdultField
              id="recovery-password"
              label="New password"
              help="At least 6 characters."
              type="password"
              autoComplete="new-password"
              value={recoveryPassword}
              onChange={(event) => setRecoveryPassword(event.target.value)}
            />
            <AdultField
              id="recovery-confirm"
              label="Confirm password"
              type="password"
              autoComplete="new-password"
              value={recoveryConfirmPassword}
              onChange={(event) => setRecoveryConfirmPassword(event.target.value)}
            />
            <AdultMessages error={recoveryError} notice={recoverySuccess} />
            <AdultSubmit busy={recoverySaving} busyLabel="Saving...">Set New Password</AdultSubmit>
          </AdultForm>
        ) : tab === "parent" ? (
          <>
            {NEW_SIGN_IN_ENABLED ? null : (
              <AdultModeSwitch
                label="Parent account"
                value={parentMode}
                options={[{ value: "login", label: "Log In" }, { value: "signup", label: "Create Account" }]}
                onChange={changeParentMode}
              />
            )}
            <AdultForm onSubmit={handleParentAuthentication}>
              {parentMode === "signup" ? (
                <div className="grid gap-3.5 sm:grid-cols-2">
                  <AdultField
                    id="parent-first-name"
                    label="First name"
                    autoComplete="given-name"
                    value={parentFirstName}
                    onChange={(event) => setParentFirstName(event.target.value)}
                  />
                  <AdultField
                    id="parent-last-name"
                    label="Last name"
                    autoComplete="family-name"
                    value={parentLastName}
                    onChange={(event) => setParentLastName(event.target.value)}
                  />
                </div>
              ) : null}
              <AdultField
                id="parent-email"
                label="Parent email"
                type="email"
                autoComplete="email"
                placeholder="parent@example.com"
                value={parentEmail}
                onChange={(event) => setParentEmail(event.target.value)}
              />
              <AdultField
                id="parent-password"
                label="Password"
                type="password"
                autoComplete={parentMode === "login" ? "current-password" : "new-password"}
                value={parentPassword}
                onChange={(event) => setParentPassword(event.target.value)}
                action={parentMode === "login" ? <AdultForgotPassword sending={parentResetLoading} onClick={handleParentPasswordReset} /> : null}
              />

              {parentMode === "signup" ? (
                <div className="rounded-[10px] border-[1.5px] border-[#E2E2E2] px-4 py-3.5">
                  <label className="flex cursor-pointer items-center gap-3 text-base font-semibold">
                    <input
                      type="checkbox"
                      checked={parentLinkExisting}
                      onChange={(event) => {
                        setParentLinkExisting(event.target.checked);
                        setParentError(null);
                        if (!event.target.checked) {
                          setParentExplorerCode("");
                          setParentStudentPin("");
                        }
                      }}
                      className="h-5 w-5 flex-none accent-black"
                    />
                    Link an existing student account
                  </label>
                  {parentLinkExisting ? (
                    <div className="mt-4 flex flex-col gap-3.5">
                      <AdultField
                        id="parent-explorer-code"
                        label="Explorer Code"
                        placeholder="RLQ-ABCD-2345"
                        autoComplete="off"
                        inputClassName="uppercase tracking-wider"
                        value={parentExplorerCode}
                        onChange={(event) => setParentExplorerCode(normalizeExplorerCode(event.target.value))}
                      />
                      <AdultField
                        id="parent-student-pin"
                        label="Child’s 4-digit password"
                        help="This connects you to your child’s existing learning history. It does not create another student account."
                        type="password"
                        inputMode="numeric"
                        autoComplete="off"
                        inputClassName="tracking-[0.45em]"
                        value={parentStudentPin}
                        onChange={(event) => setParentStudentPin(event.target.value.replace(/\D/g, "").slice(0, 4))}
                      />
                    </div>
                  ) : null}
                </div>
              ) : null}

              <AdultInfo>
                {parentMode === "signup" && parentLinkExisting
                  ? "The Explorer Code identifies the student. Their 4-digit password is the second security check."
                  : "After logging in, add a new Home learner or link an existing school learner with their Explorer Code and 4-digit password."}
              </AdultInfo>
              <AdultMessages error={parentError} notice={parentNotice} />
              <AdultSubmit busy={parentLoading}>{parentMode === "signup" ? "Create Parent Account" : "Parent Log In"}</AdultSubmit>
            </AdultForm>
            {NEW_SIGN_IN_ENABLED ? (
              parentMode === "signup" ? (
                <AdultModeLink prompt="Already have an account?" action="Sign in" onClick={() => changeParentMode("login")} />
              ) : (
                <AdultModeLink prompt="New family?" action="Start a free trial" onClick={() => changeParentMode("signup")} />
              )
            ) : null}
          </>
        ) : (
          <>
            {NEW_SIGN_IN_ENABLED ? null : (
              <AdultModeSwitch
                label="Educator account"
                value={teacherMode}
                options={[{ value: "login", label: "Log In" }, { value: "activate", label: "Activate Invite" }]}
                onChange={changeTeacherMode}
              />
            )}
            <AdultForm onSubmit={teacherMode === "activate" ? handleTeacherSignup : handleTeacherLogin}>
              <AdultField
                id="teacher-email"
                label="Email"
                type="email"
                autoComplete="email"
                placeholder="teacher@school.edu"
                value={teacherEmail}
                onChange={(event) => setTeacherEmail(event.target.value)}
              />
              <AdultField
                id="teacher-password"
                label={teacherMode === "activate" ? "Create password" : "Password"}
                help={teacherMode === "activate" ? "First time here? Make your own password for this account." : undefined}
                type="password"
                autoComplete={teacherMode === "activate" ? "new-password" : "current-password"}
                value={teacherPassword}
                onChange={(event) => setTeacherPassword(event.target.value)}
                action={teacherMode === "login" ? <AdultForgotPassword sending={teacherResetLoading} onClick={handleTeacherPasswordReset} /> : null}
              />
              {teacherMode === "activate" ? (
                <>
                  <AdultInfo>
                    Use the exact invited email. The School Code connects that email to the school invite; it is not your password.
                  </AdultInfo>
                  <AdultField
                    id="teacher-name"
                    label="Educator name"
                    autoComplete="name"
                    placeholder="Ms Johnson"
                    value={teacherName}
                    onChange={(event) => setTeacherName(event.target.value)}
                  />
                </>
              ) : null}
              <AdultField
                id="teacher-school-code"
                label="School code"
                labelNote={teacherMode === "login" ? "(first login only)" : undefined}
                placeholder="COB2026"
                autoCapitalize="characters"
                autoComplete="off"
                inputClassName="uppercase"
                value={teacherSchoolCode}
                onChange={(event) => setTeacherSchoolCode(event.target.value.toUpperCase())}
              />
              <AdultMessages error={teacherError} notice={teacherResetNotice} />
              <AdultSubmit busy={teacherLoading}>{teacherMode === "activate" ? "Activate School Account" : "Log In"}</AdultSubmit>
            </AdultForm>
            {NEW_SIGN_IN_ENABLED ? (
              teacherMode === "activate" ? (
                <AdultModeLink prompt="Already activated?" action="Sign in" onClick={() => changeTeacherMode("login")} />
              ) : (
                <AdultModeLink prompt="Teachers: your school sends your invite." action="Activate it here" onClick={() => changeTeacherMode("activate")} />
              )
            ) : null}
            <p className="text-center text-sm text-[#555555]">
              New school? Email <a href={`mailto:${SCHOOLS_EMAIL}`} className="font-semibold text-black underline">{SCHOOLS_EMAIL}</a>
              <br />
              Stuck? Email <a href={supportMailto("RELIQ login help")} className="font-semibold text-black underline">{SUPPORT_EMAIL}</a>
            </p>
          </>
        )}
      </AdultLoginShell>
    );
  }

  if (NEW_SIGN_IN_ENABLED) {
    const studentBusy = studentBootstrapState === "loading";
    const pinProps = {
      pin: studentPin,
      onPinChange: (value: string) => setStudentPin(value.replace(/\D/g, "").slice(0, 4)),
      showPin,
      onToggleShowPin: () => setShowPin((shown) => !shown),
    };
    const leaveStudentSignIn = () => {
      if (isNativeIPad()) setShowWhosHere(true);
      else window.location.assign(WEBSITE_URL);
    };

    // Which children this device remembers is only known in the browser: wait for it
    // on the valley rather than flash the Explorer sign-in before Welcome back.
    if (kidsScreen === "welcome" && rememberedExplorers === null) {
      return <KidsSceneLoading onBack={leaveStudentSignIn} />;
    }

    if (kidsScreen === "welcome" && rememberedExplorers?.length) {
      return (
        <WelcomeBack
          {...pinProps}
          explorers={rememberedExplorers}
          selectedKey={selectedExplorerKey}
          onSelect={selectRememberedExplorer}
          onForget={forgetRememberedExplorer}
          onSomeoneElse={signInSomeoneElse}
          busy={studentBusy}
          error={selectedExplorerKey ? studentError : null}
          onSubmit={() => void handleStudentLogin()}
          onBack={leaveStudentSignIn}
          onGrownUp={() => openGrownUpSignIn()}
          logoHotspot={demoLogoHotspot}
          overlay={demoModal}
        />
      );
    }

    return (
      <ExplorerSignIn
        {...pinProps}
        mode={studentLoginMode}
        onModeChange={changeStudentLoginMode}
        classCode={studentCode}
        onClassCodeChange={setStudentCode}
        username={studentName}
        onUsernameChange={setStudentName}
        busy={studentBusy}
        error={studentError}
        onSubmit={() => void handleStudentLogin()}
        onBack={rememberedExplorers?.length ? () => setKidsScreen("welcome") : leaveStudentSignIn}
        logoHotspot={demoLogoHotspot}
        overlay={demoModal}
      />
    );
  }

  return (
    <main className="min-h-screen relative overflow-hidden flex">
      {/* ── Full-screen background ── */}
      <div className="absolute inset-0 bg-[#17130f]">
        <Image
          fill
          sizes="100vw"
          priority
          src="/images/Gemini_Generated_Image_1fyweu1fyweu1fyw.png"
          alt=""
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        {/* Vignette */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            boxShadow: "inset 0 0 200px 80px rgba(0,0,0,0.5)",
          }}
        />
        {/* Left darkening for text readability */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: "linear-gradient(to right, rgba(0,0,0,0.55) 0%, rgba(0,0,0,0.3) 35%, transparent 55%)",
          }}
        />
        {/* Bottom gradient */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-black/15 pointer-events-none" />
        {demoAccessEnabled ? (
          <>
            <button
              type="button"
              aria-hidden="true"
              tabIndex={-1}
              onClick={() => registerSecretDoorTap("click")}
              onPointerDown={() => registerSecretDoorTap("pointer")}
              onTouchStart={() => registerSecretDoorTap("touch")}
              className="absolute z-10 cursor-default bg-transparent"
              style={{
                left: "50.5%",
                top: "64%",
                width: "11rem",
                height: "15rem",
                opacity: 0,
                transform: "translate(-50%, -50%)",
                touchAction: "manipulation",
                pointerEvents: "auto",
              }}
            >
              Hidden demo access door hotspot
            </button>
            <button
              type="button"
              aria-hidden="true"
              tabIndex={-1}
              onClick={() => registerSecretDoorTap("click")}
              onPointerDown={() => registerSecretDoorTap("pointer")}
              onTouchStart={() => registerSecretDoorTap("touch")}
              className="absolute z-10 cursor-default bg-transparent"
              style={{
                left: "52%",
                top: "48%",
                width: "18rem",
                height: "30rem",
                opacity: 0,
                transform: "translate(-50%, -50%)",
                touchAction: "manipulation",
                pointerEvents: "auto",
              }}
            >
              Hidden demo access tower hotspot
            </button>
          </>
        ) : null}
      </div>


{/* ── Left panel — floating UI ── */}
      <div
        className={`relative z-10 w-full md:w-[440px] min-h-screen flex flex-col justify-center px-8 md:px-12 py-10 ${brandFontScope}`}
        style={{ animation: "fadeUp 0.7s ease both" }}
      >
        <a
          href={WEBSITE_URL}
          className="mb-6 inline-flex min-h-11 items-center gap-2 self-start rounded-full border border-white/15 bg-white/10 pl-3.5 pr-[18px] text-sm font-bold text-white transition hover:text-[#83E300] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#83E300]"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M15 18l-6-6 6-6" />
          </svg>
          Back
        </a>

        {/* Title */}
        <div className="mb-8">
          <h1><ProductWordmark /></h1>
          <ProductTagline className="mt-3" />
        </div>

        {/* Visitors who chose Student on the website don't need to choose again. */}
        {linkedAudience !== "student" ? (
          <div className="mb-5 flex gap-1 rounded-full bg-white/5 p-1">
            {AUDIENCE_TABS.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                aria-pressed={tab === value}
                onClick={() => setTab(value)}
                className={`flex-1 cursor-pointer rounded-full py-2 text-sm font-bold transition-all duration-200 ${
                  tab === value ? "bg-white/10 text-white/95" : "text-white/70 hover:text-white"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        ) : null}

        {/* ── Student Form ── */}
        <div className="grid gap-4">
          <div className="grid grid-cols-2 gap-1 rounded-xl border border-white/10 bg-black/10 p-1">
            {(["school", "home"] as const).map((mode) => <button key={mode} type="button" onClick={() => changeStudentLoginMode(mode)} className="rounded-lg py-2 text-xs font-bold uppercase transition" style={{ background: studentLoginMode === mode ? "rgba(255,255,255,0.12)" : "transparent", color: studentLoginMode === mode ? "white" : "rgba(255,255,255,0.45)" }}>{mode}</button>)}
          </div>
          {studentLoginMode === "school" ? <label className="grid gap-1.5">
            <span className="text-[11px] font-bold text-white/50 uppercase tracking-widest pl-1">Class Code</span>
            <InputField>
              <input disabled={studentBootstrapState === "loading"} value={studentCode} onChange={(e) => setStudentCode(e.target.value)} placeholder="e.g. K9F2Q" className={`${inputCls} tracking-[0.3em] text-center uppercase font-semibold disabled:opacity-60`} />
            </InputField>
          </label> : null}
          <label className="grid gap-1.5">
            <span className="text-[11px] font-bold text-white/50 uppercase tracking-widest pl-1">Username</span>
            <InputField>
              <input disabled={studentBootstrapState === "loading"} value={studentName} onChange={(e) => setStudentName(e.target.value)} placeholder="Enter your username" className={`${inputCls} disabled:opacity-60`} />
            </InputField>
          </label>
          <label className="grid gap-1.5">
            <span className="text-[11px] font-bold text-white/50 uppercase tracking-widest pl-1">Password</span>
            <InputField>
              <input
                value={studentPin}
                onChange={(e) => setStudentPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
                placeholder="----"
                className={`${inputCls} tracking-[0.5em] text-center font-semibold`}
                type={showPin ? "text" : "password"}
                inputMode="numeric"
                disabled={studentBootstrapState === "loading"}
              />
              <button
                type="button"
                onClick={() => setShowPin((p) => !p)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-white/25 hover:text-white/50 transition z-10"
                aria-label={showPin ? "Hide password" : "Show password"}
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z" />
                  <circle cx="12" cy="12" r="3" />
                </svg>
              </button>
            </InputField>
          </label>

          {studentError && (
            <div className="text-sm font-bold text-red-300 text-center rounded-xl py-2" style={{ background: "rgba(220,50,50,0.12)" }}>{studentError}</div>
          )}

          <button
            onClick={handleStudentLogin}
            disabled={studentBootstrapState === "loading"}
            className="mt-1 w-full py-4 rounded-2xl font-black text-lg text-white transition-all duration-200 hover:-translate-y-1 hover:shadow-[0_8px_32px_rgba(0,0,0,0.3)] active:scale-[0.97] cursor-pointer disabled:cursor-wait disabled:opacity-70 disabled:hover:translate-y-0"
            style={{
              background: "linear-gradient(135deg, hsl(0 0% 22%), hsl(0 0% 15%))",
              boxShadow: "0 6px 24px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.08)",
            }}
            type="button"
          >
            {studentBootstrapState === "loading" ? "Loading your progress..." : "Enter the Tower"}
          </button>
        </div>

        {/* Footer */}
        <p
          className="mt-6 text-[10px] tracking-[0.06em] uppercase font-medium"
          style={{ color: "rgba(255,200,100,0.3)" }}
        >
          Discover RELIQS by mastering your skills
        </p>
      </div>

      {demoModal}
    </main>
  );
}
