// Lunar golf: aim, charge, swing, and a ball that flies for half a minute.
import * as THREE from 'three';
import { V, tube, rbox, merge } from '../geo.js';
import { lunarize } from '../materials.js';
import { G_MOON } from '../env.js';
import { groundMark, ringGeo, glow, Trail } from './fx.js';
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const TARGETS = [[-8, -62, 0xd8d4c8], [14, -125, 0xd8a84a], [-22, -205, 0xc8583c], [24, -300, 0x8fa8c8]], BALLS = 5, LOFT = .72, INNER = 4, OUTER = 11;
export class Golf {
  constructor(W, fx) {
    this.W = W; this.fx = fx; const mk = o => lunarize(new THREE.MeshStandardMaterial(o), W.T.shared, W.sh, { off: .01 }); this.root = new THREE.Group(); W.scene.add(this.root); this.root.visible = false;
    this.club = new THREE.Group(); const al = mk({ color: 0xc8cacb, metalness: .8, roughness: .35 }), dk = mk({ color: 0x232427, roughness: .7 }); this.club.add(new THREE.Mesh(tube(V(0, 0, 0), V(0, -.92, 0), .008, .006, 10), al), new THREE.Mesh(tube(V(0, .14, 0), V(0, -.12, 0), .0155, .0125, 12), dk), new THREE.Mesh(rbox(.026, .055, .11, .006, 0, -.93, -.035).rotateX(0), al)); W.scene.add(this.club); this.club.visible = false;
    this.ball = new THREE.Mesh(new THREE.IcosahedronGeometry(.034, 4), mk({ color: 0xf2f0ea, roughness: .5, emissive: 0xffffff, emissiveIntensity: .25 })); this.halo = new THREE.Sprite(new THREE.SpriteMaterial({ color: new THREE.Color(1, .85, .5), map: dot(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); this.halo.scale.setScalar(.35); this.ball.add(this.halo); W.scene.add(this.ball); this.ball.visible = false; this.trail = new Trail(W, 0xe8e4da, 400);
    this.t = TARGETS.map(([x, z, c]) => { const g = new THREE.Group(), C = new THREE.Color(c); g.add(groundMark(W, ringGeo(INNER, .16), C.clone().multiplyScalar(.55), { alpha: .7 }), groundMark(W, ringGeo(OUTER, .22), C.clone().multiplyScalar(.4), { alpha: .5 })); const p = new THREE.Group(); p.add(new THREE.Mesh(tube(V(0, 0, 0), V(0, 4.2, 0), .03, .025, 10), mk({ color: 0xdddcd4, roughness: .5 })), new THREE.Mesh(new THREE.PlaneGeometry(1.3, .8).translate(.66, 3.75, 0), glow(c, .45, { side: 2 }))); g.add(p); g.pole = p; g.position.set(x, 0, z); this.root.add(g); return g; });
    this.mat = groundMark(W, new THREE.PlaneGeometry(1.7, 1.2, 8, 8).rotateX(-Math.PI / 2), new THREE.Color(.05, .16, .07)); this.root.add(this.mat); this.aimL = groundMark(W, new THREE.PlaneGeometry(.05, 26, 1, 60).rotateX(-Math.PI / 2).translate(0, 0, -14), new THREE.Color(.9, .88, .8), { alpha: .35 }); W.scene.add(this.aimL); this.aimL.visible = false; this.state = 'off'; this.b = V(); this.bv = V();
  }
  place(x, z, ground) { this.x = x; this.z = z; this.root.visible = true; this.root.position.set(x, 0, z); this.tee = V(x, ground(x, z), z); this.t.forEach(g => { g.pole.position.y = ground(x + g.position.x, z + g.position.z); }); }
  begin() { this.state = 'aim'; this.aim = 0; this.left = BALLS; this.pts = 0; this.far = 0; this.p = 0; this.th = 0; this.time = 0; this._tee(); this.club.visible = true; }
  _tee() { this.b.copy(this.tee); this.b.y += .06; this.ball.position.copy(this.b); this.ball.visible = true; this.halo.visible = false; this.trail.clear(); this.state = 'aim'; this.p = 0; this.t0 = 0; }
  stop() { this.state = 'off'; this.club.visible = this.ball.visible = this.aimL.visible = false; this.trail.clear(); }
  show(on) { for (const g of this.t) g.visible = on; }
  hide() { this.stop(); this.root.visible = false; }
  get dir() { return V(-Math.sin(this.aim), 0, -Math.cos(this.aim)); }
  step(dt, I, ground) {
    this.time += dt; if (this.state === 'aim') { this.th += (0 - this.th) * Math.min(1, dt * 6); if (I.jumpHit) { this.state = 'charge'; this.t0 = 0; } }
    else if (this.state === 'charge') { this.t0 += dt; const c = this.t0 / 1.5 % 2; this.p = c < 1 ? c : 2 - c; this.th += (.25 + this.p * 1.85 - this.th) * Math.min(1, dt * 12); if (!I.jump) { this.state = 'swing'; this.t0 = 0; this.th0 = this.th; this.hit = false; } }
    else if (this.state === 'swing') { this.t0 += dt; const T = .20, k = this.t0 / T; this.th = k < 1 ? this.th0 * (1 - k * k) : -2.2 * ss(1, 3.2, k); if (k >= 1 && !this.hit) { this.hit = true; const s = 5 + 20.5 * this.p ** 1.35, d = this.dir; this.bv.set(d.x * Math.cos(LOFT) * s, Math.sin(LOFT) * s, d.z * Math.cos(LOFT) * s); this.halo.visible = true; this.fx.puff(this.tee, 40, 1.4, { up: .9, size: .025, dir: d.multiplyScalar(3) }); this.onHit?.(this.p); } if (this.t0 > .75) { this.state = 'fly'; } }
    if (this.hit && (this.state === 'swing' || this.state === 'fly')) this._fly(dt, ground);
    else if (this.state === 'rest') { this.t0 += dt; if (this.t0 > 2.6 || I.jumpHit) { this.left--; this.hit = false; if (this.left <= 0) { this.state = 'end'; this.onEnd?.(this.pts, this.far); } else this._tee(); } }
  }
  _fly(dt, ground) {
    const b = this.b, v = this.bv; v.y -= G_MOON * dt; b.addScaledVector(v, dt); const g = ground(b.x, b.z, b.y) + .034; if (b.y < g) { b.y = g; const vn = -v.y; if (vn > .5) { v.y = vn * .34; v.x *= .55; v.z *= .55; this.fx.puff(V(b.x, g, b.z), 26, .6 + vn * .12, { size: .03 }); this.onBounce?.(vn); } else { v.y = 0; const k = Math.exp(-dt * 2.6); v.x *= k; v.z *= k; } if (Math.hypot(v.x, v.z) < .25 && v.y < .5) return this._rest(); }
    this.ball.position.copy(b); this.ball.rotation.x -= dt * 14; if ((this.tt = (this.tt || 0) + dt) > .06) { this.tt = 0; this.trail.add(b); }
  }
  _rest() { const d = Math.hypot(this.b.x - this.x, this.b.z - this.z); let best = null; for (let i = 0; i < TARGETS.length; i++) { const e = Math.hypot(this.b.x - this.x - TARGETS[i][0], this.b.z - this.z - TARGETS[i][1]); if (e < OUTER && (!best || e < best.e)) best = { i, e }; } const bonus = best ? (best.e < INNER ? 400 : 180) + best.i * 60 : 0, pts = Math.round(d) + bonus; this.pts += pts; this.far = Math.max(this.far, d); this.last = { d, pts, best }; this.state = 'rest'; this.t0 = 0; this.hit = false; this.onRest?.(this.last); }
  // stance beside the ball: body frame at the feet, facing the ball, target to the left
  get yaw() { return this.aim - Math.PI / 2; }
  stand() { const d = this.dir, a = V(d.z, 0, -d.x); return this.tee.clone().addScaledVector(a, .86); }
  spec(own) { const t = this.th, P = [0, 1.26, -.14], b = .52, dir = V(Math.sin(t), -Math.cos(t) * Math.cos(b), -Math.cos(t) * Math.sin(b)); this.cd = dir; const H = V(...P).addScaledVector(dir, .52); this.H = H; const x = V(1, 0, 0); return { pel: [0, .94, .10], lean: .34, twist: -t * .28, feet: [[.22, 0, .02, -.25], [-.22, 0, .02, .25]], hands: [[H.x + .02, H.y - .02, H.z + .04], [H.x - .02, H.y + .06, H.z + .04]], head: -.5, headYaw: 0, sink: own ? .085 : 0, knee: .12 }; }
  holdClub(m) { const o = this.club, d = this.cd, y = d.clone().negate(), x = V(1, 0, 0), z = V().crossVectors(x, y).normalize(); x.crossVectors(y, z); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)).premultiply(m.quaternion); o.position.copy(this.H).applyQuaternion(m.quaternion).add(m.position); }
}
let D; export function dot() { if (D) return D; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return D = new THREE.CanvasTexture(c); }
