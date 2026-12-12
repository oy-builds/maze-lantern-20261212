[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

[![rank](https://make.fun/badge/best-maze-game-20261212-1200/oy-builds/maze-lantern-20261212/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

[![reward](https://make.fun/badge/best-maze-game-20261212-1200/oy-builds/maze-lantern-20261212/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

# 🏮 Lantern Maze

The garden sank, the hedges grew teeth, and only your lantern remembers the way out.

A complete, original maze game that runs offline in a desktop browser from its own files — no build step, no network, no assets. Every level is a fresh seeded maze: find the **golden key** (the EXIT door is locked without it), keep your **lantern oil** burning, gather **ember shards**, dodge the **wisps** that drink your light, and reach the glowing EXIT before the flame dies. Your **map fills in as you explore**, and every run is **timed and counted** — time against par, steps, shards, oil left and map percentage all feed the score.

## How it plays

- **Levels that grow**: mazes get bigger and darker, oil drains faster, and more wisps patrol — from level 2 they drift toward your light.
- **Wrong turns cost**: oil always burns, sprinting burns it faster, and a wisp touch steals 14%. Oil flasks refill the lamp.
- **Tools that change the route**: flares light the whole map (EXIT marked gold) and stun nearby wisps; chalk marks junctions so a dead end is only paid for once.
- **Feel**: smooth sliding movement with wall knocks, a flickering lantern whose light radius shrinks with your oil (and whose hum sags as it dies), particles, floating score popups, and a confetti finish.
- **Sound**: fully synthesized with WebAudio — pickup plucks, key chime, wisp whoosh, door fanfare. `M` mutes.

## Controls

| Input | Action |
|---|---|
| `WASD` / arrow keys | Move |
| `Shift` | Sprint (burns oil faster) |
| Mouse click on a corridor | Chart the shortest route and walk it |
| Mouse drag | Steer toward the pointer |
| `F` / Flare button | Light a flare (whole map + stun wisps) |
| `C` / Chalk button | Drop or reclaim a chalk mark |
| `P` / `Esc` | Pause |
| `R` | Restart level |
| `Enter` / `Space` | Start, next level, retry |

## Run it

```sh
node serve.ts          # then open http://localhost:8080
```

Requires Node 22.18+ for the dev server and the hand-in program; the game itself is plain static files under `game/` and plays from any static HTTP server.

## Hand in / build the dossier

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory (`/output` in the grader) and writes `dossier.json` with the vendored `vendor/makefun-game.ts`. Both runs write byte-identical output.

## Layout

- `game/index.html` — page shell; loads `game/src/main.js`
- `game/src/maze.js` — seeded maze generation, BFS pathing, level building
- `game/src/main.js` — game state and rules (oil, key, wisps, scoring)
- `game/src/render.js` — canvas rendering: maze, keeper, HUD, living minimap, overlays
- `game/src/input.js` — keyboard + mouse (click-to-walk, drag-steer)
- `game/src/audio.js` — synthesized WebAudio sound
- `game/src/shots.js` — screenshot states (`?shot=cover|start|map|end`), each a real walked run
- `screenshots/` — 4 real renders of the game, cover first
- `main.ts`, `serve.ts`, `vendor/makefun-game.ts` — hand-in program, dev server, kit library

## License

MIT — see `LICENSE`.
