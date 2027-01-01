// The scoreboard and instruments: end, hammer and score always on screen, the
// weight meter with its guard / draw / take-out zones, the turn dial and the
// sweepers' stamina. Painted in the sport's own spirit — brass, slate and ice.

import {
  ENDS, FGZ_PROTECTED_DELIVERIES, STONES_PER_END, TEAMS, TITLE_BUTTONS,
  VERSION, VIEW_W,
} from './config.js';
import {
  PHASE_CHARGE, PHASE_ROLLING, countingStones, currentTeam, measureStones,
  protectedGuards, stonesLeft,
} from './world.js';

export const FONT = '"Avenir Next", "Segoe UI", "Helvetica Neue", Arial, sans-serif';

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, r = 14) {
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, 'rgba(24,38,58,0.96)');
  grad.addColorStop(1, 'rgba(13,22,38,0.96)');
  roundRect(ctx, x, y, w, h, r);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(212,175,105,0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

/** A little vector hammer, so the hammer never depends on an emoji font. */
export function drawHammer(ctx, x, y, size, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.6);
  ctx.fillStyle = color;
  roundRect(ctx, -size * 0.62, -size * 0.34, size * 1.24, size * 0.52, size * 0.14);
  ctx.fill();
  ctx.fillStyle = '#c9a15f';
  roundRect(ctx, -size * 0.13, -size * 0.1, size * 0.26, size * 1.05, size * 0.1);
  ctx.fill();
  ctx.restore();
}

function stonePips(ctx, world, team, x, y, alignRight) {
  const left = stonesLeft(world, team);
  for (let i = 0; i < STONES_PER_END; i++) {
    const px = alignRight ? x - i * 21 : x + i * 21;
    ctx.beginPath();
    ctx.arc(px, y, 7.5, 0, Math.PI * 2);
    if (i < left) {
      const grad = ctx.createRadialGradient(px - 2, y - 2, 1, px, y, 8);
      grad.addColorStop(0, '#f4f7f9');
      grad.addColorStop(1, '#9fb2bf');
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(px, y, 3.4, 0, Math.PI * 2);
      ctx.fillStyle = TEAMS[team].handle;
      ctx.fill();
    } else {
      ctx.strokeStyle = 'rgba(180,200,218,0.35)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }
}

/** Top bar: both scores, the end, the hammer, stones in hand, whose throw it is. */
export function drawScoreboard(ctx, world) {
  panel(ctx, 56, 14, VIEW_W - 112, 98);
  const turn = currentTeam(world);
  const playing = world.phase !== 'match-over';

  for (const team of [0, 1]) {
    const left = team === 0;
    const nameX = left ? 92 : VIEW_W - 92;
    ctx.textAlign = left ? 'left' : 'right';
    ctx.textBaseline = 'middle';
    // Team colour chip and name.
    ctx.fillStyle = TEAMS[team].handle;
    roundRect(ctx, left ? 92 : VIEW_W - 92 - 14, 34, 14, 30, 4);
    ctx.fill();
    ctx.fillStyle = '#f2f6fa';
    ctx.font = `800 30px ${FONT}`;
    ctx.fillText(TEAMS[team].name, left ? 118 : VIEW_W - 118, 50);
    // Big score.
    ctx.font = `800 54px ${FONT}`;
    ctx.fillStyle = '#ffd98a';
    ctx.fillText(String(world.scores[team]), left ? 318 : VIEW_W - 318, 52);
    stonePips(ctx, world, team, left ? 100 : VIEW_W - 100, 90, !left);
    if (playing && turn === team && (world.phase === 'aim' || world.phase === 'charge')) {
      ctx.font = `700 15px ${FONT}`;
      ctx.fillStyle = TEAMS[team].glow;
      ctx.fillText('● TO THROW', left ? 250 : VIEW_W - 250, 90);
    }
  }

  // Centre: end and hammer, the two facts a curling scoreboard never hides.
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f2f6fa';
  ctx.font = `800 27px ${FONT}`;
  const endLabel = world.extraEnd ? `EXTRA END` : `END ${world.end} OF ${ENDS}`;
  ctx.fillText(endLabel, VIEW_W / 2, 42);
  drawHammer(ctx, VIEW_W / 2 - 118, 76, 17, '#ffd98a');
  ctx.font = `800 21px ${FONT}`;
  ctx.fillStyle = '#ffd98a';
  ctx.fillText(`HAMMER: ${TEAMS[world.hammer].name}`, VIEW_W / 2 + 14, 80);
}

/** Bottom instruments: weight meter, turn dial, sweepers, and the keys. */
export function drawInstruments(ctx, world, ui) {
  panel(ctx, 56, 710, VIEW_W - 112, 76);

  // Weight meter with the three weights a skip actually calls.
  const mx = 92;
  const mw = 540;
  const my = 742;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#b9cbdd';
  ctx.font = `700 14px ${FONT}`;
  ctx.fillText('WEIGHT — hold SPACE / mouse, release to deliver', mx, 726);
  roundRect(ctx, mx, my, mw, 18, 9);
  ctx.fillStyle = 'rgba(10,18,30,0.9)';
  ctx.fill();
  const zones = [
    [0.13, 0.25, 'GUARD', '#5f87a8'],
    [0.25, 0.39, 'DRAW', '#3f9e6e'],
    [0.55, 0.86, 'TAKE-OUT', '#c65a3a'],
  ];
  for (const [from, to, label, color] of zones) {
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.75;
    roundRect(ctx, mx + from * mw, my + 2, (to - from) * mw, 14, 7);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#eef5fb';
    ctx.font = `800 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(label, mx + ((from + to) / 2) * mw, my + 10);
  }
  if (world.phase === PHASE_CHARGE || world.phase === PHASE_ROLLING) {
    const nx = mx + world.charge * mw;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(nx, my - 7);
    ctx.lineTo(nx - 7, my - 17);
    ctx.lineTo(nx + 7, my - 17);
    ctx.closePath();
    ctx.fill();
    roundRect(ctx, mx, my, world.charge * mw, 18, 9);
    ctx.fillStyle = 'rgba(255,217,138,0.35)';
    ctx.fill();
  }

  // Turn dial: which way the handle is set, and how hard the stone will curl.
  const tx = 700;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#b9cbdd';
  ctx.font = `700 14px ${FONT}`;
  ctx.fillText('TURN (Q / E)', tx, 726);
  ctx.strokeStyle = 'rgba(185,203,221,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(tx + 26, 754, 17, Math.PI * 0.75, Math.PI * 2.25);
  ctx.stroke();
  const spinAngle = Math.PI * 1.5 + world.spin * 0.85;
  ctx.strokeStyle = '#ffd98a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(tx + 26, 754);
  ctx.lineTo(tx + 26 + Math.cos(spinAngle) * 15, 754 + Math.sin(spinAngle) * 15);
  ctx.stroke();
  ctx.fillStyle = '#f2f6fa';
  ctx.font = `800 19px ${FONT}`;
  const curlWord = world.spin === 0 ? 'straight' : world.spin > 0 ? 'curls right' : 'curls left';
  ctx.fillText(`${world.spin > 0 ? '+' : ''}${world.spin.toFixed(2).replace(/0$/, '')} ${curlWord}`, tx + 56, 754);

  // Sweepers' stamina.
  const sx = 980;
  ctx.fillStyle = '#b9cbdd';
  ctx.font = `700 14px ${FONT}`;
  ctx.fillText('SWEEPERS (hold SPACE)', sx, 726);
  roundRect(ctx, sx, 742, 200, 16, 8);
  ctx.fillStyle = 'rgba(10,18,30,0.9)';
  ctx.fill();
  roundRect(ctx, sx, 742, (world.sweepHeat / 100) * 200, 16, 8);
  ctx.fillStyle = world.sweeping ? '#7fe3ff' : '#4d7ea8';
  ctx.fill();

  if (ui.fast) {
    ctx.fillStyle = '#ffd98a';
    ctx.font = `800 14px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText('FAST ×2.5 (F)', VIEW_W - 92, 726);
  }
}

/**
 * The skip's tactics board (top-left): who is lying what, whether the free
 * guard zone is still protected, and the top three candidate calls the AI
 * simulated for the team to throw, with the expected score swing of each.
 */
export function drawTactics(ctx, world, ui) {
  if (!ui.tactics) return;
  const x = 64;
  const y = 132;
  const w = 316;
  const h = world.challenge ? 196 : 172;
  panel(ctx, x, y, w, h, 14);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd98a';
  ctx.font = `800 16px ${FONT}`;
  ctx.fillText(world.challenge
    ? `CHALLENGE ${world.challenge.index + 1} · ${world.challenge.name}`
    : 'SKIP’S TACTICS BOARD', x + 16, y + 24);
  ctx.fillStyle = '#8fa6bc';
  ctx.font = `700 12px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillText('V', x + w - 14, y + 24);
  ctx.textAlign = 'left';

  let ly = y + 50;
  if (world.challenge) {
    ctx.fillStyle = '#e6eef6';
    ctx.font = `700 14px ${FONT}`;
    ctx.fillText(`Goal: ${world.challenge.goal}`, x + 16, ly);
    ly += 24;
  }
  const { team: lyingTeam, stones: lying } = countingStones(world);
  const guards = protectedGuards(world).length;
  ctx.font = `700 14px ${FONT}`;
  ctx.fillStyle = '#b9cbdd';
  const lyingText = lyingTeam < 0 ? 'House empty — nobody lying'
    : `${TEAMS[lyingTeam].name} lying ${lying.length}`;
  ctx.fillText(lyingText, x + 16, ly);
  ly += 23;
  ctx.fillStyle = guards > 0 ? '#7fe3ff' : '#8fa6bc';
  ctx.fillText(world.deliveryNumber < FGZ_PROTECTED_DELIVERIES
    ? `FGZ protected · ${guards} guard${guards === 1 ? '' : 's'} untouchable`
    : 'FGZ open — guards may be removed', x + 16, ly);
  ly += 27;

  if (world.tactics && world.tactics.top.length) {
    ctx.fillStyle = '#ffd98a';
    ctx.font = `800 13px ${FONT}`;
    ctx.fillText(`TOP CALLS FOR ${TEAMS[world.tactics.team].name} (${world.tactics.considered} simulated)`, x + 16, ly);
    ly += 22;
    world.tactics.top.forEach((entry, i) => {
      ctx.fillStyle = i === 0 ? '#f2f6fa' : '#b9cbdd';
      ctx.font = `${i === 0 ? 800 : 600} 14px ${FONT}`;
      const swing = entry.expected > 0 ? `+${entry.expected}` : String(entry.expected);
      ctx.fillText(`${i + 1}. ${entry.label}`, x + 16, ly);
      ctx.textAlign = 'right';
      ctx.fillText(`exp ${swing}`, x + w - 16, ly);
      ctx.textAlign = 'left';
      ly += 21;
    });
  } else {
    ctx.fillStyle = '#8fa6bc';
    ctx.font = `600 13px ${FONT}`;
    ctx.fillText('Reading the house…', x + 16, ly);
  }
}

/**
 * The measuring caliper readout (bottom-left): nearest stones to the button
 * in centimetres, and the margin between the two teams' best stones.
 */
export function drawMeasure(ctx, world) {
  if (!world.measure) return;
  const measured = measureStones(world, 4);
  if (!measured.length) return;
  const x = 64;
  const rowH = 21;
  const h = 66 + measured.length * rowH;
  const y = 648 - h;
  panel(ctx, x, y, 316, h, 14);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd98a';
  ctx.font = `800 15px ${FONT}`;
  ctx.fillText('MEASURE — DISTANCE TO BUTTON', x + 16, y + 22);
  ctx.fillStyle = '#8fa6bc';
  ctx.font = `700 12px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillText('C', x + 300, y + 22);
  ctx.textAlign = 'left';
  measured.forEach((entry, i) => {
    const ry = y + 48 + i * rowH;
    ctx.fillStyle = TEAMS[entry.team].handle;
    ctx.beginPath();
    ctx.arc(x + 24, ry, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = i === 0 ? '#f2f6fa' : '#b9cbdd';
    ctx.font = `${i === 0 ? 800 : 600} 14px ${FONT}`;
    ctx.fillText(`${i + 1}. ${TEAMS[entry.team].name}`, x + 40, ry);
    ctx.textAlign = 'right';
    ctx.fillText(`${entry.cm.toFixed(1)} cm`, x + 300, ry);
    ctx.textAlign = 'left';
  });
  const best = [0, 1].map((team) => measured.find((m) => m.team === team));
  if (best[0] && best[1]) {
    const margin = Math.abs(best[0].cm - best[1].cm);
    const leader = best[0].cm < best[1].cm ? 0 : 1;
    ctx.fillStyle = TEAMS[leader].glow;
    ctx.font = `800 13px ${FONT}`;
    ctx.fillText(`${TEAMS[leader].name} shot by ${margin.toFixed(1)} cm`, x + 16, y + h - 14);
  }
}

/** The running commentary line, just above the instruments. */
export function drawMessage(ctx, world) {
  if (!world.message || world.messageAge > 6) return;
  ctx.font = `700 19px ${FONT}`;
  const w = ctx.measureText(world.message).width + 44;
  const x = (VIEW_W - w) / 2;
  ctx.globalAlpha = world.messageAge > 5 ? 6 - world.messageAge : 1;
  panel(ctx, x, 656, w, 38, 19);
  ctx.fillStyle = '#f2f6fa';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(world.message, VIEW_W / 2, 676);
  ctx.globalAlpha = 1;
}

/** End and match summaries: the score table, end by end. */
export function drawBanner(ctx, world) {
  if (!world.banner) return;
  const rows = world.banner.lines;
  const h = 200 + rows.length * 30;
  const x = VIEW_W / 2 - 250;
  const y = 412 - h / 2;
  ctx.fillStyle = 'rgba(6,12,22,0.45)';
  ctx.fillRect(0, 112, VIEW_W, 598);
  panel(ctx, x, y, 500, h, 18);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd98a';
  ctx.font = `800 27px ${FONT}`;
  ctx.fillText(world.banner.title, VIEW_W / 2, y + 42);

  ctx.font = `700 16px ${FONT}`;
  ctx.fillStyle = '#b9cbdd';
  ctx.fillText('END', VIEW_W / 2 - 130, y + 82);
  ctx.fillStyle = TEAMS[0].glow;
  ctx.fillText('EMBER', VIEW_W / 2, y + 82);
  ctx.fillStyle = TEAMS[1].glow;
  ctx.fillText('GLACIER', VIEW_W / 2 + 130, y + 82);
  rows.forEach((row, i) => {
    const ry = y + 112 + i * 30;
    ctx.fillStyle = '#b9cbdd';
    ctx.font = `700 17px ${FONT}`;
    ctx.fillText(String(row.end), VIEW_W / 2 - 130, ry);
    ctx.fillStyle = '#f2f6fa';
    ctx.font = `800 19px ${FONT}`;
    ctx.fillText(row.ember, VIEW_W / 2, ry);
    ctx.fillText(row.glacier, VIEW_W / 2 + 130, ry);
  });
  const totalY = y + 112 + rows.length * 30 + 6;
  ctx.strokeStyle = 'rgba(212,175,105,0.5)';
  ctx.beginPath();
  ctx.moveTo(x + 60, totalY - 14);
  ctx.lineTo(x + 440, totalY - 14);
  ctx.stroke();
  ctx.fillStyle = '#ffd98a';
  ctx.font = `800 21px ${FONT}`;
  ctx.fillText('TOTAL', VIEW_W / 2 - 130, totalY + 12);
  ctx.fillText(String(world.scores[0]), VIEW_W / 2, totalY + 12);
  ctx.fillText(String(world.scores[1]), VIEW_W / 2 + 130, totalY + 12);
  ctx.fillStyle = '#b9cbdd';
  ctx.font = `600 16px ${FONT}`;
  ctx.fillText(world.banner.footer, VIEW_W / 2, y + h - 26);
}

/** Title screen over the sheet: name, the two ways to play, and the controls. */
export function drawTitle(ctx, ui) {
  ctx.fillStyle = 'rgba(6,12,22,0.55)';
  ctx.fillRect(0, 0, VIEW_W, 800);
  panel(ctx, 320, 150, 640, 500, 22);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd98a';
  ctx.font = `800 58px ${FONT}`;
  ctx.fillText('AURORA SHEET PRO', VIEW_W / 2, 218);
  ctx.fillStyle = '#b9cbdd';
  ctx.font = `600 20px ${FONT}`;
  ctx.fillText(`Curling v${VERSION} — FGZ rules · AI tactics board · measure · challenges`, VIEW_W / 2, 262);

  const lines = [
    'Mouse aims · Q / E set the turn · hold SPACE for weight, release to deliver',
    'Five-rock free guard zone: early guards are untouchable — foul and they return',
    'Skip’s board ranks every simulated call · caliper measures to the centimetre',
    'Sweep trails stay all end · F fast · C measure · V tactics · H help · R rematch',
  ];
  ctx.font = `600 17px ${FONT}`;
  ctx.fillStyle = '#e6eef6';
  lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 318 + i * 34));

  for (const button of TITLE_BUTTONS) {
    const hover = ui.mouse &&
      ui.mouse.x >= button.x && ui.mouse.x <= button.x + button.w &&
      ui.mouse.y >= button.y && ui.mouse.y <= button.y + button.h;
    roundRect(ctx, button.x, button.y, button.w, button.h, 12);
    ctx.fillStyle = hover ? '#d4af69' : 'rgba(212,175,105,0.16)';
    ctx.fill();
    ctx.strokeStyle = '#d4af69';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = hover ? '#14213a' : '#ffd98a';
    ctx.font = `800 20px ${FONT}`;
    ctx.fillText(button.label, button.x + button.w / 2, button.y + button.h / 2 + 1);
  }
  ctx.fillStyle = '#8fa6bc';
  ctx.font = `600 15px ${FONT}`;
  ctx.fillText('You throw Ember’s stones. Glacier’s skip reads the house and plans.', VIEW_W / 2, 612);
}

/** Help overlay: the whole game on one card. */
export function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(6,12,22,0.6)';
  ctx.fillRect(0, 0, VIEW_W, 800);
  panel(ctx, 300, 140, 680, 520, 22);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd98a';
  ctx.font = `800 30px ${FONT}`;
  ctx.fillText('HOW TO CURL', 350, 186);
  const lines = [
    ['Aim', 'Mouse, trimmed with ↑ ↓. The dotted line is the honest path on empty ice.'],
    ['Turn', 'Q / E set the handle. More turn, more curl — and it bends late.'],
    ['Weight', 'Hold SPACE or mouse; the needle climbs guard → draw → take-out. Release to throw.'],
    ['Sweep', 'Hold SPACE while it runs: longer and straighter, until the sweepers tire.'],
    ['Scoring', 'Only one team scores an end: one per stone nearer than the rival’s best.'],
    ['Hammer', 'Last stone of the end. Score and you give it up; blank and you keep it.'],
    ['Hog line', 'Stop short of the far hog line without touching a stone and it is removed.'],
    ['FGZ', 'Five-rock rule: guards in the free guard zone cannot be removed early.'],
    ['Measure', 'C toggles the caliper: button distances in centimetres, shot margin shown.'],
    ['Tactics', 'V toggles the skip’s board: top simulated calls with expected swing.'],
    ['Challenge', 'Three scenarios with set positions and goals. 1–3 pick, N next, R retry.'],
    ['Keys', 'F fast-forward · P pause · M mute · R rematch · T two players · H this card.'],
  ];
  lines.forEach(([head, body], i) => {
    const y = 226 + i * 40;
    ctx.fillStyle = '#ffd98a';
    ctx.font = `800 18px ${FONT}`;
    ctx.fillText(head, 350, y);
    ctx.fillStyle = '#e6eef6';
    ctx.font = `600 16.5px ${FONT}`;
    ctx.fillText(body, 452, y);
  });
}
