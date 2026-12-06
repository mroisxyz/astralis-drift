// Kepler Nocturne V3 — Main game loop, dual-scale landing, star-chart, upgrades, and deterministic shot staging

let gameCanvas = null;
let gameCtx = null;
let domRefs = null;
let gameState = null;
let gameAudio = null;
let activeSeed = 77;
let activeShot = null;
let lastFrameStamp = null;

const inputKeys = Object.create(null);
const pointerState = { down: false, x: 0, y: 0 };

function createGameState(seed) {
  const world = createWorld(seed);
  const ship = createShip(world.outpost);
  return {
    mode: 'title',
    viewMode: 'space', // 'space' | 'surface'
    starChartOpen: false,
    seed,
    rng: createRng(seed + 9001),
    time: 0,
    elapsed: 0,
    audio: gameAudio,
    camera: { x: world.planets[2].x - 110, y: world.planets[2].y, shake: 0 },
    ship,
    surface: null,
    flare: {
      countdown: WORLD_CONFIG.flareCycleSeconds,
      active: false,
      waveRadius: WORLD_CONFIG.starRadius,
      surgeRemaining: 0,
    },
    routeOverrideTarget: null,
    routeOverrideUrgent: false,
    upgrades: { thrusters: 1, tanks: 1, scanner: 1 },
    relics: {},
    credits: 0,
    cargo: [],
    bankedCount: 0,
    log: [
      { text: 'Solace Station: KSV-04 Nocturne launch systems green.', kind: 'info' },
      { text: 'Directive: Scan 6 worlds, land rover [L], claim relics.', kind: 'info' },
    ],
    particles: [],
    popups: [],
    shockwaves: [],
    activeRelicBanner: null,
    ...world,
  };
}

function getUpgradeCost(state, key) {
  return UPGRADE_CATALOG[key].baseCost * state.upgrades[key];
}

function syncDockUI(state) {
  if (!domRefs) return;
  const show = state.mode === 'playing' && (state.ship.docked || state.starChartOpen);
  domRefs.dockPanel.classList.toggle('visible', show);
  if (!show) return;
  for (const btn of domRefs.upgButtons) {
    const key = btn.dataset.upg;
    const lv = state.upgrades[key];
    const maxLv = UPGRADE_CATALOG[key].maxLevel;
    const cost = getUpgradeCost(state, key);
    const meta = document.getElementById(`upg-${key}-meta`);
    if (lv >= maxLv) {
      meta.textContent = `MAX (Lv ${lv})`;
      btn.disabled = true;
    } else {
      meta.textContent = `Lv ${lv} · ${cost} cr`;
      btn.disabled = !state.ship.docked || state.credits < cost;
    }
  }
}

function syncLandButton(state) {
  if (!domRefs) return;
  const landable = state.mode === 'playing' && state.viewMode === 'space' && !state.starChartOpen
    ? findLandablePlanet(state)
    : null;
  const showLand = Boolean(landable) || (state.mode === 'playing' && state.viewMode === 'surface');
  domRefs.btnLand.classList.toggle('visible', showLand);
  if (state.viewMode === 'surface') {
    domRefs.btnLand.textContent = '[L] LAUNCH TO ORBIT';
  } else if (landable) {
    domRefs.btnLand.textContent = `[L] LAND ON ${landable.name.toUpperCase()}`;
  }
}

function purchaseUpgrade(key) {
  if (!gameState || gameState.mode !== 'playing' || !gameState.ship.docked) return;
  const lv = gameState.upgrades[key];
  if (lv >= UPGRADE_CATALOG[key].maxLevel) return;
  const cost = getUpgradeCost(gameState, key);
  if (gameState.credits < cost) return;
  gameState.credits -= cost;
  gameState.upgrades[key] += 1;
  if (key === 'tanks') {
    gameState.ship.maxFuel = 100 + (gameState.upgrades.tanks - 1) * 35;
    gameState.ship.maxOxygen = 100 + (gameState.upgrades.tanks - 1) * 35;
    gameState.ship.fuel = gameState.ship.maxFuel;
    gameState.ship.oxygen = gameState.ship.maxOxygen;
  }
  gameAudio.playDock();
  addLog(gameState, `Solace Upgrade: ${UPGRADE_CATALOG[key].label} Lv ${gameState.upgrades[key]} online.`, 'bank');
  addPopup(gameState, gameState.ship.x, gameState.ship.y - 32, `${UPGRADE_CATALOG[key].label.toUpperCase()} LV ${gameState.upgrades[key]}`, PALETTE.cyan);
  syncDockUI(gameState);
}

function enterSurfaceLanding(state, planet) {
  if (!planet || state.mode !== 'playing') return;
  state.viewMode = 'surface';
  state.starChartOpen = false;
  state.surface = createSurfaceMission(planet, state.seed);
  state.audio.playDock();
  addLog(state, `Landed NR-04 Rover on ${planet.name} surface.`, 'info');
  syncDockUI(state);
  syncLandButton(state);
}

function launchToOrbit(state) {
  if (state.viewMode !== 'surface') return;
  const planetName = state.surface ? state.surface.planet.name : 'planet';
  state.viewMode = 'space';
  state.surface = null;
  state.audio.playDock();
  addLog(state, `KSV-04 Nocturne ascended back to ${planetName} orbit.`, 'info');
  syncDockUI(state);
  syncLandButton(state);
}

function toggleStarChart(state) {
  if (state.mode !== 'playing' || state.viewMode !== 'space') return;
  state.starChartOpen = !state.starChartOpen;
  syncDockUI(state);
  syncLandButton(state);
}

function triggerEnd(state, won, reason) {
  state.mode = won ? 'win' : 'lose';
  state.viewMode = 'space';
  state.starChartOpen = false;
  if (domRefs) {
    domRefs.dockPanel.classList.remove('visible');
    domRefs.btnLand.classList.remove('visible');
    domRefs.endEyebrow.textContent = won ? 'EXPEDITION COMPLETE' : 'SIGNAL LOST';
    domRefs.endEyebrow.style.color = won ? PALETTE.cyan : PALETTE.coral;
    domRefs.endTitle.textContent = won ? 'KEPLER RIFT CHARTED' : 'VESSEL LOST';
    domRefs.endReason.textContent = reason;
    const mins = Math.floor(state.elapsed / 60);
    const secs = Math.floor(state.elapsed % 60).toString().padStart(2, '0');
    const relicCount = Object.keys(state.relics).length;
    domRefs.endStats.innerHTML = `
      <div class="stat-pill"><span class="label">WORLDS</span><span class="val">${state.bankedCount}/6</span></div>
      <div class="stat-pill"><span class="label">RELICS</span><span class="val">${relicCount}/6</span></div>
      <div class="stat-pill"><span class="label">CREDITS</span><span class="val">${state.credits} cr</span></div>
      <div class="stat-pill"><span class="label">TIME</span><span class="val">${mins}:${secs}</span></div>
    `;
    domRefs.endOverlay.classList.add('visible');
  }
  if (won) gameAudio.playDiscovery();
  else gameAudio.playFail();
}

function startExpedition() {
  gameState = createGameState(activeSeed);
  gameState.mode = 'playing';
  gameState.camera.x = gameState.ship.x;
  gameState.camera.y = gameState.ship.y;
  domRefs.titleOverlay.classList.remove('visible');
  domRefs.endOverlay.classList.remove('visible');
  gameAudio.playDock();
  syncDockUI(gameState);
  syncLandButton(gameState);
}

function seedCurvedTrail(ship, count, curveRate) {
  ship.trail = [];
  for (let i = count; i >= 1; i--) {
    const a = ship.angle + i * curveRate;
    ship.trail.push({
      x: ship.x - Math.cos(a) * i * 7.8,
      y: ship.y - Math.sin(a) * i * 7.8,
      thrusting: i < count * 0.68,
    });
  }
}

function seedDeterministicSparks(state, x, y, count, color) {
  const rng = state.rng;
  for (let i = 0; i < count; i++) {
    const a = rng() * Math.PI * 2;
    const spd = 20 + rng() * 65;
    spawnParticle(state, x + Math.cos(a) * 14, y + Math.sin(a) * 14, Math.cos(a) * spd, Math.sin(a) * spd, color, 2.2 + rng() * 2.2, 0.55);
  }
}

// Deterministic choreography for the 4 contact-sheet screenshots
function applyShotPreset(state, shot) {
  if (!shot) return;
  state.mode = 'playing';
  state.time = 18.4;
  domRefs.titleOverlay.classList.remove('visible');
  domRefs.endOverlay.classList.remove('visible');

  if (shot === 'cover') {
    // 1-cover.jpg: Upscaled KSV-04 Nocturne banking with drift ribbon + RCS puffs scanning ringed 3D Vespera-VI
    // inside dense 3D asteroid belt, nearby derelict wreck, comet, plotted route (-24 FUEL · 18s), FLARE 03:42
    const p0 = state.planets[0];
    const p1 = state.planets[1];
    const p2 = state.planets[2];
    p0.scanned = true;
    p0.banked = true;
    p1.scanned = true;
    state.cargo.push(p1);
    state.bankedCount = 1;
    state.credits = 260;
    state.relics.heat_shield = true;
    state.relics.cryo_scrubber = true;
    state.flare.countdown = 222; // FLARE CYCLE 03:42

    state.ship.x = p2.x - 165;
    state.ship.y = p2.y + 84;
    state.ship.vx = 138;
    state.ship.vy = -52;
    state.ship.angle = Math.atan2(p2.y - state.ship.y, p2.x - state.ship.x);
    state.ship.thrusting = true;
    state.ship.rcsSide = 1;
    state.ship.docked = false;
    state.ship.fuel = 68;
    state.ship.oxygen = 76;
    state.ship.scanningPlanetId = p2.id;
    p2.scanProgress = 0.78;
    seedCurvedTrail(state.ship, 42, 0.019);
    seedDeterministicSparks(state, state.ship.x - 18, state.ship.y + 10, 14, PALETTE.amber);
    seedDeterministicSparks(state, p2.x - 52, p2.y + 22, 16, PALETTE.cyan);

    // Place a blinking derelict, streaking comet, and extra 3D asteroids right inside the cover composition
    state.derelicts[0].x = p2.x + 255;
    state.derelicts[0].y = p2.y + 148;
    state.comets[0].x = p2.x - 310;
    state.comets[0].y = p2.y - 195;
    state.comets[0].vx = 68;
    state.comets[0].vy = 24;

    const ringAsteroids = [
      [p2.x - 360, p2.y + 135],
      [p2.x - 285, p2.y - 95],
      [p2.x + 315, p2.y - 115],
      [p2.x + 210, p2.y + 215],
      [p2.x - 115, p2.y - 235],
      [p2.x + 390, p2.y + 52],
    ];
    ringAsteroids.forEach((pos, idx) => {
      if (state.asteroids[idx]) {
        state.asteroids[idx].x = pos[0];
        state.asteroids[idx].y = pos[1];
      }
    });

    // Plot next-hop route toward Glacies-VIII showing crisp -24 FUEL · 18s cost badge in open upper-right sky
    state.routeOverrideTarget = { x: p2.x + 980, y: p2.y - 540, name: 'Glacies-VIII' };
    state.routeOverrideUrgent = false;

    state.camera.x = p2.x - 25;
    state.camera.y = p2.y + 14;
    addLog(state, 'Halcyon-III: Bioluminescent pelagic reefs & oxygen plumes', 'discovery');
    addLog(state, 'RELIC [CRYO-CONDENSER]: Oxygen consumption reduced by 25%', 'relic');
    addLog(state, 'Scanning Vespera-VI: Twin dust rings locked (78%) · [L] Land', 'info');
    // Show clickable dual-scale landing button in bottom-right of cover shot
    domRefs.btnLand.textContent = '[L] LAND ON VESPERA-VI';
    domRefs.btnLand.classList.add('visible');
  } else if (shot === 'surface') {
    // 2-surface-rover.jpg: Dual-scale Surface Rover firing bright cyan beam into Halcyon-III bioluminescent crystals
    // with looming ringed gas giant + moon on horizon + active RELIC UNLOCKED: CRYO-CONDENSER card
    const p1 = state.planets[1];
    state.planets[0].scanned = true;
    state.planets[0].banked = true;
    state.bankedCount = 1;
    state.credits = 245;
    state.ship.fuel = 74;
    state.ship.oxygen = 82;
    state.flare.countdown = 196;

    state.viewMode = 'surface';
    state.surface = createSurfaceMission(p1, state.seed);
    const rover = state.surface.rover;
    const relicSite = state.surface.sites[1];
    rover.x = relicSite.x - 142;
    rover.y = sampleTerrainHeight(state.surface, rover.x) - 18;
    const slope = (sampleTerrainHeight(state.surface, rover.x + 12) - sampleTerrainHeight(state.surface, rover.x - 12)) / 24;
    rover.pitch = Math.atan(slope);
    rover.facing = 1;
    rover.scanningSiteId = relicSite.id;
    relicSite.progress = 0.88;

    // Seed glowing crystal sparks & rover dust
    const rng = state.rng;
    for (let i = 0; i < 24; i++) {
      state.surface.particles.push({
        x: relicSite.x + (rng() - 0.5) * 44,
        y: relicSite.y - 28 + (rng() - 0.5) * 38,
        vx: 0,
        vy: 0,
        color: i % 2 === 0 ? PALETTE.cyan : '#96FFE8',
        size: 2.2 + rng() * 2.6,
        life: 0.7,
        maxLife: 0.8,
      });
    }

    applyRelicBonus(state, p1);
    addLog(state, 'Halcyon-III Surface: Bioluminescent crystal core extracted!', 'discovery');
    addLog(state, 'Landed NR-04 Rover on Halcyon-III (Temperate Belt).', 'info');
  } else if (shot === 'starchart') {
    // 3-starchart-outpost.jpg: Tactical Star-Chart & Outpost Upgrade view with Point of No Return & plotted Outer Abyss routes
    state.planets[0].scanned = true;
    state.planets[0].banked = true;
    state.planets[1].scanned = true;
    state.planets[1].banked = true;
    state.bankedCount = 2;
    state.credits = 360;
    state.relics.heat_shield = true;
    state.relics.cryo_scrubber = true;
    state.buoys.push({ x: state.outpost.x + 480, y: state.outpost.y - 420, pulse: 0, label: 'RELAY-1' });
    state.ship.x = state.outpost.x + 28;
    state.ship.y = state.outpost.y + 34;
    state.ship.docked = true;
    state.ship.fuel = 100;
    state.ship.oxygen = 100;
    state.flare.countdown = 214;
    state.starChartOpen = true;
    state.camera.x = 0;
    state.camera.y = 0;
    addLog(state, 'Solace Station: Banked exo-samples (+360 cr, 2/6).', 'bank');
    addLog(state, 'Deployed RELAY-1: Outer Abyss refueling tether active.', 'relic');
    syncDockUI(state);
  } else if (shot === 'abyss') {
    // 4-abyss-flare.jpg: Erebus Rift singularity with approaching Solar CME Radiation Wavefront,
    // critical Fuel (21/100), 5/6 relics collected, urgent return route alert to RELAY-1
    for (let i = 0; i < 5; i++) {
      state.planets[i].scanned = true;
      state.planets[i].banked = true;
      state.relics[state.planets[i].relic.id] = true;
    }
    state.bankedCount = 5;
    state.credits = 980;
    state.upgrades.thrusters = 3;
    state.upgrades.scanner = 3;
    const p5 = state.planets[5];
    const relayPos = { x: p5.x - 420, y: p5.y + 215, pulse: 0, label: 'RELAY-1', name: 'RELAY-1' };
    state.buoys.push(relayPos);

    state.ship.x = p5.x - 154;
    state.ship.y = p5.y + 56;
    state.ship.vx = 120;
    state.ship.vy = -44;
    state.ship.angle = Math.atan2(p5.y - state.ship.y, p5.x - state.ship.x);
    state.ship.thrusting = true;
    state.ship.rcsSide = -1;
    state.ship.docked = false;
    state.ship.fuel = 21;
    state.ship.oxygen = 32;
    state.ship.heat = 58;
    state.ship.scanningPlanetId = p5.id;
    p5.scanProgress = 0.86;
    seedCurvedTrail(state.ship, 40, 0.022);
    seedDeterministicSparks(state, p5.x - 48, p5.y + 18, 18, PALETTE.coral);

    // Position the crimson-amber Solar CME Radiation Wavefront right behind the ship closing in on Erebus Rift!
    const riftDist = Math.hypot(p5.x, p5.y);
    state.flare.active = true;
    state.flare.waveRadius = riftDist - 245;
    state.flare.surgeRemaining = 11;

    state.routeOverrideTarget = relayPos;
    state.routeOverrideUrgent = true;

    state.camera.x = p5.x - 68;
    state.camera.y = p5.y + 22;
    addLog(state, 'ALERT: Solar CME radiation wave sweeping Outer Abyss!', 'warning');
    addLog(state, 'RELIC [PRECURSOR OPTICS]: Scanner range +45% & speed +30%', 'relic');
    addLog(state, 'CRITICAL FUEL (21/100) — Burn back to RELAY-1 after scan!', 'warning');
  }
}

function stepSimulation(state, dt) {
  state.time += dt;
  updateWorldObjects(state, dt);

  if (state.mode === 'playing') {
    state.elapsed += dt;
    updateSolarFlareClock(state, dt);
    if (state.mode !== 'playing') return;

    if (state.viewMode === 'surface') {
      updateSurfaceRover(state, inputKeys, dt);
    } else if (!state.starChartOpen) {
      updateShipPhysics(state, inputKeys, pointerState, gameCanvas, dt);
      if (state.mode === 'playing') {
        updateScanner(state, inputKeys, dt);
        updateEffects(state, dt);
      }
    }
    syncLandButton(state);
  }
}

function renderFrame(ctx, canvas, state) {
  if (state.viewMode === 'surface') {
    renderSurfaceMission(ctx, canvas, state);
  } else if (state.starChartOpen) {
    renderStarChartBackdrop(ctx, canvas, state);
    renderStarChart(ctx, canvas, state);
  } else {
    renderSpaceScene(ctx, canvas, state);
  }
  drawHUD(ctx, canvas, state);
}

function animationLoop(timestamp) {
  if (lastFrameStamp === null) lastFrameStamp = timestamp;
  const dt = Math.min(0.05, Math.max(0.001, (timestamp - lastFrameStamp) / 1000));
  lastFrameStamp = timestamp;

  stepSimulation(gameState, dt);
  renderFrame(gameCtx, gameCanvas, gameState);
  requestAnimationFrame(animationLoop);
}

function bindEvents() {
  window.addEventListener('keydown', (e) => {
    inputKeys[e.code] = true;
    if (e.code === 'Tab') {
      e.preventDefault();
      toggleStarChart(gameState);
      return;
    }
    if (e.code === 'Space' && gameState.mode === 'title') {
      e.preventDefault();
      startExpedition();
      return;
    }
    if (e.code === 'KeyR' && gameState.mode !== 'title') {
      startExpedition();
      return;
    }
    if (e.code === 'KeyB' && gameState.mode === 'playing') {
      deployRelayBuoy(gameState);
      return;
    }
    if (e.code === 'KeyL' && gameState.mode === 'playing') {
      if (gameState.viewMode === 'surface') {
        launchToOrbit(gameState);
      } else {
        const landable = findLandablePlanet(gameState);
        if (landable) enterSurfaceLanding(gameState, landable);
      }
      return;
    }
    if (e.code === 'KeyM') {
      gameAudio.muted = !gameAudio.muted;
      addLog(gameState, gameAudio.muted ? 'Audio muted.' : 'Audio enabled.', 'info');
      return;
    }
    if (gameState.mode === 'playing' && gameState.ship.docked) {
      if (e.code === 'Digit1') purchaseUpgrade('thrusters');
      if (e.code === 'Digit2') purchaseUpgrade('tanks');
      if (e.code === 'Digit3') purchaseUpgrade('scanner');
    }
  });

  window.addEventListener('keyup', (e) => {
    inputKeys[e.code] = false;
  });

  gameCanvas.addEventListener('pointerdown', (e) => {
    const rect = gameCanvas.getBoundingClientRect();
    pointerState.down = true;
    pointerState.x = ((e.clientX - rect.left) / rect.width) * gameCanvas.width;
    pointerState.y = ((e.clientY - rect.top) / rect.height) * gameCanvas.height;
  });

  gameCanvas.addEventListener('pointermove', (e) => {
    if (!pointerState.down) return;
    const rect = gameCanvas.getBoundingClientRect();
    pointerState.x = ((e.clientX - rect.left) / rect.width) * gameCanvas.width;
    pointerState.y = ((e.clientY - rect.top) / rect.height) * gameCanvas.height;
  });

  window.addEventListener('pointerup', () => {
    pointerState.down = false;
  });

  domRefs.btnLaunch.addEventListener('click', startExpedition);
  domRefs.btnRestart.addEventListener('click', startExpedition);
  domRefs.btnLand.addEventListener('click', () => {
    if (gameState.viewMode === 'surface') {
      launchToOrbit(gameState);
    } else {
      const landable = findLandablePlanet(gameState);
      if (landable) enterSurfaceLanding(gameState, landable);
    }
  });
  for (const btn of domRefs.upgButtons) {
    btn.addEventListener('click', () => purchaseUpgrade(btn.dataset.upg));
  }
}

function initGame() {
  gameCanvas = document.getElementById('game-canvas');
  gameCtx = gameCanvas.getContext('2d');
  domRefs = {
    titleOverlay: document.getElementById('overlay-title'),
    endOverlay: document.getElementById('overlay-end'),
    endEyebrow: document.getElementById('end-eyebrow'),
    endTitle: document.getElementById('end-title'),
    endReason: document.getElementById('end-reason'),
    endStats: document.getElementById('end-stats'),
    dockPanel: document.getElementById('upgrade-dock'),
    btnLaunch: document.getElementById('btn-launch'),
    btnRestart: document.getElementById('btn-restart'),
    btnLand: document.getElementById('btn-land'),
    upgButtons: Array.from(document.querySelectorAll('.upg-btn')),
  };

  const params = new URLSearchParams(window.location.search);
  activeSeed = parseInt(params.get('seed') || '77', 10) || 77;
  activeShot = params.get('shot');
  gameAudio = new AudioEngine();
  gameState = createGameState(activeSeed);
  bindEvents();

  if (activeShot) {
    applyShotPreset(gameState, activeShot);
    renderFrame(gameCtx, gameCanvas, gameState);
  } else {
    requestAnimationFrame(animationLoop);
  }
}

initGame();
