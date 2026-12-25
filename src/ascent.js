// Lift-off: the ascent stage leaves the descent stage behind. Ascent engine 15.6 kN, vertical rise for ten seconds, then pitch-over to the west.
import * as THREE from 'three';
import { G_MOON, FT } from './env.js';
import { V } from './geo.js';
import { lunarize } from './materials.js';
const D2R = Math.PI / 180, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const CG = V(0, 4.35, 0), THRUST = 15570, M0 = 4890, MDOT = 5.1, UP = V(0, 1, 0);
// [seconds after ignition, clip]
const CALLS = [[5.2, 'asc_up'], [12.5, 'asc_smooth'], [24, 'asc_quiet'], [36, 'asc_us1'], [47, 'asc_good']];
export const ASC_END = 54;

export class Ascent {
  constructor(W, audio) {
    this.W = W; this.audio = audio; this.scene = new THREE.Scene(); this.on = false; const n = this.N = 240;
    const g = new THREE.PlaneGeometry(1, 1, 3, 3), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, .22 * Math.sin(i * 2.7) * Math.cos(i * 1.3)); g.computeVertexNormals();
    this.bits = new THREE.InstancedMesh(g, lunarize(new THREE.MeshStandardMaterial({ color: 0xe0a045, metalness: 1, roughness: .28, side: 2 }), W.T.shared, W.sh, {}), n); this.bits.frustumCulled = false; this.bits.visible = false; W.scene.add(this.bits); this.bp = Array.from({ length: n }, () => ({ p: V(), v: V(), q: new THREE.Quaternion(), w: V(), s: V(), t: 0 }));
  }
  begin(lm, flag) { // lm: lander at rest; flag: the planted flag or null
    this.on = true; this.lm = lm; this.flag = flag; lm.updateMatrixWorld(true); const u = lm.userData; this.stage = u.ascent || null; this.t = -1; this.lit = false; this.said = {}; this.q0 = lm.quaternion.clone(); this.yaw = new THREE.Euler().setFromQuaternion(this.q0, 'YXZ').y;
    this.pos = CG.clone().applyQuaternion(this.q0).add(lm.position); this.v = V(); this.q = this.q0.clone(); this.p = lm.position.clone(); this.pitch = 0; this.rate = 0; this.y0 = this.pos.y; this.alt = 0; this.thrust = 0; this.jets = 0; this.ph = 0;
    if (this.stage) { this.stage.visible = false; if (!this.ghost) { this.ghost = this.stage.clone(); this.ghost.visible = true; this.scene.add(this.ghost); } } this.W.mapB.setWidth(10.5); this.bits.visible = false; if (flag) this.f0 = flag.quaternion.clone(); this._place();
  }
  ignite() { if (this.lit) return; this.lit = true; this.t = 0; this.audio.thump(48, .9, .5, .25); this._burst(); }
  end() { if (!this.on) return; this.on = false; if (this.stage) this.stage.visible = true; this.W.mapB.setWidth(4.6); this.bits.visible = false; if (this.flag && this.f0) this.flag.quaternion.copy(this.f0); }
  _burst() { const r = Math.random; for (const b of this.bp) { const a = r() * 6.283, k = r(); b.p.set(Math.cos(a) * (1.2 + r()), 3.0 + r() * .3, Math.sin(a) * (1.2 + r())).applyQuaternion(this.q0).add(this.lm.position); const s = 5 + 32 * k * k; b.v.set(Math.cos(a) * s, -1 + r() * 7, Math.sin(a) * s); b.w.set(r() - .5, r() - .5, r() - .5).multiplyScalar(16); b.q.random(); const z = .03 + .22 * r() ** 3; b.s.set(z, z * (.5 + r()), z); b.t = r() ** 2 * 2.2; b.g = null; } this.bits.visible = true; }
  _bits(dt) { const M = new THREE.Matrix4(), dq = new THREE.Quaternion(); this.bp.forEach((b, i) => { if (b.t > 0) b.t -= dt; else if (b.g === null) { b.v.y -= G_MOON * dt; b.p.addScaledVector(b.v, dt); const w = b.w.length(); b.q.premultiply(dq.setFromAxisAngle(b.w.clone().divideScalar(w || 1), w * dt)); if (b.v.y < 0) { const h = this.lm.position.y - .02; if (b.p.y < h + .02) { b.p.y = h + .02; b.g = h; } } } this.bits.setMatrixAt(i, M.compose(b.p, b.q, b.t > 0 ? V(0, 0, 0) : b.s)); }); this.bits.instanceMatrix.needsUpdate = true; }
  step(dt) {
    if (!this.lit) return; this.t += dt; const t = this.t; this.thrust += (THRUST - this.thrust) * Math.min(1, dt * 14); const m = M0 - MDOT * t;
    // attitude: hold, then 10 deg/s pitch-over to 52 deg, creeping on; the thruster limit cycle keeps it rocking
    const want = -D2R * (52 * ss(10, 16.5, t) + 9 * ss(20, 70, t)); this.rate = (want - this.pitch) / dt; this.pitch = want; this.ph += dt; const k = ss(1.2, 5, t), rock = V(Math.sin(this.ph * 2.6) * 1.1, Math.sin(this.ph * .9 + 1) * .5, Math.sin(this.ph * 2.1 + .7) * 1.2).multiplyScalar(D2R * k);
    this.jets = Math.max(0, this.jets - dt); if (this.jets === 0 && t > 1.5) { this.jets = .35 + Math.random() * .5; this.audio.thump(88, .05, .06, .012); }
    const e = new THREE.Quaternion().setFromEuler(new THREE.Euler(this.pitch + rock.x, this.yaw + rock.y, rock.z, 'YXZ')); this.q.copy(this.q0).slerp(e, ss(.2, 4, t)); const up = UP.clone().applyQuaternion(this.q); this.acc = up.clone().multiplyScalar(this.thrust / m); this.acc.y -= G_MOON; if (this.pos.y <= this.y0 && this.acc.y < 0) this.acc.set(0, 0, 0);
    this.v.addScaledVector(this.acc, dt); this.pos.addScaledVector(this.v, dt); this.alt = this.pos.y - this.y0; this._place(); if (t < 14) this._bits(dt);
    for (const [s, c] of CALLS) if (t > s && !this.said[c] && !this.audio.busy) { this.said[c] = 1; this.audio.say(c); }
    if (this.flag) { // the exhaust knocked the flag over
      const o = this.flag.position.clone().sub(this.lm.position); o.y = 0; const d = o.length(); o.normalize(); const ax = V(o.z, 0, -o.x), hit = ss(24, 9, d), f = ss(.5 + d * .03, 2.6 + d * .05, t); const a = hit > .15 ? 1.50 * f * f : .10 * Math.sin(t * 9) * Math.exp(-t * .7); this.flag.quaternion.copy(this.f0).premultiply(new THREE.Quaternion().setFromAxisAngle(ax, a)); this.shake = Math.max(0, 1 - Math.abs(t - 1.6) / 2);
    }
  }
  _place() { this.p.copy(this.pos).sub(CG.clone().applyQuaternion(this.q)); if (this.ghost) { this.ghost.position.copy(this.p); this.ghost.quaternion.copy(this.q); this.ghost.updateMatrixWorld(true); } }
  shadowB() { return { scene: this.scene, center: this.pos }; }
}
