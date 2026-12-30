import { CELL, draw } from './draw.ts';
import { groupOn, start, step, won, type Input, type State } from './game.ts';
import { parseResults, record, result, shareText, type Results } from './results.ts';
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

const SAVE_KEY = 'echo-button/results';

// Storage can be blocked or full. The game still plays; progress just is not kept.
function load(): Results {
  try {
    return parseResults(localStorage.getItem(SAVE_KEY));
  } catch {
    return {};
  }
}

function save(): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(results));
  } catch {
    $('#shared').textContent = 'Your progress could not be saved in this browser.';
  }
}

let results = load();
// Open on the first room you have not solved.
let index = Math.max(0, rooms.findIndex((room) => !results[room.name]));
let state: State = start(rooms[index]!);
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
    ? `You got out in ${result(state).moves} moves! ${index + 1 < rooms.length ? 'Go on to the next room.' : 'That was the last room.'}`
    : `${doors} Moves: ${state.run.length}. Echoes: ${state.echoes.length} of ${room.echoes.length}. ${next ? `Next rewind makes a ${next} echo.` : 'No echoes left.'}`;
  document.querySelectorAll('#rooms button').forEach((button, i) => {
    const best = results[rooms[i]!.name];
    button.textContent = `${i + 1}${best ? ' ✓' : ''}`;
    button.setAttribute('aria-label', `Room ${i + 1}${best ? `, solved in ${best.moves} moves` : ''}`);
    button.setAttribute('aria-current', String(i === index));
  });
  $<HTMLButtonElement>('#next').disabled = !won(state) || index + 1 >= rooms.length;
  $<HTMLButtonElement>('#share').disabled = !won(state);
}

function enter(next: number): void {
  index = next;
  state = start(rooms[index]!);
  rewound = null;
  $('#shared').textContent = '';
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
  $('#shared').textContent = '';
  if (won(state)) {
    results = record(results, state.room.name, result(state));
    save();
  }
  show();
}

async function share(): Promise<void> {
  const local = ['localhost', '127.0.0.1'].includes(location.hostname);
  const text = shareText(index + 1, state.room.name, result(state)) + (local ? '' : ` ${location.href}`);
  try {
    if (navigator.share) return await navigator.share({ text });
    await navigator.clipboard.writeText(text);
    $('#shared').textContent = `Copied: ${text}`;
  } catch (error) {
    // Closing the share sheet is not a failure. Otherwise show the text to copy by hand.
    if ((error as Error).name !== 'AbortError') $('#shared').textContent = text;
  }
}

// A click or tap must not leave focus behind, or Space would press that button again.
addEventListener('mousedown', (event) => {
  if (event.target instanceof HTMLButtonElement) event.preventDefault();
});
document.querySelectorAll<HTMLButtonElement>('[data-input]').forEach((button) => {
  button.addEventListener('click', () => act(button.dataset.input as Input));
});
$('#next').addEventListener('click', () => enter(index + 1));
$('#share').addEventListener('click', () => void share());

rooms.forEach((_, i) => {
  const button = document.createElement('button');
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
