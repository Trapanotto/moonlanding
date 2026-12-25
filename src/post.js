// HDR pipeline: MSAA scene target -> bloom pyramid -> film-style grade.
import * as THREE from 'three';
import { makePass, runPass } from './gpu.js';
export class Post {
  constructor(renderer, samples = 4) {
    this.r = renderer; this.samples = samples; this.N = 6; this.mips = [];
    this.mDown = makePass(`uniform sampler2D t; uniform vec2 px; uniform float first; out vec4 o;
      vec3 s(vec2 d){ vec3 c=max(texture(t,vUv+d*px).rgb,0.); if(first>.5){ c=min(c,vec3(40.)); float l=max(c.r,max(c.g,c.b)); c*=1./(1.+l*0.12);} return c; }
      void main(){ vec3 a=s(vec2(0))*.125; a+=(s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))*.125;
        a+=(s(vec2(-2,0))+s(vec2(2,0))+s(vec2(0,-2))+s(vec2(0,2)))*.0625; a+=(s(vec2(-2,-2))+s(vec2(2,-2))+s(vec2(-2,2))+s(vec2(2,2)))*.03125; o=vec4(a,1.); }`,
      { t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } });
    this.mUp = makePass(`uniform sampler2D t; uniform vec2 px; uniform float k; out vec4 o;
      void main(){ vec3 a=texture(t,vUv).rgb*4.; a+=(texture(t,vUv+vec2(1,0)*px).rgb+texture(t,vUv-vec2(1,0)*px).rgb+texture(t,vUv+vec2(0,1)*px).rgb+texture(t,vUv-vec2(0,1)*px).rgb)*2.;
        a+=texture(t,vUv+px).rgb+texture(t,vUv-px).rgb+texture(t,vUv+vec2(1,-1)*px).rgb+texture(t,vUv+vec2(-1,1)*px).rgb; o=vec4(a/16.*k,1.); }`,
      { t: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } }, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
    this.u = { t: { value: null }, b: { value: null }, exposure: { value: 0.85 }, time: { value: 0 }, fade: { value: 0 }, visor: { value: 0 }, asp: { value: 1 },
      sunUv: { value: new THREE.Vector3(0, 0, 0) }, tpx: { value: new THREE.Vector2() }, sharp: { value: 0 }, shake: { value: 0 }, bloom: { value: 0.012 }, still: { value: 0 }, desat: { value: 0 }, ao: { value: null }, aoK: { value: 0 } };
    // screen-space ambient occlusion for the cabin: hemisphere samples at two radii, then a depth-aware blur
    this.mAO = makePass(`uniform highp sampler2D d; uniform vec2 px,tn; uniform vec2 nf; out vec4 o;
      float lz(float z){ return nf.x*nf.y/(nf.y-z*(nf.y-nf.x)); }
      vec3 P(vec2 u){ float z=lz(texture(d,u).r); return vec3((u*2.-1.)*tn*z,-z); }
      void main(){ float z0=texture(d,vUv).r; if(z0>=.99999){ o=vec4(1.); return; } vec3 p=P(vUv); vec3 a=P(vUv+vec2(px.x,0.))-p,b=p-P(vUv-vec2(px.x,0.)),c=P(vUv+vec2(0.,px.y))-p,e=p-P(vUv-vec2(0.,px.y)); vec3 dx=abs(a.z)<abs(b.z)?a:b, dy=abs(c.z)<abs(e.z)?c:e; vec3 n=normalize(cross(dx,dy));
        vec2 g=floor(gl_FragCoord.xy); float r0=fract(52.9829189*fract(dot(g,vec2(.06711056,.00583715)))); float occ=0.,w=0.;
        for(int i=0;i<20;i++){ float t=(float(i)+r0)/20.; float an=float(i)*2.39996+r0*6.2832; bool big=(i&1)==0; float R=big?.13:.028; float rr=R*sqrt(t); vec2 off=vec2(cos(an),sin(an))*rr/(tn*-p.z)*.5; float mx=.16; off*=min(1.,mx/max(length(off),1e-5)); vec3 v=P(vUv+off)-p; float l=length(v); float h=max(0.,dot(v,n)/max(l,1e-4)-.10); float k=big?1.:.8; occ+=k*h*smoothstep(R*1.6,R*.35,l); w+=k; }
        float A=clamp(1.-occ/w*2.1,0.,1.); o=vec4(A); }`, { d: { value: null }, px: { value: new THREE.Vector2() }, tn: { value: new THREE.Vector2() }, nf: { value: new THREE.Vector2() } });
    this.mAOb = makePass(`uniform sampler2D t; uniform highp sampler2D d; uniform vec2 dir; uniform vec2 nf; out vec4 o; float lz(float z){ return nf.x*nf.y/(nf.y-z*(nf.y-nf.x)); }
      void main(){ float z=lz(texture(d,vUv).r),s=0.,w=0.; for(int i=-4;i<=4;i++){ vec2 u=vUv+dir*float(i); float k=exp(-float(i*i)*.09)*max(1e-4,1.-abs(lz(texture(d,u).r)-z)/(z*.03)); s+=texture(t,u).r*k; w+=k; } o=vec4(s/w); }`, { t: { value: null }, d: { value: null }, dir: { value: new THREE.Vector2() }, nf: { value: new THREE.Vector2() } });
    this.mOut = makePass(`uniform sampler2D t,b,ao; uniform float aoK; uniform float exposure,time,fade,visor,asp,bloom,still,desat; uniform vec3 sunUv; uniform vec2 tpx; uniform float sharp; out vec4 o;
      vec3 tm(vec3 x){ return x/(1.+max(x.r,max(x.g,x.b))); }
      float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      // photographic shoulder with an Ektachrome-like toe
      vec3 film(vec3 x){ x=max(x,0.); vec3 y=1.-exp(-x*(0.86+0.55*x)); float m=max(x.r,max(x.g,x.b)); float k=1.-exp(-m*(0.86+0.55*m)); vec3 hue=x/max(m,1e-4)*k; float hot=smoothstep(2.5,14.,m); return mix(mix(y,hue,0.72),vec3(k),hot*0.55); }
      void main(){
        vec2 q=vUv-.5; float r2=dot(q*vec2(asp,1.),q*vec2(asp,1.));
        vec2 uv=vUv;
        vec3 c;
        float ca=0.0007*r2*2.; // faint lateral colour of real glass
        c=texture(t,uv).rgb; { float R=texture(t,uv+q*ca).r, B=texture(t,uv-q*ca).b; c=mix(vec3(R,c.g,B),c,smoothstep(1.5,5.,max(max(R,B),max(c.r,c.b)))); }
        c=min(max(c,0.),vec3(400.));
        if(sharp>0.){ // contrast-adaptive sharpening of the enlarged scene, in a compressed range so that highlights do not ring
          vec3 a=tm(max(texture(t,uv+vec2(tpx.x,0.)).rgb,0.)*2.),b=tm(max(texture(t,uv-vec2(tpx.x,0.)).rgb,0.)*2.),d=tm(max(texture(t,uv+vec2(0.,tpx.y)).rgb,0.)*2.),e=tm(max(texture(t,uv-vec2(0.,tpx.y)).rgb,0.)*2.),m=tm(c*2.);
          vec3 lo=min(m,min(min(a,b),min(d,e))),hi=max(m,max(max(a,b),max(d,e))); vec3 w=-sqrt(clamp(min(lo,1.-hi)/max(hi,1e-4),0.,1.))*sharp; vec3 q2=clamp((m+(a+b+d+e)*w)/(1.+4.*w),lo*.6,min(hi*1.25,vec3(.995))); c=mix(q2/(1.-max(q2.r,max(q2.g,q2.b)))*.5,c,smoothstep(3.,8.,max(c.r,max(c.g,c.b)))); }
        if(aoK>0.){ float A=texture(ao,uv).r; A=mix(1.,A,aoK*smoothstep(9.,1.5,max(c.r,max(c.g,c.b)))); c*=mix(vec3(A),vec3(1.),.10*(1.-A)); }
        vec3 bl=texture(b,uv).rgb;
        c=c+bl*bloom;
        if(sunUv.z>0.){ // veiling glare + aperture ghosts when the sun is in frame
          vec2 s=sunUv.xy, d=(uv-s)*vec2(asp,1.); float l=length(d);
          c+=mix(vec3(.62,.80,1.),vec3(1.,.97,.92),exp(-l*5.))*sunUv.z*(0.05/(0.02+l*l*12.)*0.24+0.0013);
          { float an=atan(d.y,d.x); c+=vec3(1.,.97,.92)*sunUv.z*(5.*exp(-l*l*3000.)+.030*exp(-l*5.4)*(pow(abs(cos(an*3.+.5)),90.)+.6*pow(abs(cos(an*3.+1.63)),240.))*smoothstep(.0,.03,l)); }
          for(int i=0;i<5;i++){ float k=float(i)*0.42-0.55; vec2 g=(uv-(.5+(.5-s)*k))*vec2(asp,1.); float R=0.018+0.022*fract(float(i)*.618+.2); float a=abs(atan(g.y,g.x)); 
            float hexr=length(g)*(1.+.05*cos(a*6.)); c+=mix(vec3(.25,.45,1.),vec3(.35,1.,.6),fract(float(i)*.37))*sunUv.z*0.012*smoothstep(R,R*.86,hexr)*(.4+.6*smoothstep(R*.3,R,hexr)); } }
        c*=exposure;
        c*=1.-r2*0.34;
        if(visor>0.){ // helmet edge and faint gold visor tint
          vec2 v=(vUv-.5)*vec2(asp,1.); float e=pow(pow(abs(v.x)/(asp*.545),3.2)+pow(abs(v.y+.02)/.60,3.2),1./3.2);
          float m=smoothstep(.93,1.035,e)*visor; vec3 rim=vec3(.0036,.0034,.0030)*(1.+1.2*smoothstep(1.1,.98,e));
          c=mix(c*mix(vec3(1.),vec3(1.0,.985,.945),visor),rim,m); }
        vec3 y=film(c);
        float g=dot(y,vec3(.2126,.7152,.0722)); y=mix(y,vec3(g),desat);
        y=mix(y*12.92,1.055*pow(max(y,1e-5),vec3(1./2.4))-.055,step(.0031308,y));
        float n=hash(gl_FragCoord.xy+fract(time*7.13)*vec2(911.,357.))+hash(gl_FragCoord.xy*1.31+fract(time*3.7)*vec2(271.,619.))-1.;
        y+=n*(0.012*(1.-.5*g)+1./255.)*(1.-still*0.); 
        o=vec4(y*(1.-fade),1.); }`, this.u);
  }
  setSize(w, h) {
    this.w = w; this.h = h; this.rt?.dispose(); this.mips.forEach(m => m.dispose()); this.mips = [];
    this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: this.samples, depthTexture: null });
    this.rt.depthTexture = new THREE.DepthTexture(w, h, THREE.FloatType);
    this.aoA?.dispose(); this.aoB?.dispose(); const ro = { format: THREE.RedFormat, type: THREE.UnsignedByteType, depthBuffer: false }; this.aoA = new THREE.WebGLRenderTarget(w, h, ro); this.aoB = new THREE.WebGLRenderTarget(w, h, ro);
    let a = w, b = h;
    for (let i = 0; i < this.N; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.mips.push(new THREE.WebGLRenderTarget(a, b, { type: THREE.HalfFloatType, depthBuffer: false })); }
  }
  occlusion(cam) { // cam: the camera whose depth is in the target
    const { r } = this, ac = r.autoClear, d = this.rt.depthTexture, t = Math.tan(cam.fov * Math.PI / 360); r.autoClear = false; let u = this.mAO.uniforms; u.d.value = d; u.px.value.set(1 / this.w, 1 / this.h); u.tn.value.set(t * cam.aspect, t); u.nf.value.set(cam.near, cam.far); runPass(r, this.mAO, this.aoA);
    u = this.mAOb.uniforms; u.d.value = d; u.nf.value.set(cam.near, cam.far); u.t.value = this.aoA.texture; u.dir.value.set(1 / this.w, 0); runPass(r, this.mAOb, this.aoB); u.t.value = this.aoB.texture; u.dir.value.set(0, 1 / this.h); runPass(r, this.mAOb, this.aoA); r.autoClear = ac; this.u.ao.value = this.aoA.texture; this.u.aoK.value = 1;
  }
  finish(target = null) {
    const { r, u } = this, ac = r.autoClear; r.autoClear = false;
    let src = this.rt, sw = this.w, sh = this.h;
    for (let i = 0; i < this.N; i++) { const m = this.mDown.uniforms; m.t.value = src.texture; m.px.value.set(1 / sw, 1 / sh); m.first.value = i ? 0 : 1; runPass(r, this.mDown, this.mips[i]); src = this.mips[i]; sw = src.width; sh = src.height; }
    for (let i = this.N - 1; i > 0; i--) { const m = this.mUp.uniforms; m.t.value = this.mips[i].texture; m.px.value.set(1 / this.mips[i].width, 1 / this.mips[i].height); m.k.value = 0.85; runPass(r, this.mUp, this.mips[i - 1]); }
    u.t.value = this.rt.texture; u.b.value = this.mips[0].texture; u.asp.value = this.w / this.h;
    u.tpx.value.set(1 / this.w, 1 / this.h); { const k = this.w / Math.max(1, target ? this.w : r.domElement.width); u.sharp.value = k > .995 ? .06 : Math.min(.19, .08 + (1 - k) * .28); }
    runPass(r, this.mOut, target); r.autoClear = ac;
  }
}
