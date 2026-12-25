// Engine-blown regolith: grains leave radially on straight, flat ballistic paths (no air, no billowing).
import * as THREE from 'three';
import { TERRAIN_SAMPLE } from './terrain.js';
import { LOCAL_SHADOW } from './regolith.js';
import { NOISE } from './noise.glsl.js';
import { SUN_DIR } from './env.js';
export class Dust {
  constructor(scene, shared, shadow) {
    this.u = { ...shared, ...shadow, uC: { value: new THREE.Vector3() }, uK: { value: 0 }, uT: { value: 0 }, uAlt: { value: 10 }, uFlat: { value: 1 }, uSun: { value: SUN_DIR } };
    const LAY = 9, A = 120, Rn = 40, pos = [], idx = []; const R = 90;
    for (let l = 0; l < LAY; l++) { const b = pos.length / 3; for (let j = 0; j <= Rn; j++) for (let i = 0; i <= A; i++) { const r = 1.0 * Math.pow(R, j / Rn); pos.push(i / A * Math.PI * 2, r, l / (LAY - 1)); } for (let j = 0; j < Rn; j++) for (let i = 0; i < A; i++) { const a = b + j * (A + 1) + i; idx.push(a, a + 1, a + A + 1, a + 1, a + A + 2, a + A + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: this.u, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `${TERRAIN_SAMPLE} uniform vec3 uC; uniform float uAlt,uFlat; out vec3 vP; out vec3 vW; out vec3 vN; void main(){ float a=position.x,r=position.y,l=position.z; vec2 w=uC.xz+vec2(cos(a),sin(a))*r; float lf=tLevel(w)+2.; float h=tHeightL(w,min(lf,float(LEVELS-1))); float el=(0.018+l*l*0.075)*uFlat; vN=normalize(vec3(-cos(a)*el,1.,-sin(a)*el)); float y=max(h,mix(uC.y,h,.7))+0.05+max(0.,r-1.2)*el; vP=position; vW=vec3(w.x,y,w.y); gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`,
      fragmentShader: `in vec3 vP,vW,vN; out vec4 o; uniform float uK,uT,uAlt; uniform vec3 uSun; ${NOISE} ${TERRAIN_SAMPLE} ${LOCAL_SHADOW}
        float pn(vec2 p,float P,uint s){ vec2 f=floor(p); ivec2 i=ivec2(f); f=p-f; vec2 u=f*f*(3.-2.*f); int q=int(P); ivec2 a=ivec2(((i.x%q)+q)%q,i.y),b=ivec2(((i.x+1)%q+q)%q,i.y); return 1.4*mix(mix(dot(grad2(a,s),f),dot(grad2(b,s),f-vec2(1,0)),u.x),mix(dot(grad2(a+ivec2(0,1),s),f-vec2(0,1)),dot(grad2(b+ivec2(0,1),s),f-vec2(1,1)),u.x),u.y); }
        void main(){ float a=vP.x/6.2831853,r=vP.y,l=vP.z; uint s=uint(l*8.+.5)*13u; float lr=log(r);
          // thin rays: strong angular structure, stretched along the flow, racing outward
          float flick=uT*(5.5+l*2.5); float n=pn(vec2(a*23.,lr*1.6-flick*.55),23.,s+1u)*.8+pn(vec2(a*61.,lr*2.2-flick),61.,s+2u)*.7+pn(vec2(a*170.,lr*2.6-flick*1.4),170.,s+3u)*.55+pn(vec2(a*430.,lr*2.4-flick*1.7),430.,s+4u)*.35;
          float ray=.55+.45*pn(vec2(a*13.,uT*.35),13.,s+9u); float dens=pow(clamp(.42+n*1.05,0.,2.2),1.75)*ray*1.45;
          float r0=mix(1.6,5.,smoothstep(1.,18.,uAlt)); float env=smoothstep(r0,r0*2.6,r)*(1.-smoothstep(28.,88.,r)); env*=mix(1.,.45,l);
          vec3 V=normalize(cameraPosition-vW); float gr=abs(dot(V,normalize(vN))), gz=1./max(.10,gr); dens*=smoothstep(.004,.075,gr); float up=(vW.y-cameraPosition.y)/length(vW-cameraPosition); dens*=1.-smoothstep(-.058,-.003,up+.010*sin(vW.x*.21+vW.z*.13)*sin(vW.z*.17-vW.x*.09)); // and one overhead must not draw a second horizon
          // a sheet seen edge-on must not end in a hard line
          float al=1.-exp(-uK*dens*env*.34*min(gz,4.5));
          float cg=dot(V,uSun); float ph=.30+.45*pow(max(cg,0.),2.)+.9*pow(max(-cg,0.),6.); float sh=mix(.10,1.,localSun(vW));
          float selfsh=mix(.42,1.,smoothstep(0.,.7,l))*mix(1.12,.80,clamp(dens*.7,0.,1.)); vec3 c=vec3(1.,.975,.93)*ph*sh*.95*selfsh; o=vec4(c*al,al); }` });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 10; scene.add(this.mesh); this.k = 0;
  }
  update(dt, c, alt, thrust, wall) { const on = thrust > 800 ? Math.pow(Math.max(0, 1 - alt / 34), 1.7) * (1.9 + 2.6 * Math.max(0, 1 - alt / 14)) : 0; this.k += (on - this.k) * Math.min(1, dt * (on < this.k ? (thrust > 800 ? 2.6 : 7) : 1.8)); this.u.uK.value = this.k; this.u.uC.value.copy(c); this.u.uAlt.value = alt; this.u.uT.value = wall; this.mesh.visible = this.k > .004; }
}
