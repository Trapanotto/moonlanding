import * as THREE from 'three';
import { ConvexGeometry } from 'three/examples/jsm/geometries/ConvexGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
export function boxUV(g, s = 1) { // planar mapping along the dominant face axis, metres
  g = g.index ? g.toNonIndexed() : g; g.computeVertexNormals(); const p = g.attributes.position, n = new Float32Array(p.count * 2), a = V(), b = V(), c = V(), N = V();
  for (let i = 0; i < p.count; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2); N.crossVectors(b.clone().sub(a), c.clone().sub(a)); const x = Math.abs(N.x), y = Math.abs(N.y), z = Math.abs(N.z);
    [a, b, c].forEach((v, k) => { const uv = y >= x && y >= z ? [v.x, v.z] : x >= z ? [v.z, v.y] : [v.x, v.y]; n[(i + k) * 2] = uv[0] * s; n[(i + k) * 2 + 1] = uv[1] * s; }); }
  g.setAttribute('uv', new THREE.BufferAttribute(n, 2)); return g;
}
export const hull = (pts, s = 1) => boxUV(new ConvexGeometry(pts.map(p => V(...p))), s);
export function tube(a, b, r1, r2 = r1, seg = 14) { // cylinder from a to b
  const d = b.clone().sub(a), L = d.length(), g = new THREE.CylinderGeometry(r2, r1, L, seg, Math.max(1, Math.round(L * 3)));
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * r1 * 6.28, uv.getY(i) * L);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); return g;
}
export function lathe(prof, seg = 40) { const g = new THREE.LatheGeometry(prof.map(q => new THREE.Vector2(...q)), seg), p = g.attributes.position, uv = g.attributes.uv; let L = [0]; for (let i = 1; i < prof.length; i++) L.push(L[i - 1] + Math.hypot(prof[i][0] - prof[i - 1][0], prof[i][1] - prof[i - 1][1])); const n = prof.length; for (let i = 0; i < p.count; i++) uv.setXY(i, uv.getX(i) * 6.283 * .3, L[i % n]); return g; }
export const box = (w, h, d, x = 0, y = 0, z = 0) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return boxUV(g); };
export function rbox(w, h, d, r, x = 0, y = 0, z = 0) { // rounded edges by extrusion + bevel
  r = Math.min(r, w / 2.01, h / 2.01, d / 2.01); const s = new THREE.Shape(), a = w / 2 - r, b = h / 2 - r; s.moveTo(-a, -b); s.lineTo(a, -b); s.lineTo(a, b); s.lineTo(-a, b); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(1e-4, d - 2 * r), bevelEnabled: true, bevelSize: r, bevelThickness: r, bevelSegments: 3, steps: 1 }); g.translate(x, y, z - (d - 2 * r) / 2); g.deleteAttribute('normal'); const o = boxUV(g); smooth(o, 0.6); return o;
}
export function smooth(g, cosLimit = 0.7) { // crease-aware vertex normals for non-indexed geometry
  const p = g.attributes.position, n = p.count, map = new Map(), fn = [], a = V(), b = V(), c = V();
  for (let i = 0; i < n; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2); fn.push(b.sub(a).cross(c.sub(a)).clone()); }
  const key = i => `${Math.round(p.getX(i) * 5e3)},${Math.round(p.getY(i) * 5e3)},${Math.round(p.getZ(i) * 5e3)}`;
  for (let i = 0; i < n; i++) { const k = key(i); let l = map.get(k); if (!l) map.set(k, l = []); l.push(i / 3 | 0); }
  const N = new Float32Array(n * 3), u = fn.map(f => f.clone().normalize());
  for (let i = 0; i < n; i++) { const f = i / 3 | 0, s = V(); for (const q of map.get(key(i))) if (u[q].dot(u[f]) > cosLimit) s.add(fn[q]); s.normalize(); N.set([s.x, s.y, s.z], i * 3); }
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); return g;
}
export function merge(list) { return mergeGeometries(list.map(g => { const q = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(k)) q.deleteAttribute(k); q.morphAttributes = {}; return q; })); }
const hs = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
function vnoise(x, y, z) { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = x - i, g = y - j, h = z - k, L = (a, b, t) => a + (b - a) * t; const c = (a, b, d) => hs(i + a, j + b, k + d);
  return L(L(L(c(0, 0, 0), c(1, 0, 0), f), L(c(0, 1, 0), c(1, 1, 0), f), g), L(L(c(0, 0, 1), c(1, 0, 1), f), L(c(0, 1, 1), c(1, 1, 1), f), g), h) * 2 - 1; }
export { vnoise };
// Subdivide and crumple a panel set into loose film with hard folds.
export function crumple(g, amp = 0.05, edge = 0.16, freq = 3.1, seed = 0) {
  g = g.index ? g.toNonIndexed() : g; let P = Array.from(g.attributes.position.array), U = Array.from(g.attributes.uv.array);
  for (let it = 0; it < 7; it++) { const p2 = [], u2 = []; let any = false; // longest-edge bisection keeps neighbours watertight
    for (let i = 0; i < P.length / 3; i += 3) { const v = [0, 1, 2].map(k => [P[(i + k) * 3], P[(i + k) * 3 + 1], P[(i + k) * 3 + 2], U[(i + k) * 2], U[(i + k) * 2 + 1]]);
      const L = [0, 1, 2].map(k => Math.hypot(v[k][0] - v[(k + 1) % 3][0], v[k][1] - v[(k + 1) % 3][1], v[k][2] - v[(k + 1) % 3][2])); const m = L.indexOf(Math.max(...L));
      const put = (...t) => t.forEach(q => { p2.push(q[0], q[1], q[2]); u2.push(q[3], q[4]); });
      if (L[m] > edge) { any = true; const a = v[m], b = v[(m + 1) % 3], c = v[(m + 2) % 3], h = a.map((x, k) => (x + b[k]) / 2); put(a, h, c); put(h, b, c); } else put(...v); }
    P = p2; U = u2; if (!any) break; }
  const f = (x, y, z) => { const a = vnoise(x * freq + seed, y * freq, z * freq), b = vnoise(x * freq * 2.3, y * freq * 2.3 + seed, z * freq * 2.3 + 5); return (Math.abs(a) - 0.4) * 1.5 + (Math.abs(b) - 0.4) * 0.7; };
  for (let i = 0; i < P.length; i += 3) { const [x, y, z] = [P[i], P[i + 1], P[i + 2]]; P[i] = x + f(x, y, z) * amp; P[i + 1] = y + f(y + 7, z, x) * amp * 0.8; P[i + 2] = z + f(z + 13, x, y) * amp; }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); o.computeVertexNormals(); smooth(o, 0.86); return o;
}
