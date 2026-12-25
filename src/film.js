// The landing once more, seen from outside: the flight is recorded and replayed through a handful of cameras.
import * as THREE from 'three';
import { V } from './geo.js';
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, N = 10;
// cameras: from (seconds relative to touch-down), position and aim
const SHOTS = [
  [-40, 'ground', [-24, 1.7, 40], .52], [-29, 'chase', [-8.5, 3.6, 13], 46], [-19, 'chase', [5, 15, 9], 50], [-11, 'ground', [-13, 1.25, 11], .66], [-2.6, 'pad', null, 38], [2.4, 'site', [15, 1.7, 13], 42], [12.5, 'site', [15, 4.2, 40], 32],
];
export class Film {
  constructor(W, audio) { this.W = W; this.audio = audio; this.reset(); }
  reset() { this.d = []; this.calls = []; this.last = -1; this.touch = null; this.contact = null; }
  rec(F, k) { // called every flight step
    if (F.t - this.last < 1 / 15 && !k) return; this.last = F.t; if (this.d.length > N * 9000) this.d.splice(0, N * 1500); this.d.push(F.t, F.p.x, F.p.y, F.p.z, F.q.x, F.q.y, F.q.z, F.q.w, F.thrust, F.contact ? 1 : 0); if (F.contact && this.contact === null) this.contact = F.t; if (F.state !== 'fly' && this.touch === null) this.touch = F.t;
  }
  call(k, t) { this.calls.push([t, k]); }
  get ok() { return this.touch !== null && this.d.length > N * 60; }
  begin() {
    const n = this.d.length / N; this.end = this.touch + 21.5; this.pl = this.calls.filter(c => !['stop', 'copy', 'eagle'].includes(c[1])); if (this.calls.some(c => c[1] === 'eagle')) this.pl.push([this.touch + 3.4, 'eagle']); this.t = Math.max(this.d[0] + .2, this.touch - 35.5); this.i = 0; this.shot = -1; this.ci = 0; while (this.ci < this.pl.length && this.pl[this.ci][0] < this.t) this.ci++; const e = (n - 1) * N; this.site = V(this.d[e + 1], this.d[e + 2], this.d[e + 3]); this.qe = new THREE.Quaternion(this.d[e + 4], this.d[e + 5], this.d[e + 6], this.d[e + 7]); this.cp = V(); this.ct = V(); this.p = V(); this.q = new THREE.Quaternion(); this.thrust = 0; this.done = false; this.pressed = false; this.sample();
  }
  sample() {
    const d = this.d, n = d.length / N; while (this.i < n - 2 && d[(this.i + 1) * N] <= this.t) this.i++; const a = this.i * N, b = a + N, k = Math.min(1, Math.max(0, (this.t - d[a]) / Math.max(1e-4, d[b] - d[a]))); this.p.set(d[a + 1], d[a + 2], d[a + 3]).lerp(V(d[b + 1], d[b + 2], d[b + 3]), k); this.q.set(d[a + 4], d[a + 5], d[a + 6], d[a + 7]).slerp(new THREE.Quaternion(d[b + 4], d[b + 5], d[b + 6], d[b + 7]), k); this.thrust = this.t > d[(n - 1) * N] ? 0 : d[a + 8] + (d[b + 8] - d[a + 8]) * k; this.hit = !!d[a + 9];
  }
  step(dt) { this.t += dt; this.sample(); while (this.ci < this.pl.length && this.pl[this.ci][0] <= this.t) { const k = this.pl[this.ci++][1]; if (k === 'contact') this.audio.stopRadio(); this.audio.say(k); }; const tau = this.t - this.touch; let s = 0; while (s < SHOTS.length - 1 && SHOTS[s + 1][0] <= tau) s++; this.cut = s !== this.shot; if (this.cut) { this.shot = s; this.st = 0; } this.st += dt; this.smooth = this.cut ? 1 : 1 - Math.exp(-dt * 2.6); if (this.t > this.end) this.done = true; }
  camera(c) { // returns the field of view
    const T0 = this.W.T, T = { heightB: (x, z) => T0.heightB(x, z, .5) }, [, kind, o, f] = SHOTS[this.shot], aim = V(0, 3.4, 0).applyQuaternion(this.q).add(this.p), g = (x, z, h) => V(x, T.heightB(x, z) + h, z), yaw = new THREE.Euler().setFromQuaternion(this.qe, 'YXZ').y, R = v => v.clone().applyAxisAngle(V(0, 1, 0), yaw); let fov = f, want;
    const wob = V(Math.sin(this.t * 1.7) * .012 + Math.sin(this.t * 4.3) * .004, Math.sin(this.t * 2.1 + 1) * .010, 0);
    if (kind === 'chase') { want = R(V(...o)).add(this.p); want.y = Math.max(want.y, T.heightB(want.x, want.z) + 1.5); aim.y -= o[1] > 10 ? 2 : .4; aim.add(R(V(0, 0, -3))); }
    else if (kind === 'pad') { const a = R(V(4.22, 0, 0)).add(this.site), b = R(V(7.0, 0, 1.5)).add(this.site); want = g(b.x, b.z, .62); aim.copy(a); aim.y = Math.max(a.y + .35, this.p.y + .5 - .25 * ss(4, 0, this.p.y - this.site.y)); }
    else { if (this.cut || !this.far) { const D0 = Math.hypot(this.site.x + o[0] - this.p.x, this.site.z + o[2] - this.p.z); this.far = kind === 'site' ? 1 : Math.max(1, (this.p.y - this.site.y + 7.4) / Math.tan(.60) / Math.max(4, D0)); } const a = R(V(o[0] * this.far, o[1], o[2] * this.far)).add(this.site); want = g(a.x, a.z, o[1]); if (kind === 'site') want.add(R(V(-1, 0, .5)).multiplyScalar(this.st * .22)); else { const h = this.p.y - this.site.y, top = h + 7.4, D = Math.hypot(want.x - aim.x, want.z - aim.z), all = Math.atan(top / D) + .10; if (all * 57.3 * 1.18 < 50) { aim.y = this.site.y + Math.tan(all * .43) * D; fov = Math.max(10, all * 57.3 * 1.18); } else fov = Math.min(50, 2 * Math.atan(4.6 / f / Math.max(9, want.distanceTo(aim))) * 57.3); } }
    this.cp.lerp(want, kind === 'chase' ? this.smooth : 1); if (this.cut) this.cp.copy(want); this.ct.lerp(aim, this.cut ? 1 : Math.min(1, this.smooth * 2.2)); c.position.copy(this.cp); c.up.set(0, 1, 0); c.lookAt(this.ct.clone().addScaledVector(wob, this.cp.distanceTo(this.ct) * (kind === 'chase' ? .6 : .35))); this.fovS = this.cut ? fov : this.fovS + (fov - this.fovS) * this.smooth; return this.fovS;
  }
}
