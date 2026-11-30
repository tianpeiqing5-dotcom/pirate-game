// Keyboard and pointer input. Held keys steer and set the sails; one-shot presses (start,
// restart, pause, raise/lower sail, fire) are queued as bit flags and taken once by the loop,
// so a press between two frames is never lost and never counted twice. The mouse aims the
// cannons: moving it moves the aim point, clicking fires a broadside at it.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_FIRE = 4;
export const ACTION_SAIL_UP = 8;
export const ACTION_SAIL_DOWN = 16;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Enter']);
const FIRE = new Set(['Space']);
const PAUSE = new Set(['KeyP', 'Escape']);
const SAIL_UP = new Set(['ArrowUp', 'KeyW']);
const SAIL_DOWN = new Set(['ArrowDown', 'KeyS']);

/** `toField(clientX, clientY)` turns a pointer position into chart coordinates. */
export function createInput(target, toField) {
  let left = false;
  let right = false;
  let actions = 0;
  let aimX = 0;
  let aimY = 0;
  let aimSet = false;

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (FIRE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_FIRE;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (SAIL_UP.has(event.code)) {
      if (!event.repeat) actions |= ACTION_SAIL_UP;
    } else if (SAIL_DOWN.has(event.code)) {
      if (!event.repeat) actions |= ACTION_SAIL_DOWN;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    left = false;
    right = false;
  });
  target.addEventListener('pointermove', (event) => {
    const p = toField(event.clientX, event.clientY);
    aimX = p.x;
    aimY = p.y;
    aimSet = true;
  });
  target.addEventListener('pointerdown', (event) => {
    const p = toField(event.clientX, event.clientY);
    aimX = p.x;
    aimY = p.y;
    aimSet = true;
    actions |= ACTION_FIRE | ACTION_CONFIRM;
  });

  return {
    /** -1 for port, 1 for starboard, 0 for neither or both. */
    direction() {
      return (right ? 1 : 0) - (left ? 1 : 0);
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The mouse aim point in chart coordinates, and whether the mouse has aimed yet. */
    aim() {
      return { x: aimX, y: aimY, set: aimSet };
    },
  };
}
