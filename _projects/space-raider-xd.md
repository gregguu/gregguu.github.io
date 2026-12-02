---
title: Space Raider XD
order: 1
context: Final project for Game Programming at John Abbott College
tagline: Browser boss fighter
summary: >-
  A top-down boss fighter that runs in the browser. You dodge a mech's lasers
  and homing missiles while shooting asteroids for power-ups.
role: >-
  Two-person team with Vladyslav Ponomarchuk. I built the player, power-ups,
  asteroids, the save and load system, and the victory and game over screens.
stack: [JavaScript, HTML5 Canvas, ES modules, state machines]
when: Fall 2025
highlights:
  - value: "3,200+"
    label: "lines of JavaScript"
  - value: "3"
    label: "boss attacks: laser barrage, missile swarm and shield bash"
  - value: "5"
    label: "power-ups hidden in the asteroids"
repo: https://github.com/gregguu/space-raider-xd
demo: https://gregguu.github.io/space-raider-xd/
cover: /assets/img/projects/space-raider/boss-laser-barrage.png
cover_alt: >-
  Gameplay screenshot. The MechTitan boss at the top of the screen fires a
  spread of red lasers at the player's small ship.
cover_caption: The MechTitan's laser barrage. The boss follows the player along the top of the screen.
gallery:
  - src: /assets/img/projects/space-raider/asteroid-field.png
    alt: Gameplay screenshot with asteroids drifting past the player's ship while the boss fires.
    caption: Asteroids drift through the fight. Shooting them drops temporary power-ups.
  - src: /assets/img/projects/space-raider/main-menu.png
    alt: The main menu, with a New Game option and control hints.
    caption: The menu offers Continue when a saved fight exists.
# Optional: paste the ID of a YouTube pitch video, e.g. video: dQw4w9WgXcQ
# video:
---

## What it is

Space Raider XD is a short, replayable arcade fight. Your ship moves with WASD and fires on its own. The boss, the MechTitan, switches between three attacks:

- **Laser barrage**: a stream of lasers aimed at you, with spread.
- **Missile swarm**: five homing missiles that explode on contact or after a few seconds.
- **Shield bash**: the boss turns invincible, charges down the screen and slowly pulls back.

Asteroids float through the fight. Destroying one drops a power-up for a few seconds: rapid fire, triple shot, a shield, a speed boost or a screen clear. Beat the boss and the next round sends more of them at once. Your score is how many bosses you defeat without dying.

## What I built

The game was split between two of us. My parts:

- **Player**: the ship entity and its state machine (idle, moving, buffed, invincible and dead).
- **Power-ups**: the full lifecycle (spawning, active, blinking before they vanish, collected, expired) and the effects they apply to the player.
- **Asteroids**: random sizes, floating and breaking states, and power-up drops.
- **Save and load**: press H mid-fight to save the player, bosses, asteroids, power-ups and score to the browser's local storage. The menu shows **Continue** when a save exists.
- **End screens and high score**: the victory and game over states, fonts, and a high score that persists between sessions.
- **Groundwork**: the base `Entity` class and the enums the rest of the code relies on.

## How it's built

There's no game engine. The game runs on the small canvas framework from the course (a game loop, input, timers, image and sound loaders) and is organized around state machines. The game itself moves between title, menu, play, victory and game over states, and the player, boss, asteroids and power-ups each have their own states. Factories create the game objects, so a save file can rebuild the exact fight it came from.

## Bugs worth remembering

- After loading a save, the boss slowly sank down the screen. The loader used `||` to fill in missing values, and that also replaced valid positions of `0`. I changed it to fill in a value only when it's actually missing.
- One power-up showed a placeholder letter instead of its sprite because two files used different names for the same image. I unified the names in the config and the enum.

## Credits

Built with [Vladyslav Ponomarchuk](https://github.com/ponomarchuk-vladyslav). Ship, boss, asteroid and background art comes from the game [Starsector](https://fractalsoftworks.com/) and is used for this non-commercial school project.
