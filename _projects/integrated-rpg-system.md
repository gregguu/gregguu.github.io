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

## What it is

My Minecraft RPG network is laid out like floors in a tower: each server is a floor, and players move between floors, minigames and hubs. IntegratedRpgSystem is what makes those separate servers act like one game. The game servers send it requests over a plugin message channel, and the proxy decides where everyone goes.

## What the proxy side does

- **Priority queues**: regular queues for single servers and cluster queues for floors, each with its own buffer size, send rate and permission. Higher priority gets in first, and if you drop while waiting you keep your spot for 5 minutes.
- **Back to your floor**: the proxy remembers the last server you were on and sends you back there when you join.
- **Floor unlocks**: floors can require a permission, so players can't skip ahead.
- **Parties and friends**: parties warp together, and friends can see who's online and where.
- **Minigames that scale themselves**: minigame servers get created and deleted through the Pterodactyl panel API based on demand, then added to the proxy on the fly.
- **Maintenance mode** and commands for staff: status, reload, queues, minigames and broadcasts.

## Moving from Waterfall to Velocity

The network first ran on Waterfall, which isn't maintained anymore. Most classes swapped BungeeCord calls for Velocity ones one for one, and the main class, event listener, command base and config loading were rewritten. The tricky part was matching the old behavior exactly: one BungeeCord connect event is two events on Velocity, and Velocity's scheduler can start a task again while the last run is still going, so the plugin guards against that.

## How I tested it

There was no live Velocity proxy to test on, so the tests run the old plugin on a fake BungeeCord and the new one on a fake Velocity, both against a real Redis. They play the same scenarios to both (joins, queues, maintenance, kicks, 110 commands and a minigame launch against a fake panel) and compare every message, connection and Redis key. The only differences left are three small ones, kept on purpose and written up in the README.
