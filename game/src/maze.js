// Maze generation for Lantern Maze: seeded, braided mazes with a key, a locked
// exit, ember shards, oil flasks and flare pots placed off the solution path.

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return function next() {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

export const DIRS = [
  { x: 0, y: -1, wall: 'n', opp: 's' },
  { x: 1, y: 0, wall: 'e', opp: 'w' },
  { x: 0, y: 1, wall: 's', opp: 'n' },
  { x: -1, y: 0, wall: 'w', opp: 'e' },
];

export function cellIndex(maze, x, y) { return y * maze.cols + x; }
export function inBounds(maze, x, y) { return x >= 0 && y >= 0 && x < maze.cols && y < maze.rows; }

export function openNeighbors(maze, x, y) {
  const cell = maze.cells[cellIndex(maze, x, y)];
  const out = [];
  for (const d of DIRS) {
    if (!cell.walls[d.wall] && inBounds(maze, x + d.x, y + d.y)) out.push({ x: x + d.x, y: y + d.y });
  }
  return out;
}

// Breadth-first distances + parent map from a start cell; used for placement,
// click-to-walk pathing and wisp patrols.
export function bfs(maze, sx, sy) {
  const dist = new Int32Array(maze.cols * maze.rows).fill(-1);
  const parent = new Int32Array(maze.cols * maze.rows).fill(-1);
  const queue = [cellIndex(maze, sx, sy)];
  dist[queue[0]] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    const cx = cur % maze.cols, cy = (cur / maze.cols) | 0;
    for (const n of openNeighbors(maze, cx, cy)) {
      const ni = cellIndex(maze, n.x, n.y);
      if (dist[ni] === -1) { dist[ni] = dist[cur] + 1; parent[ni] = cur; queue.push(ni); }
    }
  }
  return { dist, parent };
}

export function pathTo(maze, parent, tx, ty) {
  const path = [];
  let cur = cellIndex(maze, tx, ty);
  while (cur !== -1) { path.push({ x: cur % maze.cols, y: (cur / maze.cols) | 0 }); cur = parent[cur]; }
  return path.reverse();
}

function carveMaze(cols, rows, rng) {
  const cells = [];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    cells.push({ x, y, walls: { n: true, e: true, s: true, w: true }, seen: false, deco: rng() });
  }
  const maze = { cols, rows, cells };
  const stack = [cells[0]];
  cells[0].seen = true;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = DIRS.filter((d) => {
      const nx = cur.x + d.x, ny = cur.y + d.y;
      return inBounds(maze, nx, ny) && !cells[cellIndex(maze, nx, ny)].seen;
    });
    if (!options.length) { stack.pop(); continue; }
    const d = options[(rng() * options.length) | 0];
    const nxt = cells[cellIndex(maze, cur.x + d.x, cur.y + d.y)];
    cur.walls[d.wall] = false;
    nxt.walls[d.opp] = false;
    nxt.seen = true;
    stack.push(nxt);
  }
  return maze;
}

// Knock out some dead-end walls so routes loop: a wrong turn can be recovered,
// but it still burns lantern oil.
function braid(maze, rng, fraction) {
  for (const cell of maze.cells) {
    const open = DIRS.filter((d) => !cell.walls[d.wall]).length;
    if (open !== 1 || rng() > fraction) continue;
    const closed = DIRS.filter((d) => cell.walls[d.wall] && inBounds(maze, cell.x + d.x, cell.y + d.y));
    if (!closed.length) continue;
    const d = closed[(rng() * closed.length) | 0];
    cell.walls[d.wall] = false;
    maze.cells[cellIndex(maze, cell.x + d.x, cell.y + d.y)].walls[d.opp] = false;
  }
}

// One level of the descent. Later levels are bigger, darker and hungrier:
// more wisps patrol, the lantern drains faster, and the key hides deeper.
export function buildLevel(level, seed) {
  const rng = makeRng(seed * 2654435761 + level * 40503);
  const cols = Math.min(15 + level * 2, 31);
  const rows = Math.min(11 + level, 21);
  const maze = carveMaze(cols, rows, rng);
  braid(maze, rng, 0.45);

  const start = { x: 0, y: rows - 1 };
  const { dist, parent } = bfs(maze, start.x, start.y);

  // Exit: the farthest reachable cell from the start.
  let exit = start, best = -1;
  for (const c of maze.cells) {
    const d = dist[cellIndex(maze, c.x, c.y)];
    if (d > best) { best = d; exit = { x: c.x, y: c.y }; }
  }
  const solution = pathTo(maze, parent, exit.x, exit.y);
  const onSolution = new Set(solution.map((p) => cellIndex(maze, p.x, p.y)));

  // Key: a deep dead end (or deep cell) away from the solution, so the direct
  // route to the locked door is never enough on its own.
  const deadEnds = maze.cells.filter((c) =>
    DIRS.filter((d) => !c.walls[d.wall]).length === 1 &&
    !(c.x === start.x && c.y === start.y) && !(c.x === exit.x && c.y === exit.y));
  const keyPool = deadEnds.filter((c) => !onSolution.has(cellIndex(maze, c.x, c.y)));
  const pool = (keyPool.length ? keyPool : deadEnds)
    .sort((a, b) => dist[cellIndex(maze, b.x, b.y)] - dist[cellIndex(maze, a.x, a.y)]);
  const keyCell = pool[Math.min(pool.length - 1, (rng() * Math.max(1, pool.length / 3)) | 0)] || exit;
  const key = { x: keyCell.x, y: keyCell.y };

  const taken = new Set([cellIndex(maze, start.x, start.y), cellIndex(maze, exit.x, exit.y), cellIndex(maze, key.x, key.y)]);
  const scatter = (count, minDist) => {
    const spots = maze.cells.filter((c) =>
      !taken.has(cellIndex(maze, c.x, c.y)) && dist[cellIndex(maze, c.x, c.y)] >= minDist);
    const picked = [];
    for (let i = 0; i < count && spots.length; i++) {
      const at = (rng() * spots.length) | 0;
      const c = spots.splice(at, 1)[0];
      taken.add(cellIndex(maze, c.x, c.y));
      picked.push({ x: c.x, y: c.y, taken: false, phase: rng() * Math.PI * 2 });
    }
    return picked;
  };

  const shards = scatter(6 + level * 2, 3);
  const flasks = scatter(2 + ((level / 2) | 0), 5);
  const flares = scatter(2, 4);

  // Wisps patrol between two far-apart cells; from level 2 they also drift
  // toward a lantern they can see down a corridor.
  const wispCount = Math.min(1 + ((level - 1) / 1 | 0), 5);
  const wisps = [];
  for (let i = 0; i < wispCount; i++) {
    const a = maze.cells[(rng() * maze.cells.length) | 0];
    const fromA = bfs(maze, a.x, a.y);
    let b = a, far = -1;
    for (const c of maze.cells) {
      const d = fromA.dist[cellIndex(maze, c.x, c.y)];
      if (d > far) { far = d; b = c; }
    }
    wisps.push({
      x: a.x + 0.5, y: a.y + 0.5, home: { x: a.x, y: a.y }, far: { x: b.x, y: b.y },
      route: [], routeAt: 0, speed: 1.55 + level * 0.12, phase: rng() * Math.PI * 2, stun: 0,
    });
  }

  return {
    level, maze, start, exit, key, solution,
    shards, flasks, flares, wisps,
    parSeconds: Math.round(solution.length * 1.15 + 18),
    oilDrain: 0.62 + level * 0.09,
    seed,
  };
}

export function levelName(level) {
  const names = ['The Sunken Garden', 'Mosslight Hollow', 'The Drowned Arcade',
    'Emberwick Deep', 'The Clockwork Roots', 'Nightfall Vault'];
  return names[Math.min(level - 1, names.length - 1)] + (level > names.length ? ` ${level - names.length + 1}` : '');
}
