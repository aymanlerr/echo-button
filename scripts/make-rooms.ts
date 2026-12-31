/**
 * Builds the randomised rooms and writes them into the project. Run it with `npm run rooms`.
 * It is seeded, so the same code always writes the same rooms.
 */
import { writeFileSync } from 'node:fs';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { start, step, won, type Input, type Move } from '../src/game.ts';
import { parseRoom, type EchoKind, type Group, type Room, type RoomSource } from '../src/room.ts';
import { solve } from './solve.ts';

type Family = 'gates' | 'crowd' | 'timer' | 'twin' | 'loop';
type Made = { source: RoomSource; runs: Move[][]; score: number; family: Family };

const families: Record<Family, { quota: number; pool: number; width: number; height: number; echoes: number; shortest: number }> = {
  gates: { quota: 35, pool: 60, width: 11, height: 9, echoes: 2, shortest: 14 },
  crowd: { quota: 15, pool: 20, width: 9, height: 8, echoes: 3, shortest: 11 },
  timer: { quota: 25, pool: 150, width: 11, height: 9, echoes: 1, shortest: 12 },
  twin: { quota: 15, pool: 24, width: 9, height: 8, echoes: 2, shortest: 11 },
  loop: { quota: 10, pool: 30, width: 9, height: 7, echoes: 1, shortest: 8 },
};

function seeded(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const beside = (x: number, y: number) => [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]] as const;

/** A random room for a family. Most are useless; the checks below throw those away. */
function draft(family: Family, random: () => number): RoomSource {
  const { width, height, echoes: count } = families[family];
  const below = (n: number) => Math.floor(random() * n);
  const grid = Array.from({ length: height }, (_, y) =>
    Array.from({ length: width }, (_, x): string => (x === 0 || y === 0 || x === width - 1 || y === height - 1 ? '#' : '.')),
  );
  const get = (x: number, y: number) => grid[y]![x]!;
  const set = (x: number, y: number, char: string) => (grid[y]![x] = char);
  const doors: Group[] = [];

  // Dividing walls, each with one gap that is open or holds a door.
  const dividers = family === 'loop' ? 0 : 1 + (random() < (family === 'gates' ? 0.7 : 0.35) ? 1 : 0);
  for (let d = 0; d < dividers; d++) {
    const upright = random() < 0.5;
    const line = 2 + below((upright ? width : height) - 4);
    const length = (upright ? height : width) - 2;
    const gap = 1 + below(length);
    for (let i = 1; i <= length; i++) set(upright ? line : i, upright ? i : line, '#');
    const door = random() < 0.8 ? (d === 0 ? 'b' : 'c') : null;
    set(upright ? line : gap, upright ? gap : line, door ? door.toUpperCase() : '.');
    if (door) doors.push(door);
  }

  const density = (family === 'loop' ? 0.28 : 0.1) + random() * 0.18;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) if (get(x, y) === '.' && random() < density) set(x, y, '#');
  }

  // The exit, on any side, shut in except for door A.
  const side = below(4);
  const ex = side === 0 ? 1 : side === 1 ? width - 2 : 1 + below(width - 2);
  const ey = side === 2 ? 1 : side === 3 ? height - 2 : 1 + below(height - 2);
  const inside = beside(ex, ey).filter(([x, y]) => x > 0 && y > 0 && x < width - 1 && y < height - 1);
  const [ax, ay] = inside[below(inside.length)]!;
  for (const [x, y] of inside) set(x, y, '#');
  set(ax, ay, 'A');
  set(ex, ey, 'E');
  doors.push('a');

  const place = (char: string) => {
    for (let tries = 0; tries < 80; tries++) {
      const x = 1 + below(width - 2);
      const y = 1 + below(height - 2);
      if (get(x, y) === '.') return void set(x, y, char);
    }
  };
  place('P');
  // Only doors that survived the steps above need buttons.
  const present = doors.filter((group) => grid.some((row) => row.includes(group.toUpperCase())));
  const timers: Partial<Record<Group, number>> = {};
  if (family === 'timer' || family === 'twin' || family === 'loop') {
    timers.a = family === 'loop' ? 2 + below(3) : 3 + below(7);
  }
  for (const group of present) {
    place(group);
    const second = group === 'a' && (family === 'loop' || random() < (family === 'gates' ? 0.25 : 0.7));
    if (second) place(group);
  }

  const echoes: EchoKind[] = Array.from({ length: count }, () =>
    family === 'loop' ? 'loop' : random() < 0.2 ? 'mirror' : 'plain',
  );
  return { name: '', hint: '', echoes, timers, rows: grid.map((row) => row.join('')) };
}

const winsWith = (room: Room, runs: Move[][]) =>
  won(runs.flatMap((run, i): Input[] => (i === 0 ? [...run] : ['restart', ...run])).reduce(step, start(room)));

/** Your shortest way out once a loop echo has recorded `run`, using the real rules. */
function after(room: Room, run: readonly Move[]): Move[] | null {
  const first = step(run.reduce(step, start(room)), 'restart');
  const seen = new Set<string>();
  const queue = [first];
  for (const state of queue) {
    for (const move of ['up', 'down', 'left', 'right', 'wait'] as const) {
      const next = step(state, move);
      if (won(next)) return [...next.run];
      const { player, echoes, charge } = next;
      const id = `${player.x},${player.y},${echoes[0]!.pos.x},${echoes[0]!.pos.y},${next.run.length % run.length},${charge.join()}`;
      if (!seen.has(id)) {
        seen.add(id);
        queue.push(next);
      }
    }
  }
  return null;
}

const shortRuns: Move[][] = [2, 3, 4].flatMap((length) =>
  Array.from({ length }).reduce<Move[][]>(
    (all) => all.flatMap((run) => (['up', 'down', 'left', 'right'] as const).map((move) => [...run, move])),
    [[]],
  ),
);

/** A loop room is only worth keeping if repeating is what gets you out. */
function solveLoop(room: Room): Move[][] | null {
  if (solve(room, 0)) return null;
  const once = { ...room, echoes: ['plain' as const] };
  let best: Move[][] | null = null;
  for (const run of shortRuns) {
    const mine = after(room, run);
    if (!mine) continue;
    if (after(once, run)) return null; // Walking it once would do, so the loop adds nothing.
    if (!best || mine.length < best[1]!.length) best = [run, mine];
  }
  return best;
}

/** A quick test that throws out most hopeless drafts before the slow search. */
function connected(room: Room): boolean {
  const reached = new Set([`${room.start.x},${room.start.y}`]);
  const queue = [room.start];
  for (const { x, y } of queue) {
    for (const [nx, ny] of beside(x, y)) {
      const id = `${nx},${ny}`;
      if (nx < 0 || ny < 0 || nx >= room.width || ny >= room.height || room.walls.has(id) || reached.has(id)) continue;
      reached.add(id);
      queue.push({ x: nx, y: ny });
    }
  }
  return [room.exit, ...room.buttons.map((b) => b.pos)].every((p) => reached.has(`${p.x},${p.y}`));
}

function judge(family: Family, source: RoomSource): Made | null {
  let room: Room;
  try {
    room = parseRoom(source);
  } catch {
    return null;
  }
  if (!connected(room)) return null;
  const { echoes: count, shortest } = families[family];
  let runs: Move[][] | null;
  if (family === 'loop') {
    runs = solveLoop(room);
  } else {
    if (solve(room, count - 1)) return null; // It must need every echo.
    runs = solve(room, count);
  }
  const mine = runs?.at(-1);
  if (!runs || !mine || mine.length < shortest || !winsWith(room, runs)) return null;

  const groups = new Set(room.doors.map((door) => door.group));
  if (family !== 'loop') {
    // Every door must matter: walling it up must make the room impossible.
    for (const group of groups) {
      const shut = new Set(room.walls);
      for (const door of room.doors) if (door.group === group) shut.add(`${door.pos.x},${door.pos.y}`);
      const without = { ...room, walls: shut, doors: room.doors.filter((d) => d.group !== group), buttons: room.buttons.filter((b) => b.group !== group) };
      if (group !== 'a' && solve(without, count)) return null;
    }
    // A timer room must need its timer, not merely have one.
    if (source.timers?.a && solve(parseRoom({ ...source, timers: {} }), count)) {
      if (family === 'timer') return null;
    }
  }

  const detour = mine.length - Math.abs(room.start.x - room.exit.x) - Math.abs(room.start.y - room.exit.y);
  const score =
    mine.length + detour / 2 + 5 * (count - 1) + 4 * (groups.size - 1) +
    (source.timers?.a ? 4 : 0) + (family === 'loop' ? 6 : 0) + (room.echoes.includes('mirror') ? 3 : 0);
  return { source, runs, score, family };
}

function makeFamily(family: Family): Made[] {
  const { quota, pool } = families[family];
  const random = seeded(Object.keys(families).indexOf(family) + 1);
  const found = new Map<string, Made>();
  for (let tries = 1; found.size < pool && tries <= 400_000; tries++) {
    const source = draft(family, random);
    const made = judge(family, source);
    if (!made) continue;
    found.set(source.rows.join('/'), made);
    if (found.size % 5 === 0) console.log(`${family}: ${found.size}/${pool} after ${tries} drafts, ${(performance.now() / 60000).toFixed(1)} min`);
  }
  if (found.size < quota) throw new Error(`${family}: only ${found.size} rooms found`);
  // Keep the hardest.
  return [...found.values()].sort((a, b) => b.score - a.score).slice(0, quota);
}

if (isMainThread) {
  const all = (
    await Promise.all(
      Object.keys(families).map(
        (family) =>
          new Promise<Made[]>((resolve, reject) => {
            const worker = new Worker(new URL(import.meta.url), { workerData: family });
            worker.on('message', resolve);
            worker.on('error', reject);
          }),
      ),
    )
  ).flat();
  all.sort((a, b) => a.score - b.score); // Easiest first, so the families mix as the numbers climb.

  const sources = all.map(({ source: { rows, echoes, timers } }) => ({ rows, echoes, timers }));
  writeFileSync(
    new URL('../src/random-rooms.ts', import.meta.url),
    `// Written by scripts/make-rooms.ts. Do not edit by hand.\nimport type { RoomSource } from './room.ts';\n\n` +
      `export const randomSources: readonly Omit<RoomSource, 'name' | 'hint'>[] = [\n${sources.map((s) => `  ${JSON.stringify(s)},`).join('\n')}\n];\n`,
  );
  writeFileSync(
    new URL('../test/random-solutions.json', import.meta.url),
    `[\n${all.map(({ family, score, runs }) => JSON.stringify({ family, score, runs })).join(',\n')}\n]\n`,
  );
  console.log('wrote', all.length, 'rooms');
} else {
  parentPort!.postMessage(makeFamily(workerData as Family));
}
