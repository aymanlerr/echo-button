import assert from 'node:assert/strict';
import { test } from 'node:test';
import { doorOpen, start, step, won, type Input, type Move, type State } from '../src/game.ts';
import { firstRoom, key, parseRoom } from '../src/room.ts';

const play = (inputs: readonly Input[], state: State = start(firstRoom)) => inputs.reduce(step, state);
const toButton: Input[] = ['down', 'down', 'right'];

test('the button holds the door open only while someone is on it', () => {
  const held = play(toButton);
  assert.equal(doorOpen(held), true);
  assert.equal(doorOpen(step(held, 'left')), false);
});

test('walls block a move but the tick is still recorded', () => {
  const state = play(['up']);
  assert.deepEqual(state.player, firstRoom.start);
  assert.deepEqual(state.run, ['up']);
});

test('alone, you can never reach the exit', () => {
  const moves: Move[] = ['up', 'down', 'left', 'right'];
  const seen = new Set([key(firstRoom.start)]);
  const queue = [start(firstRoom)];
  for (const state of queue) {
    assert.equal(won(state), false);
    for (const next of moves.map((move) => step(state, move))) {
      if (!seen.has(key(next.player))) {
        seen.add(key(next.player));
        queue.push(next);
      }
    }
  }
});

test('restart keeps the run as an echo, and reset removes it', () => {
  const restarted = play([...toButton, 'restart']);
  assert.deepEqual(restarted.echoes.map((echo) => echo.moves), [toButton]);
  assert.deepEqual(restarted.run, []);
  assert.equal(step(restarted, 'restart').echoes.length, 1);
  assert.equal(step(restarted, 'reset').echoes.length, 0);
});

test('undo always matches never having made the last move', () => {
  const inputs: Input[] = ['up', 'down', 'left', 'right', 'wait', 'restart'];
  let seed = 1;
  const random = () => (seed = (seed * 48271) % 2147483647);
  let state = start(firstRoom);
  for (let i = 0; i < 500; i++) {
    const input = inputs[random() % inputs.length]!;
    const next = step(state, input);
    if (input !== 'restart' && !won(state)) assert.deepEqual(step(next, 'undo'), state);
    state = next;
  }
});

test('a broken room is rejected', () => {
  assert.throws(() => parseRoom(['PBDE', '..']), /same length/);
  assert.throws(() => parseRoom(['PBD.']), /exactly one "E"/);
  assert.throws(() => parseRoom(['PBDE?']), /Unknown/);
});
