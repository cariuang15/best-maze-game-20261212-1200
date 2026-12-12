# Build report — Lentera Labirin (The Lantern Maze)

Entry for make.fun `best-maze-game-20261212-1200` ($100, 50 paid places,
deadline 13 Dec 2026 19:00 WIB). Account @warisan, GitHub cariuang15 only.
Anchor: `makefun anchor 46c75801d682ce24233c6d6cef7ef2ef512d0e8e round 34758131`
(init run from this repo before the first file write, 12 Dec 19:16 WIB).

## Kit

- Downloaded to a file first, extracted to a separate directory;
  all 24 kit files verified against `kit.json` hashes, KIT_LEVEL 192.
- `vendor/makefun-game.ts`, `main.ts`, `serve.ts` copied from the kit
  starter unchanged.

## What was built

A complete original maze game, all art drawn in code and all sound
synthesised in WebAudio (no image/audio files, no libraries, no network):

- **The maze** — four seeded hedge mazes (15x11 up to 27x17), generated
  by recursive backtracker with extra loop knock-outs; visible in full
  under fog, exit gate marked in stone at the far corner.
- **The run** — lantern shards hide in far dead ends (3/3/4/5 per
  level); gathering them all unseals the glowing gate. Timed and
  counted: HUD shows run time to a tenth, steps, % mapped, shards,
  gate status; best escape saved locally.
- **The map fills in** — fog beyond the lantern, explored ground stays
  readable and warmer, so progress is visible at a glance.
- **Play** — WASD/arrows with wall sliding, click any cell to
  pathfind there along a gold trail (BFS), SHIFT to run, P pause,
  M mute, R restart.
- **Files (one clear job each)** — `game/index.html`;
  `game/src/config.js`, `random.js`, `world.js` (pure simulation),
  `render.js`, `input.js`, `audio.js`, `shots.js`, `main.js`.
- **Screenshots (4, 1280x720 JPEG, 61-67 KiB)** — title over the maze,
  mid-run with a shard collected, near-full map with gate sealed,
  escape screen with totals.

## Local checks

- Node logic test: **25 passed, 0 failed** (connectivity and shard
  placement across seeds, movement bounds, timer, click-path to a
  shard, step/map counting, gate sealed until shards, level growth).
- Playwright Chromium playthrough (Enter, WASD walk, click-path,
  pause/resume): **0 console errors, 0 page errors, 0 failed or
  external requests**; all 4 screenshots taken from staged scenes.
- `MAKEFUN_OUTPUT_DIR` run twice: byte-identical output, dossier
  383,649 bytes (cap 1,572,864), no buildDossier refusal.
- `grep` over `game/`: no `http` — nothing loads over the network.
