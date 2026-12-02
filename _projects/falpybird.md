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
---

## What it is

FalpyBird is a quick, replayable tap-to-fly game for Android. The game itself is the familiar one: tap to flap and get through the gaps in the pipes. The assignment was really about everything around it, so we built a full app: accounts, saved coins, a leaderboard and a shop for new bird colors.

## Features

- **Accounts**: register and log in with Firebase Authentication.
- **The game**: tap to flap, scrolling pipes, hitboxes, a score counter and a game over screen.
- **Leaderboard**: the top 10 scores, stored in the Firebase Realtime Database.
- **Coins and unlocks**: earn coins while playing, spend them on rolls for new bird colors, then pick your bird in the library.
- **Settings**: music and sound effects on or off.

## How it's built

The app is written in Kotlin with Jetpack Compose and Material 3. Navigation Compose moves between the eleven screens, and view models (with factories) hold the game state, coins, sound settings and login state, so screens stay simple and survive rotation.

## What I built

- **The game itself**: the game screen, the bird and pipes, flapping, collisions and scoring.
- **The shop, coins and library**: earning coins, rolling for new bird colors and choosing your bird.
- **Part of the leaderboard.**

## Team

Built with Vladyslav Ponomarchuk and Tristan Raymond. We planned the work with GitHub issues and merged it through pull requests. My repo is a copy of our team repo, shared with the team's OK.
