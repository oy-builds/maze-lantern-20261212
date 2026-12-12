// Keyboard + mouse input. Keys move the lantern keeper; the mouse can click
// any corridor to walk there, click HUD buttons, or drag to steer.

export const keys = new Set();
export const pointer = { x: 0, y: 0, down: false, clicked: null };

const MOVE_KEYS = ['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'];

export function installInput(canvas, onAction) {
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (MOVE_KEYS.includes(k) || k === ' ') e.preventDefault();
    if (!e.repeat) onAction(k);
    keys.add(k);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => keys.clear());

  const toCanvas = (e) => {
    const r = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - r.left) * (canvas.width / r.width),
      y: (e.clientY - r.top) * (canvas.height / r.height),
    };
  };
  canvas.addEventListener('pointermove', (e) => {
    const p = toCanvas(e); pointer.x = p.x; pointer.y = p.y;
  });
  canvas.addEventListener('pointerdown', (e) => {
    const p = toCanvas(e);
    pointer.x = p.x; pointer.y = p.y; pointer.down = true;
    pointer.clicked = p;
  });
  window.addEventListener('pointerup', () => { pointer.down = false; });
}

export function moveVector() {
  let x = 0, y = 0;
  if (keys.has('arrowleft') || keys.has('a')) x -= 1;
  if (keys.has('arrowright') || keys.has('d')) x += 1;
  if (keys.has('arrowup') || keys.has('w')) y -= 1;
  if (keys.has('arrowdown') || keys.has('s')) y += 1;
  if (x && y) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
  return { x, y, sprint: keys.has('shift') };
}

export function takeClick() {
  const c = pointer.clicked;
  pointer.clicked = null;
  return c;
}

// While the pointer is held inside the maze, steer toward it: the mouse alone
// can play the whole game, which the click-to-walk path then refines.
export function dragVector(playerScreenX, playerScreenY) {
  if (!pointer.down) return null;
  const dx = pointer.x - playerScreenX;
  const dy = pointer.y - playerScreenY;
  const len = Math.hypot(dx, dy);
  if (len < 14) return null;
  return { x: dx / len, y: dy / len, sprint: len > 150 };
}
