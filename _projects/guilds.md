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
# French version for bonjour mode (lang.js). Anything left out stays in English.
fr:
  tagline: Guerres de guildes pour Minecraft
  context: Projet personnel pour mon réseau RPG Minecraft
  summary: 'Un plugin de guildes pour serveurs Minecraft : rangs, banque commune, niveaux, bases, alliances et guerres de guildes. Il fonctionne sur un seul serveur ou reste synchronisé sur tout un réseau.'
  role: 'Mon propre projet : une réécriture à partir de zéro du plugin de guildes qu’utilisait mon réseau.'
  stack:
  - Java 25
  - API Paper
  - MySQL
  - SQLite
  - Redis
  - Maven
  highlights:
  - value: 15 000
    label: lignes de Java
  - value: '83'
    label: classes Java
  - value: '1'
    label: commande pour transférer les anciennes guildes
  cover_alt: Diagramme d’une bataille d’arène. Deux salles de guilde, chacune avec son cœur de guilde, sont copiées dans une arène commune, tandis que les vraies bases restent intactes.
  cover_caption: Les batailles d’arène se déroulent sur des copies de la salle de chaque guilde, alors personne ne peut se faire saccager sa vraie base pendant une guerre.
  body: |
    ## Ce que j’ai construit

    - Rangs, banque commune, niveaux et améliorations
    - Des bases de guilde qui passent de 31×31 à 101×101
    - Des guerres de guildes, menées sur des copies de chaque base
    - Une seule commande pour importer les anciennes guildes

    ## Sous le capot

    - MySQL fait foi. Chaque changement est une transaction versionnée
    - Redis transporte le clavardage, les invitations et les verrous de coffre entre les serveurs
    - SQLite quand il fonctionne sur un seul serveur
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
