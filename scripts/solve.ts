import { walk, type Move } from '../src/game.ts';
import { key, same, type Group, type Pos, type Room } from '../src/room.ts';

const moves: readonly Move[] = ['up', 'down', 'left', 'right', 'wait'];
const mirrored: Record<Move, Move> = { up: 'up', down: 'down', left: 'right', right: 'left', wait: 'wait' };
const groups: readonly Group[] = ['a', 'b', 'c'];

/**
 * The shortest way out with `helpers` plain or mirror echoes, searching everyone's moves at once.
 * An echo can record any path, so whatever this finds can be played. Returns the run for each
 * echo and then yours; null if there is no way, or the search grew past `limit` states.
 */
export function solve(room: Room, helpers: number, limit = 1_500_000): Move[][] | null {
  const cells: Pos[] = [];
  for (let y = 0; y < room.height; y++) {
    for (let x = 0; x < room.width; x++) if (!room.walls.has(key({ x, y }))) cells.push({ x, y });
  }
  const cellAt = new Map(cells.map((pos, i) => [key(pos), i]));
  const size = cells.length;
  const actors = helpers + 1;
  const buttonCell = room.buttons.map((b) => cellAt.get(key(b.pos))!);
  const needs = groups.map((g) => room.buttons.flatMap((b, i) => (b.group === g ? [i] : [])));
  const target = Array.from({ length: 1 << groups.length }, (_, mask) =>
    cells.map((from) =>
      moves.map((move) => cellAt.get(key(walk(room, (g) => (mask & (1 << groups.indexOf(g))) !== 0, from, move)))!),
    ),
  );
  const goal = cells.findIndex((pos) => same(pos, room.exit));
  const combos = moves.length ** actors;
  const start = cellAt.get(key(room.start))!;

  type Node = { at: number[]; charge: number[]; parent: Node | null; combo: number };
  const sorted = new Array<number>(helpers);
  const idOf = (at: readonly number[], charge: readonly number[]) => {
    // Echoes are interchangeable here, so their order is not part of the state.
    for (let i = 0; i < helpers; i++) {
      let j = i;
      for (; j > 0 && sorted[j - 1]! > at[i]!; j--) sorted[j] = sorted[j - 1]!;
      sorted[j] = at[i]!;
    }
    let id = at[helpers]!;
    for (let i = 0; i < helpers; i++) id = id * size + sorted[i]!;
    // Only a timer button remembers anything; a plain one follows from where everyone is.
    room.buttons.forEach((b, i) => {
      if (b.linger) id = id * (b.linger + 2) + charge[i]!;
    });
    return id;
  };

  const first: Node = { at: Array(actors).fill(start), charge: room.buttons.map(() => 0), parent: null, combo: 0 };
  const seen = new Set([idOf(first.at, first.charge)]);
  const queue: Node[] = [first];
  const next = new Array<number>(actors);
  const charge = new Array<number>(room.buttons.length);

  for (let head = 0; head < queue.length; head++) {
    const node = queue[head]!;
    let mask = 0;
    needs.forEach((buttons, g) => {
      if (buttons.every((i) => node.charge[i]! > 0)) mask |= 1 << g;
    });
    const table = target[mask]!;

    for (let combo = 0; combo < combos; combo++) {
      for (let i = 0, rest = combo; i < actors; i++, rest = (rest / 5) | 0) next[i] = table[node.at[i]!]![rest % 5]!;
      for (let b = 0; b < buttonCell.length; b++) {
        charge[b] = next.includes(buttonCell[b]!) ? room.buttons[b]!.linger + 1 : Math.max(0, node.charge[b]! - 1);
      }
      const id = idOf(next, charge);
      if (seen.has(id)) continue;
      seen.add(id);
      const child: Node = { at: next.slice(), charge: charge.slice(), parent: node, combo };
      if (next[helpers] !== goal) {
        queue.push(child);
        continue;
      }

      const runs: Move[][] = Array.from({ length: actors }, () => []);
      for (let step: Node = child; step.parent; step = step.parent) {
        for (let i = 0, rest = step.combo; i < actors; i++, rest = (rest / 5) | 0) runs[i]!.unshift(moves[rest % 5]!);
      }
      return runs.map((run, i) => {
        if (i === helpers) return run;
        while (run.at(-1) === 'wait') run.pop();
        return room.echoes[i] === 'mirror' ? run.map((move) => mirrored[move]) : run;
      });
    }
    if (seen.size > limit) return null;
  }
  return null;
}
