// Kepler Nocturne V3 — Dual-scale 2.5D planetary landing & Surface Rover exploration

function sampleTerrainHeight(surface, x) {
  const s = surface.terrainSeed;
  const base = 515;
  const h1 = Math.sin(x * 0.0055 + s) * 46;
  const h2 = Math.sin(x * 0.0135 + s * 2.1) * 22;
  const h3 = Math.cos(x * 0.028 + s * 0.7) * 9;
  // Flatten landing pad zone on the left around x = 180
  const padDist = Math.abs(x - 180);
  const padBlend = Math.min(1, Math.max(0, (padDist - 65) / 110));
  return base + (h1 + h2 + h3) * padBlend;
}

function createSurfaceMission(planet, seed) {
  const rng = createRng(seed + planet.id * 173 + 99);
  const biome = SURFACE_BIOMES[planet.kind] || SURFACE_BIOMES.ocean;
  const terrainSeed = rng() * 12;

  const surface = {
    planet,
    biome,
    terrainSeed,
    width: 1280,
    padX: 180,
    rover: {
      x: 245,
      y: 0,
      vx: 0,
      vy: 0,
      facing: 1,
      grounded: true,
      thrusting: false,
      pitch: 0,
      scanningSiteId: null,
      wheelSpin: 0,
    },
    sites: [],
    skyStars: [],
    spires: [],
    particles: [],
  };

  surface.rover.y = sampleTerrainHeight(surface, surface.rover.x) - 18;

  for (let i = 0; i < 95; i++) {
    surface.skyStars.push({
      x: rng() * 1280,
      y: rng() * 340,
      r: 0.7 + rng() * 1.6,
      alpha: 0.35 + rng() * 0.65,
    });
  }

  for (let i = 0; i < 14; i++) {
    const sx = 80 + i * 92 + (rng() - 0.5) * 35;
    surface.spires.push({
      x: sx,
      h: 35 + rng() * 68,
      w: 14 + rng() * 20,
      lean: (rng() - 0.5) * 16,
    });
  }

  const siteConfigs = [
    { id: 0, x: 520, kind: 'sample', label: 'EXO-CRYSTAL CLUSTER', value: 65, isRelic: false },
    { id: 1, x: 845, kind: 'relic', label: `${planet.relic.name} CORE`, value: planet.value, isRelic: true },
    { id: 2, x: 1110, kind: 'sample', label: 'THERMAL BIO-VENT', value: 75, isRelic: false },
  ];

  surface.sites = siteConfigs.map((cfg) => ({
    ...cfg,
    y: sampleTerrainHeight(surface, cfg.x),
    progress: cfg.isRelic && planet.scanned ? 1 : 0,
    collected: cfg.isRelic && planet.scanned,
  }));

  return surface;
}

function updateSurfaceRover(state, keys, dt) {
  const surface = state.surface;
  if (!surface) return;
  const rover = surface.rover;
  const rng = state.rng;
  const ship = state.ship;

  // Oxygen slowly ticks on alien surface
  const o2Drain = state.relics.cryo_scrubber ? 0.95 : 1.35;
  ship.oxygen = Math.max(0, ship.oxygen - o2Drain * dt);
  if (ship.oxygen <= 0) {
    triggerEnd(state, false, `Oxygen depleted during surface expedition on ${surface.planet.name}.`);
    return;
  }

  const driveSpeed = 235;
  let moveDir = 0;
  if (keys.KeyA || keys.ArrowLeft) moveDir -= 1;
  if (keys.KeyD || keys.ArrowRight) moveDir += 1;

  if (moveDir !== 0) {
    rover.vx += moveDir * 720 * dt;
    rover.facing = moveDir;
    rover.wheelSpin += moveDir * 9 * dt;
    if (rover.grounded && rng() < 0.65) {
      surface.particles.push({
        x: rover.x - moveDir * 20,
        y: rover.y + 15,
        vx: -moveDir * (40 + rng() * 55),
        vy: -22 - rng() * 35,
        color: surface.biome.groundTop,
        size: 2.5 + rng() * 2.5,
        life: 0.45,
        maxLife: 0.45,
      });
    }
  } else {
    rover.vx *= Math.pow(0.08, dt);
  }
  rover.vx = Math.max(-driveSpeed, Math.min(driveSpeed, rover.vx));

  // Vertical thruster hop (W / ArrowUp)
  rover.thrusting = false;
  if ((keys.KeyW || keys.ArrowUp) && ship.fuel > 0) {
    rover.vy -= 540 * dt;
    rover.grounded = false;
    rover.thrusting = true;
    ship.fuel = Math.max(0, ship.fuel - 3.2 * dt);
    if (rng() < 0.8) {
      surface.particles.push({
        x: rover.x + (rng() - 0.5) * 14,
        y: rover.y + 14,
        vx: (rng() - 0.5) * 40,
        vy: 85 + rng() * 65,
        color: PALETTE.amber,
        size: 2.8 + rng() * 2,
        life: 0.32,
        maxLife: 0.32,
      });
    }
  }

  // Alien gravity & terrain heightmap contact
  rover.vy += 310 * dt;
  rover.x = Math.max(70, Math.min(surface.width - 70, rover.x + rover.vx * dt));
  rover.y += rover.vy * dt;

  const groundY = sampleTerrainHeight(surface, rover.x) - 18;
  const slope = (sampleTerrainHeight(surface, rover.x + 12) - sampleTerrainHeight(surface, rover.x - 12)) / 24;
  if (rover.y >= groundY) {
    rover.y = groundY;
    rover.vy = 0;
    rover.grounded = true;
    rover.pitch = Math.atan(slope);
  } else {
    rover.grounded = false;
    rover.pitch *= Math.pow(0.25, dt);
  }

  // Cyan extraction/scanning laser into nearby surface site
  const wantScan = Boolean(keys.Space || keys.KeyE);
  rover.scanningSiteId = null;

  for (const site of surface.sites) {
    if (site.collected) continue;
    const dist = Math.hypot(site.x - rover.x, site.y - rover.y);
    if (dist < 185 && wantScan) {
      rover.scanningSiteId = site.id;
      rover.facing = site.x >= rover.x ? 1 : -1;
      const speedMult = state.relics.deep_optics ? 1.3 : 1.0;
      site.progress = Math.min(1, site.progress + (dt * speedMult) / 1.8);
      state.audio.playScanTick(site.progress, state.time);

      if (rng() < 0.7) {
        surface.particles.push({
          x: site.x + (rng() - 0.5) * 18,
          y: site.y - 16 + (rng() - 0.5) * 16,
          vx: (rng() - 0.5) * 90,
          vy: -45 - rng() * 70,
          color: surface.biome.crystalColor,
          size: 2.2 + rng() * 2,
          life: 0.5,
          maxLife: 0.5,
        });
      }

      if (site.progress >= 1) {
        site.collected = true;
        state.audio.playDiscovery();
        state.camera.shake = 7;
        if (site.isRelic) {
          const p = surface.planet;
          if (!p.scanned) {
            p.scanned = true;
            p.scanProgress = 1;
            state.cargo.push(p);
          }
          p.surfaceCleared = true;
          addLog(state, `${p.name} Surface: ${p.finding}`, 'discovery');
          applyRelicBonus(state, p);
        } else {
          state.credits += site.value;
          ship.oxygen = Math.min(ship.maxOxygen, ship.oxygen + 16);
          addLog(state, `${surface.planet.name}: Extracted ${site.label} (+${site.value} cr, +16 O2).`, 'discovery');
        }
      }
    }
  }

  // Update surface particles
  for (let i = surface.particles.length - 1; i >= 0; i--) {
    const pt = surface.particles[i];
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.life -= dt;
    if (pt.life <= 0) surface.particles.splice(i, 1);
  }
}

function renderSurfaceMission(ctx, canvas, state) {
  const surface = state.surface;
  if (!surface) return;
  const w = canvas.width;
  const h = canvas.height;
  const biome = surface.biome;
  const planet = surface.planet;
  const rover = surface.rover;

  // 1. Atmospheric gradient alien sky
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.78);
  sky.addColorStop(0, biome.skyTop);
  sky.addColorStop(0.55, biome.skyMid);
  sky.addColorStop(1, biome.skyHorizon);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Stars visible in upper atmosphere
  for (const s of surface.skyStars) {
    ctx.globalAlpha = s.alpha * 0.8;
    ctx.fillStyle = PALETTE.white;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Giant banded ringed gas giant & moon looming majestically on the horizon!
  ctx.save();
  const gx = w * 0.65;
  const gy = 252;
  const gr = 104;
  const gHalo = ctx.createRadialGradient(gx, gy, gr * 0.65, gx, gy, gr * 1.9);
  gHalo.addColorStop(0, `${biome.glowColor}55`);
  gHalo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gHalo;
  ctx.beginPath();
  ctx.arc(gx, gy, gr * 1.9, 0, Math.PI * 2);
  ctx.fill();

  // Back horizon rings (twin translucent bands)
  ctx.translate(gx, gy);
  ctx.rotate(-0.26);
  ctx.strokeStyle = 'rgba(255, 224, 165, 0.44)';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.ellipse(0, 0, gr * 2.25, gr * 0.42, 0, Math.PI, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(197, 134, 75, 0.38)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(0, 0, gr * 1.88, gr * 0.35, 0, Math.PI, Math.PI * 2);
  ctx.stroke();

  // Banded gas giant sphere using Vespera-VI's 3D sprite when available
  const ringedSprite = state.planets[2] && state.planets[2].sprite;
  if (ringedSprite) {
    ctx.rotate(0.26);
    ctx.drawImage(ringedSprite, -gr, -gr, gr * 2, gr * 2);
    ctx.rotate(-0.26);
  } else {
    const gasGrad = ctx.createRadialGradient(-36, -34, 18, 0, 0, gr);
    gasGrad.addColorStop(0, '#FFE4AA');
    gasGrad.addColorStop(0.55, '#B67747');
    gasGrad.addColorStop(1, '#1A1328');
    ctx.fillStyle = gasGrad;
    ctx.beginPath();
    ctx.arc(0, 0, gr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Front horizon rings passing over sphere
  ctx.strokeStyle = 'rgba(255, 224, 165, 0.62)';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.ellipse(0, 0, gr * 2.25, gr * 0.42, 0, 0, Math.PI);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(197, 134, 75, 0.45)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(0, 0, gr * 1.88, gr * 0.35, 0, 0, Math.PI);
  ctx.stroke();
  ctx.restore();

  // Crescent alien moon in upper-left sky
  ctx.save();
  const mx = w * 0.42;
  const my = 152;
  const moonGrad = ctx.createRadialGradient(mx - 10, my - 10, 4, mx, my, 28);
  moonGrad.addColorStop(0, '#F4F8FF');
  moonGrad.addColorStop(0.7, '#8ACCEB');
  moonGrad.addColorStop(1, biome.skyMid);
  ctx.fillStyle = moonGrad;
  ctx.beginPath();
  ctx.arc(mx, my, 28, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 2. Far jagged mountain range silhouette
  ctx.fillStyle = biome.farHill;
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w; x += 24) {
    const my2 = 395 + Math.sin(x * 0.006 + surface.terrainSeed) * 44 + Math.cos(x * 0.017) * 18;
    ctx.lineTo(x, my2);
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();

  // 3. Mid-ground ridges & alien spires / ruins
  ctx.fillStyle = biome.midHill;
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w; x += 18) {
    const my3 = 448 + Math.sin(x * 0.0085 + surface.terrainSeed * 1.7) * 32 + Math.cos(x * 0.022) * 12;
    ctx.lineTo(x, my3);
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();

  for (const sp of surface.spires) {
    const base = 468 + Math.sin(sp.x * 0.0085 + surface.terrainSeed * 1.7) * 26;
    ctx.fillStyle = biome.midHill;
    ctx.beginPath();
    ctx.moveTo(sp.x - sp.w * 0.5, base + 20);
    ctx.lineTo(sp.x + sp.lean, base - sp.h);
    ctx.lineTo(sp.x + sp.w * 0.5, base + 20);
    ctx.closePath();
    ctx.fill();
  }

  // 4. Foreground drivable alien terrain with glowing rim & strata
  const groundGrad = ctx.createLinearGradient(0, 455, 0, h);
  groundGrad.addColorStop(0, biome.groundTop);
  groundGrad.addColorStop(0.42, biome.midHill);
  groundGrad.addColorStop(1, biome.groundDeep);
  ctx.fillStyle = groundGrad;
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w; x += 10) {
    ctx.lineTo(x, sampleTerrainHeight(surface, x));
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();

  // Luminous terrain rim highlight
  ctx.strokeStyle = biome.glowColor;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  for (let x = 0; x <= w; x += 10) {
    const ty = sampleTerrainHeight(surface, x);
    if (x === 0) ctx.moveTo(x, ty);
    else ctx.lineTo(x, ty);
  }
  ctx.stroke();

  // Subsurface geological strata lines & bioluminescent alien flora/reefs along hills
  ctx.strokeStyle = 'rgba(244, 248, 255, 0.08)';
  ctx.lineWidth = 1.4;
  for (const offset of [28, 62, 102]) {
    ctx.beginPath();
    for (let x = 0; x <= w; x += 16) {
      const ty = sampleTerrainHeight(surface, x) + offset + Math.sin(x * 0.014 + offset) * 6;
      if (x === 0) ctx.moveTo(x, ty);
      else ctx.lineTo(x, ty);
    }
    ctx.stroke();
  }

  // Bioluminescent alien flora stalks & rising atmospheric geyser wisps
  const floraSpots = [345, 392, 625, 650, 965, 995, 1185];
  for (let i = 0; i < floraSpots.length; i++) {
    const fx = floraSpots[i];
    const fy = sampleTerrainHeight(surface, fx);
    const stalkH = 18 + (i % 3) * 10;
    ctx.strokeStyle = biome.glowColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.quadraticCurveTo(fx + (i % 2 === 0 ? 7 : -7), fy - stalkH * 0.5, fx + (i % 2 === 0 ? 3 : -4), fy - stalkH);
    ctx.stroke();
    ctx.fillStyle = biome.crystalColor;
    ctx.beginPath();
    ctx.arc(fx + (i % 2 === 0 ? 3 : -4), fy - stalkH, 3.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // 5. Detailed 4-Leg Orbital Lander Shuttle on the left landing pad
  const padY = sampleTerrainHeight(surface, surface.padX);
  ctx.save();
  ctx.translate(surface.padX, padY);
  // Landing pad base + amber guide lights
  ctx.fillStyle = '#172740';
  ctx.strokeStyle = PALETTE.amber;
  ctx.lineWidth = 2;
  ctx.fillRect(-58, -4, 116, 10);
  ctx.strokeRect(-58, -4, 116, 10);

  // Articulated landing struts
  ctx.strokeStyle = '#9FB7D6';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-22, -22);
  ctx.lineTo(-42, -4);
  ctx.moveTo(22, -22);
  ctx.lineTo(42, -4);
  ctx.moveTo(-12, -20);
  ctx.lineTo(-22, -4);
  ctx.moveTo(12, -20);
  ctx.lineTo(22, -4);
  ctx.stroke();

  // Golden descent engine bell & multi-hull crew cabin
  ctx.fillStyle = PALETTE.amber;
  ctx.fillRect(-14, -22, 28, 12);
  ctx.fillStyle = '#E4EEFA';
  ctx.strokeStyle = PALETTE.cyan;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(0, -76);
  ctx.lineTo(18, -54);
  ctx.lineTo(28, -22);
  ctx.lineTo(-28, -22);
  ctx.lineTo(-18, -54);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Dark hull trim, cyan viewport, and top beacon mast
  ctx.fillStyle = '#1D3250';
  ctx.fillRect(-14, -48, 28, 18);
  ctx.fillStyle = PALETTE.cyan;
  ctx.beginPath();
  ctx.roundRect(-10, -45, 20, 10, 4);
  ctx.fill();
  ctx.strokeStyle = PALETTE.white;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -76);
  ctx.lineTo(0, -88);
  ctx.stroke();
  ctx.fillStyle = PALETTE.amber;
  ctx.beginPath();
  ctx.arc(0, -89, 3.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = PALETTE.amber;
  ctx.font = '700 12px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('KSV-04 LANDER · [L] ORBIT', 0, -98);
  ctx.restore();

  // 6. Bioluminescent Exo-Sample Crystals & Ancient Relic Core
  for (const site of surface.sites) {
    ctx.save();
    ctx.translate(site.x, site.y);

    // Aura glow around formation
    const aura = ctx.createRadialGradient(0, -24, 6, 0, -24, site.isRelic ? 72 : 48);
    aura.addColorStop(0, site.collected ? 'rgba(28, 212, 184, 0.25)' : `${biome.crystalColor}99`);
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, -24, site.isRelic ? 72 : 48, 0, Math.PI * 2);
    ctx.fill();

    // Multi-shard crystalline / relic geometry
    const shardColor = site.collected ? '#4E7D8C' : biome.crystalColor;
    ctx.fillStyle = shardColor;
    ctx.strokeStyle = PALETTE.white;
    ctx.lineWidth = 1.6;
    const shards = site.isRelic
      ? [[-22, 0, -14, -44, -4, 0], [-8, 0, 0, -64, 10, 0], [8, 0, 20, -48, 26, 0]]
      : [[-16, 0, -9, -32, -1, 0], [-2, 0, 4, -42, 11, 0], [8, 0, 17, -28, 20, 0]];
    for (const sh of shards) {
      ctx.beginPath();
      ctx.moveTo(sh[0], sh[1]);
      ctx.lineTo(sh[2], sh[3]);
      ctx.lineTo(sh[4], sh[5]);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Floating Relic Core ring if Relic site
    if (site.isRelic) {
      ctx.strokeStyle = site.collected ? PALETTE.teal : PALETTE.amber;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, -34, 24, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Scan progress ring above formation
    if (site.progress > 0 && !site.collected) {
      ctx.strokeStyle = PALETTE.cyan;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, -36, 36, -Math.PI / 2, -Math.PI / 2 + site.progress * Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = site.collected ? '#96E8DB' : PALETTE.white;
    ctx.font = '700 12px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    const tag = site.collected ? `${site.label} [EXTRACTED]` : `${site.label} · ${site.value} cr`;
    ctx.fillText(tag, 0, -76);
    ctx.restore();
  }

  // 7. Surface Particles (dust & extraction sparks)
  for (const pt of surface.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // 8. Surface Rover (*NR-04 Strider*) + High-Contrast Cyan Extraction Beam
  if (rover.scanningSiteId !== null) {
    const site = surface.sites[rover.scanningSiteId];
    const emitX = rover.x + rover.facing * 24;
    const emitY = rover.y - 10;
    const grad = ctx.createLinearGradient(emitX, emitY, site.x, site.y - 28);
    grad.addColorStop(0, 'rgba(76, 232, 255, 0.85)');
    grad.addColorStop(1, 'rgba(76, 232, 255, 0.22)');

    ctx.save();
    ctx.fillStyle = grad;
    ctx.strokeStyle = PALETTE.cyan;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(emitX, emitY);
    ctx.lineTo(site.x, site.y - 48);
    ctx.lineTo(site.x, site.y - 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Bright laser core ray
    ctx.strokeStyle = PALETTE.white;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(emitX, emitY);
    ctx.lineTo(site.x, site.y - 28);
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(rover.x, rover.y - 5);
  ctx.rotate(rover.pitch);
  ctx.scale(rover.facing * 1.32, 1.32);

  // Directional headlamp beam
  const lamp = ctx.createLinearGradient(22, -6, 155, 14);
  lamp.addColorStop(0, 'rgba(255, 232, 168, 0.32)');
  lamp.addColorStop(1, 'rgba(255, 232, 168, 0)');
  ctx.fillStyle = lamp;
  ctx.beginPath();
  ctx.moveTo(22, -8);
  ctx.lineTo(155, -24);
  ctx.lineTo(155, 24);
  ctx.lineTo(22, 4);
  ctx.closePath();
  ctx.fill();

  // Thruster hop flame
  if (rover.thrusting) {
    ctx.fillStyle = PALETTE.amber;
    ctx.beginPath();
    ctx.moveTo(-14, 10);
    ctx.lineTo(-8, 28);
    ctx.lineTo(-2, 10);
    ctx.closePath();
    ctx.fill();
  }

  // Rover chassis (detailed multi-part silhouette)
  ctx.fillStyle = '#E6F0FC';
  ctx.strokeStyle = PALETTE.cyan;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-26, 4);
  ctx.lineTo(-22, -14);
  ctx.lineTo(12, -14);
  ctx.lineTo(28, -2);
  ctx.lineTo(26, 8);
  ctx.lineTo(-26, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Brass science module & cyan canopy
  ctx.fillStyle = PALETTE.amber;
  ctx.fillRect(-18, -10, 14, 9);
  ctx.fillStyle = PALETTE.cyan;
  ctx.beginPath();
  ctx.moveTo(4, -12);
  ctx.lineTo(18, -12);
  ctx.lineTo(24, -2);
  ctx.lineTo(4, -2);
  ctx.closePath();
  ctx.fill();

  // Scanner mast & emitter dish
  ctx.strokeStyle = PALETTE.white;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-4, -14);
  ctx.lineTo(-4, -26);
  ctx.lineTo(8, -24);
  ctx.stroke();
  ctx.fillStyle = PALETTE.cyan;
  ctx.beginPath();
  ctx.arc(9, -24, 3.5, 0, Math.PI * 2);
  ctx.fill();

  // 3 heavy-duty articulated bogie wheels (6-wheel rover silhouette)
  for (const wx of [-18, 0, 18]) {
    ctx.fillStyle = '#141E30';
    ctx.strokeStyle = '#9FB7D6';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(wx, 12, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = PALETTE.amber;
    ctx.beginPath();
    ctx.arc(wx, 12, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Surface Biome & Depth Tag (bottom-right)
  ctx.fillStyle = 'rgba(8, 16, 32, 0.88)';
  ctx.strokeStyle = biome.glowColor;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(w - 306, h - 68, 290, 52, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = biome.glowColor;
  ctx.font = '700 12px "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`SURFACE: ${planet.name.toUpperCase()} (${planet.kind.toUpperCase()})`, w - 292, h - 46);
  ctx.fillStyle = PALETTE.white;
  ctx.font = '11px "Segoe UI", sans-serif';
  ctx.fillText('[A/D] Drive · [W] Hop · [SPACE] Extract · [L] Orbit', w - 292, h - 27);
}
