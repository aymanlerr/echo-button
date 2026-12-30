import { buttonOn, groupOn, type State } from './game.ts';
import { key, type EchoKind, type Pos } from './room.ts';

export const CELL = 64;
const marks: Record<EchoKind, string> = { plain: '', loop: '↻', mirror: '⇄' };

/** Every item differs by shape or text as well as colour. */
export function draw(ctx: CanvasRenderingContext2D, state: State): void {
  const { room } = state;

  const box = (p: Pos, fill: string, inset = 0) => {
    ctx.fillStyle = fill;
    ctx.fillRect(p.x * CELL + inset, p.y * CELL + inset, CELL - inset * 2, CELL - inset * 2);
  };
  const label = (p: Pos, text: string, colour: string, dx = 0, dy = 0) => {
    ctx.fillStyle = colour;
    ctx.fillText(text, (p.x + 0.5) * CELL + dx, (p.y + 0.5) * CELL + dy);
  };
  const circle = (p: Pos, radius: number) => {
    ctx.beginPath();
    ctx.arc((p.x + 0.5) * CELL, (p.y + 0.5) * CELL, radius, 0, Math.PI * 2);
  };

  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let y = 0; y < room.height; y++) {
    for (let x = 0; x < room.width; x++) {
      box({ x, y }, room.walls.has(key({ x, y })) ? '#4a5068' : '#151825', 1);
    }
  }

  box(room.exit, '#f2c14e', 6);
  label(room.exit, 'EXIT', '#151825');

  room.buttons.forEach((button, i) => {
    ctx.lineWidth = buttonOn(state, i) ? 8 : 3;
    ctx.strokeStyle = '#7ee0a1';
    circle(button.pos, 25);
    ctx.stroke();
    const name = button.group.toUpperCase();
    // A timer button shows ⏱ while off, and how many moves it has left while on.
    const timer = buttonOn(state, i) ? `:${Math.min(state.charge[i]!, button.linger)}` : '⏱';
    label(button.pos, button.linger ? name + timer : name, '#7ee0a1');
  });

  for (const door of room.doors) {
    const name = door.group.toUpperCase();
    if (groupOn(state, door.group)) {
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#e8e8f0';
      ctx.strokeRect(door.pos.x * CELL + 4, door.pos.y * CELL + 4, CELL - 8, CELL - 8);
      label(door.pos, name, '#e8e8f0', 0, -10);
      label(door.pos, 'open', '#e8e8f0', 0, 12);
    } else {
      box(door.pos, '#c8553d', 4);
      label(door.pos, name, '#ffffff', 0, -10);
      label(door.pos, 'shut', '#ffffff', 0, 12);
    }
  }

  // Echoes are dashed outlines, numbered in the corner; you are a solid disc.
  ctx.lineWidth = 3;
  state.echoes.forEach((echo, i) => {
    ctx.strokeStyle = '#8ab4ff';
    ctx.setLineDash([6, 4]);
    circle(echo.pos, 20 - i * 3);
    ctx.stroke();
    ctx.setLineDash([]);
    const corner = [[-22, -20], [22, -20], [-22, 20]][i % 3]!;
    label(echo.pos, `${i + 1}${marks[echo.kind]}`, '#8ab4ff', corner[0], corner[1]);
  });

  ctx.fillStyle = '#ffffff';
  circle(state.player, 14);
  ctx.fill();
  ctx.font = 'bold 12px system-ui, sans-serif';
  label(state.player, 'YOU', '#151825');
}
