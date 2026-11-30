// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. The sea is a chart: grid lines, a compass rose, dotted routes, named islands and
// ports, and every ship, ball and splash is drawn from the state, nothing from a file.
import { CANNON, FIELD, FONT, FONT_DISPLAY, ISLANDS, PALETTE, ROCKS, SHIP } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const TAU = Math.PI * 2;

function compassPoint(angle) {
  const points = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'];
  const index = Math.round(((angle % TAU) + TAU) % TAU / (Math.PI / 4)) % 8;
  return points[index];
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function font(size, display) {
    const key = `${display ? 'd' : ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${display ? 'bold ' : ''}${size}px ${display ? FONT_DISPLAY : FONT}`);
    return fonts.get(key);
  }
  function text(value, x, y, size, color, align, display) {
    context.font = font(size, display);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }
  function bar(x, y, width, height, fraction, good, warn, bad) {
    context.fillStyle = 'rgba(0,0,0,0.45)';
    context.fillRect(x, y, width, height);
    const color = fraction > 0.55 ? good : fraction > 0.28 ? warn : bad;
    context.fillStyle = color;
    context.fillRect(x + 1, y + 1, Math.max(0, (width - 2) * Math.max(0, Math.min(1, fraction))), height - 2);
  }

  function drawSea(state) {
    const g = context.createLinearGradient(0, 0, 0, FIELD.height);
    g.addColorStop(0, PALETTE.seaShallow);
    g.addColorStop(1, PALETTE.seaDeep);
    context.fillStyle = g;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Chart grid and its edge labels: this is a charted sea, not an empty one.
    context.strokeStyle = PALETTE.chartLine;
    context.lineWidth = 1;
    context.beginPath();
    for (let x = 80; x < FIELD.width; x += 80) { context.moveTo(x, 56); context.lineTo(x, FIELD.height); }
    for (let y = 136; y < FIELD.height; y += 80) { context.moveTo(0, y); context.lineTo(FIELD.width, y); }
    context.stroke();
    context.fillStyle = PALETTE.chartText;
    context.font = font(13);
    context.textAlign = 'left';
    context.fillText('24°10′N', 10, 76);
    context.fillText('23°55′N', 10, FIELD.height - 36);
    context.textAlign = 'right';
    context.fillText('71°20′W', FIELD.width - 10, FIELD.height - 36);
    // A slow swell: long sine lines drifting with the clock.
    context.strokeStyle = PALETTE.seaLine;
    context.lineWidth = 2;
    for (let row = 0; row < 5; row += 1) {
      const y0 = 110 + row * 130;
      context.beginPath();
      for (let x = 0; x <= FIELD.width; x += 32) {
        const y = y0 + Math.sin(x / 170 + state.elapsed * 0.7 + row * 1.7) * 9;
        if (x === 0) context.moveTo(x, y);
        else context.lineTo(x, y);
      }
      context.stroke();
    }
    // The dotted route the chart promises: captain to the nearest treasure, then to port.
    let target = null;
    let best = Infinity;
    for (const t of state.treasure) {
      if (!t.active) continue;
      const dx = t.x - state.player.x;
      const dy = t.y - state.player.y;
      const d = dx * dx + dy * dy;
      if (d < best) { best = d; target = t; }
    }
    if (target) {
      context.strokeStyle = 'rgba(242, 201, 76, 0.5)';
      context.setLineDash([2, 10]);
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(state.player.x, state.player.y);
      context.lineTo(target.x, target.y);
      context.stroke();
      context.setLineDash([]);
    }
  }

  function drawIslands(state) {
    for (const isle of ISLANDS) {
      // Sand, palms, and a name on the chart.
      context.fillStyle = PALETTE.sandDark;
      context.beginPath();
      context.ellipse(isle.x, isle.y, isle.r, isle.r * 0.72, 0.3, 0, TAU);
      context.fill();
      context.fillStyle = PALETTE.sand;
      context.beginPath();
      context.ellipse(isle.x, isle.y, isle.r * 0.86, isle.r * 0.6, 0.3, 0, TAU);
      context.fill();
      const palms = 3 + Math.floor(isle.r / 22);
      for (let i = 0; i < palms; i += 1) {
        const a = (i / palms) * TAU + 0.6;
        const px = isle.x + Math.cos(a) * isle.r * 0.45;
        const py = isle.y + Math.sin(a) * isle.r * 0.32;
        context.strokeStyle = PALETTE.palmDark;
        context.lineWidth = 3;
        context.beginPath();
        context.moveTo(px, py);
        context.lineTo(px + 3, py - 14);
        context.stroke();
        context.strokeStyle = PALETTE.palm;
        context.lineWidth = 2.5;
        for (let f = 0; f < 3; f += 1) {
          const fa = -Math.PI / 2 + (f - 1) * 0.7;
          context.beginPath();
          context.moveTo(px + 3, py - 14);
          context.quadraticCurveTo(px + 3 + Math.cos(fa) * 12, py - 14 + Math.sin(fa) * 8, px + 3 + Math.cos(fa) * 18, py - 14 + Math.sin(fa) * 14);
          context.stroke();
        }
      }
      context.fillStyle = PALETTE.chartText;
      context.font = font(15, true);
      context.textAlign = 'center';
      context.fillText(isle.name, isle.x, isle.y + isle.r * 0.72 + 16);
      if (isle.port) {
        // An anchor marks a friendly port: dock here to patch the hull and sell rum.
        const ax = isle.x;
        const ay = isle.y - isle.r * 0.72 - 26;
        context.strokeStyle = PALETTE.parchment;
        context.lineWidth = 3;
        context.beginPath();
        context.arc(ax, ay + 8, 7, 0, Math.PI);
        context.moveTo(ax, ay - 6);
        context.lineTo(ax, ay + 12);
        context.moveTo(ax - 8, ay - 2);
        context.lineTo(ax + 8, ay - 2);
        context.stroke();
        context.fillStyle = PALETTE.gold;
        context.font = font(13, true);
        context.textAlign = 'center';
        context.fillText('PORT', ax, ay + 30);
      }
    }
    for (const rock of ROCKS) {
      context.fillStyle = '#3a4149';
      context.beginPath();
      context.moveTo(rock.x - rock.r, rock.y + rock.r * 0.4);
      context.lineTo(rock.x - rock.r * 0.4, rock.y - rock.r * 0.7);
      context.lineTo(rock.x + rock.r * 0.5, rock.y - rock.r * 0.5);
      context.lineTo(rock.x + rock.r, rock.y + rock.r * 0.3);
      context.lineTo(rock.x + rock.r * 0.3, rock.y + rock.r * 0.6);
      context.closePath();
      context.fill();
      context.strokeStyle = 'rgba(255,255,255,0.35)';
      context.lineWidth = 2;
      context.beginPath();
      context.ellipse(rock.x, rock.y + rock.r * 0.5, rock.r + 6, rock.r * 0.45, 0, 0, TAU);
      context.stroke();
    }
  }

  function drawStorm(state) {
    const s = state.storm;
    const g = context.createRadialGradient(s.x, s.y, 8, s.x, s.y, 90);
    g.addColorStop(0, 'rgba(30, 40, 60, 0.85)');
    g.addColorStop(1, 'rgba(30, 40, 60, 0)');
    context.fillStyle = g;
    context.beginPath();
    context.arc(s.x, s.y, 90, 0, TAU);
    context.fill();
    context.strokeStyle = 'rgba(200, 210, 230, 0.5)';
    context.lineWidth = 2;
    for (let i = 0; i < 3; i += 1) {
      const r = 26 + i * 22;
      context.beginPath();
      context.arc(s.x, s.y, r, state.elapsed * 0.9 + i, state.elapsed * 0.9 + i + Math.PI * 1.3);
      context.stroke();
    }
    text('STORM', s.x, s.y - 96, 13, PALETTE.muted, 'center', true);
  }

  function drawTreasure(state) {
    for (const t of state.treasure) {
      if (!t.active) continue;
      const bob = Math.sin(t.bob) * 3;
      const y = t.y + bob;
      context.fillStyle = 'rgba(242, 201, 76, 0.25)';
      context.beginPath();
      context.arc(t.x, y, 22 + Math.sin(t.bob) * 2, 0, TAU);
      context.fill();
      if (t.kind === 0) {
        context.fillStyle = PALETTE.woodDark;
        context.fillRect(t.x - 13, y - 9, 26, 18);
        context.fillStyle = PALETTE.goldDark;
        context.fillRect(t.x - 13, y - 12, 26, 7);
        context.fillStyle = PALETTE.gold;
        context.fillRect(t.x - 2, y - 12, 4, 7);
        context.fillStyle = '#fff2b0';
        context.beginPath();
        context.arc(t.x, y - 14, 3, 0, TAU);
        context.fill();
      } else {
        context.fillStyle = PALETTE.wood;
        context.beginPath();
        context.arc(t.x, y, 12, 0, TAU);
        context.fill();
        context.strokeStyle = PALETTE.woodDark;
        context.lineWidth = 2;
        context.beginPath();
        context.arc(t.x, y, 12, 0, TAU);
        context.moveTo(t.x - 12, y - 4);
        context.lineTo(t.x + 12, y - 4);
        context.moveTo(t.x - 12, y + 4);
        context.lineTo(t.x + 12, y + 4);
        context.stroke();
      }
    }
  }

  function drawShip(x, y, heading, scale, enemy, firing, time, hullFrac) {
    context.save();
    context.translate(x, y);
    context.rotate(heading + Math.PI / 2);
    context.scale(scale, scale);
    // Wake: foam the hull leaves behind.
    context.fillStyle = 'rgba(255, 255, 255, 0.28)';
    context.beginPath();
    context.moveTo(-7, 26);
    context.lineTo(0, 44 + Math.sin(time * 3) * 3);
    context.lineTo(7, 26);
    context.closePath();
    context.fill();
    // Hull: a longboat curve with a gold trim stripe and cannon ports.
    context.fillStyle = enemy ? PALETTE.enemyHull : PALETTE.playerHull;
    context.beginPath();
    context.moveTo(0, -34);
    context.quadraticCurveTo(15, -18, 13, 8);
    context.quadraticCurveTo(12, 26, 0, 30);
    context.quadraticCurveTo(-12, 26, -13, 8);
    context.quadraticCurveTo(-15, -18, 0, -34);
    context.fill();
    context.strokeStyle = enemy ? '#7a2e22' : PALETTE.playerTrim;
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(-12, 6);
    context.lineTo(12, 6);
    context.stroke();
    context.fillStyle = '#141414';
    for (const side of [-1, 1]) {
      for (const cy of [-12, 0, 12]) {
        context.beginPath();
        context.arc(side * 12, cy, 2.4, 0, TAU);
        context.fill();
      }
    }
    // Deck planks.
    context.strokeStyle = 'rgba(0,0,0,0.25)';
    context.lineWidth = 1;
    for (const dy of [-22, -10, 2, 14, 24]) {
      context.beginPath();
      context.moveTo(-9, dy);
      context.lineTo(9, dy);
      context.stroke();
    }
    // Masts and billowing sails.
    const billow = Math.sin(time * 2.2) * 2;
    for (const mast of [-14, 8]) {
      context.strokeStyle = '#3a2412';
      context.lineWidth = 2.5;
      context.beginPath();
      context.moveTo(0, mast - 4);
      context.lineTo(0, mast + 4);
      context.stroke();
      context.fillStyle = enemy ? PALETTE.enemySail : PALETTE.playerSail;
      context.beginPath();
      context.moveTo(-13, mast - 2);
      context.quadraticCurveTo(0, mast - 8 - billow, 13, mast - 2);
      context.quadraticCurveTo(0, mast + 8 + billow, -13, mast - 2);
      context.fill();
      context.strokeStyle = 'rgba(0,0,0,0.25)';
      context.lineWidth = 1;
      context.beginPath();
      context.moveTo(0, mast - 6);
      context.lineTo(0, mast + 6);
      context.stroke();
    }
    // The black flag at the stern, skull and crossbones in white.
    context.strokeStyle = '#3a2412';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(0, 30);
    context.lineTo(0, 44);
    context.stroke();
    const flutter = Math.sin(time * 5) * 2;
    context.fillStyle = enemy ? '#7a1f16' : PALETTE.flag;
    context.beginPath();
    context.moveTo(0, 30);
    context.lineTo(16 + flutter, 33);
    context.lineTo(0, 38);
    context.closePath();
    context.fill();
    context.fillStyle = '#f5f5f5';
    context.beginPath();
    context.arc(6, 33.5, 2.2, 0, TAU);
    context.fill();
    // Muzzle flash while a broadside is going out.
    if (firing) {
      context.fillStyle = PALETTE.fireHot;
      context.beginPath();
      context.arc(0, -36, 7, 0, TAU);
      context.fill();
      context.fillStyle = PALETTE.fire;
      context.beginPath();
      context.arc(0, -36, 4, 0, TAU);
      context.fill();
    }
    context.restore();
    // Hull damage smoke.
    if (hullFrac !== undefined && hullFrac < 0.45) {
      context.fillStyle = 'rgba(40,40,40,0.4)';
      context.beginPath();
      context.arc(x - 8, y - 14, 6 + Math.sin(time * 4) * 2, 0, TAU);
      context.fill();
    }
  }

  function drawBalls(state) {
    for (const b of state.balls) {
      if (!b.active) continue;
      context.strokeStyle = 'rgba(255,255,255,0.35)';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(b.x - b.vx * 0.03, b.y - b.vy * 0.03);
      context.lineTo(b.x, b.y);
      context.stroke();
      context.fillStyle = PALETTE.cannonBall;
      context.beginPath();
      context.arc(b.x, b.y, CANNON.ballRadius, 0, TAU);
      context.fill();
    }
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      if (!p.active) continue;
      const frac = p.life / p.maxLife;
      if (p.kind === 0) context.fillStyle = `rgba(220, 240, 250, ${0.7 * frac})`;
      else if (p.kind === 1) context.fillStyle = `rgba(220, 220, 210, ${0.45 * frac})`;
      else if (p.kind === 2) context.fillStyle = `rgba(255, 190, 60, ${frac})`;
      else if (p.kind === 3) context.fillStyle = `rgba(255, ${Math.floor(120 * frac)}, 40, ${frac})`;
      else context.fillStyle = `rgba(242, 201, 76, ${frac})`;
      context.beginPath();
      context.arc(p.x, p.y, p.size * (p.kind === 1 ? 2 - frac : frac + 0.4), 0, TAU);
      context.fill();
    }
  }

  /** The dotted cannon arc on the water: bow to aim point, sagging like a fired shot. */
  function drawAimArc(state) {
    const p = state.player;
    const dx = state.aimX - p.x;
    const dy = state.aimY - p.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d < 30) return;
    const range = Math.min(d, CANNON.range);
    const ux = dx / d;
    const uy = dy / d;
    const ex = p.x + ux * range;
    const ey = p.y + uy * range;
    const mx = (p.x + ex) / 2 - uy * 26;
    const my = (p.y + ey) / 2 + ux * 26;
    context.strokeStyle = 'rgba(255, 210, 60, 0.85)';
    context.setLineDash([3, 9]);
    context.lineWidth = 2.5;
    context.beginPath();
    context.moveTo(p.x, p.y);
    context.quadraticCurveTo(mx, my, ex, ey);
    context.stroke();
    context.setLineDash([]);
    // The landing mark: an X where the balls will fall.
    context.strokeStyle = 'rgba(255, 210, 60, 0.9)';
    context.lineWidth = 2.5;
    context.beginPath();
    context.moveTo(ex - 7, ey - 7);
    context.lineTo(ex + 7, ey + 7);
    context.moveTo(ex + 7, ey - 7);
    context.lineTo(ex - 7, ey + 7);
    context.stroke();
  }

  function drawHud(state, shipInfo) {
    const p = state.player;
    // Parchment top bar.
    context.fillStyle = PALETTE.parchment;
    context.fillRect(0, 0, FIELD.width, 56);
    context.fillStyle = PALETTE.parchmentDark;
    context.fillRect(0, 52, FIELD.width, 4);
    context.fillStyle = PALETTE.ink;
    text('⚓ BLACKTIDE', 16, 36, 26, PALETTE.ink, 'left', true);
    text(`Gold ${p.gold}`, 250, 36, 22, PALETTE.ink, 'left', true);
    text(`Score ${state.score}`, 400, 36, 22, PALETTE.ink, 'left', true);
    text(`Wave ${state.wave}`, 540, 36, 22, PALETTE.ink, 'left', true);
    // Wind compass, centre-right of the bar.
    const cx = 700;
    const cy = 28;
    context.strokeStyle = PALETTE.ink;
    context.lineWidth = 2;
    context.beginPath();
    context.arc(cx, cy, 19, 0, TAU);
    context.stroke();
    text('N', cx, cy - 23, 12, PALETTE.ink, 'center', true);
    const wa = state.wind.angle;
    context.strokeStyle = '#b03a2e';
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(cx - Math.cos(wa) * 12, cy - Math.sin(wa) * 12);
    context.lineTo(cx + Math.cos(wa) * 15, cy + Math.sin(wa) * 15);
    context.stroke();
    context.fillStyle = '#b03a2e';
    context.beginPath();
    context.arc(cx + Math.cos(wa) * 15, cy + Math.sin(wa) * 15, 3, 0, TAU);
    context.fill();
    text(`Wind ${compassPoint(wa)} ${Math.round(state.wind.strength * 14)}kt`, cx + 28, 36, 18, PALETTE.ink, 'left', true);
    // Hull bar, far right.
    text('Hull', 1010, 36, 18, PALETTE.ink, 'left', true);
    bar(1060, 18, 150, 20, p.hull / SHIP.hull, PALETTE.hullGood, PALETTE.hullWarn, PALETTE.hullBad);
    text(`${Math.ceil(p.hull)}`, 1218, 36, 18, PALETTE.ink, 'left', true);
  }

  function drawCrewPanel(state, shipInfo) {
    const p = state.player;
    const x = 1010;
    const y = 72;
    const w = 246;
    const h = 268;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, w, h);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 3;
    context.strokeRect(x, y, w, h);
    context.fillStyle = PALETTE.gold;
    text('CREW & CARGO', x + 14, y + 30, 19, PALETTE.gold, 'left', true);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(x + 14, y + 40);
    context.lineTo(x + w - 14, y + 40);
    context.stroke();
    const rows = [
      ['Captain', 'Mara Vane'],
      ['Crew', `${p.crew} hands`],
      ['Gold', `${p.gold} doubloons`],
      ['Rum', `${p.rum} barrels`],
      ['Powder', `${p.powder} shot`],
      ['Sails', '▲'.repeat(Math.max(0, p.sail)) + '·'.repeat(Math.max(0, 3 - p.sail))],
      ['Speed', `${Math.round(p.speed)} kn`],
    ];
    rows.forEach((row, i) => {
      const ry = y + 66 + i * 24;
      text(row[0], x + 14, ry, 16, PALETTE.muted, 'left');
      text(row[1], x + w - 14, ry, 16, PALETTE.text, 'right');
    });
    text('Morale', x + 14, y + 240, 16, PALETTE.muted, 'left');
    bar(x + 84, y + 226, 140, 14, shipInfo.morale / 100, PALETTE.hullGood, PALETTE.hullWarn, PALETTE.hullBad);
    if (shipInfo.cargoDrag > 0) {
      text(`Heavy hold: −${Math.round(shipInfo.cargoDrag)} speed`, x + 14, y + h - 12, 14, PALETTE.gold, 'left');
    }
    if (p.docked >= 0) {
      text('DOCKED — hull mending, rum selling', x + 14, y + h - 12, 14, PALETTE.hullGood, 'left');
    }
  }

  function drawHints() {
    text('← → steer    ↑ ↓ sails    Space / click fire    P pause', 16, FIELD.height - 14, 16, 'rgba(245, 238, 218, 0.75)', 'left');
    text('Sail with the wind, not into it — heavy cargo slows you, ports pay for rum', FIELD.width - 16, FIELD.height - 14, 16, 'rgba(245, 238, 218, 0.75)', 'right');
  }

  function drawPanel(title, lines, prompt) {
    const width = 560;
    const height = 150 + lines.length * 34 + 66;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 3;
    context.strokeRect(x, y, width, height);
    context.fillStyle = PALETTE.gold;
    text(title, FIELD.width / 2, y + 66, 46, PALETTE.gold, 'center', true);
    lines.forEach((line, i) => {
      text(line, FIELD.width / 2, y + 116 + i * 34, 20, PALETTE.text, 'center');
    });
    text(prompt, FIELD.width / 2, y + height - 30, 20, PALETTE.gold, 'center');
  }

  /** Paint one frame: the charted sea, then the HUD or a panel for the screen. */
  function draw(state, screen, best, shipInfo) {
    const info = shipInfo || { morale: 70, cargoDrag: 0 };
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawSea(state);
    drawIslands(state);
    drawStorm(state);
    drawTreasure(state);
    drawAimArc(state);
    drawBalls(state);
    for (const e of state.enemies) {
      if (!e.active) continue;
      drawShip(e.x, e.y, e.heading, 0.85, true, false, state.elapsed, e.hull / 3);
    }
    const p = state.player;
    const firing = p.cooldown > CANNON.cooldown - 0.18;
    if (p.invulnerable === 0 || Math.floor(p.invulnerable * 10) % 2 === 1) {
      drawShip(p.x, p.y, p.heading, 1, false, firing, state.elapsed, p.hull / SHIP.hull);
    }
    drawParticles(state);
    drawHud(state, info);
    drawCrewPanel(state, info);
    drawHints();
    if (screen === SCREEN_TITLE) {
      drawPanel('BLACKTIDE', [
        'A pirate captain sails a charted sea.',
        'Catch the wind, take the treasure, sink the red sails.',
        `Best score ${best}`,
      ], 'Press Space or click to set sail');
    } else if (screen === SCREEN_PAUSED) {
      drawPanel('Becalmed', ['The sea waits for you.'], 'Press P to sail on');
    } else if (screen === SCREEN_OVER) {
      drawPanel('The Blacktide Claims Another', [
        `Score ${state.score}   •   Gold ${p.gold}   •   Ships sunk ${state.sunk}`,
        `Best score ${best}`,
      ], 'Press Space or click to sail again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, view: () => view };
}
