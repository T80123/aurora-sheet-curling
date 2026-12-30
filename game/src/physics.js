// Stone physics: sliding, curling, sweeping and collisions on the sheet.
// Pure functions over plain stone objects, so the AI can clone a position and
// simulate candidate deliveries with exactly the rules the real stones obey.

import {
  BACK_LINE_X, CENTER_Y, CURL_STRENGTH, HACK_X, REST_SPEED, RESTITUTION,
  SHEET, STONE_R, SWEEP_CURL, SWEEP_FRICTION,
} from './config.js';

let nextStoneId = 1;

/** A stone at rest at (x, y) for a team, ready to be placed or delivered. */
export function createStone(team, x, y) {
  return {
    id: nextStoneId++,
    team,
    x, y,
    vx: 0, vy: 0,
    spin: 0,          // handle turn; positive curls right of travel
    angle: 0,         // handle orientation, for the renderer
    moving: false,
    delivered: false, // the stone currently being played
    touched: false,   // has made contact with another stone this delivery
    removed: false,
    fade: 1,
  };
}

/** A fresh delivery from the hack: aim angle, release speed and handle turn. */
export function deliverStone(team, aimAngle, speed, spin) {
  const stone = createStone(team, HACK_X, CENTER_Y);
  stone.vx = Math.cos(aimAngle) * speed;
  stone.vy = Math.sin(aimAngle) * speed;
  stone.spin = spin;
  stone.moving = true;
  stone.delivered = true;
  return stone;
}

/** A deep-enough copy of a stone list for simulation. */
export function cloneStones(stones) {
  return stones.map((s) => ({ ...s }));
}

export function stoneSpeed(stone) {
  return Math.hypot(stone.vx, stone.vy);
}

export function anyMoving(stones) {
  return stones.some((s) => !s.removed && s.moving);
}

/**
 * Advance every stone by dt seconds. `ice` is { friction, curl } for this end;
 * `sweepId` is the stone being swept (or -1). Returns collision events
 * [{ x, y, strength, a, b }] for sound and ice spray.
 */
export function stepPhysics(stones, dt, ice, sweepId) {
  const events = [];
  for (const s of stones) {
    if (s.removed || !s.moving) continue;
    const speed = stoneSpeed(s);
    if (speed <= REST_SPEED) {
      s.vx = 0; s.vy = 0; s.moving = false;
      continue;
    }
    const swept = s.id === sweepId;
    const ux = s.vx / speed;
    const uy = s.vy / speed;

    // Curl: a lateral pull that grows as the stone slows, the way a real stone
    // bends late. Sweeping straightens the line as well as lengthening it.
    const lateBend = 0.55 + Math.max(0, (300 - speed) / 300) * 1.15;
    const curlAccel = s.spin * CURL_STRENGTH * ice.curl * lateBend * (swept ? SWEEP_CURL : 1);
    s.vx += -uy * curlAccel * dt;
    s.vy += ux * curlAccel * dt;

    // Friction: constant deceleration along travel, halved under the brush.
    const decel = ice.friction * (swept ? SWEEP_FRICTION : 1);
    const newSpeed = Math.max(0, speed - decel * dt);
    const scale = speed > 0 ? newSpeed / speed : 0;
    s.vx *= scale;
    s.vy *= scale;

    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.angle += s.spin * dt * (0.4 + speed / 260);
    s.spin *= Math.pow(0.94, dt); // the turn slowly bleeds away
    if (newSpeed <= REST_SPEED) {
      s.vx = 0; s.vy = 0; s.moving = false;
    }
  }

  // Collisions: equal masses, near-elastic, with a whisper of tangential drag and
  // spin handed from the striker to the stone it meets.
  for (let i = 0; i < stones.length; i++) {
    const a = stones[i];
    if (a.removed) continue;
    for (let j = i + 1; j < stones.length; j++) {
      const b = stones[j];
      if (b.removed) continue;
      if (!a.moving && !b.moving) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minDist = STONE_R * 2;
      if (dist >= minDist || dist === 0) continue;
      const nx = dx / dist;
      const ny = dy / dist;
      // Separate the overlap so stones never sit inside each other.
      const push = (minDist - dist) / 2 + 0.01;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
      const relNormal = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (relNormal < 0) {
        const impulse = (-(1 + RESTITUTION) * relNormal) / 2;
        a.vx -= impulse * nx; a.vy -= impulse * ny;
        b.vx += impulse * nx; b.vy += impulse * ny;
        // Tangential drag: a glancing hit drags both stones a little sideways.
        const tx = -ny;
        const ty = nx;
        const relTangent = (b.vx - a.vx) * tx + (b.vy - a.vy) * ty;
        a.vx += relTangent * 0.04 * tx; a.vy += relTangent * 0.04 * ty;
        b.vx -= relTangent * 0.04 * tx; b.vy -= relTangent * 0.04 * ty;
        const handed = (a.moving ? a.spin : b.spin) * 0.35;
        if (!b.moving) b.spin = handed;
        if (!a.moving) a.spin = handed;
        a.moving = stoneSpeed(a) > REST_SPEED;
        b.moving = stoneSpeed(b) > REST_SPEED;
        a.touched = true;
        b.touched = true;
        events.push({
          x: (a.x + b.x) / 2, y: (a.y + b.y) / 2,
          strength: Math.min(1, -relNormal / 420),
          a: a.id, b: b.id,
        });
      }
    }
  }

  // Out of play: past the back line, or fully across a sideline.
  for (const s of stones) {
    if (s.removed) continue;
    if (s.x - STONE_R > BACK_LINE_X || s.y < SHEET.y0 - STONE_R * 0.4 || s.y > SHEET.y1 + STONE_R * 0.4) {
      s.removed = true;
      s.moving = false;
      s.vx = 0; s.vy = 0;
      events.push({ x: s.x, y: s.y, strength: 0, out: s.id });
    }
  }
  return events;
}

/**
 * The dotted line the player aims with: where this delivery would run on empty ice,
 * sampled every few steps. An honest guide, not a promise — sweeping, contact and
 * this end's ice still have their say.
 */
export function predictedPath(aimAngle, speed, spin, ice) {
  const ghost = deliverStone(0, aimAngle, speed, spin);
  const stones = [ghost];
  const points = [{ x: ghost.x, y: ghost.y }];
  const dt = 1 / 60;
  for (let step = 0; step < 60 * 9 && ghost.moving && !ghost.removed; step++) {
    stepPhysics(stones, dt, ice, -1);
    if (step % 7 === 0) points.push({ x: ghost.x, y: ghost.y });
  }
  points.push({ x: ghost.x, y: ghost.y });
  return points;
}
