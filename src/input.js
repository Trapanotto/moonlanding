// Keyboard, mouse look (pointer lock with a drag fallback) and gamepad.
export class Input {
  constructor(canvas) {
    this.k = new Set(); this.hit = new Set(); this.dx = this.dy = 0; this.canvas = canvas; this.enabled = false; this.sens = .0021; this.fire = false; this.pb = [];
    addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey) return; if (!e.repeat) { this.k.add(e.code); this.hit.add(e.code); } if (this.enabled && /^(Space|Arrow|Tab)/.test(e.code)) e.preventDefault(); });
    addEventListener('keyup', e => this.k.delete(e.code)); addEventListener('blur', () => { this.k.clear(); this.drag = false; });
    canvas.addEventListener('mousedown', e => { if (!this.enabled) return; if (document.pointerLockElement === canvas) this.fire = true; else { this.drag = true; this.moved = 0; this.lock(); } }); addEventListener('mouseup', () => { this.drag = false; });
    addEventListener('mousemove', e => { if (!this.enabled) return; if (document.pointerLockElement === canvas || this.drag) { this.dx += Math.max(-120, Math.min(120, e.movementX)); this.dy += Math.max(-120, Math.min(120, e.movementY)); } });
  }
  lock() { if (navigator.webdriver || /[?&](dbg|nolock)/.test(location.search)) return; try { const p = this.canvas.requestPointerLock?.(); p?.catch?.(() => { }); } catch { } }
  unlock() { if (document.pointerLockElement) document.exitPointerLock(); }
  get locked() { return document.pointerLockElement === this.canvas; }
  ax(a, b, c, d) { return (this.k.has(b) || (d && this.k.has(d)) ? 1 : 0) - (this.k.has(a) || (c && this.k.has(c)) ? 1 : 0); }
  pressed(...c) { return c.some(x => this.hit.has(x)); }
  pad() { const p = [...(navigator.getGamepads?.() || [])].filter(Boolean).sort((a, b) => (b.mapping === 'standard') - (a.mapping === 'standard'))[0]; if (!p) return null; const z = (v = 0) => Math.abs(v) < .14 ? 0 : (v - Math.sign(v) * .14) / .86; const b = p.buttons.map(x => x.pressed), edge = i => b[i] && !this.pb[i]; const o = { lx: z(p.axes[0]), ly: z(p.axes[1]), rx: z(p.axes[2]), ry: z(p.axes[3]), b, a: edge(0), bB: edge(1), x: edge(2), y: edge(3), up: edge(12), dn: edge(13), l: edge(14), r: edge(15), lt: b[4], rt: b[5], start: edge(9), view: edge(8), hold: b[2] }; this.pb = b; return o; }
  end() { this.hit.clear(); this.dx = this.dy = 0; this.fire = false; }
}
