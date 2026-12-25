// Building blocks for the lander's skin: standoff plates, creased film, wrapped struts, fasteners, small fittings.
import * as THREE from 'three';
import { V } from './geo.js';
import { canvasTex } from './materials.js';

export const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// value noise on an integer hash: geo.js has the same with a sine hash, too slow for this many vertices
const ih = (i, j, k) => { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 1440662683) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) & 65535) / 65535; };
export function vnoise(x, y, z) { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = x - i, g = y - j, h = z - k; let a = ih(i, j, k), b = ih(i, j + 1, k), c = ih(i, j, k + 1), d = ih(i, j + 1, k + 1); a += (ih(i + 1, j, k) - a) * f; b += (ih(i + 1, j + 1, k) - b) * f; c += (ih(i + 1, j, k + 1) - c) * f; d += (ih(i + 1, j + 1, k + 1) - d) * f; a += (b - a) * g; c += (d - c) * g; return (a + (c - a) * h) * 2 - 1; }
const tri = x => Math.abs(((x % 2) + 2) % 2 - 1) * 2 - 1; // triangle wave -1..1, period 2
export const tint = (g, c) => { g.userData.tint = Array.isArray(c) ? c : [c, c, c]; return g; };

// ---- merge with per-part tint into one indexed geometry (position, normal, uv, color)
export function mergeTinted(list) {
  let nv = 0, ni = 0; for (const g of list) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), U = new Float32Array(nv * 2), C = new Float32Array(nv * 3), I = new Uint32Array(ni); let v = 0, k = 0;
  for (const g of list) {
    if (!g.attributes.normal) g.computeVertexNormals(); const n = g.attributes.position.count, t = g.userData.tint || [1, 1, 1];
    P.set(g.attributes.position.array, v * 3); N.set(g.attributes.normal.array, v * 3); if (g.attributes.uv) U.set(g.attributes.uv.array, v * 2);
    if (g.attributes.color) C.set(g.attributes.color.array, v * 3); else for (let i = 0; i < n; i++) { C[(v + i) * 3] = t[0]; C[(v + i) * 3 + 1] = t[1]; C[(v + i) * 3 + 2] = t[2]; }
    if (g.index) { const a = g.index.array; for (let i = 0; i < a.length; i++) I[k++] = a[i] + v; } else for (let i = 0; i < n; i++) I[k++] = v + i; v += n;
  }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.BufferAttribute(N, 3)); o.setAttribute('uv', new THREE.BufferAttribute(U, 2)); o.setAttribute('color', new THREE.BufferAttribute(C, 3)); o.setIndex(new THREE.BufferAttribute(I, 1)); return o;
}
const fromArrays = (P, U, I, C) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); if (C) g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); return g; };

// ---- plane helpers
export function frame3(pts, ctr) { // basis of a (nearly) planar polygon, normal pointing away from ctr
  const n = V(), c = V(); pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; n.x += (p.y - q.y) * (p.z + q.z); n.y += (p.z - q.z) * (p.x + q.x); n.z += (p.x - q.x) * (p.y + q.y); c.add(p); }); n.normalize(); c.divideScalar(pts.length);
  if (ctr && c.clone().sub(ctr).dot(n) < 0) n.negate(); let ex = Math.abs(n.y) > .92 ? V(1, 0, 0) : V(-n.z, 0, n.x); ex.addScaledVector(n, -ex.dot(n)).normalize(); const ey = V().crossVectors(n, ex); if (ey.y < 0) { ey.negate(); ex.negate(); } return { n, ex, ey, c };
}
export const lerp3 = (a, b, t) => a.clone().lerp(b, t);
export const sub = ([a, b, c, d], u0, u1, v0, v1) => { const f = (u, v) => lerp3(lerp3(a, b, u), lerp3(d, c, u), v); return [f(u0, v0), f(u1, v0), f(u1, v1), f(u0, v1)]; }; // part of a quad a-b (bottom) c-d (top)

// ---- fasteners: small hexagonal domes
const HX = [0, 1, 2, 3, 4, 5].map(i => [Math.cos(i * 1.0472), Math.sin(i * 1.0472)]), RI = new Uint16Array(18); for (let i = 0; i < 6; i++) RI.set([0, i + 1, (i + 1) % 6 + 1], i * 3);
export function rivet(list, p, n, r = .006, t = 1) { // bare arrays: there are thousands of them
  let ax = Math.abs(n.y) > .9 ? 1 : 0, ay = 1 - ax, xx = ay * n.z, xy = -ax * n.z, xz = ax * n.y - ay * n.x; const l = 1 / Math.hypot(xx, xy, xz); xx *= l; xy *= l; xz *= l; const yx = n.y * xz - n.z * xy, yy = n.z * xx - n.x * xz, yz = n.x * xy - n.y * xx;
  const P = new Float32Array(21), N = new Float32Array(21); P[0] = p.x + n.x * r * .55; P[1] = p.y + n.y * r * .55; P[2] = p.z + n.z * r * .55; N[0] = n.x; N[1] = n.y; N[2] = n.z;
  for (let i = 0; i < 6; i++) { const c = HX[i][0], s = HX[i][1], X = xx * c + yx * s, Y = xy * c + yy * s, Z = xz * c + yz * s, k = i * 3 + 3; P[k] = p.x + X * r; P[k + 1] = p.y + Y * r; P[k + 2] = p.z + Z * r; N[k] = X * .6 + n.x * .8; N[k + 1] = Y * .6 + n.y * .8; N[k + 2] = Z * .6 + n.z * .8; }
  list.push({ attributes: { position: { array: P, count: 7 }, normal: { array: N, count: 7 } }, index: { array: RI, count: 18 }, userData: { tint: Array.isArray(t) ? t : [t, t, t] } });
}
export function rivetRow(list, a, b, n, step = .07, r = .006, t = 1) { const L = a.distanceTo(b), k = Math.max(1, Math.round(L / step)); for (let i = 0; i <= k; i++) rivet(list, lerp3(a, b, i / k), n, r, t); }

// ---- thin plate standing off the structure, edges lifting between its fasteners
export function plate(pts, { ctr, off = .014, gap = .005, bow = .004, buckle = .003, lift = .004, cell = .09, t = 1, step = .16, rivets = null, rr = .006, rt = 1, inset = .02, seed = 1, rim = true } = {}) {
  const { n, ex, ey, c } = frame3(pts, ctr), R = rng(seed * 7919 + 13), D2 = p => { const d = p.clone().sub(c); return [d.dot(ex), d.dot(ey)]; };
  let q = pts.map(D2); { let A = 0; q.forEach((p, i) => { const r = q[(i + 1) % q.length]; A += p[0] * r[1] - r[0] * p[1]; }); if (A < 0) q.reverse(); }
  const shrink = (q, g) => q.map((p, i) => { const a = q[(i + q.length - 1) % q.length], b = q[(i + 1) % q.length]; const d1 = [p[0] - a[0], p[1] - a[1]], d2 = [b[0] - p[0], b[1] - p[1]], l1 = Math.hypot(...d1) || 1, l2 = Math.hypot(...d2) || 1; const n1 = [-d1[1] / l1, d1[0] / l1], n2 = [-d2[1] / l2, d2[0] / l2], k = 1 + n1[0] * n2[0] + n1[1] * n2[1]; const s = g / Math.max(.35, k); return [p[0] + (n1[0] + n2[0]) * s, p[1] + (n1[1] + n2[1]) * s]; });
  q = shrink(q, gap); const B = []; // boundary samples: x, y, edge lift
  const cc = [0, 0]; q.forEach(p => { cc[0] += p[0] / q.length; cc[1] += p[1] / q.length; });
  q.forEach((p, i) => { const b = q[(i + 1) % q.length], L = Math.hypot(b[0] - p[0], b[1] - p[1]), k = Math.max(1, Math.round(L / Math.min(cell, step / 2.01))), m = Math.max(1, Math.round(L / step)); const w = R(); for (let j = 0; j < k; j++) { const s = j / k; B.push([p[0] + (b[0] - p[0]) * s, p[1] + (b[1] - p[1]) * s, Math.abs(Math.sin(Math.PI * s * m)) * (.35 + w) * lift]); } });
  let rad = 0; q.forEach(p => rad = Math.max(rad, Math.hypot(p[0] - cc[0], p[1] - cc[1]))); const K = Math.max(1, Math.ceil(rad / cell)), sx = R() * 40, sy = R() * 40, rot = R() < .5;
  const P = [], U = [], I = [], put = (x, y, h) => { P.push(c.x + ex.x * x + ey.x * y + n.x * h, c.y + ex.y * x + ey.y * y + n.y * h, c.z + ex.z * x + ey.z * y + n.z * h); U.push((rot ? y : x) + sx, (rot ? -x : y) + sy); };
  const H = (x, y, t, l) => off + bow * (1 - t * t) + buckle * (vnoise(x * 2.6 + sx, y * 2.6 + sy, seed) + .5 * vnoise(x * 6 + sx, y * 6, seed + 3)) + l * sm(.55, 1, t);
  put(cc[0], cc[1], H(cc[0], cc[1], 0, 0)); const nb = B.length; for (let k = 1; k <= K; k++) for (const b of B) { const s = k / K, x = cc[0] + (b[0] - cc[0]) * s, y = cc[1] + (b[1] - cc[1]) * s; put(x, y, H(x, y, s, b[2])); }
  for (let j = 0; j < nb; j++) { const e = (j + 1) % nb; I.push(0, 1 + j, 1 + e); for (let k = 0; k < K - 1; k++) { const a = 1 + k * nb; I.push(a + j, a + nb + j, a + nb + e, a + j, a + nb + e, a + e); } }
  const flip = V().crossVectors(ex, ey).dot(n) < 0; if (flip) for (let i = 0; i < I.length; i += 3) [I[i + 1], I[i + 2]] = [I[i + 2], I[i + 1]];
  const out = [tint(fromArrays(P, U, I), t)];
  if (rim) { const P2 = [], U2 = [], I2 = [], base = (1 + (K - 1) * nb); for (let j = 0; j <= nb; j++) { const i = base + j % nb; for (const d of [0, -(off + .004)]) { P2.push(P[i * 3] + n.x * d, P[i * 3 + 1] + n.y * d, P[i * 3 + 2] + n.z * d); U2.push(U[i * 2], U[i * 2 + 1]); } if (j < nb) I2.push(j * 2, j * 2 + 1, j * 2 + 3, j * 2, j * 2 + 3, j * 2 + 2); } out.push(tint(fromArrays(P2, U2, I2), Array.isArray(t) ? t.map(x => x * .8) : t * .8)); }
  if (rivets) { const e = shrink(q, inset); e.forEach((p, i) => { const b = e[(i + 1) % e.length], L = Math.hypot(b[0] - p[0], b[1] - p[1]), m = Math.max(1, Math.round(L / step)); for (let j = 0; j < m; j++) { const s = j / m, x = p[0] + (b[0] - p[0]) * s, y = p[1] + (b[1] - p[1]) * s; rivet(rivets, c.clone().addScaledVector(ex, x).addScaledVector(ey, y).addScaledVector(n, H(x, y, .93, 0) + .001), n, rr, rt); } }); }
  return out;
}

// ---- creased film: folds as intersecting tent profiles, fans running from the tie points, gathers along the hems
export function creases(w, h, seed, { n = 26, amp = .05, fans = 3, gather = 1, len = .7, wide = .16, fine = 1 } = {}) {
  const R = rng(seed * 104729 + 7), L = [], F = []; for (let i = 0; i < n; i++) { const a = R() < .6 ? Math.PI / 2 + (R() - .5) * 1.5 : R() * Math.PI; L.push([R() * w, R() * h, Math.cos(a), Math.sin(a), (.25 + R()) * len, (.3 + R()) * wide, (R() < .62 ? 1 : -1) * (.35 + R() * .65)]); }
  for (let i = 0; i < fans; i++) F.push([R() * w, R() < .5 ? R() * .2 * h : h * (1 - R() * .3), 5 + R() * 7, .3 + R() * .5, R() * 9]);
  return (x, y) => { let z = 0; for (const f of L) { const dx = x - f[0], dy = y - f[1], s = (dx * f[2] + dy * f[3]) / f[4]; if (s > 1 || s < -1) continue; const d = Math.abs(dx * f[3] - dy * f[2]) / f[5]; if (d < 1) z += f[6] * (1 - d) * (1 - s * s) * amp * (f[5] / wide); }
    for (const f of F) { const dx = x - f[0], dy = y - f[1], r = Math.hypot(dx, dy); if (r < f[3]) z += tri(Math.atan2(dy, dx) * f[2] / 1.57 + f[4]) * Math.min(r, .12) * .30 * (1 - r / f[3]) * (amp / .05); }
    if (gather) { const e = Math.max(1 - y / (.22 * h), 1 - (h - y) / (.16 * h), 0); if (e > 0) z += tri(x * 15 + vnoise(x * 5, y * 3, seed) * 2.4) * e * .016 * gather * (amp / .05); }
    return z + fine * amp * .22 * (Math.abs(vnoise(x * 7 + seed, y * 5, 3)) - .3); };
}
export function film(q, { ctr, cell = .034, amp = .05, off = 0, pin = .06, seed = 1, t = 1, field, ...o } = {}) { // quad a-b (bottom), c-d (top)
  const [a, b, c, d] = q, w = (a.distanceTo(b) + d.distanceTo(c)) / 2, h = (a.distanceTo(d) + b.distanceTo(c)) / 2, nx = Math.max(2, Math.ceil(w / cell)), ny = Math.max(2, Math.ceil(h / cell)), { n } = frame3(q, ctr), f = field || creases(w, h, seed, { amp, ...o });
  const P = [], U = [], I = []; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const u = i / nx, v = j / ny, A = (1 - u) * (1 - v), B = u * (1 - v), C = u * v, E = (1 - u) * v, x = u * w, y = v * h, e = Math.min(x, y, w - x, h - y), k = off + f(x, y) * (pin ? sm(-.02, pin, e) : 1); P.push(a.x * A + b.x * B + c.x * C + d.x * E + n.x * k, a.y * A + b.y * B + c.y * C + d.y * E + n.y * k, a.z * A + b.z * B + c.z * C + d.z * E + n.z * k); U.push(x + seed * .37, y + seed * .61); if (i < nx && j < ny) { const s = j * (nx + 1) + i; if ((i + j) % 2) I.push(s, s + 1, s + nx + 2, s, s + nx + 2, s + nx + 1); else I.push(s, s + 1, s + nx + 1, s + 1, s + nx + 2, s + nx + 1); } }
  const g = fromArrays(P, U, I); if (V(g.attributes.normal.getX(nx + 3), g.attributes.normal.getY(nx + 3), g.attributes.normal.getZ(nx + 3)).dot(n) < -.2) { const x = g.index.array; for (let i = 0; i < x.length; i += 3) { const s = x[i + 1]; x[i + 1] = x[i + 2]; x[i + 2] = s; } g.computeVertexNormals(); } return tint(g, t);
}
// wrapped strut: long wrinkles, twisted folds, cinched where it is taped
export function wrap(a, b, r1, r2 = r1, { amp = .12, bands = 0, seg = 18, cell = .035, seed = 1, t = 1, twist = 2, puff = 0, flat = 1 } = {}) {
  const d = b.clone().sub(a), L = d.length(), ny = Math.max(3, Math.round(L / cell)); d.normalize(); const x = V().crossVectors(Math.abs(d.y) > .9 ? V(1, 0, 0) : V(0, 1, 0), d).normalize(), y = V().crossVectors(d, x), R = rng(seed * 31337 + 5), F = []; for (let i = 0; i < 7; i++) F.push([R() * 6.283, (R() - .5) * twist, R() * 1.2 - .1, .15 + R() * .5, .25 + R() * .6, R() < .5 ? 1 : -.8]);
  const P = [], U = [], I = []; for (let j = 0; j <= ny; j++) { const v = j / ny, r0 = r1 + (r2 - r1) * v, cin = bands ? Math.pow(Math.abs(Math.sin(Math.PI * v * bands)), .4) : 1, pf = 1 + puff * Math.sin(Math.PI * v);
    for (let i = 0; i <= seg; i++) { const q = i / seg * 6.28319; let z = 0; for (const f of F) { const s = (v - f[2]) / f[3]; if (s < -1 || s > 1) continue; let e = q - f[0] - f[1] * v * L; e = Math.abs(((e + Math.PI) % 6.28319 + 6.28319) % 6.28319 - Math.PI) / f[4]; if (e < 1) z += f[5] * (1 - e) * (1 - s * s); } z += .5 * vnoise(Math.cos(q) * 1.7 + seed, v * L * 9, Math.sin(q) * 1.7); const r = r0 * pf * (1 + amp * z * cin) , c = Math.cos(q) * r, s = Math.sin(q) * r * flat; P.push(a.x + d.x * v * L + x.x * c + y.x * s, a.y + d.y * v * L + x.y * c + y.y * s, a.z + d.z * v * L + x.z * c + y.z * s); U.push(q * r0 + seed * .3, v * L); if (i < seg && j < ny) { const k = j * (seg + 1) + i; I.push(k, k + 1, k + seg + 2, k, k + seg + 2, k + seg + 1); } } }
  const g = fromArrays(P, U, I), N = g.attributes.normal; for (let j = 0; j <= ny; j++) { const k = j * (seg + 1), e = k + seg, m = V(N.getX(k) + N.getX(e), N.getY(k) + N.getY(e), N.getZ(k) + N.getZ(e)).normalize(); N.setXYZ(k, m.x, m.y, m.z); N.setXYZ(e, m.x, m.y, m.z); } return tint(g, t);
}
export function pipe(pts, r = .012, seg = 10, t = 1, k = 8, bend = .15) { const c = new THREE.CatmullRomCurve3(pts, false, bend < .3 ? 'catmullrom' : 'centripetal', bend); return tint(new THREE.TubeGeometry(c, Math.max(2, (pts.length - 1) * k), r, seg), t); }
// tape: narrow strip lying on a surface
export function tape(a, b, n, w = .025, off = .004, t = 1, seed = 1) { const d = b.clone().sub(a), L = d.length(), s = V().crossVectors(n, d).normalize().multiplyScalar(w / 2), k = Math.max(1, Math.round(L / .05)), P = [], U = [], I = []; for (let i = 0; i <= k; i++) { const p = lerp3(a, b, i / k), h = off + .003 * vnoise(i * .7 + seed, seed, 1), j = 1 + .25 * vnoise(i * .9, seed * 3, 2); for (const e of [-1, 1]) { P.push(p.x + s.x * e * j + n.x * h, p.y + s.y * e * j + n.y * h, p.z + s.z * e * j + n.z * h); U.push(e * w / 2 + seed, i / k * L); } if (i < k) I.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2); } const g = fromArrays(P, U, I); if (g.attributes.normal.getX(0) * n.x + g.attributes.normal.getY(0) * n.y + g.attributes.normal.getZ(0) * n.z < 0) { const x = g.index.array; for (let i = 0; i < x.length; i += 3) { const q = x[i + 1]; x[i + 1] = x[i + 2]; x[i + 2] = q; } g.computeVertexNormals(); } return tint(g, t); }
// corrugated sheet on a quad, ribs parallel to a-b
export function corrugated(q, ribs, depth, ctr, t = 1) { const [a, b, c, d] = q, { n } = frame3(q, ctr), P = [], U = [], I = [], prof = [[0, 0], [.18, 0], [.32, 1], [.68, 1], [.82, 0]]; let k = 0; const row = []; for (let r = 0; r < ribs; r++) for (const [u, h] of prof) row.push([(r + u) / ribs, h]); row.push([1, 0]);
  for (let i = 0; i < row.length - 1; i++) { for (const [v, h] of [row[i], row[i + 1]]) for (const [s, e] of [[a, d], [b, c]]) { const p = lerp3(s, e, v).addScaledVector(n, h * depth); P.push(p.x, p.y, p.z); U.push(s === a ? 0 : 1, v); } I.push(k, k + 1, k + 3, k, k + 3, k + 2); k += 4; } return tint(fromArrays(P, U, I), t); }
// strip of metal closing an edge between two plates, with light fastener dots
export function seam(list, rl, a, b, n, w = .022, t = 1, step = .075, off = .02) { list.push(tape(a, b, n, w, off, t, a.x * 7 + b.y)); rivetRow(rl, lerp3(a, b, .02).addScaledVector(n, off + .002), lerp3(a, b, .98).addScaledVector(n, off + .002), n, step, .0062, 1.3); }

// thruster bell with its turned ribs, axis along d
export function nozzle(p, d, s = 1) { const q = [[.024, 0], [.030, .012]]; for (let i = 0; i < 11; i++) { const v = i / 10, r = .032 + .041 * Math.pow(v, .85), y = .014 + v * .155; q.push([r, y], [r + .0028, y + .004], [r + .0028, y + .009], [r + .001, y + .0125]); } q.push([.0765, .184], [.074, .187], [.070, .184]); for (let i = 5; i >= 0; i--) q.push([.022 + .048 * Math.pow(i / 5, .8), .02 + .16 * i / 5]); q.push([0, .02]);
  const g = new THREE.LatheGeometry(q.map(v => new THREE.Vector2(v[0] * s, v[1] * s)), 18); const c = new Float32Array(g.attributes.position.count * 3), n = q.length; for (let i = 0; i < c.length / 3; i++) { const j = i % n, k = j > 48 ? .22 : j % 4 === 1 ? .55 : 1; c.fill(k, i * 3, i * 3 + 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d)); g.translate(p.x, p.y, p.z); return g; }

// ---- textures
export function skinTextures() {
  const R = rng(4711);
  const paint = canvasTex(1024, 1024, (c, w, h) => { // 1.4 m of anodised sheet: faint mottling, rolling marks, handling scuffs
    c.fillStyle = '#f4f2ee'; c.fillRect(0, 0, w, h); const wrapd = (x, y, r, f) => { for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) if (x + i * w > -r && x + i * w < w + r && y + j * h > -r && y + j * h < h + r) f(x + i * w, y + j * h); };
    for (let i = 0; i < 90; i++) { const x = R() * w, y = R() * h, r = 50 + R() * 170, k = R() < .5; wrapd(x, y, r, (x, y) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, k ? 'rgba(255,255,255,.05)' : 'rgba(110,104,96,.03)'); g.addColorStop(1, 'rgba(160,150,130,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); }); }
    for (let i = 0; i < 420; i++) { c.strokeStyle = R() < .5 ? `rgba(255,255,255,${.08 + R() * .22})` : `rgba(70,60,50,${.05 + R() * .13})`; c.lineWidth = .6 + R() * 1.2; const x = R() * w, y = R() * h, a = (R() - .5) * .5, l = 8 + R() * 90; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + l * .5, y + R() * 6 - 3, x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); }
    for (let i = 0; i < 700; i++) { c.fillStyle = `rgba(60,52,44,${R() * .22})`; const r = R() * 1.5 + .4; c.fillRect(R() * w, R() * h, r, r); }
  }); paint.wrapS = paint.wrapT = THREE.RepeatWrapping; paint.repeat.set(.72, .72);
  const cloth = canvasTex(1024, 1024, (c, w, h) => { // coated blanket: grey satin with wear along the wrinkles
    c.fillStyle = '#d8d8dc'; c.fillRect(0, 0, w, h); for (let i = 0; i < 500; i++) { const x = R() * w, y = R() * h, l = 20 + R() * 130, a = R() * 6.28; c.strokeStyle = R() < .5 ? `rgba(255,255,255,${.02 + R() * .05})` : `rgba(20,20,26,${.02 + R() * .07})`; c.lineWidth = 1 + R() * 5; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); }
  }); cloth.wrapS = cloth.wrapT = THREE.RepeatWrapping;
  return { paint, cloth };
}

// fold relief for film and blankets: straight creases of three sizes, tileable
export function foldMap(gen = [[30, .30, .11, .030], [110, .13, .040, .010], [330, .05, .016, .0036]], n = 512, aniso = 8) {
  const R = rng(99), H = new Float32Array(n * n); for (const [cnt, len, wid, amp] of gen) for (let i = 0; i < cnt; i++) { const cx = R() * n | 0, cy = R() * n | 0, a = R() * Math.PI, c = Math.cos(a), s = Math.sin(a), L = len * (.4 + R()) * n, w0 = .35 + R(), W = wid * w0 * n, A = amp * (R() < .5 ? -1 : 1) * (.4 + R()) * w0, ex = Math.ceil(Math.abs(c) * L + Math.abs(s) * W), ey = Math.ceil(Math.abs(s) * L + Math.abs(c) * W), k1 = R() * .7 + .3;
    for (let y = -ey; y <= ey; y++) { const yy = ((cy + y) % n + n) % n * n; for (let x = -ex; x <= ex; x++) { const u = (x * c + y * s) / L, w = (x * s - y * c) / W, v = w > 0 ? w : -w / k1; if (v >= 1 || u >= 1 || u <= -1) continue; H[yy + ((cx + x) % n + n) % n] += A * (1 - v) * (1 - u * u); } } }
  const px = new Uint8Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const q = y * n, a = (H[q + (x + n - 1) % n] - H[q + (x + 1) % n]) * n / 2, b = (H[(y + n - 1) % n * n + x] - H[(y + 1) % n * n + x]) * n / 2, l = 1 / Math.hypot(a, b, 1), i = (q + x) * 4; px[i] = (a * l * .5 + .5) * 255; px[i + 1] = (b * l * .5 + .5) * 255; px[i + 2] = (l * .5 + .5) * 255; px[i + 3] = 255; }
  const t = new THREE.DataTexture(px, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = aniso; t.needsUpdate = true; return t;
}
// Kapton is a stack of films: thickness, backing and what it mirrors vary from sheet to sheet
export function mottle(g, lo = [.42, .27, .20], hi = [1.22, 1.52, 1.65], f = 2.6) { const p = g.attributes.position, t = g.userData.tint || [1, 1, 1], c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = clamp(.5 + .75 * vnoise(x * f, y * f * .8, z * f) + .45 * vnoise(x * f * 3.1, y * f * 2 + 9, z * f * 3.1), 0, 1); for (let j = 0; j < 3; j++) c[i * 3 + j] = (lo[j] + (hi[j] - lo[j]) * k) * t[j]; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; }
