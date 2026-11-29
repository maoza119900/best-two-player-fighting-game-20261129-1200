// Keyboard and pointer input for both players. Held keys give each fighter a steering
// intent; one-shot presses (attacks, jump, start, pause) are queued as bit flags and
// taken once by the loop, so a press between two frames is never lost or counted twice.
//
// P1 — Ember: A/D move, W jump, S block, F jab, G kick, H special.
// P2 — Boulder: ←/→ move, ↑ jump, ↓ block, "," jab, "." kick, "/" special.
// Space / click starts and rematches. P pauses.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

export const ACT_JAB = 1;
export const ACT_KICK = 2;
export const ACT_SPECIAL = 4;
export const ACT_JUMP = 8;

const P1 = {
  left: new Set(['KeyA']),
  right: new Set(['KeyD']),
  jump: new Set(['KeyW']),
  block: new Set(['KeyS']),
  jab: new Set(['KeyF']),
  kick: new Set(['KeyG']),
  special: new Set(['KeyH']),
};

const P2 = {
  left: new Set(['ArrowLeft']),
  right: new Set(['ArrowRight']),
  jump: new Set(['ArrowUp']),
  block: new Set(['ArrowDown']),
  jab: new Set(['Comma']),
  kick: new Set(['Period']),
  special: new Set(['Slash']),
};

const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

function bindKeys(map, keys, onDown, onUp) {
  const held = { left: false, right: false, block: false };
  const press = { jab: false, kick: false, special: false, jump: false };
  function classify(code) {
    if (map.left.has(code)) return 'left';
    if (map.right.has(code)) return 'right';
    if (map.block.has(code)) return 'block';
    if (map.jab.has(code)) return 'jab';
    if (map.kick.has(code)) return 'kick';
    if (map.special.has(code)) return 'special';
    if (map.jump.has(code)) return 'jump';
    return null;
  }
  window.addEventListener('keydown', (event) => {
    const kind = classify(event.code);
    if (kind === null) return;
    event.preventDefault();
    if (kind === 'left') held.left = true;
    else if (kind === 'right') held.right = true;
    else if (kind === 'block') held.block = true;
    else if (!event.repeat) press[kind] = true;
    if (onDown) onDown(kind);
  });
  window.addEventListener('keyup', (event) => {
    const kind = classify(event.code);
    if (kind === null) return;
    if (kind === 'left') held.left = false;
    else if (kind === 'right') held.right = false;
    else if (kind === 'block') held.block = false;
    if (onUp) onUp(kind);
  });
  window.addEventListener('blur', () => {
    held.left = false;
    held.right = false;
    held.block = false;
  });
  return { held, press };
}

export function createInput(target) {
  let actions = 0;
  const p1 = bindKeys(P1);
  const p2 = bindKeys(P2);

  window.addEventListener('keydown', (event) => {
    if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
      event.preventDefault();
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
      event.preventDefault();
    }
  });
  target.addEventListener('pointerdown', () => {
    actions |= ACTION_CONFIRM;
  });

  function intent(player) {
    const held = player.held;
    const press = player.press;
    // One-shot presses are consumed here, so a jab pressed between two frames
    // fires exactly once, on the next step.
    const out = {
      move: (held.right ? 1 : 0) - (held.left ? 1 : 0),
      block: held.block,
      jab: press.jab,
      kick: press.kick,
      special: press.special,
      jump: press.jump,
    };
    press.jab = false;
    press.kick = false;
    press.special = false;
    press.jump = false;
    return out;
  }

  return {
    /** This frame's intent for each fighter: move -1/0/1, block held, one-shot attacks. */
    intents() {
      return [intent(p1), intent(p2)];
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
