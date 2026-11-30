import assert from "node:assert/strict";
import fs from "node:fs";
import { createClassStudent } from "../lib/teacher/create-class-student.ts";

const draft = { schoolId: "school-1", classId: "class-1", firstName: "Ada", lastName: "Test", schoolYear: "Year 3", username: "ada.test", pin: "" };
const created = { studentId: "student-1", name: "Ada Test", username: "ada.test", pin: "1234" };
const realFetch = globalThis.fetch;
let request;
const respond = (body, status = 200) => {
  globalThis.fetch = async (url, options) => {
    request = { url, options };
    return Response.json(body, { status });
  };
};

try {
  respond({ student: created });
  assert.deepEqual(await createClassStudent(draft, "test-token"), created);
  assert.equal(request.url, "/api/teacher/classes/class-1/students");
  assert.equal(request.options.headers.Authorization, "Bearer test-token");
  const body = JSON.parse(request.options.body);
  assert.equal(body.schoolId, "school-1");
  assert.equal(body.schoolYear, "Year 3");
  assert.equal(body.pin, null);
  assert.ok(body.idempotencyKey);

  respond({ error: "Not allowed for this class" }, 403);
  await assert.rejects(createClassStudent(draft, "test-token"), /Not allowed for this class/);
  respond({ student: {} });
  await assert.rejects(createClassStudent(draft, "test-token"), /did not return a student record/);
} finally {
  globalThis.fetch = realFetch;
}

const read = (path) => fs.readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const newClassPage = read("app/teacher/classes/new/page.tsx");
assert.match(newClassPage, /createClassStudent\(/);
assert.doesNotMatch(newClassPage, /\.(insert|upsert)\(/, "New class must not write tables from the browser");
assert.doesNotMatch(newClassPage, /\/join\?/, "New class QR codes open the login");
assert.doesNotMatch(read("app/join/page.tsx"), /signUp|\.insert\(/, "Old join links must not create accounts");

console.log("PASS class student creation: school command used, errors shown, no browser writes, and old join links cannot create accounts.");
