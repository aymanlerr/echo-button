import { CELL, draw } from './draw.ts';
import { doorOpen, start, step, won, type Input } from './game.ts';
import { firstRoom } from './room.ts';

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

const canvas = document.querySelector('canvas')!;
const status = document.querySelector('#status')!;
const ctx = canvas.getContext('2d')!;
canvas.width = firstRoom.width * CELL;
canvas.height = firstRoom.height * CELL;

let state = start(firstRoom);

function show(): void {
  draw(ctx, state);
  status.textContent = won(state)
    ? 'You got out! Press X to play again.'
    : `Door ${doorOpen(state) ? 'open' : 'shut'}. Moves: ${state.run.length}. Echoes: ${state.echoes.length}.`;
}

addEventListener('keydown', (event) => {
  // Leave browser shortcuts such as Ctrl+R alone.
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  const input = keys[event.key.toLowerCase()];
  if (!input) return;
  event.preventDefault();
  state = step(state, input);
  show();
});

show();
