export type Pos = Readonly<{ x: number; y: number }>;

export type Room = Readonly<{
  width: number;
  height: number;
  walls: ReadonlySet<string>;
  start: Pos;
  button: Pos;
  door: Pos;
  exit: Pos;
}>;

export const key = (p: Pos): string => `${p.x},${p.y}`;
export const same = (a: Pos, b: Pos): boolean => a.x === b.x && a.y === b.y;

/** Rows of text: # wall, . floor, P start, B button, D door, E exit. */
export function parseRoom(rows: readonly string[]): Room {
  const width = rows[0]?.length ?? 0;
  if (width === 0 || rows.some((row) => row.length !== width)) {
    throw new Error('Room rows must be non-empty and the same length');
  }

  const walls = new Set<string>();
  const found: Record<string, Pos[]> = { P: [], B: [], D: [], E: [] };
  rows.forEach((row, y) => {
    [...row].forEach((char, x) => {
      if (char === '#') walls.add(key({ x, y }));
      else if (char in found) found[char]!.push({ x, y });
      else if (char !== '.') throw new Error(`Unknown room character "${char}"`);
    });
  });

  const only = (char: string): Pos => {
    const [first, ...rest] = found[char]!;
    if (!first || rest.length > 0) throw new Error(`Room needs exactly one "${char}"`);
    return first;
  };

  return { width, height: rows.length, walls, start: only('P'), button: only('B'), door: only('D'), exit: only('E') };
}

export const firstRoom = parseRoom([
  '#########',
  '#P....#.#',
  '#.....D.#',
  '#.B...#E#',
  '#########',
]);
