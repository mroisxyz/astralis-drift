// Kepler Nocturne — Diegetic cockpit HUD, tactical sector radar, compass, and discovery log
window.KN = window.KN || {};

KN.drawHUD = function drawHUD(ctx, canvas, state) {
  const pal = KN.PALETTE;
  const ship = state.ship;

  // Directional compass arrows around ship
  KN.drawCompassMarkers(ctx, canvas, state);

  // Top-left Telemetry Instrument Cluster
  ctx.fillStyle = pal.panel;
  ctx.strokeStyle = 'rgba(76, 232, 255, 0.42)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(16, 16, 286, 150, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = pal.cyan;
  ctx.font = '700 10px "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('KSV-04 NOCTURNE  //  TELEMETRY', 30, 32);

  KN.drawGauge(ctx, 30, 50, 258, 11, ship.fuel / ship.maxFuel, ship.fuel < 25 ? pal.coral : pal.amber, `FUEL  ${Math.ceil(ship.fuel)} / ${ship.maxFuel}`);
  KN.drawGauge(ctx, 30, 82, 258, 11, ship.oxygen / ship.maxOxygen, ship.oxygen < 25 ? pal.coral : pal.cyan, `OXYGEN  ${Math.ceil(ship.oxygen)} / ${ship.maxOxygen}`);
  KN.drawGauge(ctx, 30, 114, 258, 7, ship.heat / 100, ship.heat > 65 ? pal.coral : pal.gold, `CORONA HEAT  ${Math.ceil(ship.heat)}%`);

  ctx.font = '700 12px "Segoe UI", sans-serif';
  ctx.fillStyle = pal.white;
  ctx.fillText(`CARGO ${state.cargo.length}   BANKED ${state.bankedCount}/6`, 30, 144);
  ctx.fillStyle = pal.amber;
  ctx.textAlign = 'right';
  ctx.fillText(`${state.credits} cr  ·  BUOYS [B]: ${ship.buoysLeft}`, 288, 144);
  ctx.textAlign = 'left';

  // Top-right Tactical Sector Radar
  const rx = canvas.width - 102;
  const ry = 102;
  const rr = 82;
  ctx.fillStyle = pal.panel;
  ctx.strokeStyle = 'rgba(76, 232, 255, 0.48)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(rx, ry, rr, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  const scale = (rr - 10) / KN.WORLD_CONFIG.sectorRadius;

  // Zone rings on radar
  ctx.strokeStyle = 'rgba(242, 247, 255, 0.1)';
  ctx.lineWidth = 1;
  for (const z of KN.WORLD_CONFIG.zones) {
    ctx.beginPath();
    ctx.arc(rx, ry, z.radius * scale, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Fuel return-range ring on radar
  const safeRange = KN.computeFuelRange(state);
  ctx.strokeStyle = 'rgba(255, 182, 72, 0.5)';
  ctx.setLineDash([3, 3]);
  ctx.beginPath();
  ctx.arc(rx + state.outpost.x * scale, ry + state.outpost.y * scale, Math.min(rr - 4, safeRange * scale), 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Kepler Prime center star
  ctx.fillStyle = pal.gold;
  ctx.beginPath();
  ctx.arc(rx, ry, 4.5, 0, Math.PI * 2);
  ctx.fill();

  // Solace Station diamond
  const ox = rx + state.outpost.x * scale;
  const oy = ry + state.outpost.y * scale;
  ctx.fillStyle = pal.amber;
  ctx.fillRect(ox - 3.5, oy - 3.5, 7, 7);

  // Relay Buoys
  for (const b of state.buoys) {
    ctx.fillStyle = pal.cyan;
    ctx.fillRect(rx + b.x * scale - 2.5, ry + b.y * scale - 2.5, 5, 5);
  }

  // Worlds
  for (const p of state.planets) {
    ctx.fillStyle = p.scanned ? 'rgba(242, 247, 255, 0.35)' : p.atmoColor;
    ctx.beginPath();
    ctx.arc(rx + p.x * scale, ry + p.y * scale, p.scanned ? 2.5 : 4.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Player ship dot
  ctx.fillStyle = pal.white;
  ctx.beginPath();
  ctx.arc(rx + ship.x * scale, ry + ship.y * scale, 3.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = pal.muted;
  ctx.font = '700 10px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SECTOR RADAR · FUEL RANGE', rx, ry + rr + 14);

  // Bottom-left Expedition Discovery Log
  ctx.fillStyle = pal.panel;
  ctx.strokeStyle = 'rgba(76, 232, 255, 0.36)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(16, canvas.height - 140, 468, 124, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = pal.cyan;
  ctx.font = '700 11px "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('EXPEDITION DISCOVERY LOG', 28, canvas.height - 120);

  ctx.font = '12px "Segoe UI", sans-serif';
  for (let i = 0; i < Math.min(4, state.log.length); i++) {
    const entry = state.log[i];
    if (entry.kind === 'relic') ctx.fillStyle = pal.amber;
    else if (entry.kind === 'discovery') ctx.fillStyle = pal.cyan;
    else ctx.fillStyle = i === 0 ? pal.white : 'rgba(242, 247, 255, 0.72)';
    ctx.fillText(`› ${entry.text}`, 28, canvas.height - 98 + i * 21);
  }

  // Top-center Relic Unlocked Card or Context Action Pill
  if (state.activeRelicBanner && state.mode === 'playing') {
    const b = state.activeRelicBanner;
    ctx.fillStyle = 'rgba(10, 22, 42, 0.94)';
    ctx.strokeStyle = pal.amber;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(canvas.width / 2 - 220, 16, 440, 62, 10);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = pal.amber;
    ctx.font = '700 11px "Segoe UI", sans-serif';
    ctx.fillText(`RELIC UNLOCKED AT ${b.world.toUpperCase()}`, canvas.width / 2, 35);
    ctx.fillStyle = pal.white;
    ctx.font = '700 15px "Segoe UI", sans-serif';
    ctx.fillText(`${b.name}  —  ${b.effect}`, canvas.width / 2, 58);
  } else if (state.mode === 'playing') {
    const opticsRange = state.relics.deep_optics ? 55 : 0;
    const rangeBonus = (state.upgrades.scanner - 1) * 32 + opticsRange;
    const inRange = state.planets.find(
      (p) => !p.scanned && Math.hypot(p.x - ship.x, p.y - ship.y) <= p.scanRadius + rangeBonus
    );
    let bannerText = null;
    let bannerColor = pal.cyan;
    if (ship.scooping) {
      bannerText = 'SOLAR SCOOPING FUEL  ·  WATCH CORONA HEAT';
      bannerColor = pal.amber;
    } else if (inRange) {
      const pct = Math.round(inRange.scanProgress * 100);
      bannerText = pct > 0
        ? `SCANNING ${inRange.name.toUpperCase()}  (${pct}%)`
        : `HOLD [SPACE] TO SCAN ${inRange.name.toUpperCase()}`;
    }
    if (bannerText) {
      ctx.fillStyle = 'rgba(7, 14, 28, 0.88)';
      ctx.strokeStyle = bannerColor;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(canvas.width / 2 - 190, 18, 380, 34, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = bannerColor;
      ctx.font = '700 13px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(bannerText, canvas.width / 2, 40);
    }
  }
};

KN.drawGauge = function drawGauge(ctx, x, y, w, h, ratio, color, label) {
  const clamped = Math.max(0, Math.min(1, ratio));
  ctx.fillStyle = KN.PALETTE.white;
  ctx.font = '700 10px "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y - 4);
  ctx.fillStyle = 'rgba(5, 8, 17, 0.85)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * clamped, h);
  ctx.strokeStyle = 'rgba(242, 247, 255, 0.2)';
  ctx.strokeRect(x, y, w, h);
};

KN.drawCompassMarkers = function drawCompassMarkers(ctx, canvas, state) {
  const ship = state.ship;
  const cx = canvas.width / 2;
  const cy = canvas.height / 2;

  let nearest = null;
  let bestDist = Infinity;
  for (const p of state.planets) {
    if (p.scanned) continue;
    const d = Math.hypot(p.x - ship.x, p.y - ship.y);
    if (d < bestDist) {
      bestDist = d;
      nearest = p;
    }
  }
  if (nearest && bestDist > 190) {
    const ang = Math.atan2(nearest.y - ship.y, nearest.x - ship.x);
    KN.drawArrow(ctx, cx + Math.cos(ang) * 86, cy + Math.sin(ang) * 86, ang, KN.PALETTE.cyan);
  }
  const homeDist = Math.hypot(ship.x - state.outpost.x, ship.y - state.outpost.y);
  if (homeDist > 210) {
    const ang = Math.atan2(state.outpost.y - ship.y, state.outpost.x - ship.x);
    KN.drawArrow(ctx, cx + Math.cos(ang) * 68, cy + Math.sin(ang) * 68, ang, KN.PALETTE.amber);
  }
};

KN.drawArrow = function drawArrow(ctx, x, y, angle, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(9, 0);
  ctx.lineTo(-5, -5.5);
  ctx.lineTo(-2, 0);
  ctx.lineTo(-5, 5.5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
};
