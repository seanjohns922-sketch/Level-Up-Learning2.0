import { foldNet, normalise, type Cell } from "./nets";

// Level 5 Starpath lessons and weekly quizzes only: every one of the 11 cube nets, and the six-square
// shapes that cannot fold. The frozen Level 5 and Level 7 tests read the small HEXOMINOES pool in
// nets.ts, so it stays as it is; lessons and quizzes draw from these pools instead.

const key = (cell: Cell) => `${cell.r}:${cell.c}`;

/** One name per shape, whatever way round it is drawn or flipped. */
export function shapeKey(cells: readonly Cell[]): string {
  const forms: Cell[][] = [];
  let current = [...cells];
  for (let turn = 0; turn < 4; turn += 1) {
    current = current.map(({ r, c }) => ({ r: c, c: -r }));
    forms.push(current, current.map(({ r, c }) => ({ r, c: -c })));
  }
  return forms.map((form) => normalise(form).map(key).sort().join(" ")).sort()[0]!;
}

/** Every free hexomino (35), each drawn in one upright orientation (at least as tall as it is wide). */
function hexominoes(): Cell[][] {
  let level = new Map<string, Cell[]>([["0:0", [{ r: 0, c: 0 }]]]);
  for (let size = 1; size < 6; size += 1) {
    const next = new Map<string, Cell[]>();
    for (const cells of level.values()) {
      const taken = new Set(cells.map(key));
      for (const { r, c } of cells) {
        for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
          const cell = { r: r + dr, c: c + dc };
          if (taken.has(key(cell))) continue;
          const grown = [...cells, cell];
          const id = shapeKey(grown);
          if (!next.has(id)) next.set(id, grown);
        }
      }
    }
    level = next;
  }
  return [...level.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([, cells]) => {
      const flat = normalise(cells);
      const rows = Math.max(...flat.map((cell) => cell.r)) + 1;
      const cols = Math.max(...flat.map((cell) => cell.c)) + 1;
      return cols > rows ? normalise(flat.map(({ r, c }) => ({ r: c, c: r }))) : flat;
    });
}

const extentOk = (cells: Cell[]) => {
  const rows = Math.max(...cells.map((cell) => cell.r)) + 1;
  const cols = Math.max(...cells.map((cell) => cell.c)) + 1;
  return rows <= 5 && cols <= 3;
};

const ALL = hexominoes();

/** The 11 cube nets. */
export const LESSON_CUBE_NETS: readonly Cell[][] = ALL.filter((cells) => foldNet(cells).valid);

/** Six squares that cannot fold into a cube, small enough to draw beside the nets (no straight line of six). */
export const LESSON_NON_NETS: readonly Cell[][] = ALL.filter((cells) => !foldNet(cells).valid && extentOk(cells));
