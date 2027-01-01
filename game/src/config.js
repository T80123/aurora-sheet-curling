// Aurora Sheet: every shared constant of the rink, the match and the delivery.
// The sheet is drawn left to right: hack, hog lines, then the house. All distances are
// logical pixels in a 1280x800 view; the renderer scales that view to the window.

export const VIEW_W = 1280;
export const VIEW_H = 800;

// The sheet (playing surface) and its painted lines.
export const SHEET = { x0: 56, x1: 1224, y0: 124, y1: 700 };
export const CENTER_Y = (SHEET.y0 + SHEET.y1) / 2;
export const HACK_X = 152;
export const NEAR_HOG_X = 302;
export const FAR_HOG_X = 792;
export const HOUSE = { x: 1018, y: CENTER_Y, r: 148 };
export const BACK_LINE_X = 1188;
export const STONE_R = 25;

// The match: six ends, six stones a team each end, extra end if tied.
export const ENDS = 6;
export const STONES_PER_END = 6;

// Version 2.0 (Round 3): five-rock free guard zone, a measuring caliper, the
// skip's tactics board, brush trails that stay for the whole end, and three
// scenario challenges. The free guard zone is the ice between the far hog
// line and the tee line, outside the house: until five stones have been
// delivered, a guard resting there may not be removed by the other team.
export const VERSION = '2.0';
export const FGZ_PROTECTED_DELIVERIES = 5;
export const FGZ = { x0: FAR_HOG_X, x1: HOUSE.x };
// The house is a real 12-foot ring (3.66 m across), which fixes the scale
// the caliper reads in: one logical pixel is about 1.24 cm of ice.
export const CM_PER_PX = 366 / (HOUSE.r * 2);

// The two rinks. Ember throws the warm handles, Glacier the cold ones.
export const TEAMS = [
  { name: 'EMBER', short: 'EMB', handle: '#e2483d', handleDark: '#9c241c', glow: '#ff8a6b' },
  { name: 'GLACIER', short: 'GLA', handle: '#2f7fd0', handleDark: '#174f8a', glow: '#7fc4ff' },
];

// Delivery: a held charge of 0..1 becomes a release speed on this curve, so the draw
// weight sits near a third of the meter and a firm take-out near three quarters.
export const SPEED_MIN = 268;
export const SPEED_MAX = 788;
export const CHARGE_SECONDS = 1.45;
export function chargeToSpeed(charge) {
  return SPEED_MIN + (SPEED_MAX - SPEED_MIN) * Math.pow(Math.max(0, Math.min(1, charge)), 1.35);
}
export function speedToCharge(speed) {
  const t = (speed - SPEED_MIN) / (SPEED_MAX - SPEED_MIN);
  return Math.pow(Math.max(0, Math.min(1, t)), 1 / 1.35);
}

// Ice: friction is a constant deceleration, re-drawn a little each end so the weight
// that drew to the button last end is a touch heavy or light this end.
export const ICE_FRICTION = 78;
export const ICE_FRICTION_SPREAD = 5;
export const CURL_STRENGTH = 14;
export const RESTITUTION = 0.94;
export const REST_SPEED = 5;

// Sweeping: while the brush is down the ice under the stone is slicker and straighter,
// but the sweepers tire; heat drains while sweeping and comes back while resting.
export const SWEEP_FRICTION = 0.87;
export const SWEEP_CURL = 0.5;
export const SWEEP_DRAIN = 30;
export const SWEEP_REGEN = 20;

// Aim and turn limits. Spin is the handle turn: positive curls to the right of travel.
export const AIM_LIMIT = 0.34;
export const SPIN_LIMIT = 2;
export const SPIN_STEP = 0.25;

// Title-screen buttons, shared by the renderer (which paints them) and main (which
// hit-tests clicks against them).
export const TITLE_BUTTONS = [
  { id: 'ai', label: 'PLAY vs AI', x: 352, y: 520, w: 176, h: 52 },
  { id: '2p', label: '2 PLAYERS', x: 544, y: 520, w: 176, h: 52 },
  { id: 'challenge', label: 'CHALLENGES', x: 736, y: 520, w: 192, h: 52 },
];
