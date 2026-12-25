// Start-up without waiting for one shader after the other: a rehearsal runs the whole warm-up with every draw replaced by
// "translate the shaders for this scene", so the driver gets all of them at once and works on several cores.
import * as THREE from 'three';
export const breathe = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); });
const stub = new THREE.Scene();
export function rehearse(r, fn) {
  const seen = new Set(), own = { render: r.render, clear: r.clear, a: r.readRenderTargetPixels, b: r.readRenderTargetPixelsAsync };
  r.render = (scene, cam) => {
    if (scene.overrideMaterial) { const k = 'o' + scene.overrideMaterial.id; if (!seen.has(k)) { seen.add(k); r.compile(new THREE.Scene().add(new THREE.Mesh(new THREE.BufferGeometry(), scene.overrideMaterial)), cam); } return; }
    let sig = 0; scene.traverse(o => { if (o.material) sig = (sig * 31 + o.id * 7 + (o.material.id ?? 1)) % 9007199254; }); const k = scene.id + '|' + !!scene.environment + '|' + sig; if (seen.has(k)) return; seen.add(k); r.compile(scene, cam);
  };
  r.clear = () => { }; r.readRenderTargetPixels = () => { }; r.readRenderTargetPixelsAsync = (...a) => Promise.resolve(a[5]);
  try { fn(); } finally { r.render = own.render; r.clear = own.clear; r.readRenderTargetPixels = own.a; r.readRenderTargetPixelsAsync = own.b; }
}
export async function shadersReady(r, progress) {
  const t0 = performance.now(); for (; ;) { const P = r.info.programs, left = P.filter(p => !p.isReady()).length; progress?.(1 - left / Math.max(1, P.length)); if (!left || performance.now() - t0 > 60000) return; await new Promise(q => setTimeout(q, 30)); }
}
