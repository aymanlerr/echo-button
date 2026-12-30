import type { State } from './game.ts';

/** Your best finish in each room, by room name. Fewer moves is better. */
export type Result = Readonly<{ moves: number; echoes: number }>;
export type Results = Readonly<Record<string, Result>>;

/** Every move you pressed: the runs that became echoes, and the one that got out. */
export const result = (state: State): Result => ({
  moves: state.echoes.reduce((total, echo) => total + echo.moves.length, state.run.length),
  echoes: state.echoes.length,
});

/** Recording the same result twice changes nothing. */
export function record(results: Results, room: string, next: Result): Results {
  const best = results[room];
  return best && best.moves <= next.moves ? results : { ...results, [room]: next };
}

/** Saved text is untrusted: keep the entries that are well formed and drop the rest. */
export function parseResults(text: string | null): Results {
  let data: unknown;
  try {
    data = JSON.parse(text ?? '');
  } catch {
    return {};
  }
  if (typeof data !== 'object' || data === null) return {};
  const count = (n: unknown) => Number.isInteger(n) && (n as number) >= 0;
  return Object.fromEntries(
    Object.entries(data).filter(([, r]) => count(r?.moves) && count(r?.echoes)),
  ) as Results;
}

export const shareText = (room: number, name: string, { moves, echoes }: Result): string =>
  `Echo Button, room ${room} "${name}": I got out in ${moves} moves with ${echoes} past ${echoes === 1 ? 'self' : 'selves'}.`;
