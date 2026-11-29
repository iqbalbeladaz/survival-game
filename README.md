[![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/c/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/iqbalbeladaz/survival-game/rank.svg)](https://make.fun/c/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/iqbalbeladaz/survival-game/reward.svg)](https://make.fun/c/best-survival-game-20261130-2200)

# Emberfall — Survive the Ashen Wilds

A complete, original 2D survival game that runs offline in a desktop browser from
static files. Built for the make.fun bounty
[Make the best survival game](https://make.fun/c/best-survival-game-20261130-2200).

You are a wanderer on a wild island. Gather by day, build a campfire before dark,
and hold the firelight when the ash wolves come at night. Hunger, cold and the
wolves all want you gone — how many days can you last?

## How to play

Serve the game (no build step) and open it in a desktop browser:

```sh
node serve.ts
# then open http://localhost:8080
```

| Input | Does |
| --- | --- |
| WASD / arrows | Move (Shift to sprint — sprinting burns hunger faster) |
| Mouse click | Chop, mine, pick — or swing at a wolf or deer |
| E | Feed the nearest campfire with wood |
| C | Open crafting |
| 1–5 | Eat a berry / mushroom / cooked meal / cooked meat, or use a bandage |
| P / Esc | Pause |
| R | Try again after game over |
| M | Mute |

## The survival loop

- **Gather**: chop pines and oaks for wood, mine rocks for stone, pick berries and
  mushrooms, pull fiber from tall grass. Everything regrows except trees and rocks.
- **Craft** (C): a campfire (light, warmth and a stove), a torch to carry the
  light with you, a spear for longer reach, wooden walls the wolves must chew
  through, bandages, and a pelt cloak that halves the cold.
- **Cook by the fire**: berries and mushrooms become a cooked meal; wolf and deer
  meat become cooked meat. A fed fire is the difference between a night survived
  and a night that ends you.
- **Day and night**: days are safe for gathering; at night the ash wolves hunt.
  They circle firelight and will not cross it — but step out of the light and
  they close in. Rain makes fires burn faster and the cold bite harder.
- **Needs**: health, hunger and warmth, all on the HUD. Eat when hungry, stay
  warm when the dark comes, and heal up while you are fed and warm.

## Screenshots

The four shots in `screenshots/` are real renders of the game itself: a day of
gathering, a night at the campfire with wolves at the light's edge, the crafting
panel at dusk with walls raised, and a storm rolling in.

## Structure

- `game/index.html` — the page; `game/src/main.js` — boot and the game loop.
- `game/src/config.js` — every tuning number and colour in one place.
- `game/src/world.js` — the island, its clock and its weather.
- `game/src/entities.js` — the wanderer, the wolves, the deer, gathering and combat.
- `game/src/crafting.js` — the pack and every recipe.
- `game/src/render.js` — the island, the night with its pockets of light, the HUD.
- `game/src/shots.js` — the four staged screenshot scenes.
- `game/src/input.js` — keyboard and mouse; `game/src/audio.js` — synthesized sound.
- `main.ts` — hands the game in (copies `game/` and `screenshots/`, writes the dossier).

Everything is original art, code, names and sound, drawn and synthesized for this
game. No network requests, no copied assets.
