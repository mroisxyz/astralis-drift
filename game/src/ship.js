// Kepler Nocturne V3 — Ship inertial flight, RCS lateral puffs, derelict salvage, gravity assist, solar scoop

function createShip(outpost) {
  return {
    x: outpost.x + 30,
    y: outpost.y + 44,
    vx: 0,
    vy: 0,
    angle: -0.9,
    prevAngle: -0.9,
    fuel: 100,
    maxFuel: 100,
    oxygen: 100,
    maxOxygen: 100,
    heat: 0,
    thrusting: false,
    rcsSide: 0, // -1 left bank, 1 right bank, 0 neutral
    scooping: false,
    docked: true,
    nearBuoy: false,
    scanningPlanetId: null,
    driftGrace: 0,
    buoysLeft: 1,
    trail: [],
  };
}

function deployRelayBuoy(state) {
  const ship = state.ship;
  if (state.mode !== 'playing' || state.viewMode !== 'space' || ship.docked || ship.buoysLeft <= 0) {
    return false;
  }
  ship.buoysLeft -= 1;
  const label = `RELAY-${state.buoys.length + 1}`;
  state.buoys.push({ x: ship.x, y: ship.y, pulse: 0, label });
  spawnShockwave(state, ship.x, ship.y, PALETTE.amber, 125);
  addLog(state, `Deployed ${label}: remote Fuel/O2 tether & flare shelter active.`, 'relic');
  addPopup(state, ship.x, ship.y - 30, `${label} DEPLOYED`, PALETTE.amber);
  state.audio.playDock();
  return true;
}

function findLandablePlanet(state) {
  const ship = state.ship;
  for (const p of state.planets) {
    const dist = Math.hypot(p.x - ship.x, p.y - ship.y);
    if (dist <= p.landRadius) return p;
  }
  return null;
}

function spawnRcsPuff(state, ship, side) {
  const rng = state.rng;
  const perp = ship.angle + side * (Math.PI / 2);
  const px = ship.x + Math.cos(ship.angle) * 10 + Math.cos(perp) * 14;
  const py = ship.y + Math.sin(ship.angle) * 10 + Math.sin(perp) * 14;
  spawnParticle(
    state,
    px,
    py,
    Math.cos(perp) * (75 + rng() * 55) + ship.vx * 0.25,
    Math.sin(perp) * (75 + rng() * 55) + ship.vy * 0.25,
    rng() > 0.35 ? '#E6FAFF' : PALETTE.cyan,
    2.2 + rng() * 1.8,
    0.28 + rng() * 0.16
  );
}

function updateShipPhysics(state, keys, pointer, canvas, dt) {
  const ship = state.ship;
  const rng = state.rng;
  const cfg = WORLD_CONFIG;
  const accel = (275 + (state.upgrades.thrusters - 1) * 62) * (state.relics.slipstream ? 1.15 : 1);
  const maxSpeed = (305 + (state.upgrades.thrusters - 1) * 56) * (state.relics.slipstream ? 1.25 : 1);
  const fuelBurn = state.relics.fuel_injector ? 4.9 : 6.3;
  const o2Drain = state.relics.cryo_scrubber ? 1.55 : 2.05;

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
    if (len > 28) {
      ix = dx / len;
      iy = dy / len;
    }
  }

  ship.prevAngle = ship.angle;
  ship.rcsSide = 0;
  const mag = Math.hypot(ix, iy);
  ship.thrusting = false;

  if (mag > 0.01 && ship.fuel > 0) {
    ix /= mag;
    iy /= mag;
    ship.vx += ix * accel * dt;
    ship.vy += iy * accel * dt;
    const targetAng = Math.atan2(iy, ix);
    let diff = targetAng - ship.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    ship.angle += diff * Math.min(1, dt * 10);

    if (Math.abs(diff) > 0.14) {
      ship.rcsSide = diff > 0 ? -1 : 1;
      spawnRcsPuff(state, ship, ship.rcsSide);
    }

    ship.fuel = Math.max(0, ship.fuel - fuelBurn * dt);
    ship.thrusting = true;

    const tailX = ship.x - Math.cos(ship.angle) * 24;
    const tailY = ship.y - Math.sin(ship.angle) * 24;
    spawnParticle(
      state,
      tailX + (rng() - 0.5) * 6,
      tailY + (rng() - 0.5) * 6,
      -Math.cos(ship.angle) * (110 + rng() * 75) + ship.vx * 0.25,
      -Math.sin(ship.angle) * (110 + rng() * 75) + ship.vy * 0.25,
      rng() > 0.32 ? PALETTE.amber : PALETTE.cyan,
      2.6 + rng() * 2.4,
      0.4 + rng() * 0.24
    );
  }

  // Planetary & singularity gravity assist (slingshot)
  for (const p of state.planets) {
    const dx = p.x - ship.x;
    const dy = p.y - ship.y;
    const dist = Math.hypot(dx, dy);
    if (dist > p.radius + 18 && dist < p.radius + 250) {
      const pull = (p.gravity / (dist * dist)) * dt;
      ship.vx += (dx / dist) * pull;
      ship.vy += (dy / dist) * pull;
    }
    if (dist < p.radius + 18 && dist > 0.01) {
      const nx = -dx / dist;
      const ny = -dy / dist;
      ship.x = p.x + nx * (p.radius + 18);
      ship.y = p.y + ny * (p.radius + 18);
      ship.vx = nx * 92;
      ship.vy = ny * 92;
    }
  }

  // Space drag & speed cap
  const drag = Math.pow(0.64, dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > maxSpeed) {
    ship.vx = (ship.vx / speed) * maxSpeed;
    ship.vy = (ship.vy / speed) * maxSpeed;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // Record curved luminous ion-drift ribbon trail
  if (speed > 14) {
    ship.trail.push({ x: ship.x, y: ship.y, thrusting: ship.thrusting });
    if (ship.trail.length > 52) ship.trail.shift();
  } else if (ship.trail.length > 0 && rng() < 0.28) {
    ship.trail.shift();
  }

  // Derelict wreck salvage on close flyby
  for (const d of state.derelicts) {
    if (d.salvaged) continue;
    if (Math.hypot(ship.x - d.x, ship.y - d.y) < 58) {
      d.salvaged = true;
      ship.fuel = Math.min(ship.maxFuel, ship.fuel + d.fuelReward);
      state.credits += d.credits;
      spawnShockwave(state, d.x, d.y, PALETTE.amber, 95);
      addLog(state, `Salvaged ${d.name}: +${d.fuelReward} Fuel & +${d.credits} cr.`, 'bank');
      addPopup(state, d.x, d.y - 24, `+${d.fuelReward} FUEL · +${d.credits} CR`, PALETTE.amber);
      state.audio.playDock();
    }
  }

  // Solar corona scoop & star boundary
  const starDist = Math.hypot(ship.x, ship.y);
  ship.scooping = false;
  if (starDist < cfg.starRadius + 20 && starDist > 0.01) {
    const nx = ship.x / starDist;
    const ny = ship.y / starDist;
    ship.x = nx * (cfg.starRadius + 20);
    ship.y = ny * (cfg.starRadius + 20);
    ship.vx = nx * 165;
    ship.vy = ny * 165;
    ship.heat = Math.min(100, ship.heat + 28);
    state.camera.shake = 10;
    state.audio.playBump();
  } else if (starDist < cfg.solarScoopRadius) {
    ship.scooping = true;
    const scoopRate = state.relics.heat_shield ? 35 : 24;
    const heatRate = state.relics.heat_shield ? 11 : 19;
    ship.fuel = Math.min(ship.maxFuel, ship.fuel + scoopRate * dt);
    ship.heat = Math.min(100, ship.heat + heatRate * dt);
    if (ship.heat >= 100) {
      triggerEnd(state, false, 'Hull overheated inside Kepler Prime solar corona.');
      return;
    }
  } else {
    ship.heat = Math.max(0, ship.heat - 18 * dt);
  }

  // Sector boundary soft bounce
  if (starDist > cfg.sectorRadius) {
    const nx = ship.x / starDist;
    const ny = ship.y / starDist;
    ship.x = nx * cfg.sectorRadius;
    ship.y = ny * cfg.sectorRadius;
    ship.vx -= nx * 135;
    ship.vy -= ny * 135;
  }

  // 3D asteroid collisions
  for (const a of state.asteroids) {
    const dx = ship.x - a.x;
    const dy = ship.y - a.y;
    const dist = Math.hypot(dx, dy);
    const minDist = a.r + 18;
    if (dist < minDist && dist > 0.01 && !ship.docked) {
      const nx = dx / dist;
      const ny = dy / dist;
      ship.x = a.x + nx * minDist;
      ship.y = a.y + ny * minDist;
      ship.vx = nx * 150;
      ship.vy = ny * 150;
      ship.oxygen = Math.max(0, ship.oxygen - 6);
      state.camera.shake = 8;
      state.audio.playBump();
      addPopup(state, ship.x, ship.y - 24, '-6 O2 IMPACT', PALETTE.coral);
    }
  }

  // Outpost & Relay Buoy docking/refuel
  const outpostDist = Math.hypot(ship.x - state.outpost.x, ship.y - state.outpost.y);
  const wasDocked = ship.docked;
  ship.docked = outpostDist < cfg.outpostDockRadius;
  ship.nearBuoy = state.buoys.some((b) => Math.hypot(ship.x - b.x, ship.y - b.y) < cfg.buoyRefuelRadius);

  if (ship.docked) {
    ship.fuel = Math.min(ship.maxFuel, ship.fuel + 60 * dt);
    ship.oxygen = Math.min(ship.maxOxygen, ship.oxygen + 60 * dt);
    ship.heat = Math.max(0, ship.heat - 42 * dt);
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
      state.audio.playDiscovery();
      spawnShockwave(state, state.outpost.x, state.outpost.y, PALETTE.amber, 175);
      addLog(state, `Solace Station: Banked exo-samples (+${earned} cr, ${state.bankedCount}/6).`, 'bank');
      addPopup(state, ship.x, ship.y - 38, `+${earned} CR BANKED`, PALETTE.amber);
      if (state.bankedCount >= state.planets.length) {
        triggerEnd(state, true, 'All 6 Kepler Rift worlds charted and safely banked at Solace Station.');
        return;
      }
    } else if (!wasDocked) {
      state.audio.playDock();
    }
    syncDockUI(state);
  } else {
    if (wasDocked) syncDockUI(state);
    if (ship.nearBuoy) {
      ship.fuel = Math.min(ship.maxFuel, ship.fuel + 32 * dt);
      ship.oxygen = Math.min(ship.maxOxygen, ship.oxygen + 38 * dt);
      ship.heat = Math.max(0, ship.heat - 24 * dt);
      ship.driftGrace = 0;
    } else {
      ship.oxygen = Math.max(0, ship.oxygen - o2Drain * dt);
      if (ship.oxygen <= 0) {
        triggerEnd(state, false, 'Oxygen exhausted in deep space before reaching Solace Station.');
        return;
      }
      if (ship.fuel <= 0) {
        ship.driftGrace += dt;
        if (speed < 18 && ship.driftGrace > 1.8) {
          triggerEnd(state, false, 'Fuel depleted outside docking & relay range.');
          return;
        }
      }
    }
  }
}
