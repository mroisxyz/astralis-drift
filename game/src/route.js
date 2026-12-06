// Kepler Nocturne V4 — Plotted routes, Umbra Shadow-Hopping, Solar CME clock, and 4-Sector Grand Atlas

function computeFuelReturnRange(state) {
  const ship = state.ship;
  const fuelBurn = state.relics.fuel_injector ? 4.9 : 6.3;
  const topSpeed = (300 + (state.upgrades.thrusters - 1) * 56) * (state.relics.slipstream ? 1.25 : 1);
  return Math.max(120, (ship.fuel / fuelBurn) * topSpeed * 0.64);
}

function findNearestSafeHub(state) {
  let best = { x: state.outpost.x, y: state.outpost.y, name: state.outpost.name };
  let bestDist = Math.hypot(state.ship.x - best.x, state.ship.y - best.y);
  for (const b of state.buoys) {
    const d = Math.hypot(state.ship.x - b.x, state.ship.y - b.y);
    if (d < bestDist) {
      bestDist = d;
      best = { x: b.x, y: b.y, name: b.label };
    }
  }
  return { hub: best, dist: bestDist };
}

function isShipInUmbraShadow(state) {
  const ship = state.ship;
  for (const p of state.planets) {
    if (p.kind === 'singularity') continue;
    const distP = Math.hypot(p.x, p.y) || 1;
    const ux = p.x / distP;
    const uy = p.y / distP;
    const relX = ship.x - p.x;
    const relY = ship.y - p.y;
    const proj = relX * ux + relY * uy;
    const perp = Math.abs(relX * -uy + relY * ux);
    if (proj > p.radius * 0.35 && proj < 390 && perp < p.radius * 1.1) {
      return p;
    }
  }
  return null;
}

function computeRoutePlan(state) {
  const ship = state.ship;
  const fuelBurn = state.relics.fuel_injector ? 4.9 : 6.3;
  const cruiseSpeed = (240 + (state.upgrades.thrusters - 1) * 44) * (state.relics.slipstream ? 1.2 : 1);
  const nearestHub = findNearestSafeHub(state);
  const nearestWorld = findNearestUnscannedWorld(state);
  const mustReturn = ship.fuel < 32 || ship.oxygen < 32 || (!nearestWorld && state.cargo.length > 0);

  let target = nearestWorld || nearestHub.hub;
  let urgent = false;
  if (state.routeOverrideTarget) {
    target = state.routeOverrideTarget;
    urgent = Boolean(state.routeOverrideUrgent);
  } else if (mustReturn) {
    target = nearestHub.hub;
    urgent = true;
  }

  const dist = Math.hypot(target.x - ship.x, target.y - ship.y);
  const etaSeconds = Math.max(4, Math.round(dist / (cruiseSpeed * 0.34)));
  const fuelCost = Math.max(6, Math.round(etaSeconds * fuelBurn * 0.21));
  const label = urgent
    ? `EVAC → ${target.name.toUpperCase()}: -${fuelCost} FUEL · ${etaSeconds}s`
    : `ROUTE ${target.name.toUpperCase()}: -${fuelCost} FUEL · ${etaSeconds}s`;
  return { target, dist, fuelCost, etaSeconds, urgent, label };
}

function formatFlareClock(seconds) {
  const c = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(c / 60).toString().padStart(2, '0')}:${(c % 60).toString().padStart(2, '0')}`;
}

function updateSolarFlareClock(state, dt) {
  const flare = state.flare;
  const cfg = WORLD_CONFIG;
  if (flare.active) {
    flare.waveRadius += 195 * dt;
    flare.surgeRemaining = Math.max(0, flare.surgeRemaining - dt);
    const shelter = isShipInUmbraShadow(state);
    state.ship.inUmbra = Boolean(shelter);

    if (state.viewMode === 'space' && !state.ship.docked && !state.ship.nearBuoy) {
      if (shelter) {
        state.ship.heat = Math.max(0, state.ship.heat - 24 * dt);
      } else {
        const shipDist = Math.hypot(state.ship.x, state.ship.y);
        if (Math.abs(shipDist - flare.waveRadius) < 120) {
          state.ship.heat = Math.min(100, state.ship.heat + (state.relics.heat_shield ? 10 : 18) * dt);
          state.ship.oxygen = Math.max(0, state.ship.oxygen - 2.2 * dt);
          state.camera.shake = Math.max(state.camera.shake, 4.5);
          if (state.ship.heat >= 100) {
            triggerEnd(state, false, 'Hull overwhelmed by Solar CME radiation wavefront.');
            return;
          }
        }
      }
    }

    if (flare.waveRadius > cfg.sectorRadius + 240 || flare.surgeRemaining <= 0) {
      flare.active = false;
      flare.countdown = cfg.flareCycleSeconds;
      flare.waveRadius = cfg.starRadius;
      state.ship.inUmbra = false;
      addLog(state, 'Solar CME wavefront dissipated — sector radiation nominal.', 'info');
    }
  } else {
    state.ship.inUmbra = false;
    flare.countdown = Math.max(0, flare.countdown - dt);
    if (flare.countdown <= 0) {
      flare.active = true;
      flare.waveRadius = cfg.starRadius + 40;
      flare.surgeRemaining = cfg.flareSurgeDuration;
      state.camera.shake = 7;
      state.audio.playBump();
      addLog(state, 'ALERT: Solar CME wave erupting — duck into planet Umbra shadows!', 'warning');
    }
  }
}

// Geometrically accurate protective Umbra Shadow Cones behind planets away from Kepler Prime
function renderUmbraShadows(ctx, state) {
  if (!state.flare.active && state.flare.countdown > 30) return;

  ctx.save();
  for (const p of state.planets) {
    if (p.kind === 'singularity') continue;
    const dist = Math.hypot(p.x, p.y) || 1;
    const ux = p.x / dist;
    const uy = p.y / dist;
    const px = -uy;
    const py = ux;
    const len = 430;
    const r0 = p.radius * 0.96;
    const r1 = p.radius * 1.18;

    const grad = ctx.createLinearGradient(p.x, p.y, p.x + ux * len, p.y + uy * len);
    grad.addColorStop(0, 'rgba(3, 6, 16, 0.94)');
    grad.addColorStop(0.62, 'rgba(6, 18, 36, 0.78)');
    grad.addColorStop(1, 'rgba(6, 18, 36, 0)');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(p.x + px * r0, p.y + py * r0);
    ctx.lineTo(p.x + ux * len + px * r1, p.y + uy * len + py * r1);
    ctx.lineTo(p.x + ux * len - px * r1, p.y + uy * len - py * r1);
    ctx.lineTo(p.x - px * r0, p.y - py * r0);
    ctx.closePath();
    ctx.fill();

    // Crisp teal-cyan umbra shelter guide edges
    ctx.strokeStyle = 'rgba(28, 212, 184, 0.78)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(p.x + px * r0, p.y + py * r0);
    ctx.lineTo(p.x + ux * (len * 0.86) + px * r1, p.y + uy * (len * 0.86) + py * r1);
    ctx.moveTo(p.x - px * r0, p.y - py * r0);
    ctx.lineTo(p.x + ux * (len * 0.86) - px * r1, p.y + uy * (len * 0.86) - py * r1);
    ctx.stroke();
    ctx.setLineDash([]);

    // In-world tactical shelter callout positioned cleanly inside the cone (skip if behind bottom HUD)
    const lx = p.x + ux * 235;
    const ly = p.y + uy * 235;
    const screenY = 360 + (ly - state.camera.y);
    if (Math.hypot(lx - state.camera.x, ly - state.camera.y) < 700 && screenY < 540 && screenY > 110) {
      drawChamferedPanel(ctx, lx - 96, ly - 14, 192, 26, 6, 'rgba(5, 22, 32, 0.94)', PALETTE.teal, 1.8);
      ctx.fillStyle = '#99FFF0';
      ctx.font = '700 11px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('UMBRA SHELTER — SAFE', lx, ly + 3);
    }
  }
  ctx.restore();
}

function renderRouteOverlay(ctx, state) {
  const cfg = WORLD_CONFIG;
  const safeRange = computeFuelReturnRange(state);

  ctx.save();
  ctx.strokeStyle = 'rgba(255, 182, 72, 0.72)';
  ctx.lineWidth = 2.4;
  ctx.setLineDash([12, 8]);
  ctx.beginPath();
  ctx.arc(state.outpost.x, state.outpost.y, safeRange, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  for (let i = 0; i < cfg.zones.length; i++) {
    const z = cfg.zones[i];
    const ang = -0.25 + i * 0.42;
    ctx.fillStyle = z.labelColor;
    ctx.font = '700 11px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(z.name, Math.cos(ang) * z.radius, Math.sin(ang) * z.radius - 8);
  }

  // Blazing Solar CME Radiation Wavefront
  if (state.flare.active) {
    const wr = state.flare.waveRadius;
    const grad = ctx.createRadialGradient(0, 0, Math.max(10, wr - 135), 0, 0, wr + 34);
    grad.addColorStop(0, 'rgba(255, 87, 107, 0)');
    grad.addColorStop(0.45, 'rgba(255, 118, 56, 0.32)');
    grad.addColorStop(0.84, 'rgba(255, 87, 107, 0.72)');
    grad.addColorStop(0.94, 'rgba(255, 238, 195, 0.88)');
    grad.addColorStop(1, 'rgba(255, 226, 153, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, wr + 34, 0, Math.PI * 2);
    ctx.arc(0, 0, Math.max(10, wr - 135), 0, Math.PI * 2, true);
    ctx.fill();

    ctx.strokeStyle = '#FFF0CC';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(0, 0, wr, 0, Math.PI * 2);
    ctx.stroke();

    const shipAng = Math.atan2(state.ship.y, state.ship.x);
    const fx = Math.cos(shipAng - 0.25) * wr + 42;
    const fy = Math.sin(shipAng - 0.25) * wr;
    drawChamferedPanel(ctx, fx - 108, fy - 14, 216, 26, 6, 'rgba(42, 8, 16, 0.96)', PALETTE.coral, 1.8);
    ctx.fillStyle = '#FFE0E5';
    ctx.font = '700 11px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SOLAR CME RADIATION FRONT', fx, fy + 3);
  }

  // Luminous plotted trajectory
  const plan = computeRoutePlan(state);
  if (plan && plan.dist > 110) {
    const ship = state.ship;
    const midX = (ship.x + plan.target.x) * 0.5 + ship.vx * 0.16;
    const midY = (ship.y + plan.target.y) * 0.5 + ship.vy * 0.16;
    ctx.strokeStyle = plan.urgent ? 'rgba(255, 182, 72, 0.92)' : 'rgba(91, 231, 255, 0.84)';
    ctx.lineWidth = 2.6;
    ctx.setLineDash([10, 7]);
    ctx.lineDashOffset = -(state.time * 42);
    ctx.beginPath();
    ctx.moveTo(ship.x, ship.y);
    ctx.quadraticCurveTo(midX, midY, plan.target.x, plan.target.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
}

function renderRouteBadge(ctx, state) {
  const plan = computeRoutePlan(state);
  if (!plan || plan.dist <= 110) return;
  const ship = state.ship;
  const dirX = (plan.target.x - ship.x) / plan.dist;
  const dirY = (plan.target.y - ship.y) / plan.dist;
  const badgeDist = plan.urgent ? Math.min(plan.dist * 0.54, 220) : Math.min(plan.dist * 0.7, 385);
  const bx = ship.x + dirX * badgeDist;
  const by = ship.y + dirY * badgeDist - 24;

  ctx.save();
  ctx.font = '700 12px "Segoe UI", sans-serif';
  const boxW = Math.max(205, ctx.measureText(plan.label).width + 26);
  const stroke = plan.urgent ? PALETTE.amber : PALETTE.cyan;
  drawChamferedPanel(ctx, bx - boxW / 2, by - 14, boxW, 26, 6, plan.urgent ? 'rgba(42, 12, 16, 0.96)' : 'rgba(7, 16, 32, 0.96)', stroke, 1.8);
  ctx.fillStyle = plan.urgent ? PALETTE.gold : PALETTE.cyan;
  ctx.textAlign = 'center';
  ctx.fillText(plan.label, bx, by + 3);
  ctx.restore();
}

// 4-Sector Interstellar Grand Atlas toggled by [TAB] (3-grand-atlas.jpg)
function renderStarChart(ctx, canvas, state) {
  const w = canvas.width;
  const h = canvas.height;

  ctx.save();
  ctx.fillStyle = 'rgba(4, 9, 20, 0.62)';
  ctx.fillRect(0, 0, w, h);

  // Subtle astrolabe celestial coordinate arcs
  ctx.strokeStyle = 'rgba(216, 168, 92, 0.14)';
  ctx.lineWidth = 1.2;
  for (const r of [160, 290, 420]) {
    ctx.beginPath();
    ctx.arc(w * 0.43, h * 0.5, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // High-contrast Point of No Return boundary around Sector I
  const s0 = SECTORS[0];
  const s0x = w * s0.atlasX;
  const s0y = h * s0.atlasY;
  ctx.strokeStyle = 'rgba(255, 182, 72, 0.88)';
  ctx.lineWidth = 2.6;
  ctx.setLineDash([10, 6]);
  ctx.beginPath();
  ctx.arc(s0x + 85, s0y - 25, 228, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  drawChamferedPanel(ctx, s0x + 178, s0y - 242, 162, 24, 6, 'rgba(10, 18, 34, 0.96)', PALETTE.amber, 1.6);
  ctx.fillStyle = PALETTE.amber;
  ctx.font = '700 11px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('POINT OF NO RETURN', s0x + 259, s0y - 226);

  // 3+ Branching Interstellar Warp Lanes with Fuel, Time & Risk badges
  for (const lane of INTERSTELLAR_ROUTES) {
    const a = SECTORS[lane.from];
    const b = SECTORS[lane.to];
    const ax = w * a.atlasX;
    const ay = h * a.atlasY;
    const bx = w * b.atlasX;
    const by = h * b.atlasY;
    const mx = (ax + bx) * 0.5;
    const my = (ay + by) * 0.5 + lane.curve;

    ctx.strokeStyle = lane.color;
    ctx.lineWidth = 2.8;
    ctx.setLineDash([9, 6]);
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.quadraticCurveTo(mx, my, bx, by);
    ctx.stroke();
    ctx.setLineDash([]);

    // Inline route choice badge
    const lx = mx;
    const ly = my + (lane.curve < 0 ? -12 : 12);
    const txt = `${lane.name}: -${lane.fuel}F · ${lane.time}s (${lane.risk})`;
    ctx.font = '700 10.5px "Segoe UI", sans-serif';
    const bw = ctx.measureText(txt).width + 20;
    drawChamferedPanel(ctx, lx - bw / 2, ly - 11, bw, 22, 5, 'rgba(7, 15, 30, 0.96)', lane.color, 1.5);
    ctx.fillStyle = lane.color;
    ctx.textAlign = 'center';
    ctx.fillText(txt, lx, ly + 4);
  }

  // 4 Sector Star Nodes with orbiting world markers
  for (const sec of SECTORS) {
    const sx = w * sec.atlasX;
    const sy = h * sec.atlasY;
    const isHere = sec.id === state.sectorId;

    // Sector aura glow
    const glow = ctx.createRadialGradient(sx, sy, 8, sx, sy, isHere ? 76 : 56);
    glow.addColorStop(0, sec.starColor);
    glow.addColorStop(0.35, `${sec.starColor}55`);
    glow.addColorStop(1, 'rgba(4, 7, 16, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sx, sy, isHere ? 76 : 56, 0, Math.PI * 2);
    ctx.fill();

    // Sector orbital ring & miniature worlds
    ctx.strokeStyle = isHere ? PALETTE.cyan : 'rgba(216, 168, 92, 0.42)';
    ctx.lineWidth = isHere ? 2 : 1.3;
    ctx.beginPath();
    ctx.arc(sx, sy, isHere ? 64 : 46, 0, Math.PI * 2);
    ctx.stroke();

    for (let i = 0; i < sec.worldCount; i++) {
      const a = (i / sec.worldCount) * Math.PI * 2 - 0.6;
      const wr = isHere ? 64 : 46;
      const wx = sx + Math.cos(a) * wr;
      const wy = sy + Math.sin(a) * wr;
      ctx.fillStyle = i < 2 && isHere ? PALETTE.teal : sec.starColor;
      ctx.beginPath();
      ctx.arc(wx, wy, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Star core
    ctx.fillStyle = '#FFFDF5';
    ctx.beginPath();
    ctx.arc(sx, sy, isHere ? 14 : 11, 0, Math.PI * 2);
    ctx.fill();

    // Sector Title Plate
    const plateY = sy + (isHere ? 82 : 64);
    ctx.fillStyle = isHere ? PALETTE.cyan : PALETTE.white;
    ctx.font = '700 13px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`SECTOR ${sec.roman}: ${sec.name.toUpperCase()}`, sx, plateY);
    ctx.fillStyle = PALETTE.amber;
    ctx.font = '700 10.5px "Segoe UI", sans-serif';
    ctx.fillText(`${sec.worldCount} WORLDS · ${sec.surfaceSites} LANDABLE · ${sec.risk}`, sx, plateY + 15);
  }

  // Right-side Chamfered Grand Atlas & Field Codex Manifest
  const bx = w - 332;
  const by = 208;
  const summary = getCodexSummary(state);
  drawChamferedPanel(ctx, bx, by, 314, 304, 12, 'rgba(7, 15, 30, 0.96)', PALETTE.brass, 1.8);

  ctx.fillStyle = PALETTE.cyan;
  ctx.font = '700 13px "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('GRAND ATLAS · 4 SECTORS [TAB]', bx + 16, by + 26);

  ctx.fillStyle = PALETTE.gold;
  ctx.font = '700 11px "Segoe UI", sans-serif';
  ctx.fillText(`FIELD CODEX: ${summary.worldsCharted}/${summary.totalWorlds} WORLDS · ${summary.coresDrilled}/${summary.totalSites} CORES`, bx + 16, by + 48);

  // Codex Progress bar
  ctx.fillStyle = 'rgba(4, 7, 16, 0.9)';
  ctx.fillRect(bx + 16, by + 56, 282, 8);
  ctx.fillStyle = PALETTE.teal;
  ctx.fillRect(bx + 16, by + 56, 282 * (summary.pct / 100), 8);

  SECTORS.forEach((sec, idx) => {
    const ry = by + 88 + idx * 44;
    const isCur = sec.id === state.sectorId;
    ctx.fillStyle = isCur ? 'rgba(91, 231, 255, 0.14)' : 'rgba(244, 248, 255, 0.04)';
    ctx.fillRect(bx + 14, ry - 15, 286, 36);
    ctx.strokeStyle = isCur ? PALETTE.cyan : 'rgba(216, 168, 92, 0.28)';
    ctx.lineWidth = 1;
    ctx.strokeRect(bx + 14, ry - 15, 286, 36);

    ctx.fillStyle = isCur ? PALETTE.cyan : PALETTE.white;
    ctx.font = '700 12px "Segoe UI", sans-serif';
    ctx.fillText(`${sec.roman}. ${sec.name} (${sec.worldCount} Worlds)`, bx + 22, ry + 1);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '10.5px "Segoe UI", sans-serif';
    ctx.fillText(sec.worldNames.slice(0, 3).join(' · '), bx + 22, ry + 15);

    ctx.textAlign = 'right';
    ctx.fillStyle = isCur ? PALETTE.teal : PALETTE.amber;
    ctx.font = '700 10.5px "Segoe UI", sans-serif';
    ctx.fillText(isCur ? 'ACTIVE' : sec.risk, bx + 292, ry + 1);
    ctx.textAlign = 'left';
  });

  ctx.fillStyle = PALETTE.brass;
  ctx.font = '700 11px "Segoe UI", sans-serif';
  ctx.fillText('PRESS [J] AT JUMP GATE TO ENTER NEXT SECTOR', bx + 16, by + 290);
  ctx.restore();
}
