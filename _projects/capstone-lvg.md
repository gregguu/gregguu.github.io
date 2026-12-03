---
title: Portable hydroponics box
order: 4
context: Capstone project at John Abbott College
tagline: IoT box. I built the lock
summary: >-
  A hydroponics box that waters its plants, tracks where it is and locks
  itself. A phone app shows it all live and sends commands through Azure.
role: >-
  Three-person team with Leon Mogilny and Vladyslav Ponomarchuk. I built the
  security subsystem: the fingerprint sensor, the motion sensor and the servo
  motor lock.
stack: [Python, FastAPI, Raspberry Pi reTerminal, Azure IoT Hub, Azure Functions, Azure Web PubSub, React Native and Expo, TypeScript]
when: Winter 2026
highlights:
  - value: "3"
    label: "subsystems in one box"
  - value: "3"
    label: "devices I wired: fingerprint, motion sensor, servo lock"
  - value: "8"
    label: "remote commands the lock answers to"
repo: https://github.com/gregguu/capstone-lvg
cover: /assets/img/projects/capstone-lvg/cover.svg
cover_alt: >-
  Diagram: the reTerminal runs the plant growth, tracking and security
  subsystems. Telemetry goes through Azure IoT Hub, Azure Functions and Web
  PubSub to the phone app, and an unlock from the app goes back to the
  security subsystem as a direct method.
cover_caption: Telemetry flows up to the app, and commands like unlock come back down to the device. The security subsystem is my part.
# video:
# French version for bonjour mode (lang.js). Anything left out stays in English.
fr:
  title: Boîte hydroponique portable
  tagline: Boîte connectée. J’ai fait la serrure
  context: Projet de fin d’études au Collège John-Abbott
  summary: Une boîte hydroponique qui arrose ses plantes, suit sa position et se verrouille toute seule. Une application mobile affiche tout en direct et envoie des commandes par Azure.
  role: 'Équipe de trois avec Leon Mogilny et Vladyslav Ponomarchuk. J’ai construit le sous-système de sécurité : le capteur d’empreintes digitales, le détecteur de mouvement et la serrure à servomoteur.'
  stack:
  - Python
  - FastAPI
  - Raspberry Pi reTerminal
  - Azure IoT Hub
  - Azure Functions
  - Azure Web PubSub
  - React Native et Expo
  - TypeScript
  when: Hiver 2026
  highlights:
  - value: '3'
    label: sous-systèmes dans une seule boîte
  - value: '3'
    label: 'appareils que j’ai branchés : empreintes digitales, détecteur de mouvement, serrure à servomoteur'
  - value: '8'
    label: commandes à distance auxquelles la serrure répond
  cover_alt: 'Diagramme : le reTerminal fait fonctionner les sous-systèmes de croissance des plantes, de suivi et de sécurité. La télémétrie passe par Azure IoT Hub, Azure Functions et Web PubSub jusqu’à l’application mobile, et un déverrouillage lancé depuis l’application revient au sous-système de sécurité sous forme de méthode directe.'
  cover_caption: La télémétrie monte jusqu’à l’application, et les commandes comme le déverrouillage redescendent vers l’appareil. Le sous-système de sécurité, c’est ma partie.
  body: |
    ## Ce que j’ai construit

    - Accès par empreinte digitale : enregistrer, supprimer, lire
    - Une serrure à servomoteur, ouverte par empreinte ou depuis le téléphone
    - Un détecteur de mouvement qui fait une pause après une lecture réussie
    - Des commandes à distance par Azure IoT Hub

    ## Sous le capot

    - Des contrôleurs Python sur un Raspberry Pi reTerminal
    - Azure IoT Hub, Functions et Web PubSub transmettent les données à l’application
    - Une application React Native, un onglet par sous-système
---

## What I built

- Fingerprint access: enroll, delete, scan
- A servo motor lock, opened by fingerprint or from the phone
- A motion sensor that pauses after a good scan
- Remote commands through Azure IoT Hub

## Under the hood

- Python controllers on a Raspberry Pi reTerminal
- Azure IoT Hub, Functions and Web PubSub stream data to the app
- React Native app, one tab per subsystem
