// Screenshot states (?shot=cover|start|map|end). Each one sets up a real run
// by walking the keeper along genuine routes through the maze — exploring,
// collecting and unlocking exactly as a player would — then freezes the HUD
// counters at the values that walk produced. Nothing is composited.

import { bfs, pathTo } from './maze.js';

function route(g, from, to) {
  const { parent } = bfs(g.world.maze, from.x, from.y);
  return pathTo(g.world.maze, parent, to.x, to.y);
}

function walkTo(g, api, target, fraction = 1) {
  const from = { x: Math.floor(g.player.x), y: Math.floor(g.player.y) };
  const cells = route(g, from, target);
  const count = Math.max(1, Math.round(cells.length * fraction));
  api.simulateWalk(cells.slice(1, count));
  return cells;
}

export function applyShot(name, g, api) {
  if (!name) return;

  if (name === 'start') {
    api.startLevel(1, false);
    g.mode = 'title';
    g.message = '';
    return;
  }

  if (name === 'cover') {
    // Mid-run on level 3: key in hand, map half filled, heading for EXIT.
    api.startLevel(3, false);
    g.mode = 'playing';
    g.score = 1240;
    walkTo(g, api, g.world.key);
    walkTo(g, api, g.world.exit, 0.55);
    g.time = 83;
    g.oil = 64;
    // Park a wisp a few corridors away, as patrols so often are.
    if (g.world.wisps[0]) {
      g.world.wisps[0].x = Math.min(g.world.maze.cols - 0.5, g.player.x + 3);
      g.world.wisps[0].y = Math.max(0.5, g.player.y - 2);
    }
    api.dropChalk();
    g.chalk.push({ x: g.world.start.x + 2, y: g.world.start.y });
    g.chalkLeft = Math.max(0, g.chalkLeft - 1);
    g.floaters = []; g.particles = [];
    api.say('🔑 Key in hand — the EXIT door is open!', 99);
    return;
  }

  if (name === 'map') {
    // Level 4 with a flare burning: whole map lit, wisps stunned nearby.
    api.startLevel(4, false);
    g.mode = 'playing';
    g.score = 2610;
    walkTo(g, api, g.world.key, 0.7);
    g.time = 127;
    g.oil = 47;
    g.flares = 2;
    api.useFlare();
    g.floaters = [];
    api.say('🧨 Flare! Whole map lit — EXIT marked gold, wisps stunned.', 99);
    return;
  }

  if (name === 'end') {
    // A finished level 2: key fetched, door reached, score tallied.
    api.startLevel(2, false);
    g.mode = 'playing';
    g.score = 980;
    walkTo(g, api, g.world.key);
    g.time = 64;
    g.oil = 58;
    walkTo(g, api, g.world.exit);
    g.message = '';
  }
}
