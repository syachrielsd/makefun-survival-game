// EMBERFALL — render.js
// One job: everything the eye sees — the island, the sea, the keeper, the
// wolves, the firelight, the ash weather, and the HUD drawn in the same
// art as the world. No game logic lives here; it only reads state.

import { CONFIG, PALETTE } from './config.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, frac, fill, label, icon) {
  ctx.fillStyle = PALETTE.hudPanel;
  roundRect(ctx, x - 6, y - 6, w + 12, h + 22, 8);
  ctx.fill();
  ctx.strokeStyle = PALETTE.hudBorder;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#241a12';
  roundRect(ctx, x, y, w, h, 5);
  ctx.fill();
  ctx.fillStyle = fill;
  const fw = Math.max(0, Math.min(1, frac)) * w;
  if (fw > 0) { roundRect(ctx, x, y, fw, h, 5); ctx.fill(); }
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 12px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${icon} ${label} ${Math.ceil(frac * 100)}`, x + 2, y + h / 2 + 0.5);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  // Pre-render the island ground once: speckles and scorched patches.
  let groundCache = null;
  let groundKey = '';
  function groundCanvas(world) {
    const key = `${world.seed}`;
    if (groundCache && groundKey === key) return groundCache;
    groundKey = key;
    const c = document.createElement('canvas');
    c.width = CONFIG.worldWidth;
    c.height = CONFIG.worldHeight;
    const g = c.getContext('2d');
    // Sea.
    const sea = g.createLinearGradient(0, 0, CONFIG.worldWidth, CONFIG.worldHeight);
    sea.addColorStop(0, PALETTE.seaDeep);
    sea.addColorStop(0.5, PALETTE.seaShallow);
    sea.addColorStop(1, PALETTE.seaDeep);
    g.fillStyle = sea;
    g.fillRect(0, 0, CONFIG.worldWidth, CONFIG.worldHeight);
    // Island.
    g.fillStyle = PALETTE.basalt;
    g.beginPath();
    g.ellipse(world.cx, world.cy, world.rx, world.ry, 0, 0, Math.PI * 2);
    g.fill();
    // Sandy shore ring.
    g.strokeStyle = PALETTE.sand;
    g.lineWidth = 26;
    g.beginPath();
    g.ellipse(world.cx, world.cy, world.rx - 8, world.ry - 8, 0, 0, Math.PI * 2);
    g.stroke();
    // Speckles.
    for (const s of world.speckles) {
      g.fillStyle = s.dark ? 'rgba(0,0,0,0.25)' : 'rgba(255,220,170,0.07)';
      g.beginPath();
      g.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      g.fill();
    }
    groundCache = c;
    return c;
  }

  function drawNode(g, node, time) {
    const bob = Math.sin(time * 1.4 + node.sway) * 1.5;
    if (node.kind === 'tree') {
      g.strokeStyle = PALETTE.emberWoodTrunk;
      g.lineWidth = 7;
      g.beginPath();
      g.moveTo(node.x, node.y);
      g.lineTo(node.x, node.y - 34);
      g.stroke();
      g.fillStyle = node.amount > 0 ? PALETTE.emberWoodLeaf : '#5a3a22';
      g.beginPath();
      g.arc(node.x - 10, node.y - 40 + bob, 13, 0, Math.PI * 2);
      g.arc(node.x + 11, node.y - 38 + bob, 12, 0, Math.PI * 2);
      g.arc(node.x, node.y - 52 + bob, 14, 0, Math.PI * 2);
      g.fill();
      if (node.amount > 0) {
        g.fillStyle = PALETTE.lavaBright;
        g.beginPath();
        g.arc(node.x - 6, node.y - 44 + bob, 2.2, 0, Math.PI * 2);
        g.arc(node.x + 8, node.y - 50 + bob, 2.2, 0, Math.PI * 2);
        g.fill();
      }
    } else if (node.kind === 'rock') {
      g.fillStyle = node.amount > 0 ? PALETTE.rock : PALETTE.rockDark;
      g.beginPath();
      g.moveTo(node.x - 20, node.y);
      g.lineTo(node.x - 12, node.y - 22);
      g.lineTo(node.x + 8, node.y - 26);
      g.lineTo(node.x + 20, node.y);
      g.closePath();
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.14)';
      g.beginPath();
      g.moveTo(node.x - 12, node.y - 22);
      g.lineTo(node.x + 8, node.y - 26);
      g.lineTo(node.x + 2, node.y - 8);
      g.closePath();
      g.fill();
    } else if (node.kind === 'bush') {
      g.fillStyle = node.amount > 0 ? PALETTE.bush : PALETTE.bushDark;
      g.beginPath();
      g.arc(node.x - 10, node.y - 8, 12, 0, Math.PI * 2);
      g.arc(node.x + 10, node.y - 8, 12, 0, Math.PI * 2);
      g.arc(node.x, node.y - 16, 13, 0, Math.PI * 2);
      g.fill();
      if (node.amount > 0) {
        g.fillStyle = PALETTE.berry;
        for (const [ox, oy] of [[-8, -10], [7, -14], [2, -6]]) {
          g.beginPath();
          g.arc(node.x + ox, node.y + oy, 3.2, 0, Math.PI * 2);
          g.fill();
        }
      }
    } else if (node.kind === 'vent') {
      g.fillStyle = '#120d0a';
      g.beginPath();
      g.ellipse(node.x, node.y, 18, 9, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = node.amount > 0 ? PALETTE.lava : '#3a1c10';
      g.beginPath();
      g.ellipse(node.x, node.y, 11, 5, 0, 0, Math.PI * 2);
      g.fill();
      if (node.amount > 0) {
        g.fillStyle = PALETTE.lavaBright;
        g.beginPath();
        g.arc(node.x - 3, node.y - 1, 2.5, 0, Math.PI * 2);
        g.arc(node.x + 4, node.y + 1, 2, 0, Math.PI * 2);
        g.fill();
      }
    }
    if (node.amount <= 0) {
      ctx.save();
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = '#d8c9a8';
      ctx.font = '11px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('regrows at dawn', node.x, node.y + 16);
      ctx.restore();
    }
  }

  function drawPlayer(g, player, time) {
    const p = player;
    const step = p.moving ? Math.sin(p.walkPhase * 10) * 3 : 0;
    const flash = p.hurtFlash > 0 ? 0.6 : 0;
    // Shadow.
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.beginPath();
    g.ellipse(p.x, p.y + 12, 14, 5, 0, 0, Math.PI * 2);
    g.fill();
    // Legs.
    g.strokeStyle = '#2c2118';
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(p.x - 4, p.y + 2);
    g.lineTo(p.x - 4 + step, p.y + 12);
    g.moveTo(p.x + 4, p.y + 2);
    g.lineTo(p.x + 4 - step, p.y + 12);
    g.stroke();
    // Coat.
    g.fillStyle = flash > 0 ? '#ff6a4a' : PALETTE.playerCoat;
    roundRect(g, p.x - 11, p.y - 12, 22, 20, 7);
    g.fill();
    g.fillStyle = 'rgba(0,0,0,0.25)';
    g.fillRect(p.x - 11, p.y + 2, 22, 3);
    // Head.
    g.fillStyle = PALETTE.playerSkin;
    g.beginPath();
    g.arc(p.x, p.y - 20, 9.5, 0, Math.PI * 2);
    g.fill();
    // Hair + hood.
    g.fillStyle = PALETTE.playerHair;
    g.beginPath();
    g.arc(p.x, p.y - 23, 9.5, Math.PI, 0);
    g.fill();
    // Torch glow in hand.
    if (p.torch) {
      g.strokeStyle = '#5a3a1a';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(p.x + p.facing * 12, p.y - 4);
      g.lineTo(p.x + p.facing * 18, p.y - 18);
      g.stroke();
      g.fillStyle = PALETTE.fireCore;
      g.beginPath();
      g.arc(p.x + p.facing * 18, p.y - 21 + Math.sin(time * 9) * 1.5, 4.5, 0, Math.PI * 2);
      g.fill();
    }
    // Gather progress ring.
    if (p.gatherTarget && p.gatherProgress > 0) {
      g.strokeStyle = 'rgba(242,227,194,0.35)';
      g.lineWidth = 4;
      g.beginPath();
      g.arc(p.x, p.y - 20, 20, 0, Math.PI * 2);
      g.stroke();
      g.strokeStyle = PALETTE.lavaBright;
      g.beginPath();
      g.arc(p.x, p.y - 20, 20, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p.gatherProgress);
      g.stroke();
    }
  }

  function drawWolf(g, wolf, time) {
    const w = wolf;
    const step = Math.sin(w.walkPhase) * 3;
    const dir = w.x < w.targetX ? 1 : -1;
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.beginPath();
    g.ellipse(w.x, w.y + 12, 16, 5, 0, 0, Math.PI * 2);
    g.fill();
    // Tail.
    g.strokeStyle = PALETTE.wolfDark;
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(w.x - dir * 14, w.y - 2);
    g.lineTo(w.x - dir * 24, w.y - 10 + step);
    g.stroke();
    // Body.
    g.fillStyle = PALETTE.wolf;
    g.beginPath();
    g.ellipse(w.x, w.y, 17, 10, 0, 0, Math.PI * 2);
    g.fill();
    // Head.
    g.beginPath();
    g.arc(w.x + dir * 16, w.y - 6, 9, 0, Math.PI * 2);
    g.fill();
    // Ears.
    g.fillStyle = PALETTE.wolfDark;
    g.beginPath();
    g.moveTo(w.x + dir * 10, w.y - 12);
    g.lineTo(w.x + dir * 13, w.y - 20);
    g.lineTo(w.x + dir * 17, w.y - 12);
    g.closePath();
    g.fill();
    // Eyes — the threat reads at a glance.
    g.fillStyle = PALETTE.wolfEye;
    g.beginPath();
    g.arc(w.x + dir * 19, w.y - 8, 2.2, 0, Math.PI * 2);
    g.fill();
    if (w.state === 'chase') {
      g.strokeStyle = 'rgba(255,77,46,0.8)';
      g.lineWidth = 1.5;
      g.beginPath();
      g.arc(w.x, w.y - 2, 24 + Math.sin(time * 6) * 2, 0, Math.PI * 2);
      g.stroke();
    }
  }

  function drawCampfire(g, fire, time) {
    const flick = Math.sin(time * 11 + fire.x) * 2 + Math.sin(time * 17) * 1.5;
    g.fillStyle = 'rgba(0,0,0,0.4)';
    g.beginPath();
    g.ellipse(fire.x, fire.y + 6, 22, 7, 0, 0, Math.PI * 2);
    g.fill();
    // Stone ring.
    g.fillStyle = PALETTE.rockDark;
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      g.beginPath();
      g.arc(fire.x + Math.cos(a) * 17, fire.y + Math.sin(a) * 9, 4.5, 0, Math.PI * 2);
      g.fill();
    }
    // Flame.
    g.fillStyle = PALETTE.fireEdge;
    g.beginPath();
    g.moveTo(fire.x - 9, fire.y);
    g.quadraticCurveTo(fire.x - 11, fire.y - 22 + flick, fire.x, fire.y - 30 + flick);
    g.quadraticCurveTo(fire.x + 11, fire.y - 22 + flick, fire.x + 9, fire.y);
    g.closePath();
    g.fill();
    g.fillStyle = PALETTE.fireMid;
    g.beginPath();
    g.moveTo(fire.x - 6, fire.y);
    g.quadraticCurveTo(fire.x - 7, fire.y - 15 + flick, fire.x, fire.y - 21 + flick);
    g.quadraticCurveTo(fire.x + 7, fire.y - 15 + flick, fire.x + 6, fire.y);
    g.closePath();
    g.fill();
    g.fillStyle = PALETTE.fireCore;
    g.beginPath();
    g.arc(fire.x, fire.y - 6, 4 + Math.sin(time * 13) * 0.8, 0, Math.PI * 2);
    g.fill();
  }

  function drawPalisade(g, p) {
    g.strokeStyle = '#4a2f16';
    g.lineWidth = 6;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(p.x - 5, p.y + 12);
    g.lineTo(p.x - 8, p.y - 16);
    g.moveTo(p.x + 5, p.y + 12);
    g.lineTo(p.x + 8, p.y - 16);
    g.moveTo(p.x, p.y + 12);
    g.lineTo(p.x, p.y - 20);
    g.stroke();
    g.fillStyle = '#c9a86a';
    for (const [ox, oy] of [[-8, -16], [8, -16], [0, -20]]) {
      g.beginPath();
      g.moveTo(p.x + ox - 3, p.y + oy + 3);
      g.lineTo(p.x + ox, p.y + oy - 4);
      g.lineTo(p.x + ox + 3, p.y + oy + 3);
      g.closePath();
      g.fill();
    }
  }

  function drawHUD(g, game) {
    const { player, world, inventory, stats } = game;
    const W = canvas.width;
    // Top-left: vitals.
    bar(g, 18, 22, 220, 14, player.health / CONFIG.maxHealth, PALETTE.barHealth, 'HEALTH', '♥');
    bar(g, 18, 58, 220, 14, player.hunger / CONFIG.maxHunger, PALETTE.barHunger, 'HUNGER', '🍖');
    // Top-center: day + clock dial.
    const cx = W / 2;
    g.fillStyle = PALETTE.hudPanel;
    roundRect(g, cx - 130, 12, 260, 44, 10);
    g.fill();
    g.strokeStyle = PALETTE.hudBorder;
    g.lineWidth = 1;
    g.stroke();
    const phase = world.phase();
    const phaseLabel = phase.name === 'day' ? '☀ DAY' : phase.name === 'dusk' ? '🌇 DUSK' : '☾ NIGHT';
    g.fillStyle = PALETTE.hudText;
    g.font = 'bold 15px Georgia, serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(`Day ${world.dayNumber} — ${phaseLabel}`, cx, 28);
    // Clock arc: sun/moon travel across a small arc.
    const cycle = CONFIG.dayLength + CONFIG.duskLength + CONFIG.nightLength;
    const t = world.clock % cycle;
    const frac = t / cycle;
    const ax = cx - 100 + frac * 200;
    const ay = 48 - Math.sin(frac * Math.PI) * 10;
    g.strokeStyle = PALETTE.hudDim;
    g.beginPath();
    g.moveTo(cx - 100, 48);
    g.quadraticCurveTo(cx, 30, cx + 100, 48);
    g.stroke();
    g.fillStyle = phase.name === 'night' ? '#cfd6ff' : PALETTE.lavaBright;
    g.beginPath();
    g.arc(ax, ay, 5, 0, Math.PI * 2);
    g.fill();
    // Top-right: inventory.
    const inv = [
      ['🪵', 'wood', inventory.wood],
      ['🪨', 'stone', inventory.stone],
      ['🫐', 'berries', inventory.berries],
      ['🔥', 'ember', inventory.ember],
      ['🍲', 'meals', inventory.meals],
    ];
    let ix = W - 18;
    g.font = 'bold 13px Georgia, serif';
    for (const [icon, name, n] of inv) {
      const label = `${icon} ${n}`;
      const w = g.measureText(label).width + 16;
      ix -= w + 6;
      g.fillStyle = PALETTE.hudPanel;
      roundRect(g, ix, 14, w, 26, 8);
      g.fill();
      g.strokeStyle = PALETTE.hudBorder;
      g.stroke();
      g.fillStyle = n > 0 ? PALETTE.hudText : PALETTE.hudDim;
      g.textAlign = 'left';
      g.fillText(label, ix + 8, 27);
    }
    // Bottom: craft bar.
    const recipes = game.recipeList();
    const bw = 300;
    const bx = (W - bw) / 2;
    const by = canvas.height - 58;
    g.fillStyle = PALETTE.hudPanel;
    roundRect(g, bx - 8, by - 8, bw + 16, 52, 10);
    g.fill();
    g.strokeStyle = PALETTE.hudBorder;
    g.stroke();
    g.textAlign = 'center';
    recipes.forEach((r, i) => {
      const x = bx + 50 + i * 100;
      const cost = Object.entries(r.cost).filter(([, v]) => v > 0).map(([k, v]) => `${v} ${k}`).join(' + ');
      g.fillStyle = r.affordable ? PALETTE.hudText : PALETTE.hudDim;
      g.font = 'bold 13px Georgia, serif';
      g.fillText(`[${r.key}] ${r.name}`, x, by + 8);
      g.font = '11px Georgia, serif';
      g.fillText(cost, x, by + 26);
    });
    g.fillStyle = PALETTE.hudDim;
    g.font = '11px Georgia, serif';
    g.fillText('E gather · Q eat · 4 cook at fire · P pause · M mute', W / 2, canvas.height - 6);
    // Objective line under the vitals.
    g.textAlign = 'left';
    g.fillStyle = PALETTE.hudText;
    g.font = '13px Georgia, serif';
    const objective = world.dayNumber > CONFIG.nightsToWin
      ? 'You survived the ashfall nights.'
      : `Survive ${CONFIG.nightsToWin} nights — ${CONFIG.nightsToWin - world.dayNumber + 1} to go · wolves ${stats.wolvesRepelled} repelled`;
    g.fillText(objective, 18, 96);
  }

  function drawBanner(g, text, sub, color) {
    const W = canvas.width;
    g.fillStyle = 'rgba(8,6,4,0.66)';
    g.fillRect(0, canvas.height / 2 - 64, W, 128);
    g.fillStyle = color;
    g.font = 'bold 44px Georgia, serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, W / 2, canvas.height / 2 - 18);
    g.fillStyle = PALETTE.hudText;
    g.font = '17px Georgia, serif';
    g.fillText(sub, W / 2, canvas.height / 2 + 28);
  }

  return {
    ctx,
    render(game) {
      const { world, player, camera, time } = game;
      const g = ctx;
      const vw = canvas.width;
      const vh = canvas.height;
      g.clearRect(0, 0, vw, vh);
      g.save();
      g.translate(-camera.x, -camera.y);

      // Ground + sea.
      g.drawImage(groundCanvas(world), 0, 0);
      // Lava cracks glow.
      for (const crack of world.cracks) {
        const pulse = 0.55 + Math.sin(time * 2 + crack.pulse) * 0.2;
        g.strokeStyle = `rgba(255,122,26,${pulse})`;
        g.lineWidth = 3;
        g.lineJoin = 'round';
        g.beginPath();
        crack.pts.forEach((p, i) => (i === 0 ? g.moveTo(p.x, p.y) : g.lineTo(p.x, p.y)));
        g.stroke();
        g.strokeStyle = `rgba(255,194,51,${pulse * 0.7})`;
        g.lineWidth = 1.2;
        g.stroke();
      }
      // Nodes, sorted so nearer things draw over farther ones.
      const drawables = [];
      for (const n of world.nodes) drawables.push({ y: n.y, draw: () => drawNode(g, n, time) });
      for (const f of game.structures.campfires) drawables.push({ y: f.y, draw: () => drawCampfire(g, f, time) });
      for (const p of game.structures.palisades) drawables.push({ y: p.y, draw: () => drawPalisade(g, p) });
      for (const w of game.wolves) drawables.push({ y: w.y, draw: () => drawWolf(g, w, time) });
      drawables.push({ y: player.y, draw: () => drawPlayer(g, player, time) });
      drawables.sort((a, b) => a.y - b.y);
      for (const d of drawables) d.draw();

      // Particles (embers, sparks, ash puffs).
      for (const p of game.particles.list) {
        const alpha = Math.max(0, p.life / p.maxLife);
        g.fillStyle = p.kind === 'ember' ? `rgba(255,170,60,${alpha})` : p.kind === 'spark' ? `rgba(255,220,120,${alpha})` : `rgba(220,200,180,${alpha})`;
        g.beginPath();
        g.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        g.fill();
      }

      // Gather hint ring on the nearest node.
      if (game.nearestGatherable && !player.gatherTarget) {
        const n = game.nearestGatherable;
        g.strokeStyle = 'rgba(242,227,194,0.8)';
        g.lineWidth = 2;
        g.setLineDash([6, 5]);
        g.beginPath();
        g.arc(n.x, n.y - 10, 30 + Math.sin(time * 4) * 2, 0, Math.PI * 2);
        g.stroke();
        g.setLineDash([]);
        g.fillStyle = PALETTE.hudText;
        g.font = 'bold 12px Georgia, serif';
        g.textAlign = 'center';
        g.fillText('E — gather', n.x, n.y - 52);
      }

      // Floating texts.
      g.font = 'bold 14px Georgia, serif';
      g.textAlign = 'center';
      for (const f of game.floatTexts.list) {
        g.globalAlpha = Math.max(0, f.life / f.maxLife);
        g.fillStyle = f.color;
        g.fillText(f.text, f.x, f.y);
      }
      g.globalAlpha = 1;
      g.restore();

      // Daylight wash: full day reads warm and bright, dusk turns amber,
      // and only night goes dark. Without this the isle reads as night
      // even at noon.
      const dark = world.darkness();
      if (dark < 0.45) {
        const warmth = 1 - dark / 0.45;
        g.fillStyle = `rgba(255, 196, 120, ${(0.13 * warmth).toFixed(3)})`;
        g.fillRect(0, 0, vw, vh);
      }

      // Night darkness + firelight (screen space, after the world).
      if (dark > 0.02) {
        g.fillStyle = `rgba(8,12,34,${dark * 0.82})`;
        g.fillRect(0, 0, vw, vh);
        // Punch warm light back in around every flame and the torch.
        g.globalCompositeOperation = 'lighter';
        const lights = [];
        for (const f of game.structures.campfires) lights.push({ x: f.x - camera.x, y: f.y - camera.y, r: 190 });
        if (player.torch) lights.push({ x: player.x - camera.x, y: player.y - camera.y, r: 120 });
        for (const l of lights) {
          const grad = g.createRadialGradient(l.x, l.y, 8, l.x, l.y, l.r);
          grad.addColorStop(0, 'rgba(255,170,70,0.34)');
          grad.addColorStop(0.6, 'rgba(255,120,40,0.14)');
          grad.addColorStop(1, 'rgba(255,120,40,0)');
          g.fillStyle = grad;
          g.beginPath();
          g.arc(l.x, l.y, l.r, 0, Math.PI * 2);
          g.fill();
        }
        g.globalCompositeOperation = 'source-over';
      }

      // Ash weather: falling grey-orange flecks, denser in a storm.
      const ashCount = world.isStorm() ? 170 : 55;
      g.fillStyle = world.isStorm() ? 'rgba(200,180,160,0.55)' : 'rgba(200,180,160,0.28)';
      for (let i = 0; i < ashCount; i++) {
        const seed = i * 137.5;
        const speed = 26 + (i % 5) * 9;
        const drift = Math.sin(time * 0.7 + i) * 18 + (world.isStorm() ? -34 : -8);
        const x = ((seed + time * drift) % (vw + 40) + vw + 40) % (vw + 40) - 20;
        const y = ((seed * 1.7 + time * speed) % (vh + 20) + vh + 20) % (vh + 20) - 10;
        g.fillRect(x, y, 2.2, 2.2);
      }

      // Vignette.
      const vig = g.createRadialGradient(vw / 2, vh / 2, vh * 0.42, vw / 2, vh / 2, vh * 0.85);
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, 'rgba(0,0,0,0.42)');
      g.fillStyle = vig;
      g.fillRect(0, 0, vw, vh);

      if (game.screen === 'playing' || game.screen === 'paused') drawHUD(g, game);

      // Toasts.
      let ty = vh - 96;
      g.font = 'bold 14px Georgia, serif';
      g.textAlign = 'center';
      for (const toast of game.toasts) {
        const alpha = Math.min(1, toast.life / 0.6);
        g.globalAlpha = alpha;
        const w = g.measureText(toast.text).width + 24;
        g.fillStyle = PALETTE.hudPanel;
        roundRect(g, vw / 2 - w / 2, ty - 16, w, 26, 8);
        g.fill();
        g.fillStyle = toast.color || PALETTE.hudText;
        g.fillText(toast.text, vw / 2, ty - 2);
        g.globalAlpha = 1;
        ty -= 32;
      }

      if (game.screen === 'title') {
        g.fillStyle = 'rgba(6,4,3,0.62)';
        g.fillRect(0, 0, vw, vh);
        g.fillStyle = PALETTE.lavaBright;
        g.font = 'bold 64px Georgia, serif';
        g.textAlign = 'center';
        g.fillText('EMBERFALL', vw / 2, vh / 2 - 96);
        g.fillStyle = PALETTE.hudText;
        g.font = '19px Georgia, serif';
        g.fillText('A lone keeper. A volcanic isle. Three nights of ash and teeth.', vw / 2, vh / 2 - 52);
        g.font = '15px Georgia, serif';
        g.fillStyle = PALETTE.hudDim;
        const lines = [
          'WASD / arrows — move      E — gather wood, stone, berries, ember',
          '1 campfire · 2 palisade · 3 torch      4 cook a meal by the fire      Q eat',
          'Gather by day. Build before dusk. The ash-wolves hunt after dark —',
          'firelight holds them back, palisades stop them, and the cold bites',
          'any keeper caught in the open. Survive 3 nights to see the dawn.',
        ];
        lines.forEach((l, i) => g.fillText(l, vw / 2, vh / 2 + 8 + i * 24));
        g.fillStyle = PALETTE.lavaBright;
        g.font = 'bold 20px Georgia, serif';
        g.fillText(game.started ? 'Press Enter to return to the isle' : 'Press Enter or click to begin', vw / 2, vh / 2 + 152);
      } else if (game.screen === 'paused') {
        drawBanner(g, 'PAUSED', 'Press P to keep surviving', PALETTE.hudText);
      } else if (game.screen === 'dead') {
        drawBanner(g, 'THE ASH TOOK YOU', `You lasted ${game.stats.nightsSurvived} night${game.stats.nightsSurvived === 1 ? '' : 's'} · ${game.stats.gathered} gathered · press R to try again`, '#ff6a4a');
      } else if (game.screen === 'won') {
        drawBanner(g, 'DAWN BREAKS — YOU LIVED', `3 nights survived · ${game.stats.gathered} gathered · ${game.stats.wolvesRepelled} wolves repelled · press R to play again`, PALETTE.lavaBright);
      }
      if (game.banner) {
        drawBanner(g, game.banner.text, game.banner.sub, game.banner.color);
      }
    },
  };
}
