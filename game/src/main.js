// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, play, paused and game over.
//
// ?seed=N fixes the wind and the spawns. ?shot=start|play|battle|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets window.__shotReady for
// a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  EVENT_COIN, EVENT_FIRE, EVENT_HIT, EVENT_OVER, EVENT_SINK, createWorld,
} from './world.js';
import {
  ACTION_CONFIRM, ACTION_FIRE, ACTION_PAUSE, ACTION_SAIL_DOWN, ACTION_SAIL_UP, createInput,
} from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { playSound } from './audio.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, {
      morale: world.morale(),
      cargoDrag: Math.min(34, world.cargoUnits() * 0.55),
    });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const toField = (clientX, clientY) => {
    const rect = canvas.getBoundingClientRect();
    const view = renderer.view();
    return {
      x: (clientX - rect.left - view.x) / view.scale,
      y: (clientY - rect.top - view.y) / view.scale,
    };
  };
  const input = createInput(canvas, toField);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and hits.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    playSound('sail');
    announce('Playing. Mind the wind, Captain.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(`Game over. Score ${world.state.score}. Best ${best}.`);
  }

  function helmFromInput() {
    const actions = input.takeActions();
    let sail = 0;
    if (actions & ACTION_SAIL_UP) sail += 1;
    if (actions & ACTION_SAIL_DOWN) sail -= 1;
    const aim = input.aim();
    const p = world.state.player;
    const aimX = aim.set ? aim.x : p.x + Math.cos(p.heading) * 220;
    const aimY = aim.set ? aim.y : p.y + Math.sin(p.heading) * 220;
    return {
      actions,
      helm: {
        turn: input.direction(),
        sail,
        fire: Boolean(actions & ACTION_FIRE),
        aimX,
        aimY,
      },
    };
  }

  function step() {
    const { actions, helm } = helmFromInput();
    // Space fires in play, but on the title and game-over screens it also sets sail.
    if (actions & (ACTION_CONFIRM | ACTION_FIRE) && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startGame();
      return;
    }
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Becalmed. Paused.');
      return;
    }
    if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
      return;
    }
    if (screen === SCREEN_TITLE) {
      // The title screen sails itself: the backdrop is the living chart.
      const nearest = world.state.enemies.find((e) => e.active);
      const p = world.state.player;
      const demo = {
        turn: 0, sail: 0, fire: false,
        aimX: nearest ? nearest.x : p.x + Math.cos(p.heading) * 220,
        aimY: nearest ? nearest.y : p.y + Math.sin(p.heading) * 220,
      };
      world.step(STEP, demo, true);
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const events = world.step(STEP, helm, false);
    if (events & EVENT_FIRE) playSound('boom');
    if (events & EVENT_COIN) playSound('coin');
    if (events & EVENT_SINK) playSound('sink');
    if (events & EVENT_HIT) {
      playSound('thud');
      announce(world.state.player.hull <= 25 ? 'Hull critical!' : 'Hit! Hull damaged.');
    }
    if (events & EVENT_OVER) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
      step();
      accumulator -= STEP;
      if (screen !== SCREEN_TITLE && screen !== SCREEN_PLAY) {
        accumulator = 0;
        break;
      }
    }
    if (screen !== SCREEN_TITLE && screen !== SCREEN_PLAY) accumulator = 0;
    renderer.draw(world.state, screen, best, {
      morale: world.morale(),
      cargoDrag: Math.min(34, world.cargoUnits() * 0.55),
    });
  }

  // Leaving the tab pauses a running game rather than letting the sea take the ship unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Becalmed. Paused.');
    }
  });

  announce('Blacktide. Press Space or click to set sail.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
