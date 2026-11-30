export type NewClassStudent = {
  schoolId: string;
  classId: string;
  firstName: string;
  lastName: string;
  schoolYear: string;
  username: string;
  pin: string;
};

export type CreatedClassStudent = {
  studentId: string;
  name?: string;
  username?: string;
  pin?: string;
};

/** Adds a student to a school class through the school command, which also enrols
 * them. Browsers cannot insert students directly. */
export async function createClassStudent(
  { classId, pin, ...details }: NewClassStudent,
  accessToken: string,
): Promise<CreatedClassStudent> {
  const response = await fetch(`/api/teacher/classes/${classId}/students`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ ...details, pin: pin || null, idempotencyKey: crypto.randomUUID() }),
  });
  const payload = (await response.json()) as { student?: Partial<CreatedClassStudent>; error?: string };
  if (!response.ok) throw new Error(payload.error ?? "Student could not be added");
  const { student } = payload;
  if (!student?.studentId) throw new Error("Student creation did not return a student record");
  return { ...student, studentId: student.studentId };
}
