import type { PlaceValueName, PlaceValueBuilderQuestion } from './lessonEngine';

export function digitForPlace(value: number, place: PlaceValueName) {
  if (place === "hundred_thousands") return Math.floor(value / 100000) % 10;
  if (place === "ten_thousands") return Math.floor(value / 10000) % 10;
  if (place === "thousands") return Math.floor(value / 1000) % 10;
  if (place === "hundreds") return Math.floor(value / 100) % 10;
  if (place === "tens") return Math.floor(value / 10) % 10;
  return value % 10;
}

function placeMultiplier(place: PlaceValueName) {
  if (place === "hundred_thousands") return 100000;
  if (place === "ten_thousands") return 10000;
  if (place === "thousands") return 1000;
  if (place === "hundreds") return 100;
  if (place === "tens") return 10;
  return 1;
}

export function derivePlaceValueBuilderAnswer(question: Pick<PlaceValueBuilderQuestion, "targetNumber" | "mode" | "place" | "hundredThousands" | "tenThousands" | "thousands" | "hundreds" | "tens" | "ones">) {
  if (question.mode === "identify_number") {
    return question.targetNumber;
  }

  const place = question.place ?? "ones";
  const visibleCount =
    place === "hundred_thousands"
      ? question.hundredThousands
      : place === "ten_thousands"
      ? question.tenThousands
      : place === "thousands"
      ? question.thousands
      : place === "hundreds"
      ? question.hundreds
      : place === "tens"
      ? question.tens
      : question.ones;

  // Missing blocks are null in the visual, not zero in the number.
  const count = visibleCount ?? (question.mode === "missing_mab_part"
    ? digitForPlace(question.targetNumber, place)
    : 0);

  if (question.mode === "identify_place") {
    return count;
  }

  return count * placeMultiplier(place);
}
