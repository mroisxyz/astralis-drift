(() => {
  'use strict';

  const PALETTE = {
    void: '#070B14',
    nebula: '#151E36',
    cyan: '#38E8FF',
    amber: '#FFB84D',
    coral: '#FF5C7A',
    white: '#F0F6FF',
  };

  const WORLD_RADIUS = 1550;
  const OUTPOST_RADIUS = 115;

  const WORLD_TEMPLATES = [
    {
      name: 'Kaelen-IV',
      kind: 'ice',
      color: '#38E8FF',
      accent: '#F0F6FF',
      radius: 42,
      ringDist: 520,
      angleOffset: 0.4,
      value: 120,
      scanTime: 2.1,
      finding: 'Cryo-silicate geysers & subsurface brine',
    },
    {
      name: 'Aurelia-V',
      kind: 'ringed',
      color: '#FFB84D',
      accent: '#F0F6FF',
      radius: 54,
      ringDist: 720,
      angleOffset: 1.55,
      value: 150,
      scanTime: 2.4,
      finding: 'Helium-3 pockets in golden dust rings',
    },
    {
      name: 'Pyros-IX',
      kind: 'volcanic',
      color: '#FF5C7A',
      accent: '#FFB84D',
      radius: 46,
      ringDist: 920,
      angleOffset: 2.65,
      value: 180,
      scanTime: 2.6,
      finding: 'Obsidian lava tubes with rare iridium',
    },
    {
      name: 'Thalassa-II',
      kind: 'ocean',
      color: '#38E8FF',
      accent: '#151E36',
      radius: 48,
      ringDist: 860,
      angleOffset: 3.75,
      value: 170,
      scanTime: 2.5,
      finding: 'Bioluminescent thermal vents detected',
    },
    {
      name: 'Relay-07',
      kind: 'relay',
      color: '#F0F6FF',
      accent: '#38E8FF',
      radius: 34,
      ringDist: 1120,
      angleOffset: 4.8,
      value: 220,
      scanTime: 2.8,
      finding: 'Ancient navigation beacon core recovered',
    },
    {
      name: 'Vela-Singularity',
      kind: 'singularity',
      color: '#FF5C7A',
      accent: '#38E8FF',
      radius: 50,
      ringDist: 1280,
      angleOffset: 5.75,
      value: 260,
      scanTime: 3.0,
      finding: 'Graviton anomaly harmonic stabilized',
    },
  ];

  // Deterministic PRNG (Mulberry32) so identical seeds produce identical sectors
  function createRng(seed) {
    let a = seed >>> 0;
    return function nextRandom() {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Procedural WebAudio synthesizer (zero external audio files)
  class AudioEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.lastPulse = 0;
    }

    ensureContext() {
      if (this.muted) return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    playTone(freq, duration, type = 'sine', gainVal = 0.08, endFreq = null) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
      }
      gain.gain.setValueAtTime(gainVal, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration);
    }

    playScanTick(progress) {
      const now = performance.now();
      if (now - this.lastPulse < 160) return;
      this.lastPulse = now;
      this.playTone(340 + progress * 440, 0.09, 'triangle', 0.05);
    }

    playDiscovery() {
      this.playTone(523.25, 0.14, 'triangle', 0.09);
      setTimeout(() => this.playTone(659.25, 0.14, 'triangle', 0.09), 90);
      setTimeout(() => this.playTone(783.99, 0.28, 'sine', 0.1), 180);
    }

    playDock() {
      this.playTone(280, 0.15, 'sine', 0.07, 420);
      setTimeout(() => this.playTone(420, 0.2, 'sine', 0.07, 560), 110);
    }

    playBump() {
      this.playTone(130, 0.18, 'sawtooth', 0.08, 48);
    }

    playFail() {
      this.playTone(260, 0.25, 'sawtooth', 0.08, 110);
      setTimeout(() => this.playTone(160, 0.4, 'sawtooth', 0.07, 65), 200);
    }
  }

  // DOM references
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

  const audio = new AudioEngine();
  const params = new URLSearchParams(window.location.search);
  const DEFAULT_SEED = parseInt(params.get('seed') || '42', 10) || 42;

  const keys = Object.create(null);
  const pointer = { down: false, x: 0, y: 0 };

  let state = null;
  let lastTime = 0;

  function buildSector(seed) {
    const rng = createRng(seed);
    const stars = [];
    for (let i = 0; i < 240; i++) {
      stars.push({
        x: (rng() - 0.5) * WORLD_RADIUS * 2.6,
        y: (rng() - 0.5) * WORLD_RADIUS * 2.6,
        size: 0.8 + rng() * 1.9,
        depth: 0.25 + rng() * 0.75,
        phase: rng() * Math.PI * 2,
      });
    }

    const nebulae = [];
    for (let i = 0; i < 9; i++) {
      const ang = rng() * Math.PI * 2;
      const dist = 250 + rng() * 1100;
      nebulae.push({
        x: Math.cos(ang) * dist,
        y: Math.sin(ang) * dist,
        r: 220 + rng() * 240,
        tint: i % 2 === 0 ? 'rgba(56, 232, 255, 0.05)' : 'rgba(255, 92, 122, 0.045)',
      });
    }

    const planets = WORLD_TEMPLATES.map((tpl, idx) => {
      const jitter = (rng() - 0.5) * 0.22;
      const ang = tpl.angleOffset + jitter;
      const dist = tpl.ringDist + (rng() - 0.5) * 70;
      return {
        id: idx,
        name: tpl.name,
        kind: tpl.kind,
        color: tpl.color,
        accent: tpl.accent,
        x: Math.cos(ang) * dist,
        y: Math.sin(ang) * dist,
        radius: tpl.radius,
        scanRadius: tpl.radius + 95,
        value: tpl.value,
        scanTime: tpl.scanTime,
        scanProgress: 0,
        scanned: false,
        banked: false,
        finding: tpl.finding,
        rot: rng() * Math.PI * 2,
      };
    });

    const hazards = [];
    for (let i = 0; i < 24; i++) {
      const ang = rng() * Math.PI * 2;
      const dist = 340 + rng() * (WORLD_RADIUS - 420);
      const hx = Math.cos(ang) * dist;
      const hy = Math.sin(ang) * dist;
      const nearPlanet = planets.some((p) => Math.hypot(p.x - hx, p.y - hy) < p.radius + 110);
      if (nearPlanet) continue;
      hazards.push({
        x: hx,
        y: hy,
        vx: (rng() - 0.5) * 26,
        vy: (rng() - 0.5) * 26,
        r: 12 + rng() * 12,
        rot: rng() * Math.PI * 2,
        vrot: (rng() - 0.5) * 1.4,
      });
    }

    return { stars, nebulae, planets, hazards };
  }

  function createInitialState(seed = DEFAULT_SEED) {
    const sector = buildSector(seed);
    return {
      mode: 'title', // title | playing | win | lose
      seed,
      time: 0,
      elapsed: 0,
      camera: { x: 0, y: 0, shake: 0 },
      ship: {
        x: 0,
        y: 68,
        vx: 0,
        vy: 0,
        angle: -Math.PI / 2,
        fuel: 100,
        maxFuel: 100,
        oxygen: 100,
        maxOxygen: 100,
        thrusting: false,
        scanningPlanetId: null,
        docked: true,
        driftGrace: 0,
      },
      upgrades: {
        thrusters: 1,
        tanks: 1,
        scanner: 1,
      },
      credits: 0,
      cargo: [],
      bankedCount: 0,
      log: [
        'Helios Outpost: SV-09 Astralis systems nominal.',
        'Directive: Scan 6 anomalous worlds and return samples.',
      ],
      particles: [],
      popups: [],
      ...sector,
    };
  }

  function addLog(text) {
    state.log.unshift(text);
    if (state.log.length > 5) state.log.pop();
  }

  function addPopup(x, y, text, color = PALETTE.amber) {
    state.popups.push({ x, y, text, color, life: 1.4, maxLife: 1.4 });
  }

  function spawnParticle(x, y, vx, vy, color, size, life) {
    state.particles.push({ x, y, vx, vy, color, size, life, maxLife: life });
  }

  function getUpgradeCost(key) {
    const base = { thrusters: 120, tanks: 140, scanner: 130 }[key];
    return base * state.upgrades[key];
  }

  function buyUpgrade(key) {
    if (state.mode !== 'playing' || !state.ship.docked) return;
    const lv = state.upgrades[key];
    if (lv >= 4) return;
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
    addLog(`Outpost Upgrade: ${key.toUpperCase()} Lv ${state.upgrades[key]} online.`);
    addPopup(state.ship.x, state.ship.y - 26, `${key.toUpperCase()} LV ${state.upgrades[key]}`, PALETTE.cyan);
    syncDockUI();
  }

  function syncDockUI() {
    const show = state.mode === 'playing' && state.ship.docked;
    dockPanel.classList.toggle('visible', show);
    if (!show) return;
    for (const btn of upgButtons) {
      const key = btn.dataset.upg;
      const lv = state.upgrades[key];
      const cost = getUpgradeCost(key);
      const meta = document.getElementById(`upg-${key}-meta`);
      if (lv >= 4) {
        meta.textContent = `MAX (Lv ${lv})`;
        btn.disabled = true;
      } else {
        meta.textContent = `Lv ${lv} · ${cost} cr`;
        btn.disabled = state.credits < cost;
      }
    }
  }

  function startGame() {
    state = createInitialState(DEFAULT_SEED);
    state.mode = 'playing';
    titleOverlay.classList.remove('visible');
    endOverlay.classList.remove('visible');
    audio.playDock();
    syncDockUI();
  }

  function endGame(won, reason) {
    state.mode = won ? 'win' : 'lose';
    dockPanel.classList.remove('visible');
    endEyebrow.textContent = won ? 'EXPEDITION COMPLETE' : 'SIGNAL LOST';
    endEyebrow.style.color = won ? PALETTE.cyan : PALETTE.coral;
    endTitle.textContent = won ? 'VELA RIFT CHARTED' : 'VESSEL STRANDED';
    endReason.textContent = reason;
    const mins = Math.floor(state.elapsed / 60);
    const secs = Math.floor(state.elapsed % 60).toString().padStart(2, '0');
    endStats.innerHTML = `
      <div class="stat-pill"><span class="label">SAMPLES</span><span class="val">${state.bankedCount}/6</span></div>
      <div class="stat-pill"><span class="label">CREDITS</span><span class="val">${state.credits} cr</span></div>
      <div class="stat-pill"><span class="label">TIME</span><span class="val">${mins}:${secs}</span></div>
    `;
    endOverlay.classList.add('visible');
    if (won) audio.playDiscovery();
    else audio.playFail();
  }

  function updateShip(dt) {
    const ship = state.ship;
    const accel = 260 + (state.upgrades.thrusters - 1) * 65;
    const maxSpeed = 290 + (state.upgrades.thrusters - 1) * 55;
    let ix = 0;
    let iy = 0;

    if (keys.KeyW || keys.ArrowUp) iy -= 1;
    if (keys.KeyS || keys.ArrowDown) iy += 1;
    if (keys.KeyA || keys.ArrowLeft) ix -= 1;
    if (keys.KeyD || keys.ArrowRight) ix += 1;

    if (ix === 0 && iy === 0 && pointer.down) {
      const wx = state.camera.x + (pointer.x - canvas.width / 2);
      const wy = state.camera.y + (pointer.y - canvas.height / 2);
      const dx = wx - ship.x;
      const dy = wy - ship.y;
      const len = Math.hypot(dx, dy);
      if (len > 24) {
        ix = dx / len;
        iy = dy / len;
      }
    }

    const mag = Math.hypot(ix, iy);
    ship.thrusting = false;
    if (mag > 0.01 && ship.fuel > 0) {
      ix /= mag;
      iy /= mag;
      ship.vx += ix * accel * dt;
      ship.vy += iy * accel * dt;
      ship.angle = Math.atan2(iy, ix);
      ship.fuel = Math.max(0, ship.fuel - 6.8 * dt);
      ship.thrusting = true;

      // Thruster exhaust particles
      const backX = ship.x - Math.cos(ship.angle) * 16;
      const backY = ship.y - Math.sin(ship.angle) * 16;
      spawnParticle(
        backX + (Math.random() - 0.5) * 4,
        backY + (Math.random() - 0.5) * 4,
        -Math.cos(ship.angle) * (90 + Math.random() * 60) + ship.vx * 0.25,
        -Math.sin(ship.angle) * (90 + Math.random() * 60) + ship.vy * 0.25,
        Math.random() > 0.35 ? PALETTE.amber : PALETTE.cyan,
        2.5 + Math.random() * 2,
        0.35 + Math.random() * 0.2
      );
    }

    // Gentle space drag & speed cap
    const drag = Math.pow(0.55, dt);
    ship.vx *= drag;
    ship.vy *= drag;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > maxSpeed) {
      ship.vx = (ship.vx / speed) * maxSpeed;
      ship.vy = (ship.vy / speed) * maxSpeed;
    }

    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;

    // Soft sector boundary bounce
    const distFromOrigin = Math.hypot(ship.x, ship.y);
    if (distFromOrigin > WORLD_RADIUS) {
      const nx = ship.x / distFromOrigin;
      const ny = ship.y / distFromOrigin;
      ship.x = nx * WORLD_RADIUS;
      ship.y = ny * WORLD_RADIUS;
      ship.vx -= nx * 120;
      ship.vy -= ny * 120;
    }

    // Outpost docking & refuel/banking
    const wasDocked = ship.docked;
    ship.docked = distFromOrigin < OUTPOST_RADIUS;
    if (ship.docked) {
      ship.fuel = Math.min(ship.maxFuel, ship.fuel + 55 * dt);
      ship.oxygen = Math.min(ship.maxOxygen, ship.oxygen + 55 * dt);
      ship.driftGrace = 0;

      if (state.cargo.length > 0) {
        let earned = 0;
        for (const p of state.cargo) {
          p.banked = true;
          earned += p.value;
          state.bankedCount += 1;
        }
        state.cargo = [];
        state.credits += earned;
        audio.playDiscovery();
        addLog(`Helios Outpost: Banked samples for +${earned} cr (${state.bankedCount}/6).`);
        addPopup(ship.x, ship.y - 32, `+${earned} CR BANKED`, PALETTE.amber);
        if (state.bankedCount >= state.planets.length) {
          endGame(true, 'All 6 Vela Rift anomalies scanned and safely returned to Helios Outpost.');
          return;
        }
      } else if (!wasDocked) {
        audio.playDock();
      }
      syncDockUI();
    } else {
      if (wasDocked) syncDockUI();
      ship.oxygen = Math.max(0, ship.oxygen - 2.35 * dt);
      if (ship.oxygen <= 0) {
        endGame(false, 'Oxygen depleted in deep space before returning to Helios Outpost.');
        return;
      }
      if (ship.fuel <= 0) {
        ship.driftGrace += dt;
        if (speed < 18 && ship.driftGrace > 1.8) {
          endGame(false, 'Fuel exhausted outside Helios Outpost docking range.');
          return;
        }
      }
    }
  }

  function updateScanning(dt) {
    const ship = state.ship;
    const scanBonus = 1 + (state.upgrades.scanner - 1) * 0.35;
    const rangeBonus = (state.upgrades.scanner - 1) * 28;
    const wantScan = Boolean(keys.Space || keys.KeyE);
    ship.scanningPlanetId = null;

    for (const p of state.planets) {
      p.rot += 0.12 * dt;
      if (p.scanned) continue;
      const dist = Math.hypot(p.x - ship.x, p.y - ship.y);
      const effectiveRange = p.scanRadius + rangeBonus;
      if (dist <= effectiveRange && wantScan) {
        ship.scanningPlanetId = p.id;
        p.scanProgress = Math.min(1, p.scanProgress + (dt * scanBonus) / p.scanTime);
        audio.playScanTick(p.scanProgress);

        if (Math.random() < 0.45) {
          const ang = Math.atan2(p.y - ship.y, p.x - ship.x);
          spawnParticle(
            p.x - Math.cos(ang) * p.radius,
            p.y - Math.sin(ang) * p.radius,
            -Math.cos(ang) * 70 + (Math.random() - 0.5) * 30,
            -Math.sin(ang) * 70 + (Math.random() - 0.5) * 30,
            PALETTE.cyan,
            2.2,
            0.4
          );
        }

        if (p.scanProgress >= 1) {
          p.scanned = true;
          state.cargo.push(p);
          state.camera.shake = 7;
          audio.playDiscovery();
          addLog(`${p.name}: ${p.finding}`);
          addPopup(p.x, p.y - p.radius - 18, `SAMPLE +${p.value} CR`, PALETTE.cyan);
        }
      } else if (p.scanProgress > 0) {
        p.scanProgress = Math.max(0, p.scanProgress - dt * 0.25);
      }
    }
  }

  function updateHazardsAndEffects(dt) {
    const ship = state.ship;
    for (const h of state.hazards) {
      h.x += h.vx * dt;
      h.y += h.vy * dt;
      h.rot += h.vrot * dt;
      if (Math.hypot(h.x, h.y) > WORLD_RADIUS - 40) {
        h.vx *= -1;
        h.vy *= -1;
      }
      const dx = ship.x - h.x;
      const dy = ship.y - h.y;
      const dist = Math.hypot(dx, dy);
      const minDist = h.r + 14;
      if (dist < minDist && dist > 0.01 && !ship.docked) {
        const nx = dx / dist;
        const ny = dy / dist;
        ship.x = h.x + nx * minDist;
        ship.y = h.y + ny * minDist;
        ship.vx = nx * 150;
        ship.vy = ny * 150;
        ship.oxygen = Math.max(0, ship.oxygen - 7);
        state.camera.shake = 9;
        audio.playBump();
        addPopup(ship.x, ship.y - 20, '-7 O2 IMPACT', PALETTE.coral);
      }
    }

    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
      if (pt.life <= 0) state.particles.splice(i, 1);
    }

    for (let i = state.popups.length - 1; i >= 0; i--) {
      const pop = state.popups[i];
      pop.y -= 28 * dt;
      pop.life -= dt;
      if (pop.life <= 0) state.popups.splice(i, 1);
    }

    // Smooth camera follow + shake decay
    state.camera.x += (ship.x - state.camera.x) * Math.min(1, dt * 6);
    state.camera.y += (ship.y - state.camera.y) * Math.min(1, dt * 6);
    state.camera.shake = Math.max(0, state.camera.shake - 22 * dt);
  }

  function drawWorld() {
    ctx.fillStyle = PALETTE.void;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const shakeX = (Math.random() - 0.5) * state.camera.shake;
    const shakeY = (Math.random() - 0.5) * state.camera.shake;
    const cx = canvas.width / 2 - state.camera.x + shakeX;
    const cy = canvas.height / 2 - state.camera.y + shakeY;

    // Parallax starfield
    for (const s of state.stars) {
      const sx = ((s.x - state.camera.x * s.depth) % (canvas.width * 1.6) + canvas.width * 1.6) % (canvas.width * 1.6) - canvas.width * 0.3;
      const sy = ((s.y - state.camera.y * s.depth) % (canvas.height * 1.6) + canvas.height * 1.6) % (canvas.height * 1.6) - canvas.height * 0.3;
      const twinkle = 0.45 + 0.55 * Math.sin(state.time * 2.2 + s.phase);
      ctx.fillStyle = `rgba(240, 246, 255, ${(0.25 + twinkle * 0.65).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, s.size, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.save();
    ctx.translate(cx, cy);

    // Subtle sector coordinate grid
    ctx.strokeStyle = 'rgba(56, 232, 255, 0.05)';
    ctx.lineWidth = 1;
    const gridStep = 240;
    const startX = Math.floor((state.camera.x - canvas.width) / gridStep) * gridStep;
    const endX = state.camera.x + canvas.width;
    const startY = Math.floor((state.camera.y - canvas.height) / gridStep) * gridStep;
    const endY = state.camera.y + canvas.height;
    ctx.beginPath();
    for (let x = startX; x <= endX; x += gridStep) {
      ctx.moveTo(x, startY);
      ctx.lineTo(x, endY);
    }
    for (let y = startY; y <= endY; y += gridStep) {
      ctx.moveTo(startX, y);
      ctx.lineTo(endX, y);
    }
    ctx.stroke();

    // Nebula washes
    for (const nb of state.nebulae) {
      const grad = ctx.createRadialGradient(nb.x, nb.y, 10, nb.x, nb.y, nb.r);
      grad.addColorStop(0, nb.tint);
      grad.addColorStop(1, 'rgba(7, 11, 20, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(nb.x, nb.y, nb.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Sector outer boundary ring
    ctx.strokeStyle = 'rgba(255, 92, 122, 0.28)';
    ctx.setLineDash([12, 10]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, WORLD_RADIUS, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    drawOutpost();
    drawPlanets();
    drawHazards();
    drawParticles();
    drawShip();
    drawPopups();

    ctx.restore();
    drawCompassGuides();
    drawHUD();
  }

  function drawOutpost() {
    ctx.save();
    // Docking ring
    ctx.strokeStyle = 'rgba(255, 184, 77, 0.42)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.arc(0, 0, OUTPOST_RADIUS, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Rotating station octagon
    ctx.rotate(state.time * 0.25);
    ctx.fillStyle = PALETTE.nebula;
    ctx.strokeStyle = PALETTE.amber;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const r = i % 2 === 0 ? 34 : 26;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Central beacon core
    ctx.fillStyle = PALETTE.amber;
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = PALETTE.amber;
    ctx.font = '700 12px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('HELIOS OUTPOST', 0, -OUTPOST_RADIUS - 10);
  }

  function drawPlanets() {
    const rangeBonus = (state.upgrades.scanner - 1) * 28;
    for (const p of state.planets) {
      const effectiveRange = p.scanRadius + rangeBonus;
      ctx.save();
      ctx.translate(p.x, p.y);

      // Scan orbit ring
      ctx.strokeStyle = p.scanned ? 'rgba(56, 232, 255, 0.22)' : 'rgba(56, 232, 255, 0.45)';
      ctx.lineWidth = p.scanned ? 1.2 : 1.8;
      ctx.setLineDash(p.scanned ? [4, 6] : [8, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, effectiveRange, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Scan progress arc
      if (p.scanProgress > 0 && !p.scanned) {
        ctx.strokeStyle = PALETTE.cyan;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, effectiveRange, -Math.PI / 2, -Math.PI / 2 + p.scanProgress * Math.PI * 2);
        ctx.stroke();
      }

      // Atmospheric halo
      const halo = ctx.createRadialGradient(0, 0, p.radius * 0.7, 0, 0, p.radius * 1.55);
      halo.addColorStop(0, `${p.color}44`);
      halo.addColorStop(1, 'rgba(7, 11, 20, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius * 1.55, 0, Math.PI * 2);
      ctx.fill();

      // Planet body
      ctx.fillStyle = PALETTE.nebula;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Unique vector surface features by kind
      if (p.kind === 'ringed') {
        ctx.rotate(-0.35);
        ctx.strokeStyle = PALETTE.amber;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.radius * 1.75, p.radius * 0.42, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 'singularity') {
        ctx.fillStyle = PALETTE.void;
        ctx.beginPath();
        ctx.arc(0, 0, p.radius * 0.55, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = PALETTE.cyan;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, p.radius * 0.78, state.time, state.time + Math.PI * 1.4);
        ctx.stroke();
      } else if (p.kind === 'relay') {
        ctx.rotate(p.rot);
        ctx.strokeStyle = PALETTE.cyan;
        ctx.lineWidth = 2;
        ctx.strokeRect(-14, -14, 28, 28);
      } else {
        ctx.fillStyle = `${p.color}44`;
        ctx.beginPath();
        ctx.arc(-p.radius * 0.25, -p.radius * 0.18, p.radius * 0.32, 0, Math.PI * 2);
        ctx.arc(p.radius * 0.28, p.radius * 0.22, p.radius * 0.22, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();

      // Planet label
      ctx.fillStyle = p.scanned ? 'rgba(240, 246, 255, 0.55)' : PALETTE.white;
      ctx.font = '700 12px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      const tag = p.scanned ? `${p.name} [SCANNED]` : `${p.name} · ${p.value} cr`;
      ctx.fillText(tag, p.x, p.y - p.radius - 14);
    }
  }

  function drawHazards() {
    ctx.strokeStyle = 'rgba(240, 246, 255, 0.55)';
    ctx.fillStyle = PALETTE.nebula;
    ctx.lineWidth = 1.6;
    for (const h of state.hazards) {
      ctx.save();
      ctx.translate(h.x, h.y);
      ctx.rotate(h.rot);
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const r = i % 2 === 0 ? h.r : h.r * 0.72;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawParticles() {
    for (const pt of state.particles) {
      const alpha = Math.max(0, pt.life / pt.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawShip() {
    const ship = state.ship;

    // Active scan beam cone
    if (ship.scanningPlanetId !== null) {
      const p = state.planets[ship.scanningPlanetId];
      const ang = Math.atan2(p.y - ship.y, p.x - ship.x);
      ctx.save();
      ctx.fillStyle = 'rgba(56, 232, 255, 0.16)';
      ctx.strokeStyle = PALETTE.cyan;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(ship.x, ship.y);
      ctx.lineTo(p.x + Math.cos(ang + 0.35) * p.radius * 0.4, p.y + Math.sin(ang + 0.35) * p.radius * 0.4);
      ctx.lineTo(p.x + Math.cos(ang - 0.35) * p.radius * 0.4, p.y + Math.sin(ang - 0.35) * p.radius * 0.4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.rotate(ship.angle);

    // Thruster glow
    if (ship.thrusting) {
      ctx.fillStyle = PALETTE.amber;
      ctx.beginPath();
      ctx.moveTo(-14, -5);
      ctx.lineTo(-24 - Math.random() * 8, 0);
      ctx.lineTo(-14, 5);
      ctx.closePath();
      ctx.fill();
    }

    // Main vector hull
    ctx.fillStyle = PALETTE.white;
    ctx.strokeStyle = PALETTE.cyan;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-13, -11);
    ctx.lineTo(-8, 0);
    ctx.lineTo(-13, 11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cyan cockpit
    ctx.fillStyle = PALETTE.cyan;
    ctx.beginPath();
    ctx.ellipse(4, 0, 5, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawPopups() {
    ctx.font = '700 13px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    for (const pop of state.popups) {
      ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
    }
    ctx.globalAlpha = 1;
  }

  function drawCompassGuides() {
    const ship = state.ship;
    const cx = canvas.width / 2;
    const cy = canvas.height / 2;

    // Guide to nearest unscanned planet
    let nearest = null;
    let bestDist = Infinity;
    for (const p of state.planets) {
      if (p.scanned) continue;
      const d = Math.hypot(p.x - ship.x, p.y - ship.y);
      if (d < bestDist) {
        bestDist = d;
        nearest = p;
      }
    }
    if (nearest && bestDist > 160) {
      const ang = Math.atan2(nearest.y - ship.y, nearest.x - ship.x);
      drawArrowMarker(cx + Math.cos(ang) * 76, cy + Math.sin(ang) * 76, ang, PALETTE.cyan);
    }

    // Guide to Helios Outpost when away from base
    const homeDist = Math.hypot(ship.x, ship.y);
    if (homeDist > OUTPOST_RADIUS + 80) {
      const ang = Math.atan2(-ship.y, -ship.x);
      drawArrowMarker(cx + Math.cos(ang) * 60, cy + Math.sin(ang) * 60, ang, PALETTE.amber);
    }
  }

  function drawArrowMarker(x, y, angle, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(8, 0);
    ctx.lineTo(-5, -5);
    ctx.lineTo(-2, 0);
    ctx.lineTo(-5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawHUD() {
    const ship = state.ship;

    // Top-left Telemetry Panel
    ctx.fillStyle = 'rgba(21, 30, 54, 0.86)';
    ctx.strokeStyle = 'rgba(56, 232, 255, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(16, 16, 260, 122, 10);
    ctx.fill();
    ctx.stroke();

    drawBar(30, 34, 230, 12, ship.fuel / ship.maxFuel, ship.fuel < 25 ? PALETTE.coral : PALETTE.amber, `FUEL  ${Math.ceil(ship.fuel)}%`);
    drawBar(30, 68, 230, 12, ship.oxygen / ship.maxOxygen, ship.oxygen < 25 ? PALETTE.coral : PALETTE.cyan, `OXYGEN  ${Math.ceil(ship.oxygen)}%`);

    ctx.font = '700 13px "Segoe UI", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.white;
    ctx.fillText(`CARGO: ${state.cargo.length}   BANKED: ${state.bankedCount}/6`, 30, 106);
    ctx.fillStyle = PALETTE.amber;
    ctx.fillText(`CREDITS: ${state.credits} cr`, 30, 125);
    if (audio.muted) {
      ctx.fillStyle = PALETTE.coral;
      ctx.textAlign = 'right';
      ctx.fillText('AUDIO MUTED', 262, 125);
      ctx.textAlign = 'left';
    }

    // Top-right Mini-Radar
    const rx = canvas.width - 96;
    const ry = 96;
    const rr = 74;
    ctx.fillStyle = 'rgba(21, 30, 54, 0.86)';
    ctx.strokeStyle = 'rgba(56, 232, 255, 0.42)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(rx, ry, rr, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const scale = (rr - 10) / WORLD_RADIUS;
    // Outpost dot
    ctx.fillStyle = PALETTE.amber;
    ctx.fillRect(rx - 3, ry - 3, 6, 6);

    // Planet dots
    for (const p of state.planets) {
      ctx.fillStyle = p.scanned ? 'rgba(240, 246, 255, 0.35)' : p.color;
      ctx.beginPath();
      ctx.arc(rx + p.x * scale, ry + p.y * scale, p.scanned ? 2.5 : 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player dot
    ctx.fillStyle = PALETTE.white;
    ctx.beginPath();
    ctx.arc(rx + ship.x * scale, ry + ship.y * scale, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Bottom-left Discovery Log
    ctx.fillStyle = 'rgba(21, 30, 54, 0.84)';
    ctx.strokeStyle = 'rgba(56, 232, 255, 0.28)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(16, canvas.height - 132, 410, 116, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = PALETTE.cyan;
    ctx.font = '700 11px "Segoe UI", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('DISCOVERY LOG', 28, canvas.height - 112);

    ctx.font = '12px "Segoe UI", sans-serif';
    for (let i = 0; i < Math.min(4, state.log.length); i++) {
      ctx.fillStyle = i === 0 ? PALETTE.white : 'rgba(240, 246, 255, 0.7)';
      ctx.fillText(`• ${state.log[i]}`, 28, canvas.height - 92 + i * 20);
    }

    // Context prompt when near an unscanned planet
    const rangeBonus = (state.upgrades.scanner - 1) * 28;
    const inRange = state.planets.find(
      (p) => !p.scanned && Math.hypot(p.x - ship.x, p.y - ship.y) <= p.scanRadius + rangeBonus
    );
    if (inRange && state.mode === 'playing') {
      ctx.fillStyle = 'rgba(7, 11, 20, 0.8)';
      ctx.strokeStyle = PALETTE.cyan;
      ctx.beginPath();
      ctx.roundRect(canvas.width / 2 - 150, 18, 300, 34, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = PALETTE.cyan;
      ctx.font = '700 13px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`HOLD [SPACE] TO SCAN ${inRange.name.toUpperCase()}`, canvas.width / 2, 40);
    }
  }

  function drawBar(x, y, w, h, ratio, color, label) {
    const clamped = Math.max(0, Math.min(1, ratio));
    ctx.fillStyle = PALETTE.white;
    ctx.font = '700 11px "Segoe UI", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, x, y - 4);
    ctx.fillStyle = 'rgba(7, 11, 20, 0.85)';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w * clamped, h);
    ctx.strokeStyle = 'rgba(240, 246, 255, 0.2)';
    ctx.strokeRect(x, y, w, h);
  }

  // Deterministic screenshot staging hook (?shot=explore|scan|title|complete)
  function applyShotPreset(shot) {
    if (!shot) return;
    if (shot === 'title') {
      state.mode = 'title';
      titleOverlay.classList.add('visible');
      return;
    }
    state.mode = 'playing';
    titleOverlay.classList.remove('visible');
    if (shot === 'explore') {
      const p0 = state.planets[0];
      p0.scanned = true;
      p0.banked = true;
      state.bankedCount = 1;
      state.credits = 120;
      const p1 = state.planets[1];
      state.ship.x = p1.x - 170;
      state.ship.y = p1.y + 70;
      state.ship.angle = Math.atan2(p1.y - state.ship.y, p1.x - state.ship.x);
      state.ship.thrusting = true;
      state.ship.fuel = 74;
      state.ship.oxygen = 81;
      state.ship.docked = false;
      state.camera.x = state.ship.x + 40;
      state.camera.y = state.ship.y - 20;
      addLog('Kaelen-IV: Cryo-silicate geysers & subsurface brine');
      addLog('Helios Outpost: Banked samples for +120 cr (1/6).');
      addLog('Approaching Aurelia-V orbital scan perimeter.');
    } else if (shot === 'scan') {
      const p1 = state.planets[1];
      state.planets[0].scanned = true;
      state.planets[0].banked = true;
      state.bankedCount = 1;
      state.credits = 120;
      state.ship.x = p1.x - 95;
      state.ship.y = p1.y + 38;
      state.ship.angle = Math.atan2(p1.y - state.ship.y, p1.x - state.ship.x);
      state.ship.scanningPlanetId = p1.id;
      p1.scanProgress = 0.68;
      state.ship.fuel = 66;
      state.ship.oxygen = 72;
      state.ship.docked = false;
      state.camera.x = (state.ship.x + p1.x) / 2;
      state.camera.y = (state.ship.y + p1.y) / 2;
      addLog('Kaelen-IV: Cryo-silicate geysers & subsurface brine');
      addLog('Scanning Aurelia-V: Ring spectrum locked (68%).');
    } else if (shot === 'complete') {
      state.bankedCount = 6;
      state.credits = 1100;
      state.elapsed = 148;
      for (const p of state.planets) {
        p.scanned = true;
        p.banked = true;
      }
      endGame(true, 'All 6 Vela Rift anomalies scanned and safely returned to Helios Outpost.');
    }
  }

  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000 || 0.016);
    lastTime = now;
    state.time += dt;

    if (state.mode === 'playing') {
      state.elapsed += dt;
      updateShip(dt);
      if (state.mode === 'playing') {
        updateScanning(dt);
        updateHazardsAndEffects(dt);
      }
    }

    drawWorld();
    requestAnimationFrame(loop);
  }

  // Input listeners
  window.addEventListener('keydown', (e) => {
    keys[e.code] = true;
    if (e.code === 'Space' && state.mode === 'title') {
      e.preventDefault();
      startGame();
      return;
    }
    if (e.code === 'KeyR' && state.mode !== 'title') {
      startGame();
      return;
    }
    if (e.code === 'KeyM') {
      audio.muted = !audio.muted;
      addLog(audio.muted ? 'Audio muted.' : 'Audio enabled.');
      return;
    }
    if (state.mode === 'playing' && state.ship.docked) {
      if (e.code === 'Digit1') buyUpgrade('thrusters');
      if (e.code === 'Digit2') buyUpgrade('tanks');
      if (e.code === 'Digit3') buyUpgrade('scanner');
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

  btnLaunch.addEventListener('click', startGame);
  btnRestart.addEventListener('click', startGame);
  for (const btn of upgButtons) {
    btn.addEventListener('click', () => buyUpgrade(btn.dataset.upg));
  }

  // Initialize
  state = createInitialState(DEFAULT_SEED);
  applyShotPreset(params.get('shot'));
  requestAnimationFrame(loop);
})();
