import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (file) => fs.readFileSync(path.join(repoRoot, file), "utf8");
const measurelandsDir = path.join(repoRoot, "components/measurelands");
const componentFiles = fs.readdirSync(measurelandsDir)
  .filter((file) => file.endsWith(".tsx"))
  .sort();

const results = [];
const check = (label, ok, detail = "") => results.push({ label, ok, detail });

const css = read("app/globals.css");
const shell = read("components/assessment/AssessmentShell.tsx");
const renderer = read("components/TaskRenderer.tsx");
const fullscreen = read("components/FullscreenToggle.tsx");
const legacyVisual = read("components/assessment/MeasurelandsAssessmentVisual.tsx");

check(
  "Measurelands task frames carry an assessment-mode boundary",
  renderer.includes('data-assessment-mode={assessmentMode ? "true" : "false"}')
    && renderer.includes("assessmentMode={assessmentMode}"),
);
check(
  "Measurelands task frames cannot exceed the iPad content width",
  css.includes(".measurelands-task-frame > *")
    && css.includes("max-width: 100%")
    && css.includes("overflow-wrap: anywhere"),
);
check(
  "Measurelands SVG artwork scales within its container",
  css.includes(".measurelands-task-frame svg")
    && css.includes(".measurelands-assessment-visual svg")
    && css.includes("height: auto"),
);
check(
  "Measurelands controls use direct touch manipulation",
  css.includes(".measurelands-task-frame button")
    && css.includes("touch-action: manipulation"),
);
check(
  "Assessment shell has iPad landscape compaction",
  css.includes("@media (min-width: 744px) and (max-width: 1180px) and (max-height: 820px)")
    && shell.includes('data-wide-content={wideContent ? "true" : "false"}')
    && shell.includes("assessment-question-card"),
);
check(
  "Assessment navigation reserves the iPad home-indicator/fullscreen area",
  shell.includes("env(safe-area-inset-bottom)")
    && shell.includes("assessment-navigation")
    && fullscreen.includes("env(safe-area-inset-bottom)"),
);
check(
  "Legacy Measurelands assessment visuals share the responsive visual boundary",
  legacyVisual.includes("measurelands-assessment-visual")
    && legacyVisual.includes("measurelands-assessment-visual-stage"),
);

// Level 5 Week 4 (rows × columns): an 8-row array drawn full width put Next at 851-1011 in the weekly quiz, and a
// 6-row intro put "Let's build!" at 865-925 in the lessons. Arrays beside an answer or explanation are height-capped.
const areaCard = read("components/measurelands/MeasurelandsAreaCard.tsx");
const sceneOf = (name) => areaCard.slice(areaCard.indexOf(`function ${name}(`), areaCard.indexOf("\nfunction ", areaCard.indexOf(`function ${name}(`) + 1));
const arrayCap = Number(areaCard.match(/const ARRAY_IPAD_MAX_HEIGHT = (\d+);/)?.[1]);
check(
  "Level 5 rows × columns arrays beside an answer stay short enough for an iPad screen",
  arrayCap > 0 && arrayCap <= 260
    && /function ArrayGrid\(\{[^}]*maxHeight \}/.test(areaCard)
    && /maxWidth: maxHeight \? Math\.min\(maxWidth, Math\.floor\(\(w \* maxHeight\) \/ h\)\) : maxWidth/.test(sceneOf("ArrayGrid"))
    && sceneOf("QuizArrayAreaScene").includes("maxHeight={ARRAY_IPAD_MAX_HEIGHT}")
    && sceneOf("ArrayIntroScene").includes("maxHeight={ARRAY_IPAD_MAX_HEIGHT}")
    && sceneOf("SpotMistakeScene").includes("maxHeight={typedAnswer ? ARRAY_IPAD_MAX_HEIGHT : undefined}"),
  `cap ${arrayCap}`,
);
check(
  "Professor Gauge's typed area mistake puts his working and the answer box beside the grid",
  /md:grid-cols-\[minmax\(0,1fr\)_280px\] md:items-center">\s*\{gridPanel\}\s*<div className="space-y-3">\s*\{statement\}\s*<MeasureTypedNumber/.test(sceneOf("SpotMistakeScene")),
);

// Level 2 Week 7 calendars: an event's picture centred on top of its cell covered "12" and "15", and on the corner
// where four cells meet it belonged to none. It sits inside its own cell, above the date, never positioned over it.
const calendarNav = read("components/measurelands/MeasurelandsCalendarNavigateCard.tsx");
const eventMark = calendarNav.slice(calendarNav.indexOf("{event ? ("), calendarNav.indexOf("{EVENT_ICON[event.icon]"));
check(
  "Calendar event pictures sit inside their own date cell, above or beside the date",
  /className=\{`pointer-events-none order-first leading-none /.test(eventMark) && !/\babsolute\b/.test(eventMark)
    && /\$\{inset \|\| \(event && !eventBeside\) \? "flex-col gap-0\.5 leading-none" : eventBeside \? "gap-0\.5 leading-none" : ""\} \$\{tagged \? "pb-2" : ""\}/.test(calendarNav),
);
// A START or FINISH tag hangs over its cell's bottom edge. With an event drawn above the date it pushed the date down
// under the tag (Level 2 Week 7 "Days until", where the event is always FINISH): a tagged date is lifted clear of the
// tag, and its event sits beside the date.
check(
  "A START or FINISH tag never covers its date, with or without an event",
  /const tagged = \(isStart && !inset\) \|\| isEnd;\s*const eventBeside = !!event && tagged;/.test(calendarNav),
);
// Level 2 Week 7 weekly quiz (count the days between / until / which count): the dashed path marked exactly the days to
// count, which is the answer. A quiz draws no path, and every date takes a tap, so those days look like the rest; START and
// FINISH stay, as the question names those dates.
check(
  "Count-the-days quizzes draw no dashed path of the days to count",
  /const pathShown = inPath && countingHelp;/.test(calendarNav)
    && /borderStyle: pathShown && !isTapped \? "dashed" : "solid"/.test(calendarNav)
    && !/: inPath\s*\?/.test(calendarNav)
    && /<CalendarBeside calendar=\{calendar\(!quiz\)\}>/.test(calendarNav)
    && /const tappable = !!onTapDate && \(pathDates \? !isTapped && \(inPath \|\| !countingHelp\) : true\);/.test(calendarNav)
    && /pathDates=\{path\} countingHelp=\{!quiz\} events=\{task\.events\}/.test(calendarNav),
);

const svgFailures = [];
const widthRisks = [];
let svgCount = 0;

for (const file of componentFiles) {
  const source = fs.readFileSync(path.join(measurelandsDir, file), "utf8");
  const svgTags = source.match(/<svg\b[\s\S]*?>/g) ?? [];
  svgCount += svgTags.length;

  svgTags.forEach((tag, index) => {
    const hasSharedGlyphProps = tag.includes("{...c}") && source.includes('viewBox: "0 0 48 48"');
    const hasViewBox = /\bviewBox=/.test(tag) || hasSharedGlyphProps;
    const hasWidth = /\bwidth=/.test(tag) || /\bclassName=/.test(tag) || hasSharedGlyphProps;
    if (!hasViewBox || !hasWidth) {
      svgFailures.push(`${file} svg ${index + 1}`);
    }
  });

  for (const match of source.matchAll(/min-w-\[(\d+)px\]/g)) {
    const width = Number(match[1]);
    if (width > 700) widthRisks.push(`${file}: ${width}px`);
  }
}

check(
  `All ${svgCount} Measurelands SVGs have a viewBox and declared width`,
  svgFailures.length === 0,
  svgFailures.join(", "),
);
check(
  "No Measurelands component requires an iPad-breaking fixed minimum width",
  widthRisks.length === 0,
  widthRisks.join(", "),
);

// Level 6 Week 4 quiz (Q8 "How much is this in L?"): the typed answer stacked under the jug put Check at 825 and Next at
// 872-914 on an 820-pixel iPad screen. The answer box sits beside the instrument on a wide screen.
const convertCard = read("components/measurelands/MeasurelandsMetricConvertCard.tsx");
const labRead = convertCard.slice(convertCard.indexOf("function LabReadScene"), convertCard.indexOf("function CompareScene"));
check(
  "Typed metric conversions put the answer box beside the instrument on a wide screen",
  /md:grid-cols-\[minmax\(0,1fr\)_minmax\(280px,380px\)\]">\s*\{instrument\}\s*<SlimTypedAnswer/.test(labRead),
);

// Level 1-2 balance intros (LATER-013): each scale prints "TEDDY BEAR · 3 CUBES", and the caption under it said
// "Teddy Bear = 3 cubes" again, which pushed the page past an iPad screen. The caption keeps only what the scale does not say.
const massCard = read("components/measurelands/MeasurelandsMassMeasureCard.tsx");
check(
  "Balance intros never repeat the scale's own label and count in a caption",
  /function captionBeyondCount\(/.test(massCard)
    && /const caption = captionBeyondCount\(item\.caption, item\.label, item\.cubes\);/.test(massCard)
    && !/\{item\.caption\}/.test(massCard),
);

// Order cards (LATER-098): the order number hung over the card edge (the last column's "3" was cut in half) and, as the
// card's first span, took the Level 3-4 look's 2.4rem picture size. It sits inside the corner, after the picture.
for (const file of ["MeasurelandsAreaCard", "MeasurelandsDurationCard", "MeasurelandsCapacityCard"]) {
  const source = read(`components/measurelands/${file}.tsx`);
  check(
    `${file} order numbers sit inside the card, after its picture`,
    !/absolute -right-2 -top-2 flex h-6 w-6/.test(source) && /absolute right-1\.5 top-1\.5 flex h-7 w-7 items-center justify-center rounded-full bg-\[#0f766e\]/.test(source)
      && (file === "MeasurelandsCapacityCard" || /\{(?:s|it)\.emoji\}<\/span>\s*(?:\{\/\*[^]*?\*\/\}\s*)?\{order >= 0 \? <span className="absolute right-1\.5/.test(source)),
  );
}

const failures = results.filter((result) => !result.ok);
console.log("\nMeasurelands iPad Render Audit\n" + "=".repeat(72));
for (const result of results) {
  console.log(`${result.ok ? "PASS" : "FAIL"}  ${result.label}${result.detail ? ` (${result.detail})` : ""}`);
}
console.log("=".repeat(72));
console.log(`${results.length - failures.length}/${results.length} checks passed across ${componentFiles.length} components.`);

if (failures.length > 0) process.exit(1);
