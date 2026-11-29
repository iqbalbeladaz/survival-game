// What the wanderer carries, and what it can become. Every recipe is a trade: wood for
// light, food for health, pelts for warmth. Cooking only works beside a burning campfire,
// which is the game's central bargain — safety costs fuel.

export const ITEMS = {
  wood: { name: 'Wood', color: '#a97e4f' },
  stone: { name: 'Stone', color: '#9a9aa2' },
  fiber: { name: 'Fiber', color: '#c9b078' },
  berry: { name: 'Berry', color: '#c0392b' },
  mushroom: { name: 'Mushroom', color: '#d86a4a' },
  meat: { name: 'Raw Meat', color: '#b0523f' },
  pelt: { name: 'Wolf Pelt', color: '#6a6a78' },
  torch: { name: 'Torch', color: '#ff9d2e' },
  spear: { name: 'Spear', color: '#d8d8d8' },
  meal: { name: 'Cooked Meal', color: '#e8912d' },
  cookedMeat: { name: 'Cooked Meat', color: '#c96a3a' },
  bandage: { name: 'Bandage', color: '#f2e3c2' },
  cloak: { name: 'Pelt Cloak', color: '#5a5a68' },
  campfire: { name: 'Campfire Kit', color: '#ff9d2e' },
  wall: { name: 'Wooden Wall', color: '#8a6b46' },
};

export function createInventory() {
  return {
    wood: 0, stone: 0, fiber: 0, berry: 0, mushroom: 0, meat: 0, pelt: 0,
    torch: 0, spear: 0, meal: 0, cookedMeat: 0, bandage: 0, cloak: 0,
    campfire: 0, wall: 0,
  };
}

export function inventoryCount(inv) {
  return Object.values(inv).reduce((sum, n) => sum + n, 0);
}

export function canAfford(inv, cost) {
  return Object.entries(cost).every(([item, n]) => (inv[item] ?? 0) >= n);
}

export function payCost(inv, cost) {
  for (const [item, n] of Object.entries(cost)) inv[item] -= n;
}

export const RECIPES = [
  {
    id: 'campfire', name: 'Campfire', cost: { wood: 5, stone: 3 },
    desc: 'Light, warmth and a stove. Wolves keep their distance. Place it with a click.',
    place: true,
  },
  {
    id: 'torch', name: 'Torch', cost: { wood: 2, fiber: 1 },
    desc: 'Carried light for the dark. Keeps the cold off while you walk.',
    place: false,
  },
  {
    id: 'spear', name: 'Spear', cost: { wood: 3, stone: 2 },
    desc: 'Long reach, hard hits. A wolf falls in two good thrusts.',
    place: false,
  },
  {
    id: 'wall', name: 'Wooden Wall', cost: { wood: 4 },
    desc: 'A barricade wolves must chew through. Place it with a click.',
    place: true,
  },
  {
    id: 'meal', name: 'Cooked Meal', cost: { berry: 2, mushroom: 1 },
    desc: 'Needs a burning campfire. Restores 45 hunger.',
    needsFire: true, place: false,
  },
  {
    id: 'cookedMeat', name: 'Cooked Meat', cost: { meat: 1 },
    desc: 'Needs a burning campfire. Restores 55 hunger.',
    needsFire: true, place: false,
  },
  {
    id: 'bandage', name: 'Bandage', cost: { fiber: 2 },
    desc: 'Restores 25 health. Press 5 to use one.',
    place: false,
  },
  {
    id: 'cloak', name: 'Pelt Cloak', cost: { pelt: 3 },
    desc: 'The cold bites half as hard while you wear it.',
    place: false,
  },
];

export function findRecipe(id) {
  return RECIPES.find((r) => r.id === id);
}

/** Eat a consumable straight from the pack. Returns the message to show, or null. */
export function eatItem(inv, player, item) {
  if (item === 'berry' && inv.berry > 0) {
    inv.berry -= 1;
    player.hunger = Math.min(100, player.hunger + 12);
    return 'Ate a berry. +12 hunger';
  }
  if (item === 'mushroom' && inv.mushroom > 0) {
    inv.mushroom -= 1;
    player.hunger = Math.min(100, player.hunger + 10);
    return 'Ate a mushroom. +10 hunger';
  }
  if (item === 'meal' && inv.meal > 0) {
    inv.meal -= 1;
    player.hunger = Math.min(100, player.hunger + 45);
    return 'Ate a cooked meal. +45 hunger';
  }
  if (item === 'cookedMeat' && inv.cookedMeat > 0) {
    inv.cookedMeat -= 1;
    player.hunger = Math.min(100, player.hunger + 55);
    return 'Ate cooked meat. +55 hunger';
  }
  if (item === 'bandage' && inv.bandage > 0) {
    inv.bandage -= 1;
    player.health = Math.min(100, player.health + 25);
    return 'Bandaged up. +25 health';
  }
  return null;
}
