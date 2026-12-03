---
title: FalpyBird
order: 5
context: Team assignment at John Abbott College
tagline: Android game, team of three
summary: >-
  A Flappy Bird style Android game with accounts, a leaderboard and unlockable
  birds, built with Kotlin and Jetpack Compose.
role: >-
  Three-person team with Vladyslav Ponomarchuk and Tristan Raymond. I built the
  gameplay and game screen, the shop, coins and library, and part of the leaderboard.
stack: [Kotlin, Jetpack Compose, Firebase Authentication, Firebase Realtime Database]
when: Fall 2025
highlights:
  - value: "11"
    label: "screens in the app"
  - value: "44"
    label: "Kotlin files"
  - value: "3"
    label: "people on the team"
repo: https://github.com/gregguu/FalpyBird
cover: /assets/img/projects/falpybird/cover.png
cover_alt: >-
  Three phone screenshots of FalpyBird: the main menu with “Tap to start”, a
  run between two green pipes, and the shop where you spend 150 coins to roll
  for a new bird.
cover_caption: The main menu, a run in progress and the shop. The game screen and the shop are the parts I built.
gallery:
  - src: /assets/img/projects/falpybird/after-a-run.png
    alt: >-
      Three phone screenshots: the game over card with score and best, the bird
      library with one bird selected and one locked, and the settings screen.
    caption: The game over card, the bird library and the settings screen.
  - src: /assets/img/projects/falpybird/screen-flow.svg
    alt: >-
      Diagram of the app's screens: login and register lead to the main menu,
      which opens the game, leaderboard, library, shop and settings. Firebase
      handles accounts and the leaderboard.
    caption: How the eleven screens connect, and what Firebase handles behind them.
# video:
# French version for bonjour mode (lang.js). Anything left out stays in English.
fr:
  tagline: Jeu Android, équipe de trois
  context: Travail d’équipe au Collège John-Abbott
  summary: Un jeu Android dans le style de Flappy Bird, avec des comptes, un classement et des oiseaux à débloquer, conçu avec Kotlin et Jetpack Compose.
  role: Équipe de trois avec Vladyslav Ponomarchuk et Tristan Raymond. J’ai construit le jeu et l’écran de jeu, la boutique, les pièces et la collection, ainsi qu’une partie du classement.
  when: Automne 2025
  highlights:
  - value: '11'
    label: écrans dans l’application
  - value: '44'
    label: fichiers Kotlin
  - value: '3'
    label: personnes dans l’équipe
  cover_alt: 'Trois captures d’écran de FalpyBird sur téléphone : le menu principal avec « Tap to start », une partie entre deux tuyaux verts, et la boutique où l’on dépense 150 pièces pour tirer un nouvel oiseau au hasard.'
  cover_caption: Le menu principal, une partie en cours et la boutique. L’écran de jeu et la boutique, ce sont les parties que j’ai construites.
  gallery:
  - alt: 'Trois captures d’écran sur téléphone : la carte de fin de partie avec le pointage et le record, la collection d’oiseaux avec un oiseau choisi et un autre verrouillé, et l’écran des réglages.'
    caption: La carte de fin de partie, la collection d’oiseaux et l’écran des réglages.
  - alt: 'Diagramme des écrans de l’application : la connexion et l’inscription mènent au menu principal, qui ouvre le jeu, le classement, la collection, la boutique et les réglages. Firebase gère les comptes et le classement.'
    caption: Comment les onze écrans sont reliés, et ce que Firebase gère en coulisse.
  body: |
    ## Ce que j’ai construit

    - Le jeu : battements d’ailes, tuyaux, collisions et pointage
    - Les pièces, la boutique et la collection d’oiseaux
    - Une partie du classement

    ## Sous le capot

    - Kotlin et Jetpack Compose, onze écrans
    - Connexion Firebase et un classement des 10 meilleurs
---

## What I built

- The game: flapping, pipes, collisions and score
- Coins, the shop and the bird library
- Part of the leaderboard

## Under the hood

- Kotlin and Jetpack Compose, eleven screens
- Firebase login and a top-10 leaderboard
