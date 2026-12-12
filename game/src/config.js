// Lentera Labirin — tuning, palette and level table.
// A lantern-bearer crosses a foggy hedge maze at night. Three lantern
// shards hidden in dead ends unlock the glowing gate; the run is timed
// and every step is counted, and the map fills in as you explore.

export const TITLE = 'LENTERA LABIRIN';
export const SUBTITLE = 'The Lantern Maze';

export const LEVELS = [
  { name: 'Kebun Pertama', cols: 15, rows: 11, shards: 3, fog: 3.5 },
  { name: 'Pagar Bambu', cols: 19, rows: 13, shards: 3, fog: 3.3 },
  { name: 'Taman Kabut', cols: 23, rows: 15, shards: 4, fog: 3.1 },
  { name: 'Labirin Terakhir', cols: 27, rows: 17, shards: 5, fog: 2.9 },
];

export const PLAYER = {
  speed: 4.6,        // cells per second
  sprint: 1.55,      // shift multiplier
  radius: 0.30,      // body radius in cells, for wall sliding
};

export const COLORS = {
  night: '#0a0f1e',
  nightDeep: '#060a16',
  ground: '#1c2c49',
  groundAlt: '#1f3153',
  explored: '#27406a',
  hedge: '#1e4d33',
  hedgeDark: '#123322',
  hedgeLight: '#2e7d4f',
  stone: '#3a4a63',
  stoneDark: '#27334a',
  lantern: '#ffd97a',
  lanternCore: '#fff3c4',
  gate: '#7ef0c9',
  gateLocked: '#5a6b8a',
  shard: '#ffb84d',
  cloak: '#c9403d',
  cloakDark: '#8e2a28',
  skin: '#f2c894',
  ink: '#eaf1ff',
  inkDim: '#9db2d6',
  panel: 'rgba(10,16,32,0.82)',
  panelEdge: 'rgba(255,217,122,0.55)',
};

export const KEYS = {
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
};

export function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

export function formatTimeTenths(seconds) {
  const s = Math.max(0, seconds);
  const m = Math.floor(s / 60);
  const r = s - m * 60;
  return `${m}:${r.toFixed(1).padStart(4, '0')}`;
}
