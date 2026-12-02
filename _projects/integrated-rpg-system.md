---
title: IntegratedRpgSystem
order: 3
context: Personal project for my Minecraft RPG network
tagline: The proxy behind my RPG network
summary: >-
  The plugin that runs my multi-server RPG network. The repo is the proxy side:
  queues, sending players back to their floor, parties, and minigame servers
  that start and stop on their own.
role: >-
  My own project. I ported the proxy side from Waterfall to Velocity and tested
  it side by side against the old version.
stack: [Java, Velocity API, Redis, Pterodactyl API]
when: 2025 to 2026
highlights:
  - value: "5,600+"
    label: "lines of Java on the proxy side"
  - value: "55"
    label: "Java classes"
  - value: "Redis"
    label: "keeps the proxy and every server in sync"
repo: https://github.com/gregguu/IntegratedRpgSystem
cover: /assets/img/projects/integrated-rpg-system/cover.svg
cover_alt: >-
  Architecture diagram. Players connect through a Velocity proxy with a priority
  queue that sends them to floor servers. Redis links the proxy and servers, and
  the Pterodactyl panel creates minigame servers.
cover_caption: Players join through the proxy, wait in a priority queue and land on the right floor.
# video:
---

## What I built

- Priority queues for servers and floors
- Players land back on their last floor
- Parties, friends and floor unlocks
- Minigame servers that start and stop with demand

## Under the hood

- Ported from Waterfall to Velocity
- Tested side by side with the old version against real Redis, 110 commands compared
- Minigame servers created through the Pterodactyl API
