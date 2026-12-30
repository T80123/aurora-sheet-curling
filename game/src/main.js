// Boot and the one loop: input becomes intentions, the world advances in fixed
// steps, the renderer paints. Screens are title and play, with pause and help
// over the top; Glacier's deliveries are planned by ai.js and swept by its skip.
//
// ?seed=N fixes the ice and the AI. ?shot=cover|aim|takeout|score (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.

import { aiWantsSweep, chooseAiShot } from './ai.js';
import { createAudio } from './audio.js';
import { TITLE_BUTTONS } from './config.js';
import {
  ACTION_CONFIRM, ACTION_FAST, ACTION_HELP, ACTION_MODE, ACTION_MUTE,
  ACTION_PAUSE, ACTION_RESTART, createInput,
} from './input.js';
import { createRandom } from './random.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';
import {
  PHASE_AIM, PHASE_CHARGE, PHASE_END_BREAK, PHASE_MATCH_OVER, PHASE_ROLLING,
  activeStone, beginCharge, createMatch, deliverPlanned, isAiTurn,
  releaseDelivery, setAim, setSpin, skipBreak, stepWorld,
} from './world.js';

const STEP = 1 / 60;
const AI_SKILL = 0.72;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);

function runShot(name) {
  const world = stageShot(name, seed);
  const ui = { screen: 'play', paused: false, help: false, fast: false, time: 1.25, mouse: null };
  let painted = 0;
  function paint() {
    renderer.draw(world, ui);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  const audio = createAudio();
  let mode = 'ai';
  let world = stageShot('cover', seed); // a living sheet behind the title card
  const ui = { screen: 'title', paused: false, help: false, fast: false, time: 0, mouse: input.mouse };
  let accumulator = 0;
  let last = performance.now();
  let lastMouse = { x: -1, y: -1 };
  let chargingByHand = false;
  let chargeStartedAt = 0;
  let sweepArmed = false;
  let aiPlan = null;
  let aiTimer = 0;
  let announced = '';

  function startMatch(nextMode) {
    mode = nextMode;
    world = createMatch(createRandom(seed ^ (Date.now() & 0xffff)), mode);
    ui.screen = 'play';
    ui.paused = false;
    aiPlan = null;
    aiTimer = 0;
    chargingByHand = false;
    announce(mode === 'ai' ? 'Match started. You are Ember.' : 'Two-player match started.');
  }

  function announce(text) {
    status.textContent = text;
  }

  function humanTurn() {
    return ui.screen === 'play' && !isAiTurn(world);
  }

  function handleActions(actions) {
    if (actions & ACTION_MUTE) announce(audio.toggleMute() ? 'Sound off.' : 'Sound on.');
    if (actions & ACTION_HELP) ui.help = !ui.help;
    if (actions & ACTION_FAST) ui.fast = !ui.fast;
    if (actions & ACTION_PAUSE && ui.screen === 'play') ui.paused = !ui.paused;
    if (actions & ACTION_RESTART && ui.screen === 'play') startMatch(mode);
    if (actions & ACTION_MODE && ui.screen === 'play') startMatch(mode === 'ai' ? '2p' : 'ai');
    if (!(actions & ACTION_CONFIRM)) return;
    audio.unlock();
    if (ui.help) { ui.help = false; return; }
    if (ui.screen === 'title') {
      const button = TITLE_BUTTONS.find((b) =>
        input.mouse.x >= b.x && input.mouse.x <= b.x + b.w &&
        input.mouse.y >= b.y && input.mouse.y <= b.y + b.h);
      startMatch(button ? button.id : 'ai');
      return;
    }
    if (ui.paused) return;
    if (world.phase === PHASE_END_BREAK) { skipBreak(world); return; }
    if (world.phase === PHASE_MATCH_OVER) { startMatch(mode); return; }
    if (world.phase === PHASE_AIM && humanTurn()) {
      beginCharge(world);
      chargingByHand = true;
      chargeStartedAt = performance.now();
    }
  }

  function updateHandControls(dt) {
    if (!humanTurn() || ui.paused) return;
    if (world.phase === PHASE_AIM || world.phase === PHASE_CHARGE) {
      const moved = Math.abs(input.mouse.x - lastMouse.x) + Math.abs(input.mouse.y - lastMouse.y) > 1.5;
      if (moved && input.mouse.seen) setAim(world, input.aimFromMouse());
      const trim = input.aimTrim();
      if (trim !== 0) setAim(world, world.aimAngle + trim * dt * 0.16);
      const turn = input.turnStep();
      if (turn !== 0) setSpin(world, world.spin + turn * dt * 1.7);
    }
    if (chargingByHand && world.phase === PHASE_CHARGE && !input.holding() &&
        performance.now() - chargeStartedAt > 140) {
      releaseDelivery(world);
      chargingByHand = false;
      sweepArmed = false;
    }
  }

  function updateAi(dt) {
    if (ui.screen !== 'play' || ui.paused || !isAiTurn(world)) {
      if (world.phase !== PHASE_AIM) { aiPlan = null; aiTimer = 0; }
      return;
    }
    aiTimer += dt;
    if (!aiPlan && aiTimer > 0.55) {
      aiPlan = chooseAiShot(world, AI_SKILL);
      world.message = `Glacier's skip calls it: ${aiPlan.label.toLowerCase()}`;
      world.messageAge = 0;
    }
    if (aiPlan) {
      // Glide the aim and turn onto the called shot, then deliver it.
      const glide = Math.min(1, dt * 5);
      setAim(world, world.aimAngle + (aiPlan.aimAngle - world.aimAngle) * glide);
      setSpin(world, world.spin + (aiPlan.spin - world.spin) * glide);
      if (aiTimer > 1.35) {
        deliverPlanned(world, aiPlan.aimAngle, aiPlan.charge, aiPlan.spin);
        aiPlan = null;
        aiTimer = 0;
        sweepArmed = false;
      }
    }
  }

  function sweepInput() {
    if (world.phase !== PHASE_ROLLING) return false;
    const stone = activeStone(world);
    if (!stone) return false;
    if (world.mode === 'ai' && stone.team === 1) return aiWantsSweep(world, stone);
    if (!input.holding()) sweepArmed = true;
    return sweepArmed && input.holding();
  }

  function drainEvents() {
    for (const event of world.events.splice(0)) {
      if (event.type === 'hit') audio.clack(event.strength);
      if (event.type === 'score') audio.chime(event.team === 0 || mode === '2p');
      if (event.type === 'win') audio.chime(event.team === 0 || mode === '2p');
    }
    if (world.message && world.message !== announced) {
      announced = world.message;
      announce(world.message);
    }
    const stone = activeStone(world);
    const speed = stone && stone.moving ? Math.hypot(stone.vx, stone.vy) : 0;
    audio.setRumble(speed / 720);
    audio.setSwish(world.sweeping);
  }

  function frame(now) {
    const frameDt = Math.min(0.25, (now - last) / 1000);
    last = now;
    ui.time += frameDt;
    handleActions(input.takeActions());
    updateHandControls(frameDt);
    updateAi(frameDt);
    lastMouse = { x: input.mouse.x, y: input.mouse.y };

    if (ui.screen === 'play' && !ui.paused && !ui.help) {
      accumulator += frameDt * (ui.fast && world.phase === PHASE_ROLLING ? 2.5 : 1);
      let steps = 0;
      while (accumulator >= STEP && steps < 12) {
        stepWorld(world, STEP, { sweep: sweepInput() });
        accumulator -= STEP;
        steps++;
      }
      if (steps === 12) accumulator = 0;
    }
    drainEvents();
    renderer.draw(world, ui);
    requestAnimationFrame(frame);
  }

  announce('Aurora Sheet curling. Press Enter to play against the AI.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
