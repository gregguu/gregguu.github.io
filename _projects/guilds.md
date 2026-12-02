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

## What I built

- Ranks, a shared bank, levels and upgrades
- Guild bases that grow from 31×31 to 101×101
- Guild wars, fought on copies of each base
- One command to import old guilds

## Under the hood

- MySQL is the source of truth. Every change is a versioned transaction
- Redis carries chat, invites and vault locks between servers
- SQLite when it runs on a single server
