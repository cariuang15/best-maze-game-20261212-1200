// All drawing: the foggy hedge maze, lantern light, the map that fills
// in, HUD, and the title / level-clear / win screens.

import { COLORS, LEVELS, TITLE, SUBTITLE, formatTime, formatTimeTenths } from './config.js';
import { N, E, S, W } from './world.js';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.w = 0;
    this.h = 0;
    this.dpr = 1;
    this.resize();
  }

  resize() {
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  // Maze layout: fit the whole maze under the HUD, centred.
  layout(world) {
    const hudH = 64;
    const availW = this.w - 32;
    const availH = this.h - hudH - 28;
    const cell = Math.floor(Math.min(availW / world.cols, availH / world.rows));
    const mw = cell * world.cols;
    const mh = cell * world.rows;
    return { cell, ox: (this.w - mw) / 2, oy: hudH + (availH - mh) / 2, mw, mh, hudH };
  }

  cellAt(world, px, py) {
    const L = this.layout(world);
    return { x: Math.floor((px - L.ox) / L.cell), y: Math.floor((py - L.oy) / L.cell) };
  }

  draw(world, now) {
    const { ctx } = this;
    ctx.fillStyle = COLORS.nightDeep;
    ctx.fillRect(0, 0, this.w, this.h);
    this.drawStars(now);
    const L = this.layout(world);
    this.drawMaze(world, L, now);
    this.drawFog(world, L);
    this.drawFireflies(world, L, now);
    this.drawHud(world, L);
    if (world.state === 'title') this.drawTitle(world, now);
    if (world.state === 'paused') this.drawPanel('PAUSED', ['P or ESC to keep walking', 'M sound · R restart run']);
    if (world.state === 'levelclear') this.drawLevelClear(world);
    if (world.state === 'win') this.drawWin(world, now);
  }

  drawStars(now) {
    const { ctx } = this;
    ctx.save();
    for (let i = 0; i < 90; i++) {
      const x = ((i * 173.3) % 1) * this.w + ((i * 37) % 53);
      const y = ((i * 97.7) % 1) * this.h * 0.5;
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(now * 0.7 + i * 1.7));
      ctx.globalAlpha = 0.25 * tw;
      ctx.fillStyle = '#cfe0ff';
      ctx.fillRect(x % this.w, y, 2, 2);
    }
    ctx.restore();
  }

  drawMaze(world, L, now) {
    const { ctx } = this;
    const { cell, ox, oy } = L;
    // Ground, checkerboard of night grass; explored cells read warmer.
    for (let y = 0; y < world.rows; y++) {
      for (let x = 0; x < world.cols; x++) {
        const explored = world.explored[y * world.cols + x];
        ctx.fillStyle = explored
          ? ((x + y) % 2 ? COLORS.explored : '#22365a')
          : ((x + y) % 2 ? COLORS.ground : COLORS.groundAlt);
        ctx.fillRect(ox + x * cell, oy + y * cell, cell + 1, cell + 1);
        if (explored && world.decor[y * world.cols + x] === 0) {
          ctx.fillStyle = 'rgba(126,240,201,0.20)';
          const gx = ox + x * cell + cell * 0.3;
          const gy = oy + y * cell + cell * 0.72;
          ctx.fillRect(gx, gy, 2, cell * 0.16);
          ctx.fillRect(gx + 4, gy + 2, 2, cell * 0.12);
        }
      }
    }
    // Click-path trail.
    if (world.path.length) {
      ctx.save();
      ctx.fillStyle = 'rgba(255,217,122,0.75)';
      for (const step of world.path) {
        ctx.beginPath();
        ctx.arc(ox + (step.x + 0.5) * cell, oy + (step.y + 0.5) * cell, Math.max(2, cell * 0.07), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    this.drawGate(world, L, now);
    for (const shard of world.shards) if (!shard.taken) this.drawShard(world, L, shard, now);
    this.drawWalls(world, L);
    this.drawPlayer(world, L, now);
    // Particles.
    for (const p of world.particles) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, p.life);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(ox + p.x * cell, oy + p.y * cell, Math.max(1.5, p.size * cell), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // Frame.
    ctx.strokeStyle = 'rgba(255,217,122,0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(ox - 3, oy - 3, L.mw + 6, L.mh + 6);
  }

  drawWalls(world, L) {
    const { ctx } = this;
    const { cell, ox, oy } = L;
    const t = Math.max(5, cell * 0.30);
    const hedge = (x1, y1, x2, y2, seed) => {
      ctx.strokeStyle = COLORS.hedgeDark;
      ctx.lineWidth = t + 3;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      ctx.strokeStyle = COLORS.hedge;
      ctx.lineWidth = t;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      // Leaf speckles along the hedge, deterministic per segment.
      ctx.fillStyle = COLORS.hedgeLight;
      const steps = 4;
      for (let i = 0; i <= steps; i++) {
        const f = i / steps;
        const jx = Math.sin(seed * 12.9 + i * 7.3) * t * 0.22;
        const jy = Math.cos(seed * 9.1 + i * 5.7) * t * 0.22;
        ctx.globalAlpha = 0.55;
        ctx.beginPath();
        ctx.arc(x1 + (x2 - x1) * f + jx, y1 + (y2 - y1) * f + jy, t * 0.16, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };
    for (let y = 0; y < world.rows; y++) {
      for (let x = 0; x < world.cols; x++) {
        const w = world.walls[y * world.cols + x];
        const px = ox + x * cell, py = oy + y * cell;
        if (w & N) hedge(px, py, px + cell, py, x * 31 + y * 17);
        if (w & W) hedge(px, py, px, py + cell, x * 13 + y * 41);
        if (y === world.rows - 1 && (w & S)) hedge(px, py + cell, px + cell, py + cell, x * 7 + y);
        if (x === world.cols - 1 && (w & E)) hedge(px + cell, py, px + cell, py + cell, x + y * 19);
      }
    }
  }

  drawGate(world, L, now) {
    const { ctx } = this;
    const { cell, ox, oy } = L;
    const gx = ox + (world.gate.x + 0.5) * cell;
    const gy = oy + (world.gate.y + 0.5) * cell;
    const open = world.gateOpen;
    const pulse = 0.75 + 0.25 * Math.sin(now * 3);
    ctx.save();
    if (open) {
      const glow = ctx.createRadialGradient(gx, gy, 2, gx, gy, cell * 1.5);
      glow.addColorStop(0, `rgba(126,240,201,${0.55 * pulse})`);
      glow.addColorStop(1, 'rgba(126,240,201,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(gx - cell * 1.5, gy - cell * 1.5, cell * 3, cell * 3);
    }
    // Stone arch.
    ctx.fillStyle = COLORS.stone;
    const aw = cell * 0.78, ah = cell * 0.86;
    ctx.fillRect(gx - aw / 2, gy - ah / 2, aw * 0.18, ah);
    ctx.fillRect(gx + aw / 2 - aw * 0.18, gy - ah / 2, aw * 0.18, ah);
    ctx.fillRect(gx - aw / 2, gy - ah / 2, aw, ah * 0.18);
    ctx.fillStyle = COLORS.stoneDark;
    ctx.fillRect(gx - aw / 2, gy + ah / 2 - 3, aw, 3);
    // Doorway light / sealed door.
    ctx.fillStyle = open ? `rgba(190,255,230,${0.85 * pulse})` : '#232f47';
    ctx.fillRect(gx - aw * 0.32, gy - ah * 0.32, aw * 0.64, ah * 0.82);
    if (!open) {
      ctx.strokeStyle = COLORS.gateLocked;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(gx - aw * 0.32, gy - ah * 0.32);
      ctx.lineTo(gx + aw * 0.32, gy + ah * 0.5);
      ctx.moveTo(gx + aw * 0.32, gy - ah * 0.32);
      ctx.lineTo(gx - aw * 0.32, gy + ah * 0.5);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawShard(world, L, shard, now) {
    const { ctx } = this;
    const { cell, ox, oy } = L;
    const explored = world.explored[shard.y * world.cols + shard.x];
    const sx = ox + (shard.x + 0.5) * cell;
    const sy = oy + (shard.y + 0.5) * cell + Math.sin(now * 2.4 + shard.phase) * cell * 0.06;
    ctx.save();
    ctx.globalAlpha = explored ? 1 : 0.35;
    const glow = ctx.createRadialGradient(sx, sy, 1, sx, sy, cell * 0.8);
    glow.addColorStop(0, 'rgba(255,184,77,0.65)');
    glow.addColorStop(1, 'rgba(255,184,77,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sx - cell * 0.8, sy - cell * 0.8, cell * 1.6, cell * 1.6);
    // Crystal.
    const r = cell * 0.20;
    ctx.fillStyle = COLORS.shard;
    ctx.beginPath();
    ctx.moveTo(sx, sy - r * 1.5);
    ctx.lineTo(sx + r * 0.75, sy);
    ctx.lineTo(sx, sy + r * 1.5);
    ctx.lineTo(sx - r * 0.75, sy);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = COLORS.lanternCore;
    ctx.beginPath();
    ctx.moveTo(sx, sy - r * 0.9);
    ctx.lineTo(sx + r * 0.38, sy);
    ctx.lineTo(sx, sy + r * 0.9);
    ctx.lineTo(sx - r * 0.38, sy);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  drawPlayer(world, L, now) {
    const { ctx } = this;
    const { cell, ox, oy } = L;
    const p = world.player;
    const px = ox + p.x * cell;
    const py = oy + p.y * cell;
    const bob = p.moving ? Math.abs(Math.sin(p.walkPhase)) * cell * 0.06 : Math.sin(now * 2) * cell * 0.015;
    ctx.save();
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(px, py + cell * 0.30, cell * 0.24, cell * 0.09, 0, 0, Math.PI * 2);
    ctx.fill();
    // Cloak.
    const sway = p.moving ? Math.sin(p.walkPhase) * cell * 0.05 : 0;
    ctx.fillStyle = COLORS.cloak;
    ctx.beginPath();
    ctx.moveTo(px, py - cell * 0.42 - bob);
    ctx.quadraticCurveTo(px + cell * 0.30, py - cell * 0.10 - bob, px + cell * 0.26 + sway, py + cell * 0.30);
    ctx.quadraticCurveTo(px, py + cell * 0.20, px - cell * 0.26 + sway, py + cell * 0.30);
    ctx.quadraticCurveTo(px - cell * 0.30, py - cell * 0.10 - bob, px, py - cell * 0.42 - bob);
    ctx.fill();
    ctx.fillStyle = COLORS.cloakDark;
    ctx.beginPath();
    ctx.moveTo(px, py - cell * 0.42 - bob);
    ctx.quadraticCurveTo(px + cell * 0.16, py - cell * 0.05 - bob, px + cell * 0.13 + sway, py + cell * 0.28);
    ctx.quadraticCurveTo(px, py + cell * 0.18, px - cell * 0.13 + sway, py + cell * 0.28);
    ctx.quadraticCurveTo(px - cell * 0.16, py - cell * 0.05 - bob, px, py - cell * 0.42 - bob);
    ctx.fill();
    // Hood + face.
    ctx.fillStyle = COLORS.cloak;
    ctx.beginPath();
    ctx.arc(px, py - cell * 0.34 - bob, cell * 0.20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.skin;
    ctx.beginPath();
    ctx.arc(px + p.facing * cell * 0.04, py - cell * 0.32 - bob, cell * 0.125, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2a1c12';
    ctx.beginPath();
    ctx.arc(px + p.facing * cell * 0.09, py - cell * 0.33 - bob, cell * 0.028, 0, Math.PI * 2);
    ctx.fill();
    // Lantern on a stick, held ahead.
    const lx = px + p.facing * cell * 0.38;
    const ly = py - cell * 0.05 - bob + Math.sin(now * 3.1) * cell * 0.02;
    ctx.strokeStyle = '#6b4a2a';
    ctx.lineWidth = Math.max(2, cell * 0.05);
    ctx.beginPath();
    ctx.moveTo(px + p.facing * cell * 0.16, py - cell * 0.18 - bob);
    ctx.lineTo(lx, ly - cell * 0.20);
    ctx.stroke();
    const flicker = 0.85 + 0.15 * Math.sin(now * 11) * Math.sin(now * 5.3);
    const glow = ctx.createRadialGradient(lx, ly, 1, lx, ly, cell * 1.1);
    glow.addColorStop(0, `rgba(255,217,122,${0.75 * flicker})`);
    glow.addColorStop(1, 'rgba(255,217,122,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(lx - cell * 1.1, ly - cell * 1.1, cell * 2.2, cell * 2.2);
    ctx.fillStyle = '#3a2c18';
    const lw = cell * 0.20, lh = cell * 0.26;
    ctx.fillRect(lx - lw / 2, ly - lh / 2, lw, lh);
    ctx.fillStyle = COLORS.lanternCore;
    ctx.fillRect(lx - lw * 0.32, ly - lh * 0.34, lw * 0.64, lh * 0.68);
    ctx.restore();
  }

  drawFog(world, L) {
    // Darkness beyond the lantern; explored ground stays dimly readable
    // so the map visibly fills in as you walk.
    const { ctx } = this;
    const { cell, ox, oy } = L;
    const px = ox + world.player.x * cell;
    const py = oy + world.player.y * cell;
    const r = world.spec.fog * cell;
    ctx.save();
    ctx.beginPath();
    ctx.rect(ox, oy, L.mw, L.mh);
    const grad = ctx.createRadialGradient(px, py, r * 0.25, px, py, r);
    grad.addColorStop(0, 'rgba(4,8,20,0)');
    grad.addColorStop(0.55, 'rgba(4,8,20,0.18)');
    grad.addColorStop(1, 'rgba(4,8,20,0.70)');
    ctx.fillStyle = grad;
    ctx.fill();
    // Unexplored cells get an extra veil.
    ctx.fillStyle = 'rgba(4,8,20,0.22)';
    for (let y = 0; y < world.rows; y++) {
      for (let x = 0; x < world.cols; x++) {
        if (world.explored[y * world.cols + x]) continue;
        const dx = ox + (x + 0.5) * cell - px;
        const dy = oy + (y + 0.5) * cell - py;
        if (dx * dx + dy * dy < r * r * 0.8) continue;
        ctx.fillRect(ox + x * cell, oy + y * cell, cell + 1, cell + 1);
      }
    }
    ctx.restore();
  }

  drawFireflies(world, L, now) {
    const { ctx } = this;
    ctx.save();
    for (const f of world.fireflies) {
      const a = 0.25 + 0.75 * Math.abs(Math.sin(f.phase * 2));
      ctx.globalAlpha = a * 0.8;
      ctx.fillStyle = '#ffe9a3';
      ctx.beginPath();
      ctx.arc(L.ox + f.x * L.cell, L.oy + f.y * L.cell + Math.sin(now + f.phase) * 3, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawHud(world, L) {
    const { ctx } = this;
    ctx.save();
    ctx.fillStyle = COLORS.panel;
    ctx.fillRect(0, 0, this.w, L.hudH);
    ctx.strokeStyle = COLORS.panelEdge;
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, L.hudH - 0.5); ctx.lineTo(this.w, L.hudH - 0.5); ctx.stroke();

    ctx.fillStyle = COLORS.lantern;
    ctx.font = '700 20px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('🏮 Lentera Labirin', 18, 24);
    ctx.fillStyle = COLORS.inkDim;
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(`Level ${world.levelIndex + 1}/${LEVELS.length} · ${world.spec.name}`, 18, 46);

    const stats = [
      ['⏱', formatTimeTenths(world.time)],
      ['👣', `${world.steps} steps`],
      ['🗺', `${world.exploredPct}% mapped`],
      ['◆', `${world.shardsTaken}/${world.shards.length} shards`],
    ];
    ctx.font = '600 17px system-ui, sans-serif';
    let x = this.w / 2 - 300;
    for (const [icon, value] of stats) {
      ctx.fillStyle = COLORS.ink;
      ctx.fillText(`${icon} ${value}`, x, 32);
      x += 165;
    }

    // Gate status, top right.
    ctx.textAlign = 'right';
    ctx.fillStyle = world.gateOpen ? COLORS.gate : COLORS.inkDim;
    ctx.font = '700 16px system-ui, sans-serif';
    ctx.fillText(world.gateOpen ? '✦ GATE OPEN' : '✦ gate sealed', this.w - 18, 24);
    ctx.fillStyle = COLORS.inkDim;
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('WASD / click to walk · SHIFT run · P pause · M sound', this.w - 18, 46);

    if (world.messageT > 0 && world.message) {
      ctx.textAlign = 'center';
      ctx.font = '600 17px system-ui, sans-serif';
      const tw = ctx.measureText(world.message).width + 36;
      ctx.fillStyle = COLORS.panel;
      const bx = this.w / 2 - tw / 2;
      const by = this.h - 52;
      ctx.beginPath();
      ctx.roundRect(bx, by, tw, 36, 18);
      ctx.fill();
      ctx.strokeStyle = COLORS.panelEdge;
      ctx.stroke();
      ctx.fillStyle = COLORS.ink;
      ctx.fillText(world.message, this.w / 2, by + 19);
    }
    ctx.restore();
  }

  drawTitle(world, now) {
    const { ctx } = this;
    ctx.save();
    ctx.fillStyle = 'rgba(4,8,20,0.55)';
    ctx.fillRect(0, 0, this.w, this.h);
    const cx = this.w / 2;
    let y = this.h * 0.24;
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.lantern;
    ctx.font = '700 64px Georgia, serif';
    ctx.shadowColor = 'rgba(255,184,77,0.8)';
    ctx.shadowBlur = 26 + 8 * Math.sin(now * 2.4);
    ctx.fillText(TITLE, cx, y);
    ctx.shadowBlur = 0;
    ctx.fillStyle = COLORS.ink;
    ctx.font = 'italic 24px Georgia, serif';
    ctx.fillText(SUBTITLE, cx, y + 42);
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillStyle = COLORS.inkDim;
    const lines = [
      'Carry your lantern through four foggy hedge mazes.',
      'Gather every lantern shard to unseal the glowing gate —',
      'the map fills in as you explore, and the clock never stops.',
      '',
      'WASD / arrows to walk · click a path to stroll there · SHIFT to run',
    ];
    y += 92;
    for (const line of lines) { ctx.fillText(line, cx, y); y += 26; }
    const pulse = 0.75 + 0.25 * Math.sin(now * 3.2);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = COLORS.gate;
    ctx.font = '700 26px system-ui, sans-serif';
    ctx.fillText('Press ENTER or click to begin', cx, y + 34);
    ctx.globalAlpha = 1;
    if (world.best) {
      ctx.fillStyle = COLORS.inkDim;
      ctx.font = '15px system-ui, sans-serif';
      ctx.fillText(`Best escape: ${formatTime(world.best.time)} · ${world.best.steps} steps`, cx, y + 72);
    }
    ctx.restore();
  }

  drawPanel(title, lines) {
    const { ctx } = this;
    ctx.save();
    ctx.fillStyle = 'rgba(4,8,20,0.6)';
    ctx.fillRect(0, 0, this.w, this.h);
    const cx = this.w / 2, cy = this.h / 2;
    ctx.fillStyle = COLORS.panel;
    ctx.strokeStyle = COLORS.panelEdge;
    ctx.beginPath();
    ctx.roundRect(cx - 260, cy - 110, 520, 220, 18);
    ctx.fill(); ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.lantern;
    ctx.font = '700 40px Georgia, serif';
    ctx.fillText(title, cx, cy - 42);
    ctx.fillStyle = COLORS.ink;
    ctx.font = '17px system-ui, sans-serif';
    lines.forEach((line, i) => ctx.fillText(line, cx, cy + 6 + i * 28));
    ctx.restore();
  }

  drawLevelClear(world) {
    this.drawPanel('✦ GATE REACHED ✦', [
      `${world.spec.name} cleared in ${formatTimeTenths(world.time)} · ${world.steps} steps · ${world.exploredPct}% mapped`,
      `Total so far: ${formatTime(world.totalTime)} · ${world.totalSteps} steps`,
      'Press ENTER for the next maze',
    ]);
  }

  drawWin(world, now) {
    const { ctx } = this;
    ctx.save();
    ctx.fillStyle = 'rgba(4,8,20,0.55)';
    ctx.fillRect(0, 0, this.w, this.h);
    const cx = this.w / 2;
    let y = this.h * 0.30;
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.gate;
    ctx.font = '700 58px Georgia, serif';
    ctx.shadowColor = 'rgba(126,240,201,0.85)';
    ctx.shadowBlur = 24 + 8 * Math.sin(now * 2.6);
    ctx.fillText('YOU ESCAPED THE MAZE', cx, y);
    ctx.shadowBlur = 0;
    ctx.fillStyle = COLORS.ink;
    ctx.font = '22px system-ui, sans-serif';
    y += 56;
    ctx.fillText(`All ${LEVELS.length} mazes cleared in ${formatTimeTenths(world.totalTime)}`, cx, y);
    y += 34;
    ctx.fillText(`${world.totalSteps} steps · lantern still burning 🏮`, cx, y);
    if (world.best) {
      y += 34;
      ctx.fillStyle = COLORS.lantern;
      ctx.font = '600 19px system-ui, sans-serif';
      ctx.fillText(`Best escape: ${formatTime(world.best.time)} · ${world.best.steps} steps`, cx, y);
    }
    const pulse = 0.75 + 0.25 * Math.sin(now * 3.2);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = COLORS.gate;
    ctx.font = '700 24px system-ui, sans-serif';
    ctx.fillText('Press R or click to play again', cx, y + 58);
    ctx.restore();
  }
}
