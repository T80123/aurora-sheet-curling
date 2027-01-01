// Painting the rink: a pre-rendered sheet (pebbled ice, painted lines, the house)
// under live stones, brush trails, ice spray and the aiming line. The scoreboard
// and instruments come from hud.js; this file owns everything on the ice.

import {
  BACK_LINE_X, CENTER_Y, FAR_HOG_X, HACK_X, HOUSE, NEAR_HOG_X, SHEET,
  STONE_R, TEAMS, VIEW_H, VIEW_W, chargeToSpeed,
} from './config.js';
import {
  drawBanner, drawHelp, drawInstruments, drawMeasure, drawMessage,
  drawScoreboard, drawTactics, drawTitle, FONT, roundRect,
} from './hud.js';
import { predictedPath } from './physics.js';
import { createRandom } from './random.js';
import {
  PHASE_AIM, PHASE_CHARGE, PHASE_ROLLING, activeStone, countingStones,
  currentTeam, measureStones, protectedGuards,
} from './world.js';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const backdrop = paintBackdrop();

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(window.innerWidth * dpr);
    canvas.height = Math.round(window.innerHeight * dpr);
  }
  window.addEventListener('resize', resize);
  resize();

  function draw(world, ui) {
    const scale = Math.min(canvas.width / VIEW_W, canvas.height / VIEW_H);
    const ox = (canvas.width - VIEW_W * scale) / 2;
    const oy = (canvas.height - VIEW_H * scale) / 2;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0a1220';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, ox, oy);

    ctx.drawImage(backdrop, 0, 0);
    drawFreeGuardZone(ctx, world, ui.time);
    drawBrushTrail(ctx, world);
    if (world.phase === PHASE_AIM || world.phase === PHASE_CHARGE) drawAim(ctx, world);
    drawStones(ctx, world, ui.time);
    drawCaliper(ctx, world);
    drawParticles(ctx, world);
    if (world.sweeping) drawBroom(ctx, world, ui.time);
    drawScoreboard(ctx, world);
    drawInstruments(ctx, world, ui);
    drawTactics(ctx, world, ui);
    drawMeasure(ctx, world);
    drawMessage(ctx, world);
    drawBanner(ctx, world);
    if (ui.screen === 'title') drawTitle(ctx, ui);
    if (ui.help) drawHelp(ctx);
    if (ui.paused && ui.screen === 'play') {
      ctx.fillStyle = 'rgba(6,12,22,0.5)';
      ctx.fillRect(0, 112, VIEW_W, 598);
      ctx.fillStyle = '#f2f6fa';
      ctx.font = `800 40px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('PAUSED — P to resume', VIEW_W / 2, 412);
    }
  }

  return { draw };
}

/** The still rink: aurora sky, boards, pebbled ice, lines and the house. */
function paintBackdrop() {
  const c = document.createElement('canvas');
  c.width = VIEW_W;
  c.height = VIEW_H;
  const ctx = c.getContext('2d');
  const next = createRandom(20261231);

  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  sky.addColorStop(0, '#0d1a30');
  sky.addColorStop(0.55, '#0a1424');
  sky.addColorStop(1, '#081020');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Aurora ribbons and stars over the arena roofline.
  for (let band = 0; band < 3; band++) {
    ctx.beginPath();
    for (let x = 0; x <= VIEW_W; x += 16) {
      const y = 26 + band * 22 + Math.sin(x / 210 + band * 1.7) * 20 + Math.sin(x / 67 + band) * 5;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = band === 1 ? 'rgba(127,227,255,0.16)' : 'rgba(110,255,196,0.13)';
    ctx.lineWidth = 15 - band * 3;
    ctx.lineCap = 'round';
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(230,242,255,0.75)';
  for (let i = 0; i < 130; i++) {
    const x = next() * VIEW_W;
    const y = next() * 120;
    ctx.globalAlpha = 0.25 + next() * 0.6;
    ctx.fillRect(x, y, 1.6, 1.6);
  }
  ctx.globalAlpha = 1;

  // Boards around the sheet, with a brass trim line.
  roundRect(ctx, SHEET.x0 - 16, SHEET.y0 - 16, SHEET.x1 - SHEET.x0 + 32, SHEET.y1 - SHEET.y0 + 32, 26);
  const boards = ctx.createLinearGradient(0, SHEET.y0 - 16, 0, SHEET.y1 + 16);
  boards.addColorStop(0, '#1d3249');
  boards.addColorStop(1, '#12233a');
  ctx.fillStyle = boards;
  ctx.fill();
  ctx.strokeStyle = 'rgba(212,175,105,0.65)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // The ice itself.
  roundRect(ctx, SHEET.x0, SHEET.y0, SHEET.x1 - SHEET.x0, SHEET.y1 - SHEET.y0, 18);
  const ice = ctx.createLinearGradient(SHEET.x0, SHEET.y0, SHEET.x1, SHEET.y1);
  ice.addColorStop(0, '#e8f3f9');
  ice.addColorStop(0.45, '#d3e7f2');
  ice.addColorStop(1, '#bcd9ea');
  ctx.fillStyle = ice;
  ctx.fill();
  ctx.save();
  roundRect(ctx, SHEET.x0, SHEET.y0, SHEET.x1 - SHEET.x0, SHEET.y1 - SHEET.y0, 18);
  ctx.clip();

  // Pebble: thousands of frozen droplets catching the light.
  for (let i = 0; i < 5200; i++) {
    const x = SHEET.x0 + next() * (SHEET.x1 - SHEET.x0);
    const y = SHEET.y0 + next() * (SHEET.y1 - SHEET.y0);
    ctx.fillStyle = next() > 0.5 ? 'rgba(255,255,255,0.35)' : 'rgba(140,175,200,0.28)';
    ctx.beginPath();
    ctx.arc(x, y, 0.8 + next() * 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Skate and slider scratches, mostly along the sheet.
  ctx.strokeStyle = 'rgba(255,255,255,0.30)';
  for (let i = 0; i < 90; i++) {
    const x = SHEET.x0 + next() * (SHEET.x1 - SHEET.x0 - 160);
    const y = SHEET.y0 + next() * (SHEET.y1 - SHEET.y0);
    const len = 40 + next() * 150;
    ctx.lineWidth = 0.8 + next();
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + len / 2, y + (next() - 0.5) * 14, x + len, y + (next() - 0.5) * 8);
    ctx.stroke();
  }
  // A diagonal sheen, as if the arena lights rake across the sheet.
  const sheen = ctx.createLinearGradient(180, SHEET.y0, 980, SHEET.y1);
  sheen.addColorStop(0, 'rgba(255,255,255,0)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0.13)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(SHEET.x0, SHEET.y0, SHEET.x1 - SHEET.x0, SHEET.y1 - SHEET.y0);

  paintLines(ctx);
  paintHouse(ctx);
  paintHack(ctx);
  ctx.restore();

  roundRect(ctx, SHEET.x0, SHEET.y0, SHEET.x1 - SHEET.x0, SHEET.y1 - SHEET.y0, 18);
  ctx.strokeStyle = 'rgba(90,130,165,0.7)';
  ctx.lineWidth = 2;
  ctx.stroke();
  return c;
}

function paintLines(ctx) {
  ctx.lineCap = 'butt';
  // Centre line.
  ctx.strokeStyle = 'rgba(70,110,150,0.45)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(SHEET.x0 + 8, CENTER_Y);
  ctx.lineTo(SHEET.x1 - 8, CENTER_Y);
  ctx.stroke();
  // Hog lines, in the traditional red.
  for (const x of [NEAR_HOG_X, FAR_HOG_X]) {
    ctx.strokeStyle = 'rgba(198,64,52,0.85)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(x, SHEET.y0 + 4);
    ctx.lineTo(x, SHEET.y1 - 4);
    ctx.stroke();
  }
  // Tee and back lines through the house.
  ctx.strokeStyle = 'rgba(70,110,150,0.55)';
  ctx.lineWidth = 2.5;
  for (const x of [HOUSE.x, BACK_LINE_X]) {
    ctx.beginPath();
    ctx.moveTo(x, SHEET.y0 + 4);
    ctx.lineTo(x, SHEET.y1 - 4);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(70,110,150,0.75)';
  ctx.font = `700 14px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('HOG LINE', FAR_HOG_X, SHEET.y0 + 24);
  ctx.fillText('BACK LINE', BACK_LINE_X, SHEET.y0 + 24);
}

function paintHouse(ctx) {
  const rings = [
    [HOUSE.r, '#2f6fb4'],
    [HOUSE.r * 0.66, '#f4f8fb'],
    [HOUSE.r * 0.4, '#d84a3f'],
    [HOUSE.r * 0.17, '#f4f8fb'],
  ];
  // Soft shadow under the painted target, then each ring with a lit rim.
  ctx.beginPath();
  ctx.ellipse(HOUSE.x + 5, HOUSE.y + 8, HOUSE.r, HOUSE.r * 0.985, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(70,110,150,0.20)';
  ctx.fill();
  for (const [r, color] of rings) {
    ctx.beginPath();
    ctx.arc(HOUSE.x, HOUSE.y, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = 'rgba(40,70,105,0.35)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(HOUSE.x, HOUSE.y, 7, 0, Math.PI * 2);
  ctx.fillStyle = '#2f6fb4';
  ctx.fill();
  // Frost sparkle over the rings.
  const next = createRandom(777);
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  for (let i = 0; i < 260; i++) {
    const a = next() * Math.PI * 2;
    const r = Math.sqrt(next()) * HOUSE.r;
    ctx.globalAlpha = 0.12 + next() * 0.3;
    ctx.fillRect(HOUSE.x + Math.cos(a) * r, HOUSE.y + Math.sin(a) * r, 1.7, 1.7);
  }
  ctx.globalAlpha = 1;
}

function paintHack(ctx) {
  ctx.fillStyle = '#5a6b7a';
  roundRect(ctx, HACK_X - 34, CENTER_Y - 30, 16, 24, 4);
  ctx.fill();
  roundRect(ctx, HACK_X - 34, CENTER_Y + 6, 16, 24, 4);
  ctx.fill();
  ctx.fillStyle = 'rgba(70,110,150,0.75)';
  ctx.font = `700 14px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('HACK', HACK_X - 26, CENTER_Y - 48);
}

/**
 * The free guard zone, shaded between hog line and tee line while the
 * five-rock rule protects guards there; protected guards wear a pulsing
 * shield ring and an FGZ tag so nobody has to guess what is untouchable.
 */
function drawFreeGuardZone(ctx, world, time) {
  const guards = protectedGuards(world);
  ctx.save();
  if (world.deliveryNumber < 5) {
    ctx.fillStyle = 'rgba(64,180,220,0.13)';
    ctx.fillRect(FAR_HOG_X, SHEET.y0 + 4, HOUSE.x - FAR_HOG_X, SHEET.y1 - SHEET.y0 - 8);
    ctx.strokeStyle = 'rgba(64,180,220,0.55)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.strokeRect(FAR_HOG_X, SHEET.y0 + 4, HOUSE.x - FAR_HOG_X, SHEET.y1 - SHEET.y0 - 8);
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(20,80,110,0.85)';
    ctx.font = `800 15px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('FREE GUARD ZONE · 5-ROCK', (FAR_HOG_X + HOUSE.x) / 2, SHEET.y1 - 24);
  }
  for (const guard of guards) {
    const pulse = 1 + Math.sin(time * 3.6) * 0.06;
    ctx.strokeStyle = 'rgba(64,200,240,0.95)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(guard.x, guard.y, (STONE_R + 7) * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.font = `800 12px ${FONT}`;
    const w = ctx.measureText('FGZ').width + 14;
    roundRect(ctx, guard.x - w / 2, guard.y - STONE_R - 26, w, 19, 9);
    ctx.fillStyle = 'rgba(13,54,78,0.92)';
    ctx.fill();
    ctx.fillStyle = '#aeeaff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('FGZ', guard.x, guard.y - STONE_R - 16);
  }
  ctx.restore();
}

/**
 * The measuring caliper on the ice: a ruled line from the button to each of
 * the nearest stones, ticked and labelled with its distance in centimetres.
 */
function drawCaliper(ctx, world) {
  if (!world.measure) return;
  const measured = measureStones(world, 3);
  if (!measured.length) return;
  ctx.save();
  measured.forEach((entry, i) => {
    const s = entry.stone;
    ctx.strokeStyle = i === 0 ? 'rgba(255,207,94,0.95)' : 'rgba(90,120,150,0.75)';
    ctx.lineWidth = i === 0 ? 2.6 : 1.8;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(HOUSE.x, HOUSE.y);
    ctx.lineTo(s.x, s.y);
    ctx.stroke();
    ctx.setLineDash([]);
    // Caliper jaws at the stone and the button.
    for (const [px, py] of [[HOUSE.x, HOUSE.y], [s.x, s.y]]) {
      ctx.beginPath();
      ctx.arc(px, py, i === 0 ? 6 : 4.5, 0, Math.PI * 2);
      ctx.stroke();
    }
    const mx = (HOUSE.x + s.x) / 2;
    const my = (HOUSE.y + s.y) / 2 - 14;
    ctx.font = `800 13px ${FONT}`;
    const label = `${entry.cm.toFixed(1)} cm`;
    const w = ctx.measureText(label).width + 16;
    roundRect(ctx, mx - w / 2, my - 11, w, 22, 11);
    ctx.fillStyle = 'rgba(13,34,54,0.9)';
    ctx.fill();
    ctx.fillStyle = i === 0 ? '#ffd98a' : '#d7e6f2';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, mx, my + 1);
  });
  ctx.restore();
}

/** The glossy swept path: a bright ribbon with streaks, fading behind the stone. */
function drawBrushTrail(ctx, world) {
  const trail = world.brushTrail;
  if (trail.length < 2) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let pass = 0; pass < 3; pass++) {
    const width = [40, 26, 12][pass];
    const alpha = [0.16, 0.22, 0.30][pass];
    for (let i = 1; i < trail.length; i++) {
      // Trails stay for the whole end, cooling slowly; each team's swept
      // paths keep a tint of its handle colour so lines stay attributable.
      const ageFade = Math.max(0.35, 1 - trail[i].age / 90);
      const tint = trail[i].team === 0 ? '255,214,190' : '190,232,255';
      ctx.strokeStyle = `rgba(${tint},${alpha * ageFade})`;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
      ctx.lineTo(trail[i].x, trail[i].y);
      ctx.stroke();
    }
  }
  // Bristle streaks along the ribbon.
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.6;
  for (const offset of [-13, -6, 6, 13]) {
    ctx.beginPath();
    trail.forEach((p, i) => {
      const q = trail[Math.min(trail.length - 1, i + 1)];
      const dx = q.x - p.x;
      const dy = q.y - p.y;
      const len = Math.hypot(dx, dy) || 1;
      const x = p.x + (-dy / len) * offset;
      const y = p.y + (dx / len) * offset;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.stroke();
  }
  ctx.restore();
}

/** Dotted predicted path, ghost resting ring, and the stone waiting at the hack. */
function drawAim(ctx, world) {
  const team = currentTeam(world);
  const charge = world.phase === PHASE_CHARGE ? world.charge : 0.29;
  const points = predictedPath(world.aimAngle, chargeToSpeed(charge), world.spin, world.ice);
  ctx.save();
  ctx.fillStyle = TEAMS[team].glow;
  points.forEach((p, i) => {
    if (i % 2 === 1) return;
    ctx.globalAlpha = 0.28 + 0.55 * (i / points.length);
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3.4, 0, Math.PI * 2);
    ctx.fill();
  });
  const end = points[points.length - 1];
  ctx.globalAlpha = 0.9;
  ctx.strokeStyle = TEAMS[team].glow;
  ctx.lineWidth = 2.4;
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.arc(end.x, end.y, STONE_R, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  drawStone(ctx, {
    team, x: HACK_X, y: CENTER_Y, angle: world.spin * 0.5, id: 999, fade: 1, moving: false,
  }, 0, false);
  if (world.phase === PHASE_CHARGE) {
    ctx.strokeStyle = '#ffd98a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(HACK_X, CENTER_Y, STONE_R + 9, -Math.PI / 2, -Math.PI / 2 + world.charge * Math.PI * 2);
    ctx.stroke();
  }
}

function drawStones(ctx, world, time) {
  const counting = new Set(countingStones(world).stones.map((s) => s.id));
  const sorted = [...world.stones].sort((a, b) => a.y - b.y);
  for (const stone of sorted) {
    if (stone.fade <= 0) continue;
    drawStone(ctx, stone, time, counting.has(stone.id));
  }
}

/** One granite stone: shadow, speckled body, coloured handle turned by its spin. */
function drawStone(ctx, stone, time, isCounting) {
  ctx.save();
  ctx.globalAlpha = stone.fade;
  // Shadow.
  ctx.beginPath();
  ctx.ellipse(stone.x + 4, stone.y + 9, STONE_R * 1.02, STONE_R * 0.82, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(35,60,90,0.35)';
  ctx.fill();
  // Granite body.
  const body = ctx.createRadialGradient(
    stone.x - 9, stone.y - 11, 4, stone.x, stone.y, STONE_R,
  );
  body.addColorStop(0, '#fdfefe');
  body.addColorStop(0.55, '#c3ced6');
  body.addColorStop(1, '#7e8f9c');
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, STONE_R, 0, Math.PI * 2);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = 'rgba(50,70,90,0.65)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // Speckle, fixed per stone so it does not swim as the stone turns.
  const next = createRandom(stone.id * 7919 + 13);
  ctx.fillStyle = 'rgba(70,88,104,0.55)';
  for (let i = 0; i < 26; i++) {
    const a = next() * Math.PI * 2;
    const r = Math.sqrt(next()) * (STONE_R - 4);
    ctx.globalAlpha = stone.fade * (0.25 + next() * 0.5);
    ctx.beginPath();
    ctx.arc(stone.x + Math.cos(a) * r, stone.y + Math.sin(a) * r, 0.9 + next() * 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = stone.fade;
  // The running band and the handle, in the team's colour.
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, STONE_R - 6.5, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(90,110,130,0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.translate(stone.x, stone.y);
  ctx.rotate(stone.angle);
  const handleGrad = ctx.createLinearGradient(0, -8, 0, 8);
  handleGrad.addColorStop(0, TEAMS[stone.team].glow);
  handleGrad.addColorStop(0.5, TEAMS[stone.team].handle);
  handleGrad.addColorStop(1, TEAMS[stone.team].handleDark);
  ctx.fillStyle = handleGrad;
  roundRect(ctx, -17, -6.5, 34, 13, 6.5);
  ctx.fill();
  ctx.strokeStyle = 'rgba(30,40,55,0.55)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
  ctx.fillStyle = '#f4f8fb';
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  if (isCounting) {
    const pulse = 1 + Math.sin(time * 3.2) * 0.05;
    ctx.save();
    ctx.globalAlpha = stone.fade * 0.95;
    ctx.strokeStyle = '#ffcf5e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(stone.x, stone.y, (STONE_R + 5) * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawParticles(ctx, world) {
  ctx.save();
  ctx.fillStyle = '#ffffff';
  for (const p of world.particles) {
    ctx.globalAlpha = Math.max(0, 1 - p.age / p.life) * 0.85;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** The brush working in front of the running stone, with its SWEEP call. */
function drawBroom(ctx, world, time) {
  const stone = activeStone(world);
  if (!stone || world.phase !== PHASE_ROLLING) return;
  const speed = Math.hypot(stone.vx, stone.vy) || 1;
  const ux = stone.vx / speed;
  const uy = stone.vy / speed;
  const sway = Math.sin(time * 17) * 17;
  const bx = stone.x + ux * (STONE_R + 26) + -uy * sway;
  const by = stone.y + uy * (STONE_R + 26) + ux * sway;

  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(Math.atan2(uy, ux) + Math.PI / 2 + Math.sin(time * 17) * 0.16);
  // Handle reaching back toward the sweeper.
  ctx.strokeStyle = '#8a6a42';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(58, -86);
  ctx.stroke();
  // Brush head and bristles.
  const head = ctx.createLinearGradient(-30, 0, 30, 0);
  head.addColorStop(0, '#2f7fd0');
  head.addColorStop(1, '#174f8a');
  ctx.fillStyle = head;
  roundRect(ctx, -31, -8, 62, 17, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(220,242,255,0.9)';
  ctx.lineWidth = 2;
  for (let x = -27; x <= 27; x += 6) {
    ctx.beginPath();
    ctx.moveTo(x, 9);
    ctx.lineTo(x + Math.sin(time * 17) * 3, 17);
    ctx.stroke();
  }
  ctx.restore();

  ctx.save();
  ctx.font = `800 19px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const label = 'SWEEP!';
  const w = ctx.measureText(label).width + 26;
  roundRect(ctx, bx - w / 2, by - 62, w, 30, 15);
  ctx.fillStyle = 'rgba(13,34,54,0.88)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(127,227,255,0.8)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#aeeaff';
  ctx.fillText(label, bx, by - 46);
  ctx.restore();
}
