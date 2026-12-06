// Kepler Nocturne V4 — Cosmic renderer (nebulae, Jump Gate Warp Arch, Umbra shadows, 3D planets/asteroids, upscaled hero ship)

function drawChamferedPanel(ctx, x, y, w, h, cut, fill, stroke, lineWidth = 1.6) {
  ctx.beginPath();
  ctx.moveTo(x + cut, y);
  ctx.lineTo(x + w - cut, y);
  ctx.lineTo(x + w, y + cut);
  ctx.lineTo(x + w, y + h - cut);
  ctx.lineTo(x + w - cut, y + h);
  ctx.lineTo(x + cut, y + h);
  ctx.lineTo(x, y + h - cut);
  ctx.lineTo(x, y + cut);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lineWidth;
  ctx.stroke();

  // Subtle brass avionics corner reticle ticks
  ctx.strokeStyle = 'rgba(216, 168, 92, 0.55)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(x + cut + 4, y + 4); ctx.lineTo(x + cut + 14, y + 4);
  ctx.moveTo(x + w - cut - 14, y + h - 4); ctx.lineTo(x + w - cut - 4, y + h - 4);
  ctx.stroke();
}

function renderStarChartBackdrop(ctx, canvas, state) {
  const w = canvas.width;
  const h = canvas.height;
  if (state.nebulaBackdrop) ctx.drawImage(state.nebulaBackdrop, 0, 0, w, h);
  else { ctx.fillStyle = PALETTE.void; ctx.fillRect(0, 0, w, h); }
  const spanX = w * 1.6;
  const spanY = h * 1.6;
  for (const s of state.stars) {
    const sx = ((s.x % spanX) + spanX) % spanX - w * 0.3;
    const sy = ((s.y % spanY) + spanY) % spanY - h * 0.3;
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = s.tint;
    ctx.beginPath();
    ctx.arc(sx, sy, s.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function renderSpaceScene(ctx, canvas, state) {
  const w = canvas.width;
  const h = canvas.height;
  if (state.nebulaBackdrop) ctx.drawImage(state.nebulaBackdrop, 0, 0, w, h);
  else { ctx.fillStyle = PALETTE.void; ctx.fillRect(0, 0, w, h); }

  const shakeX = Math.sin(state.time * 47.3) * state.camera.shake * 0.5;
  const shakeY = Math.cos(state.time * 53.7) * state.camera.shake * 0.5;
  const cx = w / 2 - state.camera.x + shakeX;
  const cy = h / 2 - state.camera.y + shakeY;

  const spanX = w * 1.6;
  const spanY = h * 1.6;
  for (const s of state.stars) {
    const sx = (((s.x - state.camera.x * s.depth) % spanX) + spanX) % spanX - w * 0.3;
    const sy = (((s.y - state.camera.y * s.depth) % spanY) + spanY) % spanY - h * 0.3;
    ctx.globalAlpha = 0.34 + (0.45 + 0.55 * Math.sin(state.time * 2.1 + s.phase)) * 0.66;
    ctx.fillStyle = s.tint;
    ctx.beginPath();
    ctx.arc(sx, sy, s.size, 0, Math.PI * 2);
    ctx.fill();
    if (s.crossFlare) {
      const sp = s.size * 3.8;
      ctx.strokeStyle = s.tint;
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(sx - sp, sy); ctx.lineTo(sx + sp, sy);
      ctx.moveTo(sx, sy - sp); ctx.lineTo(sx, sy + sp);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  drawStarlightLensFlare(ctx, w, h, cx, cy);

  ctx.save();
  ctx.translate(cx, cy);

  for (const nb of state.nebulae) {
    const grad = ctx.createRadialGradient(nb.x, nb.y, 20, nb.x, nb.y, nb.r);
    grad.addColorStop(0, nb.color);
    grad.addColorStop(1, 'rgba(4, 7, 16, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(nb.x, nb.y, nb.r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const dm of state.dust) {
    ctx.globalAlpha = dm.alpha;
    ctx.fillStyle = dm.tint;
    ctx.beginPath();
    ctx.arc(dm.x, dm.y, dm.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  drawOrbitalTracks(ctx, state);
  renderRouteOverlay(ctx, state);
  renderUmbraShadows(ctx, state);
  drawStarCorona(ctx, state);
  drawOutpost(ctx, state);
  drawJumpGate(ctx, state);
  drawBuoys(ctx, state);
  drawDerelicts(ctx, state);
  drawComets(ctx, state);
  drawPlanets(ctx, state);
  drawAsteroids3D(ctx, state);
  drawShockwaves(ctx, state);
  drawParticles(ctx, state);
  drawShipTrail(ctx, state);
  drawShipHero(ctx, state);
  renderRouteBadge(ctx, state);
  drawPopups(ctx, state);

  ctx.restore();
}

function drawStarlightLensFlare(ctx, w, h, starScreenX, starScreenY) {
  const dx = w * 0.5 - starScreenX;
  const dy = h * 0.5 - starScreenY;
  const dist = Math.hypot(dx, dy);
  if (dist > 2200 || dist < 10) return;
  ctx.save();
  const alpha = Math.max(0.05, 0.24 * (1 - dist / 2200));
  const nx = dx / dist;
  const ny = dy / dist;
  const grad = ctx.createLinearGradient(starScreenX, starScreenY, starScreenX + nx * 640, starScreenY + ny * 640);
  grad.addColorStop(0, `rgba(255, 224, 150, ${alpha.toFixed(2)})`);
  grad.addColorStop(0.5, `rgba(91, 231, 255, ${(alpha * 0.45).toFixed(2)})`);
  grad.addColorStop(1, 'rgba(91, 231, 255, 0)');
  ctx.strokeStyle = grad;
  ctx.lineWidth = 26;
  ctx.beginPath();
  ctx.moveTo(starScreenX, starScreenY);
  ctx.lineTo(starScreenX + nx * 640, starScreenY + ny * 640);
  ctx.stroke();
  ctx.restore();
}

function drawOrbitalTracks(ctx, state) {
  for (const z of WORLD_CONFIG.zones) {
    ctx.strokeStyle = z.color;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([12, 12]);
    ctx.beginPath();
    ctx.arc(0, 0, z.radius, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  for (const p of state.planets) {
    const r = Math.hypot(p.x, p.y);
    ctx.strokeStyle = 'rgba(154, 176, 206, 0.14)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawStarCorona(ctx, state) {
  const star = state.star;
  const scoopR = WORLD_CONFIG.solarScoopRadius;
  ctx.strokeStyle = 'rgba(255, 182, 72, 0.52)';
  ctx.lineWidth = 1.8;
  ctx.setLineDash([8, 7]);
  ctx.beginPath();
  ctx.arc(0, 0, scoopR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  const corona = ctx.createRadialGradient(0, 0, star.radius * 0.48, 0, 0, scoopR * 1.45);
  corona.addColorStop(0, 'rgba(255, 250, 215, 0.98)');
  corona.addColorStop(0.28, 'rgba(255, 194, 78, 0.68)');
  corona.addColorStop(0.58, 'rgba(255, 108, 56, 0.25)');
  corona.addColorStop(1, 'rgba(4, 7, 16, 0)');
  ctx.fillStyle = corona;
  ctx.beginPath();
  ctx.arc(0, 0, scoopR * 1.45, 0, Math.PI * 2);
  ctx.fill();

  const core = ctx.createRadialGradient(-22, -22, 12, 0, 0, star.radius);
  core.addColorStop(0, '#FFFDF4');
  core.addColorStop(0.65, '#FFD66E');
  core.addColorStop(1, '#FF842E');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(0, 0, star.radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = PALETTE.gold;
  ctx.font = '700 12px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${star.name.toUpperCase()} · SOLAR SCOOP ZONE`, 0, -scoopR - 12);
}

// Glowing Ancient Jump Gate / Warp Arch linking sectors
function drawJumpGate(ctx, state) {
  const gate = state.jumpGate;
  if (!gate) return;
  ctx.save();
  ctx.translate(gate.x, gate.y);

  // Shimmering cyan-violet warp portal iris
  const iris = ctx.createRadialGradient(0, 0, 10, 0, 0, 68);
  iris.addColorStop(0, 'rgba(215, 250, 255, 0.85)');
  iris.addColorStop(0.45, 'rgba(91, 231, 255, 0.45)');
  iris.addColorStop(0.8, 'rgba(168, 123, 255, 0.24)');
  iris.addColorStop(1, 'rgba(4, 7, 16, 0)');
  ctx.fillStyle = iris;
  ctx.beginPath();
  ctx.arc(0, 0, 68, 0, Math.PI * 2);
  ctx.fill();

  // Outer brass & cyan rotating warp arch ring segments
  ctx.save();
  ctx.rotate(state.time * 0.35);
  for (let i = 0; i < 4; i++) {
    const a0 = (i / 4) * Math.PI * 2 + 0.14;
    const a1 = ((i + 1) / 4) * Math.PI * 2 - 0.14;
    ctx.strokeStyle = i % 2 === 0 ? PALETTE.brass : PALETTE.cyan;
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.arc(0, 0, 56, a0, a1);
    ctx.stroke();
  }
  ctx.restore();

  // Inner counter-rotating chevron lock ring
  ctx.save();
  ctx.rotate(-state.time * 0.55);
  ctx.strokeStyle = PALETTE.cyan;
  ctx.lineWidth = 2.2;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.arc(0, 0, 38, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Pulsing warp chevrons
  for (let c = 0; c < 3; c++) {
    const off = -14 + ((state.time * 22 + c * 14) % 42);
    ctx.strokeStyle = 'rgba(235, 252, 255, 0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(off - 6, -9); ctx.lineTo(off + 2, 0); ctx.lineTo(off - 6, 9);
    ctx.stroke();
  }
  ctx.restore();

  // Crisp Jump Gate nameplate
  drawChamferedPanel(ctx, gate.x - 118, gate.y - 92, 236, 24, 6, 'rgba(7, 16, 32, 0.95)', PALETTE.brass, 1.5);
  ctx.fillStyle = PALETTE.cyan;
  ctx.font = '700 11px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(gate.label, gate.x, gate.y - 76);
}

function drawOutpost(ctx, state) {
  const op = state.outpost;
  ctx.save();
  ctx.translate(op.x, op.y);
  ctx.strokeStyle = 'rgba(216, 168, 92, 0.65)';
  ctx.lineWidth = 2.2;
  ctx.setLineDash([9, 6]);
  ctx.beginPath();
  ctx.arc(0, 0, op.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.rotate(state.time * 0.22);
  ctx.strokeStyle = '#7A99C4';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(-50, 0); ctx.lineTo(50, 0);
  ctx.moveTo(0, -50); ctx.lineTo(0, 50);
  ctx.stroke();

  ctx.fillStyle = '#18365A';
  ctx.strokeStyle = PALETTE.cyan;
  ctx.lineWidth = 1.6;
  ctx.fillRect(-58, -11, 20, 22); ctx.strokeRect(-58, -11, 20, 22);
  ctx.fillRect(38, -11, 20, 22); ctx.strokeRect(38, -11, 20, 22);

  ctx.fillStyle = PALETTE.deepNavy;
  ctx.strokeStyle = PALETTE.brass;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    if (i === 0) ctx.moveTo(Math.cos(a) * 26, Math.sin(a) * 26);
    else ctx.lineTo(Math.cos(a) * 26, Math.sin(a) * 26);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALETTE.amber;
  ctx.beginPath();
  ctx.arc(0, 0, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = PALETTE.amber;
  ctx.font = '700 13px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SOLACE STATION [SHIPYARD REFIT]', op.x, op.y - op.radius - 12);
}

function drawBuoys(ctx, state) {
  const r = WORLD_CONFIG.buoyRefuelRadius;
  for (const b of state.buoys) {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.strokeStyle = 'rgba(91, 231, 255, 0.56)';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = PALETTE.amber;
    ctx.strokeStyle = PALETTE.cyan;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, -13); ctx.lineTo(11, 0); ctx.lineTo(0, 13); ctx.lineTo(-11, 0); ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = PALETTE.cyan;
    ctx.font = '700 12px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${b.label} [REFUEL/SHELTER]`, b.x, b.y - 20);
  }
}

function drawDerelicts(ctx, state) {
  const blink = 0.45 + 0.55 * Math.sin(state.time * 5.2);
  for (const d of state.derelicts) {
    ctx.save();
    ctx.translate(d.x, d.y);
    if (!d.salvaged) {
      const pulseR = 16 + ((state.time * 28) % 34);
      ctx.strokeStyle = `rgba(255, 182, 72, ${(1 - (pulseR - 16) / 34) * 0.7})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, pulseR, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.rotate(d.rot);
    ctx.fillStyle = '#2B3A54';
    ctx.strokeStyle = d.salvaged ? '#586A85' : '#A9BEDE';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-18, -6); ctx.lineTo(14, -9); ctx.lineTo(20, 2); ctx.lineTo(4, 9); ctx.lineTo(-14, 7); ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (!d.salvaged) {
      ctx.globalAlpha = blink;
      ctx.fillStyle = PALETTE.amber;
      ctx.beginPath();
      ctx.arc(8, -2, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
    ctx.fillStyle = d.salvaged ? 'rgba(154, 176, 206, 0.5)' : PALETTE.amber;
    ctx.font = '700 11px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(d.salvaged ? `${d.name} [EMPTY]` : `${d.name} · SALVAGE`, d.x, d.y - 24);
  }
}

function drawComets(ctx, state) {
  for (const c of state.comets) {
    const speed = Math.hypot(c.vx, c.vy) || 1;
    const tx = -c.vx / speed;
    const ty = -c.vy / speed;
    const grad = ctx.createLinearGradient(c.x, c.y, c.x + tx * 150, c.y + ty * 150);
    grad.addColorStop(0, 'rgba(215, 248, 255, 0.9)');
    grad.addColorStop(0.45, 'rgba(91, 231, 255, 0.36)');
    grad.addColorStop(1, 'rgba(91, 231, 255, 0)');
    ctx.save();
    ctx.strokeStyle = grad;
    ctx.lineWidth = c.r * 1.45;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(c.x, c.y);
    ctx.lineTo(c.x + tx * 150, c.y + ty * 150);
    ctx.stroke();
    ctx.fillStyle = PALETTE.white;
    ctx.beginPath();
    ctx.arc(c.x, c.y, c.r * 0.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawPlanetRings(ctx, p, frontHalf, time) {
  ctx.save();
  ctx.rotate(p.ringTilt || -0.3);
  const start = frontHalf ? 0 : Math.PI;
  const end = frontHalf ? Math.PI : Math.PI * 2;
  const rx = p.radius * 2.12;
  const ry = p.radius * 0.47;

  ctx.strokeStyle = p.kind === 'singularity' ? 'rgba(255, 87, 107, 0.78)' : 'rgba(250, 224, 170, 0.68)';
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, start, end);
  ctx.stroke();

  ctx.strokeStyle = p.kind === 'singularity' ? 'rgba(168, 123, 255, 0.85)' : 'rgba(207, 138, 74, 0.56)';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx * 0.83, ry * 0.83, 0, start, end);
  ctx.stroke();

  // Glittering ring dust sparkles (strictly deterministic via trigonometric phase)
  if (frontHalf && p.kind === 'ringed') {
    ctx.fillStyle = '#FFF5DC';
    for (let i = 0; i < 22; i++) {
      const a = 0.12 + (i / 22) * (Math.PI - 0.24);
      const radScale = 0.84 + ((i * 7) % 10) * 0.025;
      ctx.globalAlpha = 0.4 + 0.55 * Math.abs(Math.sin(time * 2.4 + i * 1.7));
      ctx.beginPath();
      ctx.arc(Math.cos(a) * rx * radScale, Math.sin(a) * ry * radScale, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function drawPlanets(ctx, state) {
  const opticsRange = state.relics.deep_optics ? 55 : 0;
  const rangeBonus = (state.upgrades.scanner - 1) * 32 + opticsRange;

  for (const p of state.planets) {
    const effectiveRange = p.scanRadius + rangeBonus;
    ctx.save();
    ctx.translate(p.x, p.y);

    ctx.strokeStyle = 'rgba(244, 248, 255, 0.08)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius + 185, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = p.scanned ? 'rgba(28, 212, 184, 0.34)' : 'rgba(91, 231, 255, 0.56)';
    ctx.lineWidth = p.scanned ? 1.4 : 2.0;
    ctx.setLineDash(p.scanned ? [5, 7] : [10, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, effectiveRange, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    if (p.scanProgress > 0 && !p.scanned) {
      ctx.strokeStyle = PALETTE.cyan;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, effectiveRange, -Math.PI / 2, -Math.PI / 2 + p.scanProgress * Math.PI * 2);
      ctx.stroke();
    }

    if (p.hasRings) drawPlanetRings(ctx, p, false, state.time);

    const halo = ctx.createRadialGradient(0, 0, p.radius * 0.78, 0, 0, p.radius * 1.62);
    halo.addColorStop(0, `${p.atmoColor}66`);
    halo.addColorStop(1, 'rgba(4, 7, 16, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius * 1.62, 0, Math.PI * 2);
    ctx.fill();

    if (p.sprite) ctx.drawImage(p.sprite, -p.sprite.width / 2, -p.sprite.height / 2);

    if (p.kind === 'singularity') {
      ctx.save();
      ctx.rotate(p.ringTilt || 0.24);
      const jetGrad = ctx.createLinearGradient(0, -p.radius * 2.5, 0, p.radius * 2.5);
      jetGrad.addColorStop(0, 'rgba(168, 123, 255, 0)');
      jetGrad.addColorStop(0.35, 'rgba(91, 231, 255, 0.35)');
      jetGrad.addColorStop(0.5, 'rgba(255, 224, 240, 0.6)');
      jetGrad.addColorStop(0.65, 'rgba(91, 231, 255, 0.35)');
      jetGrad.addColorStop(1, 'rgba(168, 123, 255, 0)');
      ctx.fillStyle = jetGrad;
      ctx.beginPath();
      ctx.moveTo(-4, 0); ctx.lineTo(-15, -p.radius * 2.4); ctx.lineTo(15, -p.radius * 2.4);
      ctx.lineTo(4, 0); ctx.lineTo(15, p.radius * 2.4); ctx.lineTo(-15, p.radius * 2.4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    if (p.hasRings) drawPlanetRings(ctx, p, true, state.time);

    for (const m of p.moons) {
      const mx = Math.cos(m.angle) * m.dist;
      const my = Math.sin(m.angle) * m.dist;
      ctx.strokeStyle = 'rgba(244, 248, 255, 0.14)';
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

    ctx.textAlign = 'center';
    ctx.font = '700 14px "Segoe UI", sans-serif';
    ctx.fillStyle = p.scanned ? '#93F5E4' : PALETTE.white;
    ctx.fillText(p.scanned ? `${p.name} [CHARTED]` : `${p.name} · ${p.value} cr`, p.x, p.y - p.radius - 22);
  }
}

function drawAsteroids3D(ctx, state) {
  for (const a of state.asteroids) {
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(a.rot);
    if (a.sprite) {
      const dw = a.sprite.width * 0.5;
      const dh = a.sprite.height * 0.5;
      ctx.drawImage(a.sprite, -dw / 2, -dh / 2, dw, dh);
    }
    ctx.restore();
  }
}

function drawShockwaves(ctx, state) {
  for (const sw of state.shockwaves) {
    const a = Math.max(0, sw.life / sw.maxLife);
    ctx.save();
    ctx.globalAlpha = a * 0.9;
    ctx.strokeStyle = sw.color;
    ctx.lineWidth = 4 * a + 1.2;
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawParticles(ctx, state) {
  for (const pt of state.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawShipTrail(ctx, state) {
  const trail = state.ship.trail;
  if (trail.length < 2) return;
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 1; i < trail.length; i++) {
    const ratio = i / trail.length;
    ctx.strokeStyle = trail[i].thrusting
      ? `rgba(255, 182, 72, ${(ratio * 0.85).toFixed(2)})`
      : `rgba(91, 231, 255, ${(ratio * 0.62).toFixed(2)})`;
    ctx.lineWidth = 2 + ratio * 7.5;
    ctx.beginPath();
    ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
    ctx.lineTo(trail[i].x, trail[i].y);
    ctx.stroke();
    if (ratio > 0.45) {
      ctx.strokeStyle = `rgba(255, 248, 224, ${((ratio - 0.45) * 0.9).toFixed(2)})`;
      ctx.lineWidth = 1.5 + ratio * 2.2;
      ctx.beginPath();
      ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
      ctx.lineTo(trail[i].x, trail[i].y);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawShipHero(ctx, state) {
  const ship = state.ship;

  if (ship.scanningPlanetId !== null) {
    const p = state.planets[ship.scanningPlanetId];
    const ang = Math.atan2(p.y - ship.y, p.x - ship.x);
    const dist = Math.hypot(p.x - ship.x, p.y - ship.y);
    ctx.save();
    const grad = ctx.createLinearGradient(ship.x, ship.y, p.x, p.y);
    grad.addColorStop(0, 'rgba(91, 231, 255, 0.56)');
    grad.addColorStop(1, 'rgba(91, 231, 255, 0.12)');
    ctx.fillStyle = grad;
    ctx.strokeStyle = PALETTE.cyan;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(ship.x, ship.y);
    ctx.lineTo(p.x + Math.cos(ang + 0.46) * p.radius * 0.52, p.y + Math.sin(ang + 0.46) * p.radius * 0.52);
    ctx.lineTo(p.x + Math.cos(ang - 0.46) * p.radius * 0.52, p.y + Math.sin(ang - 0.46) * p.radius * 0.52);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    for (let k = 0; k < 4; k++) {
      const f = ((state.time * 1.2 + k / 4) % 1) * 0.84 + 0.12;
      ctx.strokeStyle = `rgba(220, 252, 255, ${((1 - f) * 0.95).toFixed(2)})`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(ship.x, ship.y, dist * f, ang - 0.22, ang + 0.22);
      ctx.stroke();
    }
    ctx.restore();
  }

  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > 28) {
    const vLen = Math.min(82, speed * 0.36);
    const vx = (ship.vx / speed) * vLen;
    const vy = (ship.vy / speed) * vLen;
    ctx.save();
    ctx.strokeStyle = 'rgba(91, 231, 255, 0.72)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(ship.x, ship.y);
    ctx.lineTo(ship.x + vx, ship.y + vy);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = PALETTE.cyan;
    ctx.beginPath();
    ctx.arc(ship.x + vx, ship.y + vy, 4.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  if (ship.scooping) {
    ctx.strokeStyle = 'rgba(255, 228, 158, 0.75)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ship.x, ship.y);
    ctx.lineTo(ship.x * 0.42, ship.y * 0.42);
    ctx.stroke();
  }

  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);

  if (ship.rcsSide !== 0) {
    const sy = ship.rcsSide;
    const rcsGrad = ctx.createLinearGradient(8, sy * 12, 8, sy * 38);
    rcsGrad.addColorStop(0, 'rgba(235, 252, 255, 0.95)');
    rcsGrad.addColorStop(0.5, 'rgba(91, 231, 255, 0.65)');
    rcsGrad.addColorStop(1, 'rgba(91, 231, 255, 0)');
    ctx.fillStyle = rcsGrad;
    ctx.beginPath();
    ctx.moveTo(5, sy * 11); ctx.lineTo(13, sy * 11); ctx.lineTo(18, sy * 36); ctx.lineTo(0, sy * 36); ctx.closePath();
    ctx.fill();
  }

  if (ship.thrusting) {
    const flame = 18 + Math.sin(state.time * 28) * 5;
    ctx.fillStyle = PALETTE.amber;
    ctx.beginPath();
    ctx.moveTo(-21, -11); ctx.lineTo(-21 - flame, -7); ctx.lineTo(-21, -3);
    ctx.moveTo(-21, 3); ctx.lineTo(-21 - flame, 7); ctx.lineTo(-21, 11);
    ctx.fill();
  }

  ctx.fillStyle = '#E4EEFA';
  ctx.strokeStyle = PALETTE.cyan;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(28, 0); ctx.lineTo(10, -8); ctx.lineTo(-6, -22); ctx.lineTo(-22, -19);
  ctx.lineTo(-16, -8); ctx.lineTo(-22, 0); ctx.lineTo(-16, 8); ctx.lineTo(-22, 19);
  ctx.lineTo(-6, 22); ctx.lineTo(10, 8); ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#1E314D';
  ctx.beginPath();
  ctx.moveTo(14, 0); ctx.lineTo(-8, -12); ctx.lineTo(-14, 0); ctx.lineTo(-8, 12); ctx.closePath();
  ctx.fill();

  ctx.fillStyle = PALETTE.cyan;
  ctx.fillRect(-21, -11, 6, 6);
  ctx.fillRect(-21, 5, 6, 6);
  ctx.fillStyle = PALETTE.brass;
  ctx.fillRect(-10, -4.5, 11, 9);
  ctx.fillStyle = PALETTE.cyan;
  ctx.beginPath();
  ctx.ellipse(11, 0, 7.5, 3.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPopups(ctx, state) {
  ctx.font = '700 14px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  for (const pop of state.popups) {
    ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, pop.x, pop.y);
  }
  ctx.globalAlpha = 1;
}
