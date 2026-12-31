import { randomSources } from './random-rooms.ts';
import { parseRoom, type Room, type RoomSource } from './room.ts';

const sources: readonly RoomSource[] = [
  {
    name: 'Hello, me',
    hint: 'Button A holds door A open while something stands on it. Rewind turns the run you just walked into an echo that repeats it.',
    echoes: ['plain'],
    rows: [
      '#########',
      '#P....#.#',
      '#.....A.#',
      '#.a...#E#',
      '#########',
    ],
  },
  {
    name: 'Two at once',
    hint: 'Door A needs every A button held at the same time. Each echo can hold one.',
    echoes: ['plain', 'plain'],
    rows: [
      '#########',
      '#a....#.#',
      '#..P..A.#',
      '#a....#E#',
      '#########',
    ],
  },
  {
    name: 'Relay',
    hint: 'Echoes can walk through open doors too. Think about who has to be where first.',
    echoes: ['plain', 'plain'],
    rows: [
      '#########',
      '#P..#..b#',
      '#...A...#',
      '#a..#...#',
      '#...##B##',
      '#...##E##',
      '#########',
    ],
  },
  {
    name: 'Full house',
    hint: 'Echoes replay step for step, so one that depends on another may need to wait before moving.',
    echoes: ['plain', 'plain', 'plain'],
    rows: [
      '###########',
      '#a..#....b#',
      '#..P#.....#',
      '#...A.....#',
      '#a..#..####',
      '#...#..B.E#',
      '###########',
    ],
  },
  {
    name: 'Let go',
    hint: 'A timer button stays on for a few moves after it is left, and shows how many remain.',
    echoes: ['plain'],
    timers: { a: 6 },
    rows: [
      '###########',
      '#a.......a#',
      '#....P....#',
      '#####.#####',
      '#####A#####',
      '#####E#####',
      '###########',
    ],
  },
  {
    name: 'Other hand',
    hint: 'A mirror echo does your moves with left and right swapped. Every press is recorded, even one that bumps a wall.',
    echoes: ['mirror'],
    rows: [
      '#########',
      '#...#...#',
      '#.#.P..a#',
      '#.......#',
      '####A####',
      '####E####',
      '#########',
    ],
  },
  {
    name: 'Round and round',
    hint: 'A loop echo repeats your run again and again, from wherever it has got to. Door A needs both timers on together.',
    echoes: ['loop'],
    timers: { a: 3 },
    rows: [
      '#########',
      '#.aPa...#',
      '#.......#',
      '#######.#',
      '#######A#',
      '#######E#',
      '#########',
    ],
  },
  {
    name: 'Same keys',
    hint: 'Your first run becomes a plain echo and your second a mirror echo, which swaps left and right.',
    echoes: ['plain', 'mirror'],
    rows: [
      '#########',
      '#a..#..a#',
      '#...P...#',
      '#.......#',
      '####A####',
      '####E####',
      '#########',
    ],
  },
];

export const rooms: readonly Room[] = sources.map(parseRoom);

/** Says how the things in a room work, and nothing about how to beat it. */
function hintFor({ echoes, rows, timers }: Omit<RoomSource, 'name' | 'hint'>): string {
  const count = ['One echo.', 'Two echoes.', 'Three echoes.'][echoes.length - 1];
  return [
    count,
    rows.join('').split('a').length > 2 ? 'A door needs every button with its letter on at once.' : '',
    timers?.a ? 'A timer button stays on for a few moves after it is left.' : '',
    echoes.includes('loop') ? 'A loop echo repeats your run again and again.' : '',
    echoes.includes('mirror') ? 'A mirror echo swaps your left and right.' : '',
  ].filter(Boolean).join(' ');
}

export const randomRooms: readonly Room[] = randomSources.map((source, i) =>
  parseRoom({ ...source, name: `Randomised ${i + 1}`, hint: hintFor(source) }),
);
