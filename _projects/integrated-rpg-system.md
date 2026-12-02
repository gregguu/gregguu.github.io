---
title: IntegratedRpgSystem
order: 3
context: Personal project for my Minecraft RPG network
summary: >-
  The core plugin behind my multi-server RPG network. It moves players between
  servers through a priority queue and keeps their data consistent everywhere.
role: My own project. I designed the architecture for both the proxy and server sides.
stack: [Java, Velocity, Paper API, Redis, MySQL, Maven]
when: 2025 to 2026
repo: https://github.com/gregguu/IntegratedRpgSystem
cover: /assets/img/projects/integrated-rpg-system/cover.svg
cover_alt: >-
  Architecture diagram. Players connect through a proxy with a priority queue,
  which sends them to floor servers. Redis links the servers and MySQL stores data.
cover_caption: Players join through the proxy, wait in a priority queue and land on the right floor server.
# video:
---

## What it is

My Minecraft RPG network is laid out like floors in a tower: each server is one floor, and players climb from floor to floor. IntegratedRpgSystem is the plugin that makes those separate servers behave like one game.

## Who it's for

Players get one continuous RPG instead of a set of disconnected servers. For me as the server owner, it's the foundation the other plugins on the network, like KarmaGuilds, build on.

## Features

- **Priority queue**: when a floor is full, players wait in a queue, and priority rules decide who gets in first.
- **Throttling**: transfers are rate-limited so a rush of players can't overload a server.
- **Cross-server coordination**: Redis carries live messages between the proxy and every floor server.
- **Persistent player data**: MySQL stores progress so it follows a player to any floor.
- **Two halves**: a proxy plugin that routes players, and a server plugin on each floor.

## Moving from Waterfall to Velocity

The network first ran on Waterfall, a proxy that's no longer maintained. I'm porting the proxy side to Velocity, its actively developed replacement.

