// Simulates a cloth tube that is too long for the limb inside it and bakes the folds: node tools/clothsim.mjs <out.bin> [preview.pgm]
// Position based dynamics on three grids, coarse to fine. The tube is periodic in both directions; the joint (elbow, knee) sits in the middle, its inner side at angle 0.
import { writeFileSync } from 'node:fs';
const R = .085, L = .80, TAU = Math.PI * 2, exp = Math.exp; let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
// smooth random field, periodic in angle and length: nu x nv lobes
const SD = +(process.env.SEED ?? 1), H1 = (a, b, k) => { const v = Math.sin(a * 127.1 + b * 311.7 + k * 74.7 + SD * 19.19) * 43758.5453; return v - Math.floor(v); };
const field = (th, s, n, m, k) => { const a = ((th / TAU) % 1 + 1) % 1 * n, b = ((s / L) % 1 + 1) % 1 * m, i = Math.floor(a), j = Math.floor(b), q = x => x * x * (3 - 2 * x), f = q(a - i), g = q(b - j), v = (x, y) => H1(x % n, y % m, k); return ((v(i, j) * (1 - f) + v(i + 1, j) * f) * (1 - g) + (v(i, j + 1) * (1 - f) + v(i + 1, j + 1) * f) * g) * 2 - 1; };
const E0 = +(process.env.E0 ?? .10), EV = +(process.env.EV ?? .09), FR = +(process.env.FR ?? .85);
const extra = (th, s) => { const j = exp(-(((s / L - .5) / .13) ** 2)), k = exp(-(((s / L - .5) / .07) ** 2)); return Math.max(-.01, E0 + EV * field(th, s, 3, 5, 1) + EV * .7 * field(th, s, 5, 11, 2) + .05 * j + .13 * k * (.5 + .5 * Math.cos(th))); };
const hoop = +(process.env.HOOP ?? 1.02), PULL = +(process.env.PULL ?? .00002), BK = +(process.env.BK ?? 1.5), SOFT = +(process.env.SOFT ?? .10); let P = null, pu = 0, pv = 0;
function level(nu, nv, iters, bendK) {
  const N = nu * nv, X = new Float64Array(N * 3), V = new Float64Array(N * 3), id = (i, j) => (i % nu + nu) % nu + nu * ((j % nv + nv) % nv);
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const o = id(i, j) * 3, th = i / nu * TAU, s = j / nv * L;
    if (!P) { const r = R * 1.03 + .006 * field(th, s, 4, 9, 5) + .005 * field(th, s, 7, 17, 6) + .003 * field(th, s, 11, 29, 7) + .001 * rnd(); X[o] = Math.cos(th) * r; X[o + 1] = s; X[o + 2] = Math.sin(th) * r; }
    else { const a = i / nu * pu, b = j / nv * pv, i0 = Math.floor(a), j0 = Math.floor(b), f = a - i0, g = b - j0; for (let c = 0; c < 3; c++) { const q = (ii, jj) => P[((ii % pu) + pu * (jj % pv)) * 3 + c] + (c === 1 && jj >= pv ? L : 0); X[o + c] = (q(i0, j0) * (1 - f) + q(i0 + 1, j0) * f) * (1 - g) + (q(i0, j0 + 1) * (1 - f) + q(i0 + 1, j0 + 1) * f) * g; } } }
  // edges: a, b, rest, stiffness, wrap of b in s
  const A = [], B = [], D = [], K = [], W = []; const hu = TAU * R * hoop / nu, hv = L / nv, ed = (i, j, di, dj, k, only) => { const th = (i + di / 2) / nu * TAU, s = (j + dj / 2) / nv * L, e = 1 + extra(th, s); A.push(id(i, j)); B.push(id(i + di, j + dj)); D.push(Math.hypot(di * hu * (1 + .06 * field(th, s, 4, 7, 3)), dj * hv * e)); K.push(only ? -k : k); W.push(j + dj >= nv ? L : j + dj < 0 ? -L : 0); };
  const sets = [[1, 0, .9], [0, 1, .9], [1, 1, .22], [1, -1, .22], [2, 0, bendK], [0, 2, bendK], [2, 2, bendK * .4], [2, -2, bendK * .4], [4, 0, bendK * .6], [0, 4, bendK * .6], [4, 4, bendK * .3], [4, -4, bendK * .3], [7, 0, bendK * .4], [0, 7, bendK * .4]];
  for (const [di, dj, k] of sets) for (let c = 0; c < 2; c++) for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) if (((di ? Math.floor(i / di) : Math.floor(j / Math.abs(dj))) & 1) === c) ed(i, j, di, dj, k);
  const M = A.length, a3 = Int32Array.from(A, v => v * 3), b3 = Int32Array.from(B, v => v * 3), d0 = Float64Array.from(D), kk = Float64Array.from(K), ww = Float64Array.from(W);
  for (let it = 0; it < iters; it++) {
    const t = it / iters, damp = .90 - .25 * t;
    for (let i = 0; i < N * 3; i += 3) { for (let c = 0; c < 3; c++) { V[i + c] *= damp; } const r = Math.hypot(X[i], X[i + 2]), pull = PULL * (nu / 96) ** -1; V[i] -= X[i] / r * pull; V[i + 2] -= X[i + 2] / r * pull; V[i] -= pull * .5; }
    const X0 = Float64Array.from(X); for (let i = 0; i < N * 3; i++) X[i] += V[i];
    for (let e = 0; e < M; e++) { const a = a3[e], b = b3[e]; let x = X[b] - X[a], y = X[b + 1] + ww[e] - X[a + 1], z = X[b + 2] - X[a + 2]; const l = Math.sqrt(x * x + y * y + z * z) || 1e-9, m = (l - d0[e]) / l * .5 * kk[e]; x *= m; y *= m; z *= m; X[a] += x; X[a + 1] += y; X[a + 2] += z; X[b] -= x; X[b + 1] -= y; X[b + 2] -= z; }
    for (let i = 0; i < N * 3; i += 3) { const r = Math.hypot(X[i], X[i + 2]), hi = R + .034; if (r < R) { const k = (r + (R - r) * SOFT) / r; X[i] *= k; X[i + 2] *= k; for (let c = 0; c < 3; c++) X[i + c] = X0[i + c] + (X[i + c] - X0[i + c]) * FR; } else if (r > hi) { const k = hi / r; X[i] *= k; X[i + 2] *= k; } }
    for (let i = 0; i < N * 3; i++) V[i] = X[i] - X0[i];
  }
  P = X; pu = nu; pv = nv;
}
let t0 = Date.now(); for (const [u, v, n, k] of [[64, 96, +(process.env.C0 ?? 80), .10], [128, 192, 160, .16], [224, 336, 160, .22], [320, 480, +(process.env.FIN ?? 140), .20]]) { level(u, v, n, k * BK); console.log(u, v, ((Date.now() - t0) / 1000).toFixed(1) + ' s'); }
// highest layer over angle and length
const W = 512, H = 640, Z = new Float32Array(W * H); const at = (i, j) => { const o = ((i % pu) + pu * (j % pv)) * 3; let th = Math.atan2(P[o + 2], P[o]) / TAU; return [th, P[o + 1] / L + (j >= pv ? 1 : 0), Math.hypot(P[o], P[o + 2]) - R + .012]; };
const tri = (a, b, c) => { const x0 = Math.floor(Math.min(a[0], b[0], c[0])), x1 = Math.ceil(Math.max(a[0], b[0], c[0])), y0 = Math.floor(Math.min(a[1], b[1], c[1])), y1 = Math.ceil(Math.max(a[1], b[1], c[1])), D = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]); if (Math.abs(D) < 1e-9) return; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const u = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / D, v = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / D, w = 1 - u - v; if (u < -.001 || v < -.001 || w < -.001) continue; const o = ((x % W) + W) % W + W * (((y % H) + H) % H), h = u * a[2] + v * b[2] + w * c[2]; if (h > Z[o]) Z[o] = h; } };
for (let j = 0; j < pv; j++) for (let i = 0; i < pu; i++) { const q = [at(i, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1)], r = q[0][0]; for (const v of q) { while (v[0] - r > .5) v[0]--; while (v[0] - r < -.5) v[0]++; v[0] *= W; v[1] *= H; } tri(q[0], q[1], q[2]); tri(q[1], q[3], q[2]); }
let mx = 0, av = 0; for (const h of Z) { mx = Math.max(mx, h); av += h; } console.log('max', (mx * 1000).toFixed(1), 'mean', (av / Z.length * 1000).toFixed(1), 'mm');
const out = new Uint16Array(W * H); for (let i = 0; i < out.length; i++) out[i] = Math.min(65535, Z[i] / .036 * 65535); writeFileSync(process.argv[2], Buffer.from(out.buffer));
if (process.argv[3]) { const b = Buffer.alloc(W * H * 2); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const z = (a, c) => Z[(a + W) % W + W * ((c + H) % H)], gx = (z(x + 1, y) - z(x - 1, y)) / .0021, gy = (z(x, y + 1) - z(x, y - 1)) / .0025, l = Math.sqrt(1 + gx * gx + gy * gy); b[y * W * 2 + x] = 255 * Math.max(0, (.55 + gx * .5 - gy * .65) / l / 1.02); b[y * W * 2 + W + x] = Z[y * W + x] / .036 * 255; } writeFileSync(process.argv[3], Buffer.concat([Buffer.from(`P5 ${W * 2} ${H} 255\n`), b])); }
