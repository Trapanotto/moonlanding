// Things to find: supply crates on the ground and rare stones on masts, out of reach without the jet pack. And the race gates.
import * as THREE from 'three';
import { V, tube, rbox, box, merge } from '../geo.js';
import { lunarize } from '../materials.js';
import { glow } from './fx.js';
import { WEST } from '../env.js';
// a place near the lander, moved out of the big crater when she stands close to it
const clear = (ox, oz, x, z) => { let X = ox + x, Z = oz + z; const R = WEST.r + 38, a = X - WEST.x, b = Z - WEST.z, d = Math.hypot(a, b); if (d < R) { X = WEST.x + (a || .1) / (d || .1) * R; Z = WEST.z + b / (d || .1) * R; const e = X - ox, f = Z - oz, g = Math.hypot(e, f); if (g < 15) { X = ox + (e || .1) / (g || .1) * 15; Z = oz + f / (g || .1) * 15; } } return [X, Z]; };
const CR = [[24, 14], [-31, 9], [17, -38], [-46, -31], [58, -12], [-66, 22], [44, 47], [-22, 58], [79, 34], [-88, -20]], MA = [[-19, -9, 5], [36, -24, 8], [-52, 40, 10], [70, 12, 13], [6, 72, 16]];
const BEAM = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: 2 };
const beam = (hex, h) => { const m = new THREE.ShaderMaterial({ ...BEAM, uniforms: { c: { value: new THREE.Color(hex) } }, vertexShader: 'varying float y; void main(){ y=uv.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying float y; uniform vec3 c; void main(){ gl_FragColor=vec4(c*pow(max(0.,1.-y),2.)*.55,1.); }' }); return new THREE.Mesh(new THREE.CylinderGeometry(.10, .10, h, 10, 1, true).translate(0, h / 2, 0), m); };
export class Hunt {
  constructor(W, fx) {
    this.W = W; this.fx = fx; const mk = o => lunarize(new THREE.MeshStandardMaterial(o), W.T.shared, W.sh, {}), wh = mk({ color: 0xd2d0c8, roughness: .6, emissive: 0xffffff, emissiveIntensity: .03 }), or = mk({ color: 0xc8621c, roughness: .55, emissive: 0xc8621c, emissiveIntensity: .05 }), al = mk({ color: 0xaeb1b3, metalness: .7, roughness: .45 }), cry = new THREE.MeshStandardMaterial({ color: 0x3fc8ff, metalness: .2, roughness: .08, emissive: 0x1f9fff, emissiveIntensity: .22, flatShading: true }); this.root = new THREE.Group(); W.scene.add(this.root); this.root.visible = false;
    const body = rbox(.62, .42, .46, .04, 0, .23, 0), trim = merge([box(.66, .05, .50, 0, .10, 0), box(.66, .05, .50, 0, .37, 0), rbox(.20, .04, .05, .01, 0, .47, 0)]);
    this.items = [...CR.map(([x, z], i) => { const g = new THREE.Group(); g.add(new THREE.Mesh(body, wh), new THREE.Mesh(trim, or), beam(0xffa040, 16)); g.rotation.y = i * 1.7; return { g, x, z, h: 0, kind: 'crate', pts: 100, r: 1.5 }; }), ...MA.map(([x, z, h], i) => { const g = new THREE.Group(), L = []; for (const [a, b] of [[.22, .22], [-.22, .22], [-.22, -.22], [.22, -.22]]) L.push(tube(V(a * 1.8, -.2, b * 1.8), V(a * .7, h, b * .7), .022, .018, 8)); for (let y = .9; y < h; y += 1.1) { const k = .22 * (1.8 - 1.1 * y / h), c = [[k, k], [-k, k], [-k, -k], [k, -k]]; c.forEach(([a, b], j) => { const [d, e] = c[(j + 1) % 4], k2 = Math.max(0, y - 1.1); L.push(tube(V(a, y, b), V(d, y, e), .011, .011, 6), tube(V(a, y, b), V(d * 1.02, k2, e * 1.02), .008, .008, 5)); }); } g.add(new THREE.Mesh(merge(L), al), new THREE.Mesh(new THREE.CylinderGeometry(.55, .48, .07, 28).translate(0, h, 0), wh)); const c = new THREE.Mesh(new THREE.OctahedronGeometry(.27, 0).scale(.8, 1.35, .8), cry); c.position.y = h + .52; g.add(c); const b = beam(0x3fb8ff, 20); b.position.y = h; g.add(b); return { g, x, z, h: h + .5, kind: 'stone', pts: 300, r: 1.6, c, b }; })];
    this.items.forEach(o => this.root.add(o.g)); this.casters = this.items.map(o => o.g);
  }
  place(ox, oz, ground) { this.root.visible = true; this.n = 0; for (const o of this.items) { o.got = false; o.fine = false; o.g.visible = true; if (o.c) o.c.visible = true; [o.wx, o.wz] = clear(ox, oz, o.x, o.z); o.y = ground(o.wx, o.wz); o.g.position.set(o.wx, o.y, o.wz); } }
  hide() { this.root.visible = false; }
  // columns of light only while the player asks where things are
  beams(on) { for (const o of this.items) o.g.children.at(-1).visible = on && !o.got; }
  spots(ox, oz) { return this.items.map(o => { const [x, z] = clear(ox, oz, o.x, o.z); return { x, z, r: o.h ? 1 : .8 }; }); }
  update(t, p, h, reach = 0) { // p: feet of the player
    if (!this.root.visible) return; let near = null, nd = 1e9; for (const o of this.items) { if (o.c?.visible) o.c.rotation.y = t * 1.2; const d = Math.hypot(p.x - o.wx, p.z - o.wz); if (!o.fine && d < 14) { o.fine = true; o.y = h(o.wx, o.wz); o.g.position.y = o.y; } if (o.got) continue; if (d < nd) { nd = d; near = o; } if (d < o.r + reach && Math.abs(p.y + .9 - (o.y + o.h + .2)) < (o.h ? 2.0 : 1.9)) { o.got = true; this.n++; if (o.c) o.c.visible = false; else o.g.visible = false; this.fx.puff(V(o.wx, o.y + o.h, o.wz), 50, 2.2, { up: 1.2, size: .04 }); this.onGet?.(o); } } this.nearest = near;
  }
  solids() { return this.items.filter(o => o.h).map(o => [o.wx, o.wz, .45]); }
}
const GATES = [[26, -16], [52, -42], [34, -84], [-8, -100], [-48, -78], [-84, -44], [-96, 6], [-66, 52], [-20, 84], [34, 76], [74, 40], [66, -2]]; // x, z from the lander; the first is start and finish
export const LAPS = 2;
export class Race {
  constructor(W, fx) {
    this.W = W; this.root = new THREE.Group(); W.scene.add(this.root); this.root.visible = false; const w = 4.2, arch = new THREE.TorusGeometry(w, .06, 10, 48, Math.PI), leg = merge([tube(V(-w, -.6, 0), V(-w, .05, 0), .12, .10, 12), tube(V(w, -.6, 0), V(w, .05, 0), .12, .10, 12)]), foot = lunarize(new THREE.MeshStandardMaterial({ color: 0xcfd0cc, roughness: .5 }), W.T.shared, W.sh, {}); this.w = w;
    this.g = GATES.map((q, i) => { const a = GATES[(i + GATES.length - 1) % GATES.length], b = GATES[(i + 1) % GATES.length], g = new THREE.Group(), m = glow(0xffb84a, 1), o = new THREE.Mesh(arch, m); g.add(o, new THREE.Mesh(leg, foot)); g.rotation.y = Math.atan2(-(b[0] - a[0]), -(b[1] - a[1])); if (!i) { const f = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.5, 1.1).translate(0, w * .62, 0), new THREE.MeshBasicMaterial({ map: checker(), side: 2 })); g.add(f); } this.root.add(g); return { g, m, x: q[0], z: q[1] }; }); this.on = false; this.i = 0;
  }
  place(ox, oz, ground) { this.root.visible = true; for (const q of this.g) [q.wx, q.wz] = clear(ox, oz, q.x, q.z); const n = this.g.length; for (let i = 0; i < n; i++) { const q = this.g[i], a = this.g[(i + n - 1) % n], b = this.g[(i + 1) % n]; q.g.rotation.y = Math.atan2(-(b.wx - a.wx), -(b.wz - a.wz)); q.g.position.set(q.wx, ground(q.wx, q.wz), q.wz); q.fine = false; } this.stop(); }
  spots(ox, oz) { const o = [], P = this.g.map(q => clear(ox, oz, q.x, q.z)); P.forEach(([x, z], i) => { o.push({ x, z, r: 6 }); const n = P[(i + 1) % P.length]; for (let k = 1; k < 5; k++) o.push({ x: x + (n[0] - x) * k / 5, z: z + (n[1] - z) * k / 5, r: 5, min: .4 }); }); return o; }
  hide() { this.root.visible = false; this.on = false; }
  stop() { this.on = false; this.i = 0; this.lap = 1; this.t = 0; this.last = null; this._tint(); }
  _tint() { this.g.forEach((q, i) => { const k = i === this.i, n = this.on && i === (this.i + 1) % this.g.length; q.m.color.set(k && this.on ? 0xf0b45a : 0xb9bcbd).multiplyScalar(k ? 1.1 : n ? .45 : .3); }); }
  // the start stands there all the time, the other gates only for the one who races: the next two
  show(ride, all) { this.g.forEach((q, i) => { q.g.visible = i === 0 || ride && all || this.on && (i === this.i || i === (this.i + 1) % this.g.length); }); }
  get next() { return this.g[this.i]; }
  update(dt, p, h) { // p: rover
    if (!this.root.visible) return; if (this.on) this.t += dt; for (const q of this.g) if (!q.fine && Math.hypot(p.x - q.wx, p.z - q.wz) < 14) { q.fine = true; q.g.position.y = h(q.wx, q.wz); }
    const L = this.last; if (L) { const q = this.next, c = Math.cos(q.g.rotation.y), s = Math.sin(q.g.rotation.y), loc = a => [(a.x - q.wx) * c - (a.z - q.wz) * s, (a.x - q.wx) * s + (a.z - q.wz) * c], a = loc(L), b = loc(p); if (a[1] > 0 !== b[1] > 0 && Math.abs(b[0]) < this.w + .5 && Math.abs(b[1]) < 6 && p.y - q.g.position.y < 7) { if (!this.on) { this.on = true; this.t = 0; this.i = 1; this.onStart?.(); } else if (this.i === 0 && this.lap < LAPS) { this.lap++; this.i = 1; this.onLap?.(this.lap); } else if (this.i === 0) { const t = this.t; this.stop(); this.onFinish?.(t); } else { this.i = (this.i + 1) % this.g.length; this.onGate?.(this.i || this.g.length); } this._tint(); } } (this.last ||= V()).copy(p);
  }
}
let C; const checker = () => { if (C) return C; const c = document.createElement('canvas'); c.width = 240; c.height = 40; const x = c.getContext('2d'); for (let i = 0; i < 24; i++) for (let j = 0; j < 4; j++) { x.fillStyle = (i + j) % 2 ? '#16181c' : '#e8e6de'; x.fillRect(i * 10, j * 10, 10, 10); } C = new THREE.CanvasTexture(c); C.colorSpace = THREE.SRGBColorSpace; C.magFilter = THREE.NearestFilter; return C; };
