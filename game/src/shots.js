// Screenshot scenes behind ?shot=cover|aim|takeout|score. Each one builds a real
// match position and, where a stone is running, plays the real physics forward —
// brush trail, collision spray and all — so the frame is the game as it truly
// looks mid-delivery, and the same seed always gives the same picture.

import { analyzeTactics } from './ai.js';
import { chargeToSpeed } from './config.js';
import { createStone, deliverStone } from './physics.js';
import { createRandom } from './random.js';
import {
  PHASE_CHARGE, PHASE_END_BREAK, PHASE_ROLLING, createMatch, say, stepWorld,
} from './world.js';

function place(world, team, x, y, angle = 0) {
  const stone = createStone(team, x, y);
  stone.angle = angle;
  world.stones.push(stone);
  return stone;
}

function houseCrowd(world) {
  place(world, 1, 852, 352, 0.7);   // Glacier guard, top side
  place(world, 0, 884, 486, -0.4);  // Ember guard, bottom side
  place(world, 0, 1002, 398, 1.9);  // Ember shot stone, near the button
  place(world, 1, 1052, 458, 2.6);  // Glacier second shot
  place(world, 1, 946, 330, 0.2);   // Glacier at the top of the house
  place(world, 0, 958, 478, 3.4);   // Ember at the bottom of the house
  place(world, 1, 1096, 366, 1.2);  // Glacier back of the house
  place(world, 0, 1118, 470, 5.1);  // Ember back corner
}

/** Cover: early end, protected FGZ guards, Ember sweeping a draw home. */
function stageCover(world) {
  world.end = 3;
  world.scores = [2, 1];
  world.hammer = 0;
  world.thrown = [2, 2];
  world.deliveryNumber = 4; // five-rock rule still protecting the guards
  houseCrowd(world);
  const stone = deliverStone(0, -0.078, chargeToSpeed(0.30), 1);
  world.stones.push(stone);
  world.activeId = stone.id;
  world.phase = PHASE_ROLLING;
  world.charge = 0.30;
  let guard = 0;
  while (stone.x < 724 && stone.moving && guard++ < 600) {
    stepWorld(world, 1 / 60, { sweep: stone.x > 330 });
  }
  world.sweeping = true;
  world.tactics = analyzeTactics(world, 1);
  say(world, 'Ember sweeping the draw home — FGZ guards protected, lying one');
  return world;
}

/** Aiming: the dotted curl line, weight needle in the draw zone, turn set. */
function stageAim(world) {
  world.end = 2;
  world.scores = [1, 1];
  world.hammer = 1;
  world.thrown = [2, 2];
  place(world, 1, 1026, 420, 0.9);
  place(world, 0, 972, 462, 2.2);
  place(world, 1, 858, 392, 1.6);
  place(world, 0, 902, 502, 4.0);
  world.phase = PHASE_CHARGE;
  world.charge = 0.31;
  world.spin = 1.25;
  world.aimAngle = -0.088;
  world.deliveryNumber = 4;
  world.tactics = analyzeTactics(world, 0);
  say(world, 'Skip’s board ranks the calls — aim wide and let the turn bring it home');
  return world;
}

/** Take-out: contact just made, ice spray up, both stones running. */
function stageTakeout(world) {
  world.end = 4;
  world.scores = [4, 2];
  world.hammer = 0;
  world.thrown = [5, 5];
  place(world, 1, 1038, 402, 1.1);  // Glacier shot stone, about to leave
  place(world, 0, 986, 452, 2.8);
  place(world, 1, 860, 472, 0.4);
  place(world, 0, 1078, 486, 3.9);
  place(world, 1, 1112, 338, 5.4);
  const stone = createStone(0, 918, 386);
  stone.vx = 448;
  stone.vy = 34;
  stone.spin = 0.75;
  stone.moving = true;
  stone.delivered = true;
  world.stones.push(stone);
  world.activeId = stone.id;
  world.phase = PHASE_ROLLING;
  world.charge = 0.74;
  for (let i = 0; i < 26; i++) {
    world.brushTrail.push({ x: 560 + i * 14, y: 372 + i * 0.55, age: (26 - i) * 0.05, team: 0 });
  }
  // An older swept path from earlier in the end, still on the ice.
  for (let i = 0; i < 30; i++) {
    world.brushTrail.push({ x: 420 + i * 15, y: 520 - i * 1.4, age: 40 + (30 - i) * 0.05, team: 1 });
  }
  world.deliveryNumber = 10;
  for (let i = 0; i < 11; i++) stepWorld(world, 1 / 60, { sweep: false });
  world.tactics = analyzeTactics(world, 1);
  say(world, 'Takeout! Clean contact — measure shows who lies shot');
  return world;
}

/** End summary: counting stone ringed in gold, the table end by end. */
function stageScore(world) {
  world.end = 3;
  world.scores = [3, 2];
  world.hammer = 0;
  world.thrown = [6, 6];
  world.endScores = [
    { end: 1, team: 0, points: 2 },
    { end: 2, team: 1, points: 2 },
    { end: 3, team: 0, points: 1 },
  ];
  place(world, 0, 1010, 404, 1.4);
  place(world, 1, 1060, 452, 2.9);
  place(world, 0, 964, 470, 4.4);
  place(world, 1, 858, 386, 0.6);
  place(world, 0, 896, 500, 3.1);
  place(world, 1, 1104, 356, 5.6);
  world.phase = PHASE_END_BREAK;
  world.breakTimer = 999;
  world.deliveryNumber = 12;
  world.mode = 'challenge';
  world.challenge = { index: 0, name: 'SCORE TWO', goal: 'Score at least 2 with the hammer' };
  world.banner = {
    title: 'SCORE TWO — PASSED ★★★',
    lines: [
      { end: 1, ember: '2', glacier: '·' },
      { end: 2, ember: '·', glacier: '2' },
      { end: 3, ember: '1', glacier: '·' },
    ],
    footer: 'N next challenge · R retry · 1–3 pick a scenario',
  };
  say(world, 'Challenge passed — caliper confirms Ember lying shot');
  return world;
}

const SCENES = {
  cover: stageCover,
  aim: stageAim,
  takeout: stageTakeout,
  score: stageScore,
};

/** Build the named screenshot scene from a seed. */
export function stageShot(name, seed) {
  const world = createMatch(createRandom(seed), 'ai');
  const stage = SCENES[name] ?? stageCover;
  return stage(world);
}
