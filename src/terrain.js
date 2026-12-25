// Lunar terrain: a camera-centred pyramid of GPU-baked height maps (4 mm .. 8 m per texel).
// Each level = bicubic upsample of the next coarser level + one more octave of craters and
// regolith roughness, so detail is unique everywhere, consistent between levels and never tiles.
// The sun does not move, so exact long-range shadows are baked by a logarithmic height sweep.
import * as THREE from 'three';
import { makePass, runPass } from './gpu.js';
import { NOISE } from './noise.glsl.js';
import { SUN_DIR, SUN_TAN, SUN_I, WEST, LITTLE_WEST, BASE_LOOKUP, FLOAT_LINEAR } from './env.js';

export const LEVELS = 14;
export const S0 = 0.0025;
export const R_MOON = 1737400;
const MAX_PRINTS = 400;

const LEVEL_COMMON = /* glsl */`
#define LEVELS ${LEVELS}
uniform float uN;
float texel(int l){ return ${S0.toFixed(4)}*exp2(float(l)); }
`;

const FEATURES = /* glsl */`
${NOISE}
// One octave of impact craters, radius r0..2*r0, near the lunar equilibrium density.
float craterOctave(vec2 p, float r0, uint seed){
  float cell = r0*8.2;
  vec2 q = p/cell; ivec2 ic = ivec2(floor(q));
  float h = 0.;
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){
    ivec2 c = ic+ivec2(i,j);
    vec3 a = h3(c, seed), b = h3(c, seed+77u);
    float r = r0*exp2(b.x*b.x*1.9);
    vec2 d = p-(vec2(c)+a.xy)*cell;
    float dd = dot(d,d);
    if(dd > r*r*7.) continue;
    float ang = atan(d.y,d.x);
    float wob = 1.+0.07*sin(ang*2.+a.z*40.)+0.05*sin(ang*3.+b.y*50.)+0.03*sin(ang*7.+b.z*50.);
    float x = sqrt(dd)/(r*wob);
    float big=smoothstep(0.08,4.,r0);
    if(b.x>mix(0.30,0.72,big)) continue; b.x=b.x/mix(0.30,0.72,big)*0.72;
    float fr = pow(b.y,mix(8.,4.5,big));
    float depth = r*mix(0.080,0.255,fr)*(0.45+0.55*a.z)*mix(0.75,1.,big);
    float soft = -depth*exp(-x*x*1.9)+depth*0.16*exp(-(x-1.15)*(x-1.15)*5.);
    float rim = depth*0.22;
    float fresh = x<1. ? -depth+(depth+rim)*pow(x,2.3) : rim*exp(-(x-1.)*3.2);
    h += mix(soft,fresh,smoothstep(0.2,0.8,fr))*smoothstep(2.6,1.9,x);
  }
  return h;
}
float clodDens(int l){ return l<0?0.26:l==0?0.17:l==1?0.05:l==2?0.026:l==3?0.006:0.; }
// Clods and half-buried grit: small positive lumps with a crisp foot.
float clodOctave(vec2 p, float r0, float dens, uint seed){
  float cell=r0*4.6; vec2 q=p/cell; ivec2 ic=ivec2(floor(q)); float h=0.;
  float field=smoothstep(-0.35,0.75,gnoise(p/(r0*60.),seed+3u))*0.8+0.35;
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){
    ivec2 c=ic+ivec2(i,j); vec3 a=h3(c,seed), b=h3(c,seed+55u);
    if(b.x>dens*field) continue;
    float r=r0*(0.6+1.3*a.z*a.z);
    vec2 d=p-(vec2(c)+a.xy)*cell; float an=b.y*6.283; d=vec2(cos(an)*d.x+sin(an)*d.y,-sin(an)*d.x+cos(an)*d.y); d.x*=1.+0.7*b.z;
    float ang=atan(d.y,d.x); float x=length(d)/(r*(1.+0.16*sin(ang*3.+b.y*40.)+0.10*sin(ang*5.+b.z*40.)));
    if(x>1.6) continue;
    float t=max(0.,1.-x*x); h=max(h, r*(0.13+0.30*b.z)*pow(t,0.85)+r*0.08*smoothstep(1.6,0.9,x));
  }
  return h;
}
// rms slope the regolith carries at a given wavelength
float roughSlope(float lam){
  float l = log2(lam)/log2(10.);
  return l<-0.6 ? 0.105 : mix(0.105,0.011,clamp((l+0.6)/2.2,0.,1.))*(l>1.6?exp2(-(l-1.6)*1.2):1.);
}
float roughOctave(vec2 p, float lam, uint seed){
  // domain-warped, clumpy at centimetre scale
  float ra=float(seed%17u)*0.37+0.4; mat2 m = mat2(cos(ra),sin(ra),-sin(ra),cos(ra));
  vec2 q = m*p/lam;
  float n = gnoise(q,seed);
  float clump = lam<0.25 ? 1. : 0.;
  n = mix(n, 0.55-1.6*abs(gnoise(q*0.83+7.3,seed+9u))+n*0.6, clump*0.55);
  float patchy = 0.55+0.9*smoothstep(-0.5,0.6,gnoise(p/(lam*9.),seed+31u));
  return n*lam*0.30*roughSlope(lam)*patchy;
}
uniform vec4 uBig[4]; // x,z,r,depth
float bigCraters(vec2 p, float s){
  float h=0.;
  for(int i=0;i<4;i++){
    vec4 c=uBig[i];
    if(!(c.z>=12.*s && c.z<24.*s)) continue;
    vec2 d=p-c.xy; float ang=atan(d.y,d.x);
    float wob=1.+0.05*sin(ang*2.+1.)+0.035*sin(ang*3.+2.)+0.03*sin(ang*5.+float(i))+0.02*sin(ang*11.);
    float x=length(d)/(c.z*wob);
    float rim=c.w*0.24;
    float inner=-c.w+(c.w+rim)*pow(smoothstep(0.12,1.03,x),1.25);
    h += x<1.03? inner : rim*exp(-(x-1.03)*2.6)*smoothstep(4.,1.5,x);
  }
  return h;
}
float octaveFor(vec2 p, int l, float s){   // everything first resolved at level l
  float h = craterOctave(p, s*12., 100u+uint(l)*7u);
  if(l<9) h += craterOctave(p+s*77., s*12., 500u+uint(l)*7u)*0.8;
  if(l>9) h *= 0.55;
  if(l<4) h += clodOctave(p, s*8., clodDens(l), 2100u+uint(l)*5u);
  h += roughOctave(p, s*11., 900u+uint(l)*3u)+roughOctave(p, s*17., 1300u+uint(l)*3u);
  return h;
}
float smallOctaves(vec2 p, int l, float s){
  float s1=s*0.5, s2=s*0.25;
  float h = (l>0? octaveFor(p,l-1,s1) : clodOctave(p,s1*8.,0.26,2050u)+roughOctave(p,s1*11.,890u)+roughOctave(p,s1*17.,1290u));
  h += (l>1? (l<6?clodOctave(p, s2*8., clodDens(l-2), 2100u+uint(l-2)*5u):0.)+craterOctave(p, s2*12., 100u+uint(l-2)*7u)+roughOctave(p, s2*11., 900u+uint(l-2)*3u)+roughOctave(p, s2*17., 1300u+uint(l-2)*3u)
           : clodOctave(p,s2*8.5,0.5,2090u+uint(l))+roughOctave(p,s2*11.,880u)*1.3);
  return h;
}
`;

const BASE_FRAG = /* glsl */`
${LEVEL_COMMON}
${FEATURES}
uniform sampler2DArray uBase; uniform int uL; uniform vec2 uO, uOC; uniform bool uTop;
out vec4 o;
vec4 cubic(float v){ vec4 n=vec4(1.,2.,3.,4.)-v; vec4 s=n*n*n; float x=s.x, y=s.y-4.*s.x, z=s.z-4.*s.y+6.*s.x; return vec4(x,y,z,6.-x-y-z)/6.; }
float bicubic(vec2 st,int l){
  st-=0.5; vec2 f=fract(st); st-=f;
  vec4 xc=cubic(f.x), yc=cubic(f.y);
  float r=0.;
  for(int j=0;j<4;j++) for(int i=0;i<4;i++)
    r += texelFetch(uBase, ivec3(clamp(ivec2(st)+ivec2(i-1,j-1),ivec2(0),ivec2(uN)-1), l),0).r*xc[i]*yc[j];
  return r;
}
uniform vec4 uFix[4]; // soil pushed up or squeezed down under the footpads: x,z,height. Added at one level, the finer ones inherit it
void main(){
  float s=texel(uL); vec2 p=uO+gl_FragCoord.xy*s;
  float h;
  if(uTop){
    h = 26.*gnoise(p/5200.,1u)+14.*gnoise(p/2300.,2u)+4.*gnoise(p/900.,3u);
    // keep the landing plain level, like the real mare site
    float d=length(p-vec2(0.,-40.));
    h *= smoothstep(300.,3800.,d);
  } else h = bicubic((p-uOC)/texel(uL+1), uL+1);
  h += octaveFor(p,uL,s)+bigCraters(p,s);
  if(uL==FIXL) for(int i=0;i<4;i++) h+=uFix[i].z*(1.-smoothstep(.55,2.5,length(p-uFix[i].xy)));
  o = vec4(h,0.,0.,1.);
}`;

const HEIGHT_FRAG = /* glsl */`
${LEVEL_COMMON}
${FEATURES}
uniform sampler2D uB0; uniform int uL; uniform vec2 uO;
out vec4 o;
void main(){
  float s=texel(uL); vec2 p=uO+gl_FragCoord.xy*s;
  o = vec4(texelFetch(uB0, ivec2(gl_FragCoord.xy),0).r + smallOctaves(p,uL,s),0.,0.,1.);
}`;

// sweep pass: S(x) = max(S(x), S(x+k)-k*s*tan)  -> prefix maximum toward the sun in log steps
const SWEEP_FRAG = /* glsl */`
uniform sampler2D uSrc; uniform int uK; uniform float uDrop; uniform float uS; uniform bool uInit; uniform float uN;
out vec4 o;
void main(){
  ivec2 c=ivec2(gl_FragCoord.xy); ivec2 e=c+ivec2(0,uK); bool inb=e.y<int(uN);
  if(uInit){ float h=inb?texelFetch(uSrc,e,0).r-float(uK)*uDrop:-1e6; o=vec4(h,float(uK)*uS,0.,1.); return; }
  vec2 a=texelFetch(uSrc,c,0).rg; if(inb){ vec2 b=texelFetch(uSrc,e,0).rg; b.x-=float(uK)*uDrop; b.y+=float(uK)*uS; if(b.x>a.x) a=b; }
  o=vec4(a,0.,1.);
}`;

const FINAL_FRAG = /* glsl */`
${LEVEL_COMMON}
${BASE_LOOKUP}
uniform sampler2D uH, uSweep, uB0; uniform sampler2DArray uBase, uData; uniform int uL; uniform vec2 uO, uOC; uniform bool uTop; uniform float uDrop; uniform vec3 uSun;
out vec4 o;
float H(ivec2 c){ return texelFetch(uH,clamp(c,ivec2(0),ivec2(uN)-1),0).r; }
void main(){
  ivec2 c=ivec2(gl_FragCoord.xy); float s=texel(uL);
  float h=H(c), hx=(H(c+ivec2(1,0))-H(c-ivec2(1,0)))/(2.*s), hz=(H(c+ivec2(0,1))-H(c-ivec2(0,1)))/(2.*s);
  vec2 sw=texelFetch(uSweep,c,0).rg;
  float base=texelFetch(uB0,c,0).r;
  float far=-1e5;
  ivec2 fc=c+ivec2(0,2);
  if(fc.y<int(uN)){ far=texelFetch(uSweep,fc,0).r-2.*uDrop; }
  float coarseS=-1e5;
  if(!uTop){
    vec2 uv=(uO+gl_FragCoord.xy*s-uOC)/(texel(uL+1)*uN);
    coarseS = textureLod(uData,vec3(uv,float(uL+1)),0.).a + baseT(uBase,vec3(uv,float(uL+1)));
  }
  // penumbra from the 0.53 degree solar disc
  float v1=1.-smoothstep(-0.5,0.5,(sw.x-h)/(sw.y*0.0105+s*0.12));
  float v2=1.-smoothstep(-0.5,0.5,(coarseS-h)/(s*64.*0.0105+s*0.3));
  vec3 n=normalize(vec3(-hx,1.,-hz));
  float E=max(0.,dot(n,uSun))*min(v1,v2);
  o=vec4(clamp(vec2(hx,hz),-4.,4.),E,clamp(max(far,coarseS)-base,-2000.,2000.));
}`;

// Boot prints and pad marks pressed into the fine levels.
const PRINT_VERT = /* glsl */`
precision highp float;
in vec3 position; in vec4 aP; in vec4 aQ; uniform vec2 uO; uniform float uExt; out vec2 vq; flat out vec4 vQ;
void main(){ vq=position.xy*vec2(1.5,1.35); vec2 l=vq*aQ.xy; float c=cos(aP.z),s=sin(aP.z);
  vec2 w=aP.xy+vec2(c*l.x+s*l.y,-s*l.x+c*l.y); vQ=vec4(aP.w,aQ.zw,0.); gl_Position=vec4((w-uO)/uExt*2.-1.,0.,1.); }`;
const PRINT_FRAG = /* glsl */`
precision highp float; in vec2 vq; flat in vec4 vQ; out vec4 o;
float h1(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
void main(){ // aQ = halfWidth, halfLength, kind, side ; vq in units of the half sizes
  vec2 q=vq; float depth=vQ.x;
  float h=0.;
  if(vQ.y<0.5){
    float sd=vQ.x*9137., y=q.y, w=mix(0.90,1.,smoothstep(-1.,0.45,y))-0.085*exp(-pow((y+0.10)*3.2,2.));
    float bend=0.06*vQ.z*sin(y*1.7), sx=(q.x-bend)/w; float e=pow(pow(abs(sx),2.7)+pow(abs(y),3.4),1./2.8), rag=(vn(q*vec2(4.,9.)+sd)-.5)*.05;
    float inside=1.-smoothstep(0.93,1.0,e+rag);
    float ph=y*4.6, fr=abs(fract(ph)-.5)*2.; float rib=smoothstep(.30,.52,fr)*(1.-smoothstep(.80,.88,abs(sx)))*(1.-smoothstep(.86,.92,abs(y))); // nine cross bars of the lunar overshoe leave ridges between them
    rib*=.80+.35*vn(vec2(q.x*3.,floor(ph+.5)*5.)+sd);
    float tilt=1.+.22*sx*vQ.z+.16*y;
    float lip=exp(-pow((e-1.13)*7.,2.))*pow(vn(q*vec2(5.,11.)+sd+30.),1.3)*1.5, clod=smoothstep(.66,.86,vn(q*vec2(9.,21.)+sd+70.))*exp(-pow((e-1.24)*4.,2.));
    h=-depth*inside*tilt*(1.-.56*rib)+depth*(.42*lip+.55*clod);
  } else if(vQ.y>1.5){ // scoop trench: ragged cut, deeper at the far end, crumbs pushed to the sides and ahead
    vec2 t=q*1.3; float sd=vQ.z*7.3; float n=vn(t*2.6+sd+20.)*.42+vn(t*6.+sd+50.)*.20-.31; float e=length(t*vec2(1.,.95))+n;
    float cut=(1.-smoothstep(.30,1.04,e))*mix(.35,1.,smoothstep(-1.,.55,t.y)); float cr=vn(t*vec2(9.,16.)+sd+80.);
    float berm=exp(-pow((e-1.20)*4.6,2.))*(.12+.95*pow(vn(t*7.+sd+140.),1.6))*mix(.45,1.15,smoothstep(-.6,.9,t.y));
    float fade=(1.-smoothstep(1.22,1.48,abs(q.x)))*(1.-smoothstep(1.10,1.33,abs(q.y)));
    h=depth*(-cut*(.86+.22*cr)+berm*.42)*fade;
  } else {
    float r=length(q);
    h = -depth*(1.-smoothstep(0.9,1.02,r)) + depth*0.9*exp(-pow((r-1.10)*9.,2.))*(0.7+0.3*sin(atan(q.y,q.x)*9.));
  }
  o=vec4(h,0.,0.,1.);
}`;

const PROBE_FRAG = /* glsl */`
${LEVEL_COMMON}
${FEATURES}
${BASE_LOOKUP}
uniform sampler2DArray uBase; uniform vec2 uOrigins[LEVELS]; uniform int uL; uniform vec2 uC; uniform float uStep;
out vec4 o;
void main(){
  vec2 p=uC+(floor(gl_FragCoord.xy)-32.)*uStep;
  int l=uL; vec2 uv; // finest level that really covers this point: the levels are centred on the camera, the question may be about somebody far away
  for(int i=0;i<LEVELS;i++){ uv=(p-uOrigins[l])/(texel(l)*uN); vec2 e=min(uv,1.-uv); if(min(e.x,e.y)>.012||l>=LEVELS-1) break; l++; }
  float h=baseT(uBase,vec3(uv,float(l)));
  o=vec4(h,0.,0.,1.);
}`;

// Shared by every material that needs terrain height or baked sun visibility.
export const TERRAIN_SAMPLE = /* glsl */`
#define LEVELS ${LEVELS}
${BASE_LOOKUP}
uniform highp sampler2DArray uBase; uniform highp sampler2DArray uData; uniform vec2 uOrigins[LEVELS]; uniform float uN; uniform float uLmin; uniform vec3 uCam;
float tTexel(float l){ return ${S0.toFixed(4)}*exp2(l); }
float tLevel(vec2 p){
  vec2 d=abs(p-uCam.xz); float m=max(d.x,d.y);
  return max(uLmin, log2(max(m,1e-4)/(uN*0.36*${S0.toFixed(4)}))+1.);
}
vec3 tUv(vec2 p,int l){ return vec3((p-uOrigins[l])/(tTexel(float(l))*uN), float(l)); }
float tHeightL(vec2 p,float lf){
  lf=clamp(lf,0.,float(LEVELS-1)); int l=int(floor(lf)); float f=smoothstep(0.55,1.,lf-float(l));
  float h=baseT(uBase,tUv(p,l));
  if(f>0. && l<LEVELS-1) h=mix(h,baseT(uBase,tUv(p,l+1)),f);
  return h;
}
float terrainSun(vec3 w){ // sun visibility for an object point at world position w
  float lf=clamp(tLevel(w.xz),0.,float(LEVELS-1)); int l=int(floor(lf)); vec3 uv=tUv(w.xz,l);
  float S=textureLod(uData,uv,0.).a+baseT(uBase,uv);
  float soft=0.03+tTexel(float(l))*0.6;
  return 1.-smoothstep(-soft,soft,S-w.y);
}
`;

export class Terrain {
  constructor(renderer, { N = 1536 } = {}) {
    this.r = renderer; this.N = N;
    const arr = (fmt, type, mips) => {
      const rt = new THREE.WebGLArrayRenderTarget(N, N, LEVELS, { depthBuffer: false });
      Object.assign(rt.texture, { format: fmt, type, minFilter: mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter,
        magFilter: THREE.LinearFilter, generateMipmaps: mips, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, colorSpace: THREE.NoColorSpace });
      if (mips) rt.texture.anisotropy = Math.min(16, renderer.capabilities.getMaxAnisotropy());
      return rt;
    };
    this.base = arr(THREE.RedFormat, THREE.FloatType, false); if (!FLOAT_LINEAR) this.base.texture.minFilter = this.base.texture.magFilter = THREE.NearestFilter;
    this.data = arr(THREE.RGBAFormat, THREE.HalfFloatType, true);
    const tmp = (fmt, depth = false) => new THREE.WebGLRenderTarget(N, N, { format: fmt, type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: depth, generateMipmaps: false });
    this.tmpBase = tmp(THREE.RedFormat); this.tmpData = new THREE.WebGLRenderTarget(N, N, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.H = tmp(THREE.RedFormat); this.Hc = tmp(THREE.RedFormat, true);
    this.sw = [tmp(THREE.RGFormat), tmp(THREE.RGFormat)];
    this.origins = Array.from({ length: LEVELS }, () => new THREE.Vector2(1e9, 1e9));
    this.shared = {
      uBase: { value: this.base.texture }, uData: { value: this.data.texture }, uOrigins: { value: this.origins },
      uN: { value: N }, uLmin: { value: 0 }, uCam: { value: new THREE.Vector3() },
    };
    const big = [
      new THREE.Vector4(WEST.x, WEST.z, WEST.r, 22), new THREE.Vector4(LITTLE_WEST.x, LITTLE_WEST.z, LITTLE_WEST.r, 4.6),
      new THREE.Vector4(74, -205, 24, 3.2), new THREE.Vector4(-8, -146, 5.2, 0.7)];
    const U = o => ({ uN: { value: N }, uL: { value: 0 }, uO: { value: new THREE.Vector2() }, uOC: { value: new THREE.Vector2() }, uTop: { value: false }, uBig: { value: big }, ...o });
    this.fix = [0, 1, 2, 3].map(() => new THREE.Vector4()); this.mBase = makePass(BASE_FRAG.replace('FIXL', '6'), U({ uBase: this.shared.uBase, uFix: { value: this.fix } }));
    this.mH = makePass(HEIGHT_FRAG, U({ uB0: { value: this.tmpBase.texture } }));
    this.mCopy = makePass('uniform sampler2D uSrc; out vec4 o; void main(){ o=texelFetch(uSrc,ivec2(gl_FragCoord.xy),0); }', { uSrc: { value: null } });
    this.mSweep = makePass(SWEEP_FRAG, { uSrc: { value: null }, uK: { value: 1 }, uDrop: { value: 0 }, uS: { value: 0 }, uInit: { value: false }, uN: { value: N } });
    this.mFinal = makePass(FINAL_FRAG, U({ uH: { value: this.H.texture }, uSweep: { value: null }, uB0: { value: this.tmpBase.texture }, uBase: this.shared.uBase, uData: this.shared.uData, uDrop: { value: 0 }, uSun: { value: SUN_DIR } }));
    this.mProbe = makePass(PROBE_FRAG, U({ uBase: this.shared.uBase, uOrigins: this.shared.uOrigins, uC: { value: new THREE.Vector2() }, uStep: { value: 0.25 } }));
    this.probeRT = new THREE.WebGLRenderTarget(64, 64, { format: THREE.RGBAFormat, type: THREE.FloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.probeBuf = new Float32Array(64 * 64 * 4);
    this.probe = null;
    this.rockCaster = null;   // set by Rocks: (level, origin, extent) => render into current target
    this._initPrints();
    this._initMesh();
    this.dirty = new Set(); this.uDy = { value: 0 };
  }

  _initPrints() {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    this.pA = new THREE.InstancedBufferAttribute(new Float32Array(MAX_PRINTS * 4), 4);
    this.pB = new THREE.InstancedBufferAttribute(new Float32Array(MAX_PRINTS * 4), 4);
    g.setAttribute('aP', this.pA); g.setAttribute('aQ', this.pB); g.instanceCount = 0;
    this.printGeo = g; this.printCount = 0; this.printHead = 0;
    const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: PRINT_VERT, fragmentShader: PRINT_FRAG, uniforms: { uO: { value: new THREE.Vector2() }, uExt: { value: 1 } },
      depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, side: THREE.DoubleSide });
    this.printMesh = new THREE.Mesh(g, m); this.printMesh.frustumCulled = false;
    this.printScene = new THREE.Scene(); this.printScene.add(this.printMesh);
  }
  // brings the ground under the four pads (world x,z) up or down by d and rebuilds the levels that show it, coarse to fine
  fitPads(w, d) {
    const c = this.shared.uCam.value; w.forEach((p, i) => { const f = this.fix[i], same = Math.hypot(f.x - p[0], f.y - p[1]) < .05; f.set(p[0], p[1], (same ? f.z : 0) + d[i], 0); });
    if (Math.max(...d.map(Math.abs)) > .004) { for (let l = 6; l >= Math.max(0, Math.floor(this.shared.uLmin.value)); l--) this.bakeLevel(l, c.x, c.z); this.gen = (this.gen || 0) + 1; this.probe = this.probeB = null; }
  }
  // kind 0 = boot, 1 = round pad
  addPrint(x, z, yaw, depth, halfW, halfL, kind = 0, side = 1) {
    const i = this.printHead; this.printHead = (i + 1) % MAX_PRINTS; this.printCount = Math.min(MAX_PRINTS, this.printCount + 1);
    this.pA.array.set([x, z, yaw, depth], i * 4); this.pB.array.set([halfW, halfL, kind, side], i * 4);
    this.pA.needsUpdate = this.pB.needsUpdate = true; this.printGeo.instanceCount = this.printCount;
    for (let l = 0; l < 5; l++) this.dirty.add(l);
  }

  bakeLevel(l, cx, cz) { if (this.job && this.jobL !== l) this.dirty.add(this.jobL); this.job = null; for (const _ of this._bake(l, cx, cz)); }
  // One level is rebuilt in small steps so that no single frame carries the whole cost; nothing visible changes until the last step.
  *_bake(l, cx, cz) {
    const { r, N } = this, s = S0 * 2 ** l, snap = 32 * s, top = l === LEVELS - 1; this.dirty.delete(l);
    const o = new THREE.Vector2(Math.round(cx / snap) * snap - N * s / 2, Math.round(cz / snap) * snap - N * s / 2);
    const enter = () => { const v = [r.autoClear, r.getRenderTarget()]; r.autoClear = false; return v; }, leave = v => { r.setRenderTarget(v[1]); r.autoClear = v[0]; };
    const bind = m => { m.uniforms.uL.value = l; m.uniforms.uO.value.copy(o); m.uniforms.uTop.value = top; if (!top) m.uniforms.uOC.value.copy(this.origins[l + 1]); };
    let v = enter(); bind(this.mBase); runPass(r, this.mBase, this.tmpBase); leave(v); yield;
    v = enter(); bind(this.mH); runPass(r, this.mH, this.H);
    if (l < 6 && this.printCount) { this.printMesh.material.uniforms.uO.value.copy(o); this.printMesh.material.uniforms.uExt.value = N * s; r.setRenderTarget(this.H); r.render(this.printScene, this._cam || (this._cam = new THREE.Camera())); }
    leave(v); yield;
    v = enter(); let caster = this.H;
    if (this.rockCaster) { this.mCopy.uniforms.uSrc.value = this.H.texture; runPass(r, this.mCopy, this.Hc); r.setRenderTarget(this.Hc); r.clearDepth(); this.rockCaster(l, o, N * s, s); caster = this.Hc; }
    leave(v); yield;
    const drop = s * SUN_TAN, u = this.mSweep.uniforms, steps = top ? 9 : 7; let a = 0;
    v = enter(); u.uDrop.value = drop; u.uS.value = s; u.uInit.value = true; u.uK.value = 1; u.uSrc.value = caster.texture; runPass(r, this.mSweep, this.sw[0]); u.uInit.value = false;
    for (let i = 0; i < steps; i++) { if (i === 2 || i === 5) { leave(v); yield; v = enter(); } u.uK.value = 1 << i; u.uSrc.value = this.sw[a].texture; runPass(r, this.mSweep, this.sw[1 - a]); a = 1 - a; }
    leave(v); yield;
    v = enter(); bind(this.mFinal); this.mFinal.uniforms.uSweep.value = this.sw[a].texture; this.mFinal.uniforms.uDrop.value = drop; runPass(r, this.mFinal, this.tmpData); leave(v); yield;
    v = enter(); this.origins[l].copy(o); this.mCopy.uniforms.uSrc.value = this.tmpBase.texture; runPass(r, this.mCopy, this.base, l); this.mCopy.uniforms.uSrc.value = this.tmpData.texture; runPass(r, this.mCopy, this.data, l); leave(v);
  }

  _center(l) { const s = S0 * 2 ** l, o = this.origins[l]; return [o.x + this.N * s / 2, o.y + this.N * s / 2]; }

  update(cam, height, budget = 2) {
    // finest level worth keeping for this altitude
    const lmin = Math.max(0, Math.log2(Math.max(0.01, height) * 0.00065 / S0));
    this.shared.uCam.value.copy(cam);
    const first = Math.floor(lmin);
    let n = 0, worst = first; const want = [];
    for (let l = LEVELS - 1; l >= first; l--) {
      const s = S0 * 2 ** l, [cx, cz] = this._center(l);
      const off = Math.max(Math.abs(cx - cam.x), Math.abs(cz - cam.z)) / (this.N * s);
      if (off > 0.13) { this.bakeLevel(l, cam.x, cam.z); n++; }
      else if (off > 0.055 || this.dirty.has(l)) want.push([off / 0.13 + (this.dirty.has(l) ? .3 : 0), l]);
    }
    if (budget > 20) { for (const [, l] of want) this.bakeLevel(l, cam.x, cam.z); n += want.length; }
    else for (let k = 0; k < budget; k++) {
      if (!this.job) { if (!want.length) break; want.sort((a, b) => b[0] - a[0]); this.job = this._bake(this.jobL = want.shift()[1], cam.x, cam.z); n++; }
      if (this.job.next().done) this.job = null;
    }
    this.shared.uLmin.value = Math.max(lmin, worst);
    return n;
  }

  // CPU height lookup patch: 64x64 samples around (x,z)
  _drawPatch(x, z, step) {
    const l = Math.max(0, Math.min(LEVELS - 1, Math.ceil(Math.log2(step * 32 / (this.N * S0 * 0.40))))), L = Math.max(l, Math.floor(this.shared.uLmin.value));
    const m = this.mProbe.uniforms; m.uL.value = L; m.uC.value.set(x, z); m.uStep.value = step; const prev = this.r.getRenderTarget(); runPass(this.r, this.mProbe, this.probeRT); this.r.setRenderTarget(prev);
  }
  _take(x, z, step) { const h = new Float32Array(4096); for (let i = 0; i < 4096; i++) h[i] = this.probeBuf[i * 4]; this.probe = { x, z, step, h }; }
  readPatch(x, z, step = 0.25) { this._drawPatch(x, z, step); this.r.readRenderTargetPixels(this.probeRT, 0, 0, 64, 64, this.probeBuf); this._take(x, z, step); }
  // fetch the next patch without stalling the GPU, well before the current one runs out
  prefetch(x, z, vx = 0, vz = 0) {
    const p = this.probe, step = this.probeStep || 0.25; if (!p || this.pend || (p.step === step && Math.max(Math.abs(x - p.x), Math.abs(z - p.z)) < step * 9)) return;
    const v = Math.hypot(vx, vz) || 1, k = Math.min(step * 8, v * .5) / v, cx = x + vx * k, cz = z + vz * k; this._drawPatch(cx, cz, step); this.pend = true; const id = this.gen = (this.gen || 0) + 1;
    this.r.readRenderTargetPixelsAsync(this.probeRT, 0, 0, 64, 64, this.probeBufA ||= new Float32Array(64 * 64 * 4)).then(b => { this.pend = false; if (id !== this.gen || (this.probeStep || 0.25) !== step) return; const t = this.probeBuf; this.probeBuf = b; this._take(cx, cz, step); this.probeBuf = t; }, () => { this.pend = false; });
  }
  // the same for a second place (Aldrin, the film camera): own patch, so that two walkers do not push each other's out
  heightB(x, z, step = .1) { const c = (p) => p && p.step === step && Math.abs(x - p.x) < step * 30 && Math.abs(z - p.z) < step * 30; if (c(this.probe)) return this._sample(this.probe, x, z); if (!c(this.probeB)) { const P = this.probe; this._drawPatch(x, z, step); this.r.readRenderTargetPixels(this.probeRT, 0, 0, 64, 64, this.probeBuf); this._take(x, z, step); this.probeB = this.probe; this.probe = P; } return this._sample(this.probeB, x, z); }
  prefetchB(x, z, vx = 0, vz = 0, step = .1) {
    const p = this.probeB; if (!p || p.step !== step || this.pendB || Math.max(Math.abs(x - p.x), Math.abs(z - p.z)) < step * 11) return; const v = Math.hypot(vx, vz) || 1, k = Math.min(step * 10, v) / v, cx = x + vx * k, cz = z + vz * k; this._drawPatch(cx, cz, step); this.pendB = true;
    this.r.readRenderTargetPixelsAsync(this.probeRT, 0, 0, 64, 64, this.probeBufC ||= new Float32Array(64 * 64 * 4)).then(b => { this.pendB = false; if (this.probeB !== p) return; const h = new Float32Array(4096); for (let i = 0; i < 4096; i++) h[i] = b[i * 4]; this.probeB = { x: cx, z: cz, step, h }; }, () => { this.pendB = false; });
  }
  height(x, z) {
    const p = this.probe;
    if (!p || (p.step !== (this.probeStep || p.step) && !this.pend) || Math.abs(x - p.x) > p.step * 30 || Math.abs(z - p.z) > p.step * 30) { this.gen = (this.gen || 0) + 1; this.readPatch(x, z, this.probeStep || 0.25); return this.height(x, z); }
    return this._sample(p, x, z);
  }
  _sample(p, x, z) {
    const u = (x - p.x) / p.step + 32, v = (z - p.z) / p.step + 32, i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, h = p.h;
    const a = h[j * 64 + i], b = h[j * 64 + i + 1], c = h[(j + 1) * 64 + i], d = h[(j + 1) * 64 + i + 1];
    return (a + (b - a) * f) * (1 - g) + (c + (d - c) * f) * g;
  }

  _initMesh() {
    const Q = 32, g = new THREE.InstancedBufferGeometry(), pos = [], idx = [];
    for (let j = 0; j <= Q; j++) for (let i = 0; i <= Q; i++) pos.push(i / Q, 0, j / Q);
    for (let j = 0; j < Q; j++) for (let i = 0; i < Q; i++) { const a = j * (Q + 1) + i, b = a + 1, c = a + Q + 1, d = c + 1; if ((i + j) & 1) idx.push(a, c, b, b, c, d); else idx.push(a, c, d, a, d, b); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    this.nodes = new THREE.InstancedBufferAttribute(new Float32Array(3 * 6000), 3); this.nodes.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aNode', this.nodes); g.instanceCount = 0;
    this.geo = g;
    this.material = null; this.mesh = null;
    this._f = new THREE.Frustum(); this._m = new THREE.Matrix4(); this._b = new THREE.Box3();
  }

  buildLOD(camera, groundY) {
    this._m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); this._f.setFromProjectionMatrix(this._m);
    const c = camera.position, out = this.nodes.array; let n = 0;
    const dy = Math.max(0, c.y - groundY - 2);
    const visit = (x, z, size) => {
      const dx = Math.max(x - c.x, 0, c.x - x - size), dz = Math.max(z - c.z, 0, c.z - z - size);
      const d = Math.hypot(dx, dz, dy);
      const drop = d * d / (2 * R_MOON);
      this._b.min.set(x, groundY - 60 - drop - size * 0.05, z); this._b.max.set(x + size, groundY + 45, z + size);
      if (!this._f.intersectsBox(this._b)) return;
      if (size > 1 && d < size * 2.4) { const h = size / 2; visit(x, z, h); visit(x + h, z, h); visit(x, z + h, h); visit(x + h, z + h, h); return; }
      if (n < 6000) { out[n * 3] = x; out[n * 3 + 1] = z; out[n * 3 + 2] = size; n++; }
    };
    const R = 8192, gx = Math.floor(c.x / R) * R, gz = Math.floor(c.z / R) * R;
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) visit(gx + i * R, gz + j * R, R);
    this.geo.instanceCount = n; this.nodes.needsUpdate = true;
    this.nodeCount = n;
  }
}

export const MORPH_VERT = /* glsl */`
vec2 morphNode(vec3 node, vec2 q, float dy){
  // CDLOD morph: odd vertices slide onto the parent grid before the node is merged
  vec2 w=node.xy+q*node.z;
  float d=length(vec3(w-uCam.xz,dy));
  float k=smoothstep(node.z*3.85,node.z*4.7,d);
  vec2 f=fract(q*16.)*2./32.;
  return node.xy+(q-f*k)*node.z;
}`;
