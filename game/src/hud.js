// Kepler Nocturne V3 — High-contrast diegetic HUD, Solar Flare clock, Sector Radar, and Discovery Log

function drawHUD(ctx, canvas, state) {
  const pal = PALETTE;
  const ship = state.ship;

  if (state.viewMode === 'space' && !state.starChartOpen) {
    drawCompassMarkers(ctx, canvas, state);
  }

  // 1. Top-left Telemetry Instrument Cluster (legible even at 768x480!)
  const activeRelicTags = Object.keys(state.relics).map((id) => {
    const map = {
      heat_shield: 'THERMAL',
      cryo_scrubber: 'CRYO-O2',
      fuel_injector: 'HE3-FUEL',
      relay_core: 'RELAYS+2',
      deep_optics: 'OPTICS+',
      slipstream: 'SLIPSTRM',
    };
    return map[id] || id.toUpperCase();
  });
  const panelH = activeRelicTags.length > 0 ? 184 : 158;
  ctx.fillStyle = pal.panel;
  ctx.strokeStyle = 'rgba(76, 232, 255, 0.56)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(16, 16, 302, panelH, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = pal.cyan;
  ctx.font = '700 11px "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  const modeTag = state.viewMode === 'surface' ? 'NR-04 ROVER // SURFACE' : 'KSV-04 NOCTURNE // TELEMETRY';
  ctx.fillText(modeTag, 30, 34);

  drawGauge(ctx, 30, 54, 274, 12, ship.fuel / ship.maxFuel, ship.fuel < 26 ? pal.coral : pal.amber, `FUEL  ${Math.ceil(ship.fuel)} / ${ship.maxFuel}`);
  drawGauge(ctx, 30, 88, 274, 12, ship.oxygen / ship.maxOxygen, ship.oxygen < 26 ? pal.coral : pal.cyan, `OXYGEN  ${Math.ceil(ship.oxygen)} / ${ship.maxOxygen}`);
  drawGauge(ctx, 30, 122, 274, 8, ship.heat / 100, ship.heat > 60 ? pal.coral : pal.gold, `CORONA HEAT  ${Math.ceil(ship.heat)}%`);

  ctx.font = '700 12px "Segoe UI", sans-serif';
  ctx.fillStyle = pal.white;
  const relicCount = activeRelicTags.length;
  ctx.fillText(`SAMPLES ${state.bankedCount}/6 · RELICS ${relicCount}/6`, 30, 154);
  ctx.fillStyle = pal.amber;
  ctx.textAlign = 'right';
  ctx.fillText(`${state.credits} cr · [B]:${ship.buoysLeft}`, 304, 154);
  ctx.textAlign = 'left';

  if (activeRelicTags.length > 0) {
    let rxCursor = 30;
    ctx.font = '700 10px "Segoe UI", sans-serif';
    for (const tag of activeRelicTags.slice(0, 4)) {
      const tw = ctx.measureText(tag).width + 12;
      ctx.fillStyle = 'rgba(255, 182, 72, 0.16)';
      ctx.strokeStyle = 'rgba(255, 182, 72, 0.72)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.roundRect(rxCursor, 165, tw, 18, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = pal.gold;
      ctx.fillText(tag, rxCursor + 6, 178);
      rxCursor += tw + 6;
    }
  }

  // 2. Top-center Solar CME / Flare Countdown Badge
  drawSolarFlareBadge(ctx, canvas, state);

  // 3. Top-right Tactical Sector Radar (or Surface Profile Radar)
  drawTacticalRadar(ctx, canvas, state);

  // 4. Bottom-left Expedition Discovery Log
  drawDiscoveryLog(ctx, canvas, state);

  // 5. Relic Unlocked Card or Context Action Pill
  drawRelicOrActionBanner(ctx, canvas, state);
}

function drawSolarFlareBadge(ctx, canvas, state) {
  const flare = state.flare;
  const cx = canvas.width / 2;
  const active = flare.active;
  const label = active
    ? `SOLAR CME ACTIVE · SHELTER NOW (${Math.ceil(flare.surgeRemaining)}s)`
    : `FLARE CYCLE ${formatFlareClock(flare.countdown)}  ·  [TAB] STAR-CHART`;

  ctx.font = '700 12px "Segoe UI", sans-serif';
  const boxW = active ? 350 : 326;
  ctx.fillStyle = active ? 'rgba(54, 10, 20, 0.94)' : 'rgba(8, 16, 32, 0.92)';
  ctx.strokeStyle = active ? PALETTE.coral : PALETTE.amber;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.roundRect(cx - boxW / 2, 14, boxW, 30, 8);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = active ? '#FFD8DF' : PALETTE.amber;
  ctx.textAlign = 'center';
  ctx.fillText(label, cx, 33);
}

function drawTacticalRadar(ctx, canvas, state) {
  const pal = PALETTE;
  const ship = state.ship;
  const rx = canvas.width - 102;
  const ry = 102;
  const rr = 82;

  ctx.fillStyle = pal.panel;
  ctx.strokeStyle = 'rgba(76, 232, 255, 0.56)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(rx, ry, rr, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  const scale = (rr - 10) / WORLD_CONFIG.sectorRadius;

  for (const z of WORLD_CONFIG.zones) {
    ctx.strokeStyle = z.color;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(rx, ry, z.radius * scale, 0, Math.PI * 2);
    ctx.stroke();
  }

  // High-contrast Point of No Return ring on radar
  const safeRange = computeFuelReturnRange(state);
  ctx.strokeStyle = 'rgba(255, 182, 72, 0.85)';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.arc(rx + state.outpost.x * scale, ry + state.outpost.y * scale, Math.min(rr - 4, safeRange * scale), 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Active CME wavefront ring on radar
  if (state.flare.active) {
    ctx.strokeStyle = PALETTE.coral;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(rx, ry, Math.min(rr - 2, state.flare.waveRadius * scale), 0, Math.PI * 2);
    ctx.stroke();
  }

  // Kepler Prime center star
  ctx.fillStyle = pal.gold;
  ctx.beginPath();
  ctx.arc(rx, ry, 4.8, 0, Math.PI * 2);
  ctx.fill();

  // Solace Station diamond
  const ox = rx + state.outpost.x * scale;
  const oy = ry + state.outpost.y * scale;
  ctx.fillStyle = pal.amber;
  ctx.fillRect(ox - 4, oy - 4, 8, 8);

  for (const b of state.buoys) {
    ctx.fillStyle = pal.cyan;
    ctx.fillRect(rx + b.x * scale - 3, ry + b.y * scale - 3, 6, 6);
  }

  for (const p of state.planets) {
    ctx.fillStyle = p.scanned ? 'rgba(28, 212, 184, 0.5)' : p.atmoColor;
    ctx.beginPath();
    ctx.arc(rx + p.x * scale, ry + p.y * scale, p.scanned ? 2.8 : 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = pal.white;
  ctx.beginPath();
  ctx.arc(rx + ship.x * scale, ry + ship.y * scale, 3.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = pal.white;
  ctx.font = '700 10px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SECTOR RADAR · FUEL RANGE', rx, ry + rr + 15);
}

function drawDiscoveryLog(ctx, canvas, state) {
  const pal = PALETTE;
  ctx.fillStyle = pal.panel;
  ctx.strokeStyle = 'rgba(76, 232, 255, 0.44)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(16, canvas.height - 144, 494, 128, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = pal.cyan;
  ctx.font = '700 11px "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('EXPEDITION DISCOVERY LOG', 28, canvas.height - 123);

  ctx.font = '12.5px "Segoe UI", sans-serif';
  for (let i = 0; i < Math.min(4, state.log.length); i++) {
    const entry = state.log[i];
    if (entry.kind === 'relic') ctx.fillStyle = pal.amber;
    else if (entry.kind === 'warning') ctx.fillStyle = pal.coral;
    else if (entry.kind === 'discovery') ctx.fillStyle = pal.cyan;
    else ctx.fillStyle = i === 0 ? pal.white : 'rgba(244, 248, 255, 0.78)';
    ctx.fillText(`› ${entry.text}`, 28, canvas.height - 100 + i * 22);
  }
}

function drawRelicOrActionBanner(ctx, canvas, state) {
  const pal = PALETTE;
  const cx = canvas.width / 2;

  if (state.activeRelicBanner && state.mode === 'playing') {
    const b = state.activeRelicBanner;
    ctx.fillStyle = 'rgba(10, 22, 42, 0.95)';
    ctx.strokeStyle = pal.amber;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(cx - 240, 52, 480, 66, 10);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = pal.amber;
    ctx.font = '700 12px "Segoe UI", sans-serif';
    ctx.fillText(`RELIC UNLOCKED AT ${b.world.toUpperCase()}`, cx, 73);
    ctx.fillStyle = pal.white;
    ctx.font = '700 15px "Segoe UI", sans-serif';
    ctx.fillText(`${b.name}  —  ${b.effect}`, cx, 98);
    return;
  }

  if (state.mode !== 'playing' || state.starChartOpen) return;

  let bannerText = null;
  let bannerColor = pal.cyan;

  if (state.viewMode === 'surface' && state.surface) {
    const rover = state.surface.rover;
    const nearSite = state.surface.sites.find(
      (s) => !s.collected && Math.hypot(s.x - rover.x, s.y - rover.y) < 185
    );
    if (nearSite) {
      bannerText = `HOLD [SPACE] TO EXTRACT ${nearSite.label}`;
    } else {
      bannerText = `SURFACE EXPEDITION: ${state.surface.planet.name.toUpperCase()} · [L] LAUNCH TO ORBIT`;
      bannerColor = pal.amber;
    }
  } else {
    const ship = state.ship;
    const opticsRange = state.relics.deep_optics ? 55 : 0;
    const rangeBonus = (state.upgrades.scanner - 1) * 32 + opticsRange;
    const inScan = state.planets.find(
      (p) => !p.scanned && Math.hypot(p.x - ship.x, p.y - ship.y) <= p.scanRadius + rangeBonus
    );
    const landable = findLandablePlanet(state);
    if (ship.scooping) {
      bannerText = 'SOLAR SCOOPING FUEL · WATCH CORONA HEAT';
      bannerColor = pal.amber;
    } else if (inScan) {
      const pct = Math.round(inScan.scanProgress * 100);
      bannerText = pct > 0
        ? `SCANNING ${inScan.name.toUpperCase()} (${pct}%) · [L] LAND ROVER`
        : `[SPACE] SCAN ${inScan.name.toUpperCase()} · [L] LAND ON SURFACE`;
    } else if (landable) {
      bannerText = `IN ORBIT ABOVE ${landable.name.toUpperCase()} · PRESS [L] TO LAND ROVER`;
      bannerColor = pal.amber;
    }
  }

  if (bannerText) {
    ctx.fillStyle = 'rgba(7, 14, 28, 0.92)';
    ctx.strokeStyle = bannerColor;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(cx - 235, 52, 470, 34, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = bannerColor;
    ctx.font = '700 13px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(bannerText, cx, 74);
  }
}

function drawGauge(ctx, x, y, w, h, ratio, color, label) {
  const clamped = Math.max(0, Math.min(1, ratio));
  ctx.fillStyle = PALETTE.white;
  ctx.font = '700 11px "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y - 4);
  ctx.fillStyle = 'rgba(4, 7, 16, 0.9)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * clamped, h);
  ctx.strokeStyle = 'rgba(244, 248, 255, 0.28)';
  ctx.strokeRect(x, y, w, h);
}

function drawCompassMarkers(ctx, canvas, state) {
  const ship = state.ship;
  const cx = canvas.width / 2;
  const cy = canvas.height / 2;

  const nearest = findNearestUnscannedWorld(state);
  if (nearest) {
    const d = Math.hypot(nearest.x - ship.x, nearest.y - ship.y);
    if (d > 200) {
      const ang = Math.atan2(nearest.y - ship.y, nearest.x - ship.x);
      drawCompassArrow(ctx, cx + Math.cos(ang) * 94, cy + Math.sin(ang) * 94, ang, PALETTE.cyan);
    }
  }
  const homeDist = Math.hypot(ship.x - state.outpost.x, ship.y - state.outpost.y);
  if (homeDist > 215) {
    const ang = Math.atan2(state.outpost.y - ship.y, state.outpost.x - ship.x);
    drawCompassArrow(ctx, cx + Math.cos(ang) * 74, cy + Math.sin(ang) * 74, ang, PALETTE.amber);
  }
}

function drawCompassArrow(ctx, x, y, angle, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(10, 0);
  ctx.lineTo(-6, -6);
  ctx.lineTo(-2, 0);
  ctx.lineTo(-6, 6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
