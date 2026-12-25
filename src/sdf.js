// Naive surface nets over a signed distance function; used for gloves and pressure suits.
import * as THREE from 'three';
import { drape, limbCoord } from './cloth.js';
import { baked } from './figures.js';
const st = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, bendIn = (a, j, b) => { const v = [0, 1, 2].map(i => (a[i] + b[i]) / 2 - j[i]), l = Math.hypot(...v); return v.map(q => q / l); };
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
export function cap(p, a, b, ra, rb = ra) { const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], x = p[0] - a[0], y = p[1] - a[1], z = p[2] - a[2]; const t = Math.min(1, Math.max(0, (x * bx + y * by + z * bz) / (bx * bx + by * by + bz * bz))); return Math.hypot(x - bx * t, y - by * t, z - bz * t) - (ra + (rb - ra) * t); }
export function rbx(p, c, h, r) { const x = Math.abs(p[0] - c[0]) - h[0] + r, y = Math.abs(p[1] - c[1]) - h[1] + r, z = Math.abs(p[2] - c[2]) - h[2] + r; return Math.hypot(Math.max(x, 0), Math.max(y, 0), Math.max(z, 0)) + Math.min(Math.max(x, y, z), 0) - r; }
export function mesh(f, lo, hi, cell, colorFn) {
  const n = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i]) / cell) + 1), [nx, ny, nz] = n, D = new Float32Array(nx * ny * nz), id = (i, j, k) => i + nx * (j + ny * k), p = [0, 0, 0];
  // coarse skip: only evaluate finely near the surface
  const B = 4, far = new Uint8Array(D.length);
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) { p[0] = lo[0] + (i + 1.5) * cell; p[1] = lo[1] + (j + 1.5) * cell; p[2] = lo[2] + (k + 1.5) * cell; const d = f(p), skip = Math.abs(d) > cell * 6;
    for (let c = k; c < Math.min(nz, k + B); c++) for (let b = j; b < Math.min(ny, j + B); b++) for (let a = i; a < Math.min(nx, i + B); a++) if (skip) D[id(a, b, c)] = d; else { p[0] = lo[0] + a * cell; p[1] = lo[1] + b * cell; p[2] = lo[2] + c * cell; D[id(a, b, c)] = f(p); } }
  const V = [], I = [], map = new Int32Array(D.length).fill(-1);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0; const d = []; for (let q = 0; q < 8; q++) { const v = D[id(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]; d.push(v); if (v < 0) m |= 1 << q; } if (m === 0 || m === 255) continue;
    let x = 0, y = 0, z = 0, c = 0; for (const [a, b] of E) if ((m >> a & 1) !== (m >> b & 1)) { const t = d[a] / (d[a] - d[b]); x += (a & 1) + ((b & 1) - (a & 1)) * t; y += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; c++; }
    map[id(i, j, k)] = V.length / 3; V.push(lo[0] + (i + x / c) * cell, lo[1] + (j + y / c) * cell, lo[2] + (k + z / c) * cell);
  }
  const quad = (a, b, c, d, fl) => fl ? I.push(a, c, b, a, d, c) : I.push(a, b, c, a, c, d);
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const s = D[id(i, j, k)] < 0;
    if (s !== D[id(i + 1, j, k)] < 0) quad(map[id(i, j - 1, k - 1)], map[id(i, j, k - 1)], map[id(i, j, k)], map[id(i, j - 1, k)], !s);
    if (s !== D[id(i, j + 1, k)] < 0) quad(map[id(i - 1, j, k - 1)], map[id(i - 1, j, k)], map[id(i, j, k)], map[id(i, j, k - 1)], !s);
    if (s !== D[id(i, j, k + 1)] < 0) quad(map[id(i - 1, j - 1, k)], map[id(i, j - 1, k)], map[id(i, j, k)], map[id(i - 1, j, k)], !s); }
  const g = new THREE.BufferGeometry(), N = new Float32Array(V.length), C = new Float32Array(V.length), UV = new Float32Array(V.length / 3 * 2), e = cell * .6;
  for (let i = 0; i < V.length; i += 3) { const [x, y, z] = [V[i], V[i + 1], V[i + 2]]; let a = f([x + e, y, z]) - f([x - e, y, z]), b = f([x, y + e, z]) - f([x, y - e, z]), c = f([x, y, z + e]) - f([x, y, z - e]); const l = Math.hypot(a, b, c) || 1; N[i] = a / l; N[i + 1] = b / l; N[i + 2] = c / l; const col = colorFn ? colorFn([x, y, z], [a / l, b / l, c / l]) : [1, 1, 1]; C.set(col, i); UV[i / 3 * 2] = (x + z) * 3.1; UV[i / 3 * 2 + 1] = (y + z * .4) * 3.1; }
  g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.BufferAttribute(UV, 2)); g.setIndex(I); return g;
}
const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];

const wr = (x, y, z) => Math.sin(x * 61 + Math.sin(y * 47) * 1.6) * Math.sin(y * 83 + z * 31) * Math.sin(z * 59 + x * 23);
// Gloved hand gripping a bar along y at the origin. side = +1 right hand.
function gloveGeometry_(side = 1, cell = .0032, curl = 1, eva = false, slv = 1) {
  const s = side, R = .030;
  const fingers = []; for (let i = 0; i < 4; i++) { const y = .036 - i * .0245, r = [.0125, .0132, .0128, .0112][i], pts = []; const len = [.95, 1.05, 1, .85][i];
    const base = [s * .046, y * 1.04, .012]; pts.push(base); const a0 = .15; for (let k = 1; k <= 3; k++) { const a = a0 + k * 1.02 * len * curl; pts.push([s * (Math.cos(a) * (R + r * .9)), y - k * .001, -Math.sin(a) * (R + r * .9) + .004]); } fingers.push([pts, r]); }
  const f = p => {
    let d = rbx([p[0] * s, p[1], p[2]], [.052, 0, .045], [.017, .050, .043], .016);
    for (const [q, r] of fingers) { let g = 9; for (let k = 0; k < 3; k++) g = smin(g, cap(p, q[k], q[k + 1], r * 1.05, r), .004); if (g < .02) for (let k = 1; k < 3; k++) { const A = q[k - 1], B = q[k + 1], ux = B[0] - A[0], uz = B[2] - A[2], l = Math.hypot(ux, uz), a = ((p[0] - q[k][0]) * ux + (p[2] - q[k][2]) * uz) / l; g += (eva ? .0010 : .0017) * (Math.cos(a * (eva ? 1010 : 900)) - 1) * Math.exp(-((a / .0085) ** 2)); } // convolutes at the finger joints
      d = smin(d, g, .008); }
    d = smin(d, Math.min(cap(p, [s * .044, .036, .055], [s * .018, .050, .022], .0165, .0145), cap(p, [s * .018, .050, .022], [s * -.010, .046, -.012 + .0], .0145, .0125)), .012);
    d = smin(d, cap(p, [s * .055, -.004, .080], [s * .075, -.02, .135], .034, .040), .02);
    // gauntlet with convolutes, then the metal wrist ring and sleeve
    const ax = [.075, -.02, .135], bx = [.075 + .055 * slv, -.02 - .065 * slv, .135 + .265 * slv]; const q = [p[0] * s, p[1], p[2]]; const t = ((q[0] - ax[0]) * (bx[0] - ax[0]) + (q[1] - ax[1]) * (bx[1] - ax[1]) + (q[2] - ax[2]) * (bx[2] - ax[2])) / ((bx[0] - ax[0]) ** 2 + (bx[1] - ax[1]) ** 2 + (bx[2] - ax[2]) ** 2);
    let sl = (eva ? cap(q, ax, bx, .048, .070) : cap(q, ax, bx, .046, .066)) + (eva ? .0010 * wr(p[0] * .3, p[1] * .3, p[2] * .42) - .0045 * Math.exp(-(((t - .035) / .018) ** 2)) + .0025 * Math.exp(-(((t - .085) / .012) ** 2)) : .0035 * Math.sin(t * 46 * slv) * Math.max(0, Math.min(1, t * 8))); d = smin(d, sl, .006);
    const qx = p[0] * s; if (qx > .05 && p[2] > .02 && p[2] < .06) d -= .0022 * st(.0085, .0070, Math.abs(p[2] - .040 - p[1] * .10)) * st(.050, .058, qx); // strap of the palm restraint
    if (!eva) { const e1 = Math.abs(qx - .034) , e2 = Math.abs(p[2] - .020); if (p[2] < .075 && qx < .06) d += .0011 * Math.exp(-((Math.max(qx - .034, 0) / .0016) ** 2 + (Math.min(qx - .034, 0) / .0012) ** 2)) * st(.012, .024, p[2]); if (qx > .045) for (const y of [.0235, -.001, -.0255]) d += .0014 * Math.exp(-(((p[1] - y) / .0022) ** 2)) * st(.062, .03, p[2]) * st(-.005, .012, p[2]); } return d + .0006 * wr(p[0], p[1], p[2]);
  };
  const col = (p, n) => { const q = p[2]; let m = eva ? .78 : 1; const strap = Math.abs(q - .040 - p[1] * .10) < .0078 && p[0] * s > .055; if (eva && q > .10) for (const h of [.010, .028]) m *= 1 - .36 * Math.min(1, Math.max(0, 1 - f([p[0] + n[0] * h, p[1] + n[1] * h, p[2] + n[2] * h]) / h)); const st = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }; const tip = (1 - st(eva ? .030 : .0325, eva ? .038 : .0355, p[0] * s)) * (1 - st(.016, .024, q)), cu = st(.101, .109, q); return [0, 1, 2].map(i => { const g = strap ? [.10, .10, .105][i] : (eva ? [.27, .235, .20] : [.40, .39, .37])[i] * (1 - tip) + (eva ? [.115, .130, .155] : [.050, .062, .080])[i] * tip; return (g * (1 - cu) + [.72, .71, .68][i] * cu) * m; }); };
  const G = mesh(f, side > 0 ? [-.06, -.18, -.07] : [-.21, -.18, -.07], side > 0 ? [.21, .10, .44] : [.06, .10, .44], cell, col), o = [.075, -.02, .135], e = [.075 + .055 * slv, -.02 - .065 * slv, .135 + .265 * slv], c = limbCoord(o, e, e.map((v, i) => 2 * v - o[i]), [-1, 0, 0], side);
  return drape(G, (x, y, z) => { const q = c(x * s, y, z); return [q[0], q[1] + (eva ? .33 : .1), eva ? st(.155, .215, z) : st(.12, .16, z), eva ? .72 : .5]; });
}
// A7L pressure suit, standing. opts: plss, arms pose. Origin at the soles, facing -z.
function suitGeometry_({ plss = true, pose = 'stand', helmet = true, arms = true, rcu = true, boots = true, slim = 1, cell = .014 } = {}) {
  const L = pose === 'stand' ? { el: [-.33, 1.12, -.06], wr: [-.30, .93, -.26], er: [.33, 1.12, -.06], wrr: [.30, .93, -.26] } : { el: [-.36, 1.16, -.10], wr: [-.24, 1.10, -.36], er: [.36, 1.16, -.10], wrr: [.24, 1.10, -.36] };
  const f = p => {
    const fold = (t, a, w) => (rcu ? 1 : 0) * a * Math.sin(t * w + Math.sin(p[0] * 21 + p[2] * 17) * 1.1);
    let d = cap(p, [0, 1.02, 0], [0, rcu ? 1.36 : 1.23, rcu ? -.01 : .03], .185, .185); d = smin(d, rbx(p, [0, rcu ? 1.20 : 1.12, 0], [.215, .25, .15], .11), .06); d += fold(p[1], .004, 70);
    for (const s of [-1, 1]) { const e = s < 0 ? L.el : L.er, w = s < 0 ? L.wr : L.wrr;
      let a = smin(cap(p, [s * .20, 1.40, 0], e, .098, .080), cap(p, e, w, .080, .062), .035); a += fold(p[1] * .8 - p[2] * .8, .0045, 88); if (arms) d = smin(d, a, .05);
      if (arms) d = smin(d, cap(p, w, [w[0] * .96, w[1] - .10, w[2] - .05], .044, .036), .02);
      let l = smin(cap(p, [s * .10, .95, 0], [s * .115, .52, -.02], .128 * slim, .100 * slim), cap(p, [s * .115, .52, -.02], [s * .12, .16, .01], .098 * slim, .086), .05 * slim); l += fold(p[1], .005, 62); d = smin(d, l, .05 * slim * slim);
      if (!boots) continue; const q = [p[0] - s * .12, p[1], p[2]], wz = .068 - .006 * Math.exp(-(((q[2] - .02) / .05) ** 2)); let b = smin(rbx(q, [0, .072, -.040], [wz, .058, .160], .05), cap(q, [0, .10, .02], [0, .24, .015], .082, .094), .035); b += .0035 * Math.sin(q[2] * 95 + Math.sin(q[0] * 40)) * (p[1] > .05 && p[1] < .14 ? 1 : 0); // overshoe: fabric upper, instep strap, thick ribbed silicone sole
      b = Math.min(b, rbx(q, [0, .016, -.040], [wz + .008, .017, .170], .014) + .0022 * (Math.sin(q[2] * 170) > 0 ? 1 : 0)); b = Math.min(b, Math.max(b - .006, Math.abs(q[2] + .035 - (p[1] - .1) * .3) - .016)); b = Math.min(b, Math.max(b - .007, Math.abs(p[1] - .232) - .012)); d = Math.min(d, b); }
    if (helmet) { d = smin(d, Math.hypot(p[0], (p[1] - 1.62) * .96, p[2] + .02) - .175, .03); }
    if (plss) { d = Math.min(d, rbx(p, [0, 1.24, .285], [.215, .33, .115], .045)); d = Math.min(d, rbx(p, [0, 1.655, .27], [.20, .075, .09], .03)); if (rcu) d = Math.min(d, rbx(p, [0, 1.19, -.225], [.13, .10, .055], .02)); if (rcu) for (const s of [-1, 1]) d = Math.min(d, cap(p, [s * .15, .98, .2], [s * .10, 1.12, -.2], .017), cap(p, [s * .22, 1.05, .1], [s * .10, 1.12, -.2], .017)); }
    return d + .0016 * wr(p[0] * .5, p[1] * .5, p[2] * .5) ;
  };
  const col = p => p[1] < .034 ? [.13, .16, .19] : Math.abs(p[1] - .232) < .013 ? [.34, .34, .33] : p[1] < .222 ? [.30, .30, .29] : (Math.abs(p[0]) > .2 && p[1] < 1.02 && p[2] < -.27 ? [.2, .22, .25] : [.80, .79, .755]);
  const g = mesh(f, [-.52, -.02, -.52], [.52, 1.84, .46], cell, col), lg = [-1, 1].map(s => limbCoord([s * .10, .95, 0], [s * .115, .52, -.02], [s * .12, .16, .01], [0, 0, 1], s, s > 0 ? .1 : .47));
  return drape(g, (x, y, z) => { if (z > .15 && plss) return [0, 0, 0, 0]; if (y < .92) { const c = lg[x < 0 ? 0 : 1](x, y, z); return [c[0], c[1], st(.25, .29, y) * st(.92, .84, y), .85]; } return [Math.atan2(x, z) / Math.PI, y * .9 + .1, st(.92, 1.0, y), .6]; });
}

// Pressure suit of the man in the right-hand station: folds follow each limb, creases and contact shadows go into the vertex colour.
const crease = (t, a, n, ph) => { const w = t * n + .30 * Math.sin(a * 2 + ph + t * 7) + .22 * Math.sin(a * 3 - ph * 2.3 + t * 17); const r = 1 - Math.abs(Math.sin(w * Math.PI)); return r * r * r * (.45 + .55 * Math.sin(a * 1.0 + ph * 1.7 + t * 9)); };
function limb(p, a, b, ra, rb, n, ph, amp) {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], L2 = bx * bx + by * by + bz * bz, x = p[0] - a[0], y = p[1] - a[1], z = p[2] - a[2], u = (x * bx + y * by + z * bz) / L2, t = Math.min(1, Math.max(0, u));
  const dx = x - bx * t, dy = y - by * t, dz = z - bz * t, L = Math.sqrt(L2), an = Math.atan2(dx * (by / L) - dy * (bx / L) + dz * .3, dz * (Math.abs(by) / L) + dy * .3 + dx * .1);
  return Math.hypot(dx, dy, dz) - (ra + (rb - ra) * t) + amp * crease(u, an, n, ph);
}
// gathers, armhole seam and creases on the crown of a shoulder; e: elbow, sh: shoulder centre
export const crown = (e, sh) => { const w = [0, 1, 2].map(i => sh[i] - e[i]), l = Math.hypot(...w); w.forEach((v, i) => { w[i] = v / l; }); const u = Math.abs(w[1]) > .8 ? [1, 0, 0] : [0, 1, 0], d = u[0] * w[0] + u[1] * w[1] + u[2] * w[2], a = u.map((v, i) => v - w[i] * d), al = Math.hypot(...a); a.forEach((v, i) => { a[i] = v / al; }); const b = [w[1] * a[2] - w[2] * a[1], w[2] * a[0] - w[0] * a[2], w[0] * a[1] - w[1] * a[0]];
  return p => { const q = [p[0] - sh[0], p[1] - sh[1], p[2] - sh[2]], z = q[0] * w[0] + q[1] * w[1] + q[2] * w[2]; if (z < -.09) return 0; const x = q[0] * a[0] + q[1] * a[1] + q[2] * a[2], y = q[0] * b[0] + q[1] * b[1] + q[2] * b[2], t = Math.atan2(y, x), G = (c, s) => Math.exp(-(((z - c) / s) ** 2));
    const n = Math.sin(x * 58 + 2.1 * Math.sin(y * 41 + 1) + z * 30), m = Math.sin(y * 47 + 1.8 * Math.sin(x * 37) - z * 46); return .0050 * Math.sin(t * 7 + 2 * Math.sin(t * 2 + 1)) * G(-.028, .040) * st(.02, .06, Math.hypot(x, y)) + .0042 * G(.012, .0055) + (.0015 * (1 - Math.abs(n)) ** 2 + .0012 * (1 - Math.abs(m)) ** 2) * st(.004, .030, z); }; };
export const FLY = { el: [-.385, 1.085, .115], er: [.385, 1.085, .115], gl: [-.30, 1.13, -.22], gr: [.30, 1.13, -.22] };
// gathered cloth over the shoulder and the seam of the armhole
const shf = (x, y, z) => { const a = Math.atan2(z - .015, y - 1.33), t = Math.min(1, Math.max(0, (x - .13) / .05)), w = x * 95 + 1.7 * Math.sin(a * 2.3 + 1) + .9 * Math.sin(a * 5.1); return .0042 * t * Math.sin(w) * (.6 + .4 * Math.sin(a * 3.1 + 2)) + .0022 * Math.sin(a * 17 + x * 40) * Math.sin(x * 60 + 1) - .0040 * Math.exp(-(((x - .150 - .012 * Math.sin(a * 1.5)) / .0075) ** 2)); };
function cabinSuit_(cell = .0105, arms = true) {
  const crw = [-1, 1].map(s => crown([s * .385, 1.085, .115], [s * .185, 1.375, .015])), f = p => {
    const an = Math.atan2(p[0], p[2]);
    let d = cap(p, [0, 1.02, .01], [0, 1.27, .02], .150, .165); d = smin(d, rbx(p, [0, 1.20, .01], [.180, .22, .125], .10), .06); d = smin(d, rbx(p, [0, 1.40, .01], [.155, .045, .10], .044), .07);
    
    for (const s of [-1, 1]) { const e = s < 0 ? FLY.el : FLY.er, g = s < 0 ? FLY.gl : FLY.gr, w = [g[0] + s * .080, g[1] - .026, g[2] + .165], sh = [s * .185, 1.375, .015];
      if (arms) { const up = cap(p, sh, e, .086, .072), lo = cap(p, e, w, .072, .054); d = smin(d, smin(up, lo, .022) + .6 * crw[s < 0 ? 0 : 1](p), .030); } else d = smin(d, cap(p, [s * .12, 1.375, .015], [s * .200, 1.352, .02], .085, .092) + shf(Math.abs(p[0]), p[1], p[2]), .04);
      const k = [s * .10, .54, -.09], a = [s * .112, .15, .0]; const th = cap(p, [s * .088, .95, .01], k, .114, .092), sn = cap(p, k, a, .090, .082); d = smin(d, smin(th, sn, .03), .035);
      d = Math.min(d, smin(rbx(p, [s * .115, .07, -.05], [.056, .068, .155], .045), cap(p, [s * .115, .10, .01], [s * .115, .22, .01], .078, .084), .03)); }
    if (!arms) d = Math.max(d, -Math.max(Math.hypot(p[0], p[2] + .005) - .118, 1.33 - p[1]));
    return d + .0012 * wr(p[0] * .5, p[1] * .5, p[2] * .5);
  };
  const col = (p, n) => { if (!arms && p[1] > 1.32 && Math.hypot(p[0], p[2] + .005) < .121) return p[1] < 1.34 ? [.012, .012, .014] : [.05, .05, .055]; let o = 0; for (const [h, w] of [[.02, .30], [.055, .30], [.13, .28]]) o += w * Math.min(1, Math.max(0, 1 - f([p[0] + n[0] * h, p[1] + n[1] * h, p[2] + n[2] * h]) / h)); const k = (1 - o) ** 1.5; const b = p[1] < .19 ? [.30, .31, .32] : [.70, .69, .655]; return [b[0] * k, b[1] * k * .995, b[2] * k * .98]; };
  const g = mesh(f, [-.52, -.02, -.34], [.52, 1.52, .26], cell, col), P = [-1, 1].map(s => { const e = s < 0 ? FLY.el : FLY.er, q = s < 0 ? FLY.gl : FLY.gr, w = [q[0] + s * .080, q[1] - .026, q[2] + .165], sh = [s * .185, 1.375, .015]; return { sh, e, w, c: limbCoord(sh, e, w, bendIn(sh, e, w), s, s > 0 ? 0 : .37), l: limbCoord([s * .088, .95, .01], [s * .10, .54, -.09], [s * .112, .15, 0], [0, 0, 1], s, s > 0 ? .1 : .47) }; });
  return drape(g, (x, y, z) => { const q = P[x < 0 ? 0 : 1], p = [x, y, z]; let k = 0; if (arms) { const a = Math.min(cap(p, q.sh, q.e, .086, .072), cap(p, q.e, q.w, .072, .054)), t = Math.min(rbx(p, [0, 1.20, .01], [.180, .24, .125], .10), cap(p, [0, 1.02, .01], [0, 1.27, .02], .150, .165)); k = st(-.02, .03, t - a); if (k > .5) { const c = q.c(x, y, z); return [c[0], c[1], st(.55, .95, k), .85]; } }
    const b = 1 - st(.05, .45, k); if (y < .90) { const c = q.l(x, y, z); return [c[0], c[1], b * st(.90, .84, y) * st(.19, .24, y), .85]; } return [Math.atan2(x, z) / Math.PI, y * .92 + .1, b * st(.90, .96, y) * st(1.44, 1.36, y), .8]; });
}
// Head in the soft communications cap: white crown strip, brown ear panels
const smax = (a, b, k) => -smin(-a, -b, k), ell = (p, c, r) => { const x = (p[0] - c[0]) / r[0], y = (p[1] - c[1]) / r[1], z = (p[2] - c[2]) / r[2], l = Math.hypot(x, y, z), m = Math.hypot(x / r[0], y / r[1], z / r[2]); return l < 1e-6 ? -Math.min(...r) : l * (l - 1) / m; };
const EYEP = [.0315, .008, -.0735];
// face and communications carrier of the second crewman: { skin, cap } geometries, face toward -z
function cabinHead_(cell = .0030) {
  const skull = p => { let d = ell(p, [0, .040, .012], [.077, .100, .099]); d = smin(d, rbx(p, [0, -.040, -.024], [.050 - .10 * Math.max(0, -.045 - p[1]), .058, .060], .036), .038); d = smin(d, ell(p, [0, -.086, -.071], [.024, .019, .0215]), .030); return smin(d, cap(p, [0, -.05, .030], [0, -.16, .042], .056, .062), .035); };
  const face = p => { const ax = Math.abs(p[0]), q = [ax, p[1], p[2]]; let d = skull(p);
    d = smin(d, ell(q, [.0415, -.0125, -.0545], [.0155, .0115, .0175]), .024); d = smin(d, cap(q, [.0475, .027, -.0560], [.0510, -.006, -.0520], .0065, .0070), .016); // cheek bones
    d = smin(d, ell(p, [0, -.040, -.074], [.027, .024, .0185]), .014); // upper jaw behind the lip
    d = smin(d, cap(q, [.004, .031, -.0835], [.040, .029, -.071], .0088, .0072), .013); // brow
    d = smax(d, -ell(q, [.0290, .009, -.092], [.0155, .0115, .013]), .011); // sockets
    d = smin(d, cap(p, [0, .018, -.086], [0, -.018, -.103], .0060, .0092), .012); d = smin(d, ell(q, [.0095, -.0215, -.094], [.0068, .0058, .0085]), .008); d = smax(d, -ell(q, [.0062, -.0268, -.0995], [.0030, .0024, .0042]), .003); // nose with nostrils
    d = smin(d, ell(q, [.0095, -.0484, -.0898], [.0180, .0040, .0054]), .007); d = smin(d, ell(p, [0, -.0572, -.0884], [.0205, .0046, .0055]), .007); d = smax(d, -(cap(q, [0, -.0535, -.0985], [.0215, -.0530, -.0965], .0011) + .0016 * st(.010, .0225, ax)), .0016); d = smin(d, ell(q, [.0335, -.070, -.044], [.0165, .019, .024]), .020); d = smin(d, ell(q, [.0400, -.0400, -.0380], [.0150, .0200, .0230]), .024); d = smin(d, ell(q, [.0265, -.0540, -.0800], [.0100, .0120, .0090]), .009); // lips, jaw, corners of the mouth
    d = smin(d, smax(ell(q, EYEP, [.0156, .0143, .0147]), -ell(q, [.0315, .0060, -.0885], [.0126, .0037, .0110]), .002), .0065); // lids
    d -= .00045 * Math.sin((p[1] + .006 * Math.sin(p[0] * 60)) * 760) * Math.exp(-(((p[1] - .057) / .012) ** 2 + (p[0] / .034) ** 2)); d += .0009 * Math.exp(-(((ax - .026 + (p[1] + .03) * .25) / .007) ** 2 + ((p[1] + .036) / .016) ** 2)); return d; };
  const edge = p => { const y = p[1]; return p[2] - (-.052 + .042 * Math.max(0, -(y - .055)) / .1 - 1.05 * Math.max(0, y - .052)); }; // cap covers where edge > 0
  const cp = p => { const ax = Math.abs(p[0]); let d = skull(p) - .0072; d = smin(d, ell([ax, p[1], p[2]], [.078, -.004, .010], [.022, .037, .033]) , .012); { const e = Math.hypot((p[1] + .004) / .038, (p[2] - .010) / .034);  }; d += .0022 * Math.sin(p[1] * 58 + p[2] * 31 + 1.4 * Math.sin(p[2] * 44)) * Math.exp(-(((p[1] + .075) / .04) ** 2)) + .0015 * Math.sin(p[1] * 120 - p[2] * 70 + 2) * st(.02, .06, ax); d -= .0022 * Math.exp(-(((edge(p) - .004) / .0032) ** 2)); d = smax(d, -edge(p), .004); d = smax(d, p[1] * -1 - .125, .006); const sm = Math.abs(ax - .030); return d + .0009 * Math.exp(-(sm * sm) / .000009); };
  const ao = (g, p, n) => { let o = 0; for (const h of [.008, .022, .05]) o += .24 * Math.min(1, Math.max(0, 1 - g([p[0] + n[0] * h, p[1] + n[1] * h, p[2] + n[2] * h]) / h)); return 1 - o; }; const both = p => Math.min(face(p), cp(p)), n1 = (x, y, z) => Math.sin(x * 420 + Math.sin(y * 310)) * Math.sin(y * 390 + z * 280);
  const skin = (p, n) => { const [x, y, z] = p, ax = Math.abs(x), k = Math.max(ao(both, p, n), Math.abs(y + .053) < .008 && z < -.08 ? .74 : 0), g = (cx, cy, cz, r) => Math.exp(-((ax - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2) / (r * r)); let c = [.530, .285, .205]; const red = .5 * g(0, .055, -.085, .030) + .75 * g(.044, -.022, -.078, .020) + .6 * g(0, -.018, -.106, .013), beard = Math.min(1, Math.max(0, (-.030 - y) / .02)) * (z < -.01 ? .30 : 0); c = [c[0] * (1 + .05 * red), c[1] * (1 - .16 * red), c[2] * (1 - .20 * red)].map((v, i) => v * (1 - beard * [.42, .32, .20][i])); if (y < -.044 && y > -.0625 && z < -.084) { const m = st(.0245, .017, ax) * st(-.0625, -.060, y) * st(-.044, -.046, y); c = c.map((v, i) => v + ([.440, .208, .160][i] - v) * m); } { const u = (ax - .033) / .021, w = Math.max(0, 1 - (u * u + ((y - .0305 + .10 * Math.max(0, ax - .036)) / .0052) ** 2)) * (z < -.05 ? 1 : 0); c = c.map(v => v * (1 - .42 * w)); } if (Math.abs(((ax - .0315) / .0140) ** 2 + ((y - .0085) / .0058) ** 2 - 1) < .28 && z < -.078) c = c.map(v => v * .86); if (Math.abs(ax - .0315) < .0135 && Math.abs(y - .0115 + ((ax - .0315) / .0135) ** 2 * .0035) < .0013 && z < -.074) c = c.map(v => v * .8); const mo = Math.sin(x * 97 + 2 * Math.sin(y * 71)) * Math.sin(y * 83 + z * 57 + 1.3 * Math.sin(x * 53)); c = [c[0] * (1 + .03 * mo), c[1] * (1 - .05 * mo), c[2] * (1 - .06 * mo)]; const t = 1 + .055 * n1(x, y, z); return c.map(v => v * k * t); };
  const cloth = (p, n) => { const ax = Math.abs(p[0]), k = ao(both, p, n), e = Math.hypot((p[1] + .004) / .038, (p[2] - .010) / .034), kw = st(.0318, .0282, ax), w = [.034 + .626 * kw, .025 + .630 * kw, .022 + .598 * kw], sm = (Math.abs(p[1] + .062) < .0012 && ax > .03 ? .5 : 1); return w.map(v => v * sm * k * (Math.abs(ax - .030) < .0016 ? .6 : 1)); };
  // eyebrows: single hairs lying on the skin
  const bw = [], rn = i => { const q = Math.sin(i * 127.1 + 11) * 43758.5; return q - Math.floor(q); }, zAt = (x, y) => { let z = -.125; for (let k = 0; k < 40; k++) { const d = face([x, y, z]); if (d < .00008) break; z += d * .8; } return z; };
  for (const s of [-1, 1]) for (let i = 0; i < 330; i++) { const u = rn(i + s * 7), v = (rn(i + 500) + rn(i + 900)) - 1, ht = .0058 * Math.min(1, .62 + u * 3) * (1 - .45 * st(.45, 1, u)), x = .0135 + .040 * u, yc = .0276 + .0050 * Math.sin(Math.min(1, u / .70) * 1.57) - .0036 * st(.62, 1, u), y = yc + v * ht, a = 1.15 - 1.25 * st(0, .35, u) - .35 * st(.5, 1, u) - v * .5 + (rn(i + 77) - .5) * .5, l = .0050 + .0032 * rn(i + 33), w = .00017;
    let px = x, py = y; const pts = []; for (let k = 0; k <= 3; k++) { const t = k / 3; px = x + Math.cos(a - .5 * t) * l * t; py = y + Math.sin(a - .5 * t) * l * t; pts.push([px * s, py, zAt(px, py) - .0002 - .0011 * t * (1 - .45 * t)]); }
    const nx = -Math.sin(a) * s, ny = Math.cos(a); for (let k = 0; k < 3; k++) { const p = pts[k], q = pts[k + 1], wa = w * (1 - k / 3.3), wb = w * (1 - (k + 1) / 3.3), A = [p[0] - nx * wa, p[1] - ny * wa, p[2]], B = [p[0] + nx * wa, p[1] + ny * wa, p[2]], C = [q[0] + nx * wb, q[1] + ny * wb, q[2]], D = [q[0] - nx * wb, q[1] - ny * wb, q[2]]; if ((B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]) < 0) bw.push(...A, ...B, ...C, ...A, ...C, ...D); else bw.push(...A, ...C, ...B, ...A, ...D, ...C); /* front faces outward, or half of the hairs would turn black */ } }
  // a little hair under the edge of the cap, combed to the side and lying on the forehead
  const hr = []; for (let i = 0; i < 420; i++) { const x0 = (rn(i + 2100) - .5) * .076, y0 = .0815 - x0 * x0 * 5, l = .0065 + .0065 * rn(i + 2600) * (.6 + .4 * Math.sin(x0 * 190 + 1)), dx = .0045 + .0055 * rn(i + 3100), w = .00026, pts = [];
    for (let k = 0; k <= 4; k++) { const t = k / 4, x = x0 + dx * t * t, y = y0 - l * t; pts.push([x, y, zAt(Math.abs(x), y) - .0006 - .0012 * Math.sin(t * 2.6) * rn(i + 3600)]); }
    for (let k = 0; k < 4; k++) { const p = pts[k], q = pts[k + 1], a = w * (1 - k / 4.3), b = w * (1 - (k + 1) / 4.3); hr.push(p[0] - a, p[1], p[2], p[0] + a, p[1], p[2], q[0] + b, q[1], q[2], p[0] - a, p[1], p[2], q[0] + b, q[1], q[2], q[0] - b, q[1], q[2]); } }
  return { hair: new Float32Array(hr), brow: new Float32Array(bw), skin: mesh(face, [-.10, -.17, -.13], [.10, .115, .06], cell * .66, skin), cap: drape(mesh(cp, [-.115, -.145, -.10], [.115, .165, .135], cell * 1.15, cloth), (x, y, z) => [Math.atan2(x, z) / Math.PI, y * 3.0 + .2, st(.004, .016, edge([x, y, z])) * (.30 + .70 * st(.034, .055, Math.abs(x))), .42]) };
}
const capEdge = y => y > .045 ? -.062 - (.105 - y) * -.35 * 0 - Math.max(0, y - .07) * 1.2 : y > -.05 ? -.045 : -.045 + (-.05 - y) * .45;
// the commander's own arm: wrist, elbow, shoulder
function sleeveGeometry_(w, e, sh, cell = .0072) {
  const top = p => { const x = p[0] - sh[0], y = p[1] - sh[1], z = p[2] - sh[2], t = Math.exp(-(x * x + y * y + z * z) / .012), a = x * 62 + 1.5 * Math.sin(z * 31 + 1) + .8 * Math.sin(z * 67 + y * 20); return t * (.0052 * Math.sin(a) + .0026 * Math.sin(z * 88 + 2 * Math.sin(x * 40) + 2)); };
  const cr = crown(e, sh), ud = [0, 1, 2].map(i => sh[i] - e[i]), ul = Math.hypot(...ud), seam = p => { const q = [0, 1, 2].map(i => p[i] - e[i]), t = (q[0] * ud[0] + q[1] * ud[1] + q[2] * ud[2]) / ul, r = [0, 1, 2].map(i => q[i] - ud[i] / ul * t), a = Math.atan2(r[1], r[0] + .4 * r[2]), v = t - ul + .030 + .006 * Math.sin(a * 2); return -.0052 * Math.exp(-((v / .0042) ** 2)) - .0035 * Math.exp(-(((v - .013) / .005) ** 2)) + .0022 * Math.sin(a * 9 + 1.8 * Math.sin(a * 3)) * Math.exp(-(((v - .040) / .034) ** 2)) + .0018 * Math.sin(a * 7 + 2 * Math.sin(a * 2 + 1) + v * 20) * Math.exp(-(((v + .040) / .034) ** 2)); }, f = p => Math.max(.128 - Math.hypot(p[0] + .60, p[2] - .19), smin(cap(p, w, e, .050, .068), cap(p, e, sh, .066, .060), .022) + top(p) + cr(p) * .42 + seam(p) + .0011 * wr(p[0] * .5, p[1] * .5, p[2] * .5)), P = [w, e, sh], lo = [0, 1, 2].map(i => Math.min(...P.map(q => q[i])) - .11), hi = [0, 1, 2].map(i => Math.max(...P.map(q => q[i])) + .11);
  const c = limbCoord(sh, e, w, bendIn(sh, e, w), w[0] > e[0] ? 1 : -1, w[0] > e[0] ? 0 : .37), wl = Math.hypot(w[0] - e[0], w[1] - e[1], w[2] - e[2]);
  return drape(mesh(f, lo, hi, cell, (p, n) => { let o = 0; for (const [h, k] of [[.018, .34], [.05, .30]]) o += k * Math.min(1, Math.max(0, 1 - f([p[0] + n[0] * h, p[1] + n[1] * h, p[2] + n[2] * h]) / h)); return [.70, .69, .655].map(v => v * (1 - o) ** 1.4); }), (x, y, z) => { const q = c(x, y, z), d = Math.hypot(x - w[0], y - w[1], z - w[2]); const s0 = .40 + (w[0] > e[0] ? 0 : .37) - Math.hypot(sh[0] - e[0], sh[1] - e[1], sh[2] - e[2]); return q[1] < s0 - .040 ? [(z - sh[2]) * .75 + .1, .22 + (x - sh[0]) * .55, st(s0 - .040, s0 - .056, q[1]), .42] : [q[0], q[1], st(.01, .06, d) * st(s0 - .044, s0 + .012, q[1]), .85]; });
}
// upper arm of the walking suit along +z, elbow at the origin, shoulder at z = .34
const upperArm_ = (cell = .0065) => { const c = limbCoord([0, 0, .34], [0, 0, 0], [0, 0, -.2], [0, -1, 0]), f = p => { const a = Math.atan2(p[1], p[0]), z = p[2], b = Math.hypot(p[0], p[1]), G = (c, w) => Math.exp(-(((z - c) / w) ** 2)); return cap(p, [0, 0, 0], [0, 0, .34], .068, .084) + .0011 * wr(p[0] * .5, p[1] * .5, p[2] * .5) + .0034 * Math.sin(a * 8 + 2.2 * Math.sin(a * 2 + 1)) * G(.325, .034) * st(.02, .06, b) + .0040 * G(.366, .0055) + .0032 * Math.sin(p[0] * 62 + 1.7 * Math.sin(p[1] * 47) + 1) * st(.36, .40, z) - .0022 * Math.exp(-((p[0] / .020) ** 4)) * st(.30, .33, z); }; return drape(mesh(f, [-.12, -.12, -.10], [.12, .12, .46], .0045, (p, n) => { let o = 0; for (const h of [.008, .024, .05]) o += .27 * Math.min(1, Math.max(0, 1 - f([p[0] + n[0] * h, p[1] + n[1] * h, p[2] + n[2] * h]) / h)); return [.432, .426, .408].map(v => v * (1.08 - o) ** 1.35); }), (x, y, z) => { const q = c(x, y, z); return [q[0], q[1], st(-.07, 0, z), 1]; }); };

export const gloveGeometry = baked('glove', gloveGeometry_), suitGeometry = baked('suit', suitGeometry_), cabinSuit = baked('cabinSuit', cabinSuit_), cabinHead = baked('head', cabinHead_), sleeveGeometry = baked('sleeve', sleeveGeometry_), upperArm = baked('upperArm', upperArm_);
