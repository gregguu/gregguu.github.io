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
