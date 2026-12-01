// EMBERFALL — input.js
// One job: turn keyboard and mouse events into a plain state object the
// game loop reads. No game logic lives here.

export function createInput(canvas) {
  const keys = new Set();
  const mouse = { x: 0, y: 0, worldX: 0, worldY: 0, down: false, clicked: false };
  const pressed = new Set(); // keys hit since the last consume (edge-triggered)

  const keyName = (e) => {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    return k === ' ' ? 'space' : k;
  };

  const onKeyDown = (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    const k = keyName(e);
    if (!keys.has(k)) pressed.add(k);
    keys.add(k);
  };
  const onKeyUp = (e) => keys.delete(keyName(e));
  const onBlur = () => { keys.clear(); mouse.down = false; };

  const updateMouse = (e) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = e.clientX - rect.left;
    mouse.y = e.clientY - rect.top;
  };
  const onMouseMove = (e) => updateMouse(e);
  const onMouseDown = (e) => { updateMouse(e); mouse.down = true; mouse.clicked = true; };
  const onMouseUp = () => { mouse.down = false; };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);

  return {
    keys,
    mouse,
    pressed,
    /** Movement vector from WASD / arrows, normalised. */
    moveVector() {
      let x = 0;
      let y = 0;
      if (keys.has('a') || keys.has('ArrowLeft')) x -= 1;
      if (keys.has('d') || keys.has('ArrowRight')) x += 1;
      if (keys.has('w') || keys.has('ArrowUp')) y -= 1;
      if (keys.has('s') || keys.has('ArrowDown')) y += 1;
      if (x !== 0 && y !== 0) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
      return { x, y };
    },
    /** True once for a key pressed since the last call. */
    wasPressed(k) {
      if (pressed.has(k)) { pressed.delete(k); return true; }
      return false;
    },
    /** True once for a mouse click since the last call. */
    wasClicked() {
      if (mouse.clicked) { mouse.clicked = false; return true; }
      return false;
    },
    endFrame() {
      pressed.clear();
      mouse.clicked = false;
    },
  };
}
