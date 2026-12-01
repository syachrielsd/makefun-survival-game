// EMBERFALL — main.js
// One job: the game loop — read input, update the world, hand state to the
// renderer. This is the entrypoint the page loads; every other file does
// one job and this file wires them together.

import { CONFIG } from './config.js';
import { createInput } from './input.js';
import { createWorld } from './world.js';
import { createPlayer, createWolf, createParticles, createFloatTexts, updateWolf } from './entities.js';
import { createInventory, createStructures, recipeList, payCost, buildCampfire, buildPalisade, cookMeal, eatBest } from './crafting.js';
import { createRenderer } from './render.js';
import { createAudio } from './audio.js';

const canvas = document.getElementById('game');
const params = new URLSearchParams(window.location.search);

export function createGame() {
  const world = createWorld();
  const player = createPlayer(world.cx, world.cy);
  const structures = createStructures();
  const inventory = createInventory();
  const particles = createParticles();
  const floatTexts = createFloatTexts();
  const audio = createAudio();
  const input = createInput(canvas);
  const renderer = createRenderer(canvas);

  const game = {
    world,
    player,
    structures,
    inventory,
    particles,
    floatTexts,
    audio,
    input,
    time: 0,
    camera: { x: world.cx - canvas.width / 2, y: world.cy - canvas.height / 2 },
    screen: 'title',
    started: false,
    wolves: [],
    wolvesSpawnedNight: 0,
    banner: null,
    bannerLeft: 0,
    toasts: [],
    nearestGatherable: null,
    stats: { gathered: 0, wolvesRepelled: 0, nightsSurvived: 0, crafted: 0 },
    recipeList: () => recipeList(inventory),
    toast(text, color) {
      game.toasts.push({ text, color: color || '#f2e3c2', life: 3.2 });
      if (game.toasts.length > 4) game.toasts.shift();
    },
    showBanner(text, sub, color, seconds = 2.6) {
      game.banner = { text, sub, color };
      game.bannerLeft = seconds;
    },
  };

  // ---- screenshot staging: real game state, set from a ?shot= preset ----
  // The presets only choose an opening position in the day and a stocked
  // pack — every pixel is still the game rendering its own state.
  function applyShotPreset(shot) {
    const cycle = CONFIG.dayLength + CONFIG.duskLength + CONFIG.nightLength;
    const stock = () => {
      inventory.wood = 14; inventory.stone = 9; inventory.berries = 7;
      inventory.ember = 3; inventory.meals = 1;
    };
    const fireNearPlayer = () => {
      structures.campfires.push({ x: player.x + 90, y: player.y + 40, radius: CONFIG.fireRepelRadius, lit: true });
      buildPalisade(structures, player.x, player.y, 1);
    };
    if (shot === 'cover') {
      world.clock = 26; // bright morning
      stock();
      // Stand the keeper beside a tree so the gather ring reads in frame.
      const tree = world.nodes.filter((n) => n.kind === 'tree' && n.amount > 0)
        .sort((a, b) => Math.hypot(a.x - player.x, a.y - player.y) - Math.hypot(b.x - player.x, b.y - player.y))[0];
      if (tree) { player.x = tree.x + 30; player.y = tree.y + 62; }
      fireNearPlayer();
      player.gatherTarget = tree || null;
      if (player.gatherTarget) player.gatherProgress = 0.55;
      const scout = createWolf(player.x + 430, player.y - 180, 1);
      scout.state = 'stalk';
      game.wolves.push(scout);
    } else if (shot === 'night') {
      world.clock = CONFIG.dayLength + CONFIG.duskLength + 12; // deep night
      stock();
      fireNearPlayer();
      player.torch = true;
      for (let i = 0; i < 3; i++) {
        const a = (-0.6 + i * 0.6) * Math.PI;
        const w = createWolf(player.x + Math.cos(a) * 300, player.y + Math.sin(a) * 300, 1);
        w.state = 'chase';
        game.wolves.push(w);
      }
    } else if (shot === 'storm') {
      world.clock = CONFIG.dayLength + 6; // dusk, storm rolling in
      world.stormLeft = 12;
      stock();
      fireNearPlayer();
    } else if (shot === 'craft') {
      world.clock = 40; // late morning
      inventory.wood = 22; inventory.stone = 12; inventory.berries = 9; inventory.ember = 4; inventory.meals = 2;
      const tree = world.nodes.filter((n) => n.kind === 'tree' && n.amount > 0)
        .sort((a, b) => Math.hypot(a.x - player.x, a.y - player.y) - Math.hypot(b.x - player.x, b.y - player.y))[0];
      if (tree) {
        player.x = tree.x + 30; player.y = tree.y + 62;
        player.gatherTarget = tree; player.gatherProgress = 0.7;
      }
      structures.campfires.push({ x: player.x - 130, y: player.y + 60, radius: CONFIG.fireRepelRadius, lit: true });
    }
    game.screen = 'playing';
    game.started = true;
  }
  const shot = params.get('shot');
  if (shot) applyShotPreset(shot);

  function spawnWolvesForNight() {
    const night = world.dayNumber;
    const count = CONFIG.wolvesPerNight + (night - 1);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + night;
      const x = player.x + Math.cos(a) * CONFIG.wolfSpawnDistance;
      const y = player.y + Math.sin(a) * CONFIG.wolfSpawnDistance;
      const clamped = world.clampToIsland(x, y);
      game.wolves.push(createWolf(clamped.x, clamped.y, night));
    }
    game.wolvesSpawnedNight = night;
    audio.howl();
    game.showBanner(`NIGHT ${night}`, 'The ash-wolves are hunting — stay in the firelight', '#ff6a4a');
  }

  function updatePlaying(dt) {
    // --- clock, weather, dawn ---
    const { dawned, phaseChanged, phase } = world.update(dt);
    if (dawned) {
      const regrown = world.regrow();
      game.stats.nightsSurvived = world.dayNumber - 1;
      if (world.dayNumber > CONFIG.nightsToWin) {
        game.screen = 'won';
        audio.win();
        return;
      }
      audio.dawn();
      game.showBanner(`DAWN OF DAY ${world.dayNumber}`, `You survived the night · ${regrown} nodes regrew`, '#ffd76a');
      game.toast('The pack melts away at first light', '#cfd6ff');
    }
    if (phaseChanged && phase.name === 'night' && game.wolvesSpawnedNight !== world.dayNumber) {
      spawnWolvesForNight();
    }
    if (world.isStorm() && phase.name !== 'day') {
      // Storms only bite after dark; by day they are just weather.
    }

    // --- movement ---
    const mv = input.moveVector();
    player.moving = mv.x !== 0 || mv.y !== 0;
    if (player.moving) {
      player.facing = mv.x !== 0 ? Math.sign(mv.x) : player.facing;
      player.walkPhase += dt;
      let nx = player.x + mv.x * CONFIG.playerSpeed * dt;
      let ny = player.y + mv.y * CONFIG.playerSpeed * dt;
      if (structures.blockedAt(nx, player.y, player.radius)) nx = player.x;
      if (structures.blockedAt(player.x, ny, player.radius)) ny = player.y;
      const clamped = world.clampToIsland(nx, ny);
      player.x = clamped.x;
      player.y = clamped.y;
    }

    // --- gathering (E held, or click a node) ---
    game.nearestGatherable = world.nearestNode(player.x, player.y, CONFIG.gatherRange);
    if (input.wasClicked()) {
      const wx = input.mouse.worldX;
      const wy = input.mouse.worldY;
      const clicked = world.nodes.find((n) => n.amount > 0 && Math.hypot(n.x - wx, n.y - wy) < 34);
      if (clicked && Math.hypot(clicked.x - player.x, clicked.y - player.y) < CONFIG.gatherRange + 40) {
        player.gatherTarget = clicked;
      }
    }
    if (input.keys.has('e') && game.nearestGatherable) player.gatherTarget = game.nearestGatherable;
    if (player.gatherTarget) {
      const t = player.gatherTarget;
      const d = Math.hypot(t.x - player.x, t.y - player.y);
      // Gathering only advances while E (or the mouse) is held — one tap
      // must not strip a whole node on its own.
      const holding = input.keys.has('e') || input.mouse.down;
      if (t.amount <= 0 || d > CONFIG.gatherRange + 30) {
        player.gatherTarget = null;
        player.gatherProgress = 0;
      } else if (holding) {
        player.gatherProgress += dt / CONFIG.gatherTime;
        if (player.gatherProgress >= 1) {
          const yields = { tree: ['wood', CONFIG.treeWood], rock: ['stone', CONFIG.rockStone], bush: ['berries', CONFIG.bushBerries], vent: ['ember', CONFIG.ventEmber] };
          const [key, amount] = yields[t.kind];
          inventory[key] += amount;
          t.amount -= 1;
          game.stats.gathered += amount;
          particles.burst(t.x, t.y - 10, 'spark', 8);
          floatTexts.add(t.x, t.y - 34, `+${amount} ${key}`, '#ffd76a');
          audio.chop();
          audio.pickup();
          player.gatherTarget = t.amount > 0 ? t : null;
          player.gatherProgress = 0;
        }
      } else {
        // Released mid-gather: the half-done work slips away.
        player.gatherProgress = Math.max(0, player.gatherProgress - dt * 1.5);
      }
    }

    // --- crafting ---
    const tryBuild = (id) => {
      const recipe = CONFIG.recipes[id];
      const cost = { wood: recipe.wood ?? 0, stone: recipe.stone ?? 0, ember: recipe.ember ?? 0 };
      if (!payCost(inventory, cost)) {
        game.toast(`Not enough: ${Object.entries(cost).filter(([, v]) => v > 0).map(([k, v]) => `${v} ${k}`).join(' + ')}`, '#ff9a7a');
        return;
      }
      if (id === 'campfire') {
        const f = buildCampfire(structures, player.x, player.y, player.facing);
        particles.burst(f.x, f.y - 10, 'ember', 14);
        game.toast('Campfire built — its light holds the wolves back', '#ffd76a');
      } else if (id === 'palisade') {
        buildPalisade(structures, player.x, player.y, player.facing);
        game.toast('Palisade raised — wolves cannot pass', '#ffd76a');
      } else if (id === 'torch') {
        player.torch = true;
        game.toast('Torch lit — carry light into the dark', '#ffd76a');
      }
      game.stats.crafted += 1;
      audio.craft();
    };
    if (input.wasPressed('1')) tryBuild('campfire');
    if (input.wasPressed('2')) tryBuild('palisade');
    if (input.wasPressed('3')) tryBuild('torch');
    if (input.wasPressed('4')) {
      const cooked = cookMeal(inventory, structures, player.x, player.y);
      if (cooked.ok) { game.toast('Cooked a meal (+48 hunger when eaten)', '#ffd76a'); audio.craft(); }
      else game.toast(cooked.reason, '#ff9a7a');
    }
    if (input.wasPressed('q')) {
      const fed = eatBest(inventory);
      if (fed > 0) {
        player.hunger = Math.min(CONFIG.maxHunger, player.hunger + fed);
        floatTexts.add(player.x, player.y - 34, `+${fed} hunger`, '#9ae89a');
        audio.eat();
      } else {
        game.toast('Nothing to eat — gather berries', '#ff9a7a');
      }
    }

    // --- hunger, cold, fire ---
    player.hunger = Math.max(0, player.hunger - CONFIG.hungerDrainPerSecond * dt);
    const inLight = structures.inFirelight(player.x, player.y);
    const night = phase.name === 'night';
    if (player.hunger <= 0) {
      player.health -= CONFIG.starveDamagePerSecond * dt;
      if (Math.random() < dt * 0.5) game.toast('Starving! Eat something (Q)', '#ff6a4a');
    }
    if (night && !inLight && !player.torch) {
      player.health -= CONFIG.coldDamagePerSecond * (world.isStorm() ? CONFIG.stormColdMultiplier : 1) * dt;
    }
    if (inLight && player.health < CONFIG.maxHealth) {
      player.health = Math.min(CONFIG.maxHealth, player.health + CONFIG.fireHealPerSecond * dt);
    }
    if (!night && player.health < CONFIG.maxHealth && player.hunger > 50) {
      player.health = Math.min(CONFIG.maxHealth, player.health + 0.6 * dt);
    }
    player.hurtFlash = Math.max(0, player.hurtFlash - dt);

    // --- wolves ---
    for (let i = game.wolves.length - 1; i >= 0; i--) {
      const w = game.wolves[i];
      const hit = updateWolf(w, dt, game);
      if (hit === 'attack' && game.time > player.invulnerableUntil) {
        player.health -= CONFIG.wolfHitDamage;
        player.invulnerableUntil = game.time + 0.8;
        player.hurtFlash = 0.5;
        particles.burst(player.x, player.y - 8, 'spark', 12);
        floatTexts.add(player.x, player.y - 36, `-${CONFIG.wolfHitDamage}`, '#ff6a4a');
        audio.hurt();
        // Knockback away from the wolf.
        const dx = player.x - w.x;
        const dy = player.y - w.y;
        const d = Math.hypot(dx, dy) || 1;
        player.x += (dx / d) * 26;
        player.y += (dy / d) * 26;
      }
      // A wolf that fled past the treeline is gone — and counts repelled.
      if (w.state === 'flee' && Math.hypot(w.x - player.x, w.y - player.y) > 900) {
        game.wolves.splice(i, 1);
        game.stats.wolvesRepelled += 1;
      }
    }
    if (structures.nearestFire(player.x, player.y)) audio.startCrackle();
    else audio.stopCrackle();

    // --- embers rising from vents and fires ---
    if (Math.random() < dt * 6) {
      const vents = world.nodes.filter((n) => n.kind === 'vent' && n.amount > 0);
      if (vents.length > 0) {
        const v = vents[Math.floor(Math.random() * vents.length)];
        particles.emberTrail(v.x, v.y - 4);
      }
    }
    if (Math.random() < dt * 10) {
      const f = structures.campfires[0];
      if (f) particles.emberTrail(f.x, f.y - 12);
    }

    particles.update(dt);
    floatTexts.update(dt);

    // --- camera: follow the keeper, lean toward the mouse ---
    const tx = player.x - canvas.width / 2 + (input.mouse.x - canvas.width / 2) * 0.12;
    const ty = player.y - canvas.height / 2 + (input.mouse.y - canvas.height / 2) * 0.12;
    game.camera.x += (tx - game.camera.x) * Math.min(1, CONFIG.cameraLerp * dt);
    game.camera.y += (ty - game.camera.y) * Math.min(1, CONFIG.cameraLerp * dt);
    game.camera.x = Math.max(0, Math.min(CONFIG.worldWidth - canvas.width, game.camera.x));
    game.camera.y = Math.max(0, Math.min(CONFIG.worldHeight - canvas.height, game.camera.y));
    input.mouse.worldX = input.mouse.x + game.camera.x;
    input.mouse.worldY = input.mouse.y + game.camera.y;

    if (player.health <= 0) {
      player.health = 0;
      player.dead = true;
      game.screen = 'dead';
      audio.stopCrackle();
      audio.lose();
    }
  }

  function update(dt) {
    game.time += dt;
    if (game.bannerLeft > 0) {
      game.bannerLeft -= dt;
      if (game.bannerLeft <= 0) game.banner = null;
    }
    for (let i = game.toasts.length - 1; i >= 0; i--) {
      game.toasts[i].life -= dt;
      if (game.toasts[i].life <= 0) game.toasts.splice(i, 1);
    }

    if (game.screen === 'title') {
      if (input.wasPressed('Enter') || input.wasClicked()) {
        audio.unlock();
        game.screen = 'playing';
        game.started = true;
        game.toast('Gather wood and stone before dusk — press E near a tree', '#ffd76a');
      }
      // Idle drift behind the title: embers from the vents.
      if (Math.random() < dt * 4) {
        const vents = world.nodes.filter((n) => n.kind === 'vent');
        const v = vents[Math.floor(Math.random() * vents.length)];
        if (v) particles.emberTrail(v.x, v.y - 4);
      }
      particles.update(dt);
    } else if (game.screen === 'playing') {
      if (input.wasPressed('p')) { game.screen = 'paused'; }
      else updatePlaying(dt);
    } else if (game.screen === 'paused') {
      if (input.wasPressed('p') || input.wasPressed('Enter')) game.screen = 'playing';
    } else if (game.screen === 'dead' || game.screen === 'won') {
      if (input.wasPressed('r')) window.location.reload();
    }
    if (input.wasPressed('m')) {
      const muted = audio.toggleMute();
      game.toast(muted ? 'Sound off' : 'Sound on');
    }
    input.endFrame();
  }

  // Canvas is a fixed 1280x800 stage; CSS scales it to the window.
  canvas.width = CONFIG.viewWidth;
  canvas.height = CONFIG.viewHeight;

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    renderer.render(game);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  window.__emberfall = game;
  return game;
}

createGame();
