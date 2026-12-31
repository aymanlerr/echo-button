import { buttonOn, groupOn, nextEchoes, won, type State } from './game.ts';
import { key, same, type EchoKind, type Pos } from './room.ts';

export const CELL = 64;

/** The "tape room" colours. index.html uses the same ones. */
const ink = {
  floor: '#15100c',
  dot: '#3a2c20',
  wallTop: '#4f3e31',
  wallSide: '#32261d',
  cream: '#f3e6cc',
  amber: '#ffb347',
  teal: '#6fe0d0',
  red: '#e4572e',
  dark: '#17110d',
};

const marks: Record<EchoKind, string> = { plain: '', loop: '↻', mirror: '⇄' };

/** What is on screen right now, which lags behind the state while something is moving. */
export type Frame = Readonly<{
  player: Pos;
  echoes: readonly Pos[];
  /** Which way your character last looked. */
  facing: Pos;
  /** 0 when still; runs from 0 to 1 while the tape rewinds, and after you get out. */
  rewind: number;
  cheer: number;
}>;

/** Every item differs by shape or text as well as colour. */
export function draw(ctx: CanvasRenderingContext2D, state: State, frame: Frame): void {
  const { room } = state;
  const width = room.width * CELL;
  const height = room.height * CELL;

  const rect = (x: number, y: number, w: number, h: number, fill: string, radius = 0) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fill();
  };
  const circle = (x: number, y: number, radius: number) => {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
  };
  const text = (value: string, x: number, y: number, colour: string, size = 18) => {
    ctx.font = `bold ${size}px ui-monospace, "Cascadia Mono", Consolas, monospace`;
    ctx.fillStyle = colour;
    ctx.fillText(value, x, y);
  };
  const centre = (p: Pos) => [(p.x + 0.5) * CELL, (p.y + 0.5) * CELL] as const;
  const wall = (x: number, y: number) => room.walls.has(key({ x, y }));

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.setLineDash([]);
  rect(0, 0, width, height, ink.floor);

  for (let y = 0; y < room.height; y++) {
    for (let x = 0; x < room.width; x++) {
      const px = x * CELL;
      const py = y * CELL;
      if (!wall(x, y)) {
        rect(px + 1, py + 1, 3, 3, ink.dot);
        continue;
      }
      // A wall with floor below it shows its front face, so it looks raised.
      const front = y + 1 < room.height && !wall(x, y + 1) ? 14 : 0;
      rect(px, py, CELL, CELL, ink.wallTop);
      rect(px, py + CELL - front, CELL, front, ink.wallSide);
      // Lit edges only where a wall meets the floor, so solid areas stay quiet.
      if (y > 0 && !wall(x, y - 1)) rect(px, py, CELL, 3, '#8a6f57');
      if (x > 0 && !wall(x - 1, y)) rect(px, py, 3, CELL - front, '#6d5644');
      if (x + 1 < room.width && !wall(x + 1, y)) rect(px + CELL - 3, py, 3, CELL - front, '#6d5644');
    }
  }

  // The exit: a lit doorway.
  {
    const px = room.exit.x * CELL;
    const py = room.exit.y * CELL;
    const glow = ctx.createRadialGradient(px + 32, py + 40, 4, px + 32, py + 36, 40);
    glow.addColorStop(0, '#fff3c4');
    glow.addColorStop(1, '#e09a2b');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.roundRect(px + 9, py + 5, CELL - 18, CELL - 9, [22, 22, 4, 4]);
    ctx.fill();
    text('EXIT', px + 32, py + 40, ink.dark, 15);
  }

  room.buttons.forEach((button, i) => {
    const [x, y] = centre(button.pos);
    const on = buttonOn(state, i);
    // A pressure plate that sinks, and fills in, when it is on.
    circle(x, y + 4, 25);
    ctx.fillStyle = '#0c0907';
    ctx.fill();
    circle(x, y + (on ? 3 : 0), 24);
    ctx.fillStyle = on ? ink.amber : '#2e241b';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = ink.amber;
    ctx.stroke();
    const name = button.group.toUpperCase();
    const left = Math.min(state.charge[i]!, button.linger);
    text(button.linger ? name + (on ? `:${left}` : '⏱') : name, x, y + (on ? 3 : 0), on ? ink.dark : ink.amber);
  });

  for (const door of room.doors) {
    const px = door.pos.x * CELL;
    const py = door.pos.y * CELL;
    const name = door.group.toUpperCase();
    if (groupOn(state, door.group)) {
      // Open: the shutter has slid into the frame.
      rect(px + 2, py + 2, 8, CELL - 4, ink.red, 3);
      rect(px + CELL - 10, py + 2, 8, CELL - 4, ink.red, 3);
      text(name, px + 32, py + 22, ink.cream);
      text('open', px + 32, py + 43, ink.cream, 13);
    } else {
      rect(px + 2, py + 2, CELL - 4, CELL - 4, ink.red, 6);
      for (let line = 12; line < CELL - 6; line += 11) rect(px + 6, py + line, CELL - 12, 3, '#9d3519');
      rect(px + 14, py + 14, CELL - 28, CELL - 28, ink.dark, 8);
      text(name, px + 32, py + 27, ink.cream);
      text('shut', px + 32, py + 43, ink.cream, 11);
    }
  }

  /** A little cassette-headed walker, with its reels for eyes. */
  const walker = (p: Pos, body: string, face: string, facing: Pos, outline?: string) => {
    const [x, y] = centre(p);
    rect(x - 13, y + 13, 9, 9, body, 3);
    rect(x + 4, y + 13, 9, 9, body, 3);
    rect(x - 22, y - 17, 44, 32, body, 8);
    if (outline) {
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.roundRect(x - 22, y - 17, 44, 32, 8);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    rect(x - 16, y - 12, 32, 17, face, 8);
    for (const side of [-8, 8]) {
      circle(x + side + facing.x * 2.5, y - 3.5 + facing.y * 2.5, 4.5);
      ctx.fillStyle = body.startsWith('rgba') ? ink.teal : ink.cream;
      ctx.fill();
    }
    rect(x - 8, y + 8, 16, 3, face, 1);
  };

  state.echoes.forEach((echo, i) => {
    const at = frame.echoes[i]!;
    walker(at, 'rgba(38, 92, 84, 0.94)', '#17110d', { x: 0, y: 0 }, ink.teal);
    const [x, y] = centre(at);
    const [dx, dy] = [[-21, -22], [21, -22], [-21, 22]][i % 3]!;
    rect(x + dx! - 11, y + dy! - 9, 22, 18, ink.teal, 6);
    text(`${i + 1}${marks[echo.kind]}`, x + dx!, y + dy!, ink.dark, 13);
  });

  // What each echo will do on your next move: an arrow if it steps, bars if it waits, a square when done.
  if (!won(state)) {
    nextEchoes(state).forEach((next, i) => {
      const echo = state.echoes[i]!;
      // Only once it has arrived on screen, so the sign does not run ahead of it.
      if (!same(frame.echoes[i]!, echo.pos)) return;
      const [x, y] = centre(echo.pos);
      if (!same(next.pos, echo.pos)) {
        const dx = next.pos.x - echo.pos.x;
        const dy = next.pos.y - echo.pos.y;
        ctx.beginPath();
        ctx.moveTo(x + dx * 42, y + dy * 42);
        ctx.lineTo(x + dx * 29 - dy * 10, y + dy * 29 - dx * 10);
        ctx.lineTo(x + dx * 29 + dy * 10, y + dy * 29 + dx * 10);
        ctx.closePath();
        ctx.fillStyle = ink.teal;
        ctx.strokeStyle = ink.dark;
        ctx.lineWidth = 2;
        ctx.fill();
        ctx.stroke();
      } else {
        const done = echo.kind !== 'loop' && state.run.length >= echo.moves.length;
        rect(x + 12, y + 10, 17, 17, ink.dark, 4);
        if (done) rect(x + 16, y + 14, 9, 9, ink.teal);
        else for (const bar of [16, 22]) rect(x + bar, y + 14, 3, 9, ink.teal);
      }
    });
  }

  walker(frame.player, ink.cream, ink.dark, frame.facing);
  // A marker over your head tells you apart from your echoes.
  const [mx, my] = centre(frame.player);
  ctx.fillStyle = ink.amber;
  ctx.beginPath();
  ctx.moveTo(mx - 7, my - 29);
  ctx.lineTo(mx + 7, my - 29);
  ctx.lineTo(mx, my - 20);
  ctx.fill();

  if (frame.cheer > 0 && frame.cheer < 1 && same(state.player, room.exit)) {
    const [x, y] = centre(room.exit);
    ctx.strokeStyle = `rgba(255, 209, 102, ${1 - frame.cheer})`;
    ctx.lineWidth = 6;
    for (const reach of [1, 0.6]) {
      circle(x, y, 20 + frame.cheer * CELL * 2 * reach);
      ctx.stroke();
    }
  }

  if (frame.rewind > 0 && frame.rewind < 1) {
    // Tracking bars travel up the picture once, like a tape being wound back.
    for (let bar = 0; bar < 3; bar++) {
      const y = ((1 - frame.rewind + bar / 3) % 1) * height;
      rect(0, y, width, 10, 'rgba(243, 230, 204, 0.16)');
    }
    text('◀◀ REWIND', width / 2, CELL / 2, ink.cream, 24);
  }
}
