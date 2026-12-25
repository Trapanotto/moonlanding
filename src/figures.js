// Suits, gloves and heads are surfaces of distance functions that take seconds to extract.
// tools/figures.mjs does that once; figures.bin holds the result (8 to 14 bit per component, differences, gzip). Without it they are computed here.
import * as THREE from 'three';
import url from './figures.bin?url';
const BAKE = /[?&]bake\b/.test(location.search), store = new Map(); let D = null;
export const loadFigures = async () => {
  if (BAKE || typeof DecompressionStream === 'undefined') return;
  try { const b = await new Response((await fetch(url)).body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), n = new Uint32Array(b, 0, 1)[0]; D = { b, head: JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), at: 4 + n }; } catch (e) { console.warn('figures', e.message); }
};
// the same byte streams as in pack(): low bytes, then high bytes of the differences
const arr = ([n, k, lo, step, at, kind]) => {
  const out = kind ? new Uint32Array(n * k) : new Float32Array(n * k), B = new Uint8Array(D.b, D.at + at), N = n * k, wide = kind === 2;
  for (let c = 0; c < k; c++) { let v = 0; for (let i = 0; i < n; i++) { const j = c * n + i; v = v + (B[j] | B[N + j] << 8 | (wide ? B[2 * N + j] << 16 : 0)) & (wide ? 0xffffff : 0xffff); out[i * k + c] = kind ? v : lo[c] + v * step[c]; } }
  return out;
};
const geo = e => { const g = new THREE.BufferGeometry(); for (const [name, a] of Object.entries(e.a)) g.setAttribute(name, new THREE.BufferAttribute(arr(a), a[1])); if (!e.a.uv) { const p = g.attributes.position.array, u = new Float32Array(p.length / 3 * 2); for (let i = 0, j = 0; i < p.length; i += 3) { u[j++] = (p[i] + p[i + 2]) * 3.1; u[j++] = (p[i + 1] + p[i + 2] * .4) * 3.1; } g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); } if (e.i) g.setIndex(new THREE.BufferAttribute(arr(e.i), 1)); return g; };
const open = e => e.t === 'g' ? geo(e) : e.t === 'f' ? arr(e.v) : Object.fromEntries(Object.entries(e.o).map(([k, v]) => [k, open(v)]));
export const baked = (name, fn) => (...args) => { const key = name + JSON.stringify(args), e = D?.head[key]; if (e) return open(e); const r = fn(...args); if (BAKE) store.set(key, r); return r; };
if (BAKE) window.packFigures = () => {
  const parts = []; let at = 0;
  const BITS = { position: 14, normal: 9, color: 8, uv: 12 };
  const put = (a, k, kind = 0, bits = 14) => { const n = a.length / k, N = a.length, wide = kind === 2, lo = [], step = [], out = new Uint8Array(N * (wide ? 3 : 2)); for (let c = 0; c < k; c++) { let l = 1 / 0, h = -1 / 0; if (!kind) for (let i = c; i < N; i += k) { l = Math.min(l, a[i]); h = Math.max(h, a[i]); } const s = kind ? 1 : (h - l) / (2 ** bits - 1) || 1; lo.push(kind ? 0 : l); step.push(s); let p = 0; for (let i = 0; i < n; i++) { const v = kind ? a[i * k + c] : Math.round((a[i * k + c] - l) / s), d = v - p, j = c * n + i; p = v; out[j] = d & 255; out[N + j] = d >> 8 & 255; if (wide) out[2 * N + j] = d >> 16 & 255; } } const r = [n, k, lo, step, at, kind]; parts.push(out); at += out.length; return r; };
  const plain = (p, u) => { for (let i = 0, j = 0; i < p.length; i += 3, j += 2) if (Math.abs(u[j] - (p[i] + p[i + 2]) * 3.1) + Math.abs(u[j + 1] - (p[i + 1] + p[i + 2] * .4) * 3.1) > 1e-4) return false; return true; }; // as mesh() in sdf.js lays them out
  const pack = v => v.isBufferGeometry ? { t: 'g', a: Object.fromEntries(Object.entries(v.attributes).filter(([n, a]) => n !== 'uv' || !plain(v.attributes.position.array, a.array)).map(([n, a]) => [n, put(a.array, a.itemSize, 0, BITS[n] || 11)])), i: v.index && put(v.index.array, 1, v.attributes.position.count > 65535 ? 2 : 1) } : ArrayBuffer.isView(v) ? { t: 'f', v: put(v, v.length % 3 ? 1 : 3) } : { o: Object.fromEntries(Object.entries(v).map(([k, w]) => [k, pack(w)])) };
  const head = {}; for (const [k, v] of store) head[k] = pack(v); let j = JSON.stringify(head); while ((4 + new TextEncoder().encode(j).length) % 4) j += ' '; const h = new TextEncoder().encode(j), b = new Uint8Array(4 + h.length + at); new Uint32Array(b.buffer, 0, 1)[0] = h.length; b.set(h, 4); let o = 4 + h.length; for (const p of parts) { b.set(p, o); o += p.length; }
  let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode.apply(null, b.subarray(i, i + 32768)); return btoa(s);
};
