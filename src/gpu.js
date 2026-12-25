// Small helpers for full-screen GPU passes.
import * as THREE from 'three';

const quadGeo = new THREE.BufferGeometry();
quadGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
const quad = new THREE.Mesh(quadGeo);
quad.frustumCulled = false;
const quadScene = new THREE.Scene();
quadScene.add(quad);
const quadCam = new THREE.Camera();

export function makePass(fragmentShader, uniforms = {}, extra = {}) {
  return new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: `precision highp float; in vec3 position; out vec2 vUv;
      void main(){ vUv = position.xy*0.5+0.5; gl_Position = vec4(position.xy,0.,1.); }`,
    fragmentShader: `precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DArray;
      in vec2 vUv;\n${fragmentShader}`,
    uniforms, depthTest: false, depthWrite: false, ...extra,
  });
}

export function compilePass(renderer, mat) { quad.material = mat; renderer.compile(quadScene, quadCam); }
export function runPass(renderer, mat, target, layer = 0) {
  quad.material = mat;
  renderer.setRenderTarget(target, layer);
  renderer.render(quadScene, quadCam);
}
