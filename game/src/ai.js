// The Glacier skip: it reads the house, imagines candidate deliveries — draws,
// guards, freezes and take-outs — simulates each one with the real physics on a
// cloned sheet, and calls the shot whose resting position it likes best.

import {
  CENTER_Y, FAR_HOG_X, FGZ_PROTECTED_DELIVERIES, HACK_X, HOUSE, STONE_R,
  speedToCharge,
} from './config.js';
import { cloneStones, deliverStone, stepPhysics } from './physics.js';
import { bell } from './random.js';
import { countingStones, currentTeam, distanceToButton, stonesLeft } from './world.js';

/**
 * How good a resting position is for `team`. Counting stones dominate, then the
 * button, then guards that protect the shot stone, then keeping the house clean
 * of the other colour. The hammer end values a blank over giving up one.
 */
export function evaluatePosition(world, stones, team) {
  const probe = { ...world, stones };
  const { team: countingTeam, stones: counting } = countingStones(probe);
  let value = 0;
  if (countingTeam === team) value += counting.length * 100;
  if (countingTeam === 1 - team) value -= counting.length * 108;

  const mine = stones.filter((s) => !s.removed && s.team === team);
  const theirs = stones.filter((s) => !s.removed && s.team !== team);
  const myBest = mine.length ? Math.min(...mine.map(distanceToButton)) : 999;
  const theirBest = theirs.length ? Math.min(...theirs.map(distanceToButton)) : 999;
  value += Math.max(0, (HOUSE.r - myBest) / HOUSE.r) * 26;
  value -= Math.max(0, (HOUSE.r - theirBest) / HOUSE.r) * 30;
  if (myBest < 40) value += 14; // sitting on the button is its own reward

  for (const s of mine) {
    const d = distanceToButton(s);
    if (d <= HOUSE.r + STONE_R) value += 7;
    else if (s.x > FAR_HOG_X && s.x < HOUSE.x - 60 && Math.abs(s.y - CENTER_Y) < 130) {
      value += countingTeam === team ? 11 : 5; // a guard in front of our shot stone
    }
  }
  for (const s of theirs) {
    if (distanceToButton(s) <= HOUSE.r + STONE_R) value -= 6;
  }
  return value;
}

/** Simulate one candidate delivery on a clone; return the resting stones. */
function simulate(world, team, aimAngle, speed, spin) {
  const stones = cloneStones(world.stones.filter((s) => !s.removed));
  const stone = deliverStone(team, aimAngle, speed, spin);
  stones.push(stone);
  const dt = 1 / 45;
  for (let step = 0; step < 45 * 10; step++) {
    stepPhysics(stones, dt, world.ice, -1);
    if (!stones.some((s) => s.moving)) break;
  }
  // The hog-line rule applies in imagination too.
  if (!stone.removed && !stone.touched && stone.x + STONE_R < FAR_HOG_X) stone.removed = true;
  // So does the free guard zone: a candidate that would remove a protected
  // opponent guard is marked as the foul it is, and the skip avoids it.
  stone.fgzFoul = false;
  if (world.deliveryNumber < FGZ_PROTECTED_DELIVERIES) {
    const before = new Map(world.stones.filter((s) => !s.removed).map((s) => [s.id, s]));
    for (const s of stones) {
      const was = before.get(s.id);
      if (!was || s.team === team) continue;
      const wasGuard = was.x > FAR_HOG_X && was.x < HOUSE.x &&
        distanceToButton(was) > HOUSE.r + STONE_R;
      const stillGuard = !s.removed && s.x > FAR_HOG_X && s.x < HOUSE.x &&
        distanceToButton(s) > HOUSE.r + STONE_R;
      if (wasGuard && !stillGuard) stone.fgzFoul = true;
    }
  }
  return stones;
}

/** Angle and speed that would stop a stone near (tx, ty) on empty ice. */
function drawPlan(world, tx, ty, spin) {
  const dist = Math.hypot(tx - HACK_X, ty - CENTER_Y);
  const speed = Math.sqrt(2 * world.ice.friction * dist) * 1.005;
  // Aim wide of the target against the curl; the bend is roughly 62px at full turn.
  const curlOffset = spin * 62 * world.ice.curl;
  const aimY = ty - curlOffset;
  return { aimAngle: Math.atan2(aimY - CENTER_Y, tx - HACK_X), speed, spin };
}

/** Every shot the skip is willing to consider, named for the message line. */
export function candidateShots(world, team) {
  const shots = [];
  const theirs = world.stones.filter((s) => !s.removed && s.team !== team);
  const mine = world.stones.filter((s) => !s.removed && s.team === team);
  const { team: countingTeam } = countingStones(world);
  const lastStone = stonesLeft(world, team) === 1 && currentTeam(world) === team;

  // Draws: button, both sides of the four-foot, and behind a guard if we have one.
  const drawTargets = [
    [HOUSE.x, HOUSE.y, 'Draw to the button'],
    [HOUSE.x - 46, HOUSE.y - 52, 'Draw to the four-foot'],
    [HOUSE.x - 46, HOUSE.y + 52, 'Draw to the four-foot'],
    [HOUSE.x + 58, HOUSE.y, 'Draw behind cover'],
    [HOUSE.x - 96, HOUSE.y - 30, 'Draw to the top of the house'],
    [HOUSE.x - 96, HOUSE.y + 30, 'Draw to the top of the house'],
  ];
  for (const [tx, ty, label] of drawTargets) {
    for (const spin of [-1.25, 1.25]) shots.push({ ...drawPlan(world, tx, ty, spin), label });
  }

  // Guards: centre and corner, worth more when we are lying shot or hold hammer.
  if (countingTeam === team || world.hammer === team || mine.length === 0) {
    for (const gy of [CENTER_Y, CENTER_Y - 92, CENTER_Y + 92]) {
      for (const spin of [-1, 1]) {
        shots.push({ ...drawPlan(world, FAR_HOG_X + 66, gy, spin), label: 'Guard out front' });
      }
    }
  }

  // Take-outs and freezes on every rival stone that matters.
  for (const target of theirs) {
    const d = distanceToButton(target);
    if (d > HOUSE.r + 90 && target.x < FAR_HOG_X + 40) continue;
    for (const spin of [-1, 1]) {
      const plan = drawPlan(world, target.x, target.y, spin);
      shots.push({ ...plan, speed: plan.speed * 1.42, label: 'Take-out weight' });
      shots.push({ ...plan, speed: plan.speed * 1.18, label: 'Hit and roll' });
      shots.push({ ...drawPlan(world, target.x - STONE_R * 2 - 4, target.y, spin), label: 'Freeze onto it' });
    }
  }

  // With the last stone and nothing counting, a plain draw wins the end; make sure
  // the softest version of it is always on the list.
  if (lastStone) {
    shots.push({ ...drawPlan(world, HOUSE.x, HOUSE.y, 0.75), label: 'Draw for the end' });
    shots.push({ ...drawPlan(world, HOUSE.x, HOUSE.y, -0.75), label: 'Draw for the end' });
  }
  return shots;
}

/**
 * The skip's tactics board: every candidate shot simulated and ranked, so
 * the panel can show the top three calls with their expected swing. Pure
 * analysis — it reads the position and changes nothing.
 */
export function analyzeTactics(world, team) {
  const before = evaluatePosition(world, world.stones, team);
  const { team: beforeTeam, stones: beforeCounting } = countingStones(world);
  const beforeExpected = beforeTeam === team ? beforeCounting.length
    : beforeTeam === 1 - team ? -beforeCounting.length : 0;
  const ranked = [];
  for (const shot of candidateShots(world, team)) {
    const resting = simulate(world, team, shot.aimAngle, shot.speed, shot.spin);
    let value = evaluatePosition(world, resting, team) - before;
    const thrownStone = resting[resting.length - 1];
    if (thrownStone.removed) value -= 9;
    if (thrownStone.fgzFoul) value -= 500; // a foul is never the call
    const { team: countingTeam, stones: counting } = countingStones({ ...world, stones: resting });
    const lyingAfter = countingTeam === team ? counting.length
      : countingTeam === 1 - team ? -counting.length : 0;
    const expected = lyingAfter - beforeExpected; // score swing vs now
    ranked.push({ label: shot.label, value, expected, foul: Boolean(thrownStone.fgzFoul) });
  }
  ranked.sort((a, b) => b.value - a.value);
  const seen = new Set();
  const top = [];
  for (const entry of ranked) {
    if (seen.has(entry.label)) continue;
    seen.add(entry.label);
    top.push(entry);
    if (top.length >= 3) break;
  }
  return { team, top, considered: ranked.length };
}

/**
 * Choose Glacier's delivery. skill 0..1: club curlers miss by more. Returns
 * { aimAngle, charge, spin, label } ready for deliverPlanned.
 */
export function chooseAiShot(world, skill) {
  const team = currentTeam(world);
  const before = evaluatePosition(world, world.stones, team);
  let best = null;
  for (const shot of candidateShots(world, team)) {
    const resting = simulate(world, team, shot.aimAngle, shot.speed, shot.spin);
    let value = evaluatePosition(world, resting, team) - before;
    // A stone thrown away out the back is a small sin; a hogged stone a bigger one.
    const thrownStone = resting[resting.length - 1];
    if (thrownStone.removed) value -= 9;
    if (thrownStone.fgzFoul) value -= 500; // never foul the free guard zone
    value += world.next() * 2.2; // no two skips call the identical game
    if (!best || value > best.value) best = { ...shot, value };
  }
  const miss = 1 - skill;
  const aimAngle = best.aimAngle + bell(world.next) * 0.016 * miss;
  const speed = best.speed * (1 + bell(world.next) * 0.045 * miss);
  return {
    aimAngle,
    charge: speedToCharge(speed),
    spin: best.spin,
    label: best.label,
  };
}

/** Should the AI sweep its own running stone? Yes when it looks light. */
export function aiWantsSweep(world, stone) {
  if (!stone || !stone.moving) return false;
  const speed = Math.hypot(stone.vx, stone.vy);
  if (speed < 60 || stone.x > HOUSE.x + 40) return false;
  const stopX = stone.x + (speed * speed) / (2 * world.ice.friction) * Math.sign(stone.vx || 1);
  return stopX < HOUSE.x - 26 && stone.x > FAR_HOG_X - 260;
}
