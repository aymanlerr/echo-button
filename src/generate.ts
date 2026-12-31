import { start, step, won, type Input, type Move } from './game.ts';
import { parseRoom, type EchoKind, type Room, type RoomSource } from './room.ts';
import { solve } from './solve.ts';

export const GENERATED = 100;

export type Generated = Readonly<{
  room: Room;
  /** One winning set of runs, for the tests. The game never shows it. */
  runs: readonly (readonly Move[])[];
}>;

const WIDTH = 9;
const HEIGHT = 7;

/** A small seeded generator (mulberry32), so a room number always gives the same room. */
function seeded(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Shape = 'solo' | 'pair' | 'relay';

/** Rooms get harder as the numbers go up. */
const shapeOf = (n: number): Shape => (n <= 30 ? 'solo' : n <= 65 ? 'pair' : 'relay');

const hints: Record<Shape, string> = {
  solo: 'One echo. Door A stays open only while something is standing on button A.',
  pair: 'Door A needs every A button held at the same time.',
  relay: 'One button is shut away behind another door. Decide who has to get there, and in what order.',
};

const mirrorHint = ' A mirror echo swaps your left and right, and a press that bumps a wall is still recorded.';

/** A random room of the given shape. It may well be impossible; the solver decides. */
function draft(shape: Shape, random: () => number): string[] {
  const below = (n: number) => Math.floor(random() * n);
  const grid = Array.from({ length: HEIGHT }, (_, y) =>
    Array.from({ length: WIDTH }, (_, x): string =>
      x === 0 || y === 0 || x >= WIDTH - 3 || y === HEIGHT - 1 || random() < 0.2 ? '#' : '.',
    ),
  );

  // The exit sits in a nook behind door A.
  const doorY = 1 + below(HEIGHT - 2);
  grid[doorY]![WIDTH - 3] = 'A';
  grid[doorY]![WIDTH - 2] = 'E';

  const place = (char: string, fromX = 1, toX = WIDTH - 4) => {
    for (let tries = 0; tries < 50; tries++) {
      const x = fromX + below(toX - fromX + 1);
      const y = 1 + below(HEIGHT - 2);
      if (grid[y]![x] === '.') {
        grid[y]![x] = char;
        return;
      }
    }
  };

  if (shape === 'relay') {
    for (const row of grid.slice(1, -1)) row[3] = '#';
    grid[1 + below(HEIGHT - 2)]![3] = 'B';
    place('P', 1, 2);
    place('b', 1, 2);
    place('a', 4, 5);
  } else {
    place('P');
    place('a');
    if (shape === 'pair') place('a');
  }
  return grid.map((row) => row.join(''));
}

export function generate(n: number): Generated {
  const shape = shapeOf(n);
  const random = seeded(n);
  const count = shape === 'solo' ? 1 : 2;

  for (let attempt = 0; attempt < 2000; attempt++) {
    const echoes: EchoKind[] = Array.from({ length: count }, () => (random() < 0.25 ? 'mirror' : 'plain'));
    const source: RoomSource = {
      name: `Random ${n}`,
      hint: hints[shape] + (echoes.includes('mirror') ? mirrorHint : ''),
      echoes,
      rows: draft(shape, random),
    };

    let room: Room;
    try {
      room = parseRoom(source);
    } catch {
      continue; // Something did not fit, such as a second button.
    }

    // It must need every echo, and take enough moves to be worth playing.
    if (solve(room, count - 1)) continue;
    const runs = solve(room, count);
    if (!runs || runs.at(-1)!.length < 9) continue;

    // Check against the real rules before offering it.
    const inputs = runs.flatMap((run, i): Input[] => (i === 0 ? [...run] : ['restart', ...run]));
    if (won(inputs.reduce(step, start(room)))) return { room, runs };
  }
  throw new Error(`No room found for number ${n}`);
}
