// The match: ends, turns, hammer, scoring and the life of one delivery.
// Rendering and input live elsewhere; this file only knows the rules of curling.

import {
  AIM_LIMIT, CENTER_Y, CHARGE_SECONDS, CM_PER_PX, ENDS, FAR_HOG_X,
  FGZ_PROTECTED_DELIVERIES, HOUSE, ICE_FRICTION, ICE_FRICTION_SPREAD,
  SPIN_LIMIT, STONE_R, STONES_PER_END, SWEEP_DRAIN, SWEEP_REGEN,
  chargeToSpeed,
} from './config.js';
import { anyMoving, createStone, deliverStone, stepPhysics } from './physics.js';
import { range } from './random.js';

export const PHASE_AIM = 'aim';
export const PHASE_CHARGE = 'charge';
export const PHASE_ROLLING = 'rolling';
export const PHASE_END_BREAK = 'end-break';
export const PHASE_MATCH_OVER = 'match-over';

/** A new match. mode is 'ai' (you are Ember) or '2p' (both teams by hand). */
export function createMatch(next, mode) {
  const world = {
    next,
    mode,
    phase: PHASE_AIM,
    end: 1,
    extraEnd: false,
    scores: [0, 0],
    endScores: [],        // [{ end, team, points }] for the score table; team -1 = blank
    hammer: 0,            // team with last stone this end
    thrown: [0, 0],
    stones: [],
    activeId: -1,
    aimAngle: 0,
    spin: 1,
    charge: 0,
    chargeDir: 1,
    sweeping: false,
    sweepHeat: 100,
    ice: { friction: ICE_FRICTION, curl: 1 },
    brushTrail: [],       // [{ x, y, age }] the glossy swept path behind the stone
    particles: [],        // ice spray and sparkle, purely decorative
    message: '',
    messageAge: 99,
    banner: null,         // { title, lines[] } for end and match summaries
    breakTimer: 0,
    events: [],           // drained by main for sound: hit / out / score / deliver
    winner: -1,
    shotClock: 0,
    measure: true,        // the caliper: button distances for the nearest stones
    tactics: null,        // the skip's board: top candidate shots, from ai.js
    tacticsKey: '',       // position fingerprint the board was computed for
    preDelivery: null,    // stone snapshot before this delivery (FGZ ruling)
    deliveryNumber: 0,    // stones delivered so far this end, for the FGZ rule
    challenge: null,      // { index, name, goal } in scenario mode
    shotLog: [],          // one line per settled delivery, newest last
  };
  if (mode === 'challenge') startChallenge(world, 0);
  else startEnd(world, 0);
  return world;
}

/**
 * The three scenario challenges: a set position, two stones each to play, and
 * a stated goal. Glacier throws first, you hold the hammer and the last word.
 * Keys 1–3 pick a scenario, N moves to the next, R retries the same one.
 */
export const CHALLENGES = [
  {
    name: 'SCORE TWO',
    goal: 'Score at least 2 with the hammer',
    end: 6, scores: [4, 4],
    stones: [
      [0, 1006, 396], [1, 1044, 448], [0, 858, 382], [1, 902, 500],
      [1, 1098, 372], [0, 1120, 472],
    ],
    check: (world, result) => result.team === 0 && result.points >= 2,
  },
  {
    name: 'HIT AND STAY',
    goal: 'Remove Glacier’s shot stone and score',
    end: 4, scores: [2, 3],
    stones: [
      [1, 1014, 410], [0, 972, 466], [1, 862, 386], [0, 1106, 452],
      [1, 1078, 348],
    ],
    check: (world, result) => result.team === 0 && result.points >= 1 &&
      !world.stones.some((s) => !s.removed && s.team === 1 &&
        distanceToButton(s) <= HOUSE.r + STONE_R && s.x < HOUSE.x + 30),
  },
  {
    name: 'DRAW THE BUTTON',
    goal: 'Finish with your stone nearest the button',
    end: 5, scores: [3, 3],
    stones: [
      [1, 1032, 438], [1, 868, 402], [0, 906, 496], [1, 1108, 470],
      [0, 958, 344],
    ],
    check: (world, result) => {
      const mine = world.stones.filter((s) => !s.removed && s.team === 0);
      const best = mine.length ? Math.min(...mine.map(distanceToButton)) : 999;
      return result.team === 0 && best <= 52;
    },
  },
];

/** Set up scenario `index`: preset stones, four thrown each, you to finish. */
export function startChallenge(world, index) {
  const scenario = CHALLENGES[((index % CHALLENGES.length) + CHALLENGES.length) % CHALLENGES.length];
  world.challenge = { index: CHALLENGES.indexOf(scenario), name: scenario.name, goal: scenario.goal };
  world.end = scenario.end;
  world.extraEnd = false;
  world.scores = [...scenario.scores];
  world.endScores = [];
  world.winner = -1;
  startEnd(world, 0); // hammer to Ember; clears the sheet, then we dress it
  world.thrown = [4, 4];
  world.deliveryNumber = 8;
  for (const [team, x, y] of scenario.stones) {
    const stone = createStone(team, x, y);
    stone.angle = (x * 7 + y * 3) % 6.28;
    world.stones.push(stone);
  }
  world.tactics = null;
  world.tacticsKey = '';
  say(world, `Challenge ${world.challenge.index + 1}: ${scenario.name} — ${scenario.goal}.`);
}

/** Clear the sheet and set up an end; the hammer team throws last. */
export function startEnd(world, hammer) {
  world.hammer = hammer;
  world.stones = [];
  world.thrown = [0, 0];
  world.activeId = -1;
  world.brushTrail = [];
  world.particles = [];
  world.banner = null;
  world.deliveryNumber = 0;
  world.preDelivery = null;
  world.tactics = null;
  world.tacticsKey = '';
  world.phase = PHASE_AIM;
  world.ice = {
    friction: ICE_FRICTION + range(world.next, -ICE_FRICTION_SPREAD, ICE_FRICTION_SPREAD),
    curl: range(world.next, 0.9, 1.12),
  };
  resetAim(world);
  say(world, `End ${world.end}${world.extraEnd ? ' — extra end' : ''}. ${hammer === 0 ? 'Ember' : 'Glacier'} has the hammer.`);
}

/** Whose delivery it is: the team without hammer leads, then they alternate. */
export function currentTeam(world) {
  const total = world.thrown[0] + world.thrown[1];
  const leader = 1 - world.hammer;
  return total % 2 === 0 ? leader : world.hammer;
}

export function stonesLeft(world, team) {
  return STONES_PER_END - world.thrown[team];
}

export function isAiTurn(world) {
  return (world.mode === 'ai' || world.mode === 'challenge') &&
    currentTeam(world) === 1 &&
    (world.phase === PHASE_AIM || world.phase === PHASE_CHARGE);
}

/**
 * Is this stone a guard protected by the five-rock free guard zone? It rests
 * between the far hog line and the tee line, outside the house, and fewer
 * than five stones have been delivered this end.
 */
export function isProtectedGuard(world, stone) {
  return !stone.removed &&
    world.deliveryNumber < FGZ_PROTECTED_DELIVERIES &&
    stone.x > FAR_HOG_X && stone.x < HOUSE.x &&
    distanceToButton(stone) > HOUSE.r + STONE_R;
}

/** Every protected guard on the sheet right now, for the renderer and AI. */
export function protectedGuards(world) {
  return world.stones.filter((s) => isProtectedGuard(world, s));
}

/**
 * The caliper: the nearest stones to the button with real distances, so a
 * close end is measured, not argued. Distances read in centimetres of ice.
 */
export function measureStones(world, limit = 4) {
  return world.stones
    .filter((s) => !s.removed && distanceToButton(s) <= HOUSE.r + STONE_R)
    .map((s) => ({ stone: s, team: s.team, px: distanceToButton(s), cm: distanceToButton(s) * CM_PER_PX }))
    .sort((a, b) => a.px - b.px)
    .slice(0, limit);
}

function resetAim(world) {
  // Aim a touch wide of the button, against the curl, the way a skip would call it.
  world.aimAngle = world.spin > 0 ? -0.065 : 0.065;
  world.charge = 0;
  world.chargeDir = 1;
  world.sweepHeat = Math.min(100, world.sweepHeat + 40);
}

export function say(world, text) {
  world.message = text;
  world.messageAge = 0;
}

/** Point the delivery: angle from the hack, clamped to the sheet. */
export function setAim(world, angle) {
  world.aimAngle = Math.max(-AIM_LIMIT, Math.min(AIM_LIMIT, angle));
}

export function setSpin(world, spin) {
  world.spin = Math.max(-SPIN_LIMIT, Math.min(SPIN_LIMIT, spin));
}

/** The player (or AI) starts holding for weight. */
export function beginCharge(world) {
  if (world.phase !== PHASE_AIM) return;
  world.phase = PHASE_CHARGE;
  world.charge = 0;
  world.chargeDir = 1;
}

/** Release: the stone leaves the hack with the charged weight. */
export function releaseDelivery(world) {
  if (world.phase !== PHASE_CHARGE) return null;
  const team = currentTeam(world);
  // Snapshot the sheet before the delivery: if a protected free guard is
  // removed, the FGZ ruling restores every stone to exactly this position.
  world.preDelivery = world.stones.map((s) => ({ id: s.id, x: s.x, y: s.y, removed: s.removed }));
  world.deliveryNumber++;
  const stone = deliverStone(team, world.aimAngle, chargeToSpeed(world.charge), world.spin);
  world.stones.push(stone);
  world.thrown[team]++;
  world.activeId = stone.id;
  world.phase = PHASE_ROLLING;
  world.sweeping = false;
  // The brush trail is not wiped between stones: swept paths stay on the ice
  // for the whole end, a visible record of every line that was swept.
  world.events.push({ type: 'deliver', team });
  return stone;
}

/** Deliver with an exact plan (the AI's chosen shot), through the same charge path. */
export function deliverPlanned(world, aimAngle, charge, spin) {
  setAim(world, aimAngle);
  setSpin(world, spin);
  beginCharge(world);
  world.charge = charge;
  return releaseDelivery(world);
}

export function activeStone(world) {
  return world.stones.find((s) => s.id === world.activeId) ?? null;
}

/** Distance from a stone's centre to the button. */
export function distanceToButton(stone) {
  return Math.hypot(stone.x - HOUSE.x, stone.y - HOUSE.y);
}

/** Stones that count right now: in the house, nearer than the other team's best. */
export function countingStones(world) {
  const inHouse = world.stones.filter(
    (s) => !s.removed && distanceToButton(s) <= HOUSE.r + STONE_R,
  );
  if (inHouse.length === 0) return { team: -1, stones: [] };
  const sorted = [...inHouse].sort((a, b) => distanceToButton(a) - distanceToButton(b));
  const team = sorted[0].team;
  const stones = [];
  for (const s of sorted) {
    if (s.team !== team) break;
    stones.push(s);
  }
  return { team, stones };
}

/** Score a finished end: nearest team counts its stones inside the rival's best. */
export function scoreEnd(world) {
  const { team, stones } = countingStones(world);
  return { team, points: stones.length, stones };
}

/**
 * Advance the match by dt. `input` is { sweep: boolean } — the only live control
 * while a stone runs. Fixed substeps keep collisions honest at any frame rate.
 */
export function stepWorld(world, dt, input) {
  world.messageAge += dt;
  world.shotClock += dt;
  ageEffects(world, dt);

  if (world.phase === PHASE_CHARGE) {
    world.charge += (world.chargeDir * dt) / CHARGE_SECONDS;
    if (world.charge >= 1) { world.charge = 1; world.chargeDir = -1; }
    if (world.charge <= 0 && world.chargeDir < 0) { world.charge = 0; world.chargeDir = 1; }
    return;
  }

  if (world.phase === PHASE_END_BREAK) {
    world.breakTimer -= dt;
    if (world.breakTimer <= 0) advanceAfterBreak(world);
    return;
  }

  if (world.phase !== PHASE_ROLLING) {
    world.sweepHeat = Math.min(100, world.sweepHeat + SWEEP_REGEN * dt);
    return;
  }

  const active = activeStone(world);
  const wantSweep = Boolean(input.sweep) && active && active.moving && !active.removed;
  world.sweeping = wantSweep && world.sweepHeat > 0;
  if (world.sweeping) {
    world.sweepHeat = Math.max(0, world.sweepHeat - SWEEP_DRAIN * dt);
    world.brushTrail.push({ x: active.x, y: active.y, age: 0, team: active.team });
    if (world.brushTrail.length > 2400) world.brushTrail.shift();
    spray(world, active.x, active.y, 2, 46);
  } else {
    world.sweepHeat = Math.min(100, world.sweepHeat + SWEEP_REGEN * dt);
  }

  const substeps = Math.max(1, Math.round(dt / (1 / 240)));
  const subDt = dt / substeps;
  for (let i = 0; i < substeps; i++) {
    const events = stepPhysics(world.stones, subDt, world.ice, world.sweeping ? world.activeId : -1);
    for (const e of events) {
      if (e.out !== undefined) {
        world.events.push({ type: 'out', x: e.x, y: e.y });
      } else if (e.strength > 0.02) {
        world.events.push({ type: 'hit', strength: e.strength, x: e.x, y: e.y });
        spray(world, e.x, e.y, Math.round(6 + e.strength * 16), 90 + e.strength * 130);
        const struck = world.stones.filter((s) => (s.id === e.a || s.id === e.b) && s.id !== world.activeId);
        if (e.strength > 0.45 && struck.some((s) => s.team !== (active ? active.team : -1))) {
          say(world, 'Takeout! Clean contact.');
        }
      }
    }
  }

  if (!anyMoving(world.stones)) settleDelivery(world);
}

/** All stones at rest: apply the hog-line rule, then next turn or score the end. */
function settleDelivery(world) {
  const active = activeStone(world);
  world.sweeping = false;

  // Five-rock free guard zone: before the sixth delivery, removing an
  // opponent guard from the zone is a foul — the delivered stone is taken
  // off and every other stone is restored to where it lay.
  if (active && world.preDelivery && world.deliveryNumber <= FGZ_PROTECTED_DELIVERIES) {
    const fouled = world.preDelivery.some((before) => {
      const stone = world.stones.find((s) => s.id === before.id);
      if (!stone || stone.team === active.team || before.removed) return false;
      const wasGuard = before.x > FAR_HOG_X && before.x < HOUSE.x &&
        Math.hypot(before.x - HOUSE.x, before.y - HOUSE.y) > HOUSE.r + STONE_R;
      if (!wasGuard) return false;
      const stillGuard = !stone.removed && stone.x > FAR_HOG_X && stone.x < HOUSE.x &&
        distanceToButton(stone) > HOUSE.r + STONE_R;
      return !stillGuard;
    });
    if (fouled) {
      for (const before of world.preDelivery) {
        const stone = world.stones.find((s) => s.id === before.id);
        if (stone) { stone.x = before.x; stone.y = before.y; stone.removed = before.removed; stone.vx = 0; stone.vy = 0; stone.moving = false; }
      }
      active.removed = true;
      active.delivered = false;
      say(world, 'FGZ foul — protected guard removed. Stones restored, delivery taken off.');
      world.events.push({ type: 'fgz-foul', team: active.team });
      world.shotLog.push(`FGZ foul by ${active.team === 0 ? 'Ember' : 'Glacier'} — guard restored`);
      world.preDelivery = null;
      world.activeId = -1;
      const doneAfterFoul = world.thrown[0] >= STONES_PER_END && world.thrown[1] >= STONES_PER_END;
      if (!doneAfterFoul) {
        world.phase = PHASE_AIM;
        resetAim(world);
        world.tactics = null;
        world.tacticsKey = '';
      } else {
        finishEnd(world);
      }
      return;
    }
  }
  world.preDelivery = null;

  if (active && !active.removed) {
    active.delivered = false;
    // A stone that stops short of the far hog line without touching another is
    // burned and removed, exactly as the rule book has it.
    if (!active.touched && active.x + STONE_R < FAR_HOG_X) {
      active.removed = true;
      say(world, 'Hogged — short of the hog line, stone removed.');
      world.events.push({ type: 'hogged' });
    }
  }
  world.activeId = -1;
  world.tactics = null;
  world.tacticsKey = '';
  if (active) {
    const zone = active.removed ? 'out of play' : houseZone(active);
    const dist = active.removed ? '' : `, ${(distanceToButton(active) * CM_PER_PX).toFixed(0)} cm from button`;
    world.shotLog.push(`${active.team === 0 ? 'Ember' : 'Glacier'} stone ${world.thrown[active.team]}: ${zone}${dist}`);
    if (world.shotLog.length > 24) world.shotLog.shift();
  }

  const done = world.thrown[0] >= STONES_PER_END && world.thrown[1] >= STONES_PER_END;
  if (!done) {
    world.phase = PHASE_AIM;
    resetAim(world);
    const { team, stones } = countingStones(world);
    if (team >= 0 && world.messageAge > 0.1) {
      say(world, `${team === 0 ? 'Ember' : 'Glacier'} lying ${stones.length}. ` +
        `${currentTeam(world) === 0 ? 'Ember' : 'Glacier'} to throw.`);
    }
    return;
  }
  finishEnd(world);
}

/** Score the end, hand the hammer over, and show the summary. */
function finishEnd(world) {
  const { team, points } = scoreEnd(world);
  if (team >= 0) world.scores[team] += points;
  world.endScores.push({ end: world.end, team, points });

  if (world.mode === 'challenge' && world.challenge) {
    const scenario = CHALLENGES[world.challenge.index];
    const passed = scenario.check(world, { team, points });
    const stars = passed ? (points >= 2 ? 3 : 2) : (team === 0 ? 1 : 0);
    world.phase = PHASE_MATCH_OVER;
    world.winner = passed ? 0 : 1;
    world.banner = {
      title: `${scenario.name} — ${passed ? 'PASSED' : 'NOT THIS TIME'} ${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`,
      lines: endTableLines(world),
      footer: 'N next challenge · R retry · 1–3 pick a scenario',
    };
    say(world, passed ? `Challenge passed: ${scenario.goal}.` : `Challenge missed: ${scenario.goal}.`);
    world.events.push({ type: 'win', team: passed ? 0 : 1 });
    return;
  }

  const matchDone = world.end >= ENDS && world.scores[0] !== world.scores[1];
  const tiedAtEnd = world.end >= ENDS && world.scores[0] === world.scores[1];

  if (matchDone) {
    world.winner = world.scores[0] > world.scores[1] ? 0 : 1;
    world.phase = PHASE_MATCH_OVER;
    world.banner = {
      title: `${world.winner === 0 ? 'EMBER' : 'GLACIER'} WINS ${world.scores[world.winner]}–${world.scores[1 - world.winner]}`,
      lines: endTableLines(world),
      footer: 'Press R or click for a rematch',
    };
    world.events.push({ type: 'win', team: world.winner });
    return;
  }

  // Hammer: the team that did not score takes it; a blank end keeps it where it is.
  const nextHammer = team === -1 ? world.hammer : 1 - team;
  world.phase = PHASE_END_BREAK;
  world.breakTimer = 4.2;
  world.nextHammer = nextHammer;
  world.banner = {
    title: team === -1
      ? `END ${world.end} — BLANK`
      : `END ${world.end} — ${team === 0 ? 'EMBER' : 'GLACIER'} SCORES ${points}`,
    lines: endTableLines(world),
    footer: tiedAtEnd
      ? 'Tied — one extra end decides it'
      : `${nextHammer === 0 ? 'Ember' : 'Glacier'} has the hammer next end`,
  };
  world.events.push({ type: 'score', team, points });
}

function advanceAfterBreak(world) {
  if (world.end >= ENDS && world.scores[0] === world.scores[1]) {
    world.extraEnd = true;
  }
  world.end++;
  startEnd(world, world.nextHammer ?? world.hammer);
}

/** Skip the end summary (click or Space). */
export function skipBreak(world) {
  if (world.phase === PHASE_END_BREAK) advanceAfterBreak(world);
}

function endTableLines(world) {
  return world.endScores.map((row) => ({
    end: row.end,
    ember: row.team === 0 ? String(row.points) : '·',
    glacier: row.team === 1 ? String(row.points) : '·',
  }));
}

function ageEffects(world, dt) {
  for (const p of world.brushTrail) p.age += dt;
  // Swept paths stay for the whole end (the renderer fades them slowly);
  // only a new end clears the ice.
  for (const p of world.particles) {
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= Math.pow(0.12, dt);
    p.vy *= Math.pow(0.12, dt);
  }
  world.particles = world.particles.filter((p) => p.age < p.life);
  for (const s of world.stones) {
    if (s.removed && s.fade > 0) s.fade = Math.max(0, s.fade - dt * 1.6);
  }
}

/** A puff of ice crystals at (x, y). */
export function spray(world, x, y, count, power) {
  for (let i = 0; i < count; i++) {
    const angle = world.next() * Math.PI * 2;
    const speed = power * (0.25 + world.next() * 0.75);
    world.particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      age: 0,
      life: 0.35 + world.next() * 0.55,
      size: 1 + world.next() * 2.4,
    });
  }
  if (world.particles.length > 520) {
    world.particles.splice(0, world.particles.length - 520);
  }
}

/** Where a stone sits relative to the house, for messages and the AI. */
export function houseZone(stone) {
  const d = distanceToButton(stone);
  if (d <= 34) return 'on the button';
  if (d <= HOUSE.r) return 'in the house';
  if (stone.x < HOUSE.x - HOUSE.r && Math.abs(stone.y - CENTER_Y) < 120) return 'guarding';
  return 'out of the house';
}
