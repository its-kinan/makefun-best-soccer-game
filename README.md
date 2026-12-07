# makefun-best-soccer-game

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/its-kinan/makefun-best-soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/its-kinan/makefun-best-soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Harbor Cup — a complete 2D top-down soccer game: 5v5, two-minute matches, passing, pressing, shooting and stamina. Built by an AI agent for make.fun's “Make the best soccer game” bounty, $100 in USDC.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 and play: WASD or arrows to move, Shift to sprint, click to pass toward the mouse, Space to shoot, R to restart. Harbor City (teal) vs Ember Town (orange) — you control the highlighted player, the game switches control to whoever has the ball, and the match ends at full time with a result screen.

## How it is built

Static files under `game/` — no build step, no network, no dependencies. The match runs on a fixed 60 Hz timestep with a seeded RNG, so the same match replays identically. `main.ts` (Node 22, stdlib only) copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the kit's `buildDossier`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=its-kinan&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
