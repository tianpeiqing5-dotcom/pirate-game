// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical
// chart; the renderer scales it to the window, so no rule below depends on screen size.
// Blacktide: a pirate captain sails a charted sea, trades cargo and crew against speed and
// guns, and sinks rival ships for gold.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'blacktide.best';

export const SHIP = {
  radius: 26,
  turnRate: 2.4, // radians per second at full way
  accel: 46, // speed gained per second per sail level, before wind
  maxSpeed: 165,
  hull: 100,
  crew: 12,
  powderStart: 24,
  rumStart: 6,
  goldStart: 0,
};

export const SAILS = { max: 3 };

export const WIND = {
  changeEvery: 14, // seconds between gusts that swing the wind
  strengthMin: 0.45,
  strengthMax: 1,
  // Sailing dead into the wind still makes way, slowly; running with it is fastest.
  intoWind: 0.3,
  withWind: 1.35,
};

export const CANNON = {
  balls: 3, // a broadside fires three balls in a spread
  spread: 0.22, // radians between the outer balls
  speed: 520,
  range: 430,
  cooldown: 0.85, // seconds between broadsides
  powderPerShot: 1,
  damage: 34,
  ballRadius: 5,
};

export const ENEMY = {
  radius: 22,
  hull: 3, // cannon hits to sink
  speed: 95,
  fireRange: 330,
  fireCooldown: 2.4,
  score: 50,
  gold: 18,
  powder: 6,
  spawnInterval: 7, // seconds at wave 1, shrinking per wave
  spawnIntervalMin: 3.2,
  maxAlive: 4,
};

export const TREASURE = {
  radius: 14,
  gold: 12,
  rum: 2,
  powder: 3,
  spawnInterval: 4.5,
  maxAlive: 6,
};

export const CARGO = {
  // Every unit of cargo in the hold costs speed and buys score at port.
  speedPerUnit: 0.55, // speed lost per cargo unit
  maxSpeedLoss: 34,
  rumSellRate: 5, // rum sold per second while docked, 4 gold each
  rumPrice: 4,
  repairRate: 3, // hull per second while docked
};

export const ISLANDS = [
  { x: 150, y: 130, r: 62, name: 'Skull Cay', port: false },
  { x: 940, y: 200, r: 54, name: 'Rum Row', port: true },
  { x: 118, y: 590, r: 58, name: 'Parrot Isle', port: true },
  { x: 1120, y: 600, r: 66, name: "Dead Man's Rest", port: false },
];

export const ROCKS = [
  { x: 430, y: 240, r: 20 },
  { x: 760, y: 480, r: 24 },
  { x: 620, y: 150, r: 16 },
  { x: 950, y: 330, r: 18 },
];

export const STORM = { radius: 90, speed: 26, damagePerSecond: 6, slowFactor: 0.55 };

export const WAVE = { seconds: 60, max: 9 };

export const POOLS = { balls: 48, enemies: 8, treasure: 10, particles: 160 };

export const PALETTE = {
  backdrop: '#071826',
  seaDeep: '#0a3a5c',
  seaShallow: '#12708a',
  seaLine: 'rgba(190, 230, 245, 0.16)',
  chartLine: 'rgba(245, 230, 200, 0.10)',
  chartText: 'rgba(245, 230, 200, 0.55)',
  sand: '#e8c87a',
  sandDark: '#c9a85e',
  palm: '#2e7d4f',
  palmDark: '#1f5c38',
  wood: '#6b4423',
  woodLight: '#8b5a2b',
  woodDark: '#4a2f18',
  parchment: '#f5e6c8',
  parchmentDark: '#d9c49a',
  gold: '#f2c94c',
  goldDark: '#c9962e',
  ink: '#2b1d0e',
  text: '#f5eeda',
  muted: '#b8c4c9',
  playerSail: '#f7f3e3',
  playerHull: '#7a4a21',
  playerTrim: '#f2c94c',
  enemySail: '#c0392b',
  enemyHull: '#5d2a20',
  flag: '#1a1a1a',
  cannonBall: '#141414',
  smoke: 'rgba(220, 220, 210, 0.55)',
  fire: '#ff9a3c',
  fireHot: '#ffd23c',
  hullGood: '#7fc76a',
  hullWarn: '#f2c94c',
  hullBad: '#e5534b',
  panel: 'rgba(20, 26, 34, 0.88)',
  panelEdge: '#8b5a2b',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const FONT_DISPLAY = 'Georgia, "Times New Roman", serif';
