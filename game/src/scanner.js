// Kepler Nocturne — Planetary scanner, shockwaves, relic unlocks, and discovery log
window.KN = window.KN || {};

KN.addLog = function addLog(state, text, kind = 'info') {
  state.log.unshift({ text, kind });
  if (state.log.length > 5) state.log.pop();
};

KN.addPopup = function addPopup(state, x, y, text, color) {
  state.popups.push({ x, y, text, color: color || KN.PALETTE.amber, life: 1.7, maxLife: 1.7 });
};

KN.spawnParticle = function spawnParticle(state, x, y, vx, vy, color, size, life) {
  state.particles.push({ x, y, vx, vy, color, size, life, maxLife: life });
};

KN.spawnShockwave = function spawnShockwave(state, x, y, color, maxRadius) {
  state.shockwaves.push({ x, y, color, radius: 14, maxRadius, life: 1.0, maxLife: 1.0 });
};

KN.applyRelicBonus = function applyRelicBonus(state, planet) {
  const relic = planet.relic;
  if (!relic || state.relics[relic.id]) return;
  state.relics[relic.id] = true;
  if (relic.id === 'relay_core') {
    state.ship.buoysLeft += 2;
  }
  state.activeRelicBanner = {
    world: planet.name,
    name: relic.name,
    effect: relic.effect,
    timer: 5.5,
  };
  KN.addLog(state, `RELIC [${relic.name}]: ${relic.effect}`, 'relic');
};

KN.updateScanner = function updateScanner(state, keys, dt) {
  const ship = state.ship;
  const opticsSpeed = state.relics.deep_optics ? 1.3 : 1.0;
  const opticsRange = state.relics.deep_optics ? 55 : 0;
  const scanRate = (1 + (state.upgrades.scanner - 1) * 0.35) * opticsSpeed;
  const rangeBonus = (state.upgrades.scanner - 1) * 32 + opticsRange;
  const wantScan = Boolean(keys.Space || keys.KeyE);

  ship.scanningPlanetId = null;

  for (const p of state.planets) {
    if (p.scanned) continue;
    const dist = Math.hypot(p.x - ship.x, p.y - ship.y);
    const effectiveRange = p.scanRadius + rangeBonus;
    if (dist <= effectiveRange && wantScan) {
      ship.scanningPlanetId = p.id;
      p.scanProgress = Math.min(1, p.scanProgress + (dt * scanRate) / p.scanTime);
      state.audio.playScanTick(p.scanProgress);

      if (Math.random() < 0.55) {
        const ang = Math.atan2(p.y - ship.y, p.x - ship.x);
        KN.spawnParticle(
          state,
          p.x - Math.cos(ang) * p.radius,
          p.y - Math.sin(ang) * p.radius,
          -Math.cos(ang) * 75 + (Math.random() - 0.5) * 32,
          -Math.sin(ang) * 75 + (Math.random() - 0.5) * 32,
          KN.PALETTE.cyan,
          2.3,
          0.45
        );
      }

      if (p.scanProgress >= 1) {
        p.scanned = true;
        state.cargo.push(p);
        state.camera.shake = 8;
        state.audio.playDiscovery();
        KN.spawnShockwave(state, p.x, p.y, KN.PALETTE.cyan, p.radius + 170);
        KN.addLog(state, `${p.name}: ${p.finding}`, 'discovery');
        KN.addPopup(state, p.x, p.y - p.radius - 20, `SAMPLE +${p.value} CR`, KN.PALETTE.cyan);
        KN.applyRelicBonus(state, p);
      }
    } else if (p.scanProgress > 0) {
      p.scanProgress = Math.max(0, p.scanProgress - dt * 0.22);
    }
  }
};

KN.updateEffects = function updateEffects(state, dt) {
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const pt = state.particles[i];
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.life -= dt;
    if (pt.life <= 0) state.particles.splice(i, 1);
  }
  for (let i = state.popups.length - 1; i >= 0; i--) {
    const pop = state.popups[i];
    pop.y -= 26 * dt;
    pop.life -= dt;
    if (pop.life <= 0) state.popups.splice(i, 1);
  }
  for (let i = state.shockwaves.length - 1; i >= 0; i--) {
    const sw = state.shockwaves[i];
    sw.life -= dt;
    sw.radius += (sw.maxRadius - sw.radius) * Math.min(1, dt * 4.5);
    if (sw.life <= 0) state.shockwaves.splice(i, 1);
  }
  if (state.activeRelicBanner) {
    state.activeRelicBanner.timer -= dt;
    if (state.activeRelicBanner.timer <= 0) state.activeRelicBanner = null;
  }

  state.camera.x += (state.ship.x - state.camera.x) * Math.min(1, dt * 5.5);
  state.camera.y += (state.ship.y - state.camera.y) * Math.min(1, dt * 5.5);
  state.camera.shake = Math.max(0, state.camera.shake - 22 * dt);
};
