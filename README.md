# Echo Button (working title)

A puzzle game where your past selves come back. Stand on a button, rewind, and your echo does it
again while you walk through the door.

## Run it

Needs Node 22.18 or newer.

    npm install
    npm run dev      # play at the address it prints
    npm test         # rules, saved results, and every room
    npm run build    # type check, then static files in dist/

## Where things are

| File | What it holds |
|---|---|
| `src/game.ts` | The rules: state plus input gives the next state |
| `src/echo.ts` | How echoes replay your runs |
| `src/room.ts`, `src/rooms.ts` | The room format and the eight rooms |
| `scripts/make-rooms.ts`, `scripts/solve.ts` | Builds the 100 randomised rooms (`npm run rooms`, takes a few minutes) |
| `src/draw.ts`, `src/main.ts` | Drawing and input |
| `src/results.ts` | Best results, saved in the browser |
| `test/solve.ts` | Checks no room can be done with fewer echoes than it gives |

## Adding a room

Add it to `src/rooms.ts`, then add its solution to `test/rooms.test.ts`: `U D L R` move,
`.` waits, and `|` rewinds.

## Publishing

Beta: https://aymanlerr.github.io/echo-button/

Every push to `main` runs the tests, builds and publishes it (`.github/workflows/deploy.yml`).
