export type Pos = Readonly<{ x: number; y: number }>;
export type Group = 'a' | 'b' | 'c';
export type EchoKind = 'plain';

export type Button = Readonly<{ pos: Pos; group: Group }>;
/** A door is open while every button of its group is on. */
export type Door = Readonly<{ pos: Pos; group: Group }>;

export type RoomSource = Readonly<{
  name: string;
  hint: string;
  /** # wall, . floor, P start, E exit, a b c buttons, A B C their doors. */
  rows: readonly string[];
  /** The echoes this room gives you, in the order your runs become them. */
  echoes: readonly EchoKind[];
}>;

export type Room = Readonly<{
  name: string;
  hint: string;
  width: number;
  height: number;
  walls: ReadonlySet<string>;
  start: Pos;
  exit: Pos;
  buttons: readonly Button[];
  doors: readonly Door[];
  echoes: readonly EchoKind[];
}>;

export const key = (p: Pos): string => `${p.x},${p.y}`;
export const same = (a: Pos, b: Pos): boolean => a.x === b.x && a.y === b.y;

export function parseRoom({ name, hint, rows, echoes }: RoomSource): Room {
  const width = rows[0]?.length ?? 0;
  if (width === 0 || rows.some((row) => row.length !== width)) {
    throw new Error('Room rows must be non-empty and the same length');
  }

  const walls = new Set<string>();
  const starts: Pos[] = [];
  const exits: Pos[] = [];
  const buttons: Button[] = [];
  const doors: Door[] = [];
  rows.forEach((row, y) => {
    [...row].forEach((char, x) => {
      const pos = { x, y };
      if (char === '#') walls.add(key(pos));
      else if (char === 'P') starts.push(pos);
      else if (char === 'E') exits.push(pos);
      else if (char === 'a' || char === 'b' || char === 'c') buttons.push({ pos, group: char });
      else if (char === 'A' || char === 'B' || char === 'C') doors.push({ pos, group: char.toLowerCase() as Group });
      else if (char !== '.') throw new Error(`Unknown room character "${char}"`);
    });
  });

  const only = (found: Pos[], char: string): Pos => {
    const [first, ...rest] = found;
    if (!first || rest.length > 0) throw new Error(`Room needs exactly one "${char}"`);
    return first;
  };
  for (const { group } of doors) {
    if (!buttons.some((b) => b.group === group)) throw new Error(`Door "${group.toUpperCase()}" has no button`);
  }
  for (const { group } of buttons) {
    if (!doors.some((d) => d.group === group)) throw new Error(`Button "${group}" has no door`);
  }

  return {
    name, hint, width, height: rows.length, walls,
    start: only(starts, 'P'), exit: only(exits, 'E'), buttons, doors, echoes,
  };
}
