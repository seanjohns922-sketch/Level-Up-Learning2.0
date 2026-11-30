// Which login screen a link opens, and the pieces each screen must keep.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { parseLoginAudience } from "../lib/login-audience.ts";

for (const [value, expected] of [
  ["student", "student"], ["educator", "teacher"], ["teacher", "teacher"], ["parent", "parent"],
  [undefined, null], ["", null], ["admin", null], [["parent", "student"], null],
]) {
  assert.equal(parseLoginAudience(value), expected, `as=${value}`);
}

const login = readFileSync("app/login/page.tsx", "utf8");
const adult = readFileSync("components/login/AdultLogin.tsx", "utf8");

assert.match(login, /parseLoginAudience\(params\.as\) \?\? parseLoginAudience\(params\.recovery\)/, "links and reset emails choose the screen");
assert.match(login, /linkedAudience === "teacher" && params\.invite === "1" \? "activate" : "login"/, "invite emails open Activate Invite");
for (const handler of ["handleTeacherLogin", "handleTeacherSignup", "handleParentAuthentication", "handleRecoveredPasswordUpdate"]) {
  assert.match(login, new RegExp(`onSubmit=\\{[^}]*${handler}`), `${handler} is wired to a form`);
}
assert.match(login, /onClick=\{handleStudentLogin\}/, "students can enter the Tower");
for (const [name, source] of [["student", login], ["adult", adult]]) {
  assert.match(source, /href=\{WEBSITE_URL\}/, `${name} login links back to the website`);
}
assert.ok(existsSync("public/brand/reliq-logo-ink-green.svg"), "the green-Q logo is present");

console.log("PASS login screens: links, invites and resets open the right screen, every form is wired, and each screen links back.");
