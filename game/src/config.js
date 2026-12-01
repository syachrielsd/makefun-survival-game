// EMBERFALL — config.js
// Every tunable number and every colour of the game lives here, so a
// balance or palette change touches one file and nothing else.

export const CONFIG = {
  // World
  worldWidth: 2600,
  worldHeight: 1900,
  islandMargin: 130, // sea band around the playable island
  viewWidth: 1280,
  viewHeight: 800,

  // Time: one full day is 150 s (day 84 s, dusk 18 s, night 48 s).
  dayLength: 84,
  duskLength: 18,
  nightLength: 48,
  nightsToWin: 3,

  // Player
  playerRadius: 15,
  playerSpeed: 185,
  maxHealth: 100,
  maxHunger: 100,
  hungerDrainPerSecond: 0.42, // ~4 minutes from full to empty
  starveDamagePerSecond: 3.5,
  coldDamagePerSecond: 1.1, // at night, away from firelight
  fireHealPerSecond: 2.5, // standing in campfire light
  wolfHitDamage: 12,
  wolfHitCooldown: 1.1,

  // Gathering
  gatherTime: 0.55, // seconds of holding E / clicking a node
  gatherRange: 78,
  treeWood: 3,
  rockStone: 3,
  bushBerries: 2,
  ventEmber: 2,
  nodeRegrowDay: 1, // nodes regrow at the next dawn

  // Crafting (keys 1 / 2 / 3)
  recipes: {
    campfire: { wood: 5, stone: 3, key: '1', name: 'Campfire', blurb: 'light + warmth — wolves keep away' },
    palisade: { wood: 4, key: '2', name: 'Palisade', blurb: 'a spiked wall — wolves cannot pass' },
    torch: { wood: 2, ember: 1, key: '3', name: 'Torch', blurb: 'carry light with you into the dark' },
  },
  mealBerries: 3, // berries cooked at a campfire into one meal
  berryFood: 16,
  mealFood: 48,

  // Wolves
  wolfRadius: 16,
  wolfSpeed: 128,
  wolfDaySpeed: 60,
  wolvesPerNight: 2, // +1 each night after the first
  wolfSpawnDistance: 620,
  fireRepelRadius: 150, // wolves will not enter a campfire's light
  torchRepelRadius: 70,

  // Weather
  stormEverySeconds: 46,
  stormLengthSeconds: 14,
  stormColdMultiplier: 2,

  // Camera
  cameraLerp: 6,
  lookAhead: 26,
};

// Palette: one volcanic-isle mood, day and night.
export const PALETTE = {
  seaDeep: '#0b2b33',
  seaShallow: '#14505c',
  sand: '#6b5638',
  basalt: '#4a3d2e',
  basaltLight: '#5c4c38',
  basaltDark: '#33291d',
  scorched: '#241c14',
  lava: '#ff7a1a',
  lavaBright: '#ffc233',
  ember: '#ff9a2e',
  emberWoodLeaf: '#e8632c',
  emberWoodTrunk: '#241a12',
  rock: '#6f6a63',
  rockDark: '#4c4844',
  berry: '#c93b6e',
  bush: '#3f6b34',
  bushDark: '#2c4a24',
  playerCoat: '#e8b23a',
  playerSkin: '#e8c39a',
  playerHair: '#3a2a1a',
  wolf: '#5a5f6e',
  wolfDark: '#3c404d',
  wolfEye: '#ff4d2e',
  fireCore: '#ffd76a',
  fireMid: '#ff8c2e',
  fireEdge: '#e83c12',
  hudPanel: 'rgba(12, 10, 8, 0.72)',
  hudBorder: '#8a6a3a',
  hudText: '#f2e3c2',
  hudDim: '#b09a72',
  barHealth: '#d8443a',
  barHunger: '#e8a13a',
  nightOverlay: 'rgba(8, 12, 34, 0.62)',
  duskOverlay: 'rgba(64, 24, 40, 0.30)',
};
