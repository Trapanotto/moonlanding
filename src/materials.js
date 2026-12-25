// Procedural spacecraft materials + the hook that lights standard materials with the baked sun.
import * as THREE from 'three';
import { makePass, runPass, compilePass } from './gpu.js';
import { NOISE } from './noise.glsl.js';
import { TERRAIN_SAMPLE } from './terrain.js';
import { LOCAL_SHADOW } from './regolith.js';

export function lunarize(mat, shared, shadow, { dust = 0, off = .018 } = {}) {
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, shared, shadow);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; centroid varying vec3 vWn;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 wpp=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          wpp=instanceMatrix*wpp;
        #endif
        vWp=(modelMatrix*wpp).xyz; vWn=normalize(mat3(modelMatrix)*objectNormal);`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWp; centroid varying vec3 vWn;\n${TERRAIN_SAMPLE}\n${LOCAL_SHADOW}`)
      .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );',
        `getDirectionalLightInfo( directionalLight, directLight ); { vec3 wn=normalize(vWn)*(gl_FrontFacing?1.:-1.); float gl0=dot(nonPerturbedNormal,directLight.direction); directLight.color*=smoothstep(-.02,.10,gl0)*terrainSun(vWp)*localSun(vWp+wn*${off.toFixed(3)}*(1.+1.4*(1.-smoothstep(.05,.45,gl0)))); }`));
    // triangles smaller than a pixel: take normals inside the triangle, not at the pixel centre beside it
    const cen = (src, n) => src.replace(`#include <${n}>`, THREE.ShaderChunk[n].replace(/varying vec3 vNormal/, 'centroid varying vec3 vNormal').replace(/varying (vec[34]) vColor/g, 'centroid varying $1 vColor'));
    sh.vertexShader = cen(cen(sh.vertexShader, 'normal_pars_vertex'), 'color_pars_vertex'); sh.fragmentShader = cen(cen(sh.fragmentShader, 'normal_pars_fragment'), 'color_pars_fragment');
    if (dust) sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      { float gh=vWp.y-tHeightL(vWp.xz,tLevel(vWp.xz)+1.); float dk=smoothstep(${dust.toFixed(2)},0.,gh)*0.75; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.125,.118),dk); }`);
  };
  mat.customProgramCacheKey = () => 'lunar' + dust + off;
  return mat;
}

const jobs = [];
// draws the pending textures; until then only their shaders are being translated
export const fillTextures = () => { for (const j of jobs.splice(0)) j(); };
function gpuTexture(renderer, size, frag, { srgb = false, uniforms = {} } = {}) {
  const pass = makePass(frag, uniforms), px = new Uint8Array(size * size * 4); compilePass(renderer, pass);
  const t = new THREE.DataTexture(px, size, size);
  jobs.push(() => {
  const rt = new THREE.WebGLRenderTarget(size, size, { type: THREE.UnsignedByteType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 8 });
  const p = renderer.getRenderTarget(); runPass(renderer, pass, rt);
  // read back into an ordinary texture: clones with their own repeat need a shared CPU source
  renderer.readRenderTargetPixels(rt, 0, 0, size, size, px); renderer.setRenderTarget(p); rt.dispose(); pass.dispose(); t.needsUpdate = true; });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.needsUpdate = true; return t;
}

// Height functions are periodic on the unit square.
const PERIODIC = /* glsl */`${NOISE}
vec2 pg(ivec2 c,int P,uint s){ c=((c%P)+P)%P; return grad2(c,s); }
float pn(vec2 p,int P,uint s){ vec2 f=floor(p); ivec2 i=ivec2(f); f=p-f; vec2 u=f*f*f*(f*(f*6.-15.)+10.);
 return 1.4*mix(mix(dot(pg(i,P,s),f),dot(pg(i+ivec2(1,0),P,s),f-vec2(1,0)),u.x),mix(dot(pg(i+ivec2(0,1),P,s),f-vec2(0,1)),dot(pg(i+ivec2(1,1),P,s),f-vec2(1,1)),u.x),u.y); }
`;
const NORMAL_MAIN = k => /* glsl */`out vec4 o; void main(){ float e=1./1024.; float a=H(vUv+vec2(e,0)),b=H(vUv-vec2(e,0)),c=H(vUv+vec2(0,e)),d=H(vUv-vec2(0,e));
 vec3 n=normalize(vec3((b-a)*${k.toFixed(1)},(d-c)*${k.toFixed(1)},1.)); o=vec4(n*.5+.5,1.); }`;

export function makeTextures(renderer) {
  // crumpled film: Voronoi facets with sharp folds, two generations of creasing
  const crinkle = gpuTexture(renderer, 1024, `${PERIODIC}
    float fold(vec2 p,int P,uint s){ ivec2 i=ivec2(floor(p)); vec2 f=fract(p); float b1=9.,b2=9.; vec2 g1=vec2(0); vec2 r1=vec2(0);
      for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ ivec2 c=i+ivec2(x,y); ivec2 w=((c%P)+P)%P; vec3 h=h3(w,s); vec2 d=vec2(x,y)+h.xy-f; float l=dot(d,d); if(l<b1){b2=b1;b1=l;r1=d;g1=h.yz*2.-1.;}else if(l<b2)b2=l; }
      return dot(g1,-r1)*0.9+ (sqrt(b2)-sqrt(b1))*0.35; }
    float H(vec2 u){ vec2 w=vec2(pn(u*3.,3,1u),pn(u*3.,3,2u))*0.05; u+=w; return fold(u*5.,5,3u)*0.5+fold(u*11.+3.,11,4u)*0.24+fold(u*27.,27,5u)*0.09+pn(u*50.,50,7u)*0.01; }
    ${NORMAL_MAIN(26)}`);
  const fabric = gpuTexture(renderer, 1024, `${PERIODIC}
    float H(vec2 u){ float w=0.; w+=sin(u.x*6.28318*220.)*sin(u.y*6.28318*220.)*0.0016; w+=(1.-abs(pn(u*vec2(4.,7.)+pn(u*5.,5,9u)*.4,28,3u)))*0.035; w+=(1.-abs(pn(u*11.,11,4u)))*0.012+pn(u*30.,30,5u)*0.002; return w; }
    ${NORMAL_MAIN(60)}`);
  const sheet = gpuTexture(renderer, 1024, `${PERIODIC} float H(vec2 u){ return pn(u*3.,3,1u)*0.018+pn(u*7.,7,2u)*0.007+pn(u*160.,160,3u)*0.00025; } ${NORMAL_MAIN(60)}`);
  const rough = gpuTexture(renderer, 1024, `${PERIODIC} out vec4 o; void main(){ float a=.5+.35*pn(vUv*5.,5,1u)+.25*pn(vUv*13.,13,2u)+.12*pn(vUv*70.,70,3u); float s=smoothstep(.72,.9,abs(pn(vUv*vec2(90.,9.),90,6u))); o=vec4(1.,clamp(.62+.42*(a-.5)+s*.08,0.,1.),1.,1.); }`);
  const grime = gpuTexture(renderer, 1024, `${PERIODIC} out vec4 o; void main(){ float a=.90+.07*pn(vUv*4.,4,1u)+.05*pn(vUv*11.,11,2u)+.03*pn(vUv*60.,60,3u); o=vec4(vec3(a),1.); }`);
  return { crinkle, fabric, sheet, rough, grime };
}

export function canvasTex(w, h, draw, { srgb = true, aniso = 8 } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h, c);
  const t = new THREE.CanvasTexture(c); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = aniso; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
}
