// Every tuning number and colour for Emberfall in one place. The playfield is a fixed
// 1280x800 logical area; the renderer scales it to the window, so no rule below depends on
// the screen size. A full day lasts DAY_SECONDS of real play.

export const VIEW = { width: 1280, height: 800 };
export const WORLD = { width: 2600, height: 1900 };
export const STEP = 1 / 60;
export const DAY_SECONDS = 150;
export const MINUTES_PER_DAY = 1440;

export const PLAYER = {
  radius: 14,
  walkSpeed: 205,
  sprintSpeed: 305,
  swingRange: 78,
  swingArc: 1.9,
  swingTime: 0.34,
  swingCooldown: 0.42,
  gatherDamage: 1,
  handDamage: 8,
  maxHealth: 100,
  maxHunger: 100,
  maxWarmth: 100,
};

export const NEEDS = {
  /** Hunger points lost per second while walking. */
  hungerDrain: 0.34,
  /** Hunger drain per second while sprinting. */
  hungerSprintDrain: 0.85,
  /** Health regained per second while well fed and warm. */
  healthRegen: 1.6,
  /** Health lost per second while starving. */
  starveDamage: 2.2,
  /** Warmth lost per second at night, away from firelight. */
  coldDrain: 1.4,
  /** Warmth lost per second in rain, away from firelight. */
  rainColdDrain: 2.4,
  /** Warmth regained per second near a campfire or while carrying a lit torch. */
  warmthRegen: 7,
};

export const TREE = { hp: 3, woodMin: 2, woodMax: 3, radius: 11 };
export const ROCK = { hp: 3, stoneMin: 2, stoneMax: 3, radius: 15 };
export const BUSH = { berries: 3, regrowSeconds: 70 };
export const MUSHROOM = { countMin: 1, countMax: 2, regrowSeconds: 90 };
export const GRASS = { fiber: 1 };

export const WOLF = {
  radius: 15,
  hp: 30,
  speed: 168,
  damage: 9,
  attackCooldown: 1.1,
  attackRange: 40,
  /** How close a wolf dares to come to a burning campfire. */
  fireKeepOut: 132,
  meatDrop: 2,
  peltDrop: 1,
};

export const DEER = {
  radius: 13,
  hp: 20,
  speed: 150,
  fleeSpeed: 265,
  fleeRange: 170,
  meatDrop: 3,
};

/** A campfire's fuel: 100 is a full fire; it burns 1 per second, 2 in rain. */
export const FIRE = { maxFuel: 100, burnPerSecond: 1, rainBurnPerSecond: 2, lightRadius: 215, refuelPerWood: 30 };
export const WALL = { hp: 45, width: 64, height: 18 };

export const PALETTE = {
  grass: '#5d8a46',
  grassLight: '#6d9c52',
  grassDark: '#4a7439',
  dirt: '#8a6b46',
  dirtDark: '#77592f',
  sand: '#c9b078',
  water: '#3f7d96',
  waterDeep: '#2f647d',
  pine: '#2c5a34',
  pineLight: '#3a7343',
  oak: '#4e7d33',
  oakLight: '#639543',
  trunk: '#6b4a2c',
  rock: '#8d8d94',
  rockDark: '#6f6f77',
  berry: '#c0392b',
  playerCloak: '#b4762a',
  playerHood: '#8a5a1d',
  wolf: '#4a4a55',
  wolfDark: '#33333d',
  deer: '#a97e4f',
  flame: '#ff9d2e',
  flameCore: '#ffd94d',
  night: '#0a1230',
  panel: '#2a2018',
  panelEdge: '#6b543a',
  parchment: '#f2e3c2',
  text: '#f5edd8',
  muted: '#b8a888',
  health: '#d84a3a',
  hunger: '#e8912d',
  warmth: '#5fb4d9',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'emberfall.best';
