// Kepler Nocturne V4 — Star system generation, 2x 3D asteroids, derelicts, comets, and Jump Gate

function createWorld(seed, sectorId = 0) {
  const rng = createRng(seed);
  const cfg = WORLD_CONFIG;
  const sec = SECTORS[sectorId] || SECTORS[0];
  const nebulaBackdrop = bakeNebulaBackdrop(seed, 320, 180);

  const starTints = ['#F4F8FF', '#C4E4FF', '#FFE6B0', '#FFC8D6', '#A6F4E8'];
  const stars = [];
  for (let i = 0; i < 400; i++) {
    stars.push({
      x: (rng() - 0.5) * cfg.sectorRadius * 2.8,
      y: (rng() - 0.5) * cfg.sectorRadius * 2.8,
      size: 0.7 + rng() * 2.0,
      depth: 0.18 + rng() * 0.78,
      phase: rng() * Math.PI * 2,
      tint: starTints[Math.floor(rng() * starTints.length)],
      crossFlare: i < 26,
    });
  }

  const dust = [];
  for (let i = 0; i < 150; i++) {
    dust.push({
      x: (rng() - 0.5) * cfg.sectorRadius * 2.3,
      y: (rng() - 0.5) * cfg.sectorRadius * 2.3,
      size: 1.0 + rng() * 1.8,
      alpha: 0.18 + rng() * 0.32,
      tint: i % 3 === 0 ? '#FFB648' : '#5BE7FF',
    });
  }

  const filCols = ['rgba(28, 212, 184, 0.22)', 'rgba(91, 231, 255, 0.18)', 'rgba(168, 123, 255, 0.2)', 'rgba(255, 132, 72, 0.16)'];
  const nebulae = [];
  for (let i = 0; i < 22; i++) {
    const a = rng() * Math.PI * 2;
    const d = 260 + rng() * (cfg.sectorRadius - 200);
    nebulae.push({ x: Math.cos(a) * d, y: Math.sin(a) * d, r: 240 + rng() * 340, color: filCols[i % filCols.length] });
  }

  const outpost = {
    name: 'Solace Station',
    x: Math.cos(1.18) * cfg.outpostOrbit,
    y: Math.sin(1.18) * cfg.outpostOrbit,
    radius: cfg.outpostDockRadius,
  };

  const count = sectorId === 0 ? WORLDS.length : sec.worldCount;
  const planets = WORLDS.slice(0, count).map((tpl, idx) => {
    const angle = tpl.angle + sectorId * 0.65 + (rng() - 0.5) * 0.08;
    const orbit = tpl.orbit + (rng() - 0.5) * 28;
    const x = Math.cos(angle) * orbit;
    const y = Math.sin(angle) * orbit;
    const moons = [];
    for (let m = 0; m < tpl.moonCount; m++) {
      moons.push({
        dist: tpl.radius + 36 + m * 26, angle: rng() * Math.PI * 2,
        speed: (0.42 - m * 0.14) * (m % 2 === 0 ? 1 : -1),
        radius: 5.5 + m * 2.5, color: m === 0 ? '#DCEBFF' : '#F6CA8E',
      });
    }
    const planet = {
      ...tpl,
      name: sec.worldNames[idx] || tpl.name,
      x, y,
      scanRadius: tpl.radius + 125,
      landRadius: tpl.radius + 145,
      scanProgress: 0, scanned: false, surfaceCleared: false, banked: false,
      moons, sprite: null,
    };
    planet.sprite = bakePlanetSprite(planet, seed + idx * 19);
    return planet;
  });

  const asteroidSprites = [];
  for (let v = 0; v < 6; v++) asteroidSprites.push(bakeAsteroidSprite(13 + v * 3, seed + 400 + v * 53));

  const asteroids = [];
  for (let i = 0; i < 80; i++) {
    const a = rng() * Math.PI * 2;
    const d = i < 56 ? 960 + (rng() - 0.5) * 320 : 520 + rng() * (cfg.sectorRadius - 620);
    const ax = Math.cos(a) * d;
    const ay = Math.sin(a) * d;
    if (Math.hypot(ax - outpost.x, ay - outpost.y) < 175 || planets.some((p) => Math.hypot(ax - p.x, ay - p.y) < p.radius + 115)) continue;
    const v = Math.floor(rng() * asteroidSprites.length);
    asteroids.push({
      x: ax, y: ay, vx: (rng() - 0.5) * 20, vy: (rng() - 0.5) * 20,
      r: 12 + v * 2.8, rot: rng() * Math.PI * 2, vrot: (rng() - 0.5) * 0.9, sprite: asteroidSprites[v],
    });
  }

  const derelictSpecs = [
    { name: 'WRECK-ARGO', orbit: 1020, angle: -0.78, fuelReward: 25, credits: 65 },
    { name: 'WRECK-LYRA', orbit: 740, angle: 0.42, fuelReward: 25, credits: 60 },
    { name: 'WRECK-VEX', orbit: 1580, angle: -1.42, fuelReward: 30, credits: 95 },
    { name: 'WRECK-SOL', orbit: 1320, angle: 3.12, fuelReward: 30, credits: 85 },
  ];
  const derelicts = derelictSpecs.map((d, idx) => ({
    ...d, x: Math.cos(d.angle) * d.orbit, y: Math.sin(d.angle) * d.orbit, rot: idx * 1.1 + 0.4, salvaged: false,
  }));

  const comets = [
    { x: 960, y: -760, vx: -52, vy: 28, r: 7 },
    { x: -1240, y: 680, vx: 44, vy: -34, r: 6 },
    { x: 480, y: 1290, vx: -38, vy: -42, r: 6.5 },
  ];

  return {
    star: { name: sec.starName, x: 0, y: 0, radius: cfg.starRadius },
    nebulaBackdrop,
    outpost,
    jumpGate: createJumpGate(sectorId),
    stars, dust, nebulae, planets, asteroids, derelicts, comets,
    buoys: [],
  };
}

function updateWorldObjects(state, dt) {
  for (const p of state.planets) {
    for (const m of p.moons) m.angle += m.speed * dt;
  }
  const limit = WORLD_CONFIG.sectorRadius - 60;
  for (const a of state.asteroids) {
    a.x += a.vx * dt; a.y += a.vy * dt; a.rot += a.vrot * dt;
    if (Math.hypot(a.x, a.y) > limit) { a.vx *= -1; a.vy *= -1; }
  }
  for (const c of state.comets) {
    c.x += c.vx * dt; c.y += c.vy * dt;
    if (Math.hypot(c.x, c.y) > WORLD_CONFIG.sectorRadius + 180) { c.x *= -0.92; c.y *= -0.92; }
  }
}

function findNearestUnscannedWorld(state) {
  let nearest = null;
  let bestDist = Infinity;
  for (const p of state.planets) {
    if (p.scanned) continue;
    const d = Math.hypot(p.x - state.ship.x, p.y - state.ship.y);
    if (d < bestDist) { bestDist = d; nearest = p; }
  }
  return nearest;
}
