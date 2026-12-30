import { CELL, draw } from './draw.ts';
import { groupOn, start, step, won, type Input, type State } from './game.ts';
import { rooms } from './rooms.ts';

const keys: Record<string, Input> = {
  arrowup: 'up', w: 'up',
  arrowdown: 'down', s: 'down',
  arrowleft: 'left', a: 'left',
  arrowright: 'right', d: 'right',
  ' ': 'wait',
  z: 'undo',
  r: 'restart',
  x: 'reset',
};

const $ = <T extends Element>(selector: string) => document.querySelector<T>(selector)!;
const canvas = $<HTMLCanvasElement>('canvas');
const ctx = canvas.getContext('2d')!;

let index = 0;
let state: State = start(rooms[0]!);
/** The state before the last rewind or reset, so that one undo can bring it back. */
let rewound: State | null = null;

function show(): void {
  const { room } = state;
  canvas.width = room.width * CELL;
  canvas.height = room.height * CELL;
  draw(ctx, state);
  $('#name').textContent = `Room ${index + 1} of ${rooms.length}: ${room.name}`;
  $('#hint').textContent = room.hint;
  const doors = [...new Set(room.doors.map((door) => door.group))]
    .map((group) => `Door ${group.toUpperCase()} ${groupOn(state, group) ? 'open' : 'shut'}.`)
    .join(' ');
  const next = room.echoes[state.echoes.length];
  $('#status').textContent = won(state)
    ? `You got out! ${index + 1 < rooms.length ? 'Press N for the next room.' : 'That was the last room.'}`
    : `${doors} Moves: ${state.run.length}. Echoes: ${state.echoes.length} of ${room.echoes.length}. ${next ? `Next rewind makes a ${next} echo.` : 'No echoes left.'}`;
  document.querySelectorAll('#rooms button').forEach((button, i) => {
    button.setAttribute('aria-current', String(i === index));
  });
}

function enter(next: number): void {
  index = next;
  state = start(rooms[index]!);
  rewound = null;
  show();
}

function act(input: Input): void {
  if (input === 'undo' && rewound) {
    state = rewound;
    rewound = null;
  } else {
    const next = step(state, input);
    rewound = input === 'restart' || input === 'reset' ? state : null;
    state = next;
  }
  show();
}

rooms.forEach((_, i) => {
  const button = document.createElement('button');
  button.textContent = `${i + 1}`;
  button.setAttribute('aria-label', `Room ${i + 1}`);
  button.addEventListener('click', () => enter(i));
  $('#rooms').append(button);
});

addEventListener('keydown', (event) => {
  // Leave browser shortcuts such as Ctrl+R alone, and let Space press a focused button.
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.key === ' ' && event.target instanceof HTMLButtonElement) return;
  const name = event.key.toLowerCase();
  if (name === 'n' && won(state) && index + 1 < rooms.length) return enter(index + 1);
  const input = keys[name];
  if (!input) return;
  event.preventDefault();
  act(input);
});

show();
