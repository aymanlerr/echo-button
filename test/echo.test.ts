import assert from 'node:assert/strict';
import { test } from 'node:test';
import { doorOpen, start, step, won, type Input } from '../src/game.ts';
import { firstRoom } from '../src/room.ts';

const play = (inputs: readonly Input[]) => inputs.reduce(step, start(firstRoom));

test('an echo repeats your run, holds the button, and lets you out', () => {
  const run: Input[] = ['down', 'down', 'right', 'restart'];
  const waiting = play([...run, 'wait', 'wait', 'wait', 'wait', 'wait']);
  assert.deepEqual(waiting.echoes[0]?.pos, firstRoom.button);
  assert.equal(doorOpen(waiting), true);

  const out = play([...run, 'right', 'right', 'right', 'down', 'right', 'right', 'right', 'down']);
  assert.equal(won(out), true);
});
