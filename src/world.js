// Renderer, terrain, lander, shadow maps and the frame graph.
import * as THREE from 'three';
import { Terrain, LEVELS } from './terrain.js';
import { Rocks } from './rocks.js';
import { Post } from './post.js';
import { makeTerrainMaterial, shadowUniforms } from './regolith.js';
import { makeTextures } from './materials.js';
import { buildLM, LM } from './lm.js';
import { SUN_DIR, SUN_I } from './env.js';
import { Sky } from './sky.js';
import { Dust } from './dust.js';

// the built-in filter dithers its penumbra per pixel, which shows as a weave on smooth surfaces: use a fixed, denser disc
THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replace(/float phi = interleavedGradientNoise\( gl_FragCoord\.xy \) \* PI2;\s*shadow = \([\s\S]*?\) \* 0\.2;/, 'shadow = 0.; for (int i = 0; i < 22; i ++) shadow += texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( i, 22, 0.4 ) * radius, shadowCoord.z ) ); shadow /= 22.;');

class SunMap {
  constructor(size, width, range) {
    this.w = width; this.range = range; this.off = range * .45;
    this.rt = new THREE.WebGLRenderTarget(size, size, { depthTexture: new THREE.DepthTexture(size, size, THREE.FloatType) }); this.rt.depthTexture.minFilter = this.rt.depthTexture.magFilter = THREE.NearestFilter;
    this.cam = new THREE.OrthographicCamera(-width / 2, width / 2, width / 2, -width / 2, 0, range); this.size = size;
    this.mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false });
  }
  setRange(r, off = r * .45) { this.range = r; this.off = off; this.cam.far = r; this.cam.updateProjectionMatrix(); }
  setWidth(w) { this.w = w; const c = this.cam; c.left = c.bottom = -w / 2; c.right = c.top = w / 2; c.updateProjectionMatrix(); }
  render(r, scene, center, uMat, uInfo, on) {
    uInfo.value.set(1 / this.size, this.range, on ? 1 : 0, this.w); if (!on) return;
    this.cam.position.copy(center).addScaledVector(SUN_DIR, this.off); this.cam.up.set(0, 1, 0); this.cam.lookAt(center); this.cam.updateMatrixWorld();
    uMat.value.multiplyMatrices(this.cam.projectionMatrix, this.cam.matrixWorldInverse);
    const p = r.getRenderTarget(), o = scene.overrideMaterial, bg = scene.background; scene.overrideMaterial = this.mat; scene.background = null; r.setRenderTarget(this.rt); r.clear(); r.render(scene, this.cam); scene.overrideMaterial = o; scene.background = bg; r.setRenderTarget(p);
  }
}

export class World {
  constructor(canvas, q = {}) {
    this.q = { N: 1536, msaa: 4, scale: 1, ...q };
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false });
    const gl = r.getContext(); gl.getExtension('EXT_color_buffer_float'); gl.getExtension('OES_texture_float_linear');
    r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping; r.info.autoReset = false; r.setClearColor(0x000000, 1); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false; // only the cabin uses the built-in shadow maps
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(58, 1, .12, 40000);
    this.near = new THREE.Scene(); this.nearCam = new THREE.PerspectiveCamera(58, 1, .015, 20);   // cockpit / hands
    this.bodyScene = new THREE.Scene(); { const l = new THREE.DirectionalLight(0xfffaf0, SUN_I * 1.9); l.position.copy(SUN_DIR).multiplyScalar(100); this.bodyScene.add(l, l.target); }
    this.casters = new THREE.Scene(); this.moreCasters = [];                                                               // sun-map casters
    this.T = new Terrain(r, { N: this.q.N }); this.sh = shadowUniforms();
    this.fx = { uPads: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }, uBlast: { value: new THREE.Vector4(0, 0, 9, 0) } };
    this.rocks = new Rocks(this.T, this.sh);
    this.tMat = makeTerrainMaterial(this.T, this.sh, this.fx); this.ground = new THREE.Mesh(this.T.geo, this.tMat); this.ground.frustumCulled = false; this.ground.renderOrder = 2; this.rocks.group.renderOrder = 1;
    this.scene.add(this.ground, this.rocks.group);
    this.sun = new THREE.DirectionalLight(0xfffaf0, SUN_I * 1.9); this.sun.position.copy(SUN_DIR).multiplyScalar(100); this.scene.add(this.sun, this.sun.target);
    this.tex = makeTextures(r);
    this.lm = buildLM(this.tex, this.T.shared, this.sh); this.scene.add(this.lm);
    this.mapA = new SunMap(this.q.mapA || 4096, 16, 110); this.mapB = new SunMap(this.q.mapB || 1536, 4.6, 40);
    this.sh.uShMapA.value = this.mapA.rt.depthTexture; this.sh.uShMapB.value = this.mapB.rt.depthTexture;
    this.pm = new THREE.PMREMGenerator(r); this.cubeRT = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType }); this.cube = new THREE.CubeCamera(.3, 30000, this.cubeRT);
    this.sky = new Sky(this.scene); this.dust = new Dust(this.scene, this.T.shared, this.sh); this.dust.mesh.visible = false;
    this.post = new Post(r, this.q.msaa); this.casterB = new THREE.Scene();
    this.groundY = 0; this.shadowOn = true; this.showLM = true;
    this.resize();
  }
  resize(w = innerWidth, h = innerHeight) {
    const o = Math.min(devicePixelRatio || 1, 2), s = o * this.q.scale; this.r.setPixelRatio(1); const cw = Math.round(w * o), ch = Math.round(h * o); if (this.r.domElement.width !== cw || this.r.domElement.height !== ch) this.r.setSize(cw, ch, false); // the picture keeps the pixels of the screen, only the scene inside may be drawn smaller
    this.r.domElement.style.width = w + 'px'; this.r.domElement.style.height = h + 'px';
    this.post.setSize(Math.round(w * s), Math.round(h * s)); for (const c of [this.cam, this.nearCam]) { c.aspect = w / h; c.updateProjectionMatrix(); }
  }
  teleport(p) { // rebuild every level around a new position (used at start-up and at cuts)
    this.T.shared.uCam.value.copy(p); this.T.origins.forEach(o => o.set(1e9, 1e9)); this.rocks.lc = null; this.rocks.ready = false; this.rocks.keys.fill(null); this.T.probe = this.T.probeB = null;
    this.T.shared.uLmin.value = 6; for (let l = LEVELS - 1; l >= 0; l--) this.T.bakeLevel(l, p.x, p.z); this.T.shared.uLmin.value = 0;
    this.rocks.update(p, Math.max(1, p.y - this.T.height(p.x, p.z))); for (let l = LEVELS - 1; l >= 0; l--) this.T.bakeLevel(l, p.x, p.z);
  }
  updateEnv(p, hideLM = true) {
    const v = this.lm.visible; this.lm.visible = !hideLM; this.sky.g.visible = false; this.cube.position.copy(p); this.T.uDy.value = 0; const c = { position: p }; this._lodAll(p); this.cube.update(this.r, this.scene); this.lm.visible = v; this.sky.g.visible = true;
    this.env?.dispose(); this.env = this.pm.fromCubemap(this.cubeRT.texture); this.scene.environment = this.env.texture; this.scene.environmentIntensity = 1; return this.env.texture;
  }
  _lodAll(p) { const f = this.T._f.intersectsBox; this.T._f.intersectsBox = () => true; const c = new THREE.PerspectiveCamera(); c.position.copy(p); this.T.buildLOD(c, this.groundY); this.T._f.intersectsBox = f; }
  frame({ height, budget = 2, near = false, time = 0, target = null, shadowB = null }) {
    const { r, T, cam } = this; r.info.reset(); cam.updateMatrixWorld(); this.sky.update(cam);
    this.rocks.update(cam.position, height); this.baked = T.update(cam.position, height, budget);
    T.uDy.value = Math.max(0, cam.position.y - this.groundY - 2); T.buildLOD(cam, this.groundY);
    this.nA = (this.nA || 0) + 1; if (this.shadowOn && (!this.q.lite || !this.still || this.nA % 3 === 0)) {
      const vis = this.lm.visible, c = this.lm.localToWorld(new THREE.Vector3(0, 3.1, -.2)); this.lm.visible = true; const par = this.lm.parent; this.casters.add(this.lm); const more = [this.extraCasters, ...this.moreCasters].filter(o => o?.visible), home = more.map(o => o.parent), thin = more.map(o => o.userData.pole).filter(Boolean); for (const o of more) this.casters.add(o); for (const o of thin) o.scale.set(2, 1, 2); /* a pole thinner than two texels would cast a dotted shadow */ this.casters.updateMatrixWorld(true);
      this.mapA.render(r, this.casters, c, this.sh.uShMatA, this.sh.uShA, true); par.add(this.lm); for (const o of thin) o.scale.set(1, 1, 1); more.forEach((o, i) => { home[i] ? home[i].add(o) : this.casters.remove(o); o.updateMatrixWorld(true); }); this.lm.visible = vis;
    }
    if (shadowB) this.mapB.render(r, shadowB.scene, shadowB.center, this.sh.uShMatB, this.sh.uShB, true); else this.sh.uShB.value.z = 0;
    const ac = r.autoClear; r.autoClear = false; r.setRenderTarget(this.post.rt); r.clear(); r.render(this.scene, cam);
    if (near) { r.clearDepth(); const n = near === true ? this.near : near; this.nearCam.fov = cam.fov; this.nearCam.aspect = cam.aspect; this.nearCam.updateProjectionMatrix(); if (n !== this.near) { this.nearCam.position.copy(cam.position); this.nearCam.quaternion.copy(cam.quaternion); this.nearCam.updateMatrixWorld(); n.environment = this.scene.environment; } if (n === this.near) { this.nearN = (this.nearN || 0) + 1; r.shadowMap.needsUpdate = this.nearN % 3 === 1; } r.render(n, this.nearCam); }
    if (near === true && this.q.ao !== false) this.post.occlusion(this.nearCam); else this.post.u.aoK.value = 0;
    r.autoClear = ac; this.post.u.time.value = time; this.post.finish(target);
  }
}
export { LM };
