// Skinned A7L: one mesh, eleven joints, posed procedurally.
import * as THREE from 'three';
import { suitGeometry } from './sdf.js';
const J = [['root', -1, 0, 1.0, 0], ['hl', 0, -.10, .95, 0], ['kl', 1, -.115, .52, -.02], ['fl', 2, -.12, .16, .01], ['hr', 0, .10, .95, 0], ['kr', 4, .115, .52, -.02], ['fr', 5, .12, .16, .01], ['sl', 0, -.20, 1.40, 0], ['el', 7, -.33, 1.12, -.06], ['sr', 0, .20, 1.40, 0], ['er', 9, .33, 1.12, -.06]];
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export class Suit {
  constructor(mat, opts) {
    const g = suitGeometry(opts), p = g.attributes.position, si = new Uint16Array(p.count * 4), sw = new Float32Array(p.count * 4);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), L = x < 0, w = {}; const put = (k, v) => { if (v > 0) w[k] = (w[k] || 0) + v; };
      const ax = Math.abs(x), arm = opts.arms !== false && !(z > .16) && (ax > .245 || (z < -.17 && ax > .2 && y < 1.08)) && y > .74 && y < 1.5;
      if (arm) { const a = ss(.235, .275, ax) * ss(1.46, 1.34, y) + (z < -.17 ? 1 : 0), A = Math.min(1, a), f = ss(1.17, 1.07, y) ; put(0, 1 - A); put(L ? 7 : 9, A * (1 - f)); put(L ? 8 : 10, A * f); }
      else if (z > .16 && y > .86) put(0, 1);
      else { const a = ss(1.00, .84, y), k = ss(.60, .44, y), f = ss(.23, .13, y), o = L ? 1 : 4; put(0, 1 - a); put(o, a * (1 - k)); put(o + 1, k * (1 - f)); put(o + 2, f); }
      const e = Object.entries(w).sort((a, b) => b[1] - a[1]).slice(0, 4); let s = 0; e.forEach(q => s += q[1]); e.forEach(([k, v], j) => { si[i * 4 + j] = +k; sw[i * 4 + j] = v / s; });
    }
    g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    this.b = {}; const bones = J.map(([n, par, x, y, z]) => { const b = new THREE.Bone(); b.name = n; const P = par < 0 ? [0, 0, 0] : J[par].slice(2); b.position.set(x - P[0], y - P[1], z - P[2]); this.b[n] = b; return b; }); J.forEach(([, par], i) => { if (par >= 0) bones[par].add(bones[i]); });
    this.mesh = new THREE.SkinnedMesh(g, mat); this.mesh.frustumCulled = false; this.mesh.add(bones[0]); this.mesh.updateMatrixWorld(true); this.mesh.bind(new THREE.Skeleton(bones)); this.rootY = 1.0;
  }
  // s: {crouch 0..1, stride -1..1 (left leg forward), lean, armL, armR (rad forward)}
  pose({ crouch = 0, stride = 0, lean = 0, armL = 0, armR = 0, elbL = 0, elbR = 0, lift = 0, drop = 0, wide = 0 }) {
    const b = this.b, c = crouch, set = (h, k, f, s, up) => { const th = c * .75 + s * .48 + up * .5, kn = -c * 1.5 - Math.max(0, -s) * .55 - up * .9; b[h].rotation.x = th; b[k].rotation.x = kn; b[f].rotation.x = -(th + kn) * .8; };
    set('hl', 'kl', 'fl', stride, lift > 0 ? lift : 0); set('hr', 'kr', 'fr', -stride, lift < 0 ? -lift : 0);
    b.hl.rotation.z = -wide; b.hr.rotation.z = wide; b.fl.rotation.z = wide; b.fr.rotation.z = -wide; b.root.position.y = this.rootY - .86 * (1 - Math.cos(c * .75)) - drop; b.root.rotation.x = -lean; b.hl.rotation.x += lean; b.hr.rotation.x += lean;
    b.sl.rotation.x = armL; b.sr.rotation.x = armR; b.el.rotation.x = elbL; b.er.rotation.x = elbR;
  }
}
