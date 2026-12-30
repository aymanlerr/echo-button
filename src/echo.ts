import type { Echo, Move } from './game.ts';
import type { Pos } from './room.ts';

/**
 * Move every echo forward by one tick.
 *
 * `tick` counts from 0 and is the index of the move being played now, so each echo does
 * what its past self did at the same moment. `walk` applies walls and the door.
 * An echo that has run out of moves stays where it is, which is what lets it hold a button.
 */
export function moveEchoes(
  echoes: readonly Echo[],
  tick: number,
  walk: (from: Pos, move: Move) => Pos,
): readonly Echo[] {
  return echoes.map((echo) => {
    const move = echo.moves[tick];
    return move ? { ...echo, pos: walk(echo.pos, move) } : echo;
  });
}
