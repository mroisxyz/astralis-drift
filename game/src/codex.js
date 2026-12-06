// Kepler Nocturne V4 — Field Codex specimen catalog and colored icon metadata

const SPECIMEN_ICONS = {
  crystal: { color: '#5BE7FF', glyph: 'diamond' },
  relic: { color: '#FFB648', glyph: 'hex' },
  thermal: { color: '#FF6B4A', glyph: 'flame' },
  biosphere: { color: '#1CD4B8', glyph: 'leaf' },
  singularity: { color: '#A87BFF', glyph: 'ring' },
  warning: { color: '#FF576B', glyph: 'alert' },
  station: { color: '#D8A85C', glyph: 'star' },
};

function createCodex() {
  return {
    entries: {},
    worldsCharted: 0,
    coresDrilled: 0,
  };
}

function recordCodexEntry(state, key, title, note, icon = 'crystal') {
  if (!state.codex) state.codex = createCodex();
  if (state.codex.entries[key]) return false;
  state.codex.entries[key] = { title, note, icon, sector: state.sectorId || 0 };
  if (key.startsWith('world:')) state.codex.worldsCharted += 1;
  if (key.startsWith('core:')) state.codex.coresDrilled += 1;
  return true;
}

function getCodexSummary(state) {
  const codex = state.codex || createCodex();
  const relics = Object.keys(state.relics || {}).length;
  const totalItems = TOTAL_ATLAS_WORLDS + TOTAL_SURFACE_SITES;
  const foundItems = codex.worldsCharted + codex.coresDrilled;
  return {
    worldsCharted: codex.worldsCharted,
    totalWorlds: TOTAL_ATLAS_WORLDS,
    coresDrilled: codex.coresDrilled,
    totalSites: TOTAL_SURFACE_SITES,
    relicsFound: relics,
    pct: Math.min(100, Math.round((foundItems / totalItems) * 100)),
  };
}

function drawSpecimenIcon(ctx, x, y, iconKey) {
  const spec = SPECIMEN_ICONS[iconKey] || SPECIMEN_ICONS.crystal;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = spec.color;
  ctx.strokeStyle = PALETTE.white;
  ctx.lineWidth = 1;
  ctx.beginPath();
  if (spec.glyph === 'diamond') {
    ctx.moveTo(0, -5); ctx.lineTo(5, 0); ctx.lineTo(0, 5); ctx.lineTo(-5, 0); ctx.closePath();
    ctx.fill();
  } else if (spec.glyph === 'hex') {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      if (i === 0) ctx.moveTo(Math.cos(a) * 5, Math.sin(a) * 5);
      else ctx.lineTo(Math.cos(a) * 5, Math.sin(a) * 5);
    }
    ctx.closePath();
    ctx.fill();
  } else if (spec.glyph === 'alert') {
    ctx.moveTo(0, -5); ctx.lineTo(5.5, 4.5); ctx.lineTo(-5.5, 4.5); ctx.closePath();
    ctx.fill();
  } else if (spec.glyph === 'ring') {
    ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = spec.color;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, 6.5, 2.3, -0.35, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
