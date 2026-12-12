// Boot + main loop: wire world, renderer, input and audio together.

import { World } from './world.js';
import { Renderer } from './render.js';
import { Input } from './input.js';
import { AudioEngine } from './audio.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 20261212;
const shot = params.get('shot');

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = new World(seed);
const renderer = new Renderer(canvas);
const audio = new AudioEngine();
if (shot) stageShot(world, shot);

let stepSoundAt = 0;

function announce(text) { status.textContent = text; }

const input = new Input(canvas, {
  onKey(code) {
    audio.ensure();
    if (code === 'KeyM') {
      announce(audio.toggleMute() ? 'Sound off' : 'Sound on');
      return;
    }
    if (world.state === 'title' && (code === 'Enter' || code === 'Space')) {
      world.startRun();
      audio.click();
      announce('The maze begins. Find the lantern shards.');
      return;
    }
    if (world.state === 'levelclear' && (code === 'Enter' || code === 'Space')) {
      world.nextLevel();
      audio.click();
      return;
    }
    if (world.state === 'win' && (code === 'KeyR' || code === 'Enter')) {
      world.startRun();
      audio.click();
      return;
    }
    if (code === 'KeyP' || code === 'Escape') {
      if (world.state === 'play') world.state = 'paused';
      else if (world.state === 'paused') world.state = 'play';
      return;
    }
    if (code === 'KeyR' && (world.state === 'play' || world.state === 'paused')) {
      world.startRun();
      announce('Run restarted.');
    }
  },
  onClick(px, py) {
    audio.ensure();
    if (world.state === 'title') { world.startRun(); audio.click(); return; }
    if (world.state === 'levelclear') { world.nextLevel(); audio.click(); return; }
    if (world.state === 'win') { world.startRun(); audio.click(); return; }
    if (world.state !== 'play') return;
    const cell = renderer.cellAt(world, px, py);
    world.clickCell(cell.x, cell.y);
    audio.click();
  },
});

window.addEventListener('resize', () => renderer.resize());

let last = performance.now();
function frame(nowMs) {
  const now = nowMs / 1000;
  const dt = Math.min(0.05, (nowMs - last) / 1000);
  last = nowMs;
  const events = [];
  const vector = input.vector;
  world.update(dt, vector, events);
  for (const event of events) {
    if (event.type === 'shard') { audio.shard(event.left); announce(world.message); }
    if (event.type === 'locked') audio.locked();
    if (event.type === 'gate') {
      if (world.state === 'win') { audio.win(); announce('You escaped the maze.'); }
      else { audio.gate(); announce('Gate reached. Next maze.'); }
    }
  }
  if (world.state === 'play' && world.player.moving && now - stepSoundAt > (vector.sprint ? 0.24 : 0.34)) {
    stepSoundAt = now;
    audio.step(vector.sprint);
  }
  renderer.draw(world, now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Exposed for local tests; harmless in play.
window.__lentera = { world, renderer };
