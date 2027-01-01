// Keyboard and mouse, translated into curling intentions: aim, turn, hold for
// weight, sweep. One-shot presses are queued so a fast tap is never lost.

import { CENTER_Y, HACK_X, VIEW_H, VIEW_W } from './config.js';

export const ACTION_CONFIRM = 1;   // Space / click: charge, release, skip, rematch
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_MUTE = 8;
export const ACTION_HELP = 16;
export const ACTION_FAST = 32;
export const ACTION_MODE = 64;
export const ACTION_MEASURE = 128;   // C: caliper on/off
export const ACTION_TACTICS = 256;   // V: skip's tactics board on/off
export const ACTION_NEXT = 512;      // N: next scenario challenge
export const ACTION_SCENARIO = 1024; // 1–3: pick a scenario (index in scenarioPick)

export function createInput(canvas) {
  const held = new Set();
  let queued = 0;
  let scenarioPick = -1;
  const mouse = { x: VIEW_W * 0.72, y: CENTER_Y, down: false, seen: false };

  function toView(event) {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / VIEW_W, rect.height / VIEW_H);
    const ox = (rect.width - VIEW_W * scale) / 2;
    const oy = (rect.height - VIEW_H * scale) / 2;
    mouse.x = (event.clientX - rect.left - ox) / scale;
    mouse.y = (event.clientY - rect.top - oy) / scale;
    mouse.seen = true;
  }

  canvas.addEventListener('pointermove', toView);
  canvas.addEventListener('pointerdown', (event) => {
    toView(event);
    mouse.down = true;
    queued |= ACTION_CONFIRM;
    canvas.setPointerCapture?.(event.pointerId);
  });
  canvas.addEventListener('pointerup', () => { mouse.down = false; });
  canvas.addEventListener('pointercancel', () => { mouse.down = false; });

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    held.add(key);
    if (key === ' ' || key === 'enter') { queued |= ACTION_CONFIRM; event.preventDefault(); }
    if (key === 'p' || key === 'escape') queued |= ACTION_PAUSE;
    if (key === 'r') queued |= ACTION_RESTART;
    if (key === 'm') queued |= ACTION_MUTE;
    if (key === 'h') queued |= ACTION_HELP;
    if (key === 'f') queued |= ACTION_FAST;
    if (key === 't') queued |= ACTION_MODE;
    if (key === 'c') queued |= ACTION_MEASURE;
    if (key === 'v') queued |= ACTION_TACTICS;
    if (key === 'n') queued |= ACTION_NEXT;
    if (key === '1' || key === '2' || key === '3') {
      scenarioPick = Number(key) - 1;
      queued |= ACTION_SCENARIO;
    }
    if (key.startsWith('arrow')) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => held.delete(event.key.toLowerCase()));
  window.addEventListener('blur', () => { held.clear(); mouse.down = false; });

  return {
    mouse,
    /** Angle from the hack to the mouse: where the player is pointing the shot. */
    aimFromMouse() {
      return Math.atan2(mouse.y - CENTER_Y, Math.max(60, mouse.x - HACK_X));
    },
    /** Fine aim from the arrow keys, -1 / 0 / 1. */
    aimTrim() {
      return (held.has('arrowdown') || held.has('s') ? 1 : 0) -
        (held.has('arrowup') || held.has('w') ? 1 : 0);
    },
    /** Turn changes from Q/E, as a signed step count for this frame. */
    turnStep() {
      return (held.has('e') || held.has('arrowright') ? 1 : 0) -
        (held.has('q') || held.has('arrowleft') ? 1 : 0);
    },
    /** Holding Space, B or the mouse button: charge before release, sweep after. */
    holding() {
      return mouse.down || held.has(' ') || held.has('b');
    },
    /** One-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const actions = queued;
      queued = 0;
      return actions;
    },
    /** Scenario index chosen with 1–3 since the last call, or -1. */
    takeScenarioPick() {
      const pick = scenarioPick;
      scenarioPick = -1;
      return pick;
    },
  };
}
