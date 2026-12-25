// Start-up of the arcade mission: figures, world, all shaders at once, then the title.
import * as THREE from 'three';
import { Arcade } from './game.js';
import { params } from '../game.js';
import { loadFigures } from '../figures.js';
import { fillTextures } from '../materials.js';
import { rehearse, shadersReady, breathe } from '../boot.js';
const DBG = params.has('dbg'), fail = t => { const e = document.querySelector('.load') || document.body.appendChild(Object.assign(document.createElement('div'), { className: 'load' })); e.innerHTML = `<p>${t}</p>`; };
const bar = document.querySelector('.load i'), progress = k => bar?.style.setProperty('--k', k.toFixed(3)); document.title = 'Eagle – Lande sie selbst';
{ const gl = document.createElement('canvas').getContext('webgl2'); if (!gl) { fail('Dieser Browser stellt kein WebGL 2 bereit. Bitte die Hardwarebeschleunigung einschalten oder einen aktuellen Browser verwenden.'); throw new Error('no webgl2'); } if (!gl.getExtension('EXT_color_buffer_float')) { fail('Die Grafik dieses Geräts kann das Gelände nicht berechnen (EXT_color_buffer_float fehlt).'); throw new Error('no float targets'); } gl.getExtension('WEBGL_lose_context')?.loseContext(); }
await loadFigures(); progress(.12); await breathe();
const G = new Arcade(); progress(.22); await breathe(); const W = G.W, E = G.eva, cv = W.r.domElement;
cv.addEventListener('webglcontextlost', e => { e.preventDefault(); G.audio.ctx?.suspend(); fail('Die Grafikkarte wurde zurückgesetzt. Die Szene wird neu geladen.'); }); cv.addEventListener('webglcontextrestored', () => location.reload());
const everything = f => { const off = [], R = W.r, own = Object.hasOwn(R, 'render'), d = R.render, see = o => { if (o.frustumCulled && (o.isMesh || o.isPoints || o.isLine)) { o.frustumCulled = false; off.push(o); } }; R.render = (sc, c) => { sc.traverse(see); d.call(R, sc, c); }; try { f(); } finally { if (own) R.render = d; else delete R.render; off.forEach(o => { o.frustumCulled = true; }); } };
function* warmUp() {
  const s = G.audio.say, sv = G._save, aw = G.hud.award; G.audio.say = () => { }; G._save = () => { }; G.hud.award = () => { }; const best = structuredClone(G.best);
  G.startFlight(); G.L.thr = 1; G.L.jet.fill(1); W.dust.k = 1; W.dust.mesh.visible = true; everything(() => G.render()); G.deb.burst(G.L.p, G.L.v); yield; everything(() => G.render());
  G.startEva(); G.tick(.001); G.render(); yield; E.state = 'walk'; E.mesaOn = true; E.tool = 1; E.tick(.001, { fwd: 0, str: 0 }); G.render(); yield; E.tool = 3; E.tick(.001, { fwd: 0, str: 0 }); G.render(); E.tool = 0; for (const g of Object.values(E.ex)) { g.visible = true; g.position.copy(W.cam.position).add(new THREE.Vector3(0, -1, -3)); } yield; { const B = E.buzz; B.warm(E.bctx, W.cam); everything(() => G.render()); B.reset(); } yield;
  G.out = true; E.jumped = true; E.jetOn = true; G.render(); E.jumped = E.jetOn = false; G.startRide(); everything(() => G.render()); G.out = false; yield; G.render(); G._back(E.p.x, E.p.z, 0); G.startGolf(); G.golf.trail.add(G.golf.b); G.golf.trail.add(E.p); everything(() => G.render()); yield; G.endGolf(); G.tv.on = true; G.tv.t = 1; G.tv._shoot(); G.lift0(); G.A.bits.visible = true; everything(() => G.render()); G.stopLift(); yield; G.audio.say = s; delete G._save; delete G.hud.award; G.best = G.hud.best = best; G.hud.cinema(false); G.mode = 'menu';
}
if (!params.has('norehearsal')) rehearse(W.r, () => { for (const _ of warmUp()); G.menu(); G.tick(.016); G.render(); }); progress(.32);
await shadersReady(W.r, k => progress(.32 + .43 * k)); E.buzz.primed = false; W.T.pend = W.T.pendB = false; fillTextures(); { let k = .75; for (const _ of warmUp()) { progress(k += .02); await breathe(); } }
G.menu(); G.tick(.016); G.render(); G.tv.busy = false; G.hud.load.classList.add('off'); setTimeout(() => G.hud.load.remove(), 900);
if (DBG || params.has('live')) { window.G = G; window.THREE = THREE; window.dbg = {
  sim(s, until, st = 1 / 60, every = 4) { let t = 0, i = 0; while (t < s) { G.events(); G.tick(st); t += st; if (++i % every === 0) G.render(); if (until && until(G)) break; } G.render(); return { t: +t.toFixed(1), mode: G.mode, play: G.play, L: G.L.state, E: E.state, err: W.r.getContext().getError() }; },
  go(what) { G.hud.show(G.hud.menu, false); G.fade = G.fadeTo = 0; if (what === 'flight') G.startFlight(); else { G.F.state = 'fly'; G.mode = 'menu'; G.startEva(); } G.fade = 0; G.render(); return G.mode; },
  walk() { E.state = 'walk'; E.mesaOn = true; E.mesaT = 1; E.p.copy(E.lm.localToWorld(new THREE.Vector3(1.6, 0, -6.6))); E.p.y = E.ground(E.p.x, E.p.z); E.air = false; E.yaw = E.byaw = E.lm.rotation.y; E.pitch = -.05; G.audio.stopRadio(); return dbg.sim(.2); } }; }
if (!DBG) requestAnimationFrame(t => G.loop(t));
window.ready = true;
