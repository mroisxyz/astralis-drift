// Kepler Nocturne — Main game loop, upgrades, input handling, and deterministic shot presets
window.KN = window.KN || {};

(function bootstrapKeplerNocturne() {
  'use strict';

  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');
  const titleOverlay = document.getElementById('overlay-title');
  const endOverlay = document.getElementById('overlay-end');
  const endEyebrow = document.getElementById('end-eyebrow');
  const endTitle = document.getElementById('end-title');
  const endReason = document.getElementById('end-reason');
  const endStats = document.getElementById('end-stats');
  const dockPanel = document.getElementById('upgrade-dock');
  const btnLaunch = document.getElementById('btn-launch');
  const btnRestart = document.getElementById('btn-restart');
  const upgButtons = Array.from(document.querySelectorAll('.upg-btn'));

  const params = new URLSearchParams(window.location.search);
  const DEFAULT_SEED = parseInt(params.get('seed') || '77', 10) || 77;
  const audio = new KN.AudioEngine();
  const keys = Object.create(null);
  const pointer = { down: false, x: 0, y: 0 };

  let state = null;
  let lastTime = 0;

  function createGameState(seed) {
    const world = KN.createWorld(seed);
    const ship = KN.createShip(world.outpost);
    return {
      mode: 'title',
      seed,
      time: 0,
      elapsed: 0,
      audio,
      camera: { x: world.planets[2].x - 120, y: world.planets[2].y, shake: 0 },
      ship,
      upgrades: { thrusters: 1, tanks: 1, scanner: 1 },
      relics: {},
      credits: 0,
      cargo: [],
      bankedCount: 0,
      log: [
        { text: 'Solace Station: KSV-04 Nocturne launch systems green.', kind: 'info' },
        { text: 'Directive: Scan 6 worlds, claim relics, return samples.', kind: 'info' },
      ],
      particles: [],
      popups: [],
      shockwaves: [],
      activeRelicBanner: null,
      ...world,
    };
  }

  function getUpgradeCost(key) {
    return KN.UPGRADE_CATALOG[key].baseCost * state.upgrades[key];
  }

  KN.syncDockUI = function syncDockUI(st) {
    const show = st.mode === 'playing' && st.ship.docked;
    dockPanel.classList.toggle('visible', show);
    if (!show) return;
    for (const btn of upgButtons) {
      const key = btn.dataset.upg;
      const lv = st.upgrades[key];
      const maxLv = KN.UPGRADE_CATALOG[key].maxLevel;
      const cost = KN.UPGRADE_CATALOG[key].baseCost * lv;
      const meta = document.getElementById(`upg-${key}-meta`);
      if (lv >= maxLv) {
        meta.textContent = `MAX (Lv ${lv})`;
        btn.disabled = true;
      } else {
        meta.textContent = `Lv ${lv} · ${cost} cr`;
        btn.disabled = st.credits < cost;
      }
    }
  };

  function purchaseUpgrade(key) {
    if (state.mode !== 'playing' || !state.ship.docked) return;
    const lv = state.upgrades[key];
    if (lv >= KN.UPGRADE_CATALOG[key].maxLevel) return;
    const cost = getUpgradeCost(key);
    if (state.credits < cost) return;
    state.credits -= cost;
    state.upgrades[key] += 1;
    if (key === 'tanks') {
      state.ship.maxFuel = 100 + (state.upgrades.tanks - 1) * 35;
      state.ship.maxOxygen = 100 + (state.upgrades.tanks - 1) * 35;
      state.ship.fuel = state.ship.maxFuel;
      state.ship.oxygen = state.ship.maxOxygen;
    }
    audio.playDock();
    KN.addLog(state, `Solace Upgrade: ${KN.UPGRADE_CATALOG[key].label} Lv ${state.upgrades[key]} online.`, 'bank');
    KN.addPopup(state, state.ship.x, state.ship.y - 28, `${KN.UPGRADE_CATALOG[key].label.toUpperCase()} LV ${state.upgrades[key]}`, KN.PALETTE.cyan);
    KN.syncDockUI(state);
  }

  KN.triggerEnd = function triggerEnd(st, won, reason) {
    st.mode = won ? 'win' : 'lose';
    dockPanel.classList.remove('visible');
    endEyebrow.textContent = won ? 'EXPEDITION COMPLETE' : 'SIGNAL LOST';
    endEyebrow.style.color = won ? KN.PALETTE.cyan : KN.PALETTE.coral;
    endTitle.textContent = won ? 'KEPLER RIFT CHARTED' : 'VESSEL LOST';
    endReason.textContent = reason;
    const mins = Math.floor(st.elapsed / 60);
    const secs = Math.floor(st.elapsed % 60).toString().padStart(2, '0');
    const relicCount = Object.keys(st.relics).length;
    endStats.innerHTML = `
      <div class="stat-pill"><span class="label">WORLDS</span><span class="val">${st.bankedCount}/6</span></div>
      <div class="stat-pill"><span class="label">RELICS</span><span class="val">${relicCount}/6</span></div>
      <div class="stat-pill"><span class="label">CREDITS</span><span class="val">${st.credits} cr</span></div>
      <div class="stat-pill"><span class="label">TIME</span><span class="val">${mins}:${secs}</span></div>
    `;
    endOverlay.classList.add('visible');
    if (won) audio.playDiscovery();
    else audio.playFail();
  };

  function startExpedition() {
    state = createGameState(DEFAULT_SEED);
    state.mode = 'playing';
    state.camera.x = state.ship.x;
    state.camera.y = state.ship.y;
    titleOverlay.classList.remove('visible');
    endOverlay.classList.remove('visible');
    audio.playDock();
    KN.syncDockUI(state);
  }

  // Build curved ion-drift ribbon for deterministic screenshot staging
  function seedCurvedTrail(ship, count, curveRate) {
    ship.trail = [];
    for (let i = count; i >= 1; i--) {
      const a = ship.angle + i * curveRate;
      ship.trail.push({
        x: ship.x - Math.cos(a) * i * 7.5,
        y: ship.y - Math.sin(a) * i * 7.5,
        thrusting: i < count * 0.65,
      });
    }
  }

  function applyShotPreset(shot) {
    if (!shot) return;
    state.mode = 'playing';
    titleOverlay.classList.remove('visible');
    endOverlay.classList.remove('visible');

    if (shot === 'cover') {
      // Hero Cover: Ship sweeping past huge 3D ringed Vespera-VI with active cyan scan cone + curved drift trail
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

      state.ship.x = p2.x - 148;
      state.ship.y = p2.y + 72;
      state.ship.angle = Math.atan2(p2.y - state.ship.y, p2.x - state.ship.x);
      state.ship.thrusting = true;
      state.ship.docked = false;
      state.ship.fuel = 68;
      state.ship.oxygen = 76;
      state.ship.scanningPlanetId = p2.id;
      keys.Space = true;
      p2.scanProgress = 0.72;
      seedCurvedTrail(state.ship, 34, 0.018);

      state.camera.x = p2.x - 45;
      state.camera.y = p2.y + 18;
      KN.addLog(state, 'Halcyon-III: Bioluminescent pelagic reefs & oxygen plumes', 'discovery');
      KN.addLog(state, 'RELIC [CRYO-CONDENSER]: Oxygen consumption reduced by 25%', 'relic');
      KN.addLog(state, 'Scanning Vespera-VI: Twin dust rings spectrum locked (72%).', 'info');
    } else if (shot === 'discovery') {
      // Discovery Landing: Halcyon-III scan shockwave + Relic Unlocked card + +180 CR popup
      const p1 = state.planets[1];
      p1.scanned = true;
      state.cargo.push(p1);
      state.bankedCount = 1;
      state.credits = 180;
      state.ship.x = p1.x - 118;
      state.ship.y = p1.y + 62;
      state.ship.angle = -0.35;
      state.ship.docked = false;
      state.ship.fuel = 74;
      state.ship.oxygen = 82;
      seedCurvedTrail(state.ship, 28, -0.02);
      KN.spawnShockwave(state, p1.x, p1.y, KN.PALETTE.cyan, p1.radius + 145);
      state.shockwaves[0].radius = p1.radius + 92;
      state.shockwaves[0].life = 0.75;
      KN.addPopup(state, p1.x, p1.y - p1.radius - 28, 'SAMPLE +180 CR', KN.PALETTE.cyan);
      KN.applyRelicBonus(state, p1);
      KN.addLog(state, 'Halcyon-III: Bioluminescent pelagic reefs & oxygen plumes', 'discovery');
      state.camera.x = p1.x - 30;
      state.camera.y = p1.y + 12;
    } else if (shot === 'outpost') {
      // Route Decision & Upgrade Dock: Solace Station + Kepler Prime Solar Corona + Fuel Return-Range Ring + Buoy
      state.planets[0].scanned = true;
      state.planets[0].banked = true;
      state.planets[1].scanned = true;
      state.planets[1].banked = true;
      state.bankedCount = 2;
      state.credits = 320;
      state.buoys.push({ x: state.outpost.x + 250, y: state.outpost.y - 120, pulse: 0, label: 'RELAY-1' });
      state.ship.x = state.outpost.x + 28;
      state.ship.y = state.outpost.y + 34;
      state.ship.angle = -0.8;
      state.ship.docked = true;
      state.ship.fuel = 100;
      state.ship.oxygen = 100;
      state.camera.x = state.outpost.x * 0.55;
      state.camera.y = state.outpost.y * 0.55;
      KN.addLog(state, 'Solace Station: Banked exo-samples (+320 cr, 2/6).', 'bank');
      KN.addLog(state, 'Deployed RELAY-1: remote Fuel/O2 tether active.', 'relic');
      KN.syncDockUI(state);
    } else if (shot === 'abyss') {
      // Deep Outer Zone: Erebus Rift gravitational singularity with low-fuel tension & 5/6 discoveries
      for (let i = 0; i < 5; i++) {
        state.planets[i].scanned = true;
        state.planets[i].banked = true;
      }
      state.bankedCount = 5;
      state.credits = 860;
      state.upgrades.thrusters = 3;
      state.upgrades.scanner = 3;
      const p5 = state.planets[5];
      state.ship.x = p5.x - 142;
      state.ship.y = p5.y + 54;
      state.ship.angle = Math.atan2(p5.y - state.ship.y, p5.x - state.ship.x);
      state.ship.thrusting = true;
      state.ship.docked = false;
      state.ship.fuel = 22;
      state.ship.oxygen = 34;
      state.ship.scanningPlanetId = p5.id;
      keys.Space = true;
      p5.scanProgress = 0.84;
      seedCurvedTrail(state.ship, 36, 0.022);
      state.camera.x = p5.x - 42;
      state.camera.y = p5.y + 12;
      KN.addLog(state, 'Monolith-0: Precursor cartography vault logged.', 'discovery');
      KN.addLog(state, 'RELIC [PRECURSOR OPTICS]: Scanner range +45% & speed +30%', 'relic');
      KN.addLog(state, 'WARNING: Outer Abyss fuel low — plot return to RELAY-1!', 'info');
    }
  }

  function frame(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000 || 0.016);
    lastTime = now;
    state.time += dt;

    KN.updateWorldObjects(state, dt);
    if (state.mode === 'playing') {
      state.elapsed += dt;
      KN.updateShipPhysics(state, keys, pointer, canvas, dt);
      if (state.mode === 'playing') {
        KN.updateScanner(state, keys, dt);
        KN.updateEffects(state, dt);
      }
    }

    KN.renderScene(ctx, canvas, state);
    KN.drawHUD(ctx, canvas, state);
    requestAnimationFrame(frame);
  }

  window.addEventListener('keydown', (e) => {
    keys[e.code] = true;
    if (e.code === 'Space' && state.mode === 'title') {
      e.preventDefault();
      startExpedition();
      return;
    }
    if (e.code === 'KeyR' && state.mode !== 'title') {
      startExpedition();
      return;
    }
    if (e.code === 'KeyB' && state.mode === 'playing') {
      KN.deployRelayBuoy(state);
      return;
    }
    if (e.code === 'KeyM') {
      audio.muted = !audio.muted;
      KN.addLog(state, audio.muted ? 'Audio muted.' : 'Audio enabled.', 'info');
      return;
    }
    if (state.mode === 'playing' && state.ship.docked) {
      if (e.code === 'Digit1') purchaseUpgrade('thrusters');
      if (e.code === 'Digit2') purchaseUpgrade('tanks');
      if (e.code === 'Digit3') purchaseUpgrade('scanner');
    }
  });

  window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
  });

  canvas.addEventListener('pointerdown', (e) => {
    const rect = canvas.getBoundingClientRect();
    pointer.down = true;
    pointer.x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    pointer.y = ((e.clientY - rect.top) / rect.height) * canvas.height;
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!pointer.down) return;
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    pointer.y = ((e.clientY - rect.top) / rect.height) * canvas.height;
  });

  window.addEventListener('pointerup', () => {
    pointer.down = false;
  });

  btnLaunch.addEventListener('click', startExpedition);
  btnRestart.addEventListener('click', startExpedition);
  for (const btn of upgButtons) {
    btn.addEventListener('click', () => purchaseUpgrade(btn.dataset.upg));
  }

  state = createGameState(DEFAULT_SEED);
  applyShotPreset(params.get('shot'));
  requestAnimationFrame(frame);
})();
