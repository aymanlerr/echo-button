import type { Echo, Move } from './game.ts';
import type { Pos } from './room.ts';

const mirrored: Record<Move, Move> = { up: 'up', down: 'down', left: 'right', right: 'left', wait: 'wait' };

/**
 * Move every echo forward by one tick.
 *
 * `tick` counts from 0 and is the index of the move being played now, so each echo does
 * what its past self did at the same moment. `walk` applies walls and the door.
 * A plain or mirror echo that has run out of moves stays where it is, which is what lets
 * it hold a button. A loop echo starts its moves again from wherever it has got to.
 */
export function moveEchoes(
  echoes: readonly Echo[],
  tick: number,
  walk: (from: Pos, move: Move) => Pos,
): readonly Echo[] {
  return echoes.map((echo) => {
    const move = echo.moves[echo.kind === 'loop' ? tick % echo.moves.length : tick];
    if (!move) return echo;
    return { ...echo, pos: walk(echo.pos, echo.kind === 'mirror' ? mirrored[move] : move) };
  });
}
