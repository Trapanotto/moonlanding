// Arcade effects: ballistic dust, engine plume, glowing gates, marks that follow the ground, tyre tracks, trails.
import * as THREE from 'three';
import { G_MOON } from '../env.js';
import { TERRAIN_SAMPLE } from '../terrain.js';
import { LOCAL_SHADOW } from '../regolith.js';
import { V, merge } from '../geo.js';
export class Grains {
  constructor(W, n = 2600) {
    this.n = n; this.i = 0; this.on = 0; this.p = new Float32Array(n * 3).fill(-1e4); this.v = new Float32Array(n * 3); this.s = new Float32Array(n * 2); this.g = new Float32Array(n);
    const g = this.geo = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aS', new THREE.BufferAttribute(this.s, 2).setUsage(THREE.DynamicDrawUsage));
    this.m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uH: { value: 900 } }, vertexShader: 'attribute vec2 aS; varying float s,a; uniform float uH; void main(){ vec4 m=modelViewMatrix*vec4(position,1.); s=fract(aS.x*917.3); a=min(1.,aS.y); gl_PointSize=clamp(aS.x*uH*projectionMatrix[1][1]*.5/-m.z,1.,90.); gl_Position=projectionMatrix*m; }',
      fragmentShader: 'varying float s,a; void main(){ vec2 q=gl_PointCoord-.5; float r=dot(q,q)*4.; float k=(1.-smoothstep(.2,1.,r))*a; if(k<.01) discard; gl_FragColor=vec4(vec3(1.,.97,.92)*(.30+.42*s),k); }' });
    this.mesh = new THREE.Points(g, this.m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 11; W.scene.add(this.mesh); this.W = W;
  }
  add(x, y, z, vx, vy, vz, size, life, ground = y) { const j = this.i = (this.i + 1) % this.n; this.p[j * 3] = x; this.p[j * 3 + 1] = y; this.p[j * 3 + 2] = z; this.v[j * 3] = vx; this.v[j * 3 + 1] = vy; this.v[j * 3 + 2] = vz; this.s[j * 2] = size; this.s[j * 2 + 1] = life; this.g[j] = ground; this.on = 6; }
  puff(p, n, sp, { up = .7, size = .03, life = 2.5, dir = null, spread = .1 } = {}) { const R = Math.random; for (let i = 0; i < n; i++) { const a = R() * 6.283, q = sp * R() ** 1.4; this.add(p.x + Math.cos(a) * spread, p.y + .02, p.z + Math.sin(a) * spread, Math.cos(a) * q + (dir ? dir.x * R() : 0), q * up * (.4 + R()) + (dir ? dir.y * R() : 0), Math.sin(a) * q + (dir ? dir.z * R() : 0), size * (.4 + R() * 1.2), life * (.5 + R()), p.y - .03); } }
  update(dt, h) { this.m.uniforms.uH.value = h; if (this.on <= 0) return; this.on -= dt; const { p, v, s, g } = this; for (let j = 0, i = 0; j < this.n; j++, i += 3) { if (p[i + 1] < -9e3) continue; v[i + 1] -= G_MOON * dt; p[i] += v[i] * dt; p[i + 1] += v[i + 1] * dt; p[i + 2] += v[i + 2] * dt; s[j * 2 + 1] -= dt; if (s[j * 2 + 1] <= 0 || p[i + 1] < g[j] && v[i + 1] < 0) p[i + 1] = -1e4; } this.geo.attributes.position.needsUpdate = this.geo.attributes.aS.needsUpdate = true; }
  clear() { this.p.fill(-1e4); this.geo.attributes.position.needsUpdate = true; }
}
const GLOW = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
export function plume(r0, r1, len) { // open cone of glowing gas along -y
  const g = new THREE.CylinderGeometry(r0, r1, len, 40, 1, true).translate(0, -len / 2, 0), m = new THREE.ShaderMaterial({ ...GLOW, side: THREE.DoubleSide, uniforms: { k: { value: 0 }, t: { value: 0 }, c: { value: new THREE.Color(1, .72, .42) } }, vertexShader: 'varying vec2 u; varying vec3 n,e; void main(){ u=uv; vec4 m=modelViewMatrix*vec4(position,1.); n=normalMatrix*normal; e=-m.xyz; gl_Position=projectionMatrix*m; }',
    fragmentShader: 'varying vec2 u; varying vec3 n,e; uniform float k,t; uniform vec3 c; void main(){ float f=abs(dot(normalize(n),normalize(e))); float y=1.-u.y; float d=pow(1.-y,2.2)*(.5+.5*f)*smoothstep(0.,.5,f); float s=.85+.15*sin(y*46.-t*90.); vec3 q=mix(vec3(1.),c,smoothstep(0.,.25,y)); gl_FragColor=vec4(q*d*s*k*3.2,1.); }' });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 12; o.visible = false; o.set = (k, t) => { m.uniforms.k.value = k; m.uniforms.t.value = t; o.visible = k > .01; o.scale.set(1, .35 + .65 * k, 1); }; return o;
}
export const glow = (hex, k = 3, o = {}) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), ...o });
export function hoop(R, hex) { const g = new THREE.Group(), a = new THREE.Mesh(new THREE.TorusGeometry(R, R * .034, 10, 72), glow(hex, 3)), b = new THREE.Mesh(new THREE.TorusGeometry(R, R * .10, 10, 72), glow(hex, .26, GLOW)); g.add(a, b); g.tint = (h, k = 2.6) => { a.material.color.set(h).multiplyScalar(k); b.material.color.set(h).multiplyScalar(k * .06); }; return g; }
// flat marks lying on the ground: the vertex shader asks the terrain for its height
export function groundMark(W, geo, color, { alpha = 1, off = .05, blending = THREE.NormalBlending } = {}) {
  const u = { ...W.T.shared, c: { value: new THREE.Color(color) }, a: { value: alpha } }, m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -60, side: THREE.DoubleSide, blending, uniforms: u,
    vertexShader: `${TERRAIN_SAMPLE} out vec2 q; void main(){ vec4 w=modelMatrix*vec4(position,1.); w.y=tHeightL(w.xz,tLevel(w.xz))+${off.toFixed(3)}; q=uv; gl_Position=projectionMatrix*viewMatrix*w; }`, fragmentShader: 'in vec2 q; out vec4 o; uniform vec3 c; uniform float a; void main(){ o=vec4(c,a); }' });
  const o = new THREE.Mesh(geo, m); o.frustumCulled = false; o.renderOrder = 4; return o;
}
export const ringGeo = (r, w, n = 96) => new THREE.RingGeometry(r - w, r + w, n, 1).rotateX(-Math.PI / 2);
export function landingPad(W, R = 14) { const g = new THREE.Group(), box = (x, z, w, d) => new THREE.PlaneGeometry(w, d, Math.ceil(w * 2), Math.ceil(d * 2)).rotateX(-Math.PI / 2).translate(x, 0, z); g.add(groundMark(W, ringGeo(R, .28), new THREE.Color(0xffb84a).multiplyScalar(1.7)), groundMark(W, ringGeo(R * .5, .18), new THREE.Color(0xffb84a).multiplyScalar(1.2)), groundMark(W, merge([box(-2, 0, .7, 6), box(2, 0, .7, 6), box(0, 0, 3.4, .7)]), new THREE.Color(0xffffff).multiplyScalar(1.4))); return g; }
export class Tracks { // two dark ribbons behind the rover, newest pieces overwrite the oldest
  constructor(W, n = 900) {
    this.n = n; this.i = 0; this.pos = new Float32Array(n * 2 * 4 * 3).fill(0); this.uv = new Float32Array(n * 2 * 4 * 2); const idx = []; for (let k = 0; k < n * 2; k++) { const a = k * 4; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } const g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(this.uv, 2)); g.setIndex(idx);
    this.mesh = groundMark(W, g, 0, { off: .012 }); this.mesh.material.fragmentShader = 'in vec2 q; out vec4 o; void main(){ float x=abs(q.x-.5)*2.; float t=abs(fract(q.y*5.5+x*.55)-.5)*2.; float e=1.-smoothstep(.75,1.,x); float k=.20+.34*smoothstep(.35,.6,t)+.22*smoothstep(.78,.92,x); o=vec4(vec3(.010,.0095,.009),k*e); }'; this.last = null; this.d = 0; W.scene.add(this.mesh);
  }
  add(a, b, right) { // centres of the left and right rear wheel
    if (!this.last) { this.last = [a.clone(), b.clone(), right.clone()]; return; } const L = this.last, d = a.distanceTo(L[0]); if (d < .34) return; if (d > 2.5) { this.last = null; return; }
    for (const s of [0, 1]) { const k = this.i * 2 + s, p = [a, b][s], q = L[s], w = .125; const v = [[q, L[2], -w, this.d], [q, L[2], w, this.d], [p, right, -w, this.d + d], [p, right, w, this.d + d]]; v.forEach(([o, r, e, y], j) => { this.pos.set([o.x + r.x * e, 0, o.z + r.z * e], (k * 4 + j) * 3); this.uv.set([e > 0 ? 1 : 0, y], (k * 4 + j) * 2); }); }
    this.d = (this.d + d) % 100; this.i = (this.i + 1) % this.n; this.g.attributes.position.needsUpdate = this.g.attributes.uv.needsUpdate = true; L[0].copy(a); L[1].copy(b); L[2].copy(right);
  }
  lift() { this.last = null; }
  clear() { this.pos.fill(0); this.last = null; this.g.attributes.position.needsUpdate = true; }
}
export class Trail { constructor(W, hex, n = 240) { this.n = n; this.a = new Float32Array(n * 3); this.g = new THREE.BufferGeometry(); this.g.setAttribute('position', new THREE.BufferAttribute(this.a, 3)); this.line = new THREE.Line(this.g, glow(hex, 1.6, { transparent: true, opacity: .8 })); this.line.frustumCulled = false; this.k = 0; W.scene.add(this.line); this.clear(); } clear() { this.k = 0; this.g.setDrawRange(0, 0); } add(p) { if (this.k >= this.n) { this.a.copyWithin(0, 3); this.k--; } this.a.set([p.x, p.y, p.z], this.k++ * 3); this.g.setDrawRange(0, this.k); this.g.attributes.position.needsUpdate = true; } }
