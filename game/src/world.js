// EMBERFALL — world.js
// One job: the island itself — seeded generation of trees, rocks, bushes
// and ember vents, plus the day/night clock and the ash weather.
// Nothing here knows about the player or the wolves.

import { CONFIG } from './config.js';

/** Small deterministic RNG (mulberry32) so the island is the same every load. */
export function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const DAY_PHASE = { DAY: 'day', DUSK: 'dusk', NIGHT: 'night' };

export function createWorld(seed = 20261130) {
  const rng = makeRng(seed);
  const { worldWidth: W, worldHeight: H, islandMargin: M } = CONFIG;
  const cx = W / 2;
  const cy = H / 2;
  const rx = W / 2 - M;
  const ry = H / 2 - M;

  const insideIsland = (x, y) => {
    const dx = (x - cx) / rx;
    const dy = (y - cy) / ry;
    return dx * dx + dy * dy < 1;
  };
  const clampToIsland = (x, y) => {
    const dx = (x - cx) / rx;
    const dy = (y - cy) / ry;
    const d = Math.hypot(dx, dy);
    if (d <= 0.92) return { x, y };
    const s = 0.92 / d;
    return { x: cx + dx * s * rx, y: cy + dy * s * ry };
  };

  const nodes = [];
  let id = 0;
  const scatter = (kind, count, minGap) => {
    let placed = 0;
    let tries = 0;
    while (placed < count && tries < count * 40) {
      tries++;
      const x = M + rng() * (W - 2 * M);
      const y = M + rng() * (H - 2 * M);
      if (!insideIsland(x, y)) continue;
      // Keep the spawn clearing free.
      if (Math.hypot(x - cx, y - cy) < 190) continue;
      if (nodes.some((n) => Math.hypot(n.x - x, n.y - y) < minGap)) continue;
      nodes.push({ id: id++, kind, x, y, amount: kind === 'tree' ? 3 : kind === 'rock' ? 3 : kind === 'bush' ? 2 : 2, max: kind === 'tree' ? 3 : kind === 'rock' ? 3 : 2, sway: rng() * Math.PI * 2 });
      placed++;
    }
  };
  scatter('tree', 46, 90);
  scatter('rock', 30, 100);
  scatter('bush', 26, 90);
  scatter('vent', 12, 170);

  // Lava cracks: glowing seams across the basalt.
  const cracks = [];
  for (let i = 0; i < 9; i++) {
    const x = M + 120 + rng() * (W - 2 * M - 240);
    const y = M + 120 + rng() * (H - 2 * M - 240);
    if (!insideIsland(x, y)) continue;
    const angle = rng() * Math.PI;
    const len = 90 + rng() * 170;
    const pts = [];
    let px = x;
    let py = y;
    for (let s = 0; s <= 5; s++) {
      pts.push({ x: px, y: py });
      px += Math.cos(angle + (rng() - 0.5) * 0.7) * (len / 5);
      py += Math.sin(angle + (rng() - 0.5) * 0.7) * (len / 5);
    }
    cracks.push({ pts, pulse: rng() * Math.PI * 2 });
  }

  // Scorched patches and pebbles for ground texture.
  const speckles = [];
  for (let i = 0; i < 420; i++) {
    const x = rng() * W;
    const y = rng() * H;
    if (!insideIsland(x, y)) continue;
    speckles.push({ x, y, r: 1 + rng() * 3.2, dark: rng() < 0.6 });
  }

  return {
    seed,
    nodes,
    cracks,
    speckles,
    cx,
    cy,
    rx,
    ry,
    insideIsland,
    clampToIsland,
    // Clock: t counts seconds since dawn of day 1; dayNumber starts at 1.
    clock: 0,
    dayNumber: 1,
    stormTimer: CONFIG.stormEverySeconds,
    stormLeft: 0,
    /** Current phase of the day: day / dusk / night, plus 0..1 progress inside it. */
    phase() {
      const cycle = CONFIG.dayLength + CONFIG.duskLength + CONFIG.nightLength;
      const t = this.clock % cycle;
      if (t < CONFIG.dayLength) return { name: DAY_PHASE.DAY, progress: t / CONFIG.dayLength };
      if (t < CONFIG.dayLength + CONFIG.duskLength) return { name: DAY_PHASE.DUSK, progress: (t - CONFIG.dayLength) / CONFIG.duskLength };
      return { name: DAY_PHASE.NIGHT, progress: (t - CONFIG.dayLength - CONFIG.duskLength) / CONFIG.nightLength };
    },
    /** 0 in full daylight, 1 in the dead of night. */
    darkness() {
      const p = this.phase();
      if (p.name === DAY_PHASE.DAY) return 0;
      if (p.name === DAY_PHASE.DUSK) return p.progress * 0.85;
      return 0.85 + p.progress * 0.15;
    },
    isNight() { return this.phase().name === DAY_PHASE.NIGHT; },
    isStorm() { return this.stormLeft > 0; },
    update(dt) {
      const before = this.phase().name;
      this.clock += dt;
      const cycle = CONFIG.dayLength + CONFIG.duskLength + CONFIG.nightLength;
      const newDay = Math.floor(this.clock / cycle) + 1;
      let dawned = false;
      if (newDay !== this.dayNumber) { this.dayNumber = newDay; dawned = true; }
      if (this.stormLeft > 0) {
        this.stormLeft -= dt;
      } else {
        this.stormTimer -= dt;
        if (this.stormTimer <= 0) {
          this.stormLeft = CONFIG.stormLengthSeconds;
          this.stormTimer = CONFIG.stormEverySeconds;
        }
      }
      return { dawned, phaseChanged: before !== this.phase().name, phase: this.phase() };
    },
    /** Nodes regrow at dawn; returns how many came back. */
    regrow() {
      let n = 0;
      for (const node of this.nodes) {
        if (node.amount < node.max) { node.amount = node.max; n++; }
      }
      return n;
    },
    nearestNode(x, y, range) {
      let best = null;
      let bestD = range;
      for (const node of this.nodes) {
        if (node.amount <= 0) continue;
        const d = Math.hypot(node.x - x, node.y - y);
        if (d < bestD) { bestD = d; best = node; }
      }
      return best;
    },
  };
}
