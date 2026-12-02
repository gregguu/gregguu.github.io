---
title: Guilds
order: 2
context: Personal project for my Minecraft RPG network
tagline: Guild wars for Minecraft
summary: >-
  A guild plugin for Minecraft servers: ranks, a shared bank, levels, bases,
  alliances and guild wars. It runs on one server or stays in sync across a
  whole network.
role: >-
  My own project, a from-scratch rewrite of the guild plugin my network
  used before.
stack: [Java 25, Paper API, MySQL, SQLite, Redis, Maven]
when: 2026
highlights:
  - value: "15,000"
    label: "lines of Java"
  - value: "83"
    label: "Java classes"
  - value: "1"
    label: "command to move old guilds over"
repo: https://github.com/gregguu/Guilds
cover: /assets/img/projects/guilds/cover.svg
cover_alt: >-
  Diagram of an arena battle. Two guild halls, each holding a guild core, are
  copied onto a shared arena while the real bases stay untouched.
cover_caption: Arena battles are fought over copies of each guild's hall, so nobody's real base can be griefed through a war.
# video:
---

## What it is

Guilds lets players form a guild, pool money in a shared bank, level up, build a base together and go to war with other guilds. It's a rewrite of the guild plugin my network ran before, which depended on private plugins and MongoDB. The new version needs neither and moves existing guilds over with one import command.

## Who it's for

Server owners who want guild gameplay without stitching several plugins together, especially on networks where players move between servers. Players get the same guild, rank, bank and chat on every server.

## Features

- **Ranks and roles**: from recruit to commander, with every permission configurable per rank.
- **Bank, levels and upgrades**: deposits and withdrawals, guild XP from play, and a shop of upgrades and perks.
- **Bases that grow**: a server can offer private plots in a guild-hall world or let guilds claim land. Bases start at 31×31 and expand to 101×101, with protection against outsiders, explosions and fire.
- **Guild wars**, with a wager from each guild's bank:
  - **Score**: kills against the other guild count on any server.
  - **Battle**: both guild halls are copied into an arena. Break into the enemy hall and destroy their Guild Core.
- **A fair-core check**: before a battle, the plugin works out whether attackers can actually reach each core. A core that's sealed in is fine; one floating out of reach is moved, in the arena copy only.
- **An API for other plugins**: events, plus a "residents" system so a trader NPC plugin can move NPCs into guild bases once players meet the requirements.

## How it stays consistent across servers

- **MySQL is the single source of truth.** Every change is a database transaction with a version check. If two servers change the same guild at once, one goes first and the other re-checks its rules against the new state.
- **Redis carries live traffic only**: guild chat, invitations, who's online where, cache updates, and a lock so only one server can open a guild's vault at a time.
- **If Redis goes down, nothing is lost.** Nothing is stored there, so chat and notifications pause and servers catch up when the link returns.
- **Progress adds up instead of overwriting.** Guild XP, kills and deaths are added in the database, so play on two servers at once never erases either, and each level-up is rewarded exactly once.

A single server needs none of this: it stores everything in a local SQLite file. The Redis link is a small client written for the plugin, so nothing extra is bundled in the jar.

## Design decision: battles on copies

An older version let attackers raid a guild's real base. I replaced it with arena battles fought on copies of the halls. Wars keep their stakes (the wager), but no base can be destroyed through one. The copies contain blocks only, so nothing can be looted, and the arena is restored after each battle.
