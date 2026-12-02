---
title: KarmaGuilds
order: 2
context: Personal project for my Minecraft RPG network
summary: >-
  A guild plugin for multi-server Minecraft networks, with guild wars, arena
  battles and expandable guild bases that stay in sync across servers.
role: My own project. I designed the gameplay rules and the cross-server data model.
stack: [Java, Paper API, MySQL, Redis, Maven]
when: 2026
repo: https://github.com/gregguu/KarmaGuilds
cover: /assets/img/projects/karmaguilds/cover.svg
cover_alt: >-
  Diagram of an arena battle. Two guild halls, each holding a guild core, are
  copied onto a shared arena while the real bases stay untouched.
cover_caption: Arena battles fight over copies of each guild's hall, so nobody's real base gets destroyed.
# video:
---

## What it is

KarmaGuilds lets players form guilds, build a shared base and fight other guilds. It's built for networks where players move between several servers, so a guild's members, ranks and land are the same no matter which server you're on.

## Who it's for

Server owners running a network of game servers who want guild gameplay that works across all of them, and players who want something to build and compete for together.

## Features

- **Guild wars** with two modes: a kill-score war, and an arena battle.
- **Arena battles**: each guild buys a guild core and places it in its hall. When a battle starts, both halls are copied onto an arena an admin has built. Attackers can break blocks in the enemy hall to reach the core, players respawn in their own hall, and nobody can break their own base.
- **Fair core placement**: a core sealed inside walls is allowed, but a core floating somewhere players can't reach is not.
- **Expandable guild bases**: each server decides in its config whether bases are private plots or claimed land, and guilds can grow them over time.
- **Multi-server sync**: MySQL stores guild data permanently and Redis pushes changes to every server instantly.

## Design decisions

The first version had a siege mode where attackers raided a guild's real base. I replaced it with arena battles fought on copies of the halls, so wars keep their stakes without putting anyone's real base at risk.

## What's next

An add-on that lets guilds recruit trader NPCs into their base, built on a KarmaGuilds API. Recruiting a trader will require a good relationship with them, finishing their quests and having a free NPC slot.
