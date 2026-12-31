/**
 * Coach tips for the Level 7 Number and Measurelands weekly quiz results, one per week. The keyword
 * fallback in skill-coaching gave Prep-level tips here ("Area is the space inside — count the squares").
 */
const NUMBER: Record<number, string> = {
  1: "A square root undoes squaring. Check your root by multiplying it by itself.",
  2: "Break the number into primes, then count each repeated prime to write its power.",
  3: "Each power of ten is ten times the one before. Match the exponent to the number of zeros.",
  4: "Multiply or divide the top and bottom by the same number, and the fraction keeps its value.",
  5: "On a number line, adding a negative moves left and subtracting a negative moves right.",
  6: "Count the equal spaces between two whole numbers before you read a point.",
  7: "Look only at the next digit when you round, and estimate first to check the size of your answer.",
  8: "Use a common denominator to add or subtract fractions. To divide, multiply by the reciprocal.",
  9: "Line up the decimal points to add or subtract. Count decimal places to place the point in a product.",
  10: "Add the ratio parts to find the number of equal shares, then find the value of one share.",
  11: "Find 10% first, then build the percentage you need. Take a discount off before you add delivery.",
};
const MEASUREMENT: Record<number, string> = {
  1: "Use the perpendicular height, and halve base × height for a triangle.",
  2: "Find each area first, then use it to work out a cost or a missing length.",
  3: "A prism's volume is its cross-section area times its length.",
  4: "Find the volume in cm³ first, then divide by 1000 to get litres.",
  5: "A diameter is two radii, and circumference ÷ diameter is always close to 3.14.",
  6: "Circumference = π × diameter. Double a radius first to get the diameter.",
  7: "Name the angle pair first: corresponding and alternate angles are equal, co-interior angles add to 180°.",
  8: "Write the angle rule as an equation, then solve it for the unknown.",
  9: "A triangle's angles add to 180°, and an exterior angle equals the two opposite interior angles.",
  10: "Split the polygon into triangles from one corner: the angle sum is (n − 2) × 180°.",
  11: "Find the value of one ratio part, then scale it for each amount.",
};
export function level7QuizCoachTip(realm: string | null | undefined, week: number): string | undefined {
  return realm === "number" ? NUMBER[week] : realm === "measurement" ? MEASUREMENT[week] : undefined;
}
