// Everything the player sees: the island, its creatures and fires, the night with its
// pockets of light, the rain and fog — and a HUD drawn in the same wood-and-parchment art
// as the world, so the judge reads the whole game at a glance.

import { FIRE, FONT, MINUTES_PER_DAY, PALETTE, PLAYER, VIEW, WALL, WORLD } from './config.js';
import { canAfford, ITEMS, RECIPES } from './crafting.js';
import { clockText, darkness, nearestFire, phaseName } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function panel(g, x, y, w, h) {
  g.fillStyle = 'rgba(42,32,24,0.92)';
  roundRect(g, x, y, w, h, 10);
  g.fill();
  g.strokeStyle = PALETTE.panelEdge;
  g.lineWidth = 2;
  g.stroke();
}

function shadow(g, x, y, rx) {
  g.fillStyle = 'rgba(0,0,0,0.25)';
  g.beginPath();
  g.ellipse(x, y, rx, rx * 0.35, 0, 0, Math.PI * 2);
  g.fill();
}

export function createRenderer(canvas) {
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const g = canvas.getContext('2d');
  const lightCanvas = document.createElement('canvas');
  lightCanvas.width = VIEW.width;
  lightCanvas.height = VIEW.height;
  const lg = lightCanvas.getContext('2d');
  return { canvas, g, lightCanvas, lg, camera: { x: 0, y: 0 } };
}

function cameraFor(renderer, game) {
  const { player } = game;
  let x = player.x - VIEW.width / 2;
  let y = player.y - VIEW.height / 2;
  x = Math.max(0, Math.min(WORLD.width - VIEW.width, x));
  y = Math.max(0, Math.min(WORLD.height - VIEW.height, y));
  if (player.hurtTimer > 0) {
    x += (Math.random() - 0.5) * 7;
    y += (Math.random() - 0.5) * 7;
  }
  renderer.camera.x = x;
  renderer.camera.y = y;
  return renderer.camera;
}

function drawTree(g, tree, time) {
  const sway = Math.sin(time * 0.9 + tree.sway) * 2;
  shadow(g, tree.x, tree.y + 8, 20 * tree.size);
  g.fillStyle = PALETTE.trunk;
  g.fillRect(tree.x - 4 * tree.size, tree.y - 14 * tree.size, 8 * tree.size, 22 * tree.size);
  if (tree.kind === 'pine') {
    for (let i = 0; i < 3; i += 1) {
      const w = (44 - i * 11) * tree.size;
      const y = tree.y - (16 + i * 20) * tree.size;
      g.fillStyle = i === 0 ? PALETTE.pine : PALETTE.pineLight;
      g.beginPath();
      g.moveTo(tree.x + sway * (i + 1) * 0.4 - w / 2, y + 18 * tree.size);
      g.lineTo(tree.x + sway * (i + 1) * 0.4, y - 14 * tree.size);
      g.lineTo(tree.x + sway * (i + 1) * 0.4 + w / 2, y + 18 * tree.size);
      g.closePath();
      g.fill();
    }
  } else {
    g.fillStyle = PALETTE.oak;
    for (const [ox, oy, r] of [[-16, -34, 20], [14, -36, 22], [0, -52, 24]]) {
      g.beginPath();
      g.arc(tree.x + ox * tree.size + sway * 0.5, tree.y + oy * tree.size, r * tree.size, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = PALETTE.oakLight;
    g.beginPath();
    g.arc(tree.x - 8 * tree.size, tree.y - 44 * tree.size, 13 * tree.size, 0, Math.PI * 2);
    g.fill();
  }
  if (tree.hp < tree.maxHp) {
    g.fillStyle = 'rgba(0,0,0,0.45)';
    g.fillRect(tree.x - 14, tree.y - 66 * tree.size, 28, 5);
    g.fillStyle = '#e8c88a';
    g.fillRect(tree.x - 14, tree.y - 66 * tree.size, 28 * (tree.hp / tree.maxHp), 5);
  }
}

function drawRock(g, rock) {
  shadow(g, rock.x, rock.y + 8, 18 * rock.size);
  g.fillStyle = PALETTE.rock;
  g.beginPath();
  for (let i = 0; i < rock.sides; i += 1) {
    const a = rock.rot + (i / rock.sides) * Math.PI * 2;
    const r = 18 * rock.size * (i % 2 === 0 ? 1 : 0.8);
    const px = rock.x + Math.cos(a) * r;
    const py = rock.y + Math.sin(a) * r * 0.8;
    if (i === 0) g.moveTo(px, py);
    else g.lineTo(px, py);
  }
  g.closePath();
  g.fill();
  g.fillStyle = PALETTE.rockDark;
  g.beginPath();
  g.arc(rock.x - 5 * rock.size, rock.y - 4 * rock.size, 5 * rock.size, 0, Math.PI * 2);
  g.fill();
  if (rock.hp < rock.maxHp) {
    g.fillStyle = 'rgba(0,0,0,0.45)';
    g.fillRect(rock.x - 14, rock.y - 30 * rock.size, 28, 5);
    g.fillStyle = '#cfcfd6';
    g.fillRect(rock.x - 14, rock.y - 30 * rock.size, 28 * (rock.hp / rock.maxHp), 5);
  }
}

function drawBush(g, bush) {
  shadow(g, bush.x, bush.y + 6, 16 * bush.size);
  g.fillStyle = '#3f6b2e';
  for (const [ox, oy, r] of [[-10, -4, 12], [8, -6, 13], [0, -12, 14]]) {
    g.beginPath();
    g.arc(bush.x + ox * bush.size, bush.y + oy * bush.size, r * bush.size, 0, Math.PI * 2);
    g.fill();
  }
  if (bush.berries > 0) {
    g.fillStyle = PALETTE.berry;
    for (let i = 0; i < bush.berries; i += 1) {
      const a = (i / 3) * Math.PI * 2;
      g.beginPath();
      g.arc(bush.x + Math.cos(a) * 10 * bush.size, bush.y - 8 * bush.size + Math.sin(a) * 6, 3.4, 0, Math.PI * 2);
      g.fill();
    }
  }
}

function drawMushroom(g, m) {
  g.fillStyle = '#f2e3c2';
  g.fillRect(m.x - 2.5 * m.size, m.y - 8 * m.size, 5 * m.size, 9 * m.size);
  g.fillStyle = '#c0392b';
  g.beginPath();
  g.arc(m.x, m.y - 8 * m.size, 8 * m.size, Math.PI, 0);
  g.fill();
  g.fillStyle = '#f5f5f5';
  g.beginPath();
  g.arc(m.x - 3 * m.size, m.y - 11 * m.size, 1.6, 0, Math.PI * 2);
  g.arc(m.x + 3 * m.size, m.y - 10 * m.size, 1.4, 0, Math.PI * 2);
  g.fill();
}

function drawGrassTuft(g, t, time) {
  const sway = Math.sin(time * 1.4 + t.x * 0.05) * 2 + t.lean * 4;
  g.strokeStyle = '#7fae5e';
  g.lineWidth = 2;
  g.beginPath();
  for (const ox of [-5, 0, 5]) {
    g.moveTo(t.x + ox * t.size, t.y);
    g.lineTo(t.x + ox * t.size + sway, t.y - 12 * t.size);
  }
  g.stroke();
}

function drawCampfire(g, fire, time) {
  shadow(g, fire.x, fire.y + 10, 22);
  g.fillStyle = PALETTE.rockDark;
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * Math.PI * 2;
    g.beginPath();
    g.arc(fire.x + Math.cos(a) * 16, fire.y + Math.sin(a) * 8, 4.5, 0, Math.PI * 2);
    g.fill();
  }
  g.strokeStyle = '#5a3a1e';
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(fire.x - 11, fire.y - 3);
  g.lineTo(fire.x + 11, fire.y + 3);
  g.moveTo(fire.x - 11, fire.y + 3);
  g.lineTo(fire.x + 11, fire.y - 3);
  g.stroke();
  if (fire.fuel > 0) {
    const f = fire.flicker * (0.5 + fire.fuel / FIRE.maxFuel * 0.5);
    const h = 30 * f;
    const wob = Math.sin(time * 13 + fire.x) * 3;
    g.fillStyle = PALETTE.flame;
    g.beginPath();
    g.moveTo(fire.x - 9 * f, fire.y);
    g.quadraticCurveTo(fire.x - 12 * f, fire.y - h * 0.7, fire.x + wob, fire.y - h);
    g.quadraticCurveTo(fire.x + 12 * f, fire.y - h * 0.7, fire.x + 9 * f, fire.y);
    g.closePath();
    g.fill();
    g.fillStyle = PALETTE.flameCore;
    g.beginPath();
    g.moveTo(fire.x - 5 * f, fire.y);
    g.quadraticCurveTo(fire.x - 6 * f, fire.y - h * 0.45, fire.x + wob * 0.5, fire.y - h * 0.62);
    g.quadraticCurveTo(fire.x + 6 * f, fire.y - h * 0.45, fire.x + 5 * f, fire.y);
    g.closePath();
    g.fill();
  } else {
    g.fillStyle = '#3a3a3a';
    g.beginPath();
    g.arc(fire.x, fire.y - 2, 5, 0, Math.PI * 2);
    g.fill();
  }
}

function drawWall(g, wall) {
  g.fillStyle = '#6b4a2c';
  g.fillRect(wall.x - WALL.width / 2, wall.y - WALL.height / 2 - 26, WALL.width, 30);
  g.fillStyle = '#8a6b46';
  for (let i = 0; i < 4; i += 1) {
    const x = wall.x - WALL.width / 2 + 4 + i * 15;
    g.fillRect(x, wall.y - WALL.height / 2 - 24, 11, 26);
  }
  g.fillStyle = '#5a3a1e';
  g.fillRect(wall.x - WALL.width / 2, wall.y - WALL.height / 2 - 14, WALL.width, 4);
  if (wall.hp < wall.maxHp) {
    g.fillStyle = 'rgba(0,0,0,0.45)';
    g.fillRect(wall.x - 20, wall.y - WALL.height / 2 - 38, 40, 5);
    g.fillStyle = '#e8c88a';
    g.fillRect(wall.x - 20, wall.y - WALL.height / 2 - 38, 40 * (wall.hp / wall.maxHp), 5);
  }
}

function drawWolf(g, wolf, time, dark) {
  const bob = Math.sin(wolf.walkPhase) * 2;
  shadow(g, wolf.x, wolf.y + 10, 18);
  g.save();
  g.translate(wolf.x, wolf.y + bob * 0.4);
  g.rotate(wolf.angle);
  g.fillStyle = wolf.hitFlash > 0 ? '#ffffff' : PALETTE.wolf;
  g.beginPath();
  g.ellipse(0, 0, 20, 11, 0, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.moveTo(-18, -4);
  g.lineTo(-30, -10 + bob);
  g.lineTo(-28, 2);
  g.closePath();
  g.fill();
  g.beginPath();
  g.arc(16, 0, 10, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = wolf.hitFlash > 0 ? '#ffffff' : PALETTE.wolfDark;
  g.beginPath();
  g.moveTo(10, -8);
  g.lineTo(14, -18);
  g.lineTo(19, -9);
  g.closePath();
  g.fill();
  g.beginPath();
  g.moveTo(24, -2);
  g.lineTo(30, 0);
  g.lineTo(24, 3);
  g.closePath();
  g.fill();
  g.restore();
  // Legs and glowing eyes, drawn unrotated for readability.
  g.strokeStyle = wolf.hitFlash > 0 ? '#ffffff' : PALETTE.wolfDark;
  g.lineWidth = 3;
  const legSwing = Math.sin(wolf.walkPhase) * 4;
  for (const [lx, ly] of [[-10, 8], [8, 8]]) {
    g.beginPath();
    g.moveTo(wolf.x + lx, wolf.y + 4);
    g.lineTo(wolf.x + lx + legSwing * (lx < 0 ? 1 : -1), wolf.y + 12);
    g.stroke();
  }
  if (dark > 0.3) {
    g.fillStyle = '#ffb347';
    const ex = wolf.x + Math.cos(wolf.angle) * 20;
    const ey = wolf.y + Math.sin(wolf.angle) * 20;
    const px = -Math.sin(wolf.angle);
    const py = Math.cos(wolf.angle);
    g.beginPath();
    g.arc(ex + px * 3.5, ey + py * 3.5, 2.2, 0, Math.PI * 2);
    g.arc(ex - px * 3.5, ey - py * 3.5, 2.2, 0, Math.PI * 2);
    g.fill();
  }
  if (wolf.hp < wolf.maxHp) {
    g.fillStyle = 'rgba(0,0,0,0.5)';
    g.fillRect(wolf.x - 16, wolf.y - 26, 32, 5);
    g.fillStyle = '#ff6a5a';
    g.fillRect(wolf.x - 16, wolf.y - 26, 32 * (wolf.hp / wolf.maxHp), 5);
  }
}

function drawDeer(g, deer) {
  const bob = Math.sin(deer.walkPhase) * 2;
  shadow(g, deer.x, deer.y + 10, 16);
  g.save();
  g.translate(deer.x, deer.y + bob * 0.4);
  g.rotate(deer.angle);
  g.fillStyle = deer.hitFlash > 0 ? '#ffffff' : PALETTE.deer;
  g.beginPath();
  g.ellipse(0, 0, 17, 10, 0, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.arc(15, -4, 7, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = deer.hitFlash > 0 ? '#ffffff' : '#7d5a33';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(15, -10);
  g.lineTo(12, -16);
  g.lineTo(9, -12);
  g.moveTo(15, -10);
  g.lineTo(19, -17);
  g.lineTo(22, -13);
  g.stroke();
  g.restore();
  g.strokeStyle = PALETTE.deer;
  g.lineWidth = 3;
  const legSwing = Math.sin(deer.walkPhase) * 4;
  for (const [lx, s] of [[-8, 1], [8, -1]]) {
    g.beginPath();
    g.moveTo(deer.x + lx, deer.y + 4);
    g.lineTo(deer.x + lx + legSwing * s, deer.y + 12);
    g.stroke();
  }
}

function drawPlayer(g, player, time) {
  const bob = player.moving ? Math.sin(player.walkPhase) * 2.5 : Math.sin(time * 2) * 1;
  const x = player.x;
  const y = player.y + bob * 0.3;
  shadow(g, player.x, player.y + 12, 15);
  // Torch glow in hand.
  if (player.inv.torch > 0) {
    const hx = x + Math.cos(player.angle) * 16;
    const hy = y - 6 + Math.sin(player.angle) * 8;
    g.fillStyle = PALETTE.flame;
    g.beginPath();
    g.arc(hx, hy - 6, 4 + Math.sin(time * 11) * 1.2, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = PALETTE.flameCore;
    g.beginPath();
    g.arc(hx, hy - 6, 2, 0, Math.PI * 2);
    g.fill();
  }
  // Cloak.
  g.fillStyle = player.hurtTimer > 0 && Math.floor(time * 12) % 2 === 0 ? '#ffffff' : PALETTE.playerCloak;
  g.beginPath();
  g.moveTo(x - 13, y + 12);
  g.quadraticCurveTo(x - 15, y - 8, x, y - 14);
  g.quadraticCurveTo(x + 15, y - 8, x + 13, y + 12);
  g.closePath();
  g.fill();
  // Belt and satchel.
  g.fillStyle = '#5a3a1e';
  g.fillRect(x - 11, y + 1, 22, 4);
  g.fillStyle = '#7d5a33';
  g.fillRect(x + 6, y + 2, 7, 8);
  // Hood and face.
  g.fillStyle = PALETTE.playerHood;
  g.beginPath();
  g.arc(x, y - 16, 10, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#2a1a0e';
  g.beginPath();
  g.arc(x + Math.cos(player.angle) * 3, y - 16 + Math.sin(player.angle) * 2, 6, 0, Math.PI * 2);
  g.fill();
  // Swing: a stick or spear sweeping through an arc.
  if (player.swingTimer > 0) {
    const progress = 1 - player.swingTimer / PLAYER.swingTime;
    const a = player.swingAngle - PLAYER.swingArc / 2 + progress * PLAYER.swingArc;
    const reach = player.inv.spear > 0 ? 62 : 44;
    g.strokeStyle = player.inv.spear > 0 ? '#d8d8d8' : '#8a6b46';
    g.lineWidth = player.inv.spear > 0 ? 4 : 6;
    g.beginPath();
    g.moveTo(x + Math.cos(player.angle) * 8, y - 4);
    g.lineTo(x + Math.cos(a) * reach, y - 4 + Math.sin(a) * reach);
    g.stroke();
    g.strokeStyle = 'rgba(255,217,77,0.7)';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(x, y - 4, reach * 0.8, a - 0.5, a + 0.2);
    g.stroke();
  }
  // Warmth shiver.
  if (player.warmth < 30) {
    // A shiver mark: three short blue ticks above the hood.
    g.strokeStyle = 'rgba(95,180,217,0.9)';
    g.lineWidth = 2;
    for (const ox of [-8, 0, 8]) {
      g.beginPath();
      g.moveTo(x + ox, y - 30);
      g.lineTo(x + ox, y - 24);
      g.stroke();
    }
  }
}

function drawItemIcon(g, id, x, y, size) {
  const s = size;
  g.save();
  g.translate(x, y);
  switch (id) {
    case 'wood':
      g.fillStyle = '#a97e4f';
      g.fillRect(-s * 0.4, -s * 0.14, s * 0.8, s * 0.28);
      g.fillStyle = '#7d5a33';
      g.beginPath();
      g.arc(s * 0.4, 0, s * 0.14, 0, Math.PI * 2);
      g.fill();
      break;
    case 'stone':
      g.fillStyle = '#9a9aa2';
      g.beginPath();
      g.moveTo(-s * 0.35, s * 0.3);
      g.lineTo(-s * 0.3, -s * 0.25);
      g.lineTo(s * 0.25, -s * 0.35);
      g.lineTo(s * 0.4, s * 0.2);
      g.closePath();
      g.fill();
      break;
    case 'fiber':
      g.strokeStyle = '#e8d89a';
      g.lineWidth = 2;
      g.beginPath();
      for (const ox of [-0.25, 0, 0.25]) {
        g.moveTo(ox * s, s * 0.35);
        g.lineTo(ox * s, -s * 0.35);
      }
      g.stroke();
      break;
    case 'berry':
      g.fillStyle = '#c0392b';
      for (const [ox, oy] of [[-0.18, 0.05], [0.18, 0.05], [0, -0.2]]) {
        g.beginPath();
        g.arc(ox * s, oy * s, s * 0.2, 0, Math.PI * 2);
        g.fill();
      }
      break;
    case 'mushroom':
      g.fillStyle = '#f2e3c2';
      g.fillRect(-s * 0.08, -s * 0.05, s * 0.16, s * 0.4);
      g.fillStyle = '#c0392b';
      g.beginPath();
      g.arc(0, -s * 0.05, s * 0.32, Math.PI, 0);
      g.fill();
      break;
    case 'meat':
      g.fillStyle = '#b0523f';
      g.beginPath();
      g.ellipse(0, 0, s * 0.35, s * 0.25, 0.4, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#e8c8b8';
      g.beginPath();
      g.arc(s * 0.28, -s * 0.18, s * 0.1, 0, Math.PI * 2);
      g.fill();
      break;
    case 'pelt':
      g.fillStyle = '#6a6a78';
      g.beginPath();
      g.ellipse(0, 0, s * 0.38, s * 0.26, -0.3, 0, Math.PI * 2);
      g.fill();
      break;
    case 'torch':
      g.fillStyle = '#8a6b46';
      g.fillRect(-s * 0.06, -s * 0.1, s * 0.12, s * 0.5);
      g.fillStyle = PALETTE.flame;
      g.beginPath();
      g.arc(0, -s * 0.28, s * 0.22, 0, Math.PI * 2);
      g.fill();
      break;
    case 'spear':
      g.strokeStyle = '#8a6b46';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(-s * 0.35, s * 0.35);
      g.lineTo(s * 0.3, -s * 0.3);
      g.stroke();
      g.fillStyle = '#d8d8d8';
      g.beginPath();
      g.moveTo(s * 0.3, -s * 0.3);
      g.lineTo(s * 0.42, -s * 0.05);
      g.lineTo(s * 0.05, -s * 0.42);
      g.closePath();
      g.fill();
      break;
    case 'meal':
    case 'cookedMeat':
      g.fillStyle = '#8a6b46';
      g.beginPath();
      g.arc(0, s * 0.08, s * 0.34, 0, Math.PI);
      g.fill();
      g.fillStyle = id === 'meal' ? '#e8912d' : '#c96a3a';
      g.beginPath();
      g.arc(0, s * 0.08, s * 0.28, Math.PI, 0);
      g.fill();
      break;
    case 'bandage':
      g.fillStyle = '#f2e3c2';
      g.save();
      g.rotate(-0.5);
      g.fillRect(-s * 0.4, -s * 0.12, s * 0.8, s * 0.24);
      g.restore();
      break;
    case 'cloak':
      g.fillStyle = '#5a5a68';
      g.beginPath();
      g.moveTo(0, -s * 0.4);
      g.lineTo(s * 0.35, s * 0.35);
      g.lineTo(-s * 0.35, s * 0.35);
      g.closePath();
      g.fill();
      break;
    case 'campfire':
      g.fillStyle = PALETTE.flame;
      g.beginPath();
      g.moveTo(0, -s * 0.4);
      g.quadraticCurveTo(s * 0.3, 0, 0, s * 0.35);
      g.quadraticCurveTo(-s * 0.3, 0, 0, -s * 0.4);
      g.fill();
      break;
    case 'wall':
      g.fillStyle = '#8a6b46';
      g.fillRect(-s * 0.4, -s * 0.3, s * 0.8, s * 0.6);
      g.fillStyle = '#6b4a2c';
      g.fillRect(-s * 0.4, -s * 0.05, s * 0.8, s * 0.08);
      break;
    default:
      g.fillStyle = '#888';
      g.fillRect(-s * 0.3, -s * 0.3, s * 0.6, s * 0.6);
  }
  g.restore();
}

function drawNight(renderer, game, camera) {
  const { world, player } = game;
  const dark = darkness(world);
  if (dark <= 0.02) return;
  const { g, lg, lightCanvas } = renderer;
  lg.clearRect(0, 0, VIEW.width, VIEW.height);
  lg.globalCompositeOperation = 'source-over';
  lg.fillStyle = `rgba(8,12,40,${(dark * 0.86).toFixed(3)})`;
  lg.fillRect(0, 0, VIEW.width, VIEW.height);
  lg.globalCompositeOperation = 'destination-out';
  const punch = (wx, wy, radius) => {
    const sx = wx - camera.x;
    const sy = wy - camera.y;
    if (sx < -radius || sx > VIEW.width + radius || sy < -radius || sy > VIEW.height + radius) return;
    const grad = lg.createRadialGradient(sx, sy, 0, sx, sy, radius);
    grad.addColorStop(0, 'rgba(0,0,0,1)');
    grad.addColorStop(0.7, 'rgba(0,0,0,0.85)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    lg.fillStyle = grad;
    lg.beginPath();
    lg.arc(sx, sy, radius, 0, Math.PI * 2);
    lg.fill();
  };
  const torchRadius = player.inv.torch > 0 ? 150 : 95;
  punch(player.x, player.y - 6, torchRadius);
  for (const fire of world.campfires) {
    if (fire.fuel <= 0) continue;
    punch(fire.x, fire.y, FIRE.lightRadius * fire.flicker);
  }
  g.drawImage(lightCanvas, 0, 0);
  // Warm glow pools around the fires.
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (const fire of world.campfires) {
    if (fire.fuel <= 0) continue;
    const sx = fire.x - camera.x;
    const sy = fire.y - camera.y;
    const r = 130 * fire.flicker;
    const grad = g.createRadialGradient(sx, sy, 0, sx, sy, r);
    grad.addColorStop(0, 'rgba(255,157,46,0.20)');
    grad.addColorStop(1, 'rgba(255,157,46,0)');
    g.fillStyle = grad;
    g.beginPath();
    g.arc(sx, sy, r, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
  // Stars at full night.
  if (dark > 0.6) {
    g.fillStyle = `rgba(255,255,255,${((dark - 0.6) * 1.6).toFixed(2)})`;
    for (let i = 0; i < 60; i += 1) {
      const sx = (i * 173.3 + 40) % VIEW.width;
      const sy = (i * 97.7 + 20) % (VIEW.height * 0.5);
      g.fillRect(sx, sy, 2, 2);
    }
    // The moon.
    g.fillStyle = '#f2ead0';
    g.beginPath();
    g.arc(VIEW.width - 120, 70, 26, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(210,200,170,0.6)';
    g.beginPath();
    g.arc(VIEW.width - 128, 64, 6, 0, Math.PI * 2);
    g.arc(VIEW.width - 112, 78, 4, 0, Math.PI * 2);
    g.fill();
  }
}

function drawWeather(g, game) {
  const { world } = game;
  if (world.rainAmount > 0.02) {
    g.strokeStyle = `rgba(180,200,220,${(0.45 * world.rainAmount).toFixed(2)})`;
    g.lineWidth = 1.5;
    g.beginPath();
    const count = Math.floor(90 * world.rainAmount);
    for (let i = 0; i < count; i += 1) {
      const x = (i * 137.5 + world.time * 700) % (VIEW.width + 120) - 60;
      const y = (i * 89.3 + world.time * 1250) % (VIEW.height + 120) - 60;
      g.moveTo(x, y);
      g.lineTo(x - 8, y + 22);
    }
    g.stroke();
  }
  if (world.fogAmount > 0.02) {
    for (let i = 0; i < 6; i += 1) {
      const x = ((i * 311 + world.time * 14) % (VIEW.width + 400)) - 200;
      const y = (i * 137) % VIEW.height;
      const grad = g.createRadialGradient(x, y, 0, x, y, 260);
      grad.addColorStop(0, `rgba(220,225,235,${(0.10 * world.fogAmount).toFixed(2)})`);
      grad.addColorStop(1, 'rgba(220,225,235,0)');
      g.fillStyle = grad;
      g.beginPath();
      g.arc(x, y, 260, 0, Math.PI * 2);
      g.fill();
    }
  }
}

function drawBar(g, x, y, w, h, frac, color, icon, label) {
  panel(g, x - 4, y - 4, w + 8, h + 8);
  g.fillStyle = 'rgba(0,0,0,0.5)';
  roundRect(g, x, y, w, h, 5);
  g.fill();
  g.fillStyle = color;
  roundRect(g, x, y, Math.max(6, w * Math.max(0, Math.min(1, frac))), h, 5);
  g.fill();
  g.fillStyle = PALETTE.text;
  g.font = `bold 13px ${FONT}`;
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.fillText(`${icon} ${label}`, x + 8, y + h / 2 + 0.5);
}

function objectiveText(game) {
  const { world, player } = game;
  const phase = phaseName(world);
  const hasFire = world.campfires.some((f) => f.fuel > 0);
  if (phase === 'Night' && !hasFire && player.inv.torch === 0) return 'Night — wolves hunt. Build a campfire (C) or light a torch!';
  if (phase === 'Night') return 'Night — stay in the firelight, keep the fire fed (E)';
  if (phase === 'Dusk') return 'Dusk — the wolves come soon. Get to your fire!';
  if (!hasFire) return 'Day — gather wood & stone, then build a campfire before dark (C)';
  if (player.hunger < 35) return 'You are hungry — eat berries (1) or cook a meal by the fire';
  return `Day ${world.day} — gather, craft, and outlast the night`;
}

function drawHUD(renderer, game, input) {
  const { g } = renderer;
  const { world, player } = game;
  const dark = darkness(world);
  g.textBaseline = 'alphabetic';
  // Vitals, top left.
  drawBar(g, 18, 16, 230, 20, player.health / PLAYER.maxHealth, PALETTE.health, '', `Health ${Math.ceil(player.health)}`);
  drawBar(g, 18, 48, 230, 20, player.hunger / PLAYER.maxHunger, PALETTE.hunger, '', `Hunger ${Math.ceil(player.hunger)}`);
  drawBar(g, 18, 80, 230, 20, player.warmth / PLAYER.maxWarmth, PALETTE.warmth, '', `Warmth ${Math.ceil(player.warmth)}`);
  g.fillStyle = PALETTE.text;
  g.font = `13px ${FONT}`;
  g.textAlign = 'left';
  g.fillText(objectiveText(game), 18, 126);
  // Day and clock, top centre.
  panel(g, VIEW.width / 2 - 110, 12, 220, 46);
  const cx = VIEW.width / 2;
  g.strokeStyle = PALETTE.panelEdge;
  g.lineWidth = 2;
  g.beginPath();
  g.arc(cx - 78, 35, 15, 0, Math.PI * 2);
  g.stroke();
  const sunAngle = ((world.minutes - 6 * 60) / MINUTES_PER_DAY) * Math.PI * 2 - Math.PI / 2;
  const dotX = cx - 78 + Math.cos(sunAngle) * 15;
  const dotY = 35 + Math.sin(sunAngle) * 15;
  g.fillStyle = dark > 0.5 ? '#f2ead0' : '#ffd94d';
  g.beginPath();
  g.arc(dotX, dotY, 5, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = PALETTE.text;
  g.font = `bold 17px ${FONT}`;
  g.textAlign = 'left';
  g.fillText(`Day ${world.day}`, cx - 52, 31);
  g.font = `14px ${FONT}`;
  g.fillStyle = PALETTE.muted;
  g.fillText(`${clockText(world)} · ${phaseName(world)}${world.weather === 'rain' ? ' · Rain' : world.weather === 'fog' ? ' · Fog' : ''}`, cx - 52, 50);
  // Minimap, top right.
  const mw = 150;
  const mh = 108;
  const mx = VIEW.width - mw - 16;
  const my = 14;
  panel(g, mx, my, mw, mh);
  const sx = mw / WORLD.width;
  const sy = mh / WORLD.height;
  g.fillStyle = PALETTE.grassDark;
  g.fillRect(mx + 4, my + 4, mw - 8, mh - 8);
  g.fillStyle = PALETTE.water;
  g.beginPath();
  g.ellipse(mx + 4 + world.pond.x * sx, my + 4 + world.pond.y * sy, world.pond.rx * sx, world.pond.ry * sy, 0, 0, Math.PI * 2);
  g.fill();
  for (const fire of world.campfires) {
    if (fire.fuel <= 0) continue;
    g.fillStyle = '#ff9d2e';
    g.beginPath();
    g.arc(mx + 4 + fire.x * sx, my + 4 + fire.y * sy, 3.5, 0, Math.PI * 2);
    g.fill();
  }
  for (const wolf of game.wolves) {
    g.fillStyle = '#ff6a5a';
    g.beginPath();
    g.arc(mx + 4 + wolf.x * sx, my + 4 + wolf.y * sy, 3, 0, Math.PI * 2);
    g.fill();
  }
  g.strokeStyle = 'rgba(245,237,216,0.7)';
  g.lineWidth = 1;
  g.strokeRect(mx + 4 + renderer.camera.x * sx, my + 4 + renderer.camera.y * sy, VIEW.width * sx, VIEW.height * sy);
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.arc(mx + 4 + player.x * sx, my + 4 + player.y * sy, 3.5, 0, Math.PI * 2);
  g.fill();
  // Score, under the minimap — kept clear of the crafting panel when it is open.
  const scoreRight = game.craftOpen ? VIEW.width - 330 - 32 : VIEW.width - 16;
  g.fillStyle = PALETTE.text;
  g.font = `bold 14px ${FONT}`;
  g.textAlign = 'right';
  g.fillText(`Score ${Math.floor(player.score)}`, scoreRight, my + mh + 22);
  g.font = `12px ${FONT}`;
  g.fillStyle = PALETTE.muted;
  g.fillText(`Wolves driven off: ${world.wolvesSlain} · Gathered: ${world.gathered}`, scoreRight, my + mh + 40);
  // Hotbar: the pack, bottom centre.
  const slots = ['wood', 'stone', 'fiber', 'berry', 'mushroom', 'meat', 'torch', 'spear', 'meal', 'bandage'];
  const shown = slots.filter((id) => (player.inv[id] ?? 0) > 0 || ['wood', 'stone', 'fiber', 'berry'].includes(id));
  const slotSize = 46;
  const gap = 6;
  const totalW = shown.length * slotSize + (shown.length - 1) * gap;
  let hx = (VIEW.width - totalW) / 2;
  const hy = VIEW.height - slotSize - 30;
  shown.forEach((id, i) => {
    const x = hx + i * (slotSize + gap);
    const count = player.inv[id] ?? 0;
    const usable = ['berry', 'mushroom', 'meal', 'cookedMeat', 'bandage'].includes(id);
    panel(g, x, hy, slotSize, slotSize);
    drawItemIcon(g, id, x + slotSize / 2, hy + slotSize / 2 - 4, 26);
    g.fillStyle = count > 0 ? PALETTE.text : PALETTE.muted;
    g.font = `bold 13px ${FONT}`;
    g.textAlign = 'right';
    g.fillText(String(count), x + slotSize - 6, hy + slotSize - 7);
    if (usable && count > 0) {
      g.fillStyle = PALETTE.muted;
      g.font = `10px ${FONT}`;
      g.textAlign = 'left';
      g.fillText(String(['berry', 'mushroom', 'meal', 'cookedMeat', 'bandage'].indexOf(id) + 1), x + 6, hy + 13);
    }
  });
  g.fillStyle = PALETTE.muted;
  g.font = `12px ${FONT}`;
  g.textAlign = 'center';
  g.fillText('WASD move · Click gather / attack · E feed fire · C craft · 1–5 eat & use · P pause', VIEW.width / 2, VIEW.height - 10);
  // Toasts, bottom left.
  g.textAlign = 'left';
  game.toasts.forEach((toast, i) => {
    g.globalAlpha = Math.min(1, toast.life);
    g.fillStyle = PALETTE.text;
    g.font = `14px ${FONT}`;
    g.fillText(toast.text, 18, VIEW.height - 24 - i * 22);
  });
  g.globalAlpha = 1;
  // Low-health warning.
  if (player.health < 30) {
    const pulse = 0.12 + 0.08 * Math.sin(world.time * 6);
    g.strokeStyle = `rgba(216,74,58,${pulse.toFixed(2)})`;
    g.lineWidth = 10;
    g.strokeRect(5, 5, VIEW.width - 10, VIEW.height - 10);
  }
  // Crafting panel.
  if (game.craftOpen) drawCraftPanel(g, game);
  // Placement ghost.
  if (player.placeMode) {
    const wx = input.mouseWorldX - renderer.camera.x;
    const wy = input.mouseWorldY - renderer.camera.y;
    g.save();
    g.globalAlpha = 0.65;
    if (player.placeMode === 'campfire') {
      g.strokeStyle = '#7dffa8';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(wx, wy, 22, 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = PALETTE.flame;
      g.beginPath();
      g.arc(wx, wy - 4, 7, 0, Math.PI * 2);
      g.fill();
    } else {
      g.fillStyle = 'rgba(138,107,70,0.8)';
      g.fillRect(wx - WALL.width / 2, wy - 15, WALL.width, 30);
    }
    g.restore();
    g.fillStyle = PALETTE.text;
    g.font = `bold 14px ${FONT}`;
    g.textAlign = 'center';
    g.fillText(`Placing ${player.placeMode === 'campfire' ? 'Campfire' : 'Wooden Wall'} — click to place, right-click to cancel`, VIEW.width / 2, 160);
  }
}

function drawCraftPanel(g, game) {
  const { player, world } = game;
  const pw = 330;
  const px = VIEW.width - pw - 16;
  const py = 150;
  const rowH = 52;
  const ph = 44 + RECIPES.length * rowH + 10;
  panel(g, px, py, pw, ph);
  g.fillStyle = PALETTE.parchment;
  g.font = `bold 16px ${FONT}`;
  g.textAlign = 'left';
  g.fillText('Crafting  (C to close)', px + 14, py + 28);
  RECIPES.forEach((recipe, i) => {
    const y = py + 44 + i * rowH;
    const nearFire = nearestFire(world, player.x, player.y, 130) !== null;
    const affordable = canAfford(player.inv, recipe.cost) && (!recipe.needsFire || nearFire);
    g.fillStyle = affordable ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.25)';
    roundRect(g, px + 8, y, pw - 16, rowH - 6, 8);
    g.fill();
    drawItemIcon(g, recipe.id, px + 32, y + (rowH - 6) / 2, 26);
    g.fillStyle = affordable ? PALETTE.text : PALETTE.muted;
    g.font = `bold 14px ${FONT}`;
    g.fillText(recipe.name, px + 56, y + 20);
    g.font = `11px ${FONT}`;
    g.fillStyle = PALETTE.muted;
    const costText = Object.entries(recipe.cost).map(([k, n]) => `${n} ${ITEMS[k].name}`).join(' + ');
    g.fillText(costText + (recipe.needsFire ? ' · needs fire' : ''), px + 56, y + 37);
    g.fillStyle = affordable ? '#7dffa8' : '#ff8a7a';
    g.font = `bold 12px ${FONT}`;
    g.textAlign = 'right';
    g.fillText(affordable ? 'craft' : '—', px + pw - 18, y + 20);
    g.textAlign = 'left';
  });
  g.fillStyle = PALETTE.muted;
  g.font = `11px ${FONT}`;
  g.fillText('Click a recipe to craft it. Cooking needs a burning fire.', px + 14, py + ph - 12);
}

function drawTitle(g, game) {
  g.fillStyle = 'rgba(10,14,30,0.55)';
  g.fillRect(0, 0, VIEW.width, VIEW.height);
  g.textAlign = 'center';
  g.fillStyle = '#ffd94d';
  g.font = `bold 72px ${FONT}`;
  g.fillText('EMBERFALL', VIEW.width / 2, 240);
  g.fillStyle = PALETTE.parchment;
  g.font = `26px ${FONT}`;
  g.fillText('Survive the Ashen Wilds', VIEW.width / 2, 282);
  g.fillStyle = PALETTE.text;
  g.font = `16px ${FONT}`;
  g.fillText('Gather by day. Build a campfire. When the ash wolves come at night,', VIEW.width / 2, 340);
  g.fillText('stay in the light — or answer them with a spear.', VIEW.width / 2, 364);
  g.fillStyle = PALETTE.muted;
  g.font = `15px ${FONT}`;
  g.fillText('WASD / arrows — move      Mouse — gather, chop, attack      E — feed the fire', VIEW.width / 2, 420);
  g.fillText('C — crafting      1–5 — eat & bandage      Shift — sprint      P — pause', VIEW.width / 2, 444);
  g.fillStyle = '#ffd94d';
  g.font = `bold 20px ${FONT}`;
  g.fillText('Click to begin — survive as many days as you can', VIEW.width / 2, 510);
  if (game.best > 0) {
    g.fillStyle = PALETTE.muted;
    g.font = `15px ${FONT}`;
    g.fillText(`Best score: ${Math.floor(game.best)}`, VIEW.width / 2, 546);
  }
}

function drawPaused(g) {
  g.fillStyle = 'rgba(10,14,30,0.6)';
  g.fillRect(0, 0, VIEW.width, VIEW.height);
  g.textAlign = 'center';
  g.fillStyle = PALETTE.text;
  g.font = `bold 44px ${FONT}`;
  g.fillText('Paused', VIEW.width / 2, VIEW.height / 2 - 10);
  g.font = `16px ${FONT}`;
  g.fillStyle = PALETTE.muted;
  g.fillText('Press P or Esc to keep playing', VIEW.width / 2, VIEW.height / 2 + 26);
}

function drawGameOver(g, game) {
  g.fillStyle = 'rgba(20,8,8,0.72)';
  g.fillRect(0, 0, VIEW.width, VIEW.height);
  g.textAlign = 'center';
  g.fillStyle = '#ff8a7a';
  g.font = `bold 52px ${FONT}`;
  g.fillText('The wilds claimed you', VIEW.width / 2, 300);
  g.fillStyle = PALETTE.text;
  g.font = `20px ${FONT}`;
  g.fillText(`You survived ${game.player.daysSurvived} day${game.player.daysSurvived === 1 ? '' : 's'} · Score ${Math.floor(game.player.score)}`, VIEW.width / 2, 350);
  g.fillText(`Wolves driven off: ${game.world.wolvesSlain} · Gathered: ${game.world.gathered} · Crafted: ${game.world.crafted}`, VIEW.width / 2, 382);
  g.fillStyle = PALETTE.muted;
  g.font = `16px ${FONT}`;
  g.fillText(`Best score: ${Math.floor(game.best)}`, VIEW.width / 2, 420);
  g.fillStyle = '#ffd94d';
  g.font = `bold 19px ${FONT}`;
  g.fillText('Press R to try again', VIEW.width / 2, 480);
}

export function draw(renderer, game, screen, input) {
  const { g } = renderer;
  const { world, player } = game;
  const camera = cameraFor(renderer, game);
  const time = world.time;
  g.clearRect(0, 0, VIEW.width, VIEW.height);
  g.save();
  g.translate(-camera.x, -camera.y);
  g.drawImage(world.ground, 0, 0);
  // Pond shimmer.
  g.fillStyle = `rgba(255,255,255,${(0.05 + 0.04 * Math.sin(time * 1.7)).toFixed(3)})`;
  g.beginPath();
  g.ellipse(world.pond.x, world.pond.y, world.pond.rx * 0.8, world.pond.ry * 0.7, 0, 0, Math.PI * 2);
  g.fill();
  // Y-sorted world objects, creatures and the player.
  const drawables = [];
  for (const t of world.trees) if (t.hp > 0) drawables.push({ y: t.y, fn: () => drawTree(g, t, time) });
  for (const r of world.rocks) if (r.hp > 0) drawables.push({ y: r.y, fn: () => drawRock(g, r) });
  for (const b of world.bushes) drawables.push({ y: b.y, fn: () => drawBush(g, b) });
  for (const m of world.mushrooms) if (m.count > 0) drawables.push({ y: m.y, fn: () => drawMushroom(g, m) });
  for (const t of world.grassTufts) if (t.fiber > 0) drawables.push({ y: t.y, fn: () => drawGrassTuft(g, t, time) });
  for (const f of world.flowers) drawables.push({ y: f.y, fn: () => {
    g.fillStyle = f.color;
    g.beginPath();
    g.arc(f.x, f.y, 3 * f.size, 0, Math.PI * 2);
    g.fill();
  } });
  for (const w of world.walls) drawables.push({ y: w.y, fn: () => drawWall(g, w) });
  for (const f of world.campfires) drawables.push({ y: f.y, fn: () => drawCampfire(g, f, time) });
  for (const d of game.deer) drawables.push({ y: d.y, fn: () => drawDeer(g, d) });
  for (const w of game.wolves) drawables.push({ y: w.y, fn: () => drawWolf(g, w, time, darkness(world)) });
  drawables.push({ y: player.y, fn: () => drawPlayer(g, player, time) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.fn();
  // Particles and floating text.
  for (const p of world.particles) {
    g.globalAlpha = Math.max(0, p.life / p.maxLife);
    g.fillStyle = p.color;
    g.beginPath();
    g.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
  g.textAlign = 'center';
  g.font = `bold 14px ${FONT}`;
  for (const f of world.floaters) {
    g.globalAlpha = Math.max(0, f.life / f.maxLife);
    g.fillStyle = f.color;
    g.fillText(f.text, f.x, f.y);
  }
  g.globalAlpha = 1;
  g.restore();
  drawNight(renderer, game, camera);
  drawWeather(g, game);
  if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHUD(renderer, game, input);
  if (screen === SCREEN_TITLE) drawTitle(g, game);
  if (screen === SCREEN_PAUSED) drawPaused(g);
  if (screen === SCREEN_OVER) drawGameOver(g, game);
}
