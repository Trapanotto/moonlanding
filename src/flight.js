// Eagle's final phase: program P66 (rate-of-descent + attitude hold), six pad/probe contact points.
import * as THREE from 'three';
import { G_MOON, FT } from './env.js';
const D2R = Math.PI / 180, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const FULL_THRUST = 45040, ISP = 311 * 9.80665, PROP_FULL = 8212;
export class Flight {
  constructor(T, pads) { this.T = T; this.pads = pads; this.reset(); }
  reset() {
    this.p = new THREE.Vector3(4, 0, 540); this.v = new THREE.Vector3(.2, -9 * FT, -58 * FT); this.pitch = 6 * D2R; this.roll = 0; this.yaw = 0; this.rate = new THREE.Vector3(); this.cmd = new THREE.Vector3(); // pitch>0 = nose up (braking)
    this.rod = -9 * FT; this.fuel = 765; this.dry = 7060; this.thrust = 12000; this.t = 0; this.state = 'fly'; this.assist = true; this.engine = true; this.contact = false; this.slosh = 0; this.rcs = []; this.jets = 0; this.lightT = null; this.att = { pitch: this.pitch, roll: 0, yaw: 0 }; this.stats = { minFuel: 0 }; this.q = new THREE.Quaternion(); this.settle = null; this.contactT = 0;
    this.input = { pitch: 0, roll: 0, yaw: 0 };
  }
  place() { this.p.y = this.T.height(this.p.x, this.p.z) + 150; this._q(); }
  _q() { this.q.setFromEuler(new THREE.Euler(this.pitch, this.yaw, this.roll, 'YXZ')); }
  get alt() { return this.p.y - this.T.height(this.p.x, this.p.z); }
  get mass() { return this.dry + this.fuel; }
  get hoverLeft() { return this.fuel / (this.mass * G_MOON / ISP); }
  get bingo() { return this.hoverLeft - 20; }              // seconds until the "land or abort" call
  get fwd() { return -(this.v.z * Math.cos(this.yaw) + this.v.x * Math.sin(this.yaw)); }
  get lat() { return this.v.x * Math.cos(this.yaw) - this.v.z * Math.sin(this.yaw); }
  click(n) { if (this.state === 'fly') this.rod = clamp(this.rod + n * FT, -16 * FT, 4 * FT); }
  step(dt) {
    if (this.state === 'down' || this.state === 'crash') return; this.t += dt;
    if (this.state === 'settle') return this._settle(dt);
    const i = this.input, h = this.alt, mx = 9 * D2R;
    // --- attitude: rate command / attitude hold, optionally with velocity-nulling help
    const stick = Math.abs(i.pitch) + Math.abs(i.roll) > .04;
    if (this.assist) {
      const lim = (h > 40 ? 15 : h > 12 ? 9 : 5) * D2R, wantF = i.pitch * lim, wantR = i.roll * lim; // i.pitch>0 = pull back
      const nullF = clamp(this.fwd * .035, -.15, h > 40 ? .22 : .15), nullR = clamp(this.lat * .040, -.12, .12); this._as = (this._as ?? 0) + ((stick ? 0 : 1) - (this._as ?? 0)) * Math.min(1, dt * 1.6);
      this.att.pitch = wantF + (h < 135 || this.t > 6 ? nullF * this._as * (Math.abs(i.pitch) < .04 ? 1 : 0) : 0) + (this.t < 6 && !stick ? 5 * D2R * (1 - this.t / 6) : 0); this.att.roll = -wantR + nullR * this._as * (Math.abs(i.roll) < .04 ? 1 : 0); this.att.yaw += -i.yaw * 7 * D2R * dt;
      const nudgeF = Math.abs(i.pitch) > .04 ? clamp((this.fwd + i.pitch * (h > 40 ? 16 : 3.2)) * .026, h > 40 ? -.20 : -.13, h > 40 ? .27 : .15) : null; if (nudgeF !== null) this.att.pitch = clamp(nudgeF, -lim, lim); if (Math.abs(i.roll) > .04) this.att.roll = clamp((this.lat - i.roll * (h > 40 ? 9 : 2.6)) * .032, -lim, lim);
    } else { this.att.pitch = clamp(this.att.pitch + i.pitch * mx * dt, -.6, .6); this.att.roll = clamp(this.att.roll - i.roll * mx * dt, -.6, .6); this.att.yaw -= i.yaw * mx * dt; }
    // propellant slosh keeps the thrusters busy, as on the real descent
    this.slosh += dt; const am = .006 * clamp(this.fuel / 800, .2, 1); const sp = am * Math.sin(this.slosh * 2.7) * Math.sin(this.slosh * .31), sr = am * Math.sin(this.slosh * 2.3 + 1) * Math.sin(this.slosh * .23 + 2);
    const tgt = [this.att.pitch + sp, this.att.yaw, this.att.roll + sr], cur = [this.pitch, this.yaw, this.roll], R = this.rate, rr = [R.x, R.y, R.z]; let fired = false;
    for (let k = 0; k < 3; k++) { const e = tgt[k] - cur[k], want = clamp(e * 1.5, -mx, mx), er = want - rr[k]; const a = Math.abs(er) > .0035 ? clamp(er * 9, -7.5 * D2R, 7.5 * D2R) : 0; if (Math.abs(a) > 1.2 * D2R) fired = true; rr[k] += a * dt; } R.set(...rr);
    this.jets = fired ? 1 : Math.max(0, this.jets - dt * 9);
    this.pitch += R.x * dt; this.yaw += R.y * dt; this.roll += R.z * dt; this._q();
    // --- throttle: P66 holds the commanded sink rate
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(this.q), m = this.mass; if (this.fuel <= 0) { this.engine = false; }
    const want = this.engine ? clamp(m * (G_MOON + (this.rod - this.v.y) / 1.3) / Math.max(.7, up.y), .11 * FULL_THRUST, .60 * FULL_THRUST) : 0; this.thrust += (want - this.thrust) * Math.min(1, dt * (this.engine ? 3.2 : 1.7)); if (!this.engine && this.thrust < 60) this.thrust = 0;
    this.fuel = Math.max(0, this.fuel - this.thrust / ISP * dt);
    this.v.addScaledVector(up, this.thrust / m * dt); this.v.y -= G_MOON * dt; this.p.addScaledVector(this.v, dt);
    if (this.fuel <= 460 && this.lightT === null) this.lightT = this.t;
    // --- contact probes (1.7 m below three pads) and pads
    if (h < 6) { let low = 1e9, probe = 1e9; const w = new THREE.Vector3(); this.pads.forEach(([x, z], k) => { w.set(x, 0, z).applyQuaternion(this.q).add(this.p); const g = w.y - this.T.height(w.x, w.z); low = Math.min(low, g); if (k) probe = Math.min(probe, g - 1.70); });
      if (probe <= 0 && !this.contact) { this.contact = true; this.contactT = this.t; this.onContact?.(); }
      if (probe > .5 && this.engine && this.state === 'fly') this.contact = false; // climbed away again
      if (low <= -.02) this._touch(); } else if (this.engine && this.state === 'fly') this.contact = false;
  }
  engineStop() { if ((this.contact || this.state === 'settle') && this.engine) { this.engine = false; this.onStop?.(); return true; } return false; }
  _touch() {
    const vs = -this.v.y, vh = Math.hypot(this.v.x, this.v.z), tilt = Math.acos(clamp(new THREE.Vector3(0, 1, 0).applyQuaternion(this.q).y, -1, 1));
    // resting plane through the pads
    const H = this.pads.map(([x, z]) => { const c = Math.cos(this.yaw), s = Math.sin(this.yaw), wx = this.p.x + x * c + z * s, wz = this.p.z - x * s + z * c; return this.T.height(wx, wz); }), R = Math.abs(this.pads[0][1]);
    const rp = Math.atan2(H[0] - H[2], 2 * R), rr = Math.atan2(H[1] - H[3], 2 * R), slope = Math.hypot(rp, rr); const y = (H[0] + H[1] + H[2] + H[3]) / 4 - .03; // the soil gives way or piles up under each pad (Terrain.fitPads)
    this.stats = { vs, vh, tilt: tilt / D2R, slope: slope / D2R, fuel: this.fuel, bingo: this.bingo, t: this.t, x: this.p.x, z: this.p.z }; this.contact = true; const rock = this.rockCheck?.(this.p, this.yaw);
    const why = vs > 3.4 ? 'sink' : vh > 1.9 ? 'drift' : tilt > 13 * D2R ? 'tilt' : slope > 13 * D2R ? 'slope' : rock ? 'rock' : null; this.stats.why = why;
    if (why) { this.state = 'crash'; this.engine = false; this.thrust = 0; this.onCrash?.(why); return; }
    this.state = 'settle'; this.settle = { t: 0, y, rp, rr, vy: this.v.y, vp: this.rate.x, vr: this.rate.z, vx: this.v.x, vz: this.v.z, on: this.engine }; this.onTouch?.();
  }
  _settle(dt) { const s = this.settle; s.t += dt; const k = 34, c = 7.5; s.vy += (-(this.p.y - s.y) * k - s.vy * c) * dt; this.p.y += s.vy * dt; s.vp += (-(this.pitch - s.rp) * 20 - s.vp * 5) * dt; this.pitch += s.vp * dt; s.vr += (-(this.roll - s.rr) * 20 - s.vr * 5) * dt; this.roll += s.vr * dt; s.vx *= Math.exp(-dt * 9); s.vz *= Math.exp(-dt * 9); this.p.x += s.vx * dt; this.p.z += s.vz * dt; this.v.set(s.vx, s.vy, s.vz); this._q();
    if (s.t > 1.7 && this.engine) { this.engine = false; this.onStop?.(); } this.thrust += ((this.engine ? 7000 : 0) - this.thrust) * Math.min(1, dt * 9); if (s.t > 3.2) { this.state = 'down'; this.thrust = 0; this.v.set(0, 0, 0); this.onDown?.(); } }
  // simple guidance used by the demo and by automated tests
  autopilot(tx = 2, tz = -128) { const dx = tx - this.p.x, dz = this.p.z - tz, h = this.alt; const vf = Math.sign(dz) * Math.min(dz > 0 ? 17.5 : 3, Math.sqrt(2 * .26 * Math.max(0, Math.abs(dz) - 1)), Math.abs(dz) * .22), vl = clamp(dx * .11, -4, 4); this.assist = false; this.att.pitch = clamp((this.fwd - vf) * .09, -.14, .27); this.att.roll = clamp((this.lat - vl) * .08, -.16, .16); const far = Math.hypot(dx, dz); const vs = h > 60 && far > 60 ? -1.1 : h > 35 ? -1.5 : h > 12 ? -1.0 : -.65; const n = Math.round((vs - this.rod) / FT); if (n) this.rod += Math.sign(n) * FT * .02; if (this.contact) this.engineStop(); }
}
