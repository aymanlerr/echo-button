/**
 * The background loop: our own tune, made in code. A soft bass, a sparse melody and a little
 * tape hiss. Sixteen slow bars, about 55 seconds, so it does not come round too often.
 */
const MUTE_KEY = 'echo-button/music-off';
const BEAT = 60 / 70;
const BAR = BEAT * 4;
/** Well under the effects in src/sound.ts, which must stay easy to hear over it. */
export const VOLUME = 0.35;

/** Bass note for each bar, as MIDI numbers: A minor, F, C, G, with a turn at the end. */
const bass = [45, 41, 48, 43, 45, 41, 48, 43, 38, 45, 41, 43, 45, 41, 43, 45];
/** Melody for each bar: [beat, note, beats held]. Plenty of rests on purpose. */
const melody: [number, number, number][][] = [
  [[0, 69, 2], [2.5, 72, 1]], [[1, 69, 2.5]], [[0, 67, 1.5], [2, 64, 1.5]], [[1, 62, 2]],
  [[0, 69, 2], [2.5, 76, 1]], [[0.5, 72, 2.5]], [[0, 74, 1], [1.5, 72, 1], [3, 67, 1]], [[0, 71, 3]],
  [[1, 65, 1.5], [2.5, 69, 1.5]], [[0, 64, 3]], [[1, 69, 1], [2, 72, 2]], [[0, 74, 2], [2.5, 71, 1]],
  [[0, 76, 2.5]], [[1, 72, 2]], [[0, 71, 1.5], [2, 67, 1.5]], [[0, 69, 3.5]],
];

const pitch = (note: number) => 440 * 2 ** ((note - 69) / 12);

function note(audio: BaseAudioContext, out: AudioNode, type: OscillatorType, midi: number, at: number, length: number, loud: number): void {
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.type = type;
  oscillator.frequency.value = pitch(midi);
  // Fade in and out, so notes swell instead of clicking.
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(loud, at + 0.08);
  gain.gain.exponentialRampToValueAtTime(0.001, at + length);
  oscillator.connect(gain).connect(out);
  oscillator.start(at);
  oscillator.stop(at + length);
}

/** Puts one bar of the tune on the timeline. */
export function scheduleBar(audio: BaseAudioContext, out: AudioNode, bar: number, at: number): void {
  const i = bar % bass.length;
  note(audio, out, 'sine', bass[i]!, at, BAR, 0.07);
  note(audio, out, 'sine', bass[i]! + 7, at + BEAT * 2, BEAT * 2, 0.025);
  for (const [beat, midi, held] of melody[i]!) note(audio, out, 'triangle', midi, at + beat * BEAT, held * BEAT, 0.035);
}

function hiss(audio: AudioContext, out: AudioNode): AudioBufferSourceNode {
  const buffer = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  const source = audio.createBufferSource();
  const filter = audio.createBiquadFilter();
  const gain = audio.createGain();
  source.buffer = buffer;
  source.loop = true;
  filter.type = 'lowpass';
  filter.frequency.value = 2500;
  gain.gain.value = 0.004;
  source.connect(filter).connect(gain).connect(out);
  source.start();
  return source;
}

let off = false;
try {
  off = localStorage.getItem(MUTE_KEY) === 'yes';
} catch {
  // Storage is blocked: start with music on.
}
let context: AudioContext | undefined;
let playing: { out: GainNode; timer: number; tape: AudioBufferSourceNode } | undefined;

export const isMusicOff = (): boolean => off;

function stop(): void {
  if (!playing || !context) return;
  const { out, timer, tape } = playing;
  playing = undefined;
  clearInterval(timer);
  // A short fade, then drop everything still queued.
  out.gain.setTargetAtTime(0, context.currentTime, 0.08);
  setTimeout(() => {
    tape.stop();
    out.disconnect();
  }, 500);
}

/** Starts the loop if it should be playing. Only call this once the player has pressed something. */
export function startMusic(): void {
  if (off || document.hidden) return;
  try {
    context ??= new AudioContext();
    const audio = context;
    if (audio.state === 'suspended') void audio.resume();
    if (playing) return;
    const out = audio.createGain();
    out.gain.value = VOLUME;
    out.connect(audio.destination);
    let bar = 0;
    let at = audio.currentTime + 0.1;
    // Queue a little ahead of time; timers alone are too uneven to keep a beat.
    const queue = () => {
      at = Math.max(at, audio.currentTime);
      for (; at < audio.currentTime + 1; at += BAR) scheduleBar(audio, out, bar++, at);
    };
    queue();
    playing = { out, timer: window.setInterval(queue, 250), tape: hiss(audio, out) };
  } catch {
    // No audio on this device.
  }
}

export function toggleMusic(): void {
  off = !off;
  try {
    localStorage.setItem(MUTE_KEY, off ? 'yes' : 'no');
  } catch {
    // The choice just lasts until the page closes.
  }
  if (off) stop();
  else startMusic();
}

// Nobody wants a tune from a tab they are not looking at.
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
    else if (context) startMusic();
  });
}
