import { moveEchoes } from './echo.ts';
import { key, same, type Pos, type Room } from './room.ts';

export type Move = 'up' | 'down' | 'left' | 'right' | 'wait';
export type Input = Move | 'undo' | 'restart' | 'reset';

/** A past self: the moves it recorded, and where replaying them has put it. */
export type Echo = Readonly<{ moves: readonly Move[]; pos: Pos }>;

export type State = Readonly<{
  room: Room;
  player: Pos;
  /** This run's moves, one per tick, so the current tick is run.length. */
  run: readonly Move[];
  echoes: readonly Echo[];
}>;

const offsets: Record<Move, Pos> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
  wait: { x: 0, y: 0 },
};

export function start(room: Room, pastRuns: readonly (readonly Move[])[] = []): State {
  return { room, player: room.start, run: [], echoes: pastRuns.map((moves) => ({ moves, pos: room.start })) };
}

export const doorOpen = (state: State): boolean =>
  [state.player, ...state.echoes.map((echo) => echo.pos)].some((pos) => same(pos, state.room.button));

export const won = (state: State): boolean => same(state.player, state.room.exit);

/** Where a move from `from` ends up. A blocked move leaves you where you were. */
function walk(room: Room, open: boolean, from: Pos, move: Move): Pos {
  const to = { x: from.x + offsets[move].x, y: from.y + offsets[move].y };
  const outside = to.x < 0 || to.y < 0 || to.x >= room.width || to.y >= room.height;
  const blocked = outside || room.walls.has(key(to)) || (!open && same(to, room.door));
  return blocked ? from : to;
}

/** One tick. Everyone moves at once, against the door as it was when the tick began. */
function tick(state: State, move: Move): State {
  const open = doorOpen(state);
  const go = (from: Pos, m: Move) => walk(state.room, open, from, m);
  return {
    ...state,
    player: go(state.player, move),
    run: [...state.run, move],
    echoes: moveEchoes(state.echoes, state.run.length, go),
  };
}

export function step(state: State, input: Input): State {
  const pastRuns = state.echoes.map((echo) => echo.moves);
  switch (input) {
    case 'reset':
      return start(state.room);
    case 'restart':
      // A run with no moves would only leave an echo standing on the start.
      return start(state.room, state.run.length > 0 ? [...pastRuns, state.run] : pastRuns);
    case 'undo':
      // Replaying all but the last move rewinds the player and every echo together.
      return state.run.slice(0, -1).reduce(tick, start(state.room, pastRuns));
    default:
      return won(state) ? state : tick(state, input);
  }
}
