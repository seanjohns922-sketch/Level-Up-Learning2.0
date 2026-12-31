"use client";

import ReadAloudBtn from "@/components/ReadAloudBtn";
import type { MABVisualData, PlaceValueName } from "@/data/activities/year2/lessonEngine";

function placeLabel(place: PlaceValueName) {
  if (place === "hundred_thousands") return "Hundred Thousands";
  if (place === "ten_thousands") return "Ten Thousands";
  if (place === "thousands") return "Thousands";
  if (place === "hundreds") return "Hundreds";
  if (place === "tens") return "Tens";
  return "Ones";
}

function countLabel(place: PlaceValueName, count: number | null) {
  if (count === null) return placeLabel(place).toLowerCase();
  if (place === "hundred_thousands") return count === 1 ? "hundred thousand" : "hundred thousands";
  if (place === "ten_thousands") return count === 1 ? "ten thousand" : "ten thousands";
  if (place === "thousands") return count === 1 ? "thousand" : "thousands";
  if (place === "hundreds") return count === 1 ? "hundred" : "hundreds";
  if (place === "tens") return count === 1 ? "ten" : "tens";
  return count === 1 ? "one" : "ones";
}

function placeCount(questionData: MABVisualData, place: PlaceValueName) {
  if (place === "hundred_thousands") return questionData.hundredThousands;
  if (place === "ten_thousands") return questionData.tenThousands;
  if (place === "thousands") return questionData.thousands;
  if (place === "hundreds") return questionData.hundreds;
  if (place === "tens") return questionData.tens;
  return questionData.ones;
}

/**
 * Level 2 blocks (L2-NN-J01): true MAB proportions where it matters. A hundred is a flat, a 10 by
 * 10 square; a ten is a rod as long as the flat's side (a flat is 10 rods wide); a one is a cube as
 * thick as a rod. Inline sizes, so the Number Nexus look's chip styles do not resize them.
 */
const SIDE = 64;
const ROD = 12;
const ruled = (line: string, cell: number) => ({
  backgroundImage: `repeating-linear-gradient(to right, transparent 0 ${cell - 1}px, ${line} ${cell - 1}px ${cell}px)`,
});
const FLAT_STYLE = {
  width: SIDE, height: SIDE, background: "#15a896",
  backgroundImage: `repeating-linear-gradient(to right, transparent 0 ${SIDE / 10 - 1}px, #0d7f73 ${SIDE / 10 - 1}px ${SIDE / 10}px), repeating-linear-gradient(to bottom, transparent 0 ${SIDE / 10 - 1}px, #0d7f73 ${SIDE / 10 - 1}px ${SIDE / 10}px)`,
  boxShadow: "inset 2px 2px 0 rgba(255,255,255,0.45)",
};
const ROD_STYLE = { width: SIDE, height: ROD, backgroundColor: "#38bdf8", ...ruled("#0284c7", SIDE / 10), boxShadow: "inset 0 2px 0 rgba(255,255,255,0.5)" };
const CUBE_STYLE = { width: ROD + 2, height: ROD + 2, background: "linear-gradient(135deg, #ffcf6b, #f59e0b)", boxShadow: "inset 2px 2px 0 rgba(255,255,255,0.55)" };

function ProportionalBlocks({ place, count }: { place: PlaceValueName; count: number }) {
  if (place === "hundreds") return <div className="flex flex-wrap gap-1.5">{Array.from({ length: count }, (_, i) => <span key={i} data-mab-flat className="block rounded-[3px]" style={FLAT_STYLE} />)}</div>;
  if (place === "tens") return <div className="flex flex-wrap gap-x-2 gap-y-2">{Array.from({ length: count }, (_, i) => <span key={i} data-mab-rod className="block rounded-[3px]" style={ROD_STYLE} />)}</div>;
  return <div className="flex flex-wrap gap-1.5">{Array.from({ length: count }, (_, i) => <span key={i} data-mab-one className="block rounded-[2px]" style={CUBE_STYLE} />)}</div>;
}

function MABChipVisual({
  place,
  count,
  flats = false,
}: {
  place: PlaceValueName;
  count: number | null;
  flats?: boolean;
}) {
  if (count === null) {
    return (
      <div className="flex min-h-20 items-center justify-center rounded-2xl border-2 border-dashed border-amber-300 bg-amber-50 text-3xl font-black text-amber-700">
        ?
      </div>
    );
  }

  if (flats && (place === "hundreds" || place === "tens" || place === "ones")) return <ProportionalBlocks place={place} count={count} />;

  if (place === "hundreds") {
    return (
      <div className="grid grid-cols-3 gap-1.5">
        {Array.from({ length: count }).map((_, index) => (
          <div
            key={index}
            className="h-10 w-10 rounded-lg border border-teal-300 bg-teal-100 shadow-sm"
          />
        ))}
      </div>
    );
  }

  if (place === "tens") {
    return (
      <div className="flex flex-wrap gap-2">
        {Array.from({ length: count }).map((_, index) => (
          <div
            key={index}
            className="h-3 w-16 rounded-full border border-cyan-300 bg-cyan-100 shadow-sm"
          />
        ))}
      </div>
    );
  }

  if (
    place === "hundred_thousands" ||
    place === "ten_thousands" ||
    place === "thousands"
  ) {
    const chipClass =
      place === "hundred_thousands"
        ? "border-fuchsia-300 bg-fuchsia-100 text-fuchsia-800"
        : place === "ten_thousands"
          ? "border-indigo-300 bg-indigo-100 text-indigo-800"
          : "border-sky-300 bg-sky-100 text-sky-800";
    const chipLabel =
      place === "hundred_thousands" ? "100k" : place === "ten_thousands" ? "10k" : "1k";
    return (
      <div className="flex flex-wrap gap-2">
        {Array.from({ length: count }).map((_, index) => (
          <div
            key={index}
            className={`rounded-lg border px-3 py-1.5 text-sm font-black shadow-sm ${chipClass}`}
          >
            {chipLabel}
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="flex flex-wrap gap-2">
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          className="h-4 w-4 rounded-sm border border-emerald-300 bg-emerald-100 shadow-sm"
        />
      ))}
    </div>
  );
}

export default function PlaceValueMABVisual({
  questionData,
  title = "MAB model",
  hideCounts: hideCountsProp = false,
}: {
  questionData: MABVisualData;
  title?: string;
  /** The counts are the question (Level 2, L2-NN-J01): no count under a column, none read aloud, blocks in proportion. */
  hideCounts?: boolean;
}) {
  const hideCounts = hideCountsProp || questionData.hideCounts === true;
  const visiblePlaces = questionData.placeValues;
  const diagramSpeech = hideCounts
    ? `${visiblePlaces.map((place) => placeLabel(place).toLowerCase()).join(", ")} blocks. Count each kind.`
    : visiblePlaces.map(place => {
      const count = placeCount(questionData, place);
      return count === null ? `${placeLabel(place)}: missing part.` : `${count} ${countLabel(place, count)}.`;
    }).join(" ");

  return (
    <div className="mt-4 rounded-2xl border border-teal-100 bg-teal-50 p-4">
      <div className="flex items-center justify-between gap-3"><div className="text-xs font-bold uppercase tracking-wide text-teal-700">{title}</div><ReadAloudBtn text={`${title}. ${diagramSpeech}`} label="Read diagram" /></div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {visiblePlaces.map((place) => {
          const count = placeCount(questionData, place);

          return (
            <div key={place} className="rounded-2xl border border-gray-200 bg-white p-3">
              <div className="text-xs font-bold uppercase tracking-wide text-gray-500">
                {placeLabel(place)}
              </div>
              <div className="mt-3">
                <MABChipVisual place={place} count={count} flats={hideCounts} />
              </div>
              {hideCounts && count !== null ? null : (
                <div className="mt-2 text-sm text-gray-600">
                  {count === null ? "Missing part" : `${count} ${countLabel(place, count)}`}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
