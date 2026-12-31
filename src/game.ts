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
  /** For each button, how long it stays on. Above 0 means on. */
  charge: readonly number[];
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
  return { room, player: room.start, run: [], echoes, charge: room.buttons.map(() => 0) };
}

export const buttonOn = (state: State, index: number): boolean => state.charge[index]! > 0;

/** A held button is charged to one more than its linger, then runs down once it is left. */
export const recharge = (room: Room, charge: readonly number[], actors: readonly Pos[]): number[] =>
  room.buttons.map((button, i) =>
    actors.some((pos) => same(pos, button.pos)) ? button.linger + 1 : Math.max(0, charge[i]! - 1),
  );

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

const mover = (state: State) => (from: Pos, move: Move) =>
  walk(state.room, (group) => groupOn(state, group), from, move);

/** Where the echoes will be after your next move. Your move cannot change it. */
export const nextEchoes = (state: State): readonly Echo[] => moveEchoes(state.echoes, state.run.length, mover(state));

/** One tick. Everyone moves at once, against the doors as they were when the tick began. */
function tick(state: State, move: Move): State {
  const player = mover(state)(state.player, move);
  const echoes = nextEchoes(state);
  const charge = recharge(state.room, state.charge, [player, ...echoes.map((echo) => echo.pos)]);
  return { ...state, player, echoes, charge, run: [...state.run, move] };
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
