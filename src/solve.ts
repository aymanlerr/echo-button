import { walk, type Move } from './game.ts';
import { key, same, type Group, type Pos, type Room } from './room.ts';

const moves: readonly Move[] = ['up', 'down', 'left', 'right', 'wait'];
const mirrored: Record<Move, Move> = { up: 'up', down: 'down', left: 'right', right: 'left', wait: 'wait' };
const groups: readonly Group[] = ['a', 'b', 'c'];

/**
 * Finds the shortest way out with `helpers` echoes, searching everyone's moves at once.
 * Returns the run to record for each echo and then your own, or null if there is no way.
 *
 * It only handles rooms with plain and mirror echoes and no timer buttons: there, an echo can
 * be made to take any path, so what the search finds can always be recorded.
 */
export function solve(room: Room, helpers: number): Move[][] | null {
  const cells: Pos[] = [];
  for (let y = 0; y < room.height; y++) {
    for (let x = 0; x < room.width; x++) if (!room.walls.has(key({ x, y }))) cells.push({ x, y });
  }
  const cellAt = new Map(cells.map((pos, i) => [key(pos), i]));
  const size = cells.length;
  const actors = helpers + 1;

  // Which groups each cell has a button for, and how many buttons each group needs.
  const buttonAt = cells.map((pos) => room.buttons.findIndex((b) => same(b.pos, pos)));
  // For each set of open doors (a bit per group), where each move from each cell ends up.
  const target = Array.from({ length: 1 << groups.length }, (_, mask) =>
    cells.map((from) =>
      moves.map((move) => cellAt.get(key(walk(room, (g) => (mask & (1 << groups.indexOf(g))) !== 0, from, move)))!),
    ),
  );

  const openMask = (at: readonly number[]) => {
    const held = new Set(at.map((cell) => buttonAt[cell]!));
    return groups.reduce(
      (mask, group, bit) =>
        room.buttons.every((b, i) => b.group !== group || held.has(i)) ? mask | (1 << bit) : mask,
      0,
    );
  };

  // A state is everyone's cell packed into one number, with the player last.
  const total = size ** actors;
  const parent = new Int32Array(total).fill(-1);
  const chosen = new Uint8Array(total);
  const first = Array.from({ length: actors }, () => cellAt.get(key(room.start))!);
  const pack = (at: readonly number[]) => at.reduceRight((code, cell) => code * size + cell, 0);
  const goal = cellAt.get(key(room.exit))!;
  const combos = moves.length ** actors;

  const origin = pack(first);
  parent[origin] = origin;
  const queue = [origin];
  const at = new Array<number>(actors);
  const next = new Array<number>(actors);

  for (let head = 0; head < queue.length; head++) {
    const code = queue[head]!;
    for (let i = 0, rest = code; i < actors; i++, rest = Math.floor(rest / size)) at[i] = rest % size;
    const table = target[openMask(at)]!;

    for (let combo = 0; combo < combos; combo++) {
      for (let i = 0, rest = combo; i < actors; i++, rest = Math.floor(rest / 5)) next[i] = table[at[i]!]![rest % 5]!;
      const found = pack(next);
      if (parent[found] !== -1) continue;
      parent[found] = code;
      chosen[found] = combo;
      if (next[helpers] !== goal) {
        queue.push(found);
        continue;
      }

      const runs: Move[][] = Array.from({ length: actors }, () => []);
      for (let step = found; step !== origin; step = parent[step]!) {
        for (let i = 0, rest = chosen[step]!; i < actors; i++, rest = Math.floor(rest / 5)) {
          runs[i]!.unshift(moves[rest % 5]!);
        }
      }
      return runs.map((run, i) => {
        if (i === helpers) return run;
        // An echo stays put when its run ends, so closing waits add nothing.
        while (run.at(-1) === 'wait') run.pop();
        return room.echoes[i] === 'mirror' ? run.map((move) => mirrored[move]) : run;
      });
    }
  }
  return null;
}
