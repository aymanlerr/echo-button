import assert from 'node:assert/strict';
import { test } from 'node:test';
import { start, step, won, type Input } from '../src/game.ts';
import { generate, GENERATED } from '../src/generate.ts';
import { reachable } from './solve.ts';

const numbers = Array.from({ length: GENERATED }, (_, i) => i + 1);
const all = numbers.map(generate);

test('every generated room can be finished', () => {
  for (const { room, runs } of all) {
    const inputs = runs.flatMap((run, i): Input[] => (i === 0 ? [...run] : ['restart', ...run]));
    assert.equal(won(inputs.reduce(step, start(room))), true, room.name);
  }
});

test('every generated room needs all its echoes', () => {
  for (const { room } of all) assert.equal(reachable(room, room.echoes.length - 1), false, room.name);
});

test('a room number always gives the same room, and no two are alike', () => {
  assert.deepEqual(generate(42), all[41]);
  const layout = ({ room }: (typeof all)[number]) =>
    JSON.stringify([[...room.walls], room.start, room.exit, room.buttons, room.doors, room.echoes]);
  assert.equal(new Set(all.map(layout)).size, GENERATED);
});
