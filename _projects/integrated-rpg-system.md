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
# French version for bonjour mode (lang.js). Anything left out stays in English.
fr:
  tagline: Le proxy derrière mon réseau RPG
  context: Projet personnel pour mon réseau RPG Minecraft
  summary: 'Le plugin qui fait fonctionner mon réseau RPG multiserveur. Le dépôt contient la partie proxy : files d’attente, retour des joueurs à leur étage, groupes, et serveurs de mini-jeux qui démarrent et s’arrêtent tout seuls.'
  role: Mon propre projet. J’ai porté la partie proxy de Waterfall à Velocity et je l’ai testée côte à côte avec l’ancienne version.
  stack:
  - Java
  - API Velocity
  - Redis
  - API Pterodactyl
  when: 2025 à 2026
  highlights:
  - value: 5 600+
    label: lignes de Java côté proxy
  - value: '55'
    label: classes Java
  - value: Redis
    label: garde le proxy et chaque serveur synchronisés
  cover_alt: Diagramme d’architecture. Les joueurs se connectent par un proxy Velocity avec une file d’attente prioritaire qui les envoie vers les serveurs d’étage. Redis relie le proxy et les serveurs, et le panneau Pterodactyl crée les serveurs de mini-jeux.
  cover_caption: Les joueurs passent par le proxy, attendent dans une file prioritaire et arrivent au bon étage.
  body: |
    ## Ce que j’ai construit

    - Des files d’attente prioritaires pour les serveurs et les étages
    - Les joueurs reviennent à leur dernier étage
    - Groupes, amis et déverrouillage d’étages
    - Des serveurs de mini-jeux qui démarrent et s’arrêtent selon la demande

    ## Sous le capot

    - Porté de Waterfall à Velocity
    - Testé côte à côte avec l’ancienne version contre un vrai Redis, 110 commandes comparées
    - Serveurs de mini-jeux créés avec l’API Pterodactyl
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
