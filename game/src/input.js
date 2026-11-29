// Keyboard and mouse, read fresh every frame. The game listens on the window so clicks on
// the canvas and keys anywhere on the page both count; the canvas itself never takes focus.

export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_CRAFT = 'craft';
export const ACTION_MUTE = 'mute';
export const ACTION_RESTART = 'restart';

const KEY_ACTIONS = {
  Enter: ACTION_CONFIRM,
  ' ': ACTION_CONFIRM,
  Escape: ACTION_PAUSE,
  p: ACTION_PAUSE,
  P: ACTION_PAUSE,
  c: ACTION_CRAFT,
  C: ACTION_CRAFT,
  m: ACTION_MUTE,
  M: ACTION_MUTE,
  r: ACTION_RESTART,
  R: ACTION_RESTART,
};

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    /** Actions pressed since the last frame was read. */
    pressed: new Set(),
    /** Single-press keys (quick-use, interact) pressed since the last frame was read. */
    pressedKeys: new Set(),
    mouseX: 0,
    mouseY: 0,
    mouseWorldX: 0,
    mouseWorldY: 0,
    /** Clicks since the last frame was read: {x, y, button}. Screen space. */
    clicks: [],
    /** True while the left button is held. */
    mouseDown: false,
  };

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    input.keys.add(event.key);
    input.pressedKeys.add(event.key);
    const action = KEY_ACTIONS[event.key];
    if (action) input.pressed.add(action);
    if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.key);
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
    input.mouseDown = false;
  });
  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = (event.clientX - rect.left) * (canvas.width / rect.width);
    input.mouseY = (event.clientY - rect.top) * (canvas.height / rect.height);
  });
  canvas.addEventListener('mousedown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * (canvas.width / rect.width);
    const y = (event.clientY - rect.top) * (canvas.height / rect.height);
    // A click counts on its own: the pointer may not have moved over the canvas first.
    input.mouseX = x;
    input.mouseY = y;
    input.clicks.push({ x, y, button: event.button });
    if (event.button === 0) input.mouseDown = true;
    event.preventDefault();
  });
  window.addEventListener('mouseup', (event) => {
    if (event.button === 0) input.mouseDown = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  return input;
}

export function axis(input, negative, positive) {
  let value = 0;
  if (input.keys.has(negative)) value -= 1;
  if (input.keys.has(positive)) value += 1;
  return value;
}

/** True while a movement key is held. */
export function moveVector(input) {
  const x = axis(input, 'a', 'd') + axis(input, 'ArrowLeft', 'ArrowRight');
  const y = axis(input, 'w', 's') + axis(input, 'ArrowUp', 'ArrowDown');
  const length = Math.hypot(x, y);
  if (length === 0) return { x: 0, y: 0 };
  return { x: x / length, y: y / length };
}

export function isSprinting(input) {
  return input.keys.has('Shift');
}

export function takePressed(input, action) {
  if (!input.pressed.has(action)) return false;
  input.pressed.delete(action);
  return true;
}

/** True once for a single key press, even a tap shorter than one frame. */
export function takePressedKey(input, key) {
  if (!input.pressedKeys.has(key)) return false;
  input.pressedKeys.delete(key);
  return true;
}

/**
 * Clear the per-frame action queue after the frame has read it. Clicks and single-press
 * keys are NOT cleared here: a simulation step consumes them, and a frame that runs no
 * step must leave them for the next frame, so a fast tap is never lost.
 */
export function endFrame(input) {
  input.pressed.clear();
}
