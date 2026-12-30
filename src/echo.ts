import type { Echo, Move } from './game.ts';
import type { Pos } from './room.ts';

/**
 * YOURS TO WRITE. Move every echo forward by one tick.
 *
 * - `tick` counts from 0: it is the index of the move being played now.
 * - `walk(from, move)` applies walls and the door, and returns the new position.
 * - An echo that has run out of moves stays where it is.
 * - Return new echoes; do not change the ones passed in.
 *
 * `npm test` passes when this is right.
 */
export function moveEchoes(
  echoes: readonly Echo[],
  tick: number,
  walk: (from: Pos, move: Move) => Pos,
): readonly Echo[] {
  return echoes; // Placeholder: echoes stand still on the start.
}
