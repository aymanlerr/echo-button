import { doorOpen, type State } from './game.ts';
import { key, type Pos } from './room.ts';

export const CELL = 64;

/** Every item differs by shape or text as well as colour. */
export function draw(ctx: CanvasRenderingContext2D, state: State): void {
  const { room } = state;
  const open = doorOpen(state);

  const box = (p: Pos, fill: string, inset = 0) => {
    ctx.fillStyle = fill;
    ctx.fillRect(p.x * CELL + inset, p.y * CELL + inset, CELL - inset * 2, CELL - inset * 2);
  };
  const label = (p: Pos, text: string, colour: string, dy = 0) => {
    ctx.fillStyle = colour;
    ctx.fillText(text, (p.x + 0.5) * CELL, (p.y + 0.5) * CELL + dy);
  };
  const circle = (p: Pos, radius: number) => {
    ctx.beginPath();
    ctx.arc((p.x + 0.5) * CELL, (p.y + 0.5) * CELL, radius, 0, Math.PI * 2);
  };

  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let y = 0; y < room.height; y++) {
    for (let x = 0; x < room.width; x++) {
      box({ x, y }, room.walls.has(key({ x, y })) ? '#4a5068' : '#151825', 1);
    }
  }

  box(room.exit, '#f2c14e', 6);
  label(room.exit, 'EXIT', '#151825');

  ctx.strokeStyle = '#7ee0a1';
  ctx.lineWidth = 4;
  circle(room.button, 24);
  ctx.stroke();
  label(room.button, 'BTN', '#7ee0a1');

  if (open) {
    ctx.strokeStyle = '#e8e8f0';
    ctx.strokeRect(room.door.x * CELL + 4, room.door.y * CELL + 4, CELL - 8, CELL - 8);
    label(room.door, 'OPEN', '#e8e8f0');
  } else {
    box(room.door, '#c8553d', 4);
    label(room.door, 'SHUT', '#ffffff');
  }

  // Echoes are dashed outlines with a number; you are a solid disc.
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#8ab4ff';
  ctx.setLineDash([6, 4]);
  state.echoes.forEach((echo, i) => {
    circle(echo.pos, 20 - (i % 3) * 3);
    ctx.stroke();
    label(echo.pos, `${i + 1}`, '#8ab4ff', -10);
  });
  ctx.setLineDash([]);

  ctx.fillStyle = '#ffffff';
  circle(state.player, 14);
  ctx.fill();
  label(state.player, 'YOU', '#151825');
}
