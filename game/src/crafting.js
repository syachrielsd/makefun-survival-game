// EMBERFALL — crafting.js
// One job: the keeper's pack and what gets built — inventory, recipes,
// campfires, palisades, torches and cooking. Gathering itself lives in
// main.js; this file answers "what can I make, and what does it cost?"

import { CONFIG } from './config.js';

export function createInventory() {
  return { wood: 0, stone: 0, berries: 0, ember: 0, meals: 0 };
}

export function createStructures() {
  const campfires = []; // {x, y, radius, lit}
  const palisades = []; // {x, y, radius, hp}
  return {
    campfires,
    palisades,
    /** The nearest lit campfire to a point, or null. */
    nearestFire(x, y) {
      let best = null;
      let bestD = Infinity;
      for (const f of campfires) {
        if (!f.lit) continue;
        const d = Math.hypot(f.x - x, f.y - y);
        if (d < bestD) { bestD = d; best = f; }
      }
      return best;
    },
    /** Is this point inside any campfire's warm light? */
    inFirelight(x, y) {
      const f = this.nearestFire(x, y);
      return f !== null && Math.hypot(f.x - x, f.y - y) < f.radius;
    },
    /** A palisade blocks movement at this point. */
    blockedAt(x, y, radius) {
      return palisades.some((p) => Math.hypot(p.x - x, p.y - y) < p.radius + radius);
    },
  };
}

/** The recipes the HUD shows, in key order, with live affordability. */
export function recipeList(inventory) {
  return Object.entries(CONFIG.recipes).map(([id, r]) => {
    const cost = { wood: r.wood ?? 0, stone: r.stone ?? 0, ember: r.ember ?? 0 };
    const affordable = Object.entries(cost).every(([k, v]) => (inventory[k] ?? 0) >= v);
    return { id, ...r, cost, affordable };
  });
}

/** Try to pay a cost. Returns true and deducts, or false and leaves it. */
export function payCost(inventory, cost) {
  if (!Object.entries(cost).every(([k, v]) => (inventory[k] ?? 0) >= v)) return false;
  for (const [k, v] of Object.entries(cost)) inventory[k] -= v;
  return true;
}

/** Build a campfire just ahead of the keeper. */
export function buildCampfire(structures, x, y, facing) {
  const px = x + facing * 44;
  const py = y + 26;
  structures.campfires.push({ x: px, y: py, radius: CONFIG.fireRepelRadius, lit: true });
  return { x: px, y: py };
}

/** Build a palisade of three spiked posts ahead of the keeper. */
export function buildPalisade(structures, x, y, facing) {
  const built = [];
  for (let i = -1; i <= 1; i++) {
    const px = x + facing * 52;
    const py = y + i * 34;
    structures.palisades.push({ x: px, y: py, radius: 15, hp: 3 });
    built.push({ x: px, y: py });
  }
  return built;
}

/** Cook berries into a meal at the nearest campfire. */
export function cookMeal(inventory, structures, x, y) {
  if (inventory.berries < CONFIG.mealBerries) return { ok: false, reason: `need ${CONFIG.mealBerries} berries` };
  const fire = structures.nearestFire(x, y);
  if (!fire || Math.hypot(fire.x - x, fire.y - y) > 170) return { ok: false, reason: 'stand by a campfire to cook' };
  inventory.berries -= CONFIG.mealBerries;
  inventory.meals += 1;
  return { ok: true };
}

/** Eat the best food in the pack. Returns the hunger restored, or 0. */
export function eatBest(inventory) {
  if (inventory.meals > 0) { inventory.meals -= 1; return CONFIG.mealFood; }
  if (inventory.berries > 0) { inventory.berries -= 1; return CONFIG.berryFood; }
  return 0;
}
