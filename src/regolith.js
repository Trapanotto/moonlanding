// Lunar regolith reflectance and the terrain surface material.
import * as THREE from 'three';
import { TERRAIN_SAMPLE, MORPH_VERT, R_MOON } from './terrain.js';
import { NOISE } from './noise.glsl.js';
import { SUN_DIR, SUN_I } from './env.js';

// Lommel-Seeliger / Lambert mix with a Hapke-like opposition surge: regolith throws light back
// toward the sun, which gives the bright halo around the observer's own shadow.
import { LITE } from './quality.js';
export const REGOLITH = /* glsl */`
float phaseFn(float cg){
  float g=acos(clamp(cg,-1.,1.));
  float b=0.30; float hg=(1.-b*b)/pow(1.+b*b-2.*b*cos(g),1.5);
  float surge=0.55/(1.+tan(min(g,3.0)*0.5)/0.045)+0.30/(1.+tan(min(g,3.0)*0.5)/0.30);
  return hg*0.62*(1.+surge)+0.16;
}
vec3 regolith(float E,float mu0,float mu,float cg,float alb){
  float ls=0.62/(max(mu0,0.)+max(mu,0.03)+0.22)+0.42;
  vec3 tint=mix(vec3(1.045,1.0,0.935),vec3(1.0,1.0,0.985),smoothstep(0.0,0.9,cg));
  return tint*(${SUN_I.toFixed(1)}*alb*E*ls*phaseFn(cg));
}`;

// Local shadow map of the lander / astronaut, plus dust veil hooks.
export const LOCAL_SHADOW = /* glsl */`
uniform highp sampler2D uShMapA; uniform highp sampler2D uShMapB; uniform mat4 uShMatA,uShMatB; uniform vec4 uShA,uShB; // 1/size, depth range (m), on, width (m)
float shIGN(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(0.06711056,0.00583715)))); }
float shTap(highp sampler2D m,vec2 uv,float z,float px){
  if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.)))) return 1.;
  vec2 p=uv/px-0.5,f=fract(p); ivec2 b=ivec2(floor(p));
  vec4 g=vec4(texelFetch(m,b,0).r,texelFetch(m,b+ivec2(1,0),0).r,texelFetch(m,b+ivec2(0,1),0).r,texelFetch(m,b+ivec2(1,1),0).r);
  vec4 v=max(step(vec4(z),g),step(.9999,g)); return mix(mix(v.x,v.y,f.x),mix(v.z,v.w,f.x),f.y);
}
float shLookup(highp sampler2D m,mat4 M,vec4 I,vec3 w){
  if(I.z<0.5) return 1.;
  vec3 q=(M*vec4(w,1.)).xyz*0.5+0.5;
  float far=max(q.z*I.y*0.0093*0.5,0.02)/I.w; // widest penumbra possible at this range
  if(any(lessThan(q.xy,vec2(-far)))||any(greaterThan(q.xy,vec2(1.+far)))||q.z<0.) return 1.;
  float z=q.z-0.012/I.y, a=shIGN(gl_FragCoord.xy)*6.2831853, bd=0.,bn=0.;
  for(int i=0;i<${LITE ? 7 : 16};i++){ float r=${LITE ? 'sqrt(float(i)/6.)' : 'i<6?.32*sqrt(float(i)/6.):sqrt((float(i)-5.5)/10.)'},t=a+float(i)*2.399963; vec2 u=q.xy+vec2(cos(t),sin(t))*r*far;
    if(any(lessThan(u,vec2(0.)))||any(greaterThan(u,vec2(1.)))) continue; float d=textureLod(m,u,0.).r; if(d<min(z,.9999)){bd+=d;bn+=1.;} }
  if(bn<0.5) return 1.;
  float pen=max((q.z-bd/bn)*I.y*0.0093*0.5/I.w,I.x*mix(2.6,1.1,smoothstep(.5,2.2,distance(cameraPosition,w)))), s=0.; // close to the eye the texels of the map would show
  for(int i=0;i<${LITE ? 7 : 20};i++){ float r=sqrt((float(i)+.5)/${LITE ? 7 : 20}.),t=a+float(i)*2.399963; s+=shTap(m,q.xy+vec2(cos(t),sin(t))*r*pen,z,I.x); }
  return s/${LITE ? 7 : 20}.;
}
float localSun(vec3 w){ return min(shLookup(uShMapA,uShMatA,uShA,w),shLookup(uShMapB,uShMatB,uShB,w)); }`;

export function shadowUniforms() {
  return { uShMapA: { value: null }, uShMapB: { value: null }, uShMatA: { value: new THREE.Matrix4() }, uShMatB: { value: new THREE.Matrix4() }, uShA: { value: new THREE.Vector4(1 / 4096, 60, 0, 14) }, uShB: { value: new THREE.Vector4(1 / 2048, 40, 0, 5) } };
}

export function makeTerrainMaterial(terrain, shadow, fx) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    uniforms: { ...terrain.shared, ...shadow, ...fx, uDy: terrain.uDy, uSun: { value: SUN_DIR } },
    vertexShader: /* glsl */`
      in vec3 aNode; out vec3 vW; uniform float uDy;
      ${TERRAIN_SAMPLE}
      ${MORPH_VERT}
      void main(){
        vec2 w=morphNode(aNode,position.xz,uDy);
        float dist=length(vec3(w-uCam.xz,uDy));
        float lf=max(tLevel(w)+2., log2(max(dist,.01)/(uN*0.36*0.0025))+3.);
        float h=tHeightL(w,min(lf,float(LEVELS-1)));
        vec2 dc=w-uCam.xz; h-=dot(dc,dc)/${(2 * R_MOON).toFixed(1)};
        vW=vec3(w.x,h,w.y);
        gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);
      }`,
    fragmentShader: /* glsl */`
      in vec3 vW; out vec4 oC; uniform vec3 uSun;
      uniform vec4 uBlast; // x,z,radius,strength of engine-swept soil
      uniform vec4 uPads[4]; // x,z,on: soil under a footpad is never seen, but the coarser mesh would stick through the dish
      ${NOISE}
      ${TERRAIN_SAMPLE}
      ${REGOLITH}
      ${LOCAL_SHADOW}
      vec2 gX,gY;
      vec4 dataAt(vec2 p,float lf){
        lf=clamp(lf,0.,float(LEVELS-1)); int l=int(floor(lf)); float f=smoothstep(0.6,1.,lf-float(l));
        int m=min(l+1,LEVELS-1); float ka=1./(tTexel(float(l))*uN), kb=1./(tTexel(float(m))*uN);
        vec4 a=textureGrad(uData,tUv(p,l),gX*ka,gY*ka);
        vec4 b=textureGrad(uData,tUv(p,m),gX*kb,gY*kb);
        return mix(a,b,f);
      }
      // small clods standing on the ground, traced as spheres in hashed cells: s = cell, r0..r1 = radius
      // returns the share of the pixel, N = surface normal; sun = false: walk toward the eye, true: walk toward the sun (shadow)
      float clods(vec3 V,vec2 sl,float s,float r0,float r1,float pr,float lat,uint sd,bool sun,out vec3 N,out float tone){
        N=vec3(0.,1.,0.); tone=1.; float vy=max(V.y-dot(sl,V.xz),.012), L=min(r1*1.35/vy,s*6.), best=-1., cov=0.; ivec2 last=ivec2(-99999);
        for(int i=0;i<7;i++){ float t=L*(float(i)+.02)/6.; ivec2 c=ivec2(floor((vW.xz+V.xz*t)/s)); if(c==last) continue; last=c; vec3 h=h3(c,sd); if(h.x>pr) continue;
          float r=mix(r0,r1,h.y*h.y*h.y), k=h.x/pr, f=smoothstep(.55,1.25,r/lat); if(f<=0.) continue; vec2 cc=(vec2(c)+.5+(vec2(k,h.z)-.5)*(1.-2.*r/s))*s; vec3 C=vec3(cc.x-vW.x,dot(sl,cc-vW.xz)+r*.30,cc.y-vW.z);
          C.y/=.78; vec3 D=vec3(V.x,V.y/.78,V.z); float a=dot(D,D), b=dot(D,C); vec3 o=D*(b/a)-C; { float g=atan(o.y,o.x*V.z-o.z*V.x), g1=h.y*41.+h.z*17.; r*=.80+.13*sin(g*2.+g1)+.09*sin(g*3.-g1*1.7)+.05*sin(g*7.+g1*2.3); } float q=b*b-a*(dot(C,C)-r*r); if(q<=0.) continue; float te=(b+sqrt(q))/a; if(te<=0.) continue;
          if(sun){ cov=max(cov,f*smoothstep(0.,.35,q/(a*r*r))); continue; }
          if(te>best){ best=te; vec3 m=(D*te-C)/r; vec3 j=h3(c+ivec2(sign(m.x)*1.+2.,sign(m.z)*3.+floor(m.y*2.)),sd+7u)-.5; N=normalize(vec3(m.x,m.y*1.2,m.z)+j*.75); tone=.62+.34*k; cov=f; } }
        return cov; }
      void main(){
        vec2 p=vW.xz; gX=dFdx(p); gY=dFdy(p); for(int i=0;i<4;i++) if(uPads[i].z>.5&&distance(p,uPads[i].xy)<.41) discard; vec3 V=normalize(cameraPosition-vW); float dist=length(cameraPosition-vW);
        float lf=tLevel(p);
        vec4 d=dataAt(p,lf);
        vec3 n=normalize(vec3(-d.x,1.,-d.y));
        // sub-texel grain right at the observer's feet
        float px=length(fwidth(p));
        float gk=1.-smoothstep(0.0012,0.005,px);
        float E=d.z, clodT=1.;
        if(gk>0.){
          vec2 gz=vec2(gnoise(p*230.,3u),gnoise(p*240.+17.,4u))+0.8*vec2(gnoise(p*510.,5u),gnoise(p*530.+17.,6u));
          n=normalize(n+vec3(gz.x,0.,gz.y)*0.16*gk);
          E*=clamp(1.+gz.y*-0.7*gk,0.25,1.8);
        }
        { // grain between the texels of the map and the pixels: keeps the middle distance crisp instead of smeared
          float hi=1.-smoothstep(5.,13.,cameraPosition.y-vW.y);
          if(hi>0.){ float mn=sqrt(max(length(gX)*length(gY),1e-9)),tx=tTexel(max(lf-1.,0.)),la=.016; vec2 g=vec2(0.);
            for(int i=0;i<${LITE ? 3 : 6};i++){ float w=smoothstep(1.6,3.5,la/mn)*(1.-smoothstep(5.,14.,la/tx)); if(w>0.) g+=w*vec2(gnoise(p/la,uint(60+i)),gnoise(p/la+31.,uint(70+i))); la*=2.1; }
            n=normalize(n+vec3(g.x,0.,g.y)*.115*hi); E*=clamp(1.+g.y*.55*hi,.2,1.9); } }
        if(${!LITE}&&dist>4.&&dist<130.&&cameraPosition.y-vW.y<14.){ // clods too small and too many for real geometry
          float lat=max(min(length(gX),length(gY)),1e-4), near=smoothstep(4.,8.,dist); vec4 dm=dataAt(p,lf+2.); vec2 sl=clamp(dm.xy,-.35,.35); vec3 N; float tn, vis=smoothstep(.15,.7,dm.z/max(dot(normalize(vec3(-dm.x,1.,-dm.y)),uSun),.06));
          vec3 S=uSun; float hd=clamp(.75+.7*gnoise(p/7.,81u)+.4*gnoise(p/1.7,82u),0.15,1.6);
          for(int k=0;k<2;k++){ float s=k==0?.17:.62, r0=k==0?.007:.022, r1=k==0?.030:.085, pr=(k==0?.30:.20)*hd; uint sd=uint(90+k*9); if(lat>r1*1.6) continue;
            float sw=clods(S,sl,s,r0,r1,pr,lat,sd,true,N,tn)*near; E*=1.-.94*sw;
            float w=clods(V,sl,s,r0,r1,pr,lat,sd,false,N,tn)*near; if(w>0.){ n=normalize(mix(n,N,w)); E=mix(E,vis*max(dot(N,uSun),0.)*.85,w); clodT=mix(clodT,tn,w); } } }
        float mu0=max(dot(n,uSun),0.), mu=max(dot(n,V),0.), cg=dot(uSun,V);
        // albedo: mature mare soil with faint patches and brighter immature specks
        float al=0.112*(1.+0.10*gnoise(p/310.,21u)+0.09*gnoise(p/47.,22u)+0.07*gnoise(p/6.3,23u)*(1.-smoothstep(1.,6.,px))+0.09*gnoise(p/0.31,24u)*(1.-smoothstep(0.05,0.3,px)));
        al*=1.+0.16*gnoise(p/0.021,25u)*(1.-smoothstep(0.004,0.02,px)); al*=clodT;
        float bl=length(p-uBlast.xy)/max(uBlast.z,0.1); 
        if(uBlast.w>0.&&bl<1.6){ float ang=atan(p.y-uBlast.y,p.x-uBlast.x);
          float ray=gnoise(vec2(ang*9.,bl*1.5),41u)*0.6+gnoise(vec2(ang*27.,bl*2.),42u)*0.5;
          al*=1.+uBlast.w*(0.13+0.22*ray)*smoothstep(1.6,0.25,bl); }
        float sh=localSun(vW+vec3(0.,0.004,0.)+n*0.01);
        vec3 c=regolith(E*sh,mu0,mu,cg,al);
        // light scattered between sunlit slopes keeps shadows just above black
        c+=vec3(0.92,0.97,1.08)*al*0.030*(0.6+0.4*n.y);
        oC=vec4(c,1.);
      }`,
  });
}
