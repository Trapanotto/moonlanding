// The black lunar sky: solar disc and the half-lit Earth (cut from AS11-40-5924).
import * as THREE from 'three';
import { SUN_DIR } from './env.js';
const el = 64 * Math.PI / 180;
export const EARTH_DIR = new THREE.Vector3(.06, Math.sin(el), -Math.cos(el)).normalize();
export class Sky {
  constructor(scene) {
    this.g = new THREE.Group(); scene.add(this.g); const D = 30000;
    const quad = (deg, dir, m) => { const s = 2 * D * Math.tan(deg * Math.PI / 360), q = new THREE.Mesh(new THREE.PlaneGeometry(s, s), m); q.position.copy(dir).multiplyScalar(D); q.lookAt(0, 0, 0); q.frustumCulled = false; q.renderOrder = -5; this.g.add(q); return q; };
    const V = 'varying vec2 p; void main(){ p=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', o = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
    this.sun = quad(.90, SUN_DIR, new THREE.ShaderMaterial({ ...o, vertexShader: V, fragmentShader: 'varying vec2 p; void main(){ float r=length(p-.5)*2.; float a=1.-smoothstep(.575,.605,r); float mu=sqrt(max(0.,1.-r*r/.36)); gl_FragColor=vec4(vec3(1.,.98,.94)*(900.*a*(.45+.55*mu)),1.); }' }));
    const t = new THREE.TextureLoader().load(import.meta.env.BASE_URL + 'earth.png'); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    this.earth = quad(3.1, EARTH_DIR, new THREE.ShaderMaterial({ ...o, uniforms: { t: { value: t } }, vertexShader: V, fragmentShader: 'uniform sampler2D t; varying vec2 p; void main(){ vec3 c=max(texture2D(t,p).rgb-.0035,0.); float r=length(p-.5); gl_FragColor=vec4(c*2.6*smoothstep(.40,.34,r),1.); }' }));
  }
  update(cam) { this.g.position.copy(cam.position); }
}
