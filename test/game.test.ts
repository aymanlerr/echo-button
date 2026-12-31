import assert from 'node:assert/strict';
import { test } from 'node:test';
import { groupOn, nextEchoes, start, step, won, type Input, type State } from '../src/game.ts';
import { parseRoom, type EchoKind, type Room, type RoomSource } from '../src/room.ts';
import { randomRooms, rooms } from '../src/rooms.ts';

const first = rooms[0]!;
const play = (inputs: readonly Input[], state: State = start(first)) => inputs.reduce(step, state);
const toButton: Input[] = ['down', 'down', 'right'];

test('a button holds its door open only while someone is on it', () => {
  const held = play(toButton);
  assert.equal(groupOn(held, 'a'), true);
  assert.equal(groupOn(step(held, 'left'), 'a'), false);
});

test('walls block a move but the tick is still recorded', () => {
  const state = play(['up']);
  assert.deepEqual(state.player, first.start);
  assert.deepEqual(state.run, ['up']);
});

test('rewind keeps the run as an echo, and reset removes it', () => {
  const rewound = play([...toButton, 'restart']);
  assert.deepEqual(rewound.echoes.map((echo) => echo.moves), [toButton]);
  assert.deepEqual(rewound.run, []);
  assert.equal(step(rewound, 'restart').echoes.length, 1);
  assert.equal(step(rewound, 'reset').echoes.length, 0);
});

test('rewind with no echo to spare drops the run and keeps the echoes', () => {
  const state = play([...toButton, 'restart', 'right', 'restart']);
  assert.deepEqual(state.echoes.map((echo) => echo.moves), [toButton]);
  assert.deepEqual(state.run, []);
});

test('undo on an empty run takes back the newest echo', () => {
  assert.deepEqual(play([...toButton, 'restart', 'undo']), play(toButton));
});

/** Throws random inputs at a room. The sequence is seeded, so a failure repeats. */
function fuzz(room: Room, check: (state: State, input: Input, next: State) => void): void {
  const inputs: Input[] = ['up', 'down', 'left', 'right', 'wait', 'up', 'down', 'left', 'right', 'restart'];
  let seed = 1;
  let state = start(room);
  for (let i = 0; i < 600; i++) {
    seed = (seed * 48271) % 2147483647;
    const input = i % 97 === 96 ? 'reset' : inputs[seed % inputs.length]!;
    const next = step(state, input);
    check(state, input, next);
    state = next;
  }
}

test('undo always matches never having made the last move, in every room', () => {
  for (const room of rooms) {
    fuzz(room, (state, input, next) => {
      if (input !== 'restart' && input !== 'reset' && !won(state)) assert.deepEqual(step(next, 'undo'), state);
      assert.ok(next.echoes.length <= room.echoes.length);
    });
  }
});

const room = (rows: string[], extra: Partial<RoomSource> = {}) =>
  parseRoom({ name: '', hint: '', rows, echoes: ['plain'], ...extra });

test('a timer button holds its door for exactly its linger after being left', () => {
  let state = start(room(['aP.AE'], { timers: { a: 2 } }));
  state = step(step(state, 'left'), 'right');
  const open = [1, 2, 3].map(() => {
    const now = groupOn(state, 'a');
    state = step(state, 'wait');
    return now;
  });
  assert.deepEqual(open, [true, true, false]);
});

test('each kind of echo replays a run in its own way', () => {
  const after = (kind: EchoKind) => {
    const inputs: Input[] = ['right', 'restart', 'wait', 'wait', 'wait'];
    return inputs.reduce(step, start(room(['..P..aAE'], { echoes: [kind] }))).echoes[0]!.pos.x;
  };
  assert.equal(after('plain'), 3);
  assert.equal(after('mirror'), 1);
  assert.equal(after('loop'), 5);
});

test('the preview of the echoes is exactly where they go', () => {
  for (const room of [...rooms, ...randomRooms]) {
    fuzz(room, (state, input, next) => {
      const moved = input !== 'restart' && input !== 'reset' && !won(state);
      if (moved) assert.deepEqual(next.echoes, nextEchoes(state));
    });
  }
});

test('a broken room is rejected', () => {
  const broken = (rows: string[], extra?: Partial<RoomSource>) => () => room(rows, extra);
  assert.throws(broken(['PE', '.']), /same length/);
  assert.throws(broken(['P.']), /exactly one "E"/);
  assert.throws(broken(['PE?']), /Unknown/);
  assert.throws(broken(['PEA']), /has no button/);
  assert.throws(broken(['PEa']), /has no door/);
  assert.throws(broken(['PE'], { timers: { a: 1 } }), /has no button/);
});
