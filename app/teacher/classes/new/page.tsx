"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { recoverInvalidRefreshToken, supabase } from "@/lib/supabase";
import { createClassStudent } from "@/lib/teacher/create-class-student";
import { useAuthGuard } from "@/lib/useAuthGuard";
import QRCode from "qrcode";
import {
  SCHOOL_YEAR_LEVEL_OPTIONS,
  normalizeSchoolYearLabel,
} from "@/lib/studentLevelLabel";
import { buildDisplayName, buildStudentUsername } from "@/lib/studentName";

type AddedStudent = { name: string; username: string; pin: string };
type CreatedClass = { classId: string; schoolId: string };
type SchoolChoice = { id: string; name: string; years: number[] };

/** The year a new class should default to: this calendar year if the school has it,
 * otherwise the next year it has set up (a new school preparing for next year). */
function defaultClassYear(years: number[], now = new Date().getFullYear()) {
  if (years.includes(now)) return now;
  return years.find((year) => year > now) ?? years[years.length - 1] ?? now;
}

export default function NewClassPage() {
  const router = useRouter();
  useAuthGuard();
  const [className, setClassName] = useState("");
  const [yearLevels, setYearLevels] = useState<string[]>([]);
  const [schoolName, setSchoolName] = useState("");
  const [academicYear, setAcademicYear] = useState(new Date().getFullYear().toString());
  // The teacher's schools and the school years each has set up (from its licences).
  const [schoolChoices, setSchoolChoices] = useState<SchoolChoice[]>([]);
  const [creating, setCreating] = useState(false);
  const [createdCode, setCreatedCode] = useState<string | null>(null);
  const [createdClass, setCreatedClass] = useState<CreatedClass | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Student adding state
  const [newStudentFirstName, setNewStudentFirstName] = useState("");
  const [newStudentLastName, setNewStudentLastName] = useState("");
  const [newStudentUsername, setNewStudentUsername] = useState("");
  const [newStudentSchoolYear, setNewStudentSchoolYear] = useState("");
  const [newStudentPin, setNewStudentPin] = useState("");
  const [addingStudent, setAddingStudent] = useState(false);
  const [addedStudents, setAddedStudents] = useState<AddedStudent[]>([]);
  const [studentError, setStudentError] = useState<string | null>(null);

  const yearLevelOptions = [...SCHOOL_YEAR_LEVEL_OPTIONS];

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth?.user) return;
      const { data: memberships } = await supabase
        .from("school_memberships")
        .select("school_id, schools(id, name, status)")
        .eq("user_id", auth.user.id)
        .eq("status", "active")
        .in("role", ["teacher", "school_admin"]);
      const schools = ((memberships ?? []) as Array<{ school_id: string; schools: { id: string; name: string; status: string } | { id: string; name: string; status: string }[] | null }>)
        .map((row) => (Array.isArray(row.schools) ? row.schools[0] : row.schools))
        .filter((school): school is { id: string; name: string; status: string } => Boolean(school && school.status === "active"));
      if (!schools.length || cancelled) return;
      const { data: years } = await supabase
        .from("academic_years")
        .select("school_id, calendar_year")
        .in("school_id", schools.map((school) => school.id))
        .in("status", ["planned", "active"]);
      const choices = schools.map((school) => ({
        id: school.id,
        name: school.name,
        years: ((years ?? []) as Array<{ school_id: string; calendar_year: number }>)
          .filter((row) => row.school_id === school.id)
          .map((row) => row.calendar_year)
          .sort((a, b) => a - b),
      }));
      if (cancelled) return;
      setSchoolChoices(choices);
      setSchoolName(choices[0].name);
      if (choices[0].years.length) setAcademicYear(String(defaultClassYear(choices[0].years)));
    })();
    return () => { cancelled = true; };
  }, []);

  const chosenSchool = schoolChoices.find((school) => school.name === schoolName) ?? null;

  function chooseSchool(name: string) {
    setSchoolName(name);
    const school = schoolChoices.find((entry) => entry.name === name);
    if (school?.years.length) setAcademicYear(String(defaultClassYear(school.years)));
  }

  function toggleYear(yr: string) {
    setYearLevels((prev) => prev.includes(yr) ? prev.filter((y) => y !== yr) : [...prev, yr]);
  }

  function generateLocalClassCode(length = 5) {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let code = "";
    for (let i = 0; i < length; i += 1) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
    return code;
  }

  async function handleCreate() {
    if (!className.trim() || !schoolName.trim()) return;

    setCreating(true);
    setError("");

    try {
      const { data: auth, error: userErr } = await supabase.auth.getUser();
      if (userErr || !auth?.user) {
        if (userErr) recoverInvalidRefreshToken(userErr);
        setError("Please log in again.");
        return;
      }

      const code = generateLocalClassCode();
      const { data, error: classError } = await supabase.rpc("create_class_for_teacher", {
        p_name: className.trim(),
        p_class_code: code,
        p_year_levels: yearLevels,
        p_school_name: schoolName.trim(),
        p_academic_year: Number.parseInt(academicYear, 10),
      });
      if (classError) {
        setError(classError.message);
        return;
      }
      const created = Array.isArray(data) ? data[0] : data;
      if (!created?.class_id || !created.school_id) {
        setError("The class could not be confirmed. Check My Classes before trying again.");
        return;
      }

      setCreatedCode(code);
      setCreatedClass({ classId: created.class_id, schoolId: created.school_id });

      const loginUrl = `${window.location.origin}/login?code=${code}`;
      const dataUrl = await QRCode.toDataURL(loginUrl, { width: 256, margin: 2 });
      setQrDataUrl(dataUrl);
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : "Something went wrong";
      setError(message);
    } finally {
      setCreating(false);
    }
  }

  async function addStudent() {
    const firstName = newStudentFirstName.trim();
    const lastName = newStudentLastName.trim();
    const displayName = buildDisplayName(firstName, lastName);
    const username = newStudentUsername.trim() || buildStudentUsername(firstName, lastName);
    if (!firstName || !createdClass) return;
    const schoolYear = normalizeSchoolYearLabel(newStudentSchoolYear);
    if (!schoolYear) {
      setStudentError("Please select the student's school year level.");
      return;
    }
    if (newStudentPin && !/^\d{4}$/.test(newStudentPin)) {
      setStudentError("PIN must be 4 digits.");
      return;
    }
    setStudentError(null);
    setAddingStudent(true);
    try {
      const { data, error: sessionError } = await supabase.auth.getSession();
      const accessToken = data.session?.access_token;
      if (sessionError || !accessToken) throw new Error("Your session has expired. Please sign in again.");
      const created = await createClassStudent(
        { ...createdClass, firstName, lastName, schoolYear, username, pin: newStudentPin },
        accessToken,
      );
      setAddedStudents((prev) => [
        ...prev,
        {
          name: created.name ?? displayName,
          username: created.username ?? username,
          pin: created.pin ?? newStudentPin,
        },
      ]);
    } catch (error) {
      setStudentError(error instanceof Error ? error.message : "Student could not be added");
      return;
    } finally {
      setAddingStudent(false);
    }
    setNewStudentFirstName("");
    setNewStudentLastName("");
    setNewStudentUsername("");
    setNewStudentSchoolYear("");
    setNewStudentPin("");
  }

  return (
    <main className="reliq-adult min-h-screen bg-[#f4f5f1] px-6 py-10">
      <div className="max-w-lg mx-auto">
        <button
          type="button"
          onClick={() => router.push("/teacher/classes")}
          className="mb-4 text-sm text-gray-400 hover:text-gray-600"
        >
          ← Back to Classes
        </button>
        <h1 className="text-3xl font-black text-gray-900 mb-6">Create a Class</h1>

        {!createdCode ? (
          <div className="bg-white/80 backdrop-blur rounded-2xl border border-white shadow p-6 grid gap-4">
            <label className="grid gap-1">
              <span className="text-sm font-bold text-gray-600">Class Name</span>
              <input
                value={className}
                onChange={(e) => setClassName(e.target.value)}
                placeholder="e.g. 3/4 SJ"
                className="px-4 py-3 rounded-2xl border border-gray-200 bg-white text-lg"
              />
            </label>

            <div className="grid gap-3 sm:grid-cols-[1fr_140px]">
              <label className="grid gap-1">
                <span className="text-sm font-bold text-gray-600">School</span>
                {schoolChoices.length > 1 ? (
                  <select value={schoolName} onChange={(event) => chooseSchool(event.target.value)} className="px-4 py-3 rounded-2xl border border-gray-200 bg-white text-base">
                    {schoolChoices.map((school) => <option key={school.id} value={school.name}>{school.name}</option>)}
                  </select>
                ) : schoolChoices.length === 1 ? (
                  <span className="px-4 py-3 rounded-2xl border border-gray-200 bg-gray-50 text-base font-semibold text-gray-800">{schoolName}</span>
                ) : (
                  <input value={schoolName} onChange={(event) => setSchoolName(event.target.value)} placeholder="School name" className="px-4 py-3 rounded-2xl border border-gray-200 bg-white text-base" />
                )}
              </label>
              <label className="grid gap-1">
                <span className="text-sm font-bold text-gray-600">School year</span>
                {chosenSchool?.years.length ? (
                  <select value={academicYear} onChange={(event) => setAcademicYear(event.target.value)} className="px-4 py-3 rounded-2xl border border-gray-200 bg-white text-base font-semibold">
                    {chosenSchool.years.map((year) => <option key={year} value={year}>{year}</option>)}
                  </select>
                ) : (
                  <input value={academicYear} onChange={(event) => setAcademicYear(event.target.value.replace(/\D/g, "").slice(0, 4))} inputMode="numeric" className="px-4 py-3 rounded-2xl border border-gray-200 bg-white text-base" />
                )}
              </label>
            </div>

            <div className="grid gap-2">
              <span className="text-sm font-bold text-gray-600">
                Year Levels <span className="font-normal text-gray-400">(select all that apply)</span>
              </span>
              <div className="flex flex-wrap gap-2">
                {yearLevelOptions.map((yr) => (
                  <button
                    key={yr}
                    type="button"
                    onClick={() => toggleYear(yr)}
                    className={[
                      "px-3 py-1.5 rounded-full text-sm font-bold border transition",
                      yearLevels.includes(yr)
                        ? "bg-emerald-600 text-white border-emerald-600"
                        : "bg-white text-gray-500 border-gray-200 hover:border-emerald-300 hover:text-emerald-700",
                    ].join(" ")}
                  >
                    {yr}
                  </button>
                ))}
              </div>
              {yearLevels.length > 0 && (
                <p className="text-xs text-emerald-600 font-semibold">
                  Selected: {yearLevels.join(", ")}
                </p>
              )}
            </div>

            {error && <p className="text-sm text-red-600 font-bold">{error}</p>}

            <button
              onClick={handleCreate}
              disabled={creating || !className.trim() || !schoolName.trim() || academicYear.length !== 4}
              className="mt-2 w-full py-3 rounded-full bg-[#83E300] text-[#121314] font-black text-lg uppercase tracking-wide hover:bg-[#74CC00] transition disabled:opacity-50"
            >
              {creating ? "Creating…" : "Create Class"}
            </button>
          </div>
        ) : (
          <div className="grid gap-4">
            {/* Class code + QR */}
            <div className="bg-white/80 backdrop-blur rounded-2xl border border-white shadow p-6 text-center">
              <div className="text-green-600 text-lg font-bold mb-1">Class Created!</div>
              <p className="text-gray-500 text-sm mb-4">Students use this code or QR to log in, once you have added them:</p>
              <div className="text-4xl font-mono font-black tracking-[0.3em] text-gray-900 mb-4">
                {createdCode}
              </div>
              {qrDataUrl && (
                <div className="flex justify-center mb-3">
                  {/* eslint-disable-next-line @next/next/no-img-element -- the QR code is a data URL drawn in the browser, so there is nothing for next/image to optimise */}
                  <img src={qrDataUrl} alt="QR code to log in to this class" className="rounded-xl w-40 h-40" />
                </div>
              )}
              <p className="text-xs text-gray-400">
                Students go to <span className="font-mono">/login?code={createdCode}</span>
              </p>
            </div>

            {/* Add students inline */}
            <div className="bg-white/80 backdrop-blur rounded-2xl border border-white shadow p-6">
              <div className="text-sm font-black uppercase tracking-wide text-emerald-700 mb-4">
                Add Students to This Class
              </div>

              {addedStudents.length > 0 && (
                <div className="mb-4 grid gap-2">
                  {addedStudents.map((s, i) => (
                    <div key={i} className="flex items-center justify-between rounded-xl bg-gray-50 px-4 py-2 text-sm">
                      <span className="font-semibold text-gray-800">{s.name}</span>
                      <span className="text-gray-500 text-xs">{s.username} · Access code: <span className="font-mono font-black text-gray-800">{s.pin}</span></span>
                    </div>
                  ))}
                </div>
              )}

              <div className="grid gap-2 md:grid-cols-[1fr_1fr_190px_160px_130px_auto]">
                <input
                  value={newStudentFirstName}
                  onChange={(e) => setNewStudentFirstName(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") void addStudent(); }}
                  placeholder="First name"
                  className="rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm font-semibold text-gray-900 outline-none focus:border-emerald-300"
                />
                <input
                  value={newStudentLastName}
                  onChange={(e) => setNewStudentLastName(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") void addStudent(); }}
                  placeholder="Last name"
                  className="rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm font-semibold text-gray-900 outline-none focus:border-emerald-300"
                />
                <input
                  value={newStudentUsername}
                  onChange={(e) => setNewStudentUsername(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") void addStudent(); }}
                  placeholder="Username / Student ID (optional)"
                  className="rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm font-semibold text-gray-900 outline-none focus:border-emerald-300"
                />
                <select
                  value={newStudentSchoolYear}
                  onChange={(e) => setNewStudentSchoolYear(e.target.value)}
                  className="rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm font-semibold text-gray-900 outline-none focus:border-emerald-300"
                >
                  <option value="">School year…</option>
                  {yearLevelOptions.map((yr) => (
                    <option key={yr} value={yr}>{yr}</option>
                  ))}
                </select>
                <input
                  value={newStudentPin}
                  onChange={(e) => setNewStudentPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
                  onKeyDown={(e) => { if (e.key === "Enter") void addStudent(); }}
                  placeholder="Access code (opt.)"
                  inputMode="numeric"
                  className="rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm font-semibold text-gray-900 outline-none focus:border-emerald-300"
                />
                <button
                  type="button"
                  onClick={() => void addStudent()}
                  disabled={addingStudent || !newStudentFirstName.trim()}
                  className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-black text-white disabled:cursor-not-allowed disabled:bg-gray-300"
                >
                  {addingStudent ? "Adding…" : "Add"}
                </button>
              </div>
              {studentError && <p className="mt-2 text-xs text-red-600 font-bold">{studentError}</p>}
            </div>

            {/* Done / Create Another */}
            <div className="flex gap-3">
              <button
                onClick={() => router.push("/teacher/classes")}
                className="flex-1 py-3 rounded-full bg-[#83E300] text-[#121314] font-black text-base uppercase tracking-wide hover:bg-[#74CC00] transition"
              >
                Done — View Classes
              </button>
              <button
                onClick={() => {
                  setCreatedCode(null);
                  setCreatedClass(null);
                  setClassName("");
                  setYearLevels([]);
                  setSchoolName("");
                  setAcademicYear(new Date().getFullYear().toString());
                  setQrDataUrl(null);
                  setAddedStudents([]);
                  setNewStudentFirstName("");
                  setNewStudentLastName("");
                  setNewStudentUsername("");
                  setNewStudentPin("");
                }}
                className="px-5 py-3 rounded-2xl bg-white border border-gray-200 text-gray-600 font-bold hover:bg-gray-50 transition"
              >
                + New Class
              </button>
            </div>
          </div>
        )}

        <button
          onClick={() => router.push("/teacher/classes")}
          className="mt-6 text-sm text-gray-400 hover:text-gray-600"
        >
          ← Back to Classes
        </button>
      </div>
    </main>
  );
}
