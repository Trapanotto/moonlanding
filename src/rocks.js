// Ejecta blocks and pebbles. Deterministic placement by hashed cells in five size classes;
// blocks also render into the terrain bake so their shadows come from the same solar sweep.
import * as THREE from 'three';
import { TERRAIN_SAMPLE, R_MOON, S0 } from './terrain.js';
import { REGOLITH, LOCAL_SHADOW } from './regolith.js';
import { NOISE } from './noise.glsl.js';
import { SUN_DIR, WEST, LITTLE_WEST } from './env.js';

function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function hash(i, j, k) { let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 2147483647 ^ 0x5bd1e995); h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; return (h >>> 0) / 4294967296; }

function rockGeometry(seed, detail) {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, R = rng(seed * 7919 + 13), v = new THREE.Vector3();
  const planes = []; const n = 9 + Math.floor(R() * 6);
  for (let i = 0; i < n; i++) { const z = R() * 2 - 1, a = R() * 6.283; planes.push([new THREE.Vector3(Math.sqrt(1 - z * z) * Math.cos(a), z, Math.sqrt(1 - z * z) * Math.sin(a)), 0.45 + R() * 0.38]); }
  const ph = [R() * 9, R() * 9, R() * 9];
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    let r = 1; for (const [nn, d] of planes) { const c = v.dot(nn); if (c > 0.01) { const t = d / c; r = -Math.log(Math.exp(-r * 75) + Math.exp(-t * 75)) / 75; } }
    r += 0.05 * Math.sin(v.x * 5 + ph[0]) * Math.sin(v.y * 6 + ph[1]) * Math.sin(v.z * 5 + ph[2]);
    r += 0.018 * Math.sin(v.x * 15 + ph[1]) * Math.sin(v.y * 17 + ph[2]) * Math.sin(v.z * 14 + ph[0]);
    v.multiplyScalar(r); p.setXYZ(i, v.x, v.y, v.z);
  }
  // merge the per-face vertices so shading is continuous over worn edges
  const map = new Map(), pos = [], idx = [];
  for (let i = 0; i < p.count; i++) { const k = p.getX(i).toFixed(4) + p.getY(i).toFixed(4) + p.getZ(i).toFixed(4); let q = map.get(k); if (q === undefined) { q = pos.length / 3; map.set(k, q); pos.push(p.getX(i), p.getY(i), p.getZ(i)); } idx.push(q); }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setIndex(idx); o.computeVertexNormals(); return o;
}

const CLASSES = [ // dmin, dmax, cell (m), base probability, near-West boost, radius (m)
  { a: 1.3, b: 5.6, cell: 9.5, p: 0.0016, w: 0.85, R: 1100, e: 1.35 },
  { a: 0.45, b: 1.3, cell: 5.5, p: 0.026, w: 0.95, R: 420 },
  { a: 0.16, b: 0.45, cell: 2.1, p: 0.10, w: 0.8, R: 165 },
  { a: 0.055, b: 0.16, cell: 0.78, p: 0.24, w: 0.6, R: 60 },
  { a: 0.018, b: 0.055, cell: 0.30, p: 0.22, w: 0.4, R: 21 },
];
const VARIANTS = 5, CAP = 9000;

const VERT_COMMON = /* glsl */`
in vec4 aA; in vec4 aB; // x,z,size,yaw | sy, sz, sink, tilt
mat3 rockRot(){ float c=cos(aA.w),s=sin(aA.w),ct=cos(aB.w),st=sin(aB.w); return mat3(c,0.,-s,0.,1.,0.,s,0.,c)*mat3(1.,0.,0.,0.,ct,st,0.,-st,ct); }
`;

export class Rocks {
  constructor(terrain, shadow) {
    this.T = terrain; this.group = new THREE.Group(); this.sets = [];
    this.keys = CLASSES.map(() => null);
    this.lists = CLASSES.map(() => null);
    this.exclude = []; // {x,z,r}
    this.field = 0;    // denser ejecta west of the crater, in patches with a few clear places
    const mat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, uniforms: { ...terrain.shared, ...shadow, uSun: { value: SUN_DIR }, uDy: terrain.uDy },
      vertexShader: /* glsl */`${VERT_COMMON}\n${TERRAIN_SAMPLE}\n uniform float uDy; out vec3 vW,vN,vL; flat out float vS; flat out vec2 vR;
        void main(){ mat3 R=rockRot(); vec3 sc=vec3(1.,aB.x,aB.y);
          vec2 w=aA.xy; float dist=length(vec3(w-uCam.xz,uDy)); float lf=max(tLevel(w)+2.,log2(max(dist,.01)/(uN*0.36*0.0025))+3.);
          float h=tHeightL(w,min(lf,float(LEVELS-1))); vec2 dc=w-uCam.xz; h-=dot(dc,dc)/${(2 * R_MOON).toFixed(1)};
          vec3 l=R*(position*sc)*aA.z*0.5; vW=vec3(w.x,h+aB.z*aA.z*0.5,w.y)+l; vN=R*normalize(normal/sc); vL=position*sc*2.; vS=aA.z; vR=vec2(aA.w,aB.w);
          gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`,
      fragmentShader: /* glsl */`in vec3 vW,vN,vL; flat in float vS; flat in vec2 vR; out vec4 oC; uniform vec3 uSun;
        ${NOISE}\n${TERRAIN_SAMPLE}\n${REGOLITH}\n${LOCAL_SHADOW}
        float h3(ivec3 i){ uint h=uint(i.x)*374761393u+uint(i.y)*668265263u+uint(i.z)*2147483647u; h=(h^(h>>13))*1274126177u; h^=h>>16; h*=2246822507u; h^=h>>13; return float(h&0xffffffu)/8388607.5-1.; }
        float n3(vec3 p){ vec3 f=floor(p); ivec3 i=ivec3(f); f=p-f; f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+ivec3(1,0,0)),f.x),mix(h3(i+ivec3(0,1,0)),h3(i+ivec3(1,1,0)),f.x),f.y),mix(mix(h3(i+ivec3(0,0,1)),h3(i+ivec3(1,0,1)),f.x),mix(h3(i+ivec3(0,1,1)),h3(i+ivec3(1,1,1)),f.x),f.y),f.z); }
        // broken basalt: chipped facets, cracks, small impact pits and grain; w: sharpness of the pixel footprint
        float rockH(vec3 p,float px){ vec3 q=p+.16*vec3(n3(p*1.3+5.),n3(p*1.3+19.),n3(p*1.3+41.));
          float h=.13*abs(n3(q*1.9+3.))+.055*n3(q*4.3+9.)+.030*abs(n3(q.zxy*7.1+2.)); float w=1.-smoothstep(.05,.16,px); if(w>0.){ h+=w*(.030*n3(p*9.)-.030*smoothstep(.42,.80,n3(p*11.+7.))-.016*(1.-smoothstep(.0,.07,abs(n3(q*1.35+31.))))); }
          w=1.-smoothstep(.018,.055,px); if(w>0.) h+=w*(.012*n3(p*27.)-.011*smoothstep(.45,.75,n3(p*31.+3.))); w=1.-smoothstep(.006,.018,px); if(w>0.) h+=w*.0042*n3(p*84.); return h; }
        void main(){ vec3 V=normalize(cameraPosition-vW); vec3 n=normalize(vN); float px=length(fwidth(vL));
          float k=1.-smoothstep(0.04,0.25,px), hv=0., cav=0.;
          { float kk=1.-smoothstep(.20,.50,px); if(kk>0.){ vec3 P=vL+vS*37.; float e=max(.012,px*.7); hv=rockH(P,px); vec3 g=(vec3(rockH(P+vec3(e,0,0),px),rockH(P+vec3(0,e,0),px),rockH(P+vec3(0,0,e),px))-hv)/e;
              float c=cos(vR.x),t=sin(vR.x),ct=cos(vR.y),st=sin(vR.y); g=mat3(c,0.,-t,0.,1.,0.,t,0.,c)*(mat3(1.,0.,0.,0.,ct,st,0.,-st,ct)*g); g-=n*dot(g,n); n=normalize(n-g*1.15*kk*mix(1.,.45,smoothstep(.55,.97,n.y))); cav=(hv-.055)*kk; } }
          float dust=smoothstep(0.35,0.95,n.y); // regolith settles on upward faces
          float al=mix(0.098,0.100,dust)*(1.+0.16*gnoise(vL.xy*2.+vL.z,9u)*k)*clamp(1.+cav*2.6,.62,1.3);
          float mu0=max(dot(n,uSun),0.); float sun=mu0>0.? terrainSun(vW+n*0.02*vS)*localSun(vW+n*0.02):0.;
          vec3 c=regolith(mu0*sun,mu0,max(dot(n,V),0.),dot(uSun,V),al);
          c+=vec3(0.96,0.98,1.03)*al*(0.055-0.045*n.y);
          oC=vec4(c,1.); }`,
    });
    const casterMat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, uniforms: { uB0: { value: terrain.tmpBase.texture }, uL: { value: 0 }, uO: { value: new THREE.Vector2() }, uExt: { value: 1 }, uMin: { value: 0 } },
      vertexShader: /* glsl */`${VERT_COMMON} uniform highp sampler2D uB0; uniform int uL; uniform vec2 uO; uniform float uExt,uMin; out float vH;
        void main(){ mat3 R=rockRot(); vec3 l=R*(position*vec3(1.,aB.x,aB.y))*aA.z*0.5; float h=textureLod(uB0,(aA.xy-uO)/uExt,0.).r;
          vH=h+aB.z*aA.z*0.5+l.y; vec2 q=(aA.xy+l.xz-uO)/uExt*2.-1.; gl_Position=aA.z<uMin?vec4(9.,9.,9.,1.):vec4(q,-clamp((l.y+aB.z*aA.z*.5)/8.,-1.,1.),1.); }`,
      fragmentShader: 'in float vH; out vec4 o; void main(){ o=vec4(vH,0.,0.,1.); }', side: THREE.DoubleSide,
    });
    this.casterMat = casterMat; this.casterScene = new THREE.Scene(); this.cam = new THREE.Camera();
    for (let v = 0; v < VARIANTS; v++) for (const lod of [0, 1]) {
      const src = rockGeometry(v + 1, lod ? 2 : 9);
      const g = new THREE.InstancedBufferGeometry(); g.index = src.index; g.attributes.position = src.attributes.position; g.attributes.normal = src.attributes.normal;
      const A = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4), B = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4);
      g.setAttribute('aA', A); g.setAttribute('aB', B); g.instanceCount = 0;
      const m = new THREE.Mesh(g, mat); m.frustumCulled = false; this.group.add(m);
      const set = { g, A, B, v, lod }; this.sets.push(set);
      const c = new THREE.Mesh(g, casterMat); c.frustumCulled = false; this.casterScene.add(c);
    }
    terrain.rockCaster = (l, o, ext, s) => { const u = casterMat.uniforms; u.uL.value = l; u.uO.value.copy(o); u.uExt.value = ext; u.uMin.value = s * 3; terrain.r.render(this.casterScene, this.cam); };
  }
  gen(k, cx, cz) {
    const c = CLASSES[k], out = [], n = Math.ceil(c.R / c.cell), ci = Math.round(cx / c.cell), cj = Math.round(cz / c.cell), R2 = c.R * c.R;
    for (let j = cj - n; j <= cj + n; j++) for (let i = ci - n; i <= ci + n; i++) {
      const x = (i + hash(i, j, k * 8 + 1)) * c.cell, z = (j + hash(i, j, k * 8 + 2)) * c.cell, dx = x - cx, dz = z - cz;
      if (dx * dx + dz * dz > R2) continue;
      const dw = Math.hypot(x - WEST.x, z - WEST.z) / WEST.r, dl = Math.hypot(x - LITTLE_WEST.x, z - LITTLE_WEST.z) / LITTLE_WEST.r;
      // clustered ejecta: dense on the rim, thinning outward in ragged rays
      const ray = 0.45 + 0.55 * Math.sin(Math.atan2(z - WEST.z, x - WEST.x) * 5 + dw * 1.7) * Math.sin(Math.atan2(z - WEST.z, x - WEST.x) * 11 + 1);
      let f = dw < 0.6 ? 0.25 : dw < 1 ? 0.55 : Math.exp(-(dw - 1) * 1.25) * (0.35 + 0.65 * Math.max(0, ray) + (dw < 1.25 ? 0.35 : 0));
      if (dl > 0.7 && dl < 2.2) f += 0.14 * (k > 0 ? 1 : 0.25);
      if (this.field && z < 150 && z > -45) { const e = Math.min(1, (150 - z) / 40, (z + 45) / 50), g = hash(Math.floor(x / 26), Math.floor(z / 26), 91); f += this.field * e * (g > .8 ? 0 : .35 + g); }
      const cl = hash(Math.floor(i / 4), Math.floor(j / 4), k * 8 + 5); const p = c.p * (0.25 + 1.8 * cl * cl) + c.w * f;
      if (hash(i, j, k * 8 + 3) > p) continue;
      const u = hash(i, j, k * 8 + 4), D = c.a * Math.pow(1 / (1 - u * (1 - Math.pow(c.a / c.b, c.e || 2.4))), 1 / (c.e || 2.4));
      if (this.exclude.some(e => D > (e.min || 0) && (x - e.x) ** 2 + (z - e.z) ** 2 < (e.r + D * .5) ** 2)) continue;
      const q = hash(i, j, k * 8 + 6), q2 = hash(i, j, k * 8 + 7), q3 = hash(j, i, k * 8 + 1);
      out.push([x, z, D, q * 6.283, k > 2 ? 0.30 + 0.36 * q2 : 0.42 + 0.42 * q2, 0.55 + 0.45 * q3, -0.12 + 0.36 * hash(j, i, k * 8 + 2), (hash(j, i, k * 8 + 4) - .5) * 1.1, Math.floor(hash(j, i, k * 8 + 3) * VARIANTS)]);
    }
    return out;
  }
  update(cam, height) {
    let ch = false;
    for (let k = 0; k < CLASSES.length; k++) {
      const c = CLASSES[k];
      if (height > c.R * 0.6) { if (this.lists[k]?.length) { this.lists[k] = []; this.keys[k] = null; ch = true; } continue; }
      const key = this.keys[k];
      if (!key || Math.hypot(key[0] - cam.x, key[1] - cam.z) > c.R * 0.10) { this.lists[k] = this.gen(k, cam.x, cam.z); this.keys[k] = [cam.x, cam.z]; ch = true; if (this.ready) break; }
    }
    this.ready = true;
    if (ch || !this.lc || this.lc.distanceTo(cam) > Math.max(0.3, height * 0.1)) this.fill(cam);
    return ch;
  }
  fill(cam) {
    (this.lc ||= new THREE.Vector3()).copy(cam);
    const n = this.sets.map(() => 0);
    for (const L of this.lists) if (L) for (const r of L) {
      const d2 = (r[0] - cam.x) ** 2 + (r[1] - cam.z) ** 2 + Math.max(0, cam.y - 3) ** 2, lod = d2 < (r[2] * 38) ** 2 ? 0 : 1, i = r[8] * 2 + lod, s = this.sets[i], o = n[i] * 4; if (n[i] >= CAP) continue;
      s.A.array[o] = r[0]; s.A.array[o + 1] = r[1]; s.A.array[o + 2] = r[2]; s.A.array[o + 3] = r[3]; s.B.array[o] = r[4]; s.B.array[o + 1] = r[5]; s.B.array[o + 2] = r[6]; s.B.array[o + 3] = r[7]; n[i]++;
    }
    this.count = 0; this.sets.forEach((s, i) => { s.g.instanceCount = n[i]; this.count += n[i]; s.A.clearUpdateRanges(); s.B.clearUpdateRanges(); s.A.addUpdateRange(0, n[i] * 4); s.B.addUpdateRange(0, n[i] * 4); s.A.needsUpdate = s.B.needsUpdate = true; });
  }
  near(x, z, r) { const o = []; for (const L of this.lists) if (L) for (const q of L) if ((q[0] - x) ** 2 + (q[1] - z) ** 2 < (r + q[2] * .5) ** 2) o.push(q); return o; }
}
