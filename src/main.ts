import { animator, type Motion } from './animate.ts';
import { CELL, draw } from './draw.ts';
import { isMusicOff, startMusic, toggleMusic } from './music.ts';
import { isMuted, play, toggleMute, type Sound } from './sound.ts';
import { pixelTitle } from './title.ts';
import { groupOn, start, step, won, type Input, type State } from './game.ts';
import { parseResults, record, result, shareText, type Results } from './results.ts';
import { randomRooms, rooms } from './rooms.ts';
import type { Room } from './room.ts';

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

// The hand-made rooms come first, then the randomised ones.
const all = [...rooms, ...randomRooms];
const total = all.length;
const nameAt = (i: number) => all[i]!.name;
const roomAt = (i: number): Room => all[i]!;

let results = load();

/** The first room from `from` onwards that is not solved, or `from` if they all are. */
function unsolved(from: number): number {
  const found = all.findIndex((room, i) => i >= from && !results[room.name]);
  return found < 0 ? from : found;
}

const PLACE_KEY = 'echo-button/room';

// Carry on where you left off, so that skipping ahead is remembered.
function place(): number {
  try {
    const saved = all.findIndex((room) => room.name === localStorage.getItem(PLACE_KEY));
    return unsolved(Math.max(0, saved));
  } catch {
    return unsolved(0);
  }
}

let index = place();

/** Rewinds and start-overs in this room. Past a few more than it needs, you may skip it. */
let tries = 0;
const SPARE_TRIES = 3;
const maySkip = (): boolean =>
  !won(state) && index + 1 < total && tries >= state.room.echoes.length + SPARE_TRIES;
let state: State = start(roomAt(index));
/** The state before the last rewind or reset, so that one undo can bring it back. */
let rewound: State | null = null;

const screen = animator((frame) => draw(ctx, state, frame));
const directions: Partial<Record<Input, { x: number; y: number }>> = {
  up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 },
};

function show(motion: Motion = 'none', input?: Input): void {
  const { room } = state;
  // Drawn at twice the size, so a board scaled up to fill a large window stays sharp.
  if (!screen.shown) {
    canvas.width = room.width * CELL * 2;
    canvas.height = room.height * CELL * 2;
    ctx.setTransform(2, 0, 0, 2, 0, 0);
  }
  const facing = (input && directions[input]) ?? screen.shown?.facing ?? { x: 0, y: 1 };
  screen.to({ player: state.player, echoes: state.echoes.map((echo) => echo.pos), facing }, motion, motion === 'step' && won(state));
  const randomised = index >= rooms.length;
  $('#name').textContent = `Room ${index + 1} of ${total}: ${randomised ? 'randomised' : room.name}`;
  $('#hint').textContent = room.hint;
  const next = room.echoes[state.echoes.length];
  const chip = (label: string, value: string) => `<span class="chip">${label} <b>${value}</b></span>`;
  $('#status').innerHTML = won(state)
    ? `<span class="win">You got out in ${result(state).moves} moves! ${index + 1 < total ? 'On to the next room.' : 'That was the last room.'}</span>`
    : [
        ...[...new Set(room.doors.map((door) => door.group))].map((group) =>
          chip(`Door ${group.toUpperCase()}`, groupOn(state, group) ? 'open' : 'shut'),
        ),
        chip('Moves', String(state.run.length).padStart(3, '0')),
        chip('Echoes', `${state.echoes.length}/${room.echoes.length}`),
        chip('Next', next ?? 'none left'),
      ].join(' ');
  $('#skip').textContent = randomised ? `◀ Back to the first ${rooms.length} rooms` : `Skip the first ${rooms.length} rooms ▶▶`;
  const onward = $<HTMLButtonElement>('#next');
  onward.textContent = maySkip() ? 'Skip room' : 'Next room';
  onward.disabled = !maySkip() && (!won(state) || index + 1 >= total);
  $<HTMLButtonElement>('#share').disabled = !won(state);
}

function enter(next: number): void {
  index = next;
  tries = 0;
  state = start(roomAt(index));
  rewound = null;
  $('#shared').textContent = '';
  screen.clear();
  try {
    localStorage.setItem(PLACE_KEY, nameAt(index));
  } catch {
    // Without storage the game still plays; it just opens at the start next time.
  }
  show();
}

function act(input: Input): void {
  const before = state;
  // Only count a try that threw something away.
  if ((input === 'restart' && before.run.length > 0) || (input === 'reset' && (before.run.length > 0 || before.echoes.length > 0))) {
    tries++;
  }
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
  const moved = state.player.x !== before.player.x || state.player.y !== before.player.y;
  const motion: Motion =
    input === 'restart' || input === 'reset' ? 'rewind'
    : directions[input] && !moved && !won(before) ? 'bump'
    : 'step';
  play(soundsFor(input, motion, before));
  show(motion, input);
}

/** What just happened, as sounds. */
function soundsFor(input: Input, motion: Motion, before: State): Sound[] {
  if (input === 'restart' || input === 'reset') return before === state ? [] : ['rewind'];
  if (input === 'undo') return ['undo'];
  if (won(state)) return won(before) ? [] : ['win'];
  const sounds: Sound[] = [motion === 'bump' ? 'bump' : 'step'];
  if (state.charge.some((charge, i) => charge > 0 && !before.charge[i])) sounds.push('press');
  const open = (at: State) => new Set(at.room.doors.filter((d) => groupOn(at, d.group)).map((d) => d.group));
  const was = open(before);
  const now = open(state);
  if ([...now].some((group) => !was.has(group))) sounds.push('open');
  if ([...was].some((group) => !now.has(group))) sounds.push('shut');
  return sounds;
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

const help = $<HTMLDialogElement>('#help');
$('#help-button').addEventListener('click', () => help.showModal());

const soundButton = $<HTMLButtonElement>('#sound');
function showSound(): void {
  soundButton.textContent = isMuted() ? '♪ Sound off' : '♪ Sound on';
}
soundButton.addEventListener('click', () => {
  toggleMute();
  showSound();
  play(['press']);
});
showSound();

const musicButton = $<HTMLButtonElement>('#music');
function showMusic(): void {
  musicButton.textContent = isMusicOff() ? '♫ Music off' : '♫ Music on';
}
musicButton.addEventListener('click', () => {
  toggleMusic();
  showMusic();
});
showMusic();
// Browsers only allow audio after the player presses something.
for (const type of ['keydown', 'click']) addEventListener(type, startMusic);

$('#skip').addEventListener('click', () => {
  if (index < rooms.length) return enter(unsolved(rooms.length));
  const first = unsolved(0);
  enter(first < rooms.length ? first : 0);
});

addEventListener('keydown', (event) => {
  // Leave browser shortcuts such as Ctrl+R alone, and let Space press a focused button.
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  if (help.open) return; // The help panel has the keyboard; Escape closes it.
  if (event.key === ' ' && event.target instanceof HTMLButtonElement) return;
  const name = event.key.toLowerCase();
  if (name === 'h' || name === '?') return help.showModal();
  if (name === 'n' && won(state) && index + 1 < total) return enter(index + 1);
  const input = keys[name];
  if (!input) return;
  event.preventDefault();
  act(input);
});

$('h1').innerHTML = pixelTitle('ECHO BUTTON');
show();
