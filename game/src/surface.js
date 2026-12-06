// Kepler Nocturne V4 — Painterly 2.5D planetary landing, reflective valley lake, stone arch, and Core-Drilling Rover

function sampleTerrainHeight(surface, x) {
  const s = surface.terrainSeed;
  const base = 516;
  const h1 = Math.sin(x * 0.0052 + s) * 34;
  const h2 = Math.sin(x * 0.013 + s * 2.1) * 18;
  const h3 = Math.cos(x * 0.029 + s * 0.7) * 7;
  // Carve a deep scenic valley basin around x = 530 so the reflective bioluminescent lake gleams beneath the arch
  const lakeFactor = Math.exp(-Math.pow((x - 530) / 118, 2));
  const basinDrop = lakeFactor * 88;
  // Flatten landing pad ridge on left around x = 165
  const padBlend = Math.min(1, Math.max(0, (Math.abs(x - 165) - 64) / 96));
  return base + (h1 + h2 + h3) * padBlend + basinDrop;
}

function createSurfaceMission(planet, seed) {
  const rng = createRng(seed + planet.id * 173 + 99);
  const biome = SURFACE_BIOMES[planet.kind] || SURFACE_BIOMES.ocean;
  const terrainSeed = 1.85 + rng() * 0.4;
  const terrainTex = bakeTerrainTexture(biome, seed + planet.id * 59, 256, 128);

  const surface = {
    planet,
    biome,
    terrainSeed,
    terrainTex,
    lakeY: 540,
    width: 1280,
    padX: 165,
    rover: {
      x: 245, y: 0, vx: 0, vy: 0, facing: 1,
      grounded: true, thrusting: false, pitch: 0,
      scanningSiteId: null, wheelSpin: 0,
    },
    sites: [],
    skyStars: [],
    spires: [],
    boulders: [],
    particles: [],
  };

  surface.rover.y = Math.min(surface.lakeY - 14, sampleTerrainHeight(surface, surface.rover.x) - 18);

  for (let i = 0; i < 110; i++) {
    surface.skyStars.push({
      x: rng() * 1280, y: rng() * 345, r: 0.7 + rng() * 1.6, alpha: 0.35 + rng() * 0.65,
    });
  }
  for (let i = 0; i < 14; i++) {
    surface.spires.push({
      x: 75 + i * 94 + (rng() - 0.5) * 32, h: 32 + rng() * 64, w: 14 + rng() * 18, lean: (rng() - 0.5) * 14,
    });
  }
  for (let i = 0; i < 16; i++) {
    const bx = 95 + i * 74 + (rng() - 0.5) * 26;
    if (bx > 380 && bx < 640) continue;
    surface.boulders.push({ x: bx, r: 5 + rng() * 9 });
  }

  const siteConfigs = [
    { id: 0, x: 355, kind: 'sample', label: 'EXO-CRYSTAL VEIN', value: 65, isRelic: false },
    { id: 1, x: 875, kind: 'relic', label: `${planet.relic.name} CORE`, value: planet.value, isRelic: true },
    { id: 2, x: 1125, kind: 'sample', label: 'THERMAL BIO-VENT', value: 75, isRelic: false },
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

  const o2Drain = state.relics.cryo_scrubber ? 0.95 : 1.35;
  ship.oxygen = Math.max(0, ship.oxygen - o2Drain * dt);
  if (ship.oxygen <= 0) {
    triggerEnd(state, false, `Oxygen depleted during surface expedition on ${surface.planet.name}.`);
    return;
  }

  let moveDir = 0;
  if (keys.KeyA || keys.ArrowLeft) moveDir -= 1;
  if (keys.KeyD || keys.ArrowRight) moveDir += 1;

  if (moveDir !== 0) {
    rover.vx += moveDir * 720 * dt;
    rover.facing = moveDir;
    rover.wheelSpin += moveDir * 9 * dt;
    if (rover.grounded && rng() < 0.65) {
      surface.particles.push({
        x: rover.x - moveDir * 24, y: rover.y + 15,
        vx: -moveDir * (42 + rng() * 54), vy: -22 - rng() * 34,
        color: surface.biome.groundTop, size: 2.6 + rng() * 2.4, life: 0.45, maxLife: 0.45,
      });
    }
  } else {
    rover.vx *= Math.pow(0.08, dt);
  }
  rover.vx = Math.max(-240, Math.min(240, rover.vx));

  rover.thrusting = false;
  if ((keys.KeyW || keys.ArrowUp) && ship.fuel > 0) {
    rover.vy -= 540 * dt;
    rover.grounded = false;
    rover.thrusting = true;
    ship.fuel = Math.max(0, ship.fuel - 3.0 * dt);
    if (rng() < 0.8) {
      surface.particles.push({
        x: rover.x + (rng() - 0.5) * 14, y: rover.y + 14,
        vx: (rng() - 0.5) * 40, vy: 85 + rng() * 65,
        color: PALETTE.amber, size: 2.8 + rng() * 2, life: 0.32, maxLife: 0.32,
      });
    }
  }

  rover.vy += 310 * dt;
  rover.x = Math.max(70, Math.min(surface.width - 70, rover.x + rover.vx * dt));
  rover.y += rover.vy * dt;

  const rawGround = sampleTerrainHeight(surface, rover.x);
  const floorY = Math.min(surface.lakeY - 2, rawGround) - 18;
  const slope = (sampleTerrainHeight(surface, rover.x + 12) - sampleTerrainHeight(surface, rover.x - 12)) / 24;
  if (rover.y >= floorY) {
    rover.y = floorY;
    rover.vy = 0;
    rover.grounded = true;
    rover.pitch = rawGround > surface.lakeY ? 0 : Math.atan(slope);
  } else {
    rover.grounded = false;
    rover.pitch *= Math.pow(0.25, dt);
  }

  const wantScan = Boolean(keys.Space || keys.KeyE);
  rover.scanningSiteId = null;
  const drillMult = (1 + ((state.upgrades.drill || 1) - 1) * 0.35) * (state.relics.deep_optics ? 1.25 : 1);

  for (const site of surface.sites) {
    if (site.collected) continue;
    if (Math.hypot(site.x - rover.x, site.y - rover.y) < 195 && wantScan) {
      rover.scanningSiteId = site.id;
      rover.facing = site.x >= rover.x ? 1 : -1;
      site.progress = Math.min(1, site.progress + (dt * drillMult) / 1.8);
      state.audio.playScanTick(site.progress, state.time);

      if (rng() < 0.72) {
        surface.particles.push({
          x: site.x + (rng() - 0.5) * 20, y: site.y - 20 + (rng() - 0.5) * 18,
          vx: (rng() - 0.5) * 95, vy: -50 - rng() * 75,
          color: rng() > 0.35 ? surface.biome.crystalColor : PALETTE.gold,
          size: 2.2 + rng() * 2.2, life: 0.5, maxLife: 0.5,
        });
      }

      if (site.progress >= 1) {
        site.collected = true;
        state.audio.playDiscovery();
        state.camera.shake = 7;
        recordCodexEntry(state, `core:${surface.planet.id}:${site.id}`, `${surface.planet.name} ${site.label}`, surface.planet.finding, site.isRelic ? 'relic' : 'crystal');
        if (site.isRelic) {
          const p = surface.planet;
          if (!p.scanned) {
            p.scanned = true;
            p.scanProgress = 1;
            state.cargo.push(p);
            recordCodexEntry(state, `world:${state.sectorId}:${p.id}`, p.name, p.finding, 'biosphere');
          }
          p.surfaceCleared = true;
          addLog(state, `${p.name} Core-Drill: ${p.finding}`, 'discovery');
          applyRelicBonus(state, p);
        } else {
          state.credits += site.value;
          ship.oxygen = Math.min(ship.maxOxygen, ship.oxygen + 16);
          addLog(state, `${surface.planet.name}: Drilled ${site.label} (+${site.value} cr, +16 O2).`, 'discovery');
        }
      }
    }
  }

  for (let i = surface.particles.length - 1; i >= 0; i--) {
    const pt = surface.particles[i];
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.life -= dt;
    if (pt.life <= 0) surface.particles.splice(i, 1);
  }
}

function drawFacetedCrystalCluster(ctx, x, y, biome, isRelic, collected, progress) {
  ctx.save();
  ctx.translate(x, y);

  // Ambient bioluminescent ground bounce glow
  const glowR = isRelic ? 88 : 54;
  const aura = ctx.createRadialGradient(0, -24, 6, 0, -24, glowR);
  aura.addColorStop(0, collected ? 'rgba(28, 212, 184, 0.25)' : `${biome.crystalColor}AA`);
  aura.addColorStop(0.55, collected ? 'rgba(28, 212, 184, 0.08)' : `${biome.glowColor}33`);
  aura.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, -24, glowR, 0, Math.PI * 2);
  ctx.fill();

  // Multi-faceted 3D crystal prisms (lit left face, shadowed right face, glowing ridge)
  const prisms = isRelic
    ? [
        { ox: -22, h: 52, w: 12, lean: -6 },
        { ox: 0, h: 78, w: 16, lean: 2 },
        { ox: 22, h: 58, w: 13, lean: 8 },
        { ox: -10, h: 36, w: 9, lean: -2 },
      ]
    : [
        { ox: -13, h: 38, w: 9, lean: -4 },
        { ox: 2, h: 52, w: 12, lean: 1 },
        { ox: 15, h: 34, w: 8, lean: 5 },
      ];

  const litColor = collected ? '#6CA0AD' : '#C8FCFF';
  const midColor = collected ? '#436A78' : biome.crystalColor;
  const darkColor = collected ? '#1C313B' : '#0E485C';

  for (const pr of prisms) {
    const tipX = pr.ox + pr.lean;
    const tipY = -pr.h;
    const midY = -pr.h * 0.34;
    // Left lit bevel face
    ctx.fillStyle = litColor;
    ctx.beginPath();
    ctx.moveTo(pr.ox - pr.w, 2);
    ctx.lineTo(pr.ox - pr.w * 0.72, midY);
    ctx.lineTo(tipX, tipY);
    ctx.lineTo(pr.ox, midY - 6);
    ctx.lineTo(pr.ox, 2);
    ctx.closePath();
    ctx.fill();

    // Right shadowed bevel face
    ctx.fillStyle = darkColor;
    ctx.beginPath();
    ctx.moveTo(pr.ox, 2);
    ctx.lineTo(pr.ox, midY - 6);
    ctx.lineTo(tipX, tipY);
    ctx.lineTo(pr.ox + pr.w * 0.76, midY);
    ctx.lineTo(pr.ox + pr.w, 2);
    ctx.closePath();
    ctx.fill();

    // Central luminescent facet spine
    ctx.strokeStyle = midColor;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(pr.ox, midY - 6);
    ctx.lineTo(pr.ox, 2);
    ctx.stroke();
  }

  if (isRelic) {
    ctx.strokeStyle = collected ? PALETTE.teal : PALETTE.brass;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, -40, 28, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (progress > 0 && !collected) {
    ctx.strokeStyle = PALETTE.cyan;
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.arc(0, -40, 40, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawCoreStratigraphyPanel(ctx, x, y, progress) {
  const w = 166;
  const h = 114;
  ctx.save();
  drawChamferedPanel(ctx, x, y, w, h, 9, 'rgba(7, 15, 30, 0.94)', PALETTE.brass, 1.5);
  ctx.fillStyle = PALETTE.cyan;
  ctx.font = '700 10px "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('CORE STRATIGRAPHY', x + 12, y + 18);

  const strata = [
    { label: '0m  REGOLITH', col: '#2E6A75' },
    { label: '5m  BIO-SILICA', col: '#1FA39C' },
    { label: '11m CRYO-VEIN', col: '#4CE8FF' },
    { label: '16m RELIC CORE', col: '#FFB648' },
  ];
  strata.forEach((st, i) => {
    const sy = y + 26 + i * 19;
    ctx.fillStyle = st.col;
    ctx.fillRect(x + 12, sy, 14, 14);
    ctx.fillStyle = i === 3 ? PALETTE.gold : PALETTE.white;
    ctx.font = '700 10px "Segoe UI", sans-serif';
    ctx.fillText(st.label, x + 32, sy + 11);
  });

  // Live drill depth bar along right edge
  const barX = x + w - 16;
  const barY = y + 26;
  const barH = 74;
  ctx.fillStyle = 'rgba(4, 7, 16, 0.9)';
  ctx.fillRect(barX, barY, 6, barH);
  ctx.fillStyle = PALETTE.cyan;
  ctx.fillRect(barX, barY, 6, barH * Math.max(0.1, progress));
  ctx.restore();
}

function renderSurfaceMission(ctx, canvas, state) {
  const surface = state.surface;
  if (!surface) return;
  const w = canvas.width;
  const h = canvas.height;
  const biome = surface.biome;
  const planet = surface.planet;
  const rover = surface.rover;

  // 1. Atmospheric alien sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.78);
  sky.addColorStop(0, biome.skyTop);
  sky.addColorStop(0.55, biome.skyMid);
  sky.addColorStop(1, biome.skyHorizon);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  for (const s of surface.skyStars) {
    ctx.globalAlpha = s.alpha * 0.8;
    ctx.fillStyle = PALETTE.white;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // 2. Banded ringed gas giant & crescent moon looming in sky
  const gx = w * 0.56;
  const gy = 248;
  const gr = 104;
  drawHorizonSkyBodies(ctx, state, biome, gx, gy, gr, w * 0.36, 152, 1.0);

  // 3. Far jagged mountain silhouette + atmospheric horizon mist
  ctx.fillStyle = biome.farHill;
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w; x += 24) {
    ctx.lineTo(x, 392 + Math.sin(x * 0.006 + surface.terrainSeed) * 42 + Math.cos(x * 0.017) * 16);
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();

  const mist = ctx.createLinearGradient(0, 360, 0, 490);
  mist.addColorStop(0, 'rgba(0,0,0,0)');
  mist.addColorStop(0.65, `${biome.skyHorizon}38`);
  mist.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = mist;
  ctx.fillRect(0, 360, w, 130);

  // 4. Midground hills, alien spires, and sculpted Natural Stone Arch!
  ctx.fillStyle = biome.midHill;
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w; x += 18) {
    ctx.lineTo(x, 446 + Math.sin(x * 0.0085 + surface.terrainSeed * 1.7) * 30 + Math.cos(x * 0.022) * 12);
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();

  for (const sp of surface.spires) {
    const base = 468 + Math.sin(sp.x * 0.0085 + surface.terrainSeed * 1.7) * 24;
    ctx.fillStyle = biome.midHill;
    ctx.beginPath();
    ctx.moveTo(sp.x - sp.w * 0.5, base + 20);
    ctx.lineTo(sp.x + sp.lean, base - sp.h);
    ctx.lineTo(sp.x + sp.w * 0.5, base + 20);
    ctx.closePath();
    ctx.fill();
  }

  // Sculpted natural stone arch framing the central valley lake
  ctx.save();
  ctx.fillStyle = '#14384A';
  ctx.strokeStyle = biome.glowColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(415, 536);
  ctx.quadraticCurveTo(475, 342, 608, 368);
  ctx.quadraticCurveTo(682, 384, 718, 536);
  ctx.lineTo(668, 536);
  ctx.quadraticCurveTo(638, 412, 578, 404);
  ctx.quadraticCurveTo(492, 394, 462, 536);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // 5. Reflective Bioluminescent Valley Lake mirroring planet, moon & sky right inside the carved basin!
  const lakeY = surface.lakeY;
  ctx.save();
  ctx.beginPath();
  ctx.rect(390, lakeY, 285, 86);
  ctx.clip();

  const waterBase = ctx.createLinearGradient(0, lakeY, 0, lakeY + 86);
  waterBase.addColorStop(0, `${biome.lakeColor}BB`);
  waterBase.addColorStop(0.55, '#0B3E52F2');
  waterBase.addColorStop(1, '#061B28FF');
  ctx.fillStyle = waterBase;
  ctx.fillRect(390, lakeY, 285, 86);

  // Vertically inverted soft mirror reflection of the sky ringed giant & moon
  ctx.save();
  ctx.translate(0, lakeY * 2 + 4);
  ctx.scale(1, -0.34);
  ctx.globalAlpha = 0.62;
  drawHorizonSkyBodies(ctx, state, biome, gx - 165, gy + 165, gr * 0.92, w * 0.36 + 20, 225, 0.8);
  ctx.restore();

  // Luminous shoreline foam & rippled reflections
  ctx.strokeStyle = 'rgba(175, 255, 245, 0.85)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(395, lakeY + 1); ctx.lineTo(670, lakeY + 1);
  ctx.stroke();
  for (let r = 0; r < 10; r++) {
    const ry = lakeY + 7 + r * 6.5;
    const rw = 185 - r * 11 + Math.sin(state.time * 2.2 + r) * 14;
    ctx.strokeStyle = `rgba(148, 255, 240, ${(0.55 - r * 0.04).toFixed(2)})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(532 - rw * 0.5, ry);
    ctx.lineTo(532 + rw * 0.5, ry);
    ctx.stroke();
  }
  ctx.restore();

  // 6. Foreground Painterly Terrain clipped with Baked Procedural Rock Texture!
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w; x += 10) {
    ctx.lineTo(x, sampleTerrainHeight(surface, x));
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.clip();

  if (surface.terrainTex) {
    for (let tx = 0; tx < w; tx += 256) {
      ctx.drawImage(surface.terrainTex, tx, 452, 256, h - 452);
    }
  } else {
    ctx.fillStyle = biome.groundDeep;
    ctx.fillRect(0, 452, w, h - 452);
  }
  ctx.restore();

  // Luminous terrain rim & surface boulders + glowing alien flora
  ctx.strokeStyle = biome.glowColor;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  for (let x = 0; x <= w; x += 10) {
    const ty = sampleTerrainHeight(surface, x);
    if (x === 0) ctx.moveTo(x, ty);
    else ctx.lineTo(x, ty);
  }
  ctx.stroke();

  for (const b of surface.boulders) {
    const by = sampleTerrainHeight(surface, b.x);
    ctx.fillStyle = biome.midHill;
    ctx.strokeStyle = biome.glowColor;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(b.x, by + 2, b.r * 1.2, b.r * 0.65, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  for (const fx of [295, 322, 690, 718, 1005, 1038, 1205]) {
    const fy = sampleTerrainHeight(surface, fx);
    const sh = 18 + (fx % 17);
    ctx.strokeStyle = biome.glowColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.quadraticCurveTo(fx + 6, fy - sh * 0.5, fx + 2, fy - sh);
    ctx.stroke();
    ctx.fillStyle = biome.crystalColor;
    ctx.beginPath();
    ctx.arc(fx + 2, fy - sh, 3.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // 7. Detailed 4-Leg KSV-04 Lander on left ridge with subtle thruster heat haze
  drawSurfaceLander(ctx, surface.padX, sampleTerrainHeight(surface, surface.padX));

  // 8. Multi-Faceted 3D Crystal Spires & Ancient Relic Core
  for (const site of surface.sites) {
    drawFacetedCrystalCluster(ctx, site.x, site.y, biome, site.isRelic, site.collected, site.progress);
    ctx.fillStyle = site.collected ? '#96E8DB' : PALETTE.white;
    ctx.font = '700 12px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    const tag = site.collected ? `${site.label} [EXTRACTED]` : `${site.label} · ${site.value} cr`;
    ctx.fillText(tag, site.x, site.y - (site.isRelic ? 90 : 66));
  }

  // 9. Surface particles + NR-04 Rover Core-Drilling Beam + Core Stratigraphy Readout
  for (const pt of surface.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  if (rover.scanningSiteId !== null) {
    const site = surface.sites[rover.scanningSiteId];
    const emitX = rover.x + rover.facing * 32;
    const emitY = rover.y - 16;
    const grad = ctx.createLinearGradient(emitX, emitY, site.x, site.y - 34);
    grad.addColorStop(0, 'rgba(91, 231, 255, 0.92)');
    grad.addColorStop(1, 'rgba(91, 231, 255, 0.24)');

    ctx.save();
    ctx.fillStyle = grad;
    ctx.strokeStyle = PALETTE.cyan;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(emitX, emitY);
    ctx.lineTo(site.x, site.y - 62);
    ctx.lineTo(site.x, site.y - 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = PALETTE.white;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(emitX, emitY);
    ctx.lineTo(site.x, site.y - 34);
    ctx.stroke();
    ctx.restore();

    // Crisp Core Stratigraphy Mini-Readout positioned cleanly above in open sky (zero label overlap)
    drawCoreStratigraphyPanel(ctx, Math.min(w - 186, site.x + 56), site.y - 238, site.progress);
  }

  drawSurfaceRover(ctx, rover);

  // Bottom-right Chamfered Surface Control Plate
  drawChamferedPanel(ctx, w - 314, h - 68, 298, 52, 9, PALETTE.panel, PALETTE.brass, 1.6);
  ctx.fillStyle = biome.glowColor;
  ctx.font = '700 12px "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`SURFACE: ${planet.name.toUpperCase()} (${planet.kind.toUpperCase()})`, w - 298, h - 46);
  ctx.fillStyle = PALETTE.white;
  ctx.font = '11px "Segoe UI", sans-serif';
  ctx.fillText('[A/D] Drive · [W] Hop · [SPACE] Core-Drill · [L] Orbit', w - 298, h - 27);
}

function drawHorizonSkyBodies(ctx, state, biome, gx, gy, gr, mx, my, alphaScale) {
  ctx.save();
  const gHalo = ctx.createRadialGradient(gx, gy, gr * 0.6, gx, gy, gr * 1.9);
  gHalo.addColorStop(0, `${biome.glowColor}55`);
  gHalo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gHalo;
  ctx.beginPath();
  ctx.arc(gx, gy, gr * 1.9, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(gx, gy);
  ctx.rotate(-0.26);
  ctx.strokeStyle = 'rgba(255, 224, 165, 0.44)';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.ellipse(0, 0, gr * 2.25, gr * 0.42, 0, Math.PI, Math.PI * 2);
  ctx.stroke();

  const ringedSprite = state.planets[2] && state.planets[2].sprite;
  if (ringedSprite) {
    ctx.rotate(0.26);
    ctx.drawImage(ringedSprite, -gr, -gr, gr * 2, gr * 2);
    ctx.rotate(-0.26);
  }
  ctx.strokeStyle = 'rgba(255, 224, 165, 0.62)';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.ellipse(0, 0, gr * 2.25, gr * 0.42, 0, 0, Math.PI);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.globalAlpha *= alphaScale;
  const moonGrad = ctx.createRadialGradient(mx - 10, my - 10, 4, mx, my, 27);
  moonGrad.addColorStop(0, '#F4F8FF');
  moonGrad.addColorStop(0.7, '#8ACCEB');
  moonGrad.addColorStop(1, biome.skyMid);
  ctx.fillStyle = moonGrad;
  ctx.beginPath();
  ctx.arc(mx, my, 27, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSurfaceLander(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  // Subtle golden descent pad heat shimmer
  const heat = ctx.createRadialGradient(0, -8, 4, 0, -8, 48);
  heat.addColorStop(0, 'rgba(255, 182, 72, 0.34)');
  heat.addColorStop(1, 'rgba(255, 182, 72, 0)');
  ctx.fillStyle = heat;
  ctx.beginPath();
  ctx.arc(0, -8, 48, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#172740';
  ctx.strokeStyle = PALETTE.brass;
  ctx.lineWidth = 2;
  ctx.fillRect(-58, -4, 116, 10);
  ctx.strokeRect(-58, -4, 116, 10);

  ctx.strokeStyle = '#9FB7D6';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-22, -22); ctx.lineTo(-42, -4);
  ctx.moveTo(22, -22); ctx.lineTo(42, -4);
  ctx.moveTo(-12, -20); ctx.lineTo(-22, -4);
  ctx.moveTo(12, -20); ctx.lineTo(22, -4);
  ctx.stroke();

  ctx.fillStyle = PALETTE.amber;
  ctx.fillRect(-14, -22, 28, 12);
  ctx.fillStyle = '#E4EEFA';
  ctx.strokeStyle = PALETTE.cyan;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(0, -76); ctx.lineTo(18, -54); ctx.lineTo(28, -22);
  ctx.lineTo(-28, -22); ctx.lineTo(-18, -54); ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#1D3250';
  ctx.fillRect(-14, -48, 28, 18);
  ctx.fillStyle = PALETTE.cyan;
  ctx.beginPath();
  ctx.roundRect(-10, -45, 20, 10, 4);
  ctx.fill();

  ctx.strokeStyle = PALETTE.white;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -76); ctx.lineTo(0, -88);
  ctx.stroke();
  ctx.fillStyle = PALETTE.amber;
  ctx.beginPath();
  ctx.arc(0, -89, 3.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = PALETTE.amber;
  ctx.font = '700 12px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('KSV-04 LANDER · [L] ORBIT', 0, -98);
  ctx.restore();
}

function drawSurfaceRover(ctx, rover) {
  ctx.save();
  ctx.translate(rover.x, rover.y - 5);
  ctx.rotate(rover.pitch);
  ctx.scale(rover.facing * 1.32, 1.32);

  const lamp = ctx.createLinearGradient(22, -6, 150, 14);
  lamp.addColorStop(0, 'rgba(255, 232, 168, 0.36)');
  lamp.addColorStop(1, 'rgba(255, 232, 168, 0)');
  ctx.fillStyle = lamp;
  ctx.beginPath();
  ctx.moveTo(22, -8); ctx.lineTo(150, -24); ctx.lineTo(150, 24); ctx.lineTo(22, 4); ctx.closePath();
  ctx.fill();

  if (rover.thrusting) {
    ctx.fillStyle = PALETTE.amber;
    ctx.beginPath();
    ctx.moveTo(-14, 10); ctx.lineTo(-8, 28); ctx.lineTo(-2, 10); ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = '#E6F0FC';
  ctx.strokeStyle = PALETTE.cyan;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-26, 4); ctx.lineTo(-22, -14); ctx.lineTo(12, -14);
  ctx.lineTo(28, -2); ctx.lineTo(26, 8); ctx.lineTo(-26, 8); ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = PALETTE.brass;
  ctx.fillRect(-18, -10, 14, 9);
  ctx.fillStyle = PALETTE.cyan;
  ctx.beginPath();
  ctx.moveTo(4, -12); ctx.lineTo(18, -12); ctx.lineTo(24, -2); ctx.lineTo(4, -2); ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = PALETTE.white;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-4, -14); ctx.lineTo(-4, -26); ctx.lineTo(8, -24);
  ctx.stroke();
  ctx.fillStyle = PALETTE.cyan;
  ctx.beginPath();
  ctx.arc(9, -24, 3.5, 0, Math.PI * 2);
  ctx.fill();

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
}
