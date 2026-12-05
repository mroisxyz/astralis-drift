// Kepler Nocturne — Deep-space renderer (star corona, 3D-shaded planets, rings, drift trails, ship)
window.KN = window.KN || {};

KN.renderScene = function renderScene(ctx, canvas, state) {
  const pal = KN.PALETTE;
  const w = canvas.width;
  const h = canvas.height;

  // Deep cosmic background gradient
  const bg = ctx.createRadialGradient(w * 0.5, h * 0.45, 60, w * 0.5, h * 0.5, w * 0.85);
  bg.addColorStop(0, '#0C162B');
  bg.addColorStop(0.6, '#070C18');
  bg.addColorStop(1, pal.void);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const shakeX = (Math.random() - 0.5) * state.camera.shake;
  const shakeY = (Math.random() - 0.5) * state.camera.shake;
  const cx = w / 2 - state.camera.x + shakeX;
  const cy = h / 2 - state.camera.y + shakeY;

  // Parallax multi-tint starfield
  for (const s of state.stars) {
    const spanX = w * 1.6;
    const spanY = h * 1.6;
    const sx = (((s.x - state.camera.x * s.depth) % spanX) + spanX) % spanX - w * 0.3;
    const sy = (((s.y - state.camera.y * s.depth) % spanY) + spanY) % spanY - h * 0.3;
    const tw = 0.45 + 0.55 * Math.sin(state.time * 2.1 + s.phase);
    ctx.globalAlpha = 0.28 + tw * 0.7;
    ctx.fillStyle = s.tint;
    ctx.beginPath();
    ctx.arc(sx, sy, s.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  ctx.save();
  ctx.translate(cx, cy);

  // Volumetric nebula washes
  for (const nb of state.nebulae) {
    const grad = ctx.createRadialGradient(nb.x, nb.y, 18, nb.x, nb.y, nb.r);
    grad.addColorStop(0, nb.color);
    grad.addColorStop(1, 'rgba(5, 8, 17, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(nb.x, nb.y, nb.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Concentric zone & orbital guide rings
  for (const z of KN.WORLD_CONFIG.zones) {
    ctx.strokeStyle = z.color;
    ctx.lineWidth = 1.4;
    ctx.setLineDash([10, 14]);
    ctx.beginPath();
    ctx.arc(0, 0, z.radius, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Fuel return-range ring centered on Solace Station (visual route decision!)
  const safeRange = KN.computeFuelRange(state);
  ctx.strokeStyle = 'rgba(255, 182, 72, 0.24)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 8]);
  ctx.beginPath();
  ctx.arc(state.outpost.x, state.outpost.y, safeRange, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  KN.drawStar(ctx, state);
  KN.drawOutpost(ctx, state);
  KN.drawBuoys(ctx, state);
  KN.drawPlanets(ctx, state);
  KN.drawAsteroids(ctx, state);
  KN.drawShockwaves(ctx, state);
  KN.drawParticles(ctx, state);
  KN.drawShipTrail(ctx, state);
  KN.drawShip(ctx, state);
  KN.drawPopups(ctx, state);

  ctx.restore();
};

KN.drawStar = function drawStar(ctx, state) {
  const star = state.star;
  const scoopR = KN.WORLD_CONFIG.solarScoopRadius;

  // Solar scoop dashed perimeter
  ctx.strokeStyle = 'rgba(255, 182, 72, 0.34)';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([8, 8]);
  ctx.beginPath();
  ctx.arc(0, 0, scoopR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Outer golden corona glow
  const corona = ctx.createRadialGradient(0, 0, star.radius * 0.5, 0, 0, scoopR * 1.35);
  corona.addColorStop(0, 'rgba(255, 245, 205, 0.95)');
  corona.addColorStop(0.28, 'rgba(255, 190, 75, 0.62)');
  corona.addColorStop(0.58, 'rgba(255, 105, 55, 0.2)');
  corona.addColorStop(1, 'rgba(5, 8, 17, 0)');
  ctx.fillStyle = corona;
  ctx.beginPath();
  ctx.arc(0, 0, scoopR * 1.35, 0, Math.PI * 2);
  ctx.fill();

  // Animated solar core
  const core = ctx.createRadialGradient(-20, -20, 12, 0, 0, star.radius);
  core.addColorStop(0, '#FFFDF2');
  core.addColorStop(0.65, '#FFD36B');
  core.addColorStop(1, '#FF8833');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(0, 0, star.radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = KN.PALETTE.gold;
  ctx.font = '700 12px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('KEPLER PRIME  ·  SOLAR SCOOP ZONE', 0, -scoopR - 10);
};

KN.drawOutpost = function drawOutpost(ctx, state) {
  const op = state.outpost;
  ctx.save();
  ctx.translate(op.x, op.y);

  // Docking bay ring
  ctx.strokeStyle = 'rgba(255, 182, 72, 0.55)';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.arc(0, 0, op.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Rotating habitat trusses
  ctx.rotate(state.time * 0.22);
  ctx.strokeStyle = '#6D89B0';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-46, 0);
  ctx.lineTo(46, 0);
  ctx.moveTo(0, -46);
  ctx.lineTo(0, 46);
  ctx.stroke();

  // Solar panel wings
  ctx.fillStyle = '#193556';
  ctx.strokeStyle = KN.PALETTE.cyan;
  ctx.lineWidth = 1.4;
  ctx.fillRect(-52, -9, 18, 18);
  ctx.strokeRect(-52, -9, 18, 18);
  ctx.fillRect(34, -9, 18, 18);
  ctx.strokeRect(34, -9, 18, 18);

  // Central octagonal hub
  ctx.fillStyle = KN.PALETTE.deepNavy;
  ctx.strokeStyle = KN.PALETTE.amber;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const r = 24;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = KN.PALETTE.amber;
  ctx.beginPath();
  ctx.arc(0, 0, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = KN.PALETTE.amber;
  ctx.font = '700 12px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SOLACE STATION  [DOCK & UPGRADE]', op.x, op.y - op.radius - 10);
};

KN.drawBuoys = function drawBuoys(ctx, state) {
  const r = KN.WORLD_CONFIG.buoyRefuelRadius;
  for (const b of state.buoys) {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.strokeStyle = 'rgba(76, 232, 255, 0.36)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = KN.PALETTE.amber;
    ctx.strokeStyle = KN.PALETTE.cyan;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -11);
    ctx.lineTo(9, 0);
    ctx.lineTo(0, 11);
    ctx.lineTo(-9, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = KN.PALETTE.cyan;
    ctx.font = '700 11px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(b.label, b.x, b.y - 18);
  }
};

KN.drawPlanetRings = function drawPlanetRings(ctx, p, frontHalf) {
  ctx.save();
  ctx.rotate(p.ringTilt || -0.3);
  const start = frontHalf ? 0 : Math.PI;
  const end = frontHalf ? Math.PI : Math.PI * 2;
  const rx = p.radius * 2.05;
  const ry = p.radius * 0.46;

  ctx.strokeStyle = p.kind === 'singularity' ? 'rgba(255, 91, 110, 0.65)' : 'rgba(245, 212, 155, 0.55)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, start, end);
  ctx.stroke();

  ctx.strokeStyle = p.kind === 'singularity' ? 'rgba(155, 123, 255, 0.7)' : 'rgba(197, 134, 75, 0.48)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx * 0.84, ry * 0.84, 0, start, end);
  ctx.stroke();
  ctx.restore();
};

KN.drawPlanets = function drawPlanets(ctx, state) {
  const opticsRange = state.relics.deep_optics ? 55 : 0;
  const rangeBonus = (state.upgrades.scanner - 1) * 32 + opticsRange;

  for (const p of state.planets) {
    const effectiveRange = p.scanRadius + rangeBonus;
    ctx.save();
    ctx.translate(p.x, p.y);

    // Subtle gravity well contour
    ctx.strokeStyle = 'rgba(242, 247, 255, 0.06)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius + 175, 0, Math.PI * 2);
    ctx.stroke();

    // Scan perimeter ring
    ctx.strokeStyle = p.scanned ? 'rgba(76, 232, 255, 0.22)' : 'rgba(76, 232, 255, 0.5)';
    ctx.lineWidth = p.scanned ? 1.2 : 1.8;
    ctx.setLineDash(p.scanned ? [4, 7] : [9, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, effectiveRange, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Active scan progress arc
    if (p.scanProgress > 0 && !p.scanned) {
      ctx.strokeStyle = KN.PALETTE.cyan;
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(0, 0, effectiveRange, -Math.PI / 2, -Math.PI / 2 + p.scanProgress * Math.PI * 2);
      ctx.stroke();
    }

    // Back half of planetary rings
    if (p.hasRings) KN.drawPlanetRings(ctx, p, false);

    // Atmospheric bloom halo
    const halo = ctx.createRadialGradient(0, 0, p.radius * 0.8, 0, 0, p.radius * 1.55);
    halo.addColorStop(0, `${p.atmoColor}55`);
    halo.addColorStop(1, 'rgba(5, 8, 17, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius * 1.55, 0, Math.PI * 2);
    ctx.fill();

    // Baked 3D-shaded sphere sprite
    if (p.sprite) {
      ctx.drawImage(p.sprite, -p.sprite.width / 2, -p.sprite.height / 2);
    }

    // Front half of planetary rings (passes over the sphere!)
    if (p.hasRings) KN.drawPlanetRings(ctx, p, true);

    // Orbiting moons
    for (const m of p.moons) {
      const mx = Math.cos(m.angle) * m.dist;
      const my = Math.sin(m.angle) * m.dist;
      ctx.strokeStyle = 'rgba(242, 247, 255, 0.12)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, 0, m.dist, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = m.color;
      ctx.beginPath();
      ctx.arc(mx, my, m.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Crisp planet nameplate
    ctx.textAlign = 'center';
    ctx.font = '700 13px "Segoe UI", sans-serif';
    ctx.fillStyle = p.scanned ? 'rgba(242, 247, 255, 0.58)' : KN.PALETTE.white;
    const tag = p.scanned ? `${p.name}  [CHARTED]` : `${p.name}  ·  ${p.value} cr`;
    ctx.fillText(tag, p.x, p.y - p.radius - 20);
  }
};

KN.drawAsteroids = function drawAsteroids(ctx, state) {
  for (const a of state.asteroids) {
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(a.rot);
    ctx.fillStyle = '#182236';
    ctx.strokeStyle = '#6E82A1';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    a.vertices.forEach((v, idx) => {
      if (idx === 0) ctx.moveTo(v.x, v.y);
      else ctx.lineTo(v.x, v.y);
    });
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
};

KN.drawShockwaves = function drawShockwaves(ctx, state) {
  for (const sw of state.shockwaves) {
    const alpha = Math.max(0, sw.life / sw.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha * 0.85;
    ctx.strokeStyle = sw.color;
    ctx.lineWidth = 3.5 * alpha + 1;
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
};

KN.drawParticles = function drawParticles(ctx, state) {
  for (const pt of state.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
};

KN.drawShipTrail = function drawShipTrail(ctx, state) {
  const trail = state.ship.trail;
  if (trail.length < 2) return;
  for (let i = 1; i < trail.length; i++) {
    const ratio = i / trail.length;
    ctx.strokeStyle = trail[i].thrusting
      ? `rgba(255, 182, 72, ${(ratio * 0.65).toFixed(2)})`
      : `rgba(76, 232, 255, ${(ratio * 0.45).toFixed(2)})`;
    ctx.lineWidth = 1.5 + ratio * 4.5;
    ctx.beginPath();
    ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
    ctx.lineTo(trail[i].x, trail[i].y);
    ctx.stroke();
  }
};

KN.drawShip = function drawShip(ctx, state) {
  const ship = state.ship;

  // Volumetric multi-arc telemetry scan beam
  if (ship.scanningPlanetId !== null) {
    const p = state.planets[ship.scanningPlanetId];
    const ang = Math.atan2(p.y - ship.y, p.x - ship.x);
    const dist = Math.hypot(p.x - ship.x, p.y - ship.y);
    ctx.save();
    const grad = ctx.createLinearGradient(ship.x, ship.y, p.x, p.y);
    grad.addColorStop(0, 'rgba(76, 232, 255, 0.42)');
    grad.addColorStop(1, 'rgba(76, 232, 255, 0.08)');
    ctx.fillStyle = grad;
    ctx.strokeStyle = KN.PALETTE.cyan;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(ship.x, ship.y);
    ctx.lineTo(p.x + Math.cos(ang + 0.42) * p.radius * 0.48, p.y + Math.sin(ang + 0.42) * p.radius * 0.48);
    ctx.lineTo(p.x + Math.cos(ang - 0.42) * p.radius * 0.48, p.y + Math.sin(ang - 0.42) * p.radius * 0.48);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Animated pulse arcs traveling down the scan cone
    for (let k = 0; k < 3; k++) {
      const f = ((state.time * 1.4 + k / 3) % 1) * 0.85 + 0.1;
      ctx.strokeStyle = `rgba(76, 232, 255, ${(1 - f).toFixed(2)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ship.x, ship.y, dist * f, ang - 0.18, ang + 0.18);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Solar scoop energy tether
  if (ship.scooping) {
    ctx.strokeStyle = 'rgba(255, 226, 153, 0.65)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(ship.x, ship.y);
    ctx.lineTo(ship.x * 0.42, ship.y * 0.42);
    ctx.stroke();
  }

  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);

  // Twin ion exhaust plumes
  if (ship.thrusting) {
    const flame = 12 + Math.random() * 10;
    ctx.fillStyle = KN.PALETTE.amber;
    ctx.beginPath();
    ctx.moveTo(-14, -7);
    ctx.lineTo(-14 - flame, -4);
    ctx.lineTo(-14, -1);
    ctx.moveTo(-14, 1);
    ctx.lineTo(-14 - flame, 4);
    ctx.lineTo(-14, 7);
    ctx.fill();
  }

  // Twin-boom survey vessel silhouette (KSV-04 Nocturne)
  ctx.fillStyle = '#D9E6F7';
  ctx.strokeStyle = KN.PALETTE.cyan;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(22, 0);
  ctx.lineTo(6, -6);
  ctx.lineTo(-6, -15);
  ctx.lineTo(-15, -13);
  ctx.lineTo(-11, -5);
  ctx.lineTo(-14, 0);
  ctx.lineTo(-11, 5);
  ctx.lineTo(-15, 13);
  ctx.lineTo(-6, 15);
  ctx.lineTo(6, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Brass mid-hull trim
  ctx.fillStyle = KN.PALETTE.amber;
  ctx.fillRect(-7, -3.5, 9, 7);

  // Glowing cyan cockpit visor
  ctx.fillStyle = KN.PALETTE.cyan;
  ctx.beginPath();
  ctx.ellipse(8, 0, 5.5, 2.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
};

KN.drawPopups = function drawPopups(ctx, state) {
  ctx.font = '700 13px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  for (const pop of state.popups) {
    ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, pop.x, pop.y);
  }
  ctx.globalAlpha = 1;
};
