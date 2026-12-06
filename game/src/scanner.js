// Kepler Nocturne V4 — Orbital scanner, shockwaves, Relic unlocks, Codex updates, and specimen log

function addLog(state, text, kind = 'info', icon = null) {
  const iconMap = { relic: 'relic', discovery: 'crystal', warning: 'warning', bank: 'station', info: 'biosphere' };
  state.log.unshift({ text, kind, icon: icon || iconMap[kind] || 'crystal' });
  if (state.log.length > 5) state.log.pop();
}

function addPopup(state, x, y, text, color) {
  state.popups.push({ x, y, text, color: color || PALETTE.amber, life: 1.7, maxLife: 1.7 });
}

function spawnParticle(state, x, y, vx, vy, color, size, life) {
  state.particles.push({ x, y, vx, vy, color, size, life, maxLife: life });
}

function spawnShockwave(state, x, y, color, maxRadius) {
  state.shockwaves.push({ x, y, color, radius: 14, maxRadius, life: 1.0, maxLife: 1.0 });
}

function applyRelicBonus(state, planet) {
  const relic = planet.relic;
  if (!relic || state.relics[relic.id]) return;
  state.relics[relic.id] = true;
  if (relic.id === 'relay_core') state.ship.buoysLeft += 2;
  state.activeRelicBanner = { world: planet.name, name: relic.name, effect: relic.effect, timer: 6.0 };
  addLog(state, `RELIC [${relic.name}]: ${relic.effect}`, 'relic', 'relic');
}

function updateScanner(state, keys, dt) {
  const ship = state.ship;
  const rng = state.rng;
  const scanRate = (1 + (state.upgrades.scanner - 1) * 0.35) * (state.relics.deep_optics ? 1.3 : 1.0);
  const rangeBonus = (state.upgrades.scanner - 1) * 32 + (state.relics.deep_optics ? 55 : 0);
  const wantScan = Boolean(keys.Space || keys.KeyE);
  ship.scanningPlanetId = null;

  for (const p of state.planets) {
    if (p.scanned) continue;
    const dist = Math.hypot(p.x - ship.x, p.y - ship.y);
    if (dist <= p.scanRadius + rangeBonus && wantScan) {
      ship.scanningPlanetId = p.id;
      p.scanProgress = Math.min(1, p.scanProgress + (dt * scanRate) / p.scanTime);
      state.audio.playScanTick(p.scanProgress, state.time);
      if (rng() < 0.6) {
        const ang = Math.atan2(p.y - ship.y, p.x - ship.x);
        spawnParticle(state, p.x - Math.cos(ang) * p.radius, p.y - Math.sin(ang) * p.radius, -Math.cos(ang) * 78 + (rng() - 0.5) * 36, -Math.sin(ang) * 78 + (rng() - 0.5) * 36, PALETTE.cyan, 2.5, 0.48);
      }
      if (p.scanProgress >= 1) {
        p.scanned = true;
        state.cargo.push(p);
        state.camera.shake = 8;
        state.audio.playDiscovery();
        spawnShockwave(state, p.x, p.y, PALETTE.cyan, p.radius + 180);
        const ic = p.kind === 'singularity' ? 'singularity' : p.kind === 'volcanic' ? 'thermal' : 'biosphere';
        recordCodexEntry(state, `world:${state.sectorId}:${p.id}`, p.name, p.finding, ic);
        addLog(state, `${p.name}: ${p.finding}`, 'discovery', ic);
        addPopup(state, p.x, p.y - p.radius - 22, `SAMPLE +${p.value} CR`, PALETTE.cyan);
        applyRelicBonus(state, p);
      }
    } else if (p.scanProgress > 0) {
      p.scanProgress = Math.max(0, p.scanProgress - dt * 0.22);
    }
  }
}

function updateEffects(state, dt) {
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const pt = state.particles[i];
    pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.life -= dt;
    if (pt.life <= 0) state.particles.splice(i, 1);
  }
  for (let i = state.popups.length - 1; i >= 0; i--) {
    const pop = state.popups[i];
    pop.y -= 26 * dt; pop.life -= dt;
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
}
