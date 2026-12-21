// Which login screen a link opens, and the pieces each screen must keep.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { parseLoginAudience } from "../lib/login-audience.ts";
import { forgetExplorer, rememberedExplorerKey, rememberExplorer } from "../lib/remembered-explorers.ts";

for (const [value, expected] of [
  ["student", "student"], ["educator", "teacher"], ["teacher", "teacher"], ["parent", "parent"],
  [undefined, null], ["", null], ["admin", null], [["parent", "student"], null],
]) {
  assert.equal(parseLoginAudience(value), expected, `as=${value}`);
}

const login = readFileSync("app/login/page.tsx", "utf8");
assert.match(login, /if \(nativeIPad && showWhosHere && !passwordRecoveryMode\)/, "only the native iPad app can render the chooser");
assert.match(login, /if \(isNativeIPad\(\)\) setShowWhosHere\(true\);\s+else window\.location\.assign\(WEBSITE_URL\);/, "web Back leaves the student flow for the website");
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

// The new sign-in (NEXT_PUBLIC_NEW_SIGN_IN): on by default ("false" turns it off), read in one place,
// and the flag-off screens stay wired as above.
const flag = readFileSync("lib/new-sign-in.ts", "utf8");
assert.match(flag, /process\.env\.NEXT_PUBLIC_NEW_SIGN_IN !== "false"/, "the new sign-in is on unless exactly false");
for (const file of ["app/login/page.tsx", "app/student/page.tsx", "components/login/KidsLogin.tsx", "components/login/AdultLogin.tsx"]) {
  assert.doesNotMatch(readFileSync(file, "utf8"), /NEXT_PUBLIC_NEW_SIGN_IN/, `${file} reads the flag through lib/new-sign-in.ts`);
}
assert.match(login, /\["as", "recovery", "code", "error"\]\.some\(\(key\) => params\[key\] !== undefined\) \|\| params\.demo === "1"/, "links that choose a screen skip Who's here");
assert.equal((login.match(/onSubmit=\{\(\) => void handleStudentLogin\(\)\}/g) ?? []).length, 2, "Explorer sign-in and Welcome back use the same student login");
assert.match(login, /if \(NEW_SIGN_IN_ENABLED\) \{\n\s+rememberExplorer\(/, "only the new sign-in remembers children");
assert.match(readFileSync("app/student/page.tsx", "utf8"), /NEW_SIGN_IN_ENABLED \? "\/login\?as=student" : "\/login"/, "QR links skip Who's here only with the flag on");

// The grown-up card has one switch (Parent / Educator). Creating a parent account and
// activating a teacher invite are links under the form; the flag-off pages keep their switches.
assert.equal((adult.match(/<AdultModeSwitch /g) ?? []).length, 1, "the grown-up card draws one switch");
assert.match(adult, /<AdultModeSwitch label="Who is signing in\?" value=\{audience\} options=\{GROWN_UP_AUDIENCES\}/, "that switch is Parent / Educator");
assert.equal((login.match(/\{NEW_SIGN_IN_ENABLED \? null : \(\n\s+<AdultModeSwitch/g) ?? []).length, 2, "Log in / Create account and Log in / Activate Invite switches only without the new sign-in");
const modeLinks = login.split("\n").filter((line) => line.includes("<AdultModeLink "));
for (const [step, what] of [
  ['changeParentMode("signup")', "New family? Start a free trial"],
  ['changeParentMode("login")', "back to parent sign in"],
  ['changeTeacherMode("activate")', "Teachers: Activate it here"],
  ['changeTeacherMode("login")', "back to educator sign in"],
]) {
  assert.ok(modeLinks.some((line) => line.includes(`onClick={() => ${step}} />`)), `${what} is a link under the form`);
}
assert.match(login, /function startFreeTrial\(\) \{\n\s+openGrownUpSignIn\("parent"\);\n\s+changeParentMode\("signup"\);/, "Who's here's free trial opens Create Account");

// No flash before Welcome back: the device list is unknown (null) on the server and while the
// browser hydrates, and the student side waits on the bare valley until it has been read.
const remembered = readFileSync("lib/remembered-explorers.ts", "utf8");
assert.match(remembered, /function getServerSnapshot\(\) \{\n\s+return null;/, "the server render does not guess the device list");
assert.match(login, /if \(kidsScreen === "welcome" && rememberedExplorers === null\) \{\n\s+return <KidsSceneLoading /, "the student side waits for the device list");
assert.ok(login.indexOf("<KidsSceneLoading") < login.indexOf("<WelcomeBack") && login.indexOf("<WelcomeBack") < login.indexOf("<ExplorerSignIn"), "then Welcome back, else the Explorer sign-in");

// The device list keeps display data and the non-secret half of a login only.
const storage = new Map();
globalThis.window = {
  localStorage: {
    getItem: (key) => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, String(value)),
    removeItem: (key) => storage.delete(key),
  },
  dispatchEvent: () => true,
};
const STORE = "reliq_remembered_explorers_v1";
const stored = () => JSON.parse(storage.get(STORE) ?? "[]");
const school = (n) => ({ firstName: `Kid${n}`, yearLabel: "Year 3", username: `kid${n}`, method: "school", classCode: "K9F2Q" });

rememberExplorer({ ...school(1), pin: "1234", sessionToken: "secret", studentId: "uuid" });
assert.deepEqual(Object.keys(stored()[0]).sort(), ["classCode", "firstName", "method", "username", "yearLabel"], "no passwords, tokens or ids are stored");
for (let n = 2; n <= 8; n += 1) rememberExplorer(school(n));
assert.deepEqual(stored().map((e) => e.username), ["kid8", "kid7", "kid6", "kid5", "kid4", "kid3"], "six most recent, newest first");
rememberExplorer({ ...school(5), username: "KID5 " });
assert.equal(stored().length, 6, "one entry per login");
assert.equal(stored()[0].username, "KID5", "signing in again moves the child to the front");
rememberExplorer({ firstName: "Ana", yearLabel: "Year 2", username: "ana", method: "home", classCode: "IGNORED" });
assert.equal(stored()[0].classCode, null, "home logins keep no class code");
rememberExplorer({ firstName: "X", yearLabel: "", username: "x", method: "school", classCode: "" });
assert.notEqual(stored()[0].username, "x", "school logins need a class code");
forgetExplorer(rememberedExplorerKey(stored()[0]));
assert.ok(!stored().some((e) => e.username === "ana"), "a child can be removed from the device");
storage.set(STORE, "not json");
rememberExplorer(school(9));
assert.deepEqual(stored().map((e) => e.username), ["kid9"], "a damaged list is replaced, not trusted");
delete globalThis.window;

console.log("PASS login screens: links, invites and resets open the right screen, every form is wired, each screen links back, the grown-up card has one switch, Welcome back does not flash, and the new sign-in flag and device list keep their rules.");
