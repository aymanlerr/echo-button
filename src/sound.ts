/**
 * Chip-style sounds made in code: square and triangle waves, plus filtered noise for the tape.
 * Kept short and quiet, since a puzzle player hears them hundreds of times.
 */
export type Sound = 'step' | 'bump' | 'press' | 'open' | 'shut' | 'undo' | 'rewind' | 'win';

const MUTE_KEY = 'echo-button/muted';
let context: AudioContext | undefined;
let muted = false;
try {
  muted = localStorage.getItem(MUTE_KEY) === 'yes';
} catch {
  // Storage is blocked: start with sound on.
}

export const isMuted = (): boolean => muted;

export function toggleMute(): void {
  muted = !muted;
  try {
    localStorage.setItem(MUTE_KEY, muted ? 'yes' : 'no');
  } catch {
    // The choice just lasts until the page closes.
  }
}

type Tone = { type: OscillatorType; from: number; to?: number; at?: number; for: number; loud: number };

function tone(audio: AudioContext, { type, from, to = from, at = 0, for: length, loud }: Tone): void {
  const start = audio.currentTime + at;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(from, start);
  oscillator.frequency.exponentialRampToValueAtTime(to, start + length);
  gain.gain.setValueAtTime(loud, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + length);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(start);
  oscillator.stop(start + length);
}

/** Hiss swept through a narrow filter: tape being wound back. */
function hiss(audio: AudioContext, length: number, loud: number): void {
  const start = audio.currentTime;
  const buffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * length), audio.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  const source = audio.createBufferSource();
  const filter = audio.createBiquadFilter();
  const gain = audio.createGain();
  source.buffer = buffer;
  filter.type = 'bandpass';
  filter.Q.value = 6;
  filter.frequency.setValueAtTime(3500, start);
  filter.frequency.exponentialRampToValueAtTime(500, start + length);
  gain.gain.setValueAtTime(loud, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + length);
  source.connect(filter).connect(gain).connect(audio.destination);
  source.start(start);
}

const recipes: Record<Sound, (audio: AudioContext) => void> = {
  // A little different each time, so a long walk does not sound like a machine gun.
  step: (a) => tone(a, { type: 'triangle', from: 190 + Math.random() * 40, to: 130, for: 0.05, loud: 0.09 }),
  bump: (a) => tone(a, { type: 'square', from: 90, to: 55, for: 0.09, loud: 0.07 }),
  press: (a) => tone(a, { type: 'square', from: 520, to: 780, for: 0.08, loud: 0.05 }),
  open: (a) => {
    tone(a, { type: 'square', from: 220, to: 440, at: 0.04, for: 0.18, loud: 0.05 });
    tone(a, { type: 'triangle', from: 110, to: 220, at: 0.04, for: 0.18, loud: 0.1 });
  },
  shut: (a) => tone(a, { type: 'square', from: 260, to: 90, for: 0.14, loud: 0.05 }),
  undo: (a) => tone(a, { type: 'triangle', from: 300, to: 520, for: 0.07, loud: 0.08 }),
  rewind: (a) => {
    hiss(a, 0.45, 0.14);
    tone(a, { type: 'square', from: 900, to: 180, for: 0.42, loud: 0.025 });
  },
  win: (a) => {
    [523, 659, 784, 1047].forEach((note, i) => {
      tone(a, { type: 'square', from: note, at: 0.09 * i, for: i === 3 ? 0.35 : 0.1, loud: 0.05 });
    });
  },
};

/** Only call this from a key press or tap: browsers refuse to start audio otherwise. */
export function play(sounds: readonly Sound[]): void {
  if (muted || sounds.length === 0) return;
  try {
    context ??= new AudioContext();
    if (context.state === 'suspended') void context.resume();
    for (const sound of sounds) recipes[sound](context);
  } catch {
    // No audio on this device. The game says everything on screen as well.
  }
}
