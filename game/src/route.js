// Kepler Nocturne V3 — Plotted trajectory, Point of No Return, Solar CME clock, and Tactical Star-Chart

function computeFuelReturnRange(state) {
  const ship = state.ship;
  const fuelBurn = state.relics.fuel_injector ? 4.9 : 6.3;
  const topSpeed = (300 + (state.upgrades.thrusters - 1) * 56) * (state.relics.slipstream ? 1.25 : 1);
  return Math.max(120, (ship.fuel / fuelBurn) * topSpeed * 0.64);
}

function findNearestSafeHub(state) {
  let best = { x: state.outpost.x, y: state.outpost.y, name: state.outpost.name, isOutpost: true };
  let bestDist = Math.hypot(state.ship.x - best.x, state.ship.y - best.y);
  for (const b of state.buoys) {
    const d = Math.hypot(state.ship.x - b.x, state.ship.y - b.y);
    if (d < bestDist) {
      bestDist = d;
      best = { x: b.x, y: b.y, name: b.label, isOutpost: false };
    }
  }
  return { hub: best, dist: bestDist };
}

function computeRoutePlan(state) {
  const ship = state.ship;
  const fuelBurn = state.relics.fuel_injector ? 4.9 : 6.3;
  const cruiseSpeed = (240 + (state.upgrades.thrusters - 1) * 44) * (state.relics.slipstream ? 1.2 : 1);
  const nearestHub = findNearestSafeHub(state);
  const nearestWorld = findNearestUnscannedWorld(state);

  // Urgent return if fuel/O2 is low or all worlds are scanned and cargo remains
  const mustReturn =
    ship.fuel < 32 ||
    ship.oxygen < 32 ||
    (!nearestWorld && state.cargo.length > 0);

  let target = null;
  let urgent = false;
  if (state.routeOverrideTarget) {
    target = state.routeOverrideTarget;
    urgent = Boolean(state.routeOverrideUrgent);
  } else if (mustReturn) {
    target = nearestHub.hub;
    urgent = true;
  } else if (nearestWorld) {
    target = nearestWorld;
    urgent = false;
  } else {
    target = nearestHub.hub;
    urgent = false;
  }

  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const dist = Math.hypot(dx, dy);
  const etaSeconds = Math.max(4, Math.round(dist / (cruiseSpeed * 0.34)));
  const fuelCost = Math.max(6, Math.round(etaSeconds * fuelBurn * 0.21));
  const label = urgent
    ? `RETURN ${target.name.toUpperCase()}: -${fuelCost} FUEL · ${etaSeconds}s`
    : `ROUTE ${target.name.toUpperCase()}: -${fuelCost} FUEL · ${etaSeconds}s`;

  return { target, dist, fuelCost, etaSeconds, urgent, label };
}

function formatFlareClock(seconds) {
  const clamped = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(clamped / 60).toString().padStart(2, '0');
  const secs = (clamped % 60).toString().padStart(2, '0');
  return `${mins}:${secs}`;
}

function updateSolarFlareClock(state, dt) {
  const flare = state.flare;
  const cfg = WORLD_CONFIG;

  if (flare.active) {
    flare.waveRadius += 195 * dt;
    flare.surgeRemaining = Math.max(0, flare.surgeRemaining - dt);

    // Check if ship is exposed to the sweeping CME radiation front
    if (state.viewMode === 'space' && !state.ship.docked && !state.ship.nearBuoy) {
      const shipDist = Math.hypot(state.ship.x, state.ship.y);
      const inWave = Math.abs(shipDist - flare.waveRadius) < 115;
      const inPlanetShadow = state.planets.some(
        (p) => Math.hypot(state.ship.x - p.x, state.ship.y - p.y) < p.radius + 95
      );
      if (inWave && !inPlanetShadow) {
        const heatGain = state.relics.heat_shield ? 10 : 18;
        state.ship.heat = Math.min(100, state.ship.heat + heatGain * dt);
        state.ship.oxygen = Math.max(0, state.ship.oxygen - 2.2 * dt);
        state.camera.shake = Math.max(state.camera.shake, 4.5);
        if (state.ship.heat >= 100) {
          triggerEnd(state, false, 'Hull overwhelmed by Solar CME radiation wavefront.');
          return;
        }
      }
    }

    if (flare.waveRadius > cfg.sectorRadius + 240 || flare.surgeRemaining <= 0) {
      flare.active = false;
      flare.countdown = cfg.flareCycleSeconds;
      flare.waveRadius = cfg.starRadius;
      addLog(state, 'Solar CME wavefront dissipated — sector radiation nominal.', 'info');
    }
  } else {
    flare.countdown = Math.max(0, flare.countdown - dt);
    if (flare.countdown <= 0) {
      flare.active = true;
      flare.waveRadius = cfg.starRadius + 40;
      flare.surgeRemaining = cfg.flareSurgeDuration;
      state.camera.shake = 7;
      state.audio.playBump();
      addLog(state, 'ALERT: Solar CME radiation wave erupting from Kepler Prime!', 'warning');
    }
  }
}

function renderRouteOverlay(ctx, state) {
  const cfg = WORLD_CONFIG;
  const safeRange = computeFuelReturnRange(state);

  // High-contrast Point of No Return ring centered on Solace Station
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 182, 72, 0.72)';
  ctx.lineWidth = 2.4;
  ctx.setLineDash([12, 8]);
  ctx.beginPath();
  ctx.arc(state.outpost.x, state.outpost.y, safeRange, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Diegetic Point of No Return label positioned on the ring perimeter
  const pnrX = state.outpost.x + Math.cos(-0.62) * safeRange;
  const pnrY = state.outpost.y + Math.sin(-0.62) * safeRange;
  ctx.fillStyle = 'rgba(10, 18, 34, 0.9)';
  ctx.strokeStyle = PALETTE.amber;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(pnrX - 82, pnrY - 12, 164, 22, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALETTE.amber;
  ctx.font = '700 11px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('POINT OF NO RETURN', pnrX, pnrY + 3);

  // Risk zone labels on concentric boundaries
  for (let i = 0; i < cfg.zones.length; i++) {
    const z = cfg.zones[i];
    const ang = -0.25 + i * 0.42;
    const zx = Math.cos(ang) * z.radius;
    const zy = Math.sin(ang) * z.radius;
    ctx.fillStyle = z.labelColor;
    ctx.font = '700 11px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(z.name, zx, zy - 8);
  }

  // Advancing Solar CME Radiation Wavefront
  if (state.flare.active) {
    const wr = state.flare.waveRadius;
    const grad = ctx.createRadialGradient(0, 0, Math.max(10, wr - 95), 0, 0, wr + 28);
    grad.addColorStop(0, 'rgba(255, 87, 107, 0)');
    grad.addColorStop(0.55, 'rgba(255, 110, 72, 0.24)');
    grad.addColorStop(0.88, 'rgba(255, 87, 107, 0.62)');
    grad.addColorStop(1, 'rgba(255, 226, 153, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, wr + 28, 0, Math.PI * 2);
    ctx.arc(0, 0, Math.max(10, wr - 95), 0, Math.PI * 2, true);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 140, 96, 0.92)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(0, 0, wr, 0, Math.PI * 2);
    ctx.stroke();

    // Label wavefront cleanly along the bottom-right side of the advancing crimson arc
    const shipAng = Math.atan2(state.ship.y, state.ship.x);
    const fx = Math.cos(shipAng + 0.14) * wr;
    const fy = Math.sin(shipAng + 0.14) * wr;
    ctx.fillStyle = 'rgba(34, 8, 16, 0.94)';
    ctx.strokeStyle = PALETTE.coral;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(fx - 104, fy - 13, 208, 24, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFD4DB';
    ctx.font = '700 11px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SOLAR CME RADIATION FRONT', fx, fy + 3);
  }

  // Luminous plotted trajectory line (drawn under ship/planets; badge drawn on top via renderRouteBadge)
  const plan = computeRoutePlan(state);
  if (plan && plan.dist > 110) {
    const ship = state.ship;
    const tx = plan.target.x;
    const ty = plan.target.y;
    const midX = (ship.x + tx) * 0.5 + ship.vx * 0.18;
    const midY = (ship.y + ty) * 0.5 + ship.vy * 0.18;

    ctx.strokeStyle = plan.urgent ? 'rgba(255, 87, 107, 0.88)' : 'rgba(76, 232, 255, 0.82)';
    ctx.lineWidth = 2.6;
    ctx.setLineDash([10, 7]);
    ctx.lineDashOffset = -(state.time * 42);
    ctx.beginPath();
    ctx.moveTo(ship.x, ship.y);
    ctx.quadraticCurveTo(midX, midY, tx, ty);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
}

function renderRouteBadge(ctx, state) {
  const plan = computeRoutePlan(state);
  if (!plan || plan.dist <= 110) return;

  const ship = state.ship;
  const tx = plan.target.x;
  const ty = plan.target.y;
  const routeColor = plan.urgent ? PALETTE.coral : PALETTE.cyan;
  const dirX = (tx - ship.x) / plan.dist;
  const dirY = (ty - ship.y) / plan.dist;
  // Place badge past any nearby scanned planet or halfway toward urgent hub
  const badgeDist = plan.urgent ? Math.min(plan.dist * 0.48, 175) : Math.min(plan.dist * 0.72, 395);
  const bx = ship.x + dirX * badgeDist;
  const by = ship.y + dirY * badgeDist - 22;

  ctx.save();
  ctx.font = '700 12px "Segoe UI", sans-serif';
  const textW = ctx.measureText(plan.label).width;
  const boxW = Math.max(198, textW + 24);
  ctx.fillStyle = plan.urgent ? 'rgba(42, 10, 18, 0.96)' : 'rgba(8, 18, 36, 0.96)';
  ctx.strokeStyle = routeColor;
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.roundRect(bx - boxW / 2, by - 14, boxW, 26, 7);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = plan.urgent ? '#FFE4E9' : PALETTE.cyan;
  ctx.textAlign = 'center';
  ctx.fillText(plan.label, bx, by + 3);
  ctx.restore();
}

// Full-system Tactical Star-Chart overlay toggled by [TAB]
function renderStarChart(ctx, canvas, state) {
  const w = canvas.width;
  const h = canvas.height;
  const cx = w * 0.46;
  const cy = h * 0.5;
  const mapRadius = Math.min(w, h) * 0.42;
  const scale = mapRadius / WORLD_CONFIG.sectorRadius;

  ctx.save();
  // Clean translucent dark-navy glass backing over dedicated nebula+star backdrop (zero ghost labels)
  ctx.fillStyle = 'rgba(5, 10, 22, 0.56)';
  ctx.fillRect(0, 0, w, h);

  // Subtle tactical coordinate crosshair
  ctx.strokeStyle = 'rgba(76, 232, 255, 0.12)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx - mapRadius - 40, cy);
  ctx.lineTo(cx + mapRadius + 40, cy);
  ctx.moveTo(cx, cy - mapRadius - 20);
  ctx.lineTo(cx, cy + mapRadius + 20);
  ctx.stroke();

  // Concentric risk zones + bold labels
  for (const z of WORLD_CONFIG.zones) {
    const r = z.radius * scale;
    ctx.strokeStyle = z.color;
    ctx.lineWidth = 1.8;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = z.labelColor;
    ctx.font = '700 11px "Segoe UI", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(z.name, cx + r * 0.72 + 8, cy - r * 0.68);
  }

  // High-contrast Point of No Return ring centered on Solace Station
  const ox = cx + state.outpost.x * scale;
  const oy = cy + state.outpost.y * scale;
  const safeR = Math.min(mapRadius * 0.96, computeFuelReturnRange(state) * scale);
  ctx.strokeStyle = 'rgba(255, 182, 72, 0.85)';
  ctx.lineWidth = 2.6;
  ctx.setLineDash([10, 6]);
  ctx.beginPath();
  ctx.arc(ox, oy, safeR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = 'rgba(12, 20, 38, 0.94)';
  ctx.strokeStyle = PALETTE.amber;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(ox + safeR * 0.62 - 74, oy - safeR * 0.72 - 11, 148, 22, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALETTE.amber;
  ctx.font = '700 11px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('POINT OF NO RETURN', ox + safeR * 0.62, oy - safeR * 0.72 + 4);

  // Plotted multi-hop strategic trajectory from Solace -> Relay-1 -> Outer Abyss worlds
  const hubs = [state.outpost, ...state.buoys];
  const outerTargets = state.planets.filter((p) => !p.scanned).slice(0, 3);
  const hopChain = [state.ship, ...state.buoys.slice(0, 1), ...outerTargets];
  ctx.strokeStyle = PALETTE.cyan;
  ctx.lineWidth = 2.4;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  hopChain.forEach((pt, idx) => {
    const px = cx + pt.x * scale;
    const py = cy + pt.y * scale;
    if (idx === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.stroke();
  ctx.setLineDash([]);

  // Inline fuel cost callout placed cleanly along the outer route leg (no overlap with Kepler Prime!)
  if (hopChain.length >= 4) {
    const a = hopChain[2];
    const b = hopChain[3];
    const dist = Math.hypot(b.x - a.x, b.y - a.y);
    const estFuel = Math.max(12, Math.round(dist / 78));
    const estTime = Math.max(10, Math.round(dist / 92));
    const mx = cx + ((a.x + b.x) / 2) * scale - 10;
    const my = cy + ((a.y + b.y) / 2) * scale - 18;
    const badge = `OUTER ROUTE: -${estFuel} FUEL · ${estTime}s`;
    ctx.fillStyle = 'rgba(6, 16, 34, 0.96)';
    ctx.strokeStyle = PALETTE.cyan;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(mx - 104, my - 12, 208, 22, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = PALETTE.cyan;
    ctx.font = '700 11px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(badge, mx, my + 3);
  }

  // Central Star Kepler Prime with gravity well halo
  const starGlow = ctx.createRadialGradient(cx, cy, 4, cx, cy, 46);
  starGlow.addColorStop(0, '#FFFDF0');
  starGlow.addColorStop(0.35, 'rgba(255, 196, 82, 0.85)');
  starGlow.addColorStop(1, 'rgba(255, 110, 50, 0)');
  ctx.fillStyle = starGlow;
  ctx.beginPath();
  ctx.arc(cx, cy, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.gold;
  ctx.font = '700 11px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('KEPLER PRIME', cx, cy - 22);

  // Solace Station & Relay Buoys
  for (const hObj of hubs) {
    const hx = cx + hObj.x * scale;
    const hy = cy + hObj.y * scale;
    const isOutpost = hObj === state.outpost;
    ctx.fillStyle = isOutpost ? PALETTE.amber : PALETTE.cyan;
    ctx.strokeStyle = PALETTE.white;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(hx, hy - 8);
    ctx.lineTo(hx + 8, hy);
    ctx.lineTo(hx, hy + 8);
    ctx.lineTo(hx - 8, hy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = isOutpost ? PALETTE.amber : PALETTE.cyan;
    ctx.font = '700 11px "Segoe UI", sans-serif';
    ctx.fillText((hObj.name || hObj.label).toUpperCase(), hx, isOutpost ? hy + 20 : hy - 14);
  }

  // Miniature 3D planet sprites on star chart
  for (const p of state.planets) {
    const px = cx + p.x * scale;
    const py = cy + p.y * scale;
    const pr = Math.max(10, p.radius * 0.22);
    if (p.sprite) {
      ctx.drawImage(p.sprite, px - pr, py - pr, pr * 2, pr * 2);
    }
    ctx.strokeStyle = p.scanned ? PALETTE.teal : p.atmoColor;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(px, py, pr + 3, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = p.scanned ? '#93F5E4' : PALETTE.white;
    ctx.font = '700 11px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(p.scanned ? `${p.name} [OK]` : `${p.name} · ${p.value}cr`, px, py - pr - 8);
  }

  // Player ship marker
  const sx = cx + state.ship.x * scale;
  const sy = cy + state.ship.y * scale;
  ctx.fillStyle = PALETTE.white;
  ctx.strokeStyle = PALETTE.cyan;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(sx, sy, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Right-side Strategic Route Briefing Card (clean gap below radar and above dock panel)
  const bx = w - 348;
  const by = 212;
  ctx.fillStyle = 'rgba(10, 18, 36, 0.95)';
  ctx.strokeStyle = 'rgba(76, 232, 255, 0.54)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(bx, by, 330, 310, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = PALETTE.cyan;
  ctx.font = '700 13px "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('TACTICAL STAR-CHART  [TAB]', bx + 16, by + 26);

  ctx.fillStyle = PALETTE.muted;
  ctx.font = '12px "Segoe UI", sans-serif';
  ctx.fillText('RISK-REWARD EXPEDITION MANIFEST', bx + 16, by + 46);

  state.planets.forEach((p, idx) => {
    const ry = by + 74 + idx * 36;
    ctx.fillStyle = p.scanned ? 'rgba(28, 212, 184, 0.14)' : 'rgba(242, 247, 255, 0.05)';
    ctx.beginPath();
    ctx.roundRect(bx + 14, ry - 15, 302, 30, 6);
    ctx.fill();

    ctx.fillStyle = p.scanned ? PALETTE.teal : PALETTE.white;
    ctx.font = '700 12px "Segoe UI", sans-serif';
    ctx.fillText(`${p.name} (${p.zone})`, bx + 24, ry + 4);

    ctx.textAlign = 'right';
    ctx.fillStyle = p.scanned ? PALETTE.teal : PALETTE.amber;
    ctx.fillText(p.scanned ? 'CHARTED' : `${p.value} cr`, bx + 304, ry + 4);
    ctx.textAlign = 'left';
  });

  ctx.fillStyle = PALETTE.amber;
  ctx.font = '700 11px "Segoe UI", sans-serif';
  ctx.fillText('TIP: Deploy Relay Buoys [B] to extend safe range!', bx + 16, by + 300);
  ctx.restore();
}
