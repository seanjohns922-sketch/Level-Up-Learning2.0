import fs from "node:fs";

const read = (path) => fs.readFileSync(path, "utf8");
const page = read("app/demo-review/page.tsx");
const panel = read("components/demo/DemoReviewPanel.tsx");
const navigation = read("components/demo/DemoModeNavigationControls.tsx");
// Realmies were retired (the page went on 23 Nov; /my-realmies now redirects to the treehouse).
const nextConfig = read("next.config.ts");
const progressSync = read("lib/student-progress-sync.ts");

const checks = [
  ["Review route requires an authorised server demo session", page.includes("getServerStarpathAccess") && page.includes('redirect("/login")')],
  ["Review panel also requires the isolated demo identity", panel.includes("isDemoPreviewMode()") && panel.includes('ACTIVE_STUDENT_KEY) !== "demo-preview"')],
  ["Demo navigation exposes the review workspace", navigation.includes('router.push("/demo-review")')],
  ["Pre-Test and Post-Test launchers use real assessment routes", panel.includes('`/${kind}?${params.toString()}`')],
  [
    "Assessment buttons follow each realm's registered assessment banks",
    panel.includes("getPretestForYearLabel(year, realm).length > 0") &&
      panel.includes("getPosttestForYearLabel(year, realm)?.questions.length") &&
      !panel.includes('pretestAvailable = year !== "Prep" && (realm !== "space" || levelNumber <= 2)') &&
      !panel.includes('posttestAvailable = realm !== "space" || levelNumber <= 3'),
  ],
  [
    "Statistica assessments are selectable with no unsupported Prep option",
    panel.includes('| "statistics"') &&
      panel.includes('{ id: "statistics", label: "Statistica"') &&
      panel.includes('realm !== "statistics" || item.id !== "Prep"'),
  ],
  [
    "Statistica review links use its real map, lesson and quiz routes",
    panel.includes('/statistica?teacher_preview=1&level=') &&
      panel.includes('/statistica/lesson/') &&
      panel.includes('/statistica/quiz/'),
  ],
  [
    "Chance Hollow Levels 3-6 expose their real assessment banks",
    panel.includes('| "chance"') &&
      panel.includes('{ id: "chance", label: "Chance Hollow"') &&
      panel.includes('realm !== "chance" || Number(item.id.replace("Year ", "")) >= 3') &&
      panel.includes('realm_id: realm') &&
      panel.includes('getPretestForYearLabel(year, realm).length > 0') &&
      panel.includes('getPosttestForYearLabel(year, realm)?.questions.length'),
  ],
  [
    "Chance Hollow review links use its real map, lesson and quiz routes",
    panel.includes('/chance-hollow?level=') &&
      panel.includes('/chance-hollow/lesson/') &&
      panel.includes('/chance-hollow/quiz/') &&
      panel.includes('realm === "statistics" || realm === "chance"') &&
      panel.includes('week <= 5'),
  ],
  [
    "Starpath weekly content availability follows the program registry",
    panel.includes("getStarpathProgram") &&
      panel.includes('selectedStarpathWeek?.status === "implemented"') &&
      panel.includes('selectedStarpathWeek?.quiz?.status === "implemented"') &&
      !panel.includes("levelNumber <= 3"),
  ],
  ["Weekly lesson and quiz launchers use real runtime routes", panel.includes("buildLessonRoute") && panel.includes('type: "quiz"')],
  ["Result scenarios include pass, targeted, full and fail profiles", ["pre-pass", "pre-targeted", "pre-full", "post-pass", "post-fail"].every((scenario) => panel.includes(scenario))],
  ["Legend reveal state can be reset in the demo scope", panel.includes("resetLegendUnlockVideosForCurrentScope")],
  ["Gem preview queues a catalogue item without awarding it", panel.includes("fetchDemoGemVault") && panel.includes("enqueueReveal") && !panel.includes("awardAndReveal")],
  ["Realmies are retired: no Realmie reveal, and the old page redirects home", !/realmie/i.test(panel) && nextConfig.includes('"/my-realmies": "/world/treehouse"') && !fs.existsSync("app/my-realmies/page.tsx")],
  ["Panel does not import canonical assessment persistence", !panel.includes("saveRealmAssessment") && !panel.includes("saveStudentProgressState")],
  ["Canonical assessment persistence still rejects Demo Mode", progressSync.includes("export async function saveRealmAssessment") && progressSync.includes("if (isDemoPreviewMode()) return;")],
];

console.log("\nDemo Review Panel Audit");
console.log("=".repeat(64));
let passed = 0;
for (const [label, ok] of checks) {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}`);
  if (ok) passed += 1;
}
console.log("=".repeat(64));
console.log(`${passed}/${checks.length} checks passed.`);
if (passed !== checks.length) process.exit(1);
