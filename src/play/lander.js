// Eagle as an arcade ship: free tumbling, strong engine, bounces, flips count.
import * as THREE from 'three';
import { G_MOON } from '../env.js';
import { V } from '../geo.js';
import { plume } from './fx.js';
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), Y = V(0, 1, 0);
export const SITE = { x: 2, z: -128, r: 10 }, LIMIT = { sink: 3.4, drift: 2.4 }, TILT = .30;
export class Lander {
  constructor(W, fx, audio) {
    this.W = W; this.fx = fx; this.audio = audio; this.p = V(0, 0, 0); this.v = V(0, 0, 0); this.w = V(0, 0, 0); this.q = new THREE.Quaternion(); this.t = { a: V(0, 0, 0), b: V(0, 0, 0), c: V(0, 0, 0), q: new THREE.Quaternion() };
    this.fire = plume(.55, 2.3, 9); this.fire.position.y = .72; W.lm.add(this.fire); this.jets = [[1.9, 1.9], [-1.9, 1.9], [-1.9, -1.9], [1.9, -1.9]].map(([x, z]) => { const j = plume(.05, .42, 2.0); j.position.set(x, 4.35, z); j.material.uniforms.c.value.set(.75, .85, 1); W.lm.add(j); return j; }); this.reset();
  }
  reset() { const T = this.W.T; this.p.set(6, 0, 400); this.v.set(0, -3, -38); this.w.set(0, 0, 0); this.q.identity(); this.fuel = 100; this.thr = 0; this.state = 'fly'; this.flips = 0; this.spin = V(0, 0, 0); this.bounces = 0; this.rest = 0; this.T = 0; this.jet = [0, 0, 0, 0]; this.vs0 = this.vh0 = this.hard = this.stuck = 0; this.firstHit = undefined; this.lastHit = undefined; this.touched = 0; this.alt = 185; }
  place() { this.p.y = this.W.T.height(this.p.x, this.p.z) + 185; }
  get up() { return this.t.c.copy(Y).applyQuaternion(this.q); }
  get tilt() { return Math.acos(clamp(this.up.y, -1, 1)); }
  // camYaw: the stick works as seen from the camera
  step(dt, I, camYaw) {
    if (this.state !== 'fly') return; this.T += dt; const { a, b } = this.t, T = this.W.T, right = a.set(Math.cos(camYaw), 0, -Math.sin(camYaw)), fwd = b.set(-Math.sin(camYaw), 0, -Math.cos(camYaw)), dry = this.fuel <= 0, A = 2.9;
    // thrusters: turning rate builds up and fades; nothing rights the ship, every turn has to be caught by hand
    const wx = -I.y * A, wz = -I.x * A, up = this.up.clone(); this.w.addScaledVector(right, wx * dt).addScaledVector(fwd, -wz * dt).addScaledVector(up, -I.yaw * 2.2 * dt);
    const idle = Math.abs(I.x) + Math.abs(I.y) < .08; this.w.multiplyScalar(Math.exp(-dt * (idle ? 1.5 : .8))); // the thrusters only damp the spin
    const l = this.w.length(); if (l > 1e-5) this.q.premultiply(this.t.q.setFromAxisAngle(V().copy(this.w).divideScalar(l), l * dt)).normalize();
    // full turns about the body axes
    const loc = V().copy(this.w).applyQuaternion(this.t.q.copy(this.q).invert()); for (const k of ['x', 'z']) { if (Math.sign(loc[k]) !== Math.sign(this.spin[k]) && Math.abs(loc[k]) > .5) this.spin[k] = 0; this.spin[k] += loc[k] * dt; if (Math.abs(this.spin[k]) > 6.0) { this.spin[k] = 0; this.flips++; this.onFlip?.(k === 'x' ? 'Überschlag' : 'Rolle'); } } if (l < .3) this.spin.multiplyScalar(Math.exp(-dt * 2));
    const want = I.jump && !dry ? (I.boost ? 1.55 : 1) : 0; this.thr += (want - this.thr) * Math.min(1, dt * 9); this.fuel = Math.max(0, this.fuel - this.thr * (I.boost ? 4.2 : 3.1) * dt);
    this.v.addScaledVector(up, this.thr * 5.6 * dt); this.v.y -= G_MOON * 1.25 * dt; const sp = this.v.length(); if (sp > 62) this.v.multiplyScalar(62 / sp); this.p.addScaledVector(this.v, dt);
    const j = this.jet, m = [Math.max(0, I.y) + Math.max(0, -I.x), Math.max(0, I.y) + Math.max(0, I.x), Math.max(0, -I.y) + Math.max(0, I.x), Math.max(0, -I.y) + Math.max(0, -I.x)]; for (let i = 0; i < 4; i++) j[i] += (clamp(m[i], 0, 1) - j[i]) * Math.min(1, dt * 14);
    // pads and hull against the ground
    this.alt = this.p.y - T.height(this.p.x, this.p.z); if (this.alt > 9) { this.rest = 0; return; } const lm = this.W.lm.userData.pads; let hit = 0, deep = 0; const n = V();
    const pts = this.pts ||= [...lm.map(([x, z]) => [x, 0, z, 1]), [0, 6.6, 0, 0], [2.1, 4.6, 0, 0], [-2.1, 4.6, 0, 0], [0, 4.6, 2.1, 0], [0, 4.6, -2.1, 0], [0, .45, 0, 2]];
    for (const [x, y, z, kind] of pts) { const r = V(x, y, z).applyQuaternion(this.q), g = T.height(this.p.x + r.x, this.p.z + r.z), pen = g - (this.p.y + r.y); if (pen <= 0) continue; const pv = V().crossVectors(this.w, r).add(this.v), vn = -pv.y; const vh = Math.hypot(pv.x, pv.z); if (kind === 0) return this._crash('Umgekippt', 'Die Kabine hat den Boden berührt. Vor dem Aufsetzen muss die Fähre aufrecht stehen.'); if (kind === 2 && pen > .12) return this._crash('Triebwerk aufgesetzt', 'Unter der Fähre war der Boden zu uneben.'); if (vn > LIMIT.sink) return this._crash('Zu hart aufgesetzt', `Sinkrate ${vn.toFixed(1).replace('.', ',')} m/s. Das Fahrwerk hält höchstens ${LIMIT.sink.toFixed(1).replace('.', ',')} m/s aus.`); if (vh > LIMIT.drift && this.T - (this.firstHit ?? this.T) < .25) return this._crash('Weggerutscht', `Seitliche Drift ${vh.toFixed(1).replace('.', ',')} m/s. Vor dem Boden muss sie unter ${LIMIT.drift.toFixed(1).replace('.', ',')} m/s liegen.`); if (this.rock?.(this.p.x + r.x, this.p.z + r.z)) return this._crash('Auf einem Felsblock gelandet', 'Such dir eine freie Fläche.'); this.firstHit ??= this.T; hit++; this.vs0 = Math.max(this.vs0 || 0, vn); this.vh0 = Math.max(this.vh0 || 0, vh); deep = Math.max(deep, pen);
      const F = clamp(pen * 95 + vn * 7, 0, 60) * .25; const fx = -pv.x * 2.2 * .25, fz = -pv.z * 2.2 * .25; const f = V(fx, F, fz); this.v.addScaledVector(f, dt); this.w.addScaledVector(V().crossVectors(r, f), dt * .11); if (!this.touched && vn > .4) { this.touched = this.T; } if (vn > 1.2 && this.T - (this.lastHit || -9) > .4) { this.lastHit = this.T; this.bounces++; this.audio.thump(40, clamp(vn * .14, .2, .9), .3, .1); this.fx.puff(V(this.p.x + r.x, g, this.p.z + r.z), 40, 2 + vn, { up: .5, size: .05 }); this.onBump?.(vn); this.hard = Math.max(this.hard || 0, vn); } }
    if (hit && this.v.length() < .5) { this.stuck = (this.stuck || 0) + dt; if (this.stuck > 2.5 && this.tilt >= TILT) return this._crash('Umgekippt', 'Der Boden war zu steil oder die Lage zu schräg.'); } if (deep > .5) this.p.y += deep - .5; if (hit) { this.w.multiplyScalar(Math.exp(-dt * 2.5)); if (hit >= 2 && this.v.length() < .6 && this.w.length() < .35 && this.thr < .15 && this.tilt < TILT) { this.rest += dt; if (this.rest > .6) { this.state = 'down'; this.onDown?.(); } } else this.rest = Math.max(0, this.rest - dt * 2); } else this.rest = Math.max(0, this.rest - dt);
  }
  _crash(why, text) { this.state = 'crash'; this.why = why; this.onCrash?.(why, text); }
  pose(time) { const lm = this.W.lm; lm.position.copy(this.p); lm.quaternion.copy(this.q); lm.updateMatrixWorld(true); this.fire.set(this.thr * (.92 + .08 * Math.sin(time * 71)), time); this.jets.forEach((j, i) => j.set(this.jet[i] * (.7 + .3 * Math.sin(time * 97 + i)), time)); }
  quiet() { this.thr = 0; this.jet.fill(0); this.fire.set(0, 0); this.jets.forEach(j => j.set(0, 0)); }
}
export class Debris { // what is left after a hard landing
  constructor(W, fx) { this.W = W; this.fx = fx; const cols = [0xe0a045, 0xcc6c2c, 0x9a9c9d, 0x3a3b41, 0xc9c7c0]; this.m = []; for (let i = 0; i < 46; i++) { const s = .15 + 1.3 * Math.random() ** 2.4, g = new THREE.TetrahedronGeometry(s, i % 3 ? 0 : 1).scale(1, .35 + .5 * Math.random(), .8), o = new THREE.Mesh(g, this.mats?.[i % 5] || (this.mats ||= cols.map(c => new THREE.MeshStandardMaterial({ color: c, metalness: .7, roughness: .4, side: 2 })))[i % 5]); o.visible = false; W.scene.add(o); this.m.push({ o, v: V(), w: V(), r: s * .4 }); } this.on = false; }
  burst(p, v) { const R = () => Math.random() - .5; this.on = true; for (const d of this.m) { d.o.visible = true; d.o.position.set(p.x + R() * 4, p.y + 1 + Math.random() * 4, p.z + R() * 4); d.v.set(R() * 22, 3 + Math.random() * 13, R() * 22).addScaledVector(v, .4); d.w.set(R() * 12, R() * 12, R() * 12); } this.fx.puff(p, 500, 13, { up: .8, size: .13, life: 5, spread: 2 }); }
  update(dt, g) { if (!this.on) return; for (const d of this.m) { d.v.y -= G_MOON * dt; d.o.position.addScaledVector(d.v, dt); const h = g(d.o.position.x, d.o.position.z) + d.r; if (d.o.position.y < h) { d.o.position.y = h; if (d.v.y < 0) d.v.y *= -.35; d.v.x *= .8; d.v.z *= .8; d.w.multiplyScalar(.7); } d.o.rotation.x += d.w.x * dt; d.o.rotation.y += d.w.y * dt; d.o.rotation.z += d.w.z * dt; } }
  clear() { this.on = false; for (const d of this.m) d.o.visible = false; }
}
