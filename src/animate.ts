import type { Frame } from './draw.ts';
import type { Pos } from './room.ts';

export type Motion = 'step' | 'bump' | 'rewind' | 'none';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const durations: Record<Motion, number> = { step: 110, bump: 140, rewind: 450, none: 0 };
const CHEER = 600;

const between = (a: Pos, b: Pos, t: number): Pos => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

/**
 * Draws the way from one picture to the next. The game has already moved on, so pressing
 * another key part-way simply starts again from wherever things are on screen.
 */
export function animator(paint: (frame: Frame) => void) {
  let shown: Frame;
  let request = 0;

  return {
    get shown(): Frame {
      return shown;
    },
    to(target: Omit<Frame, 'rewind' | 'cheer'>, motion: Motion, cheer: boolean): void {
      cancelAnimationFrame(request);
      const from = shown ?? target;
      const move = reduced.matches ? 0 : durations[motion];
      const total = move + (cheer && !reduced.matches ? CHEER : 0);
      let began: number | undefined;

      const frame = (now: number) => {
        began ??= now;
        const elapsed = now - began;
        const t = move ? Math.min(1, elapsed / move) : 1;
        const eased = 1 - (1 - t) ** 3;
        // A blocked move leans toward the wall and springs back.
        const lean = motion === 'bump' && move ? Math.sin(t * Math.PI) * 0.14 : 0;
        const player = between(from.player, target.player, eased);
        shown = {
          facing: target.facing,
          player: { x: player.x + target.facing.x * lean, y: player.y + target.facing.y * lean },
          // A new echo starts from where you were standing.
          echoes: target.echoes.map((pos, i) => between(from.echoes[i] ?? from.player, pos, eased)),
          rewind: motion === 'rewind' && t < 1 ? t : 0,
          cheer: cheer && move ? Math.min(1, Math.max(0, elapsed - move) / CHEER) : 0,
        };
        paint(shown);
        if (elapsed < total) request = requestAnimationFrame(frame);
      };
      if (total) request = requestAnimationFrame(frame);
      else frame(0);
    },
    /** Forget the last picture, for a new room. */
    clear(): void {
      cancelAnimationFrame(request);
      shown = undefined!;
    },
  };
}
