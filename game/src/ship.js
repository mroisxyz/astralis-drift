// Kepler Nocturne — Ship inertial flight, gravity assist, solar scoop, drift trail, and relay buoys
window.KN = window.KN || {};

KN.createShip = function createShip(outpost) {
  return {
    x: outpost.x + 28,
    y: outpost.y + 42,
    vx: 0,
    vy: 0,
    angle: -0.9,
    fuel: 100,
    maxFuel: 100,
    oxygen: 100,
    maxOxygen: 100,
    heat: 0,
    thrusting: false,
    scooping: false,
    docked: true,
    nearBuoy: false,
    scanningPlanetId: null,
    driftGrace: 0,
    buoysLeft: 1,
    trail: [],
  };
};

// Estimate safe flight radius remaining on current fuel (visualized as Point-of-No-Return arc)
KN.computeFuelRange = function computeFuelRange(state) {
  const ship = state.ship;
  const fuelBurn = state.relics.fuel_injector ? 4.9 : 6.3;
  const topSpeed = (290 + (state.upgrades.thrusters - 1) * 55) * (state.relics.slipstream ? 1.25 : 1);
  return Math.max(80, (ship.fuel / fuelBurn) * topSpeed * 0.62);
};

KN.deployRelayBuoy = function deployRelayBuoy(state) {
  const ship = state.ship;
  if (state.mode !== 'playing' || ship.docked || ship.buoysLeft <= 0) return false;
  ship.buoysLeft -= 1;
  state.buoys.push({
    x: ship.x,
    y: ship.y,
    pulse: 0,
    label: `RELAY-${state.buoys.length + 1}`,
  });
  KN.spawnShockwave(state, ship.x, ship.y, KN.PALETTE.amber, 110);
  KN.addLog(state, `Deployed ${state.buoys[state.buoys.length - 1].label}: remote Fuel/O2 tether active.`, 'relic');
  KN.addPopup(state, ship.x, ship.y - 26, 'RELAY BUOY DEPLOYED', KN.PALETTE.amber);
  state.audio.playDock();
  return true;
};

KN.updateShipPhysics = function updateShipPhysics(state, keys, pointer, canvas, dt) {
  const ship = state.ship;
  const cfg = KN.WORLD_CONFIG;
  const accel = (265 + (state.upgrades.thrusters - 1) * 62) * (state.relics.slipstream ? 1.15 : 1);
  const maxSpeed = (295 + (state.upgrades.thrusters - 1) * 55) * (state.relics.slipstream ? 1.25 : 1);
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
    if (len > 26) {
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
    ship.fuel = Math.max(0, ship.fuel - fuelBurn * dt);
    ship.thrusting = true;

    const tailX = ship.x - Math.cos(ship.angle) * 18;
    const tailY = ship.y - Math.sin(ship.angle) * 18;
    KN.spawnParticle(
      state,
      tailX + (Math.random() - 0.5) * 5,
      tailY + (Math.random() - 0.5) * 5,
      -Math.cos(ship.angle) * (100 + Math.random() * 70) + ship.vx * 0.25,
      -Math.sin(ship.angle) * (100 + Math.random() * 70) + ship.vy * 0.25,
      Math.random() > 0.35 ? KN.PALETTE.amber : KN.PALETTE.cyan,
      2.4 + Math.random() * 2.2,
      0.38 + Math.random() * 0.22
    );
  }

  // Gentle planetary & singularity gravity assist (slingshot)
  for (const p of state.planets) {
    const dx = p.x - ship.x;
    const dy = p.y - ship.y;
    const dist = Math.hypot(dx, dy);
    if (dist > p.radius + 16 && dist < p.radius + 230) {
      const pull = (p.gravity / (dist * dist)) * dt;
      ship.vx += (dx / dist) * pull;
      ship.vy += (dy / dist) * pull;
    }
    if (dist < p.radius + 14 && dist > 0.01) {
      const nx = -dx / dist;
      const ny = -dy / dist;
      ship.x = p.x + nx * (p.radius + 14);
      ship.y = p.y + ny * (p.radius + 14);
      ship.vx = nx * 90;
      ship.vy = ny * 90;
    }
  }

  // Space drag & speed cap
  const drag = Math.pow(0.62, dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > maxSpeed) {
    ship.vx = (ship.vx / speed) * maxSpeed;
    ship.vy = (ship.vy / speed) * maxSpeed;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // Record curved ion-drift ribbon trail
  if (speed > 14) {
    ship.trail.push({ x: ship.x, y: ship.y, thrusting: ship.thrusting });
    if (ship.trail.length > 44) ship.trail.shift();
  } else if (ship.trail.length > 0 && Math.random() < 0.3) {
    ship.trail.shift();
  }

  // Solar corona scoop & star boundary
  const starDist = Math.hypot(ship.x, ship.y);
  ship.scooping = false;
  if (starDist < cfg.starRadius + 18 && starDist > 0.01) {
    const nx = ship.x / starDist;
    const ny = ship.y / starDist;
    ship.x = nx * (cfg.starRadius + 18);
    ship.y = ny * (cfg.starRadius + 18);
    ship.vx = nx * 160;
    ship.vy = ny * 160;
    ship.heat = Math.min(100, ship.heat + 28);
    state.camera.shake = 10;
    state.audio.playBump();
  } else if (starDist < cfg.solarScoopRadius) {
    ship.scooping = true;
    const scoopRate = state.relics.heat_shield ? 34 : 23;
    const heatRate = state.relics.heat_shield ? 11 : 19;
    ship.fuel = Math.min(ship.maxFuel, ship.fuel + scoopRate * dt);
    ship.heat = Math.min(100, ship.heat + heatRate * dt);
    if (ship.heat >= 100) {
      KN.triggerEnd(state, false, 'Hull overheated inside Kepler Prime solar corona.');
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
    ship.vx -= nx * 130;
    ship.vy -= ny * 130;
  }

  // Asteroid collisions
  for (const a of state.asteroids) {
    const dx = ship.x - a.x;
    const dy = ship.y - a.y;
    const dist = Math.hypot(dx, dy);
    const minDist = a.r + 14;
    if (dist < minDist && dist > 0.01 && !ship.docked) {
      const nx = dx / dist;
      const ny = dy / dist;
      ship.x = a.x + nx * minDist;
      ship.y = a.y + ny * minDist;
      ship.vx = nx * 145;
      ship.vy = ny * 145;
      ship.oxygen = Math.max(0, ship.oxygen - 6);
      state.camera.shake = 8;
      state.audio.playBump();
      KN.addPopup(state, ship.x, ship.y - 20, '-6 O2 IMPACT', KN.PALETTE.coral);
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
    ship.heat = Math.max(0, ship.heat - 40 * dt);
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
      KN.spawnShockwave(state, state.outpost.x, state.outpost.y, KN.PALETTE.amber, 160);
      KN.addLog(state, `Solace Station: Banked exo-samples (+${earned} cr, ${state.bankedCount}/6).`, 'bank');
      KN.addPopup(state, ship.x, ship.y - 34, `+${earned} CR BANKED`, KN.PALETTE.amber);
      if (state.bankedCount >= state.planets.length) {
        KN.triggerEnd(state, true, 'All 6 Kepler Rift worlds charted and safely banked at Solace Station.');
        return;
      }
    } else if (!wasDocked) {
      state.audio.playDock();
    }
    KN.syncDockUI(state);
  } else {
    if (wasDocked) KN.syncDockUI(state);
    if (ship.nearBuoy) {
      ship.fuel = Math.min(ship.maxFuel, ship.fuel + 30 * dt);
      ship.oxygen = Math.min(ship.maxOxygen, ship.oxygen + 36 * dt);
      ship.driftGrace = 0;
    } else {
      ship.oxygen = Math.max(0, ship.oxygen - o2Drain * dt);
      if (ship.oxygen <= 0) {
        KN.triggerEnd(state, false, 'Oxygen exhausted in deep space before reaching Solace Station.');
        return;
      }
      if (ship.fuel <= 0) {
        ship.driftGrace += dt;
        if (speed < 18 && ship.driftGrace > 1.8) {
          KN.triggerEnd(state, false, 'Fuel depleted outside docking & relay range.');
          return;
        }
      }
    }
  }
};
