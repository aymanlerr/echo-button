import assert from 'node:assert/strict';
import { test } from 'node:test';
import { won } from '../src/game.ts';
import { rooms } from '../src/rooms.ts';
import { play, reachable } from './solve.ts';

const solutions: Record<string, string> = {
  'Hello, me': 'DDR|RRRDRRRD',
  'Two at once': 'LLU|LLD|RR.RRD',
  Relay: 'DD|DRRRRRRU|DRRRRRD.DD',
  'Full house': 'LLU|LLDD|D...RRRRRRUU|D...RRRDD...RRR',
  'Let go': 'LLLLU|RRRRULLLLDDDD',
  'Other hand': 'LLL|D..DD',
  'Round and round': 'LRRL|DRRRRDDD',
  'Same keys': 'LLLU|LLLU|D...DD',
};

for (const room of rooms) {
  test(`${room.name}: the solution gets out`, () => {
    assert.equal(won(play(room, solutions[room.name]!)), true);
  });

  test(`${room.name}: needs every echo it gives`, () => {
    assert.equal(reachable(room, room.echoes.length - 1), false);
  });
}
