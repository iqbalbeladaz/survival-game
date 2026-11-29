// The four staged scenes behind ?shot=day|night|craft|storm. Each one sets the real game
// state — time of day, weather, the player's pack, fires and walls, wolves on the prowl —
// then runs the simulation forward a short while, so the frame is what a short stretch of
// real play looks like, and the same seed always gives the same frame.

import { STEP } from './config.js';
import { createDeer, createWolf, updateGame } from './entities.js';
import { addFloater, addParticles } from './world.js';
import { SCREEN_PLAY } from './render.js';

/** A still input: no keys, no clicks. The world still moves — wolves hunt, fires burn. */
function stillInput() {
  return { keys: new Set(), pressedKeys: new Set(), clicks: [], mouseWorldX: 0, mouseWorldY: 0 };
}

function movePlayerNear(game, x, y) {
  game.player.x = x;
  game.player.y = y;
}

function givePack(game, items) {
  Object.assign(game.player.inv, items);
}

/** Run the world forward `seconds` with no input, so flames, wolves and particles settle. */
function settle(game, seconds) {
  const input = stillInput();
  for (let i = 0; i < seconds / STEP; i += 1) updateGame(game, input, STEP);
}

function stageDay(game) {
  const { world, player } = game;
  world.minutes = 10 * 60 + 30;
  world.weather = 'clear';
  world.weatherTimer = 60;
  movePlayerNear(game, 700, 900);
  // A tree right in front of the player, mid-chop, and a campfire already burning.
  let tree = null;
  for (const t of world.trees) {
    if (Math.hypot(t.x - 740, t.y - 860) < 120) { tree = t; break; }
  }
  if (!tree) {
    tree = world.trees[0];
    tree.x = 748;
    tree.y = 856;
  }
  tree.hp = 1;
  player.angle = Math.atan2(tree.y - player.y, tree.x - player.x);
  player.swingAngle = player.angle;
  player.swingTimer = 0.2;
  world.campfires.push({ x: 620, y: 830, fuel: 82, flicker: 1 });
  givePack(game, { wood: 6, stone: 4, fiber: 3, berry: 5, mushroom: 2, torch: 1 });
  player.health = 96;
  player.hunger = 78;
  player.warmth = 92;
  player.score = 120;
  world.gathered = 14;
  world.crafted = 1;
  const deer = createDeer(880, 980);
  deer.angle = Math.PI;
  game.deer.push(deer);
  settle(game, 1.2);
  // Re-stage the swing after the settle, so the frame catches the axe mid-chop,
  // with fresh wood chips and the pickup text still in the air.
  player.swingTimer = 0.22;
  player.swingAngle = Math.atan2(tree.y - player.y, tree.x - player.x);
  player.angle = player.swingAngle;
  addParticles(world, tree.x, tree.y - 20, 6, '#a97e4f', 90);
  addFloater(world, tree.x, tree.y - 30, '+2 Wood', '#e8c88a');
  return { screen: SCREEN_PLAY, best: 0 };
}

function stageNight(game) {
  const { world, player } = game;
  world.minutes = 23 * 60 + 10;
  world.weather = 'clear';
  world.weatherTimer = 60;
  movePlayerNear(game, 640, 950);
  world.campfires.push({ x: 640, y: 900, fuel: 64, flicker: 1 });
  givePack(game, { wood: 3, stone: 2, fiber: 2, berry: 2, torch: 1, spear: 1, meat: 2 });
  player.health = 82;
  player.hunger = 54;
  player.warmth = 71;
  player.score = 245;
  world.gathered = 31;
  world.crafted = 2;
  world.wolvesSlain = 1;
  player.angle = -Math.PI / 2;
  // Three ash wolves closing in from the dark, held at the firelight's edge.
  const spots = [[500, 800], [800, 780], [700, 1120]];
  for (const [x, y] of spots) {
    const wolf = createWolf(x, y);
    wolf.walkPhase = 1.5;
    game.wolves.push(wolf);
  }
  world.nightSpawnedForDay = world.day;
  settle(game, 1.6);
  return { screen: SCREEN_PLAY, best: 0 };
}

function stageCraft(game) {
  const { world, player } = game;
  world.minutes = 17 * 60 + 40;
  world.weather = 'clear';
  world.weatherTimer = 60;
  movePlayerNear(game, 660, 920);
  world.campfires.push({ x: 600, y: 860, fuel: 74, flicker: 1 });
  world.walls.push({ x: 560, y: 980, hp: 45, maxHp: 45 });
  world.walls.push({ x: 760, y: 980, hp: 45, maxHp: 45 });
  givePack(game, { wood: 11, stone: 8, fiber: 6, berry: 6, mushroom: 4, meat: 3, pelt: 3, torch: 1, spear: 1 });
  player.health = 100;
  player.hunger = 66;
  player.warmth = 88;
  player.score = 310;
  world.gathered = 42;
  world.crafted = 3;
  game.craftOpen = true;
  const deer = createDeer(900, 780);
  game.deer.push(deer);
  const wolf = createWolf(420, 1080);
  game.wolves.push(wolf);
  world.nightSpawnedForDay = world.day;
  settle(game, 1.2);
  return { screen: SCREEN_PLAY, best: 0 };
}

function stageStorm(game) {
  const { world, player } = game;
  world.minutes = 18 * 60 + 20;
  world.weather = 'rain';
  world.weatherTimer = 50;
  world.rainAmount = 1;
  movePlayerNear(game, 660, 940);
  world.campfires.push({ x: 610, y: 880, fuel: 48, flicker: 1 });
  givePack(game, { wood: 4, stone: 3, fiber: 2, berry: 3, mushroom: 3, torch: 1 });
  player.health = 74;
  player.hunger = 48;
  player.warmth = 58;
  player.score = 190;
  world.gathered = 22;
  world.crafted = 2;
  player.angle = Math.PI * 0.75;
  const wolf = createWolf(830, 760);
  game.wolves.push(wolf);
  world.nightSpawnedForDay = world.day;
  settle(game, 1.4);
  return { screen: SCREEN_PLAY, best: 0 };
}

/**
 * Set the game to the named scene (day, night, craft or storm; any other name is day)
 * and return the screen to draw over it.
 */
export function stageShot(name, game) {
  game.screen = SCREEN_PLAY;
  game.toasts = [];
  if (name === 'night') return stageNight(game);
  if (name === 'craft') return stageCraft(game);
  if (name === 'storm') return stageStorm(game);
  return stageDay(game);
}
