// Keyboard + mouse. Movement keys are held state; clicks hand the
// world a target cell and it pathfinds there.

import { KEYS } from './config.js';

export class Input {
  constructor(canvas, hooks) {
    this.held = new Set();
    this.hooks = hooks;
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (!e.repeat) hooks.onKey(e.code);
      this.held.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.held.delete(e.code));
    window.addEventListener('blur', () => this.held.clear());
    canvas.addEventListener('pointerdown', (e) => {
      hooks.onClick(e.clientX, e.clientY);
    });
  }

  get vector() {
    let x = 0, y = 0;
    if (KEYS.left.some((k) => this.held.has(k))) x -= 1;
    if (KEYS.right.some((k) => this.held.has(k))) x += 1;
    if (KEYS.up.some((k) => this.held.has(k))) y -= 1;
    if (KEYS.down.some((k) => this.held.has(k))) y += 1;
    return { x, y, sprint: this.held.has('ShiftLeft') || this.held.has('ShiftRight') };
  }
}
