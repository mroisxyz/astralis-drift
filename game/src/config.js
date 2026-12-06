// Kepler Nocturne V4 — Core palette, zones, upgrades, worlds, and surface biomes

const PALETTE = {
  void: '#040710',
  deepNavy: '#091224',
  panel: 'rgba(7, 15, 30, 0.9)',
  brass: '#D8A85C',
  cyan: '#5BE7FF',
  teal: '#1CD4B8',
  amber: '#FFB648',
  gold: '#FFE49E',
  coral: '#FF576B',
  violet: '#A87BFF',
  white: '#F4F8FF',
  muted: '#9AB0CE',
};

const WORLD_CONFIG = {
  sectorRadius: 2150,
  starRadius: 122,
  solarScoopRadius: 280,
  outpostOrbit: 365,
  outpostDockRadius: 132,
  buoyRefuelRadius: 105,
  flareCycleSeconds: 240,
  flareSurgeDuration: 28,
  zones: [
    { name: 'INNER CORONA', radius: 690, color: 'rgba(255, 182, 72, 0.34)', labelColor: '#FFB648' },
    { name: 'TEMPERATE BELT', radius: 1340, color: 'rgba(91, 231, 255, 0.28)', labelColor: '#5BE7FF' },
    { name: 'OUTER ABYSS', radius: 2020, color: 'rgba(168, 123, 255, 0.32)', labelColor: '#A87BFF' },
  ],
};

const UPGRADE_CATALOG = {
  thrusters: { label: 'Ion Drive', baseCost: 120, maxLevel: 4 },
  tanks: { label: 'Cryo Tanks', baseCost: 140, maxLevel: 4 },
  scanner: { label: 'Deep Array', baseCost: 130, maxLevel: 4 },
  drill: { label: 'Core Drill', baseCost: 150, maxLevel: 4 },
};

const SURFACE_BIOMES = {
  volcanic: {
    skyTop: '#16070B', skyMid: '#4A1818', skyHorizon: '#D45B2A',
    farHill: '#2C1013', midHill: '#4A1B1D', groundTop: '#8C3326', groundDeep: '#240C0E',
    crystalColor: '#FFB648', glowColor: '#FF6A3D', lakeColor: '#FF7038',
  },
  ocean: {
    skyTop: '#041222', skyMid: '#0D364D', skyHorizon: '#2BC2B0',
    farHill: '#0A2538', midHill: '#123F54', groundTop: '#1E6970', groundDeep: '#091E2A',
    crystalColor: '#5BE7FF', glowColor: '#66FFE3', lakeColor: '#1FD8C8',
  },
  ringed: {
    skyTop: '#140E16', skyMid: '#49312A', skyHorizon: '#DDA260',
    farHill: '#2A1D1B', midHill: '#52382B', groundTop: '#8C5E3E', groundDeep: '#2A1A14',
    crystalColor: '#FFE49E', glowColor: '#FFB648', lakeColor: '#C48A4E',
  },
  ice: {
    skyTop: '#050F24', skyMid: '#153963', skyHorizon: '#7DD4FF',
    farHill: '#122947', midHill: '#254E7A', groundTop: '#5FA6D6', groundDeep: '#10253D',
    crystalColor: '#94F2FF', glowColor: '#5BE7FF', lakeColor: '#48C4F0',
  },
  monolith: {
    skyTop: '#060A1A', skyMid: '#18274A', skyHorizon: '#4276B0',
    farHill: '#111A30', midHill: '#1D2F52', groundTop: '#314D78', groundDeep: '#0D1629',
    crystalColor: '#5BE7FF', glowColor: '#7BE8FF', lakeColor: '#3AA6E8',
  },
  singularity: {
    skyTop: '#05030D', skyMid: '#241247', skyHorizon: '#A83B68',
    farHill: '#160B2B', midHill: '#2D1652', groundTop: '#4A2475', groundDeep: '#0E071C',
    crystalColor: '#FF576B', glowColor: '#A87BFF', lakeColor: '#9448D8',
  },
};

const WORLDS = [
  {
    id: 0, name: 'Cinder-I', zone: 'INNER CORONA', kind: 'volcanic', orbit: 550, angle: 2.38,
    radius: 54, gravity: 22000, value: 140, scanTime: 2.2, landable: true,
    baseColor: '#4B191C', midColor: '#B53524', accentColor: '#FFD166', atmoColor: '#FF6B4A', moonCount: 0,
    finding: 'Magma vents rich in solar-forged titanium',
    relic: { id: 'heat_shield', name: 'THERMAL BAFFLE', effect: 'Solar Scoop +45% faster, heat -40%' },
  },
  {
    id: 1, name: 'Halcyon-III', zone: 'TEMPERATE BELT', kind: 'ocean', orbit: 890, angle: 0.72,
    radius: 64, gravity: 28000, value: 180, scanTime: 2.4, landable: true,
    baseColor: '#0D3B52', midColor: '#1E857D', accentColor: '#82F7D8', atmoColor: '#5BE7FF', moonCount: 1,
    finding: 'Bioluminescent pelagic reefs & oxygen-rich plumes',
    relic: { id: 'cryo_scrubber', name: 'CRYO-CONDENSER', effect: 'Oxygen consumption reduced by 25%' },
  },
  {
    id: 2, name: 'Vespera-VI', zone: 'TEMPERATE BELT', kind: 'ringed', orbit: 1120, angle: -0.56,
    radius: 78, gravity: 42000, value: 220, scanTime: 2.6, landable: true,
    baseColor: '#5C3927', midColor: '#CF8A4A', accentColor: '#FAE0AA', atmoColor: '#FFB648',
    hasRings: true, ringTilt: -0.31, moonCount: 2,
    finding: 'Super-dense Helium-3 currents inside twin dust rings',
    relic: { id: 'fuel_injector', name: 'HELIUM-3 INJECTOR', effect: 'Thruster fuel burn reduced by 22%' },
  },
  {
    id: 3, name: 'Glacies-VIII', zone: 'OUTER ABYSS', kind: 'ice', orbit: 1480, angle: 3.44,
    radius: 60, gravity: 26000, value: 250, scanTime: 2.7, landable: true,
    baseColor: '#19385A', midColor: '#589FD4', accentColor: '#ECF9FF', atmoColor: '#7ED8FF', moonCount: 1,
    finding: 'Crystalline methane caverns & ancient frost strata',
    relic: { id: 'relay_core', name: 'RELAY FABRICATOR', effect: '+2 Deployable Fuel/O2 Relay Buoys [B]' },
  },
  {
    id: 4, name: 'Monolith-0', zone: 'OUTER ABYSS', kind: 'monolith', orbit: 1660, angle: -2.06,
    radius: 50, gravity: 20000, value: 290, scanTime: 2.9, landable: true,
    baseColor: '#19253C', midColor: '#3E5B88', accentColor: '#5BE7FF', atmoColor: '#5BE7FF', moonCount: 0,
    finding: 'Precursor cartography vault broadcasting star-charts',
    relic: { id: 'deep_optics', name: 'PRECURSOR OPTICS', effect: 'Scanner range +45% & speed +30%' },
  },
  {
    id: 5, name: 'Erebus Rift', zone: 'OUTER ABYSS', kind: 'singularity', orbit: 1850, angle: -1.16,
    radius: 66, gravity: 68000, value: 360, scanTime: 3.2, landable: false,
    baseColor: '#04040A', midColor: '#6A38C2', accentColor: '#FF576B', atmoColor: '#A87BFF',
    hasRings: true, ringTilt: 0.24, moonCount: 0,
    finding: 'Stabilized graviton horizon — final sector harmonic locked',
    relic: { id: 'slipstream', name: 'SLIPSTREAM CORE', effect: 'Top speed +25% for warp return' },
  },
];
