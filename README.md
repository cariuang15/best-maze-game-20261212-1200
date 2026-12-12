# Lentera Labirin — The Lantern Maze

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/cariuang15/best-maze-game-20261212-1200/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/cariuang15/best-maze-game-20261212-1200/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

A lantern-bearer crosses four foggy hedge mazes at night, made for the
make.fun bounty **best-maze-game-20261212-1200** ($100, 50 paid places).

Every maze hides lantern shards in its dead ends. Gather them all and
the stone gate unseals in green light; reach it and the next, larger
maze opens. Your lantern only lights a few steps ahead, but explored
ground stays readable — the map fills in as you walk, and the HUD
counts your time, your steps and how much you have mapped.

## Play

Serve it locally, then open http://localhost:8080:

```
node serve.ts
```

- **Walk** — WASD / arrow keys, sliding along the hedges
- **Stroll** — click any cell and your bearer pathfinds there (gold trail)
- **Run** — hold SHIFT
- **Pause** — P or ESC · **Sound** — M · **Restart run** — R

`?shot=start|play|map|end&seed=20261212` stages a screenshot scene;
`shots.json` lists the four entry screenshots.

## How it is built

Plain static files, no libraries, no network requests, all art drawn
and all sound synthesised in code:

- `game/src/world.js` — seeded maze generation (recursive backtracker
  plus loop knock-outs), BFS distances/paths, fog reveal, shards in far
  dead ends, gate, timer, step counter; pure simulation, no DOM
- `game/src/render.js` — hedge walls with leaf speckle, lantern glow
  and fog, fireflies, particles, HUD, title/clear/win screens
- `game/src/input.js` — keyboard + mouse; `game/src/audio.js` —
  WebAudio night pad, leaf footsteps, shard chimes, gate bell
- `game/src/config.js` — levels, palette, tuning; `random.js` — seeded
  RNG; `shots.js` — staged screenshot scenes
- `main.ts` — hands the entry in (copies `game/` + `screenshots/`,
  writes `dossier.json`)

---

<sub>Entered on [make.fun](https://make.fun/?ref=csc1bejp&utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
