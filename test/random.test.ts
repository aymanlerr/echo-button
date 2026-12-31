import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { start, step, won, type Input, type Move } from '../src/game.ts';
import { randomRooms } from '../src/rooms.ts';
import { reachable } from './solve.ts';

const solutions: { family: string; runs: Move[][] }[] = JSON.parse(
  readFileSync(new URL('./random-solutions.json', import.meta.url), 'utf8'),
);

test('there are 100 randomised rooms and no two are alike', () => {
  assert.equal(randomRooms.length, 100);
  const layout = (room: (typeof randomRooms)[number]) =>
    JSON.stringify([[...room.walls], room.start, room.exit, room.buttons, room.doors]);
  assert.equal(new Set(randomRooms.map(layout)).size, 100);
});

test('every randomised room can be finished', () => {
  randomRooms.forEach((room, i) => {
    const inputs = solutions[i]!.runs.flatMap((run, r): Input[] => (r === 0 ? [...run] : ['restart', ...run]));
    assert.equal(won(inputs.reduce(step, start(room))), true, room.name);
  });
});

test('every randomised room needs all its echoes', () => {
  for (const room of randomRooms) assert.equal(reachable(room, room.echoes.length - 1), false, room.name);
});
