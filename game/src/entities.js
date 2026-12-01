// EMBERFALL — entities.js
// One job: the living things — the keeper, the ash-wolves that hunt at
// night, and the particles and floating texts that make hits and pickups
// read instantly.

import { CONFIG } from './config.js';

export function createPlayer(x, y) {
  return {
    x, y,
    radius: CONFIG.playerRadius,
    health: CONFIG.maxHealth,
    hunger: CONFIG.maxHunger,
    facing: 1, // -1 left, 1 right
    walkPhase: 0,
    moving: false,
    hurtFlash: 0,
    invulnerableUntil: 0,
    torch: false,
    gatherTarget: null,
    gatherProgress: 0,
    dead: false,
  };
}

/** A wolf: wanders far off by day, hunts the keeper by night. */
export function createWolf(x, y, night) {
  return {
    x, y,
    radius: CONFIG.wolfRadius,
    speed: CONFIG.wolfSpeed + night * 4,
    state: 'stalk', // stalk | chase | flee | blocked
    targetX: x,
    targetY: y,
    retargetIn: 0,
    attackCooldown: 0,
    howled: false,
    walkPhase: Math.random() * 6,
    seed: Math.random() * 1000,
  };
}

export function createParticles() {
  const list = [];
  return {
    list,
    burst(x, y, kind, n = 10) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 40 + Math.random() * 130;
        list.push({
          kind, x, y,
          vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30,
          life: 0.35 + Math.random() * 0.45, maxLife: 0.8,
          size: 2 + Math.random() * 3.5,
        });
      }
    },
    emberTrail(x, y) {
      list.push({
        kind: 'ember', x: x + (Math.random() - 0.5) * 20, y: y + (Math.random() - 0.5) * 8,
        vx: (Math.random() - 0.5) * 12, vy: -26 - Math.random() * 30,
        life: 0.9 + Math.random() * 0.7, maxLife: 1.6, size: 1.5 + Math.random() * 2,
      });
    },
    update(dt) {
      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i];
        p.life -= dt;
        if (p.life <= 0) { list.splice(i, 1); continue; }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += (p.kind === 'ember' ? -12 : 60) * dt;
      }
      if (list.length > 420) list.splice(0, list.length - 420);
    },
  };
}

export function createFloatTexts() {
  const list = [];
  return {
    list,
    add(x, y, text, color = '#f2e3c2') {
      list.push({ x, y, text, color, life: 1.15, maxLife: 1.15 });
    },
    update(dt) {
      for (let i = list.length - 1; i >= 0; i--) {
        const f = list[i];
        f.life -= dt;
        f.y -= 34 * dt;
        if (f.life <= 0) list.splice(i, 1);
      }
    },
  };
}

/**
 * Steer one wolf for a frame. Firelight repels it, palisades block it, and
 * at dawn it flees the island. Returns 'attack' when it lands a hit.
 */
export function updateWolf(wolf, dt, game) {
  const { player, world, structures } = game;
  wolf.attackCooldown = Math.max(0, wolf.attackCooldown - dt);
  wolf.walkPhase += dt * 9;

  const fireNear = structures.nearestFire(wolf.x, wolf.y);
  const distToPlayer = Math.hypot(player.x - wolf.x, player.y - wolf.y);
  const phase = world.phase().name;

  if (phase === 'day' && wolf.state !== 'flee') {
    // Daylight burns: the pack melts away to the treeline.
    wolf.state = 'flee';
  }

  let tx = wolf.x;
  let ty = wolf.y;
  if (wolf.state === 'flee') {
    const dx = wolf.x - world.cx;
    const dy = wolf.y - world.cy;
    const d = Math.hypot(dx, dy) || 1;
    tx = wolf.x + (dx / d) * 400;
    ty = wolf.y + (dy / d) * 400;
  } else if (fireNear && Math.hypot(fireNear.x - wolf.x, fireNear.y - wolf.y) < CONFIG.fireRepelRadius) {
    // Circle the firelight, looking for a gap — never step into it.
    wolf.state = 'stalk';
    const a = Math.atan2(wolf.y - fireNear.y, wolf.x - fireNear.x) + dt * 0.55;
    tx = fireNear.x + Math.cos(a) * (CONFIG.fireRepelRadius + 12);
    ty = fireNear.y + Math.sin(a) * (CONFIG.fireRepelRadius + 12);
  } else if (player.torch && distToPlayer < CONFIG.torchRepelRadius + 30) {
    wolf.state = 'stalk';
    const a = Math.atan2(wolf.y - player.y, wolf.x - player.x) + dt * 0.5;
    tx = player.x + Math.cos(a) * (CONFIG.torchRepelRadius + 26);
    ty = player.y + Math.sin(a) * (CONFIG.torchRepelRadius + 26);
  } else {
    wolf.state = 'chase';
    tx = player.x;
    ty = player.y;
  }

  const dx = tx - wolf.x;
  const dy = ty - wolf.y;
  const d = Math.hypot(dx, dy);
  const speed = wolf.state === 'flee' ? wolf.speed * 1.5 : wolf.speed;
  if (d > 4) {
    let nx = wolf.x + (dx / d) * speed * dt;
    let ny = wolf.y + (dy / d) * speed * dt;
    // Palisades are solid: slide along them instead of passing through.
    for (const p of structures.palisades) {
      const pd = Math.hypot(nx - p.x, ny - p.y);
      if (pd < p.radius + wolf.radius) {
        const push = (p.radius + wolf.radius - pd) || 0.01;
        nx += ((nx - p.x) / (pd || 1)) * push;
        ny += ((ny - p.y) / (pd || 1)) * push;
      }
    }
    const clamped = world.clampToIsland(nx, ny);
    wolf.x = clamped.x;
    wolf.y = clamped.y;
  }

  if (wolf.state === 'chase' && distToPlayer < wolf.radius + player.radius + 6 && wolf.attackCooldown <= 0) {
    wolf.attackCooldown = CONFIG.wolfHitCooldown;
    return 'attack';
  }
  return null;
}
