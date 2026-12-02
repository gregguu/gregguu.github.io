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

## What it is

A smart hydroponics box built around a Raspberry Pi based reTerminal. It has three subsystems: **plant growth** waters the plants and controls the light and temperature, **tracking** reports where the box is and whether it's moving, and **security** controls who can open it. A React Native app shows everything live and lets you send commands from your phone.

## Who it's for

People growing plants somewhere they can't check every day: a balcony, a classroom, a small shop, or a box being moved between places. The owner checks one app instead of watering, checking and locking by hand.

## How it works

- Each subsystem's Python controller reads its sensors and sends telemetry to **Azure IoT Hub**.
- An **Azure Function** passes the messages to the app in real time through **Azure Web PubSub**.
- Buttons in the app (unlock the door, enroll a fingerprint, change a threshold) go back through the function as **direct methods** on the device.
- Each subsystem also has a small **FastAPI** backend and a local dashboard, and **device simulators** let us build the app without the hardware.

## What I built

The security subsystem, from the wiring to the app:

- **Fingerprint access**: enrolling and deleting fingerprints, and continuous scanning. A match unlocks the door for a few seconds, then it locks again.
- **Servo motor lock**: physically locks and unlocks the door, from a fingerprint, the reTerminal dashboard or the phone app.
- **Motion detection**: a PIR sensor reports movement near the box. It pauses for a minute after an authorized scan so the owner doesn't set it off.
- **Remote control**: direct methods to lock, unlock, enroll or delete a fingerprint, plus a simulated scan for demos.
- **Security simulator and app tab**: a fake security device for testing, and the Security tab in the app.

## Team

Built with Leon Mogilny and Vladyslav Ponomarchuk. Each of us owned one subsystem and its tab in the shared app. My repo is a copy of our team repo, shared with the team's OK.
