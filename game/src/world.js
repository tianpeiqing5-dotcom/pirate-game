// The game's rules and state, with no drawing and no browser in it: the captain's ship,
// the wind, rival ships, cannonballs, treasure, islands and ports, storms and cargo.
// step() advances one fixed step and returns what happened as bit flags, so the caller can
// react without the world knowing about screens or sound. Nothing here allocates after
// createWorld returns.
import {
  CANNON, CARGO, ENEMY, FIELD, ISLANDS, POOLS, ROCKS, SAILS, SHIP, STORM, TREASURE, WAVE, WIND,
} from './config.js';

export const EVENT_HIT = 1;
export const EVENT_COIN = 2;
export const EVENT_OVER = 4;
export const EVENT_FIRE = 8;
export const EVENT_SINK = 16;

function dist2(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

function angleTo(ax, ay, bx, by) {
  return Math.atan2(by - ay, bx - ax);
}

function turnToward(angle, target, maxStep) {
  let diff = target - angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  if (diff > maxStep) return angle + maxStep;
  if (diff < -maxStep) return angle - maxStep;
  return target;
}

export function createWorld(random) {
  const player = {
    x: 0, y: 0, heading: -Math.PI / 2, speed: 0, sail: 2,
    hull: SHIP.hull, crew: SHIP.crew, gold: 0, rum: SHIP.rumStart, powder: SHIP.powderStart,
    cooldown: 0, invulnerable: 0, docked: -1, dockTimer: 0,
  };
  const wind = { angle: 0, strength: 0.7, targetAngle: 0, targetStrength: 0.7, timer: 0 };
  const storm = { x: 0, y: 0, vx: 0, vy: 0 };
  const enemies = [];
  for (let i = 0; i < POOLS.enemies; i += 1) {
    enemies.push({ active: false, x: 0, y: 0, heading: 0, speed: 0, hull: 0, cooldown: 0, wobble: 0 });
  }
  const balls = [];
  for (let i = 0; i < POOLS.balls; i += 1) {
    balls.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, dist: 0, fromPlayer: true });
  }
  const treasure = [];
  for (let i = 0; i < POOLS.treasure; i += 1) {
    treasure.push({ active: false, x: 0, y: 0, kind: 0, bob: 0 });
  }
  const particles = [];
  for (let i = 0; i < POOLS.particles; i += 1) {
    particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, kind: 0, size: 3 });
  }
  const state = {
    player, wind, storm, enemies, balls, treasure, particles,
    score: 0, sunk: 0, collected: 0, wave: 1, elapsed: 0,
    enemyTimer: 4, treasureTimer: 1, aimX: 0, aimY: 0,
  };

  function free(list) {
    for (let i = 0; i < list.length; i += 1) if (!list[i].active) return list[i];
    return null;
  }

  function burst(x, y, kind, count, speed, life) {
    for (let i = 0; i < count; i += 1) {
      const p = free(particles);
      if (p === null) return;
      const a = random() * Math.PI * 2;
      const v = speed * (0.4 + random() * 0.8);
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(a) * v;
      p.vy = Math.sin(a) * v;
      p.life = life * (0.6 + random() * 0.7);
      p.maxLife = p.life;
      p.kind = kind;
      p.size = 2 + random() * 4;
    }
  }

  function spawnEnemy(far) {
    const e = free(enemies);
    if (e === null) return;
    // On the horizon: a field edge, well away from the captain.
    let x = 0;
    let y = 0;
    for (let tries = 0; tries < 12; tries += 1) {
      const edge = Math.floor(random() * 4);
      if (edge === 0) { x = random() * FIELD.width; y = 30; }
      else if (edge === 1) { x = random() * FIELD.width; y = FIELD.height - 30; }
      else if (edge === 2) { x = 30; y = random() * FIELD.height; }
      else { x = FIELD.width - 30; y = random() * FIELD.height; }
      if (!far || dist2(x, y, player.x, player.y) > 420 * 420) break;
    }
    e.active = true;
    e.x = x;
    e.y = y;
    e.heading = angleTo(x, y, player.x, player.y);
    e.speed = ENEMY.speed + (state.wave - 1) * 5;
    e.hull = ENEMY.hull;
    e.cooldown = 1.5 + random() * 1.5;
    e.wobble = random() * Math.PI * 2;
  }

  function spawnTreasure() {
    const t = free(treasure);
    if (t === null) return;
    let x = 0;
    let y = 0;
    for (let tries = 0; tries < 12; tries += 1) {
      x = 80 + random() * (FIELD.width - 160);
      y = 100 + random() * (FIELD.height - 200);
      let clear = true;
      for (const isle of ISLANDS) {
        if (dist2(x, y, isle.x, isle.y) < (isle.r + 50) * (isle.r + 50)) { clear = false; break; }
      }
      if (clear) break;
    }
    t.active = true;
    t.x = x;
    t.y = y;
    t.kind = random() < 0.6 ? 0 : 1; // 0 chest of gold, 1 rum barrel
    t.bob = random() * Math.PI * 2;
  }

  function fireBall(x, y, angle, fromPlayer) {
    const b = free(balls);
    if (b === null) return;
    b.active = true;
    b.x = x;
    b.y = y;
    b.vx = Math.cos(angle) * CANNON.speed;
    b.vy = Math.sin(angle) * CANNON.speed;
    b.dist = 0;
    b.fromPlayer = fromPlayer;
  }

  function fireBroadside(x, y, angle, fromPlayer) {
    for (let i = -1; i <= 1; i += 1) {
      fireBall(x, y, angle + i * CANNON.spread, fromPlayer);
    }
    burst(x, y, 1, 6, 60, 0.7); // powder smoke at the muzzles
  }

  function reset() {
    player.x = FIELD.width / 2;
    player.y = FIELD.height / 2 + 80;
    player.heading = -Math.PI / 2;
    player.speed = 0;
    player.sail = 2;
    player.hull = SHIP.hull;
    player.crew = SHIP.crew;
    player.gold = SHIP.goldStart;
    player.rum = SHIP.rumStart;
    player.powder = SHIP.powderStart;
    player.cooldown = 0;
    player.invulnerable = 0;
    player.docked = -1;
    player.dockTimer = 0;
    wind.angle = random() * Math.PI * 2;
    wind.targetAngle = wind.angle;
    wind.strength = 0.7;
    wind.targetStrength = 0.7;
    wind.timer = WIND.changeEvery;
    storm.x = 200 + random() * 300;
    storm.y = 120 + random() * 120;
    storm.vx = STORM.speed * (random() < 0.5 ? 1 : -1);
    storm.vy = STORM.speed * 0.6;
    for (const e of enemies) e.active = false;
    for (const b of balls) b.active = false;
    for (const t of treasure) t.active = false;
    for (const p of particles) p.active = false;
    state.score = 0;
    state.sunk = 0;
    state.collected = 0;
    state.wave = 1;
    state.elapsed = 0;
    state.enemyTimer = 4;
    state.treasureTimer = 1;
    state.aimX = player.x;
    state.aimY = player.y - 200;
    spawnEnemy(true);
    spawnEnemy(true);
    spawnTreasure();
    spawnTreasure();
    spawnTreasure();
  }

  function cargoUnits() {
    return player.gold * 0.2 + player.rum + player.powder * 0.1;
  }

  function morale() {
    return Math.max(20, Math.min(100, 55 + player.gold / 8 - (SHIP.hull - player.hull) * 0.45));
  }

  /**
   * One fixed step. `helm` is { turn, sail, fire, aimX, aimY }: turn -1..1 (port/starboard),
   * sail -1/0/1 (lower/hold/raise, applied once per call), fire true to loose a broadside at
   * the aim point. With `harmless` set (the title screen's backdrop) nothing can hurt the
   * captain and nothing scores.
   */
  function step(dt, helm, harmless) {
    let events = 0;
    state.elapsed += dt;
    state.wave = Math.min(WAVE.max, 1 + Math.floor(state.elapsed / WAVE.seconds));
    state.aimX = helm.aimX;
    state.aimY = helm.aimY;

    // The wind gusts and swings: it decides how fast any sail can carry you.
    wind.timer -= dt;
    if (wind.timer <= 0) {
      wind.timer = WIND.changeEvery;
      wind.targetAngle = wind.angle + (random() - 0.5) * 2.2;
      wind.targetStrength = WIND.strengthMin + random() * (WIND.strengthMax - WIND.strengthMin);
    }
    wind.angle += (wind.targetAngle - wind.angle) * Math.min(1, dt * 0.25);
    wind.strength += (wind.targetStrength - wind.strength) * Math.min(1, dt * 0.25);

    // Sails up or down, then the helm: a ship only answers the rudder while she has way.
    if (helm.sail !== 0) {
      player.sail = Math.max(0, Math.min(SAILS.max, player.sail + helm.sail));
    }
    const alignment = Math.cos(player.heading - wind.angle); // 1 with the wind, -1 into it
    const windFactor = WIND.intoWind + (WIND.withWind - WIND.intoWind) * ((alignment + 1) / 2);
    const cargoDrag = Math.min(CARGO.maxSpeedLoss, cargoUnits() * CARGO.speedPerUnit);
    let target = player.sail * SHIP.accel * windFactor * wind.strength - cargoDrag;
    if (target < 0) target = 0;
    if (target > SHIP.maxSpeed) target = SHIP.maxSpeed;
    const inStorm = dist2(player.x, player.y, storm.x, storm.y) < STORM.radius * STORM.radius;
    if (inStorm) target *= STORM.slowFactor;
    player.speed += (target - player.speed) * Math.min(1, dt * 1.1);
    const way = 0.35 + 0.65 * (player.speed / SHIP.maxSpeed);
    player.heading += helm.turn * SHIP.turnRate * way * dt;
    player.x += Math.cos(player.heading) * player.speed * dt;
    player.y += Math.sin(player.heading) * player.speed * dt;
    if (player.x < 40) { player.x = 40; player.speed *= 0.5; }
    if (player.x > FIELD.width - 40) { player.x = FIELD.width - 40; player.speed *= 0.5; }
    if (player.y < 70) { player.y = 70; player.speed *= 0.5; }
    if (player.y > FIELD.height - 30) { player.y = FIELD.height - 30; player.speed *= 0.5; }
    if (player.cooldown > 0) player.cooldown -= dt;
    if (player.invulnerable > 0) player.invulnerable -= dt;

    // The storm drifts across the chart and batters anything caught inside it.
    storm.x += storm.vx * dt;
    storm.y += storm.vy * dt;
    if (storm.x < 80 || storm.x > FIELD.width - 80) storm.vx = -storm.vx;
    if (storm.y < 80 || storm.y > FIELD.height - 80) storm.vy = -storm.vy;
    if (inStorm && !harmless) {
      player.hull -= STORM.damagePerSecond * dt;
      if (player.hull <= 0) {
        player.hull = 0;
        return EVENT_OVER;
      }
    }

    // Islands and rocks: a grounding costs hull, and the ship bounces off.
    const obstacles = [];
    for (const isle of ISLANDS) obstacles.push({ x: isle.x, y: isle.y, r: isle.r * 0.85, damage: 8 });
    for (const rock of ROCKS) obstacles.push({ x: rock.x, y: rock.y, r: rock.r, damage: 6 });
    for (const ob of obstacles) {
      const d2 = dist2(player.x, player.y, ob.x, ob.y);
      const min = SHIP.radius + ob.r;
      if (d2 < min * min) {
        const d = Math.sqrt(d2) || 1;
        const nx = (player.x - ob.x) / d;
        const ny = (player.y - ob.y) / d;
        player.x = ob.x + nx * min;
        player.y = ob.y + ny * min;
        player.speed *= 0.4;
        if (player.invulnerable <= 0 && !harmless) {
          player.hull -= ob.damage;
          player.invulnerable = 1;
          events |= EVENT_HIT;
          burst(player.x, player.y, 0, 10, 90, 0.6);
          if (player.hull <= 0) {
            player.hull = 0;
            return events | EVENT_OVER;
          }
        }
      }
    }

    // Docked at a friendly port: the hull is patched and rum is sold for gold.
    player.docked = -1;
    for (let i = 0; i < ISLANDS.length; i += 1) {
      const isle = ISLANDS[i];
      if (!isle.port) continue;
      if (dist2(player.x, player.y, isle.x, isle.y) < (isle.r + 44) * (isle.r + 44)) {
        player.docked = i;
        if (!harmless) {
          player.hull = Math.min(SHIP.hull, player.hull + CARGO.repairRate * dt);
          player.dockTimer += dt;
          if (player.dockTimer >= 1 && player.rum >= CARGO.rumSellRate) {
            player.dockTimer -= 1;
            player.rum -= CARGO.rumSellRate;
            const earned = CARGO.rumSellRate * CARGO.rumPrice;
            player.gold += earned;
            state.score += earned;
          }
        }
        break;
      }
    }

    // Loose a broadside at the aim point, if there is powder for it.
    if (helm.fire && player.cooldown <= 0 && player.powder >= CANNON.powderPerShot && !harmless) {
      player.powder -= CANNON.powderPerShot;
      player.cooldown = CANNON.cooldown;
      const angle = angleTo(player.x, player.y, helm.aimX, helm.aimY);
      fireBroadside(
        player.x + Math.cos(player.heading) * SHIP.radius,
        player.y + Math.sin(player.heading) * SHIP.radius,
        angle, true,
      );
      events |= EVENT_FIRE;
    }

    // Rival ships close in, circle, and fire back.
    state.enemyTimer -= dt;
    if (state.enemyTimer <= 0) {
      const alive = enemies.filter((e) => e.active).length;
      if (alive < Math.min(ENEMY.maxAlive, 1 + state.wave)) spawnEnemy(true);
      const interval = Math.max(ENEMY.spawnIntervalMin, ENEMY.spawnInterval - (state.wave - 1) * 0.7);
      state.enemyTimer = interval;
    }
    for (const e of enemies) {
      if (!e.active) continue;
      e.wobble += dt;
      const d = Math.sqrt(dist2(e.x, e.y, player.x, player.y)) || 1;
      const toPlayer = angleTo(e.x, e.y, player.x, player.y);
      // Close to firing range, then hold off and shoot; far away, sail straight in.
      const want = d > ENEMY.fireRange ? toPlayer : toPlayer + Math.PI / 2.6;
      e.heading = turnToward(e.heading, want, 1.6 * dt);
      const espeed = e.speed * (0.75 + 0.25 * Math.sin(e.wobble * 0.8));
      e.x += Math.cos(e.heading) * espeed * dt;
      e.y += Math.sin(e.heading) * espeed * dt;
      if (e.x < 30) e.x = 30;
      if (e.x > FIELD.width - 30) e.x = FIELD.width - 30;
      if (e.y < 60) e.y = 60;
      if (e.y > FIELD.height - 20) e.y = FIELD.height - 20;
      e.cooldown -= dt;
      if (e.cooldown <= 0 && d < ENEMY.fireRange && !harmless) {
        e.cooldown = ENEMY.fireCooldown + random() * 1.2;
        // Lead the captain a little: aim where she will be when the balls arrive.
        const flight = d / CANNON.speed;
        const tx = player.x + Math.cos(player.heading) * player.speed * flight;
        const ty = player.y + Math.sin(player.heading) * player.speed * flight;
        fireBall(e.x, e.y, angleTo(e.x, e.y, tx, ty), false);
      }
    }

    // Cannonballs fly, splash out at range, and hit what they meet.
    for (const b of balls) {
      if (!b.active) continue;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.dist += CANNON.speed * dt;
      if (b.dist > CANNON.range || b.x < 0 || b.x > FIELD.width || b.y < 0 || b.y > FIELD.height) {
        if (b.dist <= CANNON.range) burst(b.x, b.y, 0, 5, 50, 0.5);
        b.active = false;
        continue;
      }
      if (b.fromPlayer) {
        for (const e of enemies) {
          if (!e.active) continue;
          if (dist2(b.x, b.y, e.x, e.y) < (ENEMY.radius + CANNON.ballRadius) * (ENEMY.radius + CANNON.ballRadius)) {
            b.active = false;
            e.hull -= 1;
            burst(b.x, b.y, 2, 12, 120, 0.7);
            if (e.hull <= 0) {
              e.active = false;
              state.sunk += 1;
              state.score += ENEMY.score;
              player.gold += ENEMY.gold;
              player.powder += ENEMY.powder;
              burst(e.x, e.y, 3, 26, 160, 1.1);
              burst(e.x, e.y, 1, 14, 80, 1.2);
              events |= EVENT_SINK;
            }
            break;
          }
        }
      } else if (!harmless && player.invulnerable <= 0) {
        if (dist2(b.x, b.y, player.x, player.y) < (SHIP.radius + CANNON.ballRadius) * (SHIP.radius + CANNON.ballRadius)) {
          b.active = false;
          player.hull -= 12;
          player.invulnerable = 1;
          events |= EVENT_HIT;
          burst(b.x, b.y, 2, 10, 110, 0.6);
          if (player.hull <= 0) {
            player.hull = 0;
            return events | EVENT_OVER;
          }
        }
      }
    }

    // Treasure drifts on the swell; sailing over it takes it aboard.
    state.treasureTimer -= dt;
    if (state.treasureTimer <= 0) {
      if (treasure.filter((t) => t.active).length < TREASURE.maxAlive) spawnTreasure();
      state.treasureTimer = TREASURE.spawnInterval;
    }
    for (const t of treasure) {
      if (!t.active) continue;
      t.bob += dt * 2;
      if (dist2(t.x, t.y, player.x, player.y) < (SHIP.radius + TREASURE.radius) * (SHIP.radius + TREASURE.radius)) {
        t.active = false;
        state.collected += 1;
        if (t.kind === 0) {
          player.gold += TREASURE.gold;
          state.score += TREASURE.gold;
        } else {
          player.rum += TREASURE.rum;
          player.powder += TREASURE.powder;
          state.score += 6;
        }
        burst(t.x, t.y, 4, 10, 70, 0.7);
        events |= EVENT_COIN;
      }
    }

    // Particles fade.
    for (const p of particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) { p.active = false; continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.98;
      p.vy *= 0.98;
    }
    return events;
  }

  reset();
  return { state, reset, step, cargoUnits, morale };
}
