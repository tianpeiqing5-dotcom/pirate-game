// The screenshot scenes behind ?shot=start|play|battle|end. Each one plays the real rules
// forward from a fresh world, steered by a simple autopilot (sail for the nearest treasure,
// close on the nearest red sail and fire when it is in range, give the rocks a wide berth),
// so the frame is what a short game really looks like and the same seed always gives the
// same frame. The start scene ends with one real broadside, so the cover shows the cannon
// arc and balls in flight over the charted sea.
import { CANNON, FIELD, ISLANDS, ROCKS, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 7;
const PLAY_SECONDS = 26;
const BATTLE_SECONDS = 14;
const END_LIMIT_SECONDS = 600;

function dist2(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

function norm(angle) {
  while (angle > Math.PI) angle -= Math.PI * 2;
  while (angle < -Math.PI) angle += Math.PI * 2;
  return angle;
}

function nearestEnemy(state) {
  let best = null;
  let bestD = Infinity;
  for (const e of state.enemies) {
    if (!e.active) continue;
    const d = dist2(e.x, e.y, state.player.x, state.player.y);
    if (d < bestD) { bestD = d; best = e; }
  }
  return { enemy: best, dist: Math.sqrt(bestD) };
}

function nearestTreasure(state) {
  let best = null;
  let bestD = Infinity;
  for (const t of state.treasure) {
    if (!t.active) continue;
    const d = dist2(t.x, t.y, state.player.x, state.player.y);
    if (d < bestD) { bestD = d; best = t; }
  }
  return best;
}

/**
 * One helm for the autopilot. `bold` sails hard and fires on sight; a timid pilot sails
 * low, turns late and never fires, and so gets caught out as a hurried player is.
 */
function autopilot(state, bold) {
  const p = state.player;
  const { enemy, dist } = nearestEnemy(state);
  const treasure = nearestTreasure(state);
  let tx;
  let ty;
  let fire = false;
  if (bold && enemy && dist < CANNON.range) {
    // Lead the target a touch: aim where it will be when the balls arrive.
    const flight = dist / CANNON.speed;
    tx = enemy.x + Math.cos(enemy.heading) * 95 * flight;
    ty = enemy.y + Math.sin(enemy.heading) * 95 * flight;
    fire = true;
  } else if (treasure) {
    tx = treasure.x;
    ty = treasure.y;
  } else if (enemy) {
    tx = enemy.x;
    ty = enemy.y;
  } else {
    tx = FIELD.width / 2;
    ty = FIELD.height / 2;
  }
  // Give islands and rocks a wide berth: steer around anything dead ahead.
  for (const ob of [...ISLANDS, ...ROCKS]) {
    const d = Math.sqrt(dist2(p.x, p.y, ob.x, ob.y));
    const r = (ob.r || 20) + 70;
    if (d < r) {
      const away = Math.atan2(p.y - ob.y, p.x - ob.x);
      const ahead = norm(away - p.heading);
      if (Math.abs(ahead) < 1.2) {
        tx = p.x + Math.cos(p.heading + 1.4) * 200;
        ty = p.y + Math.sin(p.heading + 1.4) * 200;
      }
    }
  }
  const desired = Math.atan2(ty - p.y, tx - p.x);
  const diff = norm(desired - p.heading);
  const turn = diff > 0.12 ? 1 : diff < -0.12 ? -1 : 0;
  const sail = bold ? (p.sail < 3 ? 1 : 0) : (p.sail > 1 ? -1 : 0);
  return { turn, sail, fire, aimX: tx, aimY: ty };
}

/**
 * Set `world` to the named scene (start, play, battle or end; any other name is start) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name !== 'play' && name !== 'battle' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) {
      world.step(STEP, autopilot(state, true), true);
    }
    // One real broadside, then half a second of flight: the cover shows the arc and the
    // balls over the water, with the enemy sail on the horizon behind it.
    const helm = autopilot(state, true);
    helm.fire = true;
    world.step(STEP, helm, false);
    for (let i = 0; i < 30; i += 1) world.step(STEP, autopilot(state, true), false);
    state.player.invulnerable = 0; // staged frame: the captain's ship must be visible, never mid-blink
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'battle') {
    // A close-range fight, mid-broadside: the captain is already rich and scarred.
    state.player.gold = 240;
    state.player.hull = 68;
    state.score = 320;
    const e = state.enemies.find((en) => en.active) || state.enemies[0];
    e.active = true;
    e.x = state.player.x + 300;
    e.y = state.player.y - 90;
    e.heading = Math.atan2(state.player.y - e.y, state.player.x - e.x);
    e.hull = 2;
    e.cooldown = 2;
    for (let i = 0; i < BATTLE_SECONDS / STEP; i += 1) {
      world.step(STEP, autopilot(state, true), false);
      if (state.player.hull <= 0) break;
    }
    const helm = autopilot(state, true);
    helm.fire = true;
    world.step(STEP, helm, false);
    for (let i = 0; i < 20; i += 1) world.step(STEP, autopilot(state, true), false);
    state.player.invulnerable = 0; // staged frame: the captain's ship must be visible, never mid-blink
    return { screen: state.player.hull <= 0 ? SCREEN_OVER : SCREEN_PLAY, best: state.score };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  const bold = name !== 'end';
  for (let i = 0; i < limit / STEP; i += 1) {
    if (world.step(STEP, autopilot(state, bold), false) & EVENT_OVER) break;
  }
  const over = state.player.hull <= 0;
  state.player.invulnerable = 0; // staged frame: the captain's ship must be visible, never mid-blink
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: state.score };
}
