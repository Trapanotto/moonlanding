// Folds of the pressure garments. folds.bin is the baked result of a cloth simulation (tools/clothsim.mjs): a tube of cloth, too long for the limb in it.
// The coarse part moves the vertices, the rest goes into the shader as slopes, so nothing is counted twice.
import * as THREE from 'three';
import url from './folds.bin?url';
const W = 512, H = 640, PER = .80, raw = new Uint16Array(await (await fetch(url)).arrayBuffer());
const h0 = Float32Array.from(raw, v => v / 65535 * .036 - .012);
function blur(src, sx, sy) { const pass = (s, n, m, st, ot, sig) => { const o = new Float32Array(s.length), r = Math.ceil(sig * 2.6), k = []; let q = 0; for (let i = -r; i <= r; i++) { const w = Math.exp(-i * i / (2 * sig * sig)); k.push(w); q += w; } for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { let a = 0; for (let t = -r; t <= r; t++) a += k[t + r] * s[((i + t + n * 4) % n) * st + j * ot]; o[i * st + j * ot] = a / q; } return o; }; return pass(pass(src, W, H, 1, W, sx), H, W, W, 1, sy); }
const low = blur(h0, 6.5, 5.5), wide = blur(low, 14, 12), fine = blur(h0, .8, .8);
// height of the coarse folds; th in turns, s in metres (the joint of the limb is at .40)
export function foldLow(th, s) { let x = (th - Math.floor(th)) * W, y = s / PER; y = (y - Math.floor(y)) * H; const i = Math.floor(x), j = Math.floor(y); x -= i; y -= j; const a = i % W, b = (i + 1) % W, c = (j % H) * W, d = ((j + 1) % H) * W; return (low[a + c] * (1 - x) + low[b + c] * x) * (1 - y) + (low[a + d] * (1 - x) + low[b + d] * x) * y; }
let T = null; export function foldTexture() { if (T) return T; const d = new Uint16Array(W * H * 4), F = THREE.DataUtils.toHalfFloat, r = (x, y) => { const o = ((x + W) % W) + W * ((y + H) % H); return fine[o] - low[o]; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = (x + y * W) * 4, gx = (r(x + 1, y) - r(x - 1, y)) * W / 2, gy = (r(x, y + 1) - r(x, y - 1)) * H / PER / 2; d[o] = F(gx); d[o + 1] = F(gy); d[o + 2] = F(fine[x + y * W] - wide[x + y * W]); d[o + 3] = F(1); }
  T = new THREE.DataTexture(d, W, H, THREE.RGBAFormat, THREE.HalfFloatType); T.wrapS = T.wrapT = THREE.RepeatWrapping; T.magFilter = THREE.LinearFilter; T.minFilter = THREE.LinearMipmapLinearFilter; T.generateMipmaps = true; T.anisotropy = 8; T.needsUpdate = true; return T; }
// coordinates around a bent limb a-j-b; inner = side the joint closes to. Returns [turn, s]
export function limbCoord(a, j, b, inner, flip = 1, shift = 0) {
  const sub = (p, q) => [p[0] - q[0], p[1] - q[1], p[2] - q[2]], dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2], un = p => { const l = Math.hypot(...p); return p.map(v => v / l); }, seg = (p, q) => { const d = un(sub(q, p)), k = dot(inner, d), r = un([inner[0] - d[0] * k, inner[1] - d[1] * k, inner[2] - d[2] * k]); return { d, r, n: [d[1] * r[2] - d[2] * r[1], d[2] * r[0] - d[0] * r[2], d[0] * r[1] - d[1] * r[0]] }; };
  const A = seg(a, j), B = seg(j, b), m = un([A.d[0] + B.d[0], A.d[1] + B.d[1], A.d[2] + B.d[2]]);
  return (x, y, z) => { const v = [x - j[0], y - j[1], z - j[2]], k = Math.min(1, Math.max(0, dot(v, m) / .12 + .5)), t = k * k * (3 - 2 * k); let p = Math.atan2(dot(v, A.n), dot(v, A.r)), q = Math.atan2(dot(v, B.n), dot(v, B.r)); if (q - p > Math.PI) q -= 2 * Math.PI; if (p - q > Math.PI) q += 2 * Math.PI; return [flip * (p + (q - p) * t) / (Math.PI * 2), dot(v, A.d) * (1 - t) + dot(v, B.d) * t + .40 + shift];  };
}
export const lcOf = (c, w, o) => { const a = c[0] * Math.PI * 2; o[0] = Math.cos(a) * w; o[1] = Math.sin(a) * w; o[2] = c[1]; return o; };
// moves the vertices of g along their normals; coord(x,y,z) -> [turn, s, weight, amplitude]
export function drape(g, coord) { const p = g.attributes.position, n = g.attributes.normal, L = new Float32Array(p.count * 3), o = [0, 0, 0]; for (let i = 0; i < p.count; i++) { const c = coord(p.getX(i), p.getY(i), p.getZ(i)), h = foldLow(c[0], c[1]) * c[2] * c[3]; p.setXYZ(i, p.getX(i) + n.getX(i) * h, p.getY(i) + n.getY(i) * h, p.getZ(i) + n.getZ(i) * h); L.set(lcOf(c, c[2] * c[3], o), i * 3); } g.setAttribute('lc', new THREE.BufferAttribute(L, 3)); g.computeVertexNormals(); return g; }
export const FOLD_PARS = 'uniform sampler2D tFold;', FOLD_NORMAL = /*glsl*/`
#ifndef FW
#define FW .56
#define FA .22
#endif
  float foldAo=1.; { float fw=length(vL.xy); if(fw>.02){ vec2 cs=vL.xy/fw, ax=dFdx(vL.xy), ay=dFdy(vL.xy); float tx=(cs.x*ax.y-cs.y*ax.x)/fw*.159155, ty=(cs.x*ay.y-cs.y*ay.x)/fw*.159155, sx=dFdx(vL.z), sy=dFdy(vL.z); { float m=length(dFdx(vViewPosition))+length(dFdy(vViewPosition))+1e-7; fw*=(1.-smoothstep(1.5,2.4,(abs(sx)+abs(sy))/m))*(1.-smoothstep(6.,12.,(abs(tx)+abs(ty))/m)); fw*=smoothstep(.06,.34,abs(dot(normalize(vNormal),normalize(vViewPosition)))); } // seam between two pieces of cloth
    vec4 F=textureGrad(tFold,vec2(atan(cs.y,cs.x)*.159155,vL.z*1.25),vec2(tx,sx*1.25),vec2(ty,sy*1.25)); vec2 dH=vec2(F.x*tx+F.y*sx,F.x*ty+F.y*sy)*FW*fw*mix(.42,1.,smoothstep(.4,2.6,length(vViewPosition)))*(.55+.45*smoothstep(.25,.75,dot(normal,normalize(vViewPosition))))*smoothstep(.02,.30,dot(normal,normalize(vViewPosition))); vec4 F2=textureGrad(tFold,vec2(atan(cs.y,cs.x)*.159155,vL.z*1.25)*3.+vec2(0.,.31),vec2(tx,sx*1.25)*3.,vec2(ty,sy*1.25)*3.); dH+=vec2(F2.x*tx+F2.y*sx,F2.x*ty+F2.y*sy)*.30*fw; foldAo=clamp(1.+(F.z*FA+F2.z*.036)*fw*34.,.50,1.0);
    vec3 px=dFdx(-vViewPosition), py=dFdy(-vViewPosition), r1=cross(py,normal), r2=cross(normal,px); float det=dot(px,r1)*(gl_FrontFacing?1.:-1.); if(abs(det)>1e-14) normal=normalize(abs(det)*normal-sign(det)*(dH.x*r1+dH.y*r2)); } }`;
// sharp creases of stiff cloth: ridges where a noise changes sign, fading in and out. crs(p) = height in metres
export const CREASE_PARS = /*glsl*/`
      float bh(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
      float bn3(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(mix(bh(i),bh(i+vec3(1,0,0)),f.x),mix(bh(i+vec3(0,1,0)),bh(i+vec3(1,1,0)),f.x),f.y),mix(mix(bh(i+vec3(0,0,1)),bh(i+vec3(1,0,1)),f.x),mix(bh(i+vec3(0,1,1)),bh(i+vec3(1,1,1)),f.x),f.y),f.z)*2.-1.; }
      #ifndef CW
      #define CW 1.
      #define CR 0.
      #endif
      float crs(vec3 p,float k){ vec3 q=p+.020*vec3(bn3(p*7.),bn3(p*7.+9.),bn3(p*7.+21.)); float a=bn3(q*vec3(7.,17.,7.)+3.), b=bn3(q*vec3(15.,26.,15.)+40.); float m=smoothstep(-.15,.45,bn3(p*vec3(6.,9.,6.)+60.)), n=smoothstep(-.1,.5,bn3(p*vec3(11.,14.,11.)+80.)); return m*(-.0070*exp(-(sqrt(a*a+CR)-sqrt(CR))*(a>0.?5.:11.)*CW)+.0022*a)-.0036*n*exp(-(sqrt(b*b+CR)-sqrt(CR))*(b>0.?4.:9.)*CW)*k; }`;
const CREASE_NORMAL = k => /*glsl*/`
  { vec3 dx=dFdx(vPo), dy=dFdy(vPo); float pd=length(dx)+length(dy), k1=1.-smoothstep(.006,.016,pd), k2=1.-smoothstep(.003,.008,pd); if(k1>0.){ float h=crs(vPo+7.,k2); vec2 dH=vec2(crs(vPo+7.+dx,k2),crs(vPo+7.+dy,k2))-h; dH*=${k.toFixed(2)}*k1/max(1.,length(dH)/(pd*.35));
    vec3 px=dFdx(-vViewPosition), py=dFdy(-vViewPosition), r1=cross(py,normal), r2=cross(normal,px); float det=dot(px,r1)*(gl_FrontFacing?1.:-1.); if(abs(det)>1e-14) normal=normalize(abs(det)*normal-sign(det)*(dH.x*r1+dH.y*r2)); } }`;
// woven cloth has no mirror edge: without this the outline of a limb sparkles
const MATT = ' { float q=.35*smoothstep(.02,.30,abs(dot(normal,normalize(vViewPosition)))); reflectedLight.directSpecular*=q; reflectedLight.indirectSpecular*=q; }';
export function matt(m) { const base = m.onBeforeCompile, key = m.customProgramCacheKey?.() ?? ''; m.onBeforeCompile = (s, r) => { base?.call(m, s, r); s.fragmentShader = s.fragmentShader.replace('#include <aomap_fragment>', '#include <aomap_fragment>\n' + MATT); }; m.customProgramCacheKey = () => key + '|matt'; return m; }
// standard material with the folds (for geometry that went through drape)
export function clothMaterial(m, crease = .7) { const base = m.onBeforeCompile, key = m.customProgramCacheKey?.() ?? ''; m.onBeforeCompile = (s, r) => { base?.call(m, s, r); s.uniforms.tFold = { value: foldTexture() }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 lc; varying vec3 vL; varying vec3 vPo;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL=lc; vPo=position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vL; varying vec3 vPo;' + FOLD_PARS + (crease ? CREASE_PARS : '')).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + '#define FW .95\n#define FA .36\n' + FOLD_NORMAL.replace('mix(.42,', 'mix(.86,') + (crease ? CREASE_NORMAL(crease) : '')).replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse*=foldAo; reflectedLight.directDiffuse*=mix(1.,foldAo,.7);' + MATT); }; m.customProgramCacheKey = () => key + '|cloth' + crease; return m; }
