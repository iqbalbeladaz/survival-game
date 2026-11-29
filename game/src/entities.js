// The living things of Emberfall: the wanderer, the ash wolves that hunt at night, the
// ember deer that flee, and everything the player gathers, hits and builds. One update
// moves them all; the renderer only paints what this file leaves behind.

import {
  BUSH, DEER, FIRE, GRASS, MUSHROOM, NEEDS, PALETTE, PLAYER, ROCK, STEP, TREE, WALL, WOLF, WORLD,
} from './config.js';
import { createInventory, eatItem, findRecipe, canAfford, payCost } from './crafting.js';
import { addFloater, addParticles, darkness, isNight, nearestFire, updateWorld } from './world.js';
import { ensureAudio, sfx } from './audio.js';
import { takePressedKey } from './input.js';

export function createPlayer(x, y) {
  return {
    x, y,
    angle: -Math.PI / 2,
    moving: false,
    walkPhase: 0,
    health: PLAYER.maxHealth,
    hunger: PLAYER.maxHunger,
    warmth: PLAYER.maxWarmth,
    swingTimer: 0,
    swingCooldown: 0,
    swingAngle: 0,
    hurtTimer: 0,
    inv: createInventory(),
    placeMode: null,
    score: 0,
    daysSurvived: 0,
  };
}

export function createWolf(x, y) {
  return {
    kind: 'wolf', x, y,
    hp: WOLF.hp, maxHp: WOLF.hp,
    angle: 0, speed: WOLF.speed,
    attackCooldown: 0, hitFlash: 0, walkPhase: Math.random() * 6,
    state: 'hunt',
  };
}

export function createDeer(x, y) {
  return {
    kind: 'deer', x, y,
    hp: DEER.hp, maxHp: DEER.hp,
    angle: Math.random() * Math.PI * 2,
    wanderTimer: 2, hitFlash: 0, walkPhase: Math.random() * 6,
  };
}

export function createGame(seedRng) {
  return {
    world: null,
    player: null,
    wolves: [],
    deer: [],
    toasts: [],
    screen: 'title',
    muted: false,
    craftOpen: false,
    gameOver: false,
    victory: false,
    best: 0,
  };
}

export function addToast(game, text) {
  game.toasts.push({ text, life: 3.2 });
  if (game.toasts.length > 4) game.toasts.shift();
}

function clampToWorld(x, y, radius) {
  return {
    x: Math.max(radius, Math.min(WORLD.width - radius, x)),
    y: Math.max(radius, Math.min(WORLD.height - radius, y)),
  };
}

function collideCircle(world, x, y, radius) {
  for (const tree of world.trees) {
    if (tree.hp <= 0) continue;
    const dx = x - tree.x;
    const dy = y - tree.y;
    const d = Math.hypot(dx, dy);
    const min = radius + TREE.radius * tree.size;
    if (d < min && d > 0.01) {
      x = tree.x + (dx / d) * min;
      y = tree.y + (dy / d) * min;
    }
  }
  for (const rock of world.rocks) {
    if (rock.hp <= 0) continue;
    const dx = x - rock.x;
    const dy = y - rock.y;
    const d = Math.hypot(dx, dy);
    const min = radius + ROCK.radius * rock.size;
    if (d < min && d > 0.01) {
      x = rock.x + (dx / d) * min;
      y = rock.y + (dy / d) * min;
    }
  }
  for (const wall of world.walls) {
    const hw = WALL.width / 2;
    const hh = WALL.height / 2;
    const cx = Math.max(wall.x - hw, Math.min(wall.x + hw, x));
    const cy = Math.max(wall.y - hh, Math.min(wall.y + hh, y));
    const dx = x - cx;
    const dy = y - cy;
    const d = Math.hypot(dx, dy);
    if (d < radius && d > 0.01) {
      x = cx + (dx / d) * radius;
      y = cy + (dy / d) * radius;
    } else if (d === 0) {
      y = wall.y - hh - radius;
    }
  }
  return { x, y };
}

/** The nearest thing a click can gather or hit, within reach of the click point. */
function findTarget(game, wx, wy) {
  const { world, player, wolves, deer } = game;
  let best = null;
  let bestDist = 64;
  const consider = (dist, target) => {
    if (dist < bestDist) { bestDist = dist; best = target; }
  };
  for (const wolf of wolves) consider(Math.hypot(wolf.x - wx, wolf.y - wy), { type: 'wolf', ref: wolf });
  for (const d of deer) consider(Math.hypot(d.x - wx, d.y - wy), { type: 'deer', ref: d });
  for (const tree of world.trees) {
    if (tree.hp > 0) consider(Math.hypot(tree.x - wx, tree.y - wy), { type: 'tree', ref: tree });
  }
  for (const rock of world.rocks) {
    if (rock.hp > 0) consider(Math.hypot(rock.x - wx, rock.y - wy), { type: 'rock', ref: rock });
  }
  for (const bush of world.bushes) {
    if (bush.berries > 0) consider(Math.hypot(bush.x - wx, bush.y - wy), { type: 'bush', ref: bush });
  }
  for (const shroom of world.mushrooms) {
    if (shroom.count > 0) consider(Math.hypot(shroom.x - wx, shroom.y - wy), { type: 'mushroom', ref: shroom });
  }
  for (const tuft of world.grassTufts) {
    if (tuft.fiber > 0) consider(Math.hypot(tuft.x - wx, tuft.y - wy), { type: 'grass', ref: tuft });
  }
  // A click far from anything still swings at whatever is nearest the player in that direction.
  if (!best) {
    const reach = PLAYER.swingRange + 30;
    let nearest = null;
    let nearestDist = reach;
    for (const tree of world.trees) {
      if (tree.hp <= 0) continue;
      const d = Math.hypot(tree.x - player.x, tree.y - player.y);
      if (d < nearestDist) { nearestDist = d; nearest = { type: 'tree', ref: tree }; }
    }
    if (nearest) best = nearest;
  }
  return best;
}

function gather(game, target) {
  const { world, player } = game;
  const inv = player.inv;
  const reach = PLAYER.swingRange + 24;
  const ref = target.ref;
  const dist = Math.hypot(ref.x - player.x, ref.y - player.y);
  if (dist > reach + 40) {
    addToast(game, 'Too far away — walk closer');
    return;
  }
  player.swingAngle = Math.atan2(ref.y - player.y, ref.x - player.x);
  player.swingTimer = PLAYER.swingTime;
  player.swingCooldown = PLAYER.swingCooldown;
  sfx.chop();
  if (target.type === 'tree') {
    ref.hp -= PLAYER.gatherDamage;
    addParticles(world, ref.x, ref.y - 20, 6, '#a97e4f', 90);
    if (ref.hp <= 0) {
      const wood = world.rng.int(TREE.woodMin, TREE.woodMax);
      inv.wood += wood;
      world.gathered += wood;
      if (world.rng.chance(0.5)) { inv.fiber += 1; world.gathered += 1; }
      addFloater(world, ref.x, ref.y - 30, `+${wood} Wood`, '#e8c88a');
      sfx.pickup();
    }
  } else if (target.type === 'rock') {
    ref.hp -= PLAYER.gatherDamage;
    addParticles(world, ref.x, ref.y - 10, 6, '#9a9aa2', 90);
    if (ref.hp <= 0) {
      const stone = world.rng.int(ROCK.stoneMin, ROCK.stoneMax);
      inv.stone += stone;
      world.gathered += stone;
      addFloater(world, ref.x, ref.y - 24, `+${stone} Stone`, '#cfcfd6');
      sfx.pickup();
    }
  } else if (target.type === 'bush') {
    const n = ref.berries;
    ref.berries = 0;
    ref.regrow = BUSH.regrowSeconds;
    inv.berry += n;
    world.gathered += n;
    addFloater(world, ref.x, ref.y - 24, `+${n} Berries`, '#e88a80');
    sfx.pickup();
  } else if (target.type === 'mushroom') {
    const n = ref.count;
    ref.count = 0;
    ref.regrow = MUSHROOM.regrowSeconds;
    inv.mushroom += n;
    world.gathered += n;
    addFloater(world, ref.x, ref.y - 18, `+${n} Mushroom`, '#f0a080');
    sfx.pickup();
  } else if (target.type === 'grass') {
    ref.fiber = 0;
    inv.fiber += GRASS.fiber;
    world.gathered += GRASS.fiber;
    addFloater(world, ref.x, ref.y - 14, '+1 Fiber', '#e8d89a');
    sfx.pickup();
  }
}

function attack(game, target) {
  const { world, player } = game;
  const ref = target.ref;
  const damage = player.inv.spear > 0 ? 18 : PLAYER.handDamage;
  const range = player.inv.spear > 0 ? PLAYER.swingRange + 26 : PLAYER.swingRange;
  const dist = Math.hypot(ref.x - player.x, ref.y - player.y);
  if (dist > range + 30) return;
  player.swingAngle = Math.atan2(ref.y - player.y, ref.x - player.x);
  player.swingTimer = PLAYER.swingTime;
  player.swingCooldown = PLAYER.swingCooldown;
  ref.hp -= damage;
  ref.hitFlash = 0.25;
  const kb = 26;
  const a = Math.atan2(ref.y - player.y, ref.x - player.x);
  ref.x += Math.cos(a) * kb;
  ref.y += Math.sin(a) * kb;
  addParticles(world, ref.x, ref.y, 8, '#ffd94d', 140);
  addFloater(world, ref.x, ref.y - 26, `-${damage}`, '#ffd94d');
  sfx.hit();
  if (ref.hp <= 0) killCreature(game, target.type, ref);
}

function killCreature(game, type, ref) {
  const { world, player } = game;
  addParticles(world, ref.x, ref.y, 16, type === 'wolf' ? '#6a6a78' : '#a97e4f', 160);
  if (type === 'wolf') {
    player.inv.meat += WOLF.meatDrop;
    player.inv.pelt += WOLF.peltDrop;
    world.wolvesSlain += 1;
    player.score += 25;
    addFloater(world, ref.x, ref.y - 30, `+${WOLF.meatDrop} Meat  +${WOLF.peltDrop} Pelt`, '#e8c88a');
    addToast(game, 'Wolf driven off — its meat cooks well by the fire');
    sfx.wolfDie();
    game.wolves = game.wolves.filter((w) => w !== ref);
  } else {
    player.inv.meat += DEER.meatDrop;
    player.score += 15;
    addFloater(world, ref.x, ref.y - 30, `+${DEER.meatDrop} Meat`, '#e8c88a');
    sfx.wolfDie();
    game.deer = game.deer.filter((d) => d !== ref);
  }
}

/** The crafting action the main loop calls from a panel click. */
export function tryCraftPublic(game, recipeId) {
  tryCraft(game, recipeId);
}

function tryCraft(game, recipeId) {
  const { world, player } = game;
  const recipe = findRecipe(recipeId);
  if (!recipe) return;
  if (!canAfford(player.inv, recipe.cost)) {
    addToast(game, `Need more: ${Object.entries(recipe.cost).map(([k, n]) => `${n} ${k}`).join(', ')}`);
    return;
  }
  if (recipe.needsFire && !nearestFire(world, player.x, player.y, 130)) {
    addToast(game, 'Cooking needs a burning campfire nearby');
    return;
  }
  payCost(player.inv, recipe.cost);
  world.crafted += 1;
  player.score += 10;
  if (recipe.place) {
    player.placeMode = recipeId;
    addToast(game, `Click the ground to place your ${recipe.name}`);
  } else {
    player.inv[recipeId] = (player.inv[recipeId] ?? 0) + 1;
    addToast(game, `Crafted ${recipe.name}`);
    addFloater(world, player.x, player.y - 34, recipe.name, '#ffd94d');
  }
  sfx.craft();
}

function placeBuilt(game, recipeId, x, y) {
  const { world, player } = game;
  if (recipeId === 'campfire') {
    world.campfires.push({ x, y, fuel: FIRE.maxFuel, flicker: 1 });
    addToast(game, 'Campfire lit — the night is yours to hold');
    sfx.fire();
  } else if (recipeId === 'wall') {
    world.walls.push({ x, y, hp: WALL.hp, maxHp: WALL.hp });
    addToast(game, 'Wooden wall raised');
  }
  player.inv[recipeId] -= 1;
  player.placeMode = null;
  addParticles(world, x, y, 10, '#e8c88a', 80);
  sfx.place();
}

function spawnNightWolves(game) {
  const { world, player } = game;
  const count = Math.min(6, 2 + Math.floor(world.day / 2));
  for (let i = 0; i < count; i += 1) {
    const angle = world.rng.range(0, Math.PI * 2);
    const dist = world.rng.range(520, 680);
    const pos = clampToWorld(player.x + Math.cos(angle) * dist, player.y + Math.sin(angle) * dist, 30);
    game.wolves.push(createWolf(pos.x, pos.y));
  }
  addToast(game, 'Night falls — ash wolves stir in the dark');
  sfx.howl();
}

function updateWolves(game, dt) {
  const { world, player, wolves } = game;
  const hasTorch = player.inv.torch > 0;
  for (const wolf of wolves) {
    wolf.hitFlash = Math.max(0, wolf.hitFlash - dt);
    wolf.attackCooldown = Math.max(0, wolf.attackCooldown - dt);
    wolf.walkPhase += dt * 8;
    const dx = player.x - wolf.x;
    const dy = player.y - wolf.y;
    const dist = Math.hypot(dx, dy) || 1;
    const fire = nearestFire(world, wolf.x, wolf.y, FIRE.lightRadius + 40);
    let speed = WOLF.speed;
    let tx = dx / dist;
    let ty = dy / dist;
    if (fire) {
      const fd = Math.hypot(fire.x - wolf.x, fire.y - wolf.y);
      if (fd < WOLF.fireKeepOut) {
        // Circle the firelight, looking for a way in.
        const fa = Math.atan2(wolf.y - fire.y, wolf.x - fire.x);
        tx = Math.cos(fa + 1.2);
        ty = Math.sin(fa + 1.2);
        speed = WOLF.speed * 0.7;
      }
    }
    if (dist < WOLF.attackRange + 12 && wolf.attackCooldown <= 0 && !fire) {
      wolf.attackCooldown = WOLF.attackCooldown;
      player.health -= WOLF.damage;
      player.hurtTimer = 0.5;
      addFloater(world, player.x, player.y - 30, `-${WOLF.damage}`, '#ff6a5a');
      addParticles(world, player.x, player.y, 8, '#ff6a5a', 120);
      sfx.hurt();
    }
    wolf.x += tx * speed * dt;
    wolf.y += ty * speed * dt;
    wolf.angle = Math.atan2(ty, tx);
    const clamped = clampToWorld(wolf.x, wolf.y, 20);
    wolf.x = clamped.x;
    wolf.y = clamped.y;
    // A wolf caught in firelight with the player far away loses interest and prowls.
    if (fire && dist > 320) {
      wolf.x += Math.cos(wolf.angle + Math.PI / 2) * 30 * dt;
    }
  }
  // Wolves chew through walls that stand between them and the player.
  for (const wall of world.walls) {
    for (const wolf of wolves) {
      if (Math.hypot(wolf.x - wall.x, wolf.y - wall.y) < 46 && wolf.attackCooldown <= 0) {
        wolf.attackCooldown = WOLF.attackCooldown;
        wall.hp -= 6;
        addParticles(world, wall.x, wall.y, 5, '#a97e4f', 80);
        sfx.chop();
      }
    }
  }
  world.walls = world.walls.filter((w) => w.hp > 0);
}

function updateDeer(game, dt) {
  const { player, deer } = game;
  for (const d of deer) {
    d.hitFlash = Math.max(0, d.hitFlash - dt);
    d.walkPhase += dt * 6;
    d.wanderTimer -= dt;
    const dist = Math.hypot(player.x - d.x, player.y - d.y);
    if (dist < DEER.fleeRange) {
      const a = Math.atan2(d.y - player.y, d.x - player.x);
      d.x += Math.cos(a) * DEER.fleeSpeed * dt;
      d.y += Math.sin(a) * DEER.fleeSpeed * dt;
      d.angle = a;
    } else if (d.wanderTimer <= 0) {
      d.wanderTimer = 3 + Math.random() * 3;
      d.angle = Math.random() * Math.PI * 2;
    } else {
      d.x += Math.cos(d.angle) * DEER.speed * 0.35 * dt;
      d.y += Math.sin(d.angle) * DEER.speed * 0.35 * dt;
    }
    const clamped = clampToWorld(d.x, d.y, 20);
    d.x = clamped.x;
    d.y = clamped.y;
  }
}

function updateNeeds(game, dt) {
  const { world, player } = game;
  const dark = darkness(world);
  const sprinting = player.moving && player.sprinting;
  player.hunger = Math.max(0, player.hunger - (sprinting ? NEEDS.hungerSprintDrain : NEEDS.hungerDrain) * dt);
  const nearFire = nearestFire(world, player.x, player.y, FIRE.lightRadius) !== null;
  const hasTorch = player.inv.torch > 0;
  const warm = nearFire || hasTorch;
  const cloakFactor = player.inv.cloak > 0 ? 0.5 : 1;
  if (warm) {
    player.warmth = Math.min(PLAYER.maxWarmth, player.warmth + NEEDS.warmthRegen * dt);
  } else if (dark > 0.4 || world.weather === 'rain') {
    const drain = (world.weather === 'rain' ? NEEDS.rainColdDrain : NEEDS.coldDrain) * cloakFactor;
    player.warmth = Math.max(0, player.warmth - drain * dt);
  } else {
    player.warmth = Math.min(PLAYER.maxWarmth, player.warmth + 2 * dt);
  }
  if (player.hunger <= 0) player.health -= NEEDS.starveDamage * dt;
  if (player.warmth <= 0) player.health -= 1.5 * dt;
  if (player.hunger > 60 && player.warmth > 40 && player.health > 0) {
    player.health = Math.min(PLAYER.maxHealth, player.health + NEEDS.healthRegen * dt);
  }
}

/** One fixed simulation step. `input` may be null for staged screenshot scenes. */
export function updateGame(game, input, dt) {
  const { world, player } = game;
  const wasNight = isNight(world);
  updateWorld(world, dt);
  if (isNight(world) && world.nightSpawnedForDay !== world.day) {
    world.nightSpawnedForDay = world.day;
    if (game.wolves.length < 6) spawnNightWolves(game);
  }
  if (!isNight(world) && wasNight) {
    // Dawn: the wolves melt back into the treeline.
    game.wolves = [];
    addToast(game, `Day ${world.day} — you survived the night`);
    player.daysSurvived = world.day - 1;
    player.score += 100;
    sfx.dawn();
  }
  if (input) {
    const mv = { x: 0, y: 0 };
    const vec = { x: 0, y: 0 };
    // Movement keys (kept local so staged scenes can pass a fake input).
    const left = input.keys.has('a') || input.keys.has('ArrowLeft');
    const right = input.keys.has('d') || input.keys.has('ArrowRight');
    const up = input.keys.has('w') || input.keys.has('ArrowUp');
    const down = input.keys.has('s') || input.keys.has('ArrowDown');
    vec.x = (right ? 1 : 0) - (left ? 1 : 0);
    vec.y = (down ? 1 : 0) - (up ? 1 : 0);
    const len = Math.hypot(vec.x, vec.y);
    if (len > 0) {
      mv.x = vec.x / len;
      mv.y = vec.y / len;
    }
    player.sprinting = input.keys.has('Shift') && player.hunger > 5;
    const speed = player.sprinting ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
    player.moving = len > 0;
    if (player.moving) {
      player.angle = Math.atan2(mv.y, mv.x);
      player.walkPhase += dt * 10;
      let nx = player.x + mv.x * speed * dt;
      let ny = player.y + mv.y * speed * dt;
      const clamped = clampToWorld(nx, ny, PLAYER.radius);
      const hit = collideCircle(world, clamped.x, clamped.y, PLAYER.radius);
      player.x = hit.x;
      player.y = hit.y;
    }
    player.swingTimer = Math.max(0, player.swingTimer - dt);
    player.swingCooldown = Math.max(0, player.swingCooldown - dt);
    player.hurtTimer = Math.max(0, player.hurtTimer - dt);
    // Clicks: place a built thing, or swing at what was clicked.
    for (const click of input.clicks) {
      ensureAudio();
      const wx = input.mouseWorldX;
      const wy = input.mouseWorldY;
      if (player.placeMode) {
        if (click.button === 2) {
          player.inv[player.placeMode] += 1;
          player.placeMode = null;
          addToast(game, 'Placement cancelled');
        } else {
          placeBuilt(game, player.placeMode, wx, wy);
        }
        continue;
      }
      if (player.swingCooldown > 0) continue;
      const target = findTarget(game, wx, wy);
      if (!target) continue;
      if (target.type === 'wolf' || target.type === 'deer') attack(game, target);
      else gather(game, target);
    }
    // Quick-use keys: 1 berry, 2 mushroom, 3 meal, 4 cooked meat, 5 bandage. Read from
    // the single-press queue, so a tap shorter than one frame still counts.
    const quick = [['1', 'berry'], ['2', 'mushroom'], ['3', 'meal'], ['4', 'cookedMeat'], ['5', 'bandage']];
    for (const [key, item] of quick) {
      if (takePressedKey(input, key)) {
        const msg = eatItem(player.inv, player, item);
        if (msg) {
          addToast(game, msg);
          addFloater(world, player.x, player.y - 34, msg.split('.')[0], '#a8e08a');
          sfx.eat();
        }
      }
    }
    // Refuel the nearest campfire with E while standing close and carrying wood.
    if (takePressedKey(input, 'e') || takePressedKey(input, 'E')) {
      const fire = nearestFire(world, player.x, player.y, 110);
      if (fire && player.inv.wood > 0 && fire.fuel < FIRE.maxFuel) {
        player.inv.wood -= 1;
        fire.fuel = Math.min(FIRE.maxFuel, fire.fuel + FIRE.refuelPerWood);
        addToast(game, 'Fed the fire (+30 fuel)');
        sfx.fire();
      } else if (fire) {
        addToast(game, fire.fuel <= 0 ? 'The fire has gone out' : 'The fire is already burning strong');
      }
    }
  }
  updateWolves(game, dt);
  updateDeer(game, dt);
  updateNeeds(game, dt);
  for (const toast of game.toasts) toast.life -= dt;
  game.toasts = game.toasts.filter((t) => t.life > 0);
  if (player.health <= 0 && !game.gameOver) {
    game.gameOver = true;
    game.screen = 'over';
    if (player.score > game.best) game.best = player.score;
  }
  player.score += dt * 0.2;
}

export function resetGame(game, rng) {
  const { world } = game;
  game.player = createPlayer(world.spawn.x, world.spawn.y);
  game.wolves = [];
  game.deer = [];
  for (let i = 0; i < 4; i += 1) {
    const a = rng.range(0, Math.PI * 2);
    const d = rng.range(300, 800);
    const pos = clampToWorld(world.spawn.x + Math.cos(a) * d, world.spawn.y + Math.sin(a) * d, 30);
    game.deer.push(createDeer(pos.x, pos.y));
  }
  game.toasts = [];
  game.craftOpen = false;
  game.gameOver = false;
  game.victory = false;
  game.screen = 'play';
}

export { STEP };
