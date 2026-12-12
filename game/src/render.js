// Rendering for Lantern Maze: a lantern-lit stone maze on the left, a living
// map and run counters on the right. Everything is drawn with canvas paths;
// there are no image assets to load.

export const VIEW = { w: 1280, h: 720, mazeX: 24, mazeY: 84, mazeW: 904, mazeH: 612, panelX: 944, panelW: 312 };

export function mazeGeometry(maze) {
  const cell = Math.min(VIEW.mazeW / maze.cols, VIEW.mazeH / maze.rows);
  const w = cell * maze.cols, h = cell * maze.rows;
  return { cell, x: VIEW.mazeX + (VIEW.mazeW - w) / 2, y: VIEW.mazeY + (VIEW.mazeH - h) / 2, w, h };
}

export function cellCenter(geo, cx, cy) {
  return { x: geo.x + (cx + 0.5) * geo.cell, y: geo.y + (cy + 0.5) * geo.cell };
}

const PAL = {
  bg: '#0a0f24', panel: '#121a38', panelEdge: '#2b3a6e',
  floorSeen: '#274b5c', floorSeenAlt: '#224354', floorDim: '#1c3050', floorDimAlt: '#182a46',
  wallTop: '#2e7d6b', wallFace: '#1d5747', wallEdge: '#0e2f28', moss: '#57b98a',
  gold: '#ffc94d', amber: '#ff9d3c', cream: '#fff3d6', ink: '#dfe8ff', dim: '#93a5d8',
  violet: '#b388ff', red: '#ff6b6b', teal: '#39d0c4',
};

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawFloor(ctx, g, geo) {
  const { maze } = g.world;
  for (const c of maze.cells) {
    const seen = g.explored.has(c.y * maze.cols + c.x);
    const x = geo.x + c.x * geo.cell, y = geo.y + c.y * geo.cell;
    ctx.fillStyle = seen
      ? ((c.x + c.y) % 2 ? PAL.floorSeen : PAL.floorSeenAlt)
      : ((c.x + c.y) % 2 ? PAL.floorDim : PAL.floorDimAlt);
    ctx.fillRect(x, y, geo.cell + 0.5, geo.cell + 0.5);
    if (c.deco > 0.72) {
      ctx.fillStyle = seen ? 'rgba(255,243,214,0.10)' : 'rgba(147,165,216,0.08)';
      ctx.beginPath();
      ctx.arc(x + geo.cell * (0.25 + c.deco * 0.5), y + geo.cell * (0.7 - c.deco * 0.3), Math.max(1.4, geo.cell * 0.045), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Chalk marks the keeper dropped to remember a junction.
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = Math.max(2, geo.cell * 0.07);
  ctx.lineCap = 'round';
  for (const m of g.chalk) {
    const p = cellCenter(geo, m.x, m.y), s = geo.cell * 0.2;
    ctx.beginPath();
    ctx.moveTo(p.x - s, p.y - s); ctx.lineTo(p.x + s, p.y + s);
    ctx.moveTo(p.x + s, p.y - s); ctx.lineTo(p.x - s, p.y + s);
    ctx.stroke();
  }
  // Dotted route while click-to-walk is guiding the keeper.
  if (g.walkPath && g.walkPath.length > 1) {
    ctx.fillStyle = 'rgba(255,201,77,0.75)';
    for (let i = g.walkAt; i < g.walkPath.length; i++) {
      const p = cellCenter(geo, g.walkPath[i].x, g.walkPath[i].y);
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(2, geo.cell * 0.07), 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawWalls(ctx, g, geo) {
  const { maze } = g.world;
  const t = Math.max(5, geo.cell * 0.22);
  ctx.lineCap = 'round';
  const segment = (x1, y1, x2, y2, seen) => {
    ctx.strokeStyle = PAL.wallEdge;
    ctx.lineWidth = t + 3;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    const grad = ctx.createLinearGradient(x1, y1, x2, y2);
    grad.addColorStop(0, seen ? PAL.wallTop : '#1d4a55');
    grad.addColorStop(1, seen ? PAL.wallFace : '#16333d');
    ctx.strokeStyle = grad;
    ctx.lineWidth = t;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.strokeStyle = seen ? 'rgba(87,185,138,0.55)' : 'rgba(87,185,138,0.18)';
    ctx.lineWidth = Math.max(1.6, t * 0.28);
    ctx.beginPath(); ctx.moveTo(x1, y1 - t * 0.22); ctx.lineTo(x2, y2 - t * 0.22); ctx.stroke();
  };
  for (const c of maze.cells) {
    const x = geo.x + c.x * geo.cell, y = geo.y + c.y * geo.cell;
    const seen = g.explored.has(c.y * maze.cols + c.x);
    if (c.walls.n) segment(x, y, x + geo.cell, y, seen);
    if (c.walls.w) segment(x, y, x, y + geo.cell, seen);
    if (c.x === maze.cols - 1 && c.walls.e) segment(x + geo.cell, y, x + geo.cell, y + geo.cell, seen);
    if (c.y === maze.rows - 1 && c.walls.s) segment(x, y + geo.cell, x + geo.cell, y + geo.cell, seen);
  }
}

function glow(ctx, x, y, r, color, alpha) {
  const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
  grad.addColorStop(0, color.replace('A', String(alpha)));
  grad.addColorStop(1, color.replace('A', '0'));
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
}

function drawExit(ctx, g, geo, now) {
  const p = cellCenter(geo, g.world.exit.x, g.world.exit.y);
  const s = geo.cell;
  const pulse = 0.75 + Math.sin(now / 320) * 0.25;
  glow(ctx, p.x, p.y, s * 1.7, 'rgba(255,201,77,A)', 0.5 * pulse);
  // A beacon of light so the way out is worth finding from anywhere.
  const beam = ctx.createLinearGradient(p.x, p.y - s * 2.4, p.x, p.y);
  beam.addColorStop(0, 'rgba(255,201,77,0)');
  beam.addColorStop(1, `rgba(255,201,77,${0.28 * pulse})`);
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(p.x - s * 0.1, p.y - s * 2.4); ctx.lineTo(p.x + s * 0.1, p.y - s * 2.4);
  ctx.lineTo(p.x + s * 0.34, p.y); ctx.lineTo(p.x - s * 0.34, p.y);
  ctx.closePath(); ctx.fill();
  // Arched golden door.
  ctx.fillStyle = '#8a5a12';
  rr(ctx, p.x - s * 0.34, p.y - s * 0.44, s * 0.68, s * 0.88, s * 0.3); ctx.fill();
  const doorGrad = ctx.createLinearGradient(p.x, p.y - s * 0.44, p.x, p.y + s * 0.44);
  doorGrad.addColorStop(0, '#ffe08a'); doorGrad.addColorStop(1, '#f5a623');
  ctx.fillStyle = doorGrad;
  rr(ctx, p.x - s * 0.27, p.y - s * 0.37, s * 0.54, s * 0.74, s * 0.24); ctx.fill();
  ctx.strokeStyle = 'rgba(122,72,0,0.7)'; ctx.lineWidth = Math.max(1.5, s * 0.045);
  ctx.beginPath(); ctx.moveTo(p.x, p.y - s * 0.34); ctx.lineTo(p.x, p.y + s * 0.34); ctx.stroke();
  if (!g.hasKey) {
    // Padlock until the golden key is found.
    ctx.strokeStyle = '#5b3a00'; ctx.lineWidth = Math.max(2.4, s * 0.09);
    ctx.beginPath(); ctx.arc(p.x, p.y - s * 0.05, s * 0.13, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = '#5b3a00';
    rr(ctx, p.x - s * 0.16, p.y - s * 0.05, s * 0.32, s * 0.28, s * 0.06); ctx.fill();
    ctx.fillStyle = PAL.gold;
    ctx.beginPath(); ctx.arc(p.x, p.y + s * 0.08, s * 0.045, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = '#fff7dd';
    ctx.beginPath(); ctx.arc(p.x + s * 0.13, p.y, s * 0.055, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = PAL.cream;
  ctx.font = `800 ${Math.max(10, s * 0.3)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  const labelX = Math.max(geo.x + s * 0.75, Math.min(geo.x + geo.w - s * 0.75, p.x));
  ctx.fillText('EXIT', labelX, g.world.exit.y === 0 ? p.y + s * 0.78 : p.y - s * 0.56);
}

function drawPickups(ctx, g, geo, now) {
  const s = geo.cell;
  for (const sh of g.world.shards) {
    if (sh.taken) continue;
    const p = cellCenter(geo, sh.x, sh.y);
    const bob = Math.sin(now / 380 + sh.phase) * s * 0.05;
    glow(ctx, p.x, p.y + bob, s * 0.55, 'rgba(255,157,60,A)', 0.55);
    ctx.fillStyle = PAL.amber;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - s * 0.2 + bob); ctx.lineTo(p.x + s * 0.13, p.y + bob);
    ctx.lineTo(p.x, p.y + s * 0.2 + bob); ctx.lineTo(p.x - s * 0.13, p.y + bob);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffe6b0';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - s * 0.2 + bob); ctx.lineTo(p.x + s * 0.13, p.y + bob); ctx.lineTo(p.x, p.y + bob);
    ctx.closePath(); ctx.fill();
  }
  for (const f of g.world.flasks) {
    if (f.taken) continue;
    const p = cellCenter(geo, f.x, f.y);
    glow(ctx, p.x, p.y, s * 0.5, 'rgba(57,208,196,A)', 0.5);
    ctx.fillStyle = '#0e7490';
    rr(ctx, p.x - s * 0.13, p.y - s * 0.08, s * 0.26, s * 0.32, s * 0.09); ctx.fill();
    ctx.fillStyle = PAL.teal;
    rr(ctx, p.x - s * 0.1, p.y + s * 0.02, s * 0.2, s * 0.18, s * 0.06); ctx.fill();
    ctx.fillStyle = '#a16207';
    ctx.fillRect(p.x - s * 0.06, p.y - s * 0.22, s * 0.12, s * 0.15);
  }
  for (const f of g.world.flares) {
    if (f.taken) continue;
    const p = cellCenter(geo, f.x, f.y);
    glow(ctx, p.x, p.y, s * 0.5, 'rgba(255,107,107,A)', 0.5);
    ctx.fillStyle = '#b91c1c';
    rr(ctx, p.x - s * 0.14, p.y - s * 0.16, s * 0.28, s * 0.38, s * 0.08); ctx.fill();
    ctx.fillStyle = '#fecaca';
    ctx.font = `900 ${Math.max(10, s * 0.3)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('!', p.x, p.y + s * 0.12);
  }
  if (!g.hasKey && !g.keyTaken) {
    const p = cellCenter(geo, g.world.key.x, g.world.key.y);
    const bob = Math.sin(now / 300) * s * 0.06;
    glow(ctx, p.x, p.y + bob, s * 0.8, 'rgba(255,201,77,A)', 0.75);
    ctx.strokeStyle = PAL.gold;
    ctx.lineWidth = Math.max(3, s * 0.1);
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(p.x - s * 0.14, p.y + bob, s * 0.15, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(p.x - s * 0.02, p.y + bob); ctx.lineTo(p.x + s * 0.3, p.y + bob);
    ctx.moveTo(p.x + s * 0.2, p.y + bob); ctx.lineTo(p.x + s * 0.2, p.y + s * 0.14 + bob);
    ctx.moveTo(p.x + s * 0.3, p.y + bob); ctx.lineTo(p.x + s * 0.3, p.y + s * 0.17 + bob);
    ctx.stroke();
  }
}

function drawWisps(ctx, g, geo, now) {
  const s = geo.cell;
  for (const w of g.world.wisps) {
    const x = geo.x + w.x * s, y = geo.y + w.y * s + Math.sin(now / 260 + w.phase) * s * 0.06;
    glow(ctx, x, y, s * 0.85, 'rgba(179,136,255,A)', w.stun > 0 ? 0.25 : 0.6);
    ctx.fillStyle = w.stun > 0 ? 'rgba(150,140,190,0.75)' : 'rgba(139,92,246,0.92)';
    ctx.beginPath();
    ctx.arc(x, y - s * 0.05, s * 0.24, Math.PI, 0);
    ctx.lineTo(x + s * 0.24, y + s * 0.22);
    for (let i = 0; i < 3; i++) {
      const wx = x + s * 0.24 - (i + 0.5) * s * 0.16;
      ctx.quadraticCurveTo(wx, y + s * 0.34, wx - s * 0.08, y + s * 0.22);
    }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(x - s * 0.09, y - s * 0.08, s * 0.055, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + s * 0.09, y - s * 0.08, s * 0.055, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2e1065';
    ctx.beginPath(); ctx.arc(x - s * 0.09, y - s * 0.07, s * 0.028, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + s * 0.09, y - s * 0.07, s * 0.028, 0, Math.PI * 2); ctx.fill();
  }
}

function drawKeeper(ctx, g, geo, now) {
  const s = geo.cell;
  const x = geo.x + g.player.x * s, y = geo.y + g.player.y * s;
  const flicker = 1 + Math.sin(now / 90) * 0.05 + Math.sin(now / 37) * 0.03;
  const lightR = s * (2.6 + g.oil / 100 * 1.6) * flicker * (g.flareTime > 0 ? 1.8 : 1);
  glow(ctx, x, y, lightR, 'rgba(255,180,84,A)', 0.34);
  if (g.invuln > 0 && ((now / 90) | 0) % 2 === 0) ctx.globalAlpha = 0.45;
  const bob = g.moving ? Math.abs(Math.sin(now / 110)) * s * 0.05 : 0;
  // Cloak
  ctx.fillStyle = '#0f766e';
  ctx.beginPath();
  ctx.moveTo(x, y - s * 0.34 - bob);
  ctx.quadraticCurveTo(x + s * 0.3, y - s * 0.1 - bob, x + s * 0.26, y + s * 0.3);
  ctx.quadraticCurveTo(x, y + s * 0.4, x - s * 0.26, y + s * 0.3);
  ctx.quadraticCurveTo(x - s * 0.3, y - s * 0.1 - bob, x, y - s * 0.34 - bob);
  ctx.fill();
  ctx.fillStyle = '#115e59';
  ctx.beginPath(); ctx.arc(x, y - s * 0.16 - bob, s * 0.21, 0, Math.PI * 2); ctx.fill();
  // Face
  ctx.fillStyle = '#ffd9b3';
  ctx.beginPath(); ctx.arc(x, y - s * 0.13 - bob, s * 0.145, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3b2f2f';
  const look = g.facing * s * 0.04;
  ctx.beginPath(); ctx.arc(x - s * 0.05 + look, y - s * 0.14 - bob, s * 0.022, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x + s * 0.05 + look, y - s * 0.14 - bob, s * 0.022, 0, Math.PI * 2); ctx.fill();
  // Scarf + lantern held out front
  ctx.fillStyle = PAL.amber;
  rr(ctx, x - s * 0.16, y + s * 0.0 - bob, s * 0.32, s * 0.1, s * 0.05); ctx.fill();
  const lx = x + g.facing * s * 0.34, ly = y + s * 0.12 - bob;
  glow(ctx, lx, ly, s * 0.6, 'rgba(255,201,77,A)', 0.85);
  ctx.strokeStyle = '#78350f'; ctx.lineWidth = Math.max(2, s * 0.05);
  ctx.beginPath(); ctx.moveTo(x + g.facing * s * 0.18, y + s * 0.05 - bob); ctx.lineTo(lx, ly - s * 0.14); ctx.stroke();
  ctx.fillStyle = '#92400e';
  rr(ctx, lx - s * 0.11, ly - s * 0.14, s * 0.22, s * 0.3, s * 0.04); ctx.fill();
  ctx.fillStyle = '#ffdf8e';
  rr(ctx, lx - s * 0.075, ly - s * 0.09, s * 0.15, s * 0.2, s * 0.03); ctx.fill();
  ctx.globalAlpha = 1;
}

function drawParticles(ctx, g, geo) {
  for (const p of g.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(geo.x + p.x * geo.cell, geo.y + p.y * geo.cell, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  for (const f of g.floaters) {
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
    ctx.fillStyle = f.color;
    ctx.font = '800 19px system-ui, sans-serif';
    ctx.fillText(f.text, geo.x + f.x * geo.cell, geo.y + f.y * geo.cell);
  }
  ctx.globalAlpha = 1;
}

export const BUTTONS = [
  { id: 'flare', label: 'Flare  [F]', x: 944, y: 596, w: 150, h: 44 },
  { id: 'chalk', label: 'Chalk  [C]', x: 1106, y: 596, w: 150, h: 44 },
  { id: 'pause', label: 'Pause  [P]', x: 944, y: 652, w: 150, h: 44 },
  { id: 'restart', label: 'Restart  [R]', x: 1106, y: 652, w: 150, h: 44 },
];
export const PLAY_BUTTON = { x: 440, y: 512, w: 400, h: 64 };
export const NEXT_BUTTON = { x: 440, y: 528, w: 400, h: 60 };

export function formatTime(sec) {
  const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function drawTopBar(ctx, g) {
  ctx.fillStyle = PAL.panel;
  rr(ctx, 24, 16, 1232, 56, 14); ctx.fill();
  ctx.strokeStyle = PAL.panelEdge; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = PAL.gold;
  ctx.font = '900 27px Georgia, serif';
  ctx.fillText('🏮 Lantern Maze', 44, 54);
  ctx.fillStyle = PAL.ink;
  ctx.font = '700 19px system-ui, sans-serif';
  ctx.fillText(`Level ${g.level} · ${g.worldName}`, 330, 53);
  ctx.textAlign = 'right';
  ctx.font = '800 24px system-ui, sans-serif';
  ctx.fillStyle = PAL.cream;
  ctx.fillText(`⏱ ${formatTime(g.time)}`, 900, 54);
  ctx.fillStyle = PAL.dim;
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText(`par ${formatTime(g.world.parSeconds)}`, 806, 54);
  ctx.fillStyle = PAL.gold;
  ctx.font = '900 24px system-ui, sans-serif';
  ctx.fillText(`Score ${g.score}`, 1236, 54);
}

function drawMinimap(ctx, g) {
  const { maze } = g.world;
  const x0 = VIEW.panelX, y0 = 84, w = VIEW.panelW, h = 238;
  ctx.fillStyle = PAL.panel;
  rr(ctx, x0, y0, w, h, 14); ctx.fill();
  ctx.strokeStyle = PAL.panelEdge; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = PAL.ink;
  ctx.font = '800 17px system-ui, sans-serif';
  ctx.textAlign = 'left';
  const pct = Math.round((g.explored.size / (maze.cols * maze.rows)) * 100);
  ctx.fillText(`🗺  Map — ${pct}% explored`, x0 + 16, y0 + 28);
  const cw = (w - 32) / maze.cols, ch = (h - 56) / maze.rows;
  const cell = Math.min(cw, ch);
  const ox = x0 + (w - cell * maze.cols) / 2, oy = y0 + 40 + (h - 56 - cell * maze.rows) / 2;
  for (const c of maze.cells) {
    const seen = g.explored.has(c.y * maze.cols + c.x);
    const x = ox + c.x * cell, y = oy + c.y * cell;
    ctx.fillStyle = seen ? '#2f6f5e' : '#1a2447';
    ctx.fillRect(x, y, cell - 0.5, cell - 0.5);
    if (seen) {
      ctx.strokeStyle = 'rgba(10,20,30,0.8)';
      ctx.lineWidth = Math.max(1, cell * 0.16);
      ctx.beginPath();
      if (c.walls.n) { ctx.moveTo(x, y); ctx.lineTo(x + cell, y); }
      if (c.walls.w) { ctx.moveTo(x, y); ctx.lineTo(x, y + cell); }
      if (c.walls.e) { ctx.moveTo(x + cell, y); ctx.lineTo(x + cell, y + cell); }
      if (c.walls.s) { ctx.moveTo(x, y + cell); ctx.lineTo(x + cell, y + cell); }
      ctx.stroke();
    }
  }
  const dot = (cx, cy, color, r) => {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(ox + (cx + 0.5) * cell, oy + (cy + 0.5) * cell, r, 0, Math.PI * 2); ctx.fill();
  };
  for (const m of g.chalk) dot(m.x, m.y, '#ffffff', Math.max(1.6, cell * 0.16));
  if (g.hasKey || g.explored.has(g.world.exit.y * maze.cols + g.world.exit.x) || g.flareTime > 0) {
    dot(g.world.exit.x, g.world.exit.y, PAL.gold, Math.max(3, cell * 0.34));
    ctx.fillStyle = PAL.gold;
    ctx.font = '800 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const exitLabelX = Math.max(ox + 16, Math.min(ox + cell * maze.cols - 16, ox + (g.world.exit.x + 0.5) * cell));
    const exitLabelY = g.world.exit.y === 0 ? oy + cell + 12 : oy + g.world.exit.y * cell - 3;
    ctx.fillText('EXIT', exitLabelX, exitLabelY);
  }
  if (!g.keyTaken && (g.explored.has(g.world.key.y * maze.cols + g.world.key.x) || g.flareTime > 0)) {
    dot(g.world.key.x, g.world.key.y, '#ffe08a', Math.max(2.4, cell * 0.26));
  }
  dot(Math.floor(g.player.x), Math.floor(g.player.y), '#ffffff', Math.max(3, cell * 0.3));
  dot(Math.floor(g.player.x), Math.floor(g.player.y), PAL.amber, Math.max(1.8, cell * 0.18));
}

function drawPanel(ctx, g, pointer) {
  drawMinimap(ctx, g);
  const x0 = VIEW.panelX, w = VIEW.panelW;
  ctx.fillStyle = PAL.panel;
  rr(ctx, x0, 334, w, 250, 14); ctx.fill();
  ctx.strokeStyle = PAL.panelEdge; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = 'left';
  // Lantern oil: the run's real clock. Wrong turns burn it.
  ctx.fillStyle = PAL.ink;
  ctx.font = '800 17px system-ui, sans-serif';
  ctx.fillText('🏮 Lantern oil', x0 + 16, 362);
  ctx.textAlign = 'right';
  ctx.fillStyle = g.oil < 25 ? PAL.red : PAL.gold;
  ctx.fillText(`${Math.ceil(g.oil)}%`, x0 + w - 16, 362);
  ctx.fillStyle = '#0a0f24';
  rr(ctx, x0 + 16, 372, w - 32, 20, 10); ctx.fill();
  const oilGrad = ctx.createLinearGradient(x0 + 16, 0, x0 + w - 16, 0);
  oilGrad.addColorStop(0, g.oil < 25 ? '#ef4444' : '#f59e0b');
  oilGrad.addColorStop(1, '#fde68a');
  ctx.fillStyle = oilGrad;
  if (g.oil > 0.5) { rr(ctx, x0 + 16, 372, (w - 32) * Math.min(1, g.oil / 100), 20, 10); ctx.fill(); }

  ctx.textAlign = 'left';
  ctx.font = '700 18px system-ui, sans-serif';
  const rows = [
    [`🔑 Golden key`, g.hasKey ? 'in hand ✓' : 'find it first'],
    [`◆ Ember shards`, `${g.shardsGot} / ${g.world.shards.length}`],
    [`👣 Steps counted`, `${g.steps}`],
    [`🧨 Flares · ✕ Chalk`, `${g.flares} · ${g.chalkLeft}`],
    [`👻 Wisps`, `${g.world.wisps.length} patrolling`],
  ];
  rows.forEach(([label, value], i) => {
    const y = 424 + i * 31;
    ctx.fillStyle = PAL.dim;
    ctx.fillText(label, x0 + 16, y);
    ctx.fillStyle = i === 0 && g.hasKey ? PAL.gold : PAL.cream;
    ctx.textAlign = 'right';
    ctx.fillText(value, x0 + w - 16, y);
    ctx.textAlign = 'left';
  });
  ctx.fillStyle = PAL.dim;
  ctx.font = '600 14.5px system-ui, sans-serif';
  ctx.fillText('WASD / arrows move · Shift sprint', x0 + 16, 566);
  ctx.fillText('Click a corridor to walk there', x0 + 16, 586 - 8);

  for (const b of BUTTONS) {
    const hover = pointer && pointer.x >= b.x && pointer.x <= b.x + b.w && pointer.y >= b.y && pointer.y <= b.y + b.h;
    const label = b.id === 'flare' ? `🧨 Flare ×${g.flares} [F]`
      : b.id === 'chalk' ? `✕ Chalk ×${g.chalkLeft} [C]`
      : b.id === 'pause' ? (g.mode === 'paused' ? '▶ Resume [P]' : '⏸ Pause [P]')
      : '↻ Restart [R]';
    ctx.fillStyle = hover ? '#24336b' : PAL.panel;
    rr(ctx, b.x, b.y, b.w, b.h, 12); ctx.fill();
    ctx.strokeStyle = hover ? PAL.gold : PAL.panelEdge; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = PAL.cream;
    ctx.font = '700 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, b.x + b.w / 2, b.y + 29);
  }
}

function overlayCard(ctx, title, lines, button, buttonLabel) {
  ctx.fillStyle = 'rgba(5,8,22,0.72)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.fillStyle = 'rgba(18,26,56,0.97)';
  rr(ctx, 300, 96, 680, 528, 24); ctx.fill();
  ctx.strokeStyle = PAL.gold; ctx.lineWidth = 3; ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = PAL.gold;
  ctx.font = '900 54px Georgia, serif';
  ctx.fillText(title, 640, 182);
  ctx.fillStyle = PAL.ink;
  ctx.font = '600 21px system-ui, sans-serif';
  lines.forEach((line, i) => ctx.fillText(line, 640, 238 + i * 36));
  if (button) {
    const grad = ctx.createLinearGradient(button.x, button.y, button.x, button.y + button.h);
    grad.addColorStop(0, '#fbbf24'); grad.addColorStop(1, '#f59e0b');
    ctx.fillStyle = grad;
    rr(ctx, button.x, button.y, button.w, button.h, 16); ctx.fill();
    ctx.fillStyle = '#451a03';
    ctx.font = '900 26px system-ui, sans-serif';
    ctx.fillText(buttonLabel, button.x + button.w / 2, button.y + button.h / 2 + 9);
  }
}

function drawOverlay(ctx, g) {
  if (g.mode === 'title') {
    overlayCard(ctx, '🏮 Lantern Maze', [
      'The garden sank, the hedges grew teeth, and only',
      'your lantern remembers the way out.',
      '🔑 Find the golden key — the EXIT door is locked.',
      '◆ Gather ember shards. 🧪 Oil flasks refill your lamp.',
      '👻 Wisps steal oil. Every wrong turn burns it too.',
      '🗺 Your map fills in as you explore. Beat the par time!',
      'WASD / arrows · Shift sprint · click a corridor to walk',
      'F flare lights the map · C chalk marks a junction',
    ], PLAY_BUTTON, '▶  Light the lantern');
  } else if (g.mode === 'paused') {
    overlayCard(ctx, '⏸ Paused', [
      `Level ${g.level} · ${g.worldName}`,
      `Time ${formatTime(g.time)} · Steps ${g.steps} · Score ${g.score}`,
      '',
      'Press P or click Resume to keep exploring.',
    ], PLAY_BUTTON, '▶  Resume');
  } else if (g.mode === 'complete') {
    overlayCard(ctx, '🎉 You found the way out!', [
      `Level ${g.level} cleared — ${g.worldName}`,
      '',
      `⏱ Time ${formatTime(g.time)}   (par ${formatTime(g.world.parSeconds)})`,
      `👣 Steps ${g.steps}      ◆ Shards ${g.shardsGot}/${g.world.shards.length}`,
      `🏮 Oil left ${Math.ceil(g.oil)}%      🗺 Map ${Math.round((g.explored.size / (g.world.maze.cols * g.world.maze.rows)) * 100)}% explored`,
      '',
      `⭐ Level score +${g.lastLevelScore}      Total ${g.score}`,
      'The next maze is bigger, darker, and hungrier…',
    ], NEXT_BUTTON, `▶  Level ${g.level + 1}`);
  } else if (g.mode === 'over') {
    overlayCard(ctx, '🌑 The lantern went out', [
      `Level ${g.level} · ${g.worldName}`,
      '',
      `⏱ Survived ${formatTime(g.time)} · 👣 ${g.steps} steps`,
      `◆ ${g.shardsGot} shards · Score ${g.score}`,
      '',
      'Oil flasks and shorter routes keep the flame alive.',
      'Chalk your junctions so a wrong turn costs less.',
    ], NEXT_BUTTON, '↻  Relight and retry');
  }
}

export function drawGame(ctx, g, now, pointer) {
  ctx.fillStyle = PAL.bg;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // Starfield garden backdrop
  ctx.fillStyle = 'rgba(147,165,216,0.5)';
  for (let i = 0; i < 70; i++) {
    const x = (i * 173) % VIEW.w, y = (i * 97) % VIEW.h;
    ctx.globalAlpha = 0.25 + ((i * 37) % 10) / 18;
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;

  const geo = mazeGeometry(g.world.maze);
  ctx.fillStyle = '#0d1730';
  rr(ctx, VIEW.mazeX - 6, VIEW.mazeY - 6, VIEW.mazeW + 12, VIEW.mazeH + 12, 18); ctx.fill();
  ctx.strokeStyle = PAL.panelEdge; ctx.lineWidth = 2; ctx.stroke();

  ctx.save();
  rr(ctx, geo.x - 4, geo.y - 4, geo.w + 8, geo.h + 8, 12);
  ctx.clip();
  drawFloor(ctx, g, geo);
  drawPickups(ctx, g, geo, now);
  drawWalls(ctx, g, geo);
  drawExit(ctx, g, geo, now);
  drawWisps(ctx, g, geo, now);
  drawKeeper(ctx, g, geo, now);
  // Night closes in beyond the lantern's reach (flare pushes it back).
  const px = geo.x + g.player.x * geo.cell, py = geo.y + g.player.y * geo.cell;
  const reach = geo.cell * (4.2 + g.oil / 100 * 2.2) * (g.flareTime > 0 ? 2.1 : 1);
  const night = ctx.createRadialGradient(px, py, reach * 0.45, px, py, reach * 1.25);
  night.addColorStop(0, 'rgba(4,6,18,0)');
  night.addColorStop(1, 'rgba(4,6,18,0.42)');
  ctx.fillStyle = night;
  ctx.fillRect(geo.x - 4, geo.y - 4, geo.w + 8, geo.h + 8);
  drawParticles(ctx, g, geo);
  ctx.restore();

  if (g.message && g.messageTime > 0) {
    ctx.font = '800 22px system-ui, sans-serif';
    const w = ctx.measureText(g.message).width + 44;
    ctx.fillStyle = 'rgba(10,15,36,0.88)';
    rr(ctx, VIEW.mazeX + (VIEW.mazeW - w) / 2, VIEW.mazeY + 14, w, 42, 21); ctx.fill();
    ctx.strokeStyle = PAL.gold; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = PAL.cream;
    ctx.textAlign = 'center';
    ctx.fillText(g.message, VIEW.mazeX + VIEW.mazeW / 2, VIEW.mazeY + 42);
  }

  drawTopBar(ctx, g);
  drawPanel(ctx, g, pointer);
  drawOverlay(ctx, g);
  return geo;
}
