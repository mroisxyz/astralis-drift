// Kepler Nocturne V4 — Main game loop, 4-sector jumps, dual-scale landing, shipyard refits, and 4 unique shots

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
  const world = createWorld(seed, 0);
  const ship = createShip(world.outpost);
  return {
    mode: 'title',
    viewMode: 'space',
    starChartOpen: false,
    sectorId: 0,
    visitedSectors: { 0: true },
    seed,
    rng: createRng(seed + 9001),
    time: 0,
    elapsed: 0,
    audio: gameAudio,
    camera: { x: world.planets[2].x - 110, y: world.planets[2].y, shake: 0 },
    ship,
    surface: null,
    codex: createCodex(),
    flare: {
      countdown: WORLD_CONFIG.flareCycleSeconds,
      active: false,
      waveRadius: WORLD_CONFIG.starRadius,
      surgeRemaining: 0,
    },
    routeOverrideTarget: null,
    routeOverrideUrgent: false,
    upgrades: { thrusters: 1, tanks: 1, scanner: 1, drill: 1 },
    relics: {},
    credits: 0,
    cargo: [],
    bankedCount: 0,
    log: [
      { text: 'Solace Station: KSV-04 Nocturne launch systems green.', kind: 'info', icon: 'station' },
      { text: 'Directive: Chart 4 sectors (18 worlds), drill cores [L], jump [J].', kind: 'info', icon: 'biosphere' },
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
    const lv = state.upgrades[key] || 1;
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
  const landable = state.mode === 'playing' && state.viewMode === 'space' && !state.starChartOpen ? findLandablePlanet(state) : null;
  const show = Boolean(landable) || (state.mode === 'playing' && state.viewMode === 'surface');
  domRefs.btnLand.classList.toggle('visible', show);
  if (state.viewMode === 'surface') domRefs.btnLand.textContent = '[L] LAUNCH TO ORBIT';
  else if (landable) domRefs.btnLand.textContent = `[L] LAND ON ${landable.name.toUpperCase()}`;
}

function purchaseUpgrade(key) {
  if (!gameState || gameState.mode !== 'playing' || !gameState.ship.docked) return;
  const lv = gameState.upgrades[key] || 1;
  if (lv >= UPGRADE_CATALOG[key].maxLevel) return;
  const cost = getUpgradeCost(gameState, key);
  if (gameState.credits < cost) return;
  gameState.credits -= cost;
  gameState.upgrades[key] = lv + 1;
  if (key === 'tanks') {
    gameState.ship.maxFuel = 100 + (gameState.upgrades.tanks - 1) * 35;
    gameState.ship.maxOxygen = 100 + (gameState.upgrades.tanks - 1) * 35;
    gameState.ship.fuel = gameState.ship.maxFuel;
    gameState.ship.oxygen = gameState.ship.maxOxygen;
  }
  gameAudio.playDock();
  addLog(gameState, `Shipyard Refit: ${UPGRADE_CATALOG[key].label} Lv ${gameState.upgrades[key]} online.`, 'bank', 'station');
  addPopup(gameState, gameState.ship.x, gameState.ship.y - 32, `${UPGRADE_CATALOG[key].label.toUpperCase()} LV ${gameState.upgrades[key]}`, PALETTE.cyan);
  syncDockUI(gameState);
}

function enterSurfaceLanding(state, planet) {
  if (!planet || state.mode !== 'playing') return;
  state.viewMode = 'surface';
  state.starChartOpen = false;
  state.surface = createSurfaceMission(planet, state.seed);
  state.audio.playDock();
  addLog(state, `Landed NR-04 Rover on ${planet.name} surface.`, 'info', 'biosphere');
  syncDockUI(state);
  syncLandButton(state);
}

function launchToOrbit(state) {
  if (state.viewMode !== 'surface') return;
  const planetName = state.surface ? state.surface.planet.name : 'planet';
  state.viewMode = 'space';
  state.surface = null;
  state.audio.playDock();
  addLog(state, `KSV-04 Nocturne ascended back to ${planetName} orbit.`, 'info', 'station');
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
    domRefs.endTitle.textContent = won ? 'KEPLER ATLAS CHARTED' : 'VESSEL LOST';
    domRefs.endReason.textContent = reason;
    const summary = getCodexSummary(state);
    const mins = Math.floor(state.elapsed / 60);
    const secs = Math.floor(state.elapsed % 60).toString().padStart(2, '0');
    domRefs.endStats.innerHTML = `
      <div class="stat-pill"><span class="label">CODEX</span><span class="val">${summary.worldsCharted}/${summary.totalWorlds}</span></div>
      <div class="stat-pill"><span class="label">CORES</span><span class="val">${summary.coresDrilled}/${summary.totalSites}</span></div>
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

// 4 completely distinct deterministic V4 screenshots (strict anti-repetition between Shot 1 and Shot 4!)
function applyShotPreset(state, shot) {
  if (!shot) return;
  state.mode = 'playing';
  state.time = 18.4;
  domRefs.titleOverlay.classList.remove('visible');
  domRefs.endOverlay.classList.remove('visible');

  if (shot === 'cover') {
    // 1-cover.jpg: Grand Multi-Sector Vista — Vespera-VI (glittering rings) + Kepler Jump Gate on right
    const p2 = state.planets[2];
    state.planets[0].scanned = true; state.planets[0].banked = true;
    state.planets[1].scanned = true; state.cargo.push(state.planets[1]);
    state.bankedCount = 1;
    state.credits = 340;
    state.relics.heat_shield = true;
    state.relics.cryo_scrubber = true;
    state.codex.worldsCharted = 5;
    state.codex.coresDrilled = 4;
    state.flare.countdown = 222;

    state.ship.x = p2.x - 178;
    state.ship.y = p2.y + 88;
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

    // Position Jump Gate cleanly on the right side of the cover frame!
    state.jumpGate.x = p2.x + 365;
    state.jumpGate.y = p2.y + 10;
    state.derelicts[0].x = p2.x + 215;
    state.derelicts[0].y = p2.y + 178;
    state.comets[0].x = p2.x - 310;
    state.comets[0].y = p2.y - 195;
    state.comets[0].vx = 68; state.comets[0].vy = 24;

    const belt = [[p2.x - 365, p2.y + 135], [p2.x - 285, p2.y - 95], [p2.x + 175, p2.y - 185], [p2.x - 115, p2.y - 235], [p2.x - 420, p2.y - 18]];
    belt.forEach((pos, idx) => { if (state.asteroids[idx]) { state.asteroids[idx].x = pos[0]; state.asteroids[idx].y = pos[1]; } });

    state.routeOverrideTarget = { x: p2.x + 980, y: p2.y - 540, name: 'Glacies-VIII' };
    state.routeOverrideUrgent = false;

    state.camera.x = p2.x + 35;
    state.camera.y = p2.y + 12;
    addLog(state, 'Halcyon-III: Bioluminescent pelagic reefs & oxygen plumes', 'discovery', 'biosphere');
    addLog(state, 'RELIC [CRYO-CONDENSER]: Oxygen consumption reduced by 25%', 'relic', 'relic');
    addLog(state, 'Vespera-VI locked (78%) · Jump Gate to Sector II online', 'info', 'crystal');
    domRefs.btnLand.textContent = '[L] LAND ON VESPERA-VI';
    domRefs.btnLand.classList.add('visible');
  } else if (shot === 'surface') {
    // 2-surface-rover.jpg: Painterly 2.5D Halcyon-III with reflective valley lake, stone arch, 4-leg Lander,
    // NR-04 Rover Core-Drilling multi-faceted 3D crystal spire + Core Stratigraphy + RELIC UNLOCKED card
    const p1 = state.planets[1];
    state.planets[0].scanned = true; state.planets[0].banked = true;
    state.bankedCount = 1;
    state.credits = 285;
    state.codex.worldsCharted = 5;
    state.codex.coresDrilled = 5;
    state.ship.fuel = 74;
    state.ship.oxygen = 82;
    state.flare.countdown = 196;

    state.viewMode = 'surface';
    state.surface = createSurfaceMission(p1, state.seed);
    const rover = state.surface.rover;
    const relicSite = state.surface.sites[1];
    rover.x = relicSite.x - 148;
    rover.y = sampleTerrainHeight(state.surface, rover.x) - 18;
    const slope = (sampleTerrainHeight(state.surface, rover.x + 12) - sampleTerrainHeight(state.surface, rover.x - 12)) / 24;
    rover.pitch = Math.atan(slope);
    rover.facing = 1;
    rover.scanningSiteId = relicSite.id;
    relicSite.progress = 0.86;

    const rng = state.rng;
    for (let i = 0; i < 28; i++) {
      state.surface.particles.push({
        x: relicSite.x + (rng() - 0.5) * 48, y: relicSite.y - 34 + (rng() - 0.5) * 44,
        vx: 0, vy: 0, color: i % 3 === 0 ? PALETTE.gold : PALETTE.cyan,
        size: 2.2 + rng() * 2.6, life: 0.72, maxLife: 0.8,
      });
    }
    applyRelicBonus(state, p1);
    addLog(state, 'Halcyon-III Core-Drill: Cryo-silicate crystal spire extracted!', 'discovery', 'crystal');
    addLog(state, 'Landed NR-04 Rover on Halcyon-III (Sector I · Temperate Belt).', 'info', 'biosphere');
  } else if (shot === 'atlas') {
    // 3-grand-atlas.jpg: 4-Sector Grand Atlas (18 worlds), 3 branching route classes, Codex & Shipyard Refit
    state.planets[0].scanned = true; state.planets[1].scanned = true;
    state.bankedCount = 2;
    state.credits = 420;
    state.relics.heat_shield = true;
    state.relics.cryo_scrubber = true;
    state.codex.worldsCharted = 7;
    state.codex.coresDrilled = 5;
    state.ship.docked = true;
    state.ship.fuel = 100;
    state.ship.oxygen = 100;
    state.flare.countdown = 214;
    state.starChartOpen = true;
    addLog(state, 'Solace Shipyard: Banked Sector I samples (+420 cr).', 'bank', 'station');
    addLog(state, 'Grand Atlas: 3 Warp Lanes plotted to Singing Shoals & Caldera.', 'relic', 'relic');
    syncDockUI(state);
  } else if (shot === 'corona') {
    // 4-corona-shadow.jpg: COMPLETELY DIFFERENT wide-angle Solar Corona Umbra Shadow-Hopping & Evacuation!
    // Volcanic Cinder-I in upper-left-center casting dark UMBRA SHELTER cone while blazing CME wavefront sweeps across;
    // ship diving INSIDE umbra shadow for cover, Erebus Singularity glowing far right, urgent EVAC to RELAY-1 & Jump Gate!
    for (let i = 0; i < 5; i++) {
      state.planets[i].scanned = true;
      state.planets[i].banked = true;
      state.relics[state.planets[i].relic.id] = true;
    }
    state.bankedCount = 5;
    state.credits = 1120;
    state.codex.worldsCharted = 14;
    state.codex.coresDrilled = 9;
    state.upgrades.thrusters = 3;
    state.upgrades.scanner = 3;

    // Place volcanic world Cinder-I at a dramatic diagonal angle from star so its Umbra cone sweeps diagonally across frame
    const p0 = state.planets[0];
    p0.x = 760; p0.y = 420;
    p0.sprite = bakePlanetSprite(p0, state.seed + 7);
    const d0 = Math.hypot(p0.x, p0.y);
    const ux = p0.x / d0;
    const uy = p0.y / d0;

    // Put KSV-04 Nocturne diving right into Cinder-I's protective Umbra Shadow Cone (no scan cone — pure shadow-hopping action!)
    state.ship.x = p0.x + ux * 135;
    state.ship.y = p0.y + uy * 135;
    state.ship.vx = ux * 165;
    state.ship.vy = uy * 165;
    state.ship.angle = Math.atan2(uy, ux) + 0.14;
    state.ship.thrusting = true;
    state.ship.rcsSide = -1;
    state.ship.docked = false;
    state.ship.inUmbra = true;
    state.ship.fuel = 19;
    state.ship.oxygen = 34;
    state.ship.heat = 78;
    state.ship.scanningPlanetId = null;
    seedCurvedTrail(state.ship, 44, -0.022);
    seedDeterministicSparks(state, state.ship.x - 16, state.ship.y - 10, 18, PALETTE.amber);

    // Place blazing CME wavefront just behind Cinder-I sweeping diagonally across open space!
    state.flare.active = true;
    state.flare.waveRadius = d0 + 68;
    state.flare.surgeRemaining = 9;

    // Place RELAY-1 & Jump Gate ahead on the right as the evacuation destination, plus Erebus Singularity upper-right!
    const relayHub = { x: p0.x + 485, y: p0.y + 150, pulse: 0, label: 'RELAY-1', name: 'RELAY-1' };
    state.buoys.push(relayHub);
    state.jumpGate.x = p0.x + 560;
    state.jumpGate.y = p0.y - 65;
    state.planets[5].x = p0.x + 440;
    state.planets[5].y = p0.y - 255;
    if (state.derelicts[1]) { state.derelicts[1].x = p0.x + 250; state.derelicts[1].y = p0.y + 245; }

    state.routeOverrideTarget = relayHub;
    state.routeOverrideUrgent = true;
    state.camera.x = p0.x + 215;
    state.camera.y = p0.y + 52;

    addLog(state, 'UMBRA SHELTER: Cinder-I shadow blocking CME plasma wave!', 'discovery', 'biosphere');
    addLog(state, 'CRITICAL FUEL (19/100) · HEAT 78% — Evacuate to RELAY-1!', 'warning', 'warning');
    addLog(state, 'RELIC [SLIPSTREAM CORE]: Emergency boost ready for Jump Gate.', 'relic', 'relic');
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
    if (e.code === 'Tab') { e.preventDefault(); toggleStarChart(gameState); return; }
    if (e.code === 'Space' && gameState.mode === 'title') { e.preventDefault(); startExpedition(); return; }
    if (e.code === 'KeyR' && gameState.mode !== 'title') { startExpedition(); return; }
    if (e.code === 'KeyB' && gameState.mode === 'playing') { deployRelayBuoy(gameState); return; }
    if (e.code === 'KeyJ' && gameState.mode === 'playing' && gameState.viewMode === 'space') {
      if (isNearJumpGate(gameState) || gameState.starChartOpen) {
        gameState.starChartOpen = false;
        jumpToSector(gameState, gameState.jumpGate ? gameState.jumpGate.destId : (gameState.sectorId + 1));
      }
      return;
    }
    if (e.code === 'KeyL' && gameState.mode === 'playing') {
      if (gameState.viewMode === 'surface') launchToOrbit(gameState);
      else {
        const landable = findLandablePlanet(gameState);
        if (landable) enterSurfaceLanding(gameState, landable);
      }
      return;
    }
    if (e.code === 'KeyM') {
      gameAudio.muted = !gameAudio.muted;
      addLog(gameState, gameAudio.muted ? 'Audio muted.' : 'Audio enabled.', 'info', 'station');
      return;
    }
    if (gameState.mode === 'playing' && gameState.ship.docked) {
      if (e.code === 'Digit1') purchaseUpgrade('thrusters');
      if (e.code === 'Digit2') purchaseUpgrade('tanks');
      if (e.code === 'Digit3') purchaseUpgrade('scanner');
      if (e.code === 'Digit4') purchaseUpgrade('drill');
    }
  });

  window.addEventListener('keyup', (e) => { inputKeys[e.code] = false; });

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
  window.addEventListener('pointerup', () => { pointerState.down = false; });

  domRefs.btnLaunch.addEventListener('click', startExpedition);
  domRefs.btnRestart.addEventListener('click', startExpedition);
  domRefs.btnLand.addEventListener('click', () => {
    if (gameState.viewMode === 'surface') launchToOrbit(gameState);
    else {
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
