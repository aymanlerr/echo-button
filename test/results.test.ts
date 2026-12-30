import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseResults, record, result } from '../src/results.ts';
import { rooms } from '../src/rooms.ts';
import { play } from './solve.ts';

test('a result counts the moves of every run', () => {
  assert.deepEqual(result(play(rooms[0]!, 'DDR|RRRDRRRD')), { moves: 11, echoes: 1 });
});

test('only a better result replaces the saved one', () => {
  const saved = record({}, 'room', { moves: 11, echoes: 1 });
  assert.equal(record(saved, 'room', { moves: 11, echoes: 1 }), saved);
  assert.equal(record(saved, 'room', { moves: 20, echoes: 1 }), saved);
  assert.equal(record(saved, 'room', { moves: 9, echoes: 1 }).room!.moves, 9);
});

test('a damaged save is dropped, not trusted', () => {
  for (const text of [null, '', '{', '5', 'null', '{"room":null}', '{"room":{"moves":-1,"echoes":0}}']) {
    assert.deepEqual(parseResults(text), {});
  }
  assert.deepEqual(parseResults('{"room":{"moves":3,"echoes":1},"bad":7}'), { room: { moves: 3, echoes: 1 } });
});
