# Kepler Nocturne

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/mroisxyz/astralis-drift/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/mroisxyz/astralis-drift/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

Built for [make.fun's "Make the best space exploration game" bounty](https://make.fun/bounty/best-space-exploration-game-20261204-1200).

**Kepler Nocturne — 4-Sector Cartography, Surface Core-Drilling & Corona Shadow-Hopping** is an original, strictly deterministic, offline dual-scale HTML5 Canvas & WebAudio space exploration game (zero external dependencies, zero network requests). Pilot *KSV-04 Nocturne* across **4 Warp-linked star sectors (18 worlds, 12 landable surface sites)**, plot 3 branching interstellar route classes in the **Grand Atlas**, duck into **planet Umbra Shadow Cones** when sweeping **Solar CME radiation wavefronts** strike, land your **NR-04 Surface Rover** on painterly alien worlds with reflective valley lakes to core-drill multi-faceted crystal relics, deploy **Relay Buoys**, and refit at **Solace Shipyard**.

## Controls
- **`WASD` / `Arrow Keys`** (or click-hold): Newtonian thrust + RCS banking in space; drive & thruster-hop on alien surfaces
- **`SPACE`** (hold): Orbital telemetry scan beam or surface **Core-Drilling Laser**
- **`L`**: Land **NR-04 Rover** on planetary surface / Launch back to orbit
- **`TAB`** / **`J`**: Toggle **4-Sector Grand Atlas** / Activate **Warp Jump Gate** to next sector
- **`B`**: Deploy a Fuel/O2/Shelter **Relay Buoy** in deep space
- **`1`–`4`**: Shipyard Refits at Solace Station (`Ion Drive`, `Cryo Tanks`, `Deep Array`, `Core Drill`)
- **`R`** / **`M`**: Instant restart / Mute procedural WebAudio

## How to Run
- **Offline in desktop browser**: Open `game/index.html` directly via `file://` in Chrome or Edge.
- **make.fun dossier entrypoint (Node 22+)**:
  ```bash
  MAKEFUN_OUTPUT_DIR=out node main.ts
  ```

## Architecture (`game/src/` — 14 Modular Top-Level Files)
- `config.js` — Palette, risk zones, 4 shipyard upgrades, world templates, and 6 surface biomes
- `rng.js` — Strict deterministic Mulberry32 PRNG and 2D fBm value noise
- `sectors.js` — 4 interconnected sectors (`Kepler Prime`, `Singing Shoals`, `Ashen Caldera`, `Abyssal Horizon`), Warp Jump Gates, and 3 branching interstellar route classes
- `codex.js` — Field Codex specimen catalog, completion tracker, and procedural colored specimen icons
- `textures.js` — Offscreen baker for volumetric nebulae, 3D-shaded planets, 2× faceted asteroids, and procedural rock strata terrain
- `world.js` — Star system generation, moons, dense asteroid belt, derelict wrecks, comets, and Jump Gates
- `route.js` — Plotted trajectories, Point of No Return, Solar CME wavefronts, **Planet Umbra Shadow-Hopping cones**, and **4-Sector Grand Atlas**
- `surface.js` — Painterly 2.5D alien terrain, reflective bioluminescent valley lake, stone arch, 4-leg Lander, and **NR-04 Core-Drilling Rover** with **Core Stratigraphy readout**
- `ship.js` — Inertial flight, gravity assist, RCS lateral puffs, drift ribbon trail, derelict salvage, solar scoop, and relay buoys
- `scanner.js` — Orbital scanner, shockwaves, permanent Relic unlocks, and Codex logging
- `audio.js` — Procedural WebAudio synthesizer (zero wall-clock calls)
- `render.js` — Layered cosmic renderer, Jump Gate Warp Arch, glittering ring dust, and upscaled hero ship
- `hud.js` — Bespoke chamfered brass-and-cyan Astrolabe Avionics HUD, segmented micro-tick gauges, and specimen-icon Field Codex log
- `main.js` — Main game loop, dual-scale landing, sector jumps, shipyard refits, and 4 deterministic screenshot presets
