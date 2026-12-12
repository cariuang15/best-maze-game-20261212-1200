// Staged screenshot scenes (?shot=start|play|map|end&seed=N): real
// game state arranged deterministically, never composited art.

import { bfs, pathTo } from './world.js';

export function stageShot(world, name) {
  if (name === 'start') {
    world.state = 'title';
    // Wander a little so the title sits over a living maze.
    walkPath(world, world.shards[0], 0.35);
    world.steps = 0; world.totalSteps = 0;
    world.state = 'title';
    return;
  }
  if (name === 'play') {
    world.state = 'play';
    walkPath(world, world.shards[0]);
    collectAt(world);
    walkPath(world, world.shards[1], 0.45);
    world.time = 47.3;
    world.say(`Shard 1/${world.shards.length} — ${world.shards.length - 1} to go.`);
    return;
  }
  if (name === 'map') {
    world.state = 'play';
    // Explore toward two shards so the filled-in map reads clearly.
    walkPath(world, world.shards[0]);
    collectAt(world);
    walkPath(world, world.shards[1], 0.7);
    world.time = 96.8;
    world.say(`${world.exploredPct}% mapped — the gate is still sealed.`);
    return;
  }
  if (name === 'end') {
    world.state = 'play';
    for (const shard of world.shards) {
      walkPath(world, shard);
      collectAt(world);
    }
    walkPath(world, world.gate, 0.92);
    world.time = 138.4;
    world.totalTime = 512.6;
    world.totalSteps = world.steps + 640;
    world.state = 'win';
    world.best = { time: 512.6, steps: world.totalSteps };
    world.burst(world.player.x, world.player.y, '#7ef0c9', 40);
  }
}

// Teleport-walk along the true BFS path, revealing fog and counting
// steps exactly as live play would, stopping part-way if asked.
function walkPath(world, target, fraction = 1) {
  if (!target) return;
  const c = world.cellOf();
  const { prev } = bfs(world.cols, world.rows, world.walls, c.x, c.y);
  const path = pathTo(world.cols, prev, c.x, c.y, target.x, target.y);
  const stop = Math.max(1, Math.floor(path.length * fraction));
  for (let i = 1; i < stop; i++) {
    world.player.x = path[i].x + 0.5;
    world.player.y = path[i].y + 0.5;
    world.steps++;
    world.totalSteps++;
    world.lastCell = { x: path[i].x, y: path[i].y };
    world.reveal();
  }
  const cell = world.cellOf();
  world.path = path.slice(stop).filter((s) => s.x !== cell.x || s.y !== cell.y);
}

function collectAt(world) {
  for (const shard of world.shards) {
    if (!shard.taken && Math.hypot(shard.x + 0.5 - world.player.x, shard.y + 0.5 - world.player.y) < 0.6) {
      shard.taken = true;
      world.shardsTaken++;
      world.burst(shard.x + 0.5, shard.y + 0.5, '#ffb84d');
    }
  }
}
