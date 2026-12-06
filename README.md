# Kepler Nocturne

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/mroisxyz/astralis-drift/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/mroisxyz/astralis-drift/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

Built for [make.fun's "Make the best space exploration game" bounty](https://make.fun/bounty/best-space-exploration-game-20261204-1200).

**Kepler Nocturne** is an original, strictly deterministic, offline **dual-scale** 2D/2.5D space exploration game built with pure HTML5 Canvas and procedural WebAudio synthesis (zero external dependencies, zero network requests). Pilot the twin-boom survey vessel *KSV-04 Nocturne* across 3 concentric risk zones around **Kepler Prime**, plot fuel/time trajectories via the Tactical Star-Chart, outrun sweeping **Solar CME radiation wavefronts**, land your **NR-04 Surface Rover** on 6 procedurally shaded worlds to extract bioluminescent crystal relics, deploy deep-space **Relay Buoys**, salvage derelict ship wrecks, and bank exo-samples at **Solace Station**.

## Controls
- **`WASD` / `Arrow Keys`** (or click-hold on canvas): Inertial thrust with RCS banking in space; drive & thruster-hop on planetary surfaces
- **`SPACE`** (hold): Project volumetric scan beam in orbit or crystal extraction laser on surface
- **`L`**: Land **NR-04 Rover** on planetary surface (when in close orbit) / Launch back to orbit
- **`TAB`**: Toggle full-system **Tactical Star-Chart** (Point of No Return, risk zones, plotted routes)
- **`B`**: Deploy a remote Fuel/O2/Shelter **Relay Buoy** in deep space
- **`1` / `2` / `3`**: Install ship upgrades while docked at Solace Station (Ion Drive, Cryo Tanks, Deep Array)
- **`R`** / **`M`**: Instant restart / Mute procedural WebAudio

## How to Run
- **Offline in desktop browser**: Open `game/index.html` directly via `file://` in Chrome or Edge.
- **make.fun dossier entrypoint (Node 22+)**:
  ```bash
  MAKEFUN_OUTPUT_DIR=out node main.ts
  ```

## Architecture (`game/src/` — 12 Modular Files)
- `config.js` — Color palette, 3 risk zones, upgrade catalog, 6 worlds, and 6 surface biome palettes
- `rng.js` — Strict deterministic Mulberry32 PRNG and 2D fBm value noise
- `textures.js` — Procedural offscreen baker for volumetric nebulae, 3D-shaded planets, and cratered 3D asteroids
- `world.js` — Star system, moons, dense asteroid belt, blinking derelict wrecks, comets, and cosmic dust
- `route.js` — Plotted trajectories with fuel/ETA badges, high-contrast Point of No Return, Solar CME wavefront clock, and Tactical Star-Chart (`[TAB]`)
- `surface.js` — Dual-scale 2.5D alien terrain heightmap, planetary horizon vista, and **NR-04 Surface Rover** gameplay (`[L]`)
- `ship.js` — Newtonian inertial flight, gravity assist, RCS lateral thruster puffs, drift ribbon trail, derelict salvage, solar scoop, and relay buoys
- `scanner.js` — Orbital telemetry scan lock, shockwaves, permanent Relic unlocks, and discovery log
- `audio.js` — Procedural WebAudio synthesizer (zero wall-clock calls)
- `render.js` — Layered cosmic renderer (volumetric nebulae, starlight lens flare, orbital ticks, planets, upscaled hero ship)
- `hud.js` — High-contrast cockpit telemetry, Solar Flare countdown, Sector Radar, Discovery Log, and Relic cards
- `main.js` — Main game loop, dual-scale landing transitions, upgrades, input, and deterministic screenshot choreography
