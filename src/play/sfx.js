// Short synthetic sounds, felt rather than heard on the moon.
export class Sfx {
  constructor(a) { this.a = a; }
  get c() { return this.a.ctx; }
  tone(f, d = .12, v = .10, type = 'triangle', when = 0, to = f) { const c = this.c; if (!c) return; const t = c.currentTime + when, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.0005, t + d); o.connect(g); g.connect(this.a.master); o.start(t); o.stop(t + d + .02); }
  up(n = 1) { const b = 440 * 2 ** (Math.min(n, 8) * 2 / 12); this.tone(b, .10, .09); this.tone(b * 1.5, .18, .09, 'triangle', .07); }
  tick(n = 0) { this.tone(660 + n * 24, .09, .08); }
  go() { this.tone(520, .10, .1, 'square'); this.tone(1040, .30, .08, 'square', .12); }
  win() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, .26, .09, 'triangle', i * .085)); }
  click() { this.a.click(); }
  whoosh() { this.a.noise(.10, .35, 900); }
  _loop(k, make) { const c = this.c; if (!c) return null; return this[k] ||= make(c); }
  motor(v, boost) { if (!v && !this.m) return; const m = this._loop('m', c => { const o = c.createOscillator(), p = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(); o.type = 'sawtooth'; p.type = 'triangle'; f.type = 'lowpass'; f.frequency.value = 520; g.gain.value = 0; o.connect(f); p.connect(f); f.connect(g); g.connect(this.a.master); o.start(); p.start(); return { o, p, f, g }; }); if (!m) return; const t = this.c.currentTime, q = (a, x) => a.setTargetAtTime(x, t, .07); q(m.g.gain, v ? .012 + v * .035 : 0); q(m.o.frequency, 46 + v * 150); q(m.p.frequency, 92 + v * 305); q(m.f.frequency, (boost ? 700 : 380) + v * 700); }
  jet(on) { if (!on && !this.j || on === this.jo) return; this.jo = on; const j = this._loop('j', c => { const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.a.white; s.loop = true; f.type = 'bandpass'; f.frequency.value = 520; f.Q.value = .6; g.gain.value = 0; s.connect(f); f.connect(g); g.connect(this.a.master); s.start(); return g; }); j?.gain.setTargetAtTime(on ? .09 : 0, this.c.currentTime, .05); }
}
