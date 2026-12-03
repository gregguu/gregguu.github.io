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
# French version for bonjour mode (lang.js). Anything left out stays in English.
fr:
  tagline: Combat de boss dans le navigateur
  context: Projet final du cours de programmation de jeux au Collège John-Abbott
  summary: Un jeu de combat de boss vu de haut qui fonctionne dans le navigateur. Vous esquivez les lasers et les missiles à tête chercheuse d’un mécha tout en tirant sur des astéroïdes pour obtenir des bonus.
  role: Équipe de deux avec Vladyslav Ponomarchuk. J’ai construit le joueur, les bonus, les astéroïdes, le système de sauvegarde et de chargement, ainsi que les écrans de victoire et de fin de partie.
  stack:
  - JavaScript
  - HTML5 Canvas
  - Modules ES
  - Machines à états
  when: Automne 2025
  highlights:
  - value: 3 200+
    label: lignes de JavaScript
  - value: '3'
    label: 'attaques de boss : barrage laser, essaim de missiles et charge au bouclier'
  - value: '5'
    label: bonus cachés dans les astéroïdes
  cover_alt: Extrait de jeu. Le vaisseau du joueur esquive le barrage laser et la charge au bouclier du MechTitan tout en ripostant.
  cover_caption: Du vrai jeu, enregistré dans le navigateur.
  gallery:
  - alt: 'Capture d’écran du jeu : des astéroïdes dérivent près du vaisseau du joueur pendant que le boss tire.'
    caption: Des astéroïdes traversent le combat. En les détruisant, on obtient des bonus temporaires.
  - alt: Le menu principal, avec l’option New Game et des rappels sur les commandes.
    caption: Le menu propose Continue quand une partie est sauvegardée.
  body: |
    ## Ce que j’ai construit

    - Le vaisseau du joueur et ses états
    - Cinq bonus et les astéroïdes qui les laissent tomber
    - Sauvegarde et chargement en plein combat (touche H)
    - Victoire, fin de partie et meilleur pointage sauvegardé

    ## Sous le capot

    - Aucun moteur : canvas, modules ES et machines à états
    - Des fabriques reconstruisent le combat exact à partir d’une sauvegarde

    Art tiré de [Starsector](https://fractalsoftworks.com/), utilisé pour ce projet scolaire non commercial. Réalisé avec [Vladyslav Ponomarchuk](https://github.com/ponomarchuk-vladyslav).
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
