// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, play, paused and game over.
//
// ?seed=N fixes the world. ?shot=day|night|craft|storm (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, resetWorld, updateWorld } from './world.js';
import {
  ACTION_CONFIRM, ACTION_CRAFT, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART,
  createInput, endFrame, takePressed,
} from './input.js';
import { createGame, resetGame, tryCraftPublic, updateGame } from './entities.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, draw } from './render.js';
import { stageShot } from './shots.js';
import { ensureAudio, toggleMute } from './audio.js';
import { RECIPES } from './crafting.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const rng = createRandom(seed);
const world = createWorld(rng);
const game = createGame(rng);
game.world = world;
game.player = null;
const renderer = createRenderer(canvas);
// A handle for automated play-testing; the game itself never reads it.
window.__emberfall = game;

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

function announce(message) {
  status.textContent = message;
}

function startGame() {
  resetWorld(world);
  game.player = null;
  resetGame(game, rng);
  game.best = readBest();
  announce('Playing. Gather wood and stone, build a campfire before nightfall.');
}

function runShot(name) {
  resetWorld(world);
  game.player = null;
  resetGame(game, rng);
  game.best = readBest();
  const scene = stageShot(name, game);
  let painted = 0;
  function paint() {
    draw(renderer, game, scene.screen, { mouseWorldX: game.player.x, mouseWorldY: game.player.y });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  game.best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // The crafting panel is drawn by the renderer; clicks on it are checked here, in
  // screen space, before the game reads them as world clicks.
  function craftPanelClick(x, y) {
    if (!game.craftOpen) return false;
    const pw = 330;
    const px = 1280 - pw - 16;
    const py = 150;
    if (x < px || x > px + pw || y < py || y > py + 44 + 8 * 52 + 10) return false;
    const row = Math.floor((y - (py + 44)) / 52);
    if (row < 0 || row >= 8) return true;
    const recipe = RECIPES[row];
    if (recipe) {
      // Reuse the entities module's crafting through the exported helper.
      tryCraftPublic(game, recipe.id);
    }
    return true;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    // Mouse position in world space, for clicks and the placement ghost.
    input.mouseWorldX = renderer.camera.x + input.mouseX;
    input.mouseWorldY = renderer.camera.y + input.mouseY;
    // Keep the game's own screen field in step with the loop, for the HUD and tests.
    game.screen = screen;

    if (takePressed(input, ACTION_MUTE)) {
      ensureAudio();
      game.muted = toggleMute();
    }
    if (screen === SCREEN_TITLE) {
      if (takePressed(input, ACTION_CONFIRM) || input.clicks.length > 0) {
        ensureAudio();
        startGame();
        screen = SCREEN_PLAY;
        input.clicks.length = 0;
      }
      // Keep a living world behind the title: the clock runs, nothing hunts yet.
      updateWorld(world, elapsed);
      draw(renderer, game, SCREEN_TITLE, input);
    } else if (screen === SCREEN_PLAY) {
      if (takePressed(input, ACTION_PAUSE)) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else {
        if (takePressed(input, ACTION_CRAFT)) {
          game.craftOpen = !game.craftOpen;
        }
        // Craft-panel clicks never reach the world.
        input.clicks = input.clicks.filter((click) => !craftPanelClick(click.x, click.y));
        accumulator += elapsed;
        let stepped = false;
        while (accumulator >= STEP) {
          updateGame(game, input, STEP);
          accumulator -= STEP;
          stepped = true;
          // One click is one swing, even when the frame catches up several steps.
          if (stepped) input.clicks.length = 0;
        }
        // A frame that ran no step leaves its clicks for the next frame.
        if (!stepped && input.clicks.length > 0) {
          // Force a step next frame so the click is never eaten by a short frame.
          accumulator = Math.max(accumulator, STEP);
        }
        if (game.gameOver) {
          screen = SCREEN_OVER;
          if (game.player.score > game.best) {
            game.best = game.player.score;
            saveBest(game.best);
          }
          announce(`Game over. Score ${Math.floor(game.player.score)}. Best ${Math.floor(game.best)}.`);
        }
        draw(renderer, game, SCREEN_PLAY, input);
      }
    } else if (screen === SCREEN_PAUSED) {
      if (takePressed(input, ACTION_PAUSE)) screen = SCREEN_PLAY;
      input.clicks.length = 0;
      draw(renderer, game, SCREEN_PAUSED, input);
    } else if (screen === SCREEN_OVER) {
      if (takePressed(input, ACTION_RESTART) || (takePressed(input, ACTION_CONFIRM) && game.gameOver)) {
        startGame();
        screen = SCREEN_PLAY;
      }
      input.clicks.length = 0;
      draw(renderer, game, SCREEN_OVER, input);
    }
    endFrame(input);
  }

  // A world to look at behind the title screen.
  resetWorld(world);
  game.player = null;
  resetGame(game, rng);
  game.screen = SCREEN_TITLE;
  // Title mode: the player exists but stands still; the world idles behind the panel.
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
