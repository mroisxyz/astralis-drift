# Kepler Nocturne

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/mroisxyz/astralis-drift/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/mroisxyz/astralis-drift/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

Built for [make.fun's "Make the best space exploration game" bounty](https://make.fun/bounty/best-space-exploration-game-20261204-1200).

**Kepler Nocturne** is an original offline 2D space exploration game built with procedural offscreen 3D-shaded planet textures, HTML5 Canvas, and WebAudio synthesis (zero external dependencies, zero network requests). Pilot the twin-boom survey vessel *KSV-04 Nocturne* across 3 concentric risk zones around the star **Kepler Prime** to chart 6 unique worlds, unlock ship-changing relics, solar-scoop fuel from the star's corona while managing heat, deploy deep-space Fuel/O2 Relay Buoys, and bank exo-samples at **Solace Station**.

## Controls
- **`WASD` / `Arrow Keys`** (or click-hold on canvas): Inertial thrust & gravity-assisted drift
- **`SPACE`** (hold): Project telemetry scan beam when inside a world's scan perimeter
- **`B`**: Deploy a remote Fuel/O2 Relay Buoy in deep space
- **`1` / `2` / `3`**: Install ship upgrades while docked at Solace Station (Ion Drive, Cryo Tanks, Deep Array)
- **`R`**: Instant restart
- **`M`**: Mute / unmute procedural WebAudio

## How to Run
- **Offline in desktop browser**: Open `game/index.html` directly via `file://` in Chrome or Edge.
- **make.fun dossier entrypoint (Node 22+)**:
  ```bash
  MAKEFUN_OUTPUT_DIR=out node main.ts
  ```

## How to Win
Scan all **6 procedural worlds** (`Cinder-I`, `Halcyon-III`, `Vespera-VI`, `Glacies-VIII`, `Monolith-0`, `Erebus Rift`), harness their unlocked Relics, and return safely to **Solace Station** to bank `6/6` exo-samples before exhausting Oxygen, Fuel, or Corona Heat tolerance.

## Architecture (`game/src/`)
- `config.js` — Color palette, risk zones, upgrade catalog, and 6 world + relic definitions
- `rng.js` — Deterministic Mulberry32 PRNG and 2D fBm value noise
- `textures.js` — Procedural offscreen 3D-shaded planet sprite baker (Lambertian terminator + Fresnel atmosphere)
- `world.js` — Star system, orbiting moons, nebulae, asteroid belts, and relay buoys
- `ship.js` — Inertial physics, gravity assist, curved ion-drift trail, solar scooping, fuel return-range
- `scanner.js` — Telemetry scan lock, shockwaves, relic bonuses, and discovery log
- `audio.js` — Procedural WebAudio synthesizer
- `render.js` — Layered space renderer (star corona, front/back planet rings, ship, scan cone)
- `hud.js` — Diegetic telemetry gauges, tactical sector radar with fuel-range ring, discovery log, relic banner
- `main.js` — Game loop, upgrade dock, keyboard/mouse controls, deterministic shot presets
