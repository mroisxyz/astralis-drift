# Astralis Drift

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/mroisxyz/astralis-drift/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/mroisxyz/astralis-drift/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

Built for [make.fun's "Make the best space exploration game" bounty](https://make.fun/bounty/best-space-exploration-game-20261204-1200).

**Astralis Drift** is an original offline 2D space exploration game built with vanilla HTML5 Canvas and procedural WebAudio (zero external dependencies, zero network requests). Pilot the survey vessel *SV-09 Astralis* across the uncharted Vela Rift sector to locate and scan 6 distinct anomalous worlds, manage your Fuel and Oxygen reserves, dodge drifting space hazards, and return exo-samples to Helios Outpost to bank discoveries and install ship upgrades.

## Controls
- **`WASD` / `Arrow Keys`** (or click-hold on canvas): Thrust & steer
- **`SPACE`** (hold): Scan anomalous world when inside its orbital ring (or launch from title screen)
- **`1` / `2` / `3`**: Purchase ship upgrades while docked at Helios Outpost (Ion Thrusters, Cryo Tanks, Deep Scanner)
- **`R`**: Instant restart
- **`M`**: Mute / unmute procedural WebAudio

## How to Run
- **Offline in desktop browser**: Open `game/index.html` directly via `file://` in Chrome or Edge.
- **make.fun dossier entrypoint (Node 22+)**:
  ```bash
  MAKEFUN_OUTPUT_DIR=out node main.ts
  ```

## How to Win
Scan all **6 anomalous worlds** (`Kaelen-IV`, `Aurelia-V`, `Pyros-IX`, `Thalassa-II`, `Relay-07`, `Vela-Singularity`) and return to **Helios Outpost** to bank all `6/6` exo-samples before running out of Oxygen or Fuel.

## Files
- `main.ts` — Node 22 entrypoint that packages `game/`, `screenshots/`, and `dossier.json`
- `vendor/makefun-game.ts` — Unmodified make.fun dossier builder from the official kit
- `game/index.html`, `game/style.css`, `game/game.js` — Complete offline playable game
- `screenshots/1-scan.jpg` .. `4-complete.jpg` — 4 gameplay screenshots rendered from the game
- `DESIGN.md`, `NOTES.md`, `LICENSE` (MIT)
