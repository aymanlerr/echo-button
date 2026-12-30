import assert from 'node:assert/strict';
import { test } from 'node:test';
import { groupOn, start, step, won, type Input, type State } from '../src/game.ts';
import { parseRoom, type Room } from '../src/room.ts';
import { rooms } from '../src/rooms.ts';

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

test('a broken room is rejected', () => {
  const room = (rows: string[]) => () => parseRoom({ name: '', hint: '', rows, echoes: [] });
  assert.throws(room(['PE', '.']), /same length/);
  assert.throws(room(['P.']), /exactly one "E"/);
  assert.throws(room(['PE?']), /Unknown/);
  assert.throws(room(['PEA']), /has no button/);
  assert.throws(room(['PEa']), /has no door/);
});
