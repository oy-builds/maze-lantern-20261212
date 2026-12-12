// Lantern Maze — game state and rules. Find the golden key, keep the lantern
// fed with oil, dodge the wisps, and reach the EXIT before the light dies.
// The map fills as you explore; time, steps and shards are all counted.

import { buildLevel, levelName, bfs, pathTo, cellIndex } from './maze.js';
import { drawGame, mazeGeometry, BUTTONS, PLAY_BUTTON, NEXT_BUTTON, VIEW } from './render.js';
import { installInput, moveVector, dragVector, takeClick, pointer } from './input.js';
import { ensureAudio, sfx, fanfare, gameOverSound, lanternHum, toggleMute, isMuted } from './audio.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.w;
canvas.height = VIEW.h;

const params = new URLSearchParams(location.search);
const baseSeed = Number(params.get('seed')) || 20261212;

export const g = {
  mode: 'title', level: 1, score: 0, world: null, worldName: '',
  player: { x: 0.5, y: 0.5 }, facing: 1, moving: false,
  oil: 100, time: 0, steps: 0, lastCell: -1,
  hasKey: false, keyTaken: false, shardsGot: 0,
  flares: 1, flareTime: 0, chalkLeft: 6, chalk: [],
  explored: new Set(), particles: [], floaters: [],
  walkPath: null, walkAt: 0, invuln: 0, bumpCooldown: 0, stepSoundAt: 0,
  message: '', messageTime: 0, lastLevelScore: 0, lockedCooldown: 0,
};

export function say(text, seconds = 2.6) { g.message = text; g.messageTime = seconds; }

export function startLevel(level, keepScore = true) {
  g.level = level;
  if (!keepScore) g.score = 0;
  g.world = buildLevel(level, baseSeed);
  g.worldName = levelName(level);
  g.player = { x: g.world.start.x + 0.5, y: g.world.start.y + 0.5 };
  g.facing = 1; g.moving = false;
  g.oil = 100; g.time = 0; g.steps = 0; g.lastCell = -1;
  g.hasKey = false; g.keyTaken = false; g.shardsGot = 0;
  g.flares = 1; g.flareTime = 0; g.chalkLeft = 6; g.chalk = [];
  g.explored = new Set();
  g.particles = []; g.floaters = [];
  g.walkPath = null; g.walkAt = 0; g.invuln = 0;
  exploreAround();
  say(`Level ${level}: ${g.worldName} — find the 🔑 golden key!`, 3.4);
}

function exploreAround() {
  const { maze } = g.world;
  const cx = Math.floor(g.player.x), cy = Math.floor(g.player.y);
  const radius = g.flareTime > 0 ? 4 : 2;
  for (let y = cy - radius; y <= cy + radius; y++) {
    for (let x = cx - radius; x <= cx + radius; x++) {
      if (x < 0 || y < 0 || x >= maze.cols || y >= maze.rows) continue;
      if (Math.hypot(x - cx, y - cy) <= radius + 0.4) g.explored.add(y * maze.cols + x);
    }
  }
}

function burst(x, y, color, count = 16, speed = 2.2) {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + Math.random() * 0.5;
    const v = speed * (0.4 + Math.random() * 0.8);
    g.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.7,
      life: 0.55 + Math.random() * 0.4, maxLife: 0.9, size: 2 + Math.random() * 3, color,
    });
  }
}

function floater(x, y, text, color = '#ffe08a') {
  g.floaters.push({ x, y, text, color, life: 1.25 });
}

// Circle-vs-walls movement: try each axis, slide along hedges, knock softly
// when a dead end says no.
function tryMove(dx, dy, dt) {
  const { maze } = g.world;
  const r = 0.3;
  const blocked = (x, y) => {
    const cx = Math.floor(x), cy = Math.floor(y);
    if (cx < 0 || cy < 0 || cx >= maze.cols || cy >= maze.rows) return true;
    const cell = maze.cells[cellIndex(maze, cx, cy)];
    const lx = x - cx, ly = y - cy;
    if (lx < r && cell.walls.w) return true;
    if (lx > 1 - r && cell.walls.e) return true;
    if (ly < r && cell.walls.n) return true;
    if (ly > 1 - r && cell.walls.s) return true;
    // Corners of neighbouring walls
    if (lx < r && ly < r && maze.cells[cellIndex(maze, Math.max(0, cx - 1), cy)].walls.n && cell.walls.w) return true;
    if (lx > 1 - r && ly < r && maze.cells[cellIndex(maze, Math.min(maze.cols - 1, cx + 1), cy)].walls.n && cell.walls.e) return true;
    if (lx < r && ly > 1 - r && maze.cells[cellIndex(maze, Math.max(0, cx - 1), cy)].walls.s && cell.walls.w) return true;
    if (lx > 1 - r && ly > 1 - r && maze.cells[cellIndex(maze, Math.min(maze.cols - 1, cx + 1), cy)].walls.s && cell.walls.e) return true;
    return false;
  };
  let hit = false;
  const nx = g.player.x + dx * dt;
  if (!blocked(nx, g.player.y)) g.player.x = nx; else hit = true;
  const ny = g.player.y + dy * dt;
  if (!blocked(g.player.x, ny)) g.player.y = ny; else hit = true;
  if (hit && (dx || dy) && g.bumpCooldown <= 0) {
    sfx.bump();
    g.bumpCooldown = 0.35;
  }
  if (dx) g.facing = dx > 0 ? 1 : -1;
}

function collectAt(cx, cy) {
  const w = g.world;
  for (const sh of w.shards) {
    if (!sh.taken && sh.x === cx && sh.y === cy) {
      sh.taken = true; g.shardsGot++; g.score += 50;
      sfx.shard(g.shardsGot);
      burst(cx + 0.5, cy + 0.5, '#ff9d3c', 14);
      floater(cx + 0.5, cy + 0.15, '+50 ◆');
    }
  }
  for (const f of w.flasks) {
    if (!f.taken && f.x === cx && f.y === cy) {
      f.taken = true; g.oil = Math.min(100, g.oil + 34);
      sfx.flask();
      burst(cx + 0.5, cy + 0.5, '#39d0c4', 16);
      floater(cx + 0.5, cy + 0.15, '+34 oil', '#7df9e8');
      say('🧪 Oil flask — the lantern brightens!');
    }
  }
  for (const f of w.flares) {
    if (!f.taken && f.x === cx && f.y === cy) {
      f.taken = true; g.flares++;
      sfx.flare();
      floater(cx + 0.5, cy + 0.15, '+1 flare', '#ffb3b3');
      say('🧨 Flare pot pocketed — press F to light the map.');
    }
  }
  if (!g.keyTaken && w.key.x === cx && w.key.y === cy) {
    g.keyTaken = true; g.hasKey = true; g.score += 150;
    sfx.key();
    burst(cx + 0.5, cy + 0.5, '#ffc94d', 26, 3);
    floater(cx + 0.5, cy + 0.1, '🔑 KEY! +150');
    say('🔑 Golden key! The EXIT door is open — run!', 3.4);
  }
  if (w.exit.x === cx && w.exit.y === cy) {
    if (g.hasKey) completeLevel();
    else if (g.lockedCooldown <= 0) {
      sfx.locked();
      g.lockedCooldown = 1.6;
      say('🔒 Locked! Find the golden key first.');
      floater(cx + 0.5, cy + 0.1, '🔒 needs key', '#ffb3b3');
    }
  }
}

function completeLevel() {
  const timeBonus = Math.max(0, Math.round((g.world.parSeconds - g.time) * 10));
  const oilBonus = Math.round(g.oil * 2);
  const mapBonus = Math.round((g.explored.size / (g.world.maze.cols * g.world.maze.rows)) * 200);
  g.lastLevelScore = 300 + timeBonus + oilBonus + mapBonus;
  g.score += g.lastLevelScore;
  g.mode = 'complete';
  fanfare();
  burst(g.world.exit.x + 0.5, g.world.exit.y + 0.5, '#ffc94d', 60, 4);
  burst(g.world.exit.x + 0.5, g.world.exit.y + 0.5, '#39d0c4', 40, 3);
}

function updateWisps(dt) {
  const { maze } = g.world;
  for (const w of g.world.wisps) {
    if (w.stun > 0) { w.stun -= dt; continue; }
    const cx = Math.floor(w.x), cy = Math.floor(w.y);
    if (!w.route.length || w.routeAt >= w.route.length) {
      // Patrol to the far end; if the keeper is close, drift toward the light.
      const pcx = Math.floor(g.player.x), pcy = Math.floor(g.player.y);
      const near = Math.hypot(pcx - cx, pcy - cy) <= 4 && g.level >= 2;
      const target = near ? { x: pcx, y: pcy }
        : (cx === w.far.x && cy === w.far.y ? w.home : w.far);
      const { parent } = bfs(maze, cx, cy);
      w.route = pathTo(maze, parent, target.x, target.y);
      w.routeAt = 1;
    }
    const next = w.route[w.routeAt];
    if (next) {
      const tx = next.x + 0.5, ty = next.y + 0.5;
      const dx = tx - w.x, dy = ty - w.y, len = Math.hypot(dx, dy);
      if (len < 0.06) w.routeAt++;
      else { w.x += (dx / len) * w.speed * dt; w.y += (dy / len) * w.speed * dt; }
    }
    if (g.invuln <= 0 && Math.hypot(w.x - g.player.x, w.y - g.player.y) < 0.52) {
      g.oil = Math.max(0, g.oil - 14);
      g.invuln = 1.6;
      w.stun = 2.2;
      sfx.wisp();
      burst(g.player.x, g.player.y, '#b388ff', 22, 3);
      floater(g.player.x, g.player.y - 0.4, '👻 −14 oil!', '#d8b4fe');
      say('👻 A wisp drank your lantern oil!');
    }
  }
}

function update(dt) {
  g.bumpCooldown = Math.max(0, g.bumpCooldown - dt);
  g.lockedCooldown = Math.max(0, g.lockedCooldown - dt);
  g.invuln = Math.max(0, g.invuln - dt);
  g.messageTime = Math.max(0, g.messageTime - dt);
  for (const p of g.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 2.4 * dt; p.life -= dt; }
  g.particles = g.particles.filter((p) => p.life > 0);
  for (const f of g.floaters) { f.y -= dt * 0.55; f.life -= dt; }
  g.floaters = g.floaters.filter((f) => f.life > 0);
  if (g.mode !== 'playing') { g.moving = false; return; }

  g.time += dt;
  g.flareTime = Math.max(0, g.flareTime - dt);
  const keysMove = moveVector();
  let move = keysMove;
  const geo = mazeGeometry(g.world.maze);
  if (!keysMove.x && !keysMove.y) {
    const drag = dragVector(geo.x + g.player.x * geo.cell, geo.y + g.player.y * geo.cell);
    if (drag && pointer.x < VIEW.panelX) { move = drag; g.walkPath = null; }
    else if (g.walkPath && g.walkAt < g.walkPath.length) {
      const next = g.walkPath[g.walkAt];
      const dx = next.x + 0.5 - g.player.x, dy = next.y + 0.5 - g.player.y;
      const len = Math.hypot(dx, dy);
      if (len < 0.09) g.walkAt++;
      else move = { x: dx / len, y: dy / len, sprint: false };
      if (g.walkAt >= g.walkPath.length) g.walkPath = null;
    }
  } else {
    g.walkPath = null;
  }

  const speed = move.sprint ? 5.6 : 3.9;
  g.moving = !!(move.x || move.y);
  if (g.moving) {
    tryMove(move.x * speed, move.y * speed, dt);
    if (g.time - g.stepSoundAt > (move.sprint ? 0.2 : 0.3)) { sfx.step(); g.stepSoundAt = g.time; }
  }
  // Oil always burns; sprinting burns it faster. Wrong turns cost light.
  g.oil -= g.world.oilDrain * dt * (move.sprint && g.moving ? 1.9 : 1);
  if (g.oil <= 0) {
    g.oil = 0;
    g.mode = 'over';
    gameOverSound();
    return;
  }

  const cx = Math.floor(g.player.x), cy = Math.floor(g.player.y);
  const idx = cellIndex(g.world.maze, cx, cy);
  if (idx !== g.lastCell) {
    if (g.lastCell !== -1) g.steps++;
    g.lastCell = idx;
    exploreAround();
    collectAt(cx, cy);
  }
  updateWisps(dt);
  lanternHum(dt, g.oil / 100, true);
}

export function useFlare() {
  if (g.mode !== 'playing' || g.flares <= 0) {
    if (g.mode === 'playing') say('🧨 No flares left — find a red flare pot.');
    return;
  }
  g.flares--;
  g.flareTime = 6;
  // A flare paints the whole map for a few seconds and stuns nearby wisps.
  const { maze } = g.world;
  for (let i = 0; i < maze.cols * maze.rows; i++) g.explored.add(i);
  for (const w of g.world.wisps) {
    if (Math.hypot(w.x - g.player.x, w.y - g.player.y) < 5) w.stun = Math.max(w.stun, 3);
  }
  sfx.flare();
  burst(g.player.x, g.player.y, '#ff6b6b', 34, 3.6);
  say('🧨 Flare! The whole map is lit — EXIT is marked gold.');
}

export function dropChalk() {
  if (g.mode !== 'playing') return;
  const cx = Math.floor(g.player.x), cy = Math.floor(g.player.y);
  const at = g.chalk.findIndex((m) => m.x === cx && m.y === cy);
  if (at >= 0) { g.chalk.splice(at, 1); g.chalkLeft++; say('✕ Chalk picked back up.'); return; }
  if (g.chalkLeft <= 0) { say('✕ Out of chalk — walk back to a mark to reclaim it.'); return; }
  g.chalk.push({ x: cx, y: cy });
  g.chalkLeft--;
  sfx.chalk();
  say('✕ Junction chalked. Wrong turns cost less now.');
}

function primaryAction() {
  ensureAudio();
  sfx.click();
  if (g.mode === 'title') { startLevel(1, false); g.mode = 'playing'; }
  else if (g.mode === 'paused') g.mode = 'playing';
  else if (g.mode === 'complete') { startLevel(g.level + 1); g.mode = 'playing'; }
  else if (g.mode === 'over') { startLevel(g.level); g.mode = 'playing'; }
}

function handleAction(key) {
  ensureAudio();
  if (key === 'enter' || key === ' ') { if (g.mode !== 'playing') primaryAction(); return; }
  if (key === 'p' || key === 'escape') {
    if (g.mode === 'playing') g.mode = 'paused';
    else if (g.mode === 'paused') g.mode = 'playing';
  } else if (key === 'r' && g.mode !== 'title') {
    startLevel(g.level); g.mode = 'playing';
  } else if (key === 'f') useFlare();
  else if (key === 'c') dropChalk();
  else if (key === 'm') say(isMuted() || toggleMute() ? '🔇 Sound off' : '🔊 Sound on');
}

function inside(p, r) { return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h; }

function handleClick(p) {
  ensureAudio();
  if (g.mode !== 'playing') {
    if (inside(p, g.mode === 'complete' || g.mode === 'over' ? NEXT_BUTTON : PLAY_BUTTON)) primaryAction();
    return;
  }
  for (const b of BUTTONS) {
    if (!inside(p, b)) continue;
    sfx.click();
    if (b.id === 'flare') useFlare();
    else if (b.id === 'chalk') dropChalk();
    else if (b.id === 'pause') g.mode = 'paused';
    else if (b.id === 'restart') { startLevel(g.level); g.mode = 'playing'; }
    return;
  }
  // Click a corridor: chart the shortest route and walk it.
  const geo = mazeGeometry(g.world.maze);
  const cx = Math.floor((p.x - geo.x) / geo.cell);
  const cy = Math.floor((p.y - geo.y) / geo.cell);
  const { maze } = g.world;
  if (cx < 0 || cy < 0 || cx >= maze.cols || cy >= maze.rows) return;
  const { parent, dist } = bfs(maze, Math.floor(g.player.x), Math.floor(g.player.y));
  if (dist[cellIndex(maze, cx, cy)] < 0) return;
  g.walkPath = pathTo(maze, parent, cx, cy);
  g.walkAt = 1;
  say(`🧭 Walking ${g.walkPath.length - 1} steps — any key takes over.`, 1.8);
}

// Walk the keeper along a real route cell by cell, exploring and collecting
// exactly as play does. Screenshot states use this so every shot is a genuine
// moment of the game, never a mock-up.
export function simulateWalk(cells) {
  for (const c of cells) {
    g.player.x = c.x + 0.5;
    g.player.y = c.y + 0.5;
    g.steps++;
    g.lastCell = cellIndex(g.world.maze, c.x, c.y);
    exploreAround();
    collectAt(c.x, c.y);
    if (g.mode !== 'playing') break;
  }
}

installInput(canvas, handleAction);
startLevel(1, false);
g.mode = 'title';
applyShot(params.get('shot'), g, { startLevel, simulateWalk, say, useFlare, dropChalk });

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const click = takeClick();
  if (click) handleClick(click);
  update(dt);
  drawGame(ctx, g, now, pointer);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
