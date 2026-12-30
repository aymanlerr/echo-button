import { moveEchoes } from './echo.ts';
import { key, same, type EchoKind, type Group, type Pos, type Room } from './room.ts';

export type Move = 'up' | 'down' | 'left' | 'right' | 'wait';
export type Input = Move | 'undo' | 'restart' | 'reset';

/** A past self: the moves it recorded, and where replaying them has put it. */
export type Echo = Readonly<{ kind: EchoKind; moves: readonly Move[]; pos: Pos }>;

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
  const echoes = pastRuns.map((moves, i) => ({ kind: room.echoes[i]!, moves, pos: room.start }));
  return { room, player: room.start, run: [], echoes };
}

const occupied = (state: State, pos: Pos): boolean =>
  same(state.player, pos) || state.echoes.some((echo) => same(echo.pos, pos));

export const buttonOn = (state: State, index: number): boolean => occupied(state, state.room.buttons[index]!.pos);

export const groupOn = (state: State, group: Group): boolean =>
  state.room.buttons.every((button, i) => button.group !== group || buttonOn(state, i));

export const won = (state: State): boolean => same(state.player, state.room.exit);

/** Where a move from `from` ends up. A blocked move leaves you where you were. */
export function walk(room: Room, open: (group: Group) => boolean, from: Pos, move: Move): Pos {
  const to = { x: from.x + offsets[move].x, y: from.y + offsets[move].y };
  const outside = to.x < 0 || to.y < 0 || to.x >= room.width || to.y >= room.height;
  const shut = room.doors.some((door) => same(door.pos, to) && !open(door.group));
  return outside || shut || room.walls.has(key(to)) ? from : to;
}

/** One tick. Everyone moves at once, against the doors as they were when the tick began. */
function tick(state: State, move: Move): State {
  const go = (from: Pos, m: Move) => walk(state.room, (group) => groupOn(state, group), from, m);
  return {
    ...state,
    player: go(state.player, move),
    run: [...state.run, move],
    echoes: moveEchoes(state.echoes, state.run.length, go),
  };
}

const replay = (room: Room, pastRuns: readonly (readonly Move[])[], run: readonly Move[]): State =>
  run.reduce(tick, start(room, pastRuns));

export function step(state: State, input: Input): State {
  const { room, run } = state;
  const pastRuns = state.echoes.map((echo) => echo.moves);
  switch (input) {
    case 'reset':
      return start(room);
    case 'restart': {
      // Rewind. The run becomes an echo if it has moves and the room has one to spare.
      const keep = run.length > 0 && pastRuns.length < room.echoes.length;
      return start(room, keep ? [...pastRuns, run] : pastRuns);
    }
    case 'undo':
      if (run.length > 0) return replay(room, pastRuns, run.slice(0, -1));
      // Nothing to undo in this run, so take back the newest echo and resume its run.
      return pastRuns.length > 0 ? replay(room, pastRuns.slice(0, -1), pastRuns.at(-1)!) : state;
    default:
      return won(state) ? state : tick(state, input);
  }
}
