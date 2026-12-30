import { groupOn, recharge, start, step, walk, type Input, type Move, type State } from '../src/game.ts';
import { key, same, type Group, type Room } from '../src/room.ts';

const moves: Move[] = ['up', 'down', 'left', 'right', 'wait'];
const letters: Record<string, Input> = { U: 'up', D: 'down', L: 'left', R: 'right', '.': 'wait' };

/** Runs separated by "|" become echoes; the last one is yours. */
export function play(room: Room, solution: string): State {
  const inputs = solution.split('|').map((run) => [...run].map((c) => letters[c]!));
  return inputs.flatMap((run, i) => (i === 0 ? run : ['restart' as const, ...run])).reduce(step, start(room));
}

/**
 * Can the exit be reached with this many helpers? Each helper moves however it likes, which is
 * at least as much as any echo can do, so "no" here means no real play can do it either.
 */
export function reachable(room: Room, helpers: number): boolean {
  const helper = { kind: 'plain', moves: [], pos: room.start } as const;
  const first: State = { ...start(room), echoes: Array.from({ length: helpers }, () => helper) };
  // Helpers are interchangeable, so their order does not matter.
  const id = (s: State) => `${key(s.player)}|${s.echoes.map((e) => key(e.pos)).sort().join(';')}|${s.charge.join()}`;
  const choices = Array.from({ length: helpers + 1 }).reduce<Move[][]>(
    (all) => all.flatMap((chosen) => moves.map((move) => [...chosen, move])),
    [[]],
  );

  const seen = new Set([id(first)]);
  const queue = [first];
  for (const state of queue) {
    if (same(state.player, room.exit)) return true;
    const open = (group: Group) => groupOn(state, group);
    for (const [mine, ...theirs] of choices) {
      const player = walk(room, open, state.player, mine!);
      const echoes = state.echoes.map((e, i) => ({ ...e, pos: walk(room, open, e.pos, theirs[i]!) }));
      const charge = recharge(room, state.charge, [player, ...echoes.map((e) => e.pos)]);
      const next: State = { ...state, player, echoes, charge };
      const found = id(next);
      if (!seen.has(found)) {
        seen.add(found);
        queue.push(next);
      }
    }
  }
  return false;
}
