// Kepler Nocturne V3 — Star system generation, 3D asteroid belt, derelicts, comets, and dust

function createWorld(seed) {
  const rng = createRng(seed);
  const cfg = WORLD_CONFIG;

  // Baked volumetric nebula backdrop (zero dead black space)
  const nebulaBackdrop = bakeNebulaBackdrop(seed, 320, 180);

  // Multi-tint parallax starfield
  const starTints = ['#F4F8FF', '#C4E4FF', '#FFE6B0', '#FFC8D6', '#A6F4E8'];
  const stars = [];
  for (let i = 0; i < 420; i++) {
    stars.push({
      x: (rng() - 0.5) * cfg.sectorRadius * 2.8,
      y: (rng() - 0.5) * cfg.sectorRadius * 2.8,
      size: 0.7 + rng() * 2.1,
      depth: 0.18 + rng() * 0.78,
      phase: rng() * Math.PI * 2,
      tint: starTints[Math.floor(rng() * starTints.length)],
      crossFlare: i < 28,
    });
  }

  // Drifting cosmic dust motes (gives strong sensation of velocity & drift)
  const dust = [];
  for (let i = 0; i < 160; i++) {
    dust.push({
      x: (rng() - 0.5) * cfg.sectorRadius * 2.3,
      y: (rng() - 0.5) * cfg.sectorRadius * 2.3,
      size: 1.0 + rng() * 1.8,
      alpha: 0.18 + rng() * 0.32,
      tint: i % 3 === 0 ? '#FFB648' : '#4CE8FF',
    });
  }

  // Local high-visibility nebula filaments anchored near planets & belts
  const filamentColors = [
    'rgba(28, 212, 184, 0.22)',
    'rgba(76, 232, 255, 0.18)',
    'rgba(168, 123, 255, 0.20)',
    'rgba(255, 132, 72, 0.16)',
  ];
  const nebulae = [];
  for (let i = 0; i < 24; i++) {
    const ang = rng() * Math.PI * 2;
    const dist = 260 + rng() * (cfg.sectorRadius - 200);
    nebulae.push({
      x: Math.cos(ang) * dist,
      y: Math.sin(ang) * dist,
      r: 240 + rng() * 340,
      color: filamentColors[i % filamentColors.length],
    });
  }

  // Home Outpost (Solace Station) orbiting safely outside Kepler Prime's solar corona
  const outpostAngle = 1.18;
  const outpost = {
    name: 'Solace Station',
    x: Math.cos(outpostAngle) * cfg.outpostOrbit,
    y: Math.sin(outpostAngle) * cfg.outpostOrbit,
    radius: cfg.outpostDockRadius,
  };

  // 6 distinct procedural 3D-shaded worlds with orbiting moons
  const planets = WORLDS.map((tpl) => {
    const angle = tpl.angle + (rng() - 0.5) * 0.08;
    const orbit = tpl.orbit + (rng() - 0.5) * 28;
    const x = Math.cos(angle) * orbit;
    const y = Math.sin(angle) * orbit;
    const moons = [];
    for (let m = 0; m < tpl.moonCount; m++) {
      moons.push({
        dist: tpl.radius + 36 + m * 26,
        angle: rng() * Math.PI * 2,
        speed: (0.42 - m * 0.14) * (m % 2 === 0 ? 1 : -1),
        radius: 5.5 + m * 2.5,
        color: m === 0 ? '#DCEBFF' : '#F6CA8E',
      });
    }
    const planet = {
      ...tpl,
      x,
      y,
      scanRadius: tpl.radius + 125,
      landRadius: tpl.radius + 145,
      scanProgress: 0,
      scanned: false,
      surfaceCleared: false,
      banked: false,
      moons,
      sprite: null,
    };
    planet.sprite = bakePlanetSprite(planet, seed);
    return planet;
  });

  // Pre-bake 6 rocky 3D asteroid sprite variants for fast rendering
  const asteroidSprites = [];
  for (let v = 0; v < 6; v++) {
    asteroidSprites.push(bakeAsteroidSprite(13 + v * 3, seed + 400 + v * 53));
  }

  // Dense 3D-shaded asteroid belts (concentrated in Temperate Belt & near Vespera-VI)
  const asteroids = [];
  for (let i = 0; i < 82; i++) {
    const inBelt = i < 58;
    const ang = rng() * Math.PI * 2;
    const dist = inBelt ? 960 + (rng() - 0.5) * 320 : 520 + rng() * (cfg.sectorRadius - 620);
    const ax = Math.cos(ang) * dist;
    const ay = Math.sin(ang) * dist;
    const blocked =
      Math.hypot(ax - outpost.x, ay - outpost.y) < 175 ||
      planets.some((p) => Math.hypot(ax - p.x, ay - p.y) < p.radius + 115);
    if (blocked) continue;
    const variant = Math.floor(rng() * asteroidSprites.length);
    const rad = 12 + variant * 2.8;
    asteroids.push({
      x: ax,
      y: ay,
      vx: (rng() - 0.5) * 20,
      vy: (rng() - 0.5) * 20,
      r: rad,
      rot: rng() * Math.PI * 2,
      vrot: (rng() - 0.5) * 0.9,
      sprite: asteroidSprites[variant],
    });
  }

  // Blinking derelict ship wrecks / salvage beacons
  const derelictSpecs = [
    { name: 'WRECK-ARGO', orbit: 1020, angle: -0.78, fuelReward: 25, credits: 65 },
    { name: 'WRECK-LYRA', orbit: 740, angle: 0.42, fuelReward: 25, credits: 60 },
    { name: 'WRECK-VEX', orbit: 1580, angle: -1.42, fuelReward: 30, credits: 95 },
    { name: 'WRECK-SOL', orbit: 1320, angle: 3.12, fuelReward: 30, credits: 85 },
  ];
  const derelicts = derelictSpecs.map((d, idx) => ({
    ...d,
    x: Math.cos(d.angle) * d.orbit,
    y: Math.sin(d.angle) * d.orbit,
    rot: idx * 1.1 + 0.4,
    salvaged: false,
  }));

  // Streaking comets with luminous ice-blue dust tails
  const comets = [
    { x: 960, y: -760, vx: -52, vy: 28, r: 7, phase: 0.4 },
    { x: -1240, y: 680, vx: 44, vy: -34, r: 6, phase: 2.1 },
    { x: 480, y: 1290, vx: -38, vy: -42, r: 6.5, phase: 4.3 },
  ];

  return {
    star: { name: 'Kepler Prime', x: 0, y: 0, radius: cfg.starRadius },
    nebulaBackdrop,
    outpost,
    stars,
    dust,
    nebulae,
    planets,
    asteroids,
    derelicts,
    comets,
    buoys: [],
  };
}

function updateWorldObjects(state, dt) {
  for (const p of state.planets) {
    for (const m of p.moons) {
      m.angle += m.speed * dt;
    }
  }
  const limit = WORLD_CONFIG.sectorRadius - 60;
  for (const a of state.asteroids) {
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.rot += a.vrot * dt;
    if (Math.hypot(a.x, a.y) > limit) {
      a.vx *= -1;
      a.vy *= -1;
    }
  }
  for (const c of state.comets) {
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    if (Math.hypot(c.x, c.y) > WORLD_CONFIG.sectorRadius + 180) {
      c.x = -c.x * 0.92;
      c.y = -c.y * 0.92;
    }
  }
}

function findNearestUnscannedWorld(state) {
  let nearest = null;
  let bestDist = Infinity;
  for (const p of state.planets) {
    if (p.scanned) continue;
    const d = Math.hypot(p.x - state.ship.x, p.y - state.ship.y);
    if (d < bestDist) {
      bestDist = d;
      nearest = p;
    }
  }
  return nearest;
}
