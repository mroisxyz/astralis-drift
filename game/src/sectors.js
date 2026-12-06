// Kepler Nocturne V4 — 4-sector interstellar atlas, Warp Jump Gates, and 3 branching route lanes

const SECTORS = [
  {
    id: 0, roman: 'I', name: 'Kepler Prime', starName: 'Kepler Prime', starColor: '#FFD66E',
    risk: 'TEMPERATE', atlasX: 0.18, atlasY: 0.53, worldCount: 6, surfaceSites: 4,
    nextSector: 1, worldNames: ['Cinder-I', 'Halcyon-III', 'Vespera-VI', 'Glacies-VIII', 'Monolith-0', 'Erebus Rift'],
  },
  {
    id: 1, roman: 'II', name: 'Singing Shoals', starName: 'Lyra-C', starColor: '#7BE8FF',
    risk: 'NEBULA', atlasX: 0.39, atlasY: 0.30, worldCount: 4, surfaceSites: 3,
    nextSector: 2, worldNames: ['Choral-II', 'Silt-V', 'Nacre-VII', 'Resonance Gate'],
  },
  {
    id: 2, roman: 'III', name: 'Ashen Caldera', starName: 'Pyra-Major', starColor: '#FF8A4C',
    risk: 'CORONA', atlasX: 0.49, atlasY: 0.67, worldCount: 4, surfaceSites: 3,
    nextSector: 3, worldNames: ['Slag-I', 'Basalt-IV', 'Cinder Vault', 'Corona Spire'],
  },
  {
    id: 3, roman: 'IV', name: 'Abyssal Horizon', starName: 'Vesper-Null', starColor: '#B88CFF',
    risk: 'EXTREME', atlasX: 0.63, atlasY: 0.46, worldCount: 4, surfaceSites: 2,
    nextSector: 0, worldNames: ['Null-IX', 'Obsidian Drift', 'Event Cradle', 'Erebus Prime'],
  },
];

const TOTAL_ATLAS_WORLDS = 18;
const TOTAL_SURFACE_SITES = 12;

const INTERSTELLAR_ROUTES = [
  { id: 'safe', name: 'SAFE TRADE LANE', from: 0, to: 1, fuel: 34, time: 32, risk: 'LOW RISK', color: '#5BE7FF', curve: -54 },
  { id: 'slingshot', name: 'CORONA SLINGSHOT', from: 0, to: 2, fuel: 22, time: 15, risk: 'HIGH HEAT', color: '#FFB648', curve: 48 },
  { id: 'abyss', name: 'ABYSSAL SHORTCUT', from: 1, to: 3, fuel: 16, time: 19, risk: 'CME HAZARD', color: '#A87BFF', curve: -42 },
  { id: 'caldera_link', name: 'CALDERA BRIDGE', from: 2, to: 3, fuel: 26, time: 22, risk: 'METEOR BELT', color: '#FF7C6B', curve: 34 },
];

function createJumpGate(sectorId) {
  const sec = SECTORS[sectorId] || SECTORS[0];
  const dest = SECTORS[sec.nextSector];
  const angle = -0.34 + sectorId * 0.45;
  const dist = 1360;
  return {
    x: Math.cos(angle) * dist,
    y: Math.sin(angle) * dist,
    radius: 108,
    destId: dest.id,
    label: `JUMP GATE → ${dest.roman}. ${dest.name.toUpperCase()}`,
  };
}

function isNearJumpGate(state) {
  if (!state.jumpGate) return false;
  return Math.hypot(state.ship.x - state.jumpGate.x, state.ship.y - state.jumpGate.y) <= state.jumpGate.radius + 48;
}

function jumpToSector(state, targetSectorId) {
  const nextId = ((targetSectorId % SECTORS.length) + SECTORS.length) % SECTORS.length;
  const sec = SECTORS[nextId];
  state.sectorId = nextId;
  state.visitedSectors[nextId] = true;
  const rebuilt = createWorld(state.seed + nextId * 313, nextId);
  state.star = rebuilt.star;
  state.nebulaBackdrop = rebuilt.nebulaBackdrop;
  state.outpost = rebuilt.outpost;
  state.stars = rebuilt.stars;
  state.dust = rebuilt.dust;
  state.nebulae = rebuilt.nebulae;
  state.planets = rebuilt.planets;
  state.asteroids = rebuilt.asteroids;
  state.derelicts = rebuilt.derelicts;
  state.comets = rebuilt.comets;
  state.jumpGate = rebuilt.jumpGate;
  state.ship.x = state.outpost.x + 34;
  state.ship.y = state.outpost.y + 42;
  state.ship.vx = 0;
  state.ship.vy = 0;
  state.ship.trail = [];
  state.ship.fuel = Math.max(25, state.ship.fuel - 16);
  state.camera.x = state.ship.x;
  state.camera.y = state.ship.y;
  spawnShockwave(state, state.ship.x, state.ship.y, PALETTE.cyan, 210);
  addLog(state, `Warp jump complete: entered Sector ${sec.roman} (${sec.name}).`, 'relic');
  state.audio.playDiscovery();
}
