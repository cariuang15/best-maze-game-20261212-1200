// The maze itself: generation, movement, fog, shards, gate, clock.
// Pure simulation, no DOM — the renderer only reads this state.

import { LEVELS, PLAYER } from './config.js';
import { makeRng, rngInt, rngRange, shuffle } from './random.js';

// Wall bits per cell.
export const N = 1, E = 2, S = 4, W = 8;
const DIRS = [
  { bit: N, dx: 0, dy: -1, opp: S },
  { bit: E, dx: 1, dy: 0, opp: W },
  { bit: S, dx: 0, dy: 1, opp: N },
  { bit: W, dx: -1, dy: 0, opp: E },
];

export function generateMaze(cols, rows, rng) {
  const walls = new Uint8Array(cols * rows).fill(N | E | S | W);
  const seen = new Uint8Array(cols * rows);
  const stack = [[0, 0]];
  seen[0] = 1;
  while (stack.length) {
    const [x, y] = stack[stack.length - 1];
    const options = DIRS.filter((d) => {
      const nx = x + d.dx, ny = y + d.dy;
      return nx >= 0 && ny >= 0 && nx < cols && ny < rows && !seen[ny * cols + nx];
    });
    if (!options.length) { stack.pop(); continue; }
    const d = options[rngInt(rng, options.length)];
    const nx = x + d.dx, ny = y + d.dy;
    walls[y * cols + x] &= ~d.bit;
    walls[ny * cols + nx] &= ~d.opp;
    seen[ny * cols + nx] = 1;
    stack.push([nx, ny]);
  }
  // Knock out a few extra walls so the maze has loops, not one true path.
  const loops = Math.floor(cols * rows * 0.06);
  for (let i = 0; i < loops; i++) {
    const x = rngInt(rng, cols), y = rngInt(rng, rows);
    const d = DIRS[rngInt(rng, 4)];
    const nx = x + d.dx, ny = y + d.dy;
    if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
    walls[y * cols + x] &= ~d.bit;
    walls[ny * cols + nx] &= ~d.opp;
  }
  return walls;
}

// Breadth-first distances / path over open passages.
export function bfs(cols, rows, walls, sx, sy) {
  const dist = new Int32Array(cols * rows).fill(-1);
  const prev = new Int32Array(cols * rows).fill(-1);
  const queue = [sy * cols + sx];
  dist[sy * cols + sx] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    const x = cur % cols, y = (cur / cols) | 0;
    for (const d of DIRS) {
      if (walls[cur] & d.bit) continue;
      const nx = x + d.dx, ny = y + d.dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      const ni = ny * cols + nx;
      if (dist[ni] !== -1) continue;
      dist[ni] = dist[cur] + 1;
      prev[ni] = cur;
      queue.push(ni);
    }
  }
  return { dist, prev };
}

export function pathTo(cols, prev, sx, sy, tx, ty) {
  const path = [];
  let cur = ty * cols + tx;
  const start = sy * cols + sx;
  if (cur !== start && prev[cur] === -1) return path;
  while (cur !== -1) {
    path.push({ x: cur % cols, y: (cur / cols) | 0 });
    if (cur === start) break;
    cur = prev[cur];
  }
  return path.reverse();
}

export class World {
  constructor(seed = 1) {
    this.seed = seed;
    this.levelIndex = 0;
    this.state = 'title'; // title | play | paused | levelclear | win
    this.totalTime = 0;
    this.totalSteps = 0;
    this.best = null;
    try {
      const saved = localStorage.getItem('lentera-best');
      if (saved) this.best = JSON.parse(saved);
    } catch { /* private mode: no best */ }
    this.loadLevel(0, seed);
  }

  loadLevel(index, seed = this.seed + index * 7919) {
    const spec = LEVELS[index];
    this.levelIndex = index;
    this.spec = spec;
    this.cols = spec.cols;
    this.rows = spec.rows;
    const rng = makeRng(seed);
    this.rng = rng;
    this.walls = generateMaze(this.cols, this.rows, rng);
    this.start = { x: 0, y: this.rows - 1 };
    this.gate = { x: this.cols - 1, y: 0 };
    this.player = {
      x: this.start.x + 0.5, y: this.start.y + 0.5,
      vx: 0, vy: 0, facing: 1, walkPhase: 0, moving: false,
    };
    this.explored = new Uint8Array(this.cols * this.rows);
    this.exploredCount = 0;
    this.time = 0;
    this.steps = 0;
    this.lastCell = { ...this.start };
    this.path = [];
    this.message = '';
    this.messageT = 0;
    this.particles = [];
    this.fireflies = Array.from({ length: 70 }, () => ({
      x: rngRange(rng, 0, this.cols), y: rngRange(rng, 0, this.rows),
      phase: rngRange(rng, 0, Math.PI * 2), speed: rngRange(rng, 0.3, 0.9),
    }));
    this.decor = new Uint8Array(this.cols * this.rows);
    for (let i = 0; i < this.decor.length; i++) this.decor[i] = rngInt(rng, 4);
    this.placeShards(spec.shards, rng);
    this.reveal();
  }

  placeShards(count, rng) {
    // Shards sit in far dead ends, spread apart, never beside start/gate.
    const { dist } = bfs(this.cols, this.rows, this.walls, this.start.x, this.start.y);
    const deadEnds = [];
    for (let y = 0; y < this.rows; y++) {
      for (let x = 0; x < this.cols; x++) {
        const w = this.walls[y * this.cols + x];
        const open = DIRS.filter((d) => !(w & d.bit)).length;
        if (open === 1 && dist[y * this.cols + x] > 6) deadEnds.push({ x, y, d: dist[y * this.cols + x] });
      }
    }
    shuffle(rng, deadEnds);
    deadEnds.sort((a, b) => b.d - a.d);
    this.shards = [];
    for (const cell of deadEnds) {
      if (this.shards.length >= count) break;
      if (cell.x === this.gate.x && cell.y === this.gate.y) continue;
      if (this.shards.some((s) => Math.abs(s.x - cell.x) + Math.abs(s.y - cell.y) < 5)) continue;
      this.shards.push({ x: cell.x, y: cell.y, taken: false, phase: rngRange(rng, 0, 6) });
    }
    // Fallback: farthest cells if dead ends ran short.
    if (this.shards.length < count) {
      const cells = [];
      for (let i = 0; i < dist.length; i++) cells.push({ x: i % this.cols, y: (i / this.cols) | 0, d: dist[i] });
      cells.sort((a, b) => b.d - a.d);
      for (const cell of cells) {
        if (this.shards.length >= count) break;
        if (this.shards.some((s) => s.x === cell.x && s.y === cell.y)) continue;
        if (cell.x === this.gate.x && cell.y === this.gate.y) continue;
        this.shards.push({ x: cell.x, y: cell.y, taken: false, phase: 0 });
      }
    }
    this.shardsTaken = 0;
  }

  get gateOpen() { return this.shardsTaken >= this.shards.length; }
  get exploredPct() { return Math.round((100 * this.exploredCount) / (this.cols * this.rows)); }

  cellOf(x = this.player.x, y = this.player.y) {
    return {
      x: Math.min(this.cols - 1, Math.max(0, Math.floor(x))),
      y: Math.min(this.rows - 1, Math.max(0, Math.floor(y))),
    };
  }

  reveal() {
    const c = this.cellOf();
    const r = Math.ceil(this.spec.fog);
    for (let y = Math.max(0, c.y - r); y <= Math.min(this.rows - 1, c.y + r); y++) {
      for (let x = Math.max(0, c.x - r); x <= Math.min(this.cols - 1, c.x + r); x++) {
        const dx = x + 0.5 - this.player.x, dy = y + 0.5 - this.player.y;
        if (dx * dx + dy * dy > this.spec.fog * this.spec.fog) continue;
        const i = y * this.cols + x;
        if (!this.explored[i]) { this.explored[i] = 1; this.exploredCount++; }
      }
    }
  }

  say(text) { this.message = text; this.messageT = 3.2; }

  startRun() {
    this.totalTime = 0;
    this.totalSteps = 0;
    this.loadLevel(0);
    this.state = 'play';
    this.say(`Find ${this.shards.length} lantern shards, then reach the gate.`);
  }

  clickCell(tx, ty) {
    if (this.state !== 'play') return;
    tx = Math.min(this.cols - 1, Math.max(0, tx));
    ty = Math.min(this.rows - 1, Math.max(0, ty));
    const c = this.cellOf();
    const { prev } = bfs(this.cols, this.rows, this.walls, c.x, c.y);
    this.path = pathTo(this.cols, prev, c.x, c.y, tx, ty).slice(1);
  }

  // Can the body centre sit at (x, y)? Walls are cell edges; the body
  // may cross an edge only where the passage is open.
  canStand(x, y) {
    const r = PLAYER.radius;
    const cx = Math.floor(x), cy = Math.floor(y);
    if (cx < 0 || cy < 0 || cx >= this.cols || cy >= this.rows) return false;
    const w = this.walls[cy * this.cols + cx];
    const fx = x - cx, fy = y - cy;
    if (fx < r && (w & W)) return false;
    if (fx > 1 - r && (w & E)) return false;
    if (fy < r && (w & N)) return false;
    if (fy > 1 - r && (w & S)) return false;
    // Corners: keep out of wall corners diagonally.
    if (fx < r && fy < r && ((w & W) || (w & N))) return false;
    if (fx > 1 - r && fy < r && ((w & E) || (w & N))) return false;
    if (fx < r && fy > 1 - r && ((w & W) || (w & S))) return false;
    if (fx > 1 - r && fy > 1 - r && ((w & E) || (w & S))) return false;
    return true;
  }

  update(dt, input, events) {
    if (this.messageT > 0) this.messageT -= dt;
    for (const f of this.fireflies) {
      f.phase += dt * f.speed;
      f.x += Math.sin(f.phase * 1.7) * dt * 0.25;
      f.y += Math.cos(f.phase * 1.3) * dt * 0.25;
    }
    this.particles = this.particles.filter((p) => (p.life -= dt) > 0);
    for (const p of this.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += dt * 0.6; }
    if (this.state !== 'play') return;

    this.time += dt;
    this.totalTime += dt;
    const p = this.player;
    let mx = input.x, my = input.y;
    if (mx !== 0 || my !== 0) this.path = [];
    if (mx === 0 && my === 0 && this.path.length) {
      const target = this.path[0];
      const dx = target.x + 0.5 - p.x, dy = target.y + 0.5 - p.y;
      const d = Math.hypot(dx, dy);
      if (d < 0.08) this.path.shift();
      else { mx = dx / d; my = dy / d; }
    }
    const len = Math.hypot(mx, my);
    p.moving = len > 0.01;
    if (p.moving) {
      const speed = PLAYER.speed * (input.sprint ? PLAYER.sprint : 1);
      const vx = (mx / (len || 1)) * speed;
      const vy = (my / (len || 1)) * speed;
      const nx = p.x + vx * dt;
      const ny = p.y + vy * dt;
      if (this.canStand(nx, p.y)) p.x = nx;
      if (this.canStand(p.x, ny)) p.y = ny;
      if (Math.abs(vx) > 0.1) p.facing = vx > 0 ? 1 : -1;
      p.walkPhase += dt * speed * 2.4;
    }

    const cell = this.cellOf();
    if (cell.x !== this.lastCell.x || cell.y !== this.lastCell.y) {
      this.steps++;
      this.totalSteps++;
      this.lastCell = cell;
      this.reveal();
    }

    for (const shard of this.shards) {
      if (shard.taken) continue;
      if (Math.hypot(shard.x + 0.5 - p.x, shard.y + 0.5 - p.y) < 0.55) {
        shard.taken = true;
        this.shardsTaken++;
        events.push({ type: 'shard', left: this.shards.length - this.shardsTaken });
        this.burst(shard.x + 0.5, shard.y + 0.5, '#ffb84d');
        this.say(this.gateOpen
          ? 'The gate is open — run for the green light!'
          : `Shard ${this.shardsTaken}/${this.shards.length} — ${this.shards.length - this.shardsTaken} to go.`);
      }
    }

    if (cell.x === this.gate.x && cell.y === this.gate.y &&
        Math.hypot(this.gate.x + 0.5 - p.x, this.gate.y + 0.5 - p.y) < 0.45) {
      if (this.gateOpen) {
        events.push({ type: 'gate' });
        this.burst(p.x, p.y, '#7ef0c9', 42);
        if (this.levelIndex + 1 < LEVELS.length) {
          this.state = 'levelclear';
        } else {
          this.state = 'win';
          this.saveBest();
        }
      } else if (this.messageT <= 0) {
        this.say(`The gate is sealed — ${this.shards.length - this.shardsTaken} shard(s) still hidden.`);
        events.push({ type: 'locked' });
      }
    }
  }

  burst(x, y, color, count = 26) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 0.6 + Math.random() * 1.8;
      this.particles.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 0.8,
        life: 0.7 + Math.random() * 0.7, color, size: 0.03 + Math.random() * 0.05,
      });
    }
  }

  nextLevel() {
    if (this.levelIndex + 1 >= LEVELS.length) return;
    this.loadLevel(this.levelIndex + 1);
    this.state = 'play';
    this.say(`${this.spec.name} — ${this.shards.length} shards this time.`);
  }

  saveBest() {
    const run = { time: Math.round(this.totalTime * 10) / 10, steps: this.totalSteps };
    if (!this.best || run.time < this.best.time) {
      this.best = run;
      try { localStorage.setItem('lentera-best', JSON.stringify(run)); } catch { /* ignore */ }
    }
  }
}
