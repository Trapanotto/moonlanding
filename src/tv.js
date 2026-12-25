// The black-and-white television picture of the first step: a second camera in the equipment bay beside the ladder, ten pictures a second.
import * as THREE from 'three';
import { V } from './geo.js';
const W0 = 320, H0 = 240;
export class TV {
  constructor(W, eva, root) {
    this.W = W; this.E = eva; this.cam = new THREE.PerspectiveCamera(46, W0 / H0, .1, 6000); this.n = 0; this.t = 0; this.on = false;
    this.rt = new THREE.WebGLRenderTarget(W0, H0, { type: THREE.HalfFloatType, samples: 4 }); this.out = new THREE.WebGLRenderTarget(W0, H0, { depthBuffer: false }); this.buf = new Uint8Array(W0 * H0 * 4);
    this.m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: { tA: { value: this.rt.texture }, uT: { value: 0 } }, vertexShader: 'out vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: `in vec2 u; out vec4 o; uniform sampler2D tA; uniform float uT;
      float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7))+uT*17.3)*43758.5453); } float L(vec2 p){ return min(dot(texture(tA,p).rgb,vec3(.3,.55,.15)),6.); }
      void main(){ vec2 p=u; float ln=floor(p.y*240.); p.x+=(h(vec2(ln,1.))-.5)*.0022+.0016*sin(p.y*9.+uT*2.); float c=0.,w=0.; for(int i=-3;i<=3;i++){ float k=exp(-float(i*i)*.22); c+=k*L(p+vec2(float(i)/360.,0.)); w+=k; } c/=w;
        float s=0.; for(int i=1;i<14;i++) s+=max(0.,L(p-vec2(float(i)*.010,0.))-1.1)*exp(-float(i)*.32); c+=s*.10; // bright areas smear along the line
        c=log(1.+c*42.)/log(43.*1.6); c=smoothstep(.03,.98,c); c=mix(.055,.90,c); c+=(h(p*vec2(320.,240.))-.5)*.085+(h(vec2(ln,7.))-.5)*.030; c*=1.-.10*mod(ln,2.); vec2 q=u-.5; c*=1.-.75*dot(q,q); c+=.05*exp(-pow((fract(uT*.21)-u.y)*14.,2.)); o=vec4(vec3(c)*vec3(.95,1.,.98),1.); }` });
    this.q = new THREE.Scene(); this.q.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.m)); this.q.children[0].frustumCulled = false; this.c0 = new THREE.Camera();
    const d = this.el = document.createElement('div'); d.className = 'tv'; d.innerHTML = '<canvas></canvas><p>Fernsehbild, live zur Erde</p>'; const c = d.firstChild; c.width = W0; c.height = H0; this.x = c.getContext('2d'); this.cv = c; this.s = document.createElement('canvas'); this.s.width = W0; this.s.height = H0; this.sx = this.s.getContext('2d'); this.im = this.sx.createImageData(W0, H0); root.appendChild(d);
  }
  reset() { this.show(false); this.user = undefined; this.air = 0; this.after = 0; this.x.fillStyle = '#0c0d0d'; this.x.fillRect(0, 0, W0, H0); }
  show(v) { if (v !== this.on) { this.on = v; this.el.classList.toggle('on', v); } }
  toggle() { this.user = !this.on; }
  // called once per drawn frame while outside
  update(dt, live) {
    const E = this.E, st = E.state; if (!live || !E.mesaOn) return this.show(false); if (st === 'walk') this.after += dt;
    this.show(this.user ?? (st === 'ladder' || st === 'drop' || st === 'pad' || st === 'step' || st === 'walk' && this.after < 14)); if (!this.on) return;
    this.air += dt; const up = this.air < 5; if (up !== this.up) { this.up = up; this.cv.classList.toggle('flip', up); this.cv.nextSibling.textContent = up ? 'Fernsehbild: Die Kamera hängt kopfüber, Houston dreht das Bild gleich' : 'Fernsehbild, live zur Erde'; } this.t += dt; if (this.t < .1 || this.busy) return; this.t = 0; this._shoot();
  }
  _shoot() {
    const { W, E, cam } = this, B = E.buzz, own = B.state === 'hidden', r = W.r, lm = W.lm, body = E.own.full, hide = [E.hands, E.railR, E.railL, E.scoop, W.dust.mesh, B.twin].map(o => [o, o.visible]);
    cam.position.copy(lm.localToWorld(V(-2.75, 1.42, -3.30))); cam.lookAt(lm.localToWorld(V(.20, 1.62, -4.05))); cam.updateMatrixWorld();
    const home = body.parent; hide.forEach(([o]) => { o.visible = false; }); if (own) { B.mime(E); B.visMat.uniforms.uK.value = .02; B.mat.userData.uDust.value = .08; B.group.visible = true; } else W.scene.add(body); const vis = lm.visible; lm.visible = true; W.T.buildLOD(cam, W.groundY);
    const ac = r.autoClear; r.autoClear = true; r.setRenderTarget(this.rt); r.render(W.scene, cam); if (own) B.reset(); else home.add(body); hide.forEach(([o, v]) => { o.visible = v; }); lm.visible = vis;
    this.m.uniforms.uT.value = (this.n++ % 997) * .1; r.setRenderTarget(this.out); r.render(this.q, this.c0); r.setRenderTarget(null); r.autoClear = ac;
    this.busy = true; r.readRenderTargetPixelsAsync(this.out, 0, 0, W0, H0, this.buf).then(b => { this.busy = false; const d = this.im.data, k = W0 * 4; for (let y = 0; y < H0; y++) d.set(b.subarray((H0 - 1 - y) * k, (H0 - y) * k), y * k); this.sx.putImageData(this.im, 0, 0); this.x.globalAlpha = .72; this.x.drawImage(this.s, 0, 0); this.x.globalAlpha = 1; }, () => { this.busy = false; });
  }
}
