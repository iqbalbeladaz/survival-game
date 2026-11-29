// The island of Emberfall: its terrain, its clock and its weather. The world is generated
// once from a seed — trees, rocks, berry bushes, mushrooms, grass and one pond — and then
// lives on: the clock runs, rain comes and goes, berries regrow, campfires burn down.

import { BUSH, DAY_SECONDS, FIRE, MINUTES_PER_DAY, MUSHROOM, PALETTE, WORLD } from './config.js';
import { createRandom } from './random.js';

export const WEATHER_CLEAR = 'clear';
export const WEATHER_RAIN = 'rain';
export const WEATHER_FOG = 'fog';

const POND = { x: 1980, y: 420, rx: 300, ry: 190 };
const SPAWN = { x: 640, y: 950 };

function insidePond(x, y) {
  const dx = (x - POND.x) / POND.rx;
  const dy = (y - POND.y) / POND.ry;
  return dx * dx + dy * dy < 1;
}

function scatter(rng, count, margin, avoidPond, avoidSpawn) {
  const points = [];
  let guard = 0;
  while (points.length < count && guard < count * 30) {
    guard += 1;
    const x = rng.range(margin, WORLD.width - margin);
    const y = rng.range(margin, WORLD.height - margin);
    if (avoidPond && insidePond(x, y)) continue;
    if (avoidSpawn && Math.hypot(x - SPAWN.x, y - SPAWN.y) < 190) continue;
    points.push({ x, y });
  }
  return points;
}

/** Paint the ground once onto an offscreen canvas: grass, dirt patches, the pond's shore. */
function paintGround(rng) {
  const canvas = document.createElement('canvas');
  canvas.width = WORLD.width;
  canvas.height = WORLD.height;
  const g = canvas.getContext('2d');
  g.fillStyle = PALETTE.grass;
  g.fillRect(0, 0, WORLD.width, WORLD.height);
  for (let i = 0; i < 260; i += 1) {
    const x = rng.range(0, WORLD.width);
    const y = rng.range(0, WORLD.height);
    const r = rng.range(30, 130);
    g.fillStyle = rng.pick([PALETTE.grassLight, PALETTE.grassDark, '#557f3f', '#679452']);
    g.globalAlpha = rng.range(0.25, 0.6);
    g.beginPath();
    g.ellipse(x, y, r, r * rng.range(0.5, 0.8), rng.range(0, Math.PI), 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
  // Dirt clearings around the spawn and a few wandering paths.
  for (const [x, y, r] of [[SPAWN.x, SPAWN.y, 150], [1300, 1200, 110], [900, 500, 90], [1750, 1350, 120]]) {
    g.fillStyle = PALETTE.dirt;
    g.globalAlpha = 0.55;
    g.beginPath();
    g.ellipse(x, y, r, r * 0.7, 0.4, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
  // The pond: sand rim, then deep water.
  g.fillStyle = PALETTE.sand;
  g.beginPath();
  g.ellipse(POND.x, POND.y, POND.rx + 26, POND.ry + 22, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = PALETTE.water;
  g.beginPath();
  g.ellipse(POND.x, POND.y, POND.rx, POND.ry, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = PALETTE.waterDeep;
  g.beginPath();
  g.ellipse(POND.x, POND.y, POND.rx * 0.55, POND.ry * 0.5, 0, 0, Math.PI * 2);
  g.fill();
  return canvas;
}

export function createWorld(rng) {
  const world = {
    rng,
    ground: paintGround(rng),
    pond: POND,
    spawn: SPAWN,
    trees: [],
    rocks: [],
    bushes: [],
    mushrooms: [],
    grassTufts: [],
    flowers: [],
    campfires: [],
    walls: [],
    drops: [],
    particles: [],
    floaters: [],
    day: 1,
    /** Minutes since midnight, 0..1440. A day starts at 08:00. */
    minutes: 8 * 60,
    weather: WEATHER_CLEAR,
    weatherTimer: 45,
    rainAmount: 0,
    fogAmount: 0,
    time: 0,
    wolvesSlain: 0,
    gathered: 0,
    crafted: 0,
    nightSpawnedForDay: 0,
  };
  resetWorld(world);
  return world;
}

export function resetWorld(world) {
  const rng = world.rng;
  world.trees = scatter(rng, 95, 60, true, true).map((p) => ({
    ...p, kind: rng.pick(['pine', 'pine', 'oak']), hp: 3, maxHp: 3, size: rng.range(0.85, 1.25), sway: rng.range(0, Math.PI * 2),
  }));
  world.rocks = scatter(rng, 34, 60, true, true).map((p) => ({
    ...p, hp: 3, maxHp: 3, size: rng.range(0.8, 1.3), sides: rng.int(5, 7), rot: rng.range(0, Math.PI),
  }));
  world.bushes = scatter(rng, 30, 70, true, true).map((p) => ({
    ...p, berries: BUSH.berries, regrow: 0, size: rng.range(0.9, 1.2),
  }));
  world.mushrooms = scatter(rng, 24, 60, true, true).map((p) => ({
    ...p, count: rng.int(MUSHROOM.countMin, MUSHROOM.countMax), regrow: 0, size: rng.range(0.8, 1.2),
  }));
  world.grassTufts = scatter(rng, 320, 40, true, false).map((p) => ({
    ...p, fiber: 1, size: rng.range(0.7, 1.3), lean: rng.range(-0.4, 0.4),
  }));
  world.flowers = scatter(rng, 90, 40, true, false).map((p) => ({
    ...p, color: rng.pick(['#e8a0b4', '#f2d16b', '#c9a0e8', '#f5f5f5']), size: rng.range(0.8, 1.2),
  }));
  world.campfires = [];
  world.walls = [];
  world.drops = [];
  world.particles = [];
  world.floaters = [];
  world.day = 1;
  world.minutes = 8 * 60;
  world.weather = WEATHER_CLEAR;
  world.weatherTimer = 45;
  world.rainAmount = 0;
  world.fogAmount = 0;
  world.time = 0;
  world.wolvesSlain = 0;
  world.gathered = 0;
  world.crafted = 0;
  world.nightSpawnedForDay = 0;
}

/** 0 at noon, 1 at midnight: how dark the world is right now. */
export function darkness(world) {
  const m = world.minutes;
  if (m >= 8 * 60 && m < 17 * 60) return 0;
  if (m >= 17 * 60 && m < 19 * 60) return (m - 17 * 60) / 120;
  if (m >= 19 * 60 || m < 5 * 60) return 1;
  if (m >= 5 * 60 && m < 6 * 60) return 1 - (m - 5 * 60) / 60;
  return (8 * 60 - m) / 120;
}

export function isNight(world) {
  return darkness(world) > 0.55;
}

export function phaseName(world) {
  const m = world.minutes;
  if (m >= 5 * 60 && m < 8 * 60) return 'Dawn';
  if (m >= 8 * 60 && m < 17 * 60) return 'Day';
  if (m >= 17 * 60 && m < 19 * 60) return 'Dusk';
  return 'Night';
}

export function clockText(world) {
  const h = Math.floor(world.minutes / 60) % 24;
  const m = Math.floor(world.minutes % 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function addFloater(world, x, y, text, color) {
  world.floaters.push({ x, y, text, color: color ?? '#ffffff', life: 1.4, maxLife: 1.4 });
}

export function addParticles(world, x, y, count, color, speed) {
  for (let i = 0; i < count; i += 1) {
    const a = world.rng.range(0, Math.PI * 2);
    const s = world.rng.range(speed * 0.4, speed);
    world.particles.push({
      x, y,
      vx: Math.cos(a) * s, vy: Math.sin(a) * s - 20,
      life: world.rng.range(0.3, 0.8), maxLife: 0.8,
      size: world.rng.range(2, 5), color,
    });
  }
}

/** Advance the clock, the weather, regrowing food and burning fires. */
export function updateWorld(world, dt) {
  world.time += dt;
  world.minutes += (dt / DAY_SECONDS) * MINUTES_PER_DAY;
  if (world.minutes >= MINUTES_PER_DAY) {
    world.minutes -= MINUTES_PER_DAY;
    world.day += 1;
  }
  world.weatherTimer -= dt;
  if (world.weatherTimer <= 0) {
    const roll = world.rng.next();
    if (world.weather === WEATHER_CLEAR) {
      world.weather = roll < 0.22 ? WEATHER_RAIN : roll < 0.4 ? WEATHER_FOG : WEATHER_CLEAR;
      world.weatherTimer = world.rng.range(25, 60);
    } else {
      world.weather = WEATHER_CLEAR;
      world.weatherTimer = world.rng.range(40, 90);
    }
  }
  const targetRain = world.weather === WEATHER_RAIN ? 1 : 0;
  const targetFog = world.weather === WEATHER_FOG ? 1 : 0;
  world.rainAmount += Math.max(-dt * 0.5, Math.min(dt * 0.5, targetRain - world.rainAmount));
  world.fogAmount += Math.max(-dt * 0.4, Math.min(dt * 0.4, targetFog - world.fogAmount));
  for (const bush of world.bushes) {
    if (bush.berries < BUSH.berries) {
      bush.regrow -= dt;
      if (bush.regrow <= 0) { bush.berries = BUSH.berries; bush.regrow = 0; }
    }
  }
  for (const shroom of world.mushrooms) {
    if (shroom.count < 2) {
      shroom.regrow -= dt;
      if (shroom.regrow <= 0) { shroom.count = 2; shroom.regrow = 0; }
    }
  }
  for (const fire of world.campfires) {
    const burn = world.weather === WEATHER_RAIN ? FIRE.rainBurnPerSecond : FIRE.burnPerSecond;
    fire.fuel = Math.max(0, fire.fuel - burn * dt);
    fire.flicker = world.rng.range(0.85, 1.15);
    if (world.rng.chance(dt * 6)) {
      world.particles.push({
        x: fire.x + world.rng.range(-6, 6), y: fire.y - 10,
        vx: world.rng.range(-6, 6), vy: world.rng.range(-55, -30),
        life: world.rng.range(0.8, 1.6), maxLife: 1.6, size: world.rng.range(2, 4), color: '#9a9a9a',
      });
    }
  }
  for (let i = world.particles.length - 1; i >= 0; i -= 1) {
    const p = world.particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.life <= 0) world.particles.splice(i, 1);
  }
  for (let i = world.floaters.length - 1; i >= 0; i -= 1) {
    const f = world.floaters[i];
    f.life -= dt;
    f.y -= 26 * dt;
    if (f.life <= 0) world.floaters.splice(i, 1);
  }
}

export function nearestFire(world, x, y, maxDist) {
  let best = null;
  let bestDist = maxDist;
  for (const fire of world.campfires) {
    if (fire.fuel <= 0) continue;
    const d = Math.hypot(fire.x - x, fire.y - y);
    if (d < bestDist) { bestDist = d; best = fire; }
  }
  return best;
}

/** Is this point lit by a campfire or (with a torch) by the player's own light? */
export function litRadiusAt(world, x, y, hasTorch) {
  let radius = hasTorch ? 120 : 0;
  for (const fire of world.campfires) {
    if (fire.fuel <= 0) continue;
    const d = Math.hypot(fire.x - x, fire.y - y);
    if (d < FIRE.lightRadius) radius = Math.max(radius, FIRE.lightRadius - d);
  }
  return radius;
}
