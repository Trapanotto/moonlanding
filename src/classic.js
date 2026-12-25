// The original simulator with the cockpit: ?klassisch in the address.
import * as THREE from 'three';
import { Game, params } from './game.js';
import { Cockpit, EYE } from './cockpit.js';
import { loadFigures } from './figures.js';
import { fillTextures } from './materials.js';
import { rehearse, shadersReady, breathe } from './boot.js';
const DBG = params.has('dbg');
const fail = t => { const e = document.querySelector('.load') || document.body.appendChild(Object.assign(document.createElement('div'), { className: 'load' })); e.innerHTML = `<p>${t}</p>`; };
if (!document.createElement('canvas').getContext('webgl2')) { fail('Dieser Browser stellt kein WebGL 2 bereit. Bitte die Hardwarebeschleunigung einschalten oder einen aktuellen Browser verwenden.'); throw new Error('no webgl2'); }
const bar = document.querySelector('.load i'), progress = k => bar?.style.setProperty('--k', k.toFixed(3));
await loadFigures(); progress(.12); await breathe();
const G = new Game({ Cockpit, EYE }); progress(.22); await breathe();
G.W.r.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); G.audio.ctx?.suspend(); fail('Die Grafikkarte wurde zurückgesetzt. Die Szene wird neu geladen.'); }); G.W.r.domElement.addEventListener('webglcontextrestored', () => location.reload());
// draw every scene once behind the loading screen so that shaders and textures are ready before play
function* warmUp() { const s = G.audio.say; G.audio.say = () => { }; G.startEva(); G.tick(.001); G.eva.state = 'walk'; yield; G.eva.tool = 1; G.eva.pitch = -.7; G.eva.tick(.001, { fwd: 0, str: 0 }); G.renderEva(); yield; G.eva.tool = 3; G.eva.tick(.001, { fwd: 0, str: 0 }); G.renderEva(); G.eva.tool = 0; yield; for (const g of Object.values(G.eva.ex)) { g.visible = true; g.position.copy(G.W.cam.position).add(new THREE.Vector3(0, -1, -3)); } { const B = G.eva.buzz; G.eva.pitch = 0; G.renderEva(); B.warm(G.eva.bctx, G.W.cam); B.twin.position.copy(B.pos); B.twin.visible = true; B.visor.frustumCulled = B.mesh.frustumCulled = false; G.W.r.render(G.W.scene, G.W.cam); B.visor.frustumCulled = true; G.renderEva(); B.primed = false; G.renderEva(); B.mesh.frustumCulled = true; } yield; G.eva.buzz.reset(); G.startAscent(); G.A.bits.visible = true; G.tick(.001); G.A.bits.visible = true; G.render(); yield; G.startFlight(); yield; G.W.dust.k = 1; G.W.dust.mesh.visible = true; G.tick(.001); { const off = [], see = o => { if (o.frustumCulled && (o.isMesh || o.isPoints || o.isLine)) { o.frustumCulled = false; off.push(o); } }, R = G.W.r, d = R.render; R.render = (sc, c) => { sc.traverse(see); d.call(R, sc, c); }; G.render(); delete R.render; if (R.render !== d) R.render = d; off.forEach(o => { o.frustumCulled = true; }); } yield; G.F.p.y -= 135; G.render(); G.audio.say = s; G.mode = 'menu'; }
rehearse(G.W.r, () => { for (const _ of warmUp()); G.menu(); G.tick(.016); G.render(); }); progress(.32);
await shadersReady(G.W.r, k => progress(.32 + .43 * k)); G.eva.buzz.primed = false; G.W.T.pend = G.W.T.pendB = false; fillTextures(); { let k = .75; for (const _ of warmUp()) { progress(k += .03); await breathe(); } }
G.menu(); G.tick(.016); G.render(); G.hud.load.classList.add('off'); setTimeout(() => G.hud.load.remove(), 900);
if (DBG || params.has('live')) {
  window.G = G; window.THREE = THREE; window.dbg = {
    sim(s, until, st = 1 / 30, every = 6) { let t = 0, i = 0; while (t < s) { G.events(); G.tick(st); t += st; if (++i % every === 0) G.render(); if (until && until(G)) break; } G.render(); return { t: +t.toFixed(1), mode: G.mode, st: G.mode === 'eva' ? G.eva.state : G.F.state, err: G.W.r.getContext().getError() }; },
    go(what) { G.hud.show(G.hud.menu, false); G.fade = 0; G.fadeTo = 0; what === 'eva' ? (G.F.reset(), G.startEva()) : G.startFlight(); G.fade = 0; G.render(); return G.mode; },
    at(alt, x = 2, z = -127) { const F = G.F; F.p.set(x, 0, z); F.v.set(0, -1, -.2); F.pitch = F.roll = 0; F.att.pitch = F.att.roll = 0; F.rod = -1; F.fuel = 380; F.t = 95; G.W.T.probeStep = 1; G.W.teleport(new THREE.Vector3(x, 60, z)); F.p.y = G.W.T.height(x, z) + alt; G.lastFt = alt / .3048; G.W.teleport(F.p.clone()); G.render(); return dbg.fl(); },
    walk() { const E = G.eva; E.state = 'walk'; E.mesaOn = true; E.mesaT = .999; E.tasks = 1; G.tasksDone.step = G.tasksDone.mesa = 1; G.task(); E.p.copy(E.lm.localToWorld(new THREE.Vector3(-1.2, 0, -5.2))); E.p.y = E.ground(E.p.x, E.p.z); E.air = false; G.audio.stopRadio(); return dbg.sim(.3); },
    fl() { const F = G.F; return { t: +F.t.toFixed(1), alt: +F.alt.toFixed(1), x: +F.p.x.toFixed(1), z: +F.p.z.toFixed(1), fwd: +F.fwd.toFixed(2), lat: +F.lat.toFixed(2), vs: +F.v.y.toFixed(2), pit: +(F.pitch * 57.3).toFixed(1), rol: +(F.roll * 57.3).toFixed(1), fuel: +F.fuel.toFixed(0), bingo: +F.bingo.toFixed(0), st: F.state, g: G.groundInfo }; }
  };
}
if (!DBG) requestAnimationFrame(t => G.loop(t));
window.ready = true;
