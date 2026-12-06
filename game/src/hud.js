// Kepler Nocturne V4 — Bespoke Chamfered Brass-and-Cyan Cartographer Avionics HUD

function drawHUD(ctx, canvas, state) {
  const pal = PALETTE;
  const ship = state.ship;
  const summary = getCodexSummary(state);

  if (state.viewMode === 'space' && !state.starChartOpen) {
    drawCompassMarkers(ctx, canvas, state);
  }

  // 1. Top-left Chamfered Brass-and-Cyan Avionics Telemetry Frame
  const relicMap = {
    heat_shield: 'THERMAL', cryo_scrubber: 'CRYO-O2', fuel_injector: 'HE3-FUEL',
    relay_core: 'RELAYS+2', deep_optics: 'OPTICS+', slipstream: 'SLIPSTRM',
  };
  const activeRelics = Object.keys(state.relics).map((id) => relicMap[id] || id.toUpperCase());
  const panelH = activeRelics.length > 0 ? 192 : 164;
  drawChamferedPanel(ctx, 16, 14, 314, panelH, 12, pal.panel, pal.brass, 1.8);

  const secNum = (state.sectorId || 0) + 1;
  ctx.fillStyle = pal.cyan;
  ctx.font = '700 11px "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  const hdr = state.viewMode === 'surface'
    ? `NR-04 ROVER // SECTOR ${secNum}/4 · 18 WORLDS`
    : `KSV-04 NOCTURNE // SECTOR ${secNum}/4 · 18 WORLDS`;
  ctx.fillText(hdr, 30, 33);

  drawMicroTickGauge(ctx, 30, 52, 286, 12, ship.fuel / ship.maxFuel, ship.fuel < 26 ? pal.coral : pal.amber, `FUEL  ${Math.ceil(ship.fuel)} / ${ship.maxFuel}`);
  drawMicroTickGauge(ctx, 30, 86, 286, 12, ship.oxygen / ship.maxOxygen, ship.oxygen < 26 ? pal.coral : pal.cyan, `OXYGEN  ${Math.ceil(ship.oxygen)} / ${ship.maxOxygen}`);
  drawMicroTickGauge(ctx, 30, 120, 286, 9, ship.heat / 100, ship.heat > 60 ? pal.coral : pal.gold, `CORONA HEAT  ${Math.ceil(ship.heat)}%`);

  ctx.font = '700 11.5px "Segoe UI", sans-serif';
  ctx.fillStyle = pal.white;
  ctx.fillText(`CODEX ${summary.worldsCharted}/${summary.totalWorlds} · CORES ${summary.coresDrilled}/${summary.totalSites}`, 30, 154);
  ctx.fillStyle = pal.amber;
  ctx.textAlign = 'right';
  ctx.fillText(`${state.credits} cr · [B]:${ship.buoysLeft}`, 316, 154);
  ctx.textAlign = 'left';

  if (activeRelics.length > 0) {
    let rxCursor = 30;
    ctx.font = '700 10px "Segoe UI", sans-serif';
    for (const tag of activeRelics.slice(0, 4)) {
      const tw = ctx.measureText(tag).width + 12;
      drawChamferedPanel(ctx, rxCursor, 166, tw, 20, 4, 'rgba(216, 168, 92, 0.16)', pal.brass, 1.1);
      ctx.fillStyle = pal.gold;
      ctx.fillText(tag, rxCursor + 6, 180);
      rxCursor += tw + 6;
    }
  }

  // 2. Top-center Solar CME Countdown & Atlas Bar
  drawSolarFlareBadge(ctx, canvas, state);

  // 3. Top-right Astrolabe Sector Radar
  drawTacticalRadar(ctx, canvas, state);

  // 4. Bottom-left Specimen-Icon Discovery Log
  drawDiscoveryLog(ctx, canvas, state);

  // 5. Relic Card or Context Action Pill
  drawRelicOrActionBanner(ctx, canvas, state);
}

function drawMicroTickGauge(ctx, x, y, w, h, ratio, color, label) {
  const clamped = Math.max(0, Math.min(1, ratio));
  ctx.fillStyle = PALETTE.white;
  ctx.font = '700 10.5px "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y - 4);
  ctx.fillStyle = 'rgba(4, 7, 16, 0.92)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * clamped, h);

  // Segmented instrument micro-ticks
  ctx.strokeStyle = 'rgba(4, 7, 16, 0.58)';
  ctx.lineWidth = 1.2;
  for (let i = 1; i < 10; i++) {
    const tx = x + (w * i) / 10;
    ctx.beginPath();
    ctx.moveTo(tx, y); ctx.lineTo(tx, y + h);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(216, 168, 92, 0.55)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, w, h);
}

function drawSolarFlareBadge(ctx, canvas, state) {
  const flare = state.flare;
  const cx = canvas.width / 2;
  const active = flare.active;
  const label = active
    ? (state.ship.inUmbra
        ? `UMBRA SHELTER ACTIVE · CME WAVE (${Math.ceil(flare.surgeRemaining)}s)`
        : `SOLAR CME ACTIVE · SEEK UMBRA SHELTER (${Math.ceil(flare.surgeRemaining)}s)`)
    : `FLARE CYCLE ${formatFlareClock(flare.countdown)} · [TAB] GRAND ATLAS`;
  const boxW = active ? 392 : 346;
  const fill = active ? (state.ship.inUmbra ? 'rgba(6, 28, 36, 0.96)' : 'rgba(54, 10, 20, 0.96)') : PALETTE.panel;
  const stroke = active ? (state.ship.inUmbra ? PALETTE.teal : PALETTE.coral) : PALETTE.brass;

  drawChamferedPanel(ctx, cx - boxW / 2, 14, boxW, 30, 8, fill, stroke, 1.8);
  ctx.fillStyle = active ? (state.ship.inUmbra ? '#A2FFF2' : '#FFE0E6') : PALETTE.gold;
  ctx.font = '700 12px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, cx, 33);
}

function drawTacticalRadar(ctx, canvas, state) {
  const pal = PALETTE;
  const ship = state.ship;
  const rx = canvas.width - 102;
  const ry = 100;
  const rr = 80;

  ctx.fillStyle = pal.panel;
  ctx.strokeStyle = pal.brass;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(rx, ry, rr, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Inner astrolabe degree ring
  ctx.strokeStyle = 'rgba(91, 231, 255, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(rx, ry, rr - 5, 0, Math.PI * 2);
  ctx.stroke();

  const scale = (rr - 10) / WORLD_CONFIG.sectorRadius;
  for (const z of WORLD_CONFIG.zones) {
    ctx.strokeStyle = z.color;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(rx, ry, z.radius * scale, 0, Math.PI * 2);
    ctx.stroke();
  }

  const safeRange = computeFuelReturnRange(state);
  ctx.strokeStyle = 'rgba(255, 182, 72, 0.85)';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.arc(rx + state.outpost.x * scale, ry + state.outpost.y * scale, Math.min(rr - 5, safeRange * scale), 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  if (state.flare.active) {
    ctx.strokeStyle = pal.coral;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(rx, ry, Math.min(rr - 3, state.flare.waveRadius * scale), 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.fillStyle = pal.gold;
  ctx.beginPath();
  ctx.arc(rx, ry, 4.6, 0, Math.PI * 2);
  ctx.fill();

  const ox = rx + state.outpost.x * scale;
  const oy = ry + state.outpost.y * scale;
  ctx.fillStyle = pal.amber;
  ctx.fillRect(ox - 3.5, oy - 3.5, 7, 7);

  if (state.jumpGate) {
    ctx.strokeStyle = pal.cyan;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(rx + state.jumpGate.x * scale, ry + state.jumpGate.y * scale, 4.5, 0, Math.PI * 2);
    ctx.stroke();
  }

  for (const b of state.buoys) {
    ctx.fillStyle = pal.cyan;
    ctx.fillRect(rx + b.x * scale - 2.5, ry + b.y * scale - 2.5, 5, 5);
  }
  for (const p of state.planets) {
    ctx.fillStyle = p.scanned ? 'rgba(28, 212, 184, 0.55)' : p.atmoColor;
    ctx.beginPath();
    ctx.arc(rx + p.x * scale, ry + p.y * scale, p.scanned ? 2.6 : 4.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = pal.white;
  ctx.beginPath();
  ctx.arc(rx + ship.x * scale, ry + ship.y * scale, 3.6, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = pal.gold;
  ctx.font = '700 10px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ASTROLABE RADAR · PNR', rx, ry + rr + 14);
}

function drawDiscoveryLog(ctx, canvas, state) {
  const pal = PALETTE;
  const x = 16;
  const y = canvas.height - 146;
  drawChamferedPanel(ctx, x, y, 504, 130, 12, pal.panel, pal.brass, 1.6);

  ctx.fillStyle = pal.cyan;
  ctx.font = '700 11px "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('FIELD CODEX // DISCOVERY LOG', x + 16, y + 21);

  ctx.font = '12.5px "Segoe UI", sans-serif';
  for (let i = 0; i < Math.min(4, state.log.length); i++) {
    const entry = state.log[i];
    const rowY = y + 45 + i * 22;
    drawSpecimenIcon(ctx, x + 22, rowY - 4, entry.icon || 'crystal');
    if (entry.kind === 'relic') ctx.fillStyle = pal.amber;
    else if (entry.kind === 'warning') ctx.fillStyle = pal.coral;
    else if (entry.kind === 'discovery') ctx.fillStyle = pal.cyan;
    else ctx.fillStyle = i === 0 ? pal.white : 'rgba(244, 248, 255, 0.8)';
    ctx.fillText(entry.text, x + 36, rowY);
  }
}

function drawRelicOrActionBanner(ctx, canvas, state) {
  const pal = PALETTE;
  const cx = canvas.width / 2;

  if (state.activeRelicBanner && state.mode === 'playing') {
    const b = state.activeRelicBanner;
    drawChamferedPanel(ctx, cx - 244, 52, 488, 66, 10, 'rgba(8, 18, 36, 0.96)', pal.brass, 2.2);
    ctx.textAlign = 'center';
    ctx.fillStyle = pal.amber;
    ctx.font = '700 12px "Segoe UI", sans-serif';
    ctx.fillText(`RELIC UNLOCKED AT ${b.world.toUpperCase()}`, cx, 73);
    ctx.fillStyle = pal.white;
    ctx.font = '700 15px "Segoe UI", sans-serif';
    ctx.fillText(`${b.name} — ${b.effect}`, cx, 98);
    return;
  }

  if (state.mode !== 'playing' || state.starChartOpen) return;

  let bannerText = null;
  let bannerColor = pal.cyan;
  if (state.viewMode === 'surface' && state.surface) {
    const rover = state.surface.rover;
    const nearSite = state.surface.sites.find((s) => !s.collected && Math.hypot(s.x - rover.x, s.y - rover.y) < 195);
    bannerText = nearSite ? `HOLD [SPACE] TO CORE-DRILL ${nearSite.label}` : `SURFACE: ${state.surface.planet.name.toUpperCase()} · [L] LAUNCH TO ORBIT`;
    if (!nearSite) bannerColor = pal.amber;
  } else {
    const ship = state.ship;
    const rangeBonus = (state.upgrades.scanner - 1) * 32 + (state.relics.deep_optics ? 55 : 0);
    const inScan = state.planets.find((p) => !p.scanned && Math.hypot(p.x - ship.x, p.y - ship.y) <= p.scanRadius + rangeBonus);
    const landable = findLandablePlanet(state);
    if (isNearJumpGate(state)) {
      bannerText = `AT WARP ARCH · PRESS [J] TO JUMP SECTOR`;
      bannerColor = pal.amber;
    } else if (ship.inUmbra && state.flare.active) {
      bannerText = 'INSIDE PLANET UMBRA — RADIATION BLOCKED · PLOT EVAC TO RELAY-1';
      bannerColor = pal.teal;
    } else if (ship.scooping) {
      bannerText = 'SOLAR SCOOPING FUEL · WATCH CORONA HEAT';
      bannerColor = pal.amber;
    } else if (inScan) {
      const pct = Math.round(inScan.scanProgress * 100);
      bannerText = pct > 0 ? `SCANNING ${inScan.name.toUpperCase()} (${pct}%) · [L] LAND ROVER` : `[SPACE] SCAN ${inScan.name.toUpperCase()} · [L] LAND ON SURFACE`;
    } else if (landable) {
      bannerText = `IN ORBIT ABOVE ${landable.name.toUpperCase()} · PRESS [L] TO LAND ROVER`;
      bannerColor = pal.amber;
    }
  }

  if (bannerText) {
    drawChamferedPanel(ctx, cx - 246, 52, 492, 34, 8, 'rgba(7, 15, 30, 0.94)', bannerColor, 1.8);
    ctx.fillStyle = bannerColor;
    ctx.font = '700 12.5px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(bannerText, cx, 74);
  }
}

function drawCompassMarkers(ctx, canvas, state) {
  const ship = state.ship;
  const cx = canvas.width / 2;
  const cy = canvas.height / 2;
  const nearest = findNearestUnscannedWorld(state);
  if (nearest && Math.hypot(nearest.x - ship.x, nearest.y - ship.y) > 200) {
    const a = Math.atan2(nearest.y - ship.y, nearest.x - ship.x);
    drawCompassArrow(ctx, cx + Math.cos(a) * 94, cy + Math.sin(a) * 94, a, PALETTE.cyan);
  }
  if (Math.hypot(ship.x - state.outpost.x, ship.y - state.outpost.y) > 215) {
    const a = Math.atan2(state.outpost.y - ship.y, state.outpost.x - ship.x);
    drawCompassArrow(ctx, cx + Math.cos(a) * 74, cy + Math.sin(a) * 74, a, PALETTE.amber);
  }
}

function drawCompassArrow(ctx, x, y, angle, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(10, 0); ctx.lineTo(-6, -6); ctx.lineTo(-2, 0); ctx.lineTo(-6, 6); ctx.closePath();
  ctx.fill();
  ctx.restore();
}
