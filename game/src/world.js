// Kepler Nocturne — Star system generation, moons, asteroids, and relay buoys
window.KN = window.KN || {};

KN.createWorld = function createWorld(seed) {
  const rng = KN.createRng(seed);
  const cfg = KN.WORLD_CONFIG;

  // Multi-tint parallax starfield
  const starTints = ['#F2F7FF', '#CBE7FF', '#FFE7BA', '#FFD2DC'];
  const stars = [];
  for (let i = 0; i < 320; i++) {
    stars.push({
      x: (rng() - 0.5) * cfg.sectorRadius * 2.8,
      y: (rng() - 0.5) * cfg.sectorRadius * 2.8,
      size: 0.7 + rng() * 1.9,
      depth: 0.2 + rng() * 0.75,
      phase: rng() * Math.PI * 2,
      tint: starTints[Math.floor(rng() * starTints.length)],
    });
  }

  // Layered volumetric nebula washes
  const nebulaColors = [
    'rgba(27, 184, 166, 0.09)',
    'rgba(76, 232, 255, 0.075)',
    'rgba(155, 123, 255, 0.085)',
    'rgba(255, 120, 92, 0.06)',
  ];
  const nebulae = [];
  for (let i = 0; i < 16; i++) {
    const ang = rng() * Math.PI * 2;
    const dist = 320 + rng() * (cfg.sectorRadius - 250);
    nebulae.push({
      x: Math.cos(ang) * dist,
      y: Math.sin(ang) * dist,
      r: 260 + rng() * 340,
      color: nebulaColors[i % nebulaColors.length],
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

  // 6 distinct procedural worlds with baked 3D-shaded sprites & orbiting moons
  const planets = KN.WORLDS.map((tpl) => {
    const angle = tpl.angle + (rng() - 0.5) * 0.1;
    const orbit = tpl.orbit + (rng() - 0.5) * 35;
    const x = Math.cos(angle) * orbit;
    const y = Math.sin(angle) * orbit;
    const moons = [];
    for (let m = 0; m < tpl.moonCount; m++) {
      moons.push({
        dist: tpl.radius + 32 + m * 24,
        angle: rng() * Math.PI * 2,
        speed: (0.45 - m * 0.14) * (m % 2 === 0 ? 1 : -1),
        radius: 5 + m * 2.5,
        color: m === 0 ? '#D8E7FA' : '#F3C78B',
      });
    }
    const planet = {
      ...tpl,
      x,
      y,
      scanRadius: tpl.radius + 115,
      scanProgress: 0,
      scanned: false,
      banked: false,
      moons,
      sprite: null,
    };
    planet.sprite = KN.bakePlanetSprite(planet, seed);
    return planet;
  });

  // Asteroid belt rocks distributed between mid and outer zones
  const asteroids = [];
  for (let i = 0; i < 42; i++) {
    const ang = rng() * Math.PI * 2;
    const dist = 560 + rng() * (cfg.sectorRadius - 680);
    const ax = Math.cos(ang) * dist;
    const ay = Math.sin(ang) * dist;
    const blocked =
      Math.hypot(ax - outpost.x, ay - outpost.y) < 170 ||
      planets.some((p) => Math.hypot(ax - p.x, ay - p.y) < p.radius + 140);
    if (blocked) continue;
    const vertices = [];
    const sides = 7;
    const rad = 11 + rng() * 14;
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * Math.PI * 2;
      const r = rad * (0.72 + rng() * 0.36);
      vertices.push({ x: Math.cos(a) * r, y: Math.sin(a) * r });
    }
    asteroids.push({
      x: ax,
      y: ay,
      vx: (rng() - 0.5) * 22,
      vy: (rng() - 0.5) * 22,
      r: rad,
      rot: rng() * Math.PI * 2,
      vrot: (rng() - 0.5) * 1.1,
      vertices,
    });
  }

  return {
    star: { name: 'Kepler Prime', x: 0, y: 0, radius: cfg.starRadius },
    outpost,
    stars,
    nebulae,
    planets,
    asteroids,
    buoys: [],
  };
};

KN.updateWorldObjects = function updateWorldObjects(state, dt) {
  for (const p of state.planets) {
    for (const m of p.moons) {
      m.angle += m.speed * dt;
    }
  }
  const limit = KN.WORLD_CONFIG.sectorRadius - 60;
  for (const a of state.asteroids) {
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.rot += a.vrot * dt;
    if (Math.hypot(a.x, a.y) > limit) {
      a.vx *= -1;
      a.vy *= -1;
    }
  }
};
