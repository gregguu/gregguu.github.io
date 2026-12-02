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
clip: /assets/img/projects/space-raider/gameplay.mp4
clip_poster: /assets/img/projects/space-raider/gameplay-poster.jpg
cover_alt: >-
  Gameplay clip. The player's ship dodges the MechTitan's laser barrage and
  shield bash while shooting back.
cover_caption: Real gameplay, recorded in the browser.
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

## What I built

- The player ship and its states
- Five power-ups and the asteroids that drop them
- Save and load mid-fight (press H)
- Victory, game over and a saved high score

## Under the hood

- No engine: canvas, ES modules and state machines
- Factories rebuild the exact fight from a save

Art from [Starsector](https://fractalsoftworks.com/), used for this non-commercial school project. Built with [Vladyslav Ponomarchuk](https://github.com/ponomarchuk-vladyslav).
