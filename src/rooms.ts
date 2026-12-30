import { parseRoom, type Room, type RoomSource } from './room.ts';

const sources: readonly RoomSource[] = [
  {
    name: 'Hello, me',
    hint: 'Stand on the button, then rewind. Your echo will do it again.',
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
    hint: 'This door wants both of its buttons held.',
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
    hint: 'One button is behind a door. Send an echo through.',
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
    hint: 'Three echoes. Each one has to wait for the others.',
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
];

export const rooms: readonly Room[] = sources.map(parseRoom);
