// Ember Clash — one-keyboard input for two players.
// Player 1: A/D move, W jump, S block, F light, G heavy, H special.
// Player 2: arrows move/jump/block, comma light, period heavy, slash special.
export const P1_KEYS = {
  left: 'KeyA',
  right: 'KeyD',
  jump: 'KeyW',
  block: 'KeyS',
  light: 'KeyF',
  heavy: 'KeyG',
  special: 'KeyH',
};

export const P2_KEYS = {
  left: 'ArrowLeft',
  right: 'ArrowRight',
  jump: 'ArrowUp',
  block: 'ArrowDown',
  light: 'Comma',
  heavy: 'Period',
  special: 'Slash',
};

const HANDLED_CODES = new Set([
  ...Object.values(P1_KEYS),
  ...Object.values(P2_KEYS),
  'Enter', 'KeyR', 'KeyM', 'Space',
]);

export function createInput() {
  const held = new Set();
  const pressed = [];
  const listeners = { keydown: null, keyup: null, click: null };
  const state = {
    held,
    pressed,
    onKey: null,
    onClick: null,
    attach() {
      listeners.keydown = (event) => {
        if (HANDLED_CODES.has(event.code)) event.preventDefault();
        if (!event.repeat) {
          held.add(event.code);
          pressed.push(event.code);
        }
        if (state.onKey) state.onKey(event.code);
      };
      listeners.keyup = (event) => {
        held.delete(event.code);
      };
      listeners.click = () => {
        if (state.onClick) state.onClick();
      };
      window.addEventListener('keydown', listeners.keydown);
      window.addEventListener('keyup', listeners.keyup);
      window.addEventListener('click', listeners.click);
    },
    detach() {
      window.removeEventListener('keydown', listeners.keydown);
      window.removeEventListener('keyup', listeners.keyup);
      window.removeEventListener('click', listeners.click);
    },
  };
  return state;
}

// Horizontal axis for one player: -1 left, 0 still, +1 right.
export function moveAxis(input, mapping) {
  const left = input.held.has(mapping.left) ? 1 : 0;
  const right = input.held.has(mapping.right) ? 1 : 0;
  return right - left;
}

// True when the key was pressed since the last frame; consumes it.
export function wasPressed(input, code) {
  const at = input.pressed.indexOf(code);
  if (at < 0) return false;
  input.pressed.splice(at, 1);
  return true;
}

export function drainPressed(input) {
  input.pressed.length = 0;
}
