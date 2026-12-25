// Early Apollo Scientific Experiments Package + solar wind foil, after AS11-40-5948, -5886 and -5952.
// Unrotated groups stand as on 20 July 1969 in world axes (+x north, +z east): PSEP wings face east/west, LRRR and
// PSEP antenna look 23 deg west of the zenith (Earth), the solar wind foil faces the sun.
import * as THREE from 'three';
import { V, tube, lathe, rbox, box, boxUV, merge, crumple, vnoise, smooth } from './geo.js';
import { canvasTex } from './materials.js';

const PI = Math.PI, ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, mix = (a, b, t) => a + (b - a) * t;
const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const at = (g, x, y, z) => g.translate(x, y, z);
const add = (p, geos, mat) => { const m = new THREE.Mesh(Array.isArray(geos) ? merge(geos) : geos, mat); p.add(m); return m; };
const grp = (p, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); p.add(g); return g; };
const wire = (pts, r = .0022, n = 26, seg = 6) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p))), n, r, seg);
const disc = (r, y, x = 0, z = 0, seg = 28) => at(new THREE.CircleGeometry(r, seg).rotateX(-PI / 2), x, y, z);
const bolt = (x, y, z, r = .0035, h = .003, ax = 'y') => { const g = new THREE.CylinderGeometry(r * .9, r, h, 6); if (ax === 'x') g.rotateZ(-PI / 2); if (ax === 'z') g.rotateX(PI / 2); return at(g, x, y, z); };
function plate(pts, holes, t) { // flat perforated part in the xy plane, centred on z
  const s = new THREE.Shape(pts.map(p => new THREE.Vector2(...p))); for (const [x, y, r] of holes) { const h = new THREE.Path(); h.absarc(x, y, r, 0, 2 * PI, true); s.holes.push(h); }
  return at(boxUV(new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 7 })), 0, 0, -t / 2);
}
const rep = (t, x, y = x) => { const c = t.clone(); c.repeat.set(x, y); c.wrapS = c.wrapT = THREE.RepeatWrapping; c.needsUpdate = true; return c; };

// ---------------------------------------------------------------- solar panel atlas: cells | back ; spare | centre back ; swatches
const S = 1024, HALF = 480;
function panelTextures() {
  const R = 14, C = 15, r1 = rng(77), cell = []; for (let i = 0; i < R * C; i++) cell.push([r1(), r1(), r1()]);
  const x0 = 10, y0 = 12, cw = (HALF - 20) / C, ch = (HALF - 24) / R;
  const wav = (x, r) => 2.3 * Math.sin(x / cw * PI * 2 * .5 + r * .9) + 1.1 * Math.sin(x * .061 + r * 2.1);
  const map = canvasTex(S, S, g => {
    g.fillStyle = '#a7a9a9'; g.fillRect(0, 0, S, S);
    g.fillStyle = '#c9c9c4'; g.fillRect(0, 0, HALF, HALF); g.fillStyle = '#5e6060'; g.fillRect(x0 - 3, y0 - 3, HALF - 14, HALF - 18);
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) { const q = cell[r * C + c], x = x0 + c * cw, y = y0 + r * ch, l = 15 + q[0] * 9; g.fillStyle = `rgb(${l + 2},${l + 3 + q[1] * 3},${l + 5 + q[2] * 7})`; g.fillRect(x + .9, y + 1, cw - 1.8, ch - 2);
      g.strokeStyle = 'rgba(150,155,165,.20)'; g.lineWidth = .7; for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(x + cw * i / 6, y + 3); g.lineTo(x + cw * i / 6, y + ch - 2); g.stroke(); } }
    for (let r = 0; r <= R; r++) { g.beginPath(); for (let x = x0; x <= HALF - 10; x += 3) g.lineTo(x, y0 + r * ch + (r % R ? wav(x, r) : 0)); g.strokeStyle = 'rgba(200,202,198,.92)'; g.lineWidth = 2.0; g.stroke(); }
    g.fillStyle = 'rgba(235,235,228,.9)'; for (let r = 1; r < R; r++) for (let c = 0; c < C; c++) g.fillRect(x0 + (c + .5) * cw - 2, y0 + r * ch + wav(x0 + (c + .5) * cw, r) - 2.5, 4, 5);
    const back = (ox, oy, mid) => { const n = rng(5 + mid); g.fillStyle = '#72818f'; g.fillRect(ox, oy, HALF, HALF);
      for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(${n() > .5 ? '190,205,220' : '95,112,132'},${n() * .05})`; const w = 60 + n() * 300; g.beginPath(); g.ellipse(ox + n() * HALF, oy + n() * HALF, w * .5, w * (.1 + n() * .3), n() * 3, 0, 7); g.save(); g.restore(); g.fill(); }
      for (let i = 0; i < 90; i++) { g.strokeStyle = `rgba(210,220,230,${n() * .13})`; g.lineWidth = .7; const x = ox + n() * HALF, y = oy + n() * HALF; g.beginPath(); g.moveTo(x, y); g.lineTo(x + n() * 50 - 25, y + n() * 30 - 15); g.stroke(); }
      if (mid) { g.fillStyle = '#2c211a'; g.fillRect(ox + 8, oy + 8, 92, HALF - 16); g.fillRect(ox + HALF - 100, oy + 8, 92, HALF - 16); }
      else { g.fillStyle = 'rgba(222,228,232,.75)'; g.save(); g.translate(ox + 96, oy + 330); g.fillRect(0, 0, 16, 74); g.restore(); }
      g.strokeStyle = '#6d747b'; g.lineWidth = 4; g.strokeRect(ox + 3, oy + 3, HALF - 6, HALF - 6);
      for (let i = 0; i < 9; i++) for (const e of [16, HALF - 16]) { const p = 22 + i * (HALF - 44) / 8; for (const [x, y] of [[p, e], [e, p]]) { g.fillStyle = '#4b5158'; g.beginPath(); g.arc(ox + x + .8, oy + y + .8, 3.6, 0, 7); g.fill(); g.fillStyle = '#d9dddf'; g.beginPath(); g.arc(ox + x, oy + y, 2.7, 0, 7); g.fill(); } } };
    back(500, 0, 0); back(500, 500, 1); g.fillStyle = '#b8babb'; g.fillRect(984, 0, 40, 500); g.fillStyle = '#b3201c'; g.fillRect(984, 520, 40, 504);
  });
  map.flipY = false;
  const orm = canvasTex(S, S, g => { // g rough, b metal
    const c = (r, m) => `rgb(255,${r * 255 | 0},${m * 255 | 0})`; g.fillStyle = c(.45, .8); g.fillRect(0, 0, S, S); g.fillStyle = c(.5, .55); g.fillRect(0, 0, HALF, HALF);
    for (let r = 0; r < R; r++) for (let k = 0; k < C; k++) { g.fillStyle = c(.13 + cell[r * C + k][1] * .08, 0); g.fillRect(x0 + k * cw + 1, y0 + r * ch + 1, cw - 2, ch - 2); }
    for (let r = 0; r <= R; r++) { g.beginPath(); for (let x = x0; x <= HALF - 10; x += 3) g.lineTo(x, y0 + r * ch + (r % R ? wav(x, r) : 0)); g.strokeStyle = c(.4, .5); g.lineWidth = 3; g.stroke(); }
    const n = rng(9); for (const oy of [0, 500]) { g.fillStyle = c(.42, .12); g.fillRect(500, oy, HALF, HALF); for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(255,${90 + n() * 80 | 0},30,.12)`; g.beginPath(); g.ellipse(500 + n() * HALF, oy + n() * HALF, 20 + n() * 90, 10 + n() * 40, n() * 3, 0, 7); g.fill(); } }
    g.fillStyle = c(.2, .7); g.fillRect(508, 508, 92, HALF - 16); g.fillRect(500 + HALF - 100, 508, 92, HALF - 16); g.fillStyle = c(.4, .85); g.fillRect(984, 0, 40, 500); g.fillStyle = c(.7, 0); g.fillRect(984, 520, 40, 504);
  }, { srgb: false }); orm.flipY = false;
  const nrm = canvasTex(S / 2, S / 2, g => { g.scale(.5, .5); g.fillStyle = 'rgb(128,128,255)'; g.fillRect(0, 0, S, S); // every cover glass sits at its own slight angle
    for (let r = 0; r < R; r++) for (let k = 0; k < C; k++) { const q = cell[r * C + k]; g.fillStyle = `rgb(${128 + (q[0] - .5) * 9 | 0},${128 + (q[2] - .5) * 9 | 0},255)`; g.fillRect(x0 + k * cw, y0 + r * ch, cw, ch); }
    for (let r = 1; r < R; r++) for (const [o, v] of [[-2.5, 190], [2.5, 66]]) { g.beginPath(); for (let x = x0; x <= HALF - 10; x += 3) g.lineTo(x, y0 + r * ch + wav(x, r) + o); g.strokeStyle = `rgb(128,${v},220)`; g.lineWidth = 2.6; g.stroke(); }
  }, { srgb: false }); nrm.flipY = false;
  return { map, orm, nrm };
}
const uvRect = (g, x, y, w, h) => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, (x + u.getX(i) * w) / S, (y + (1 - u.getY(i)) * h) / S); return g; };
const swatch = (g, red) => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, 1004 / S, (red ? 760 : 240) / S); return g; };

// film drawn over a cylinder: fine hoop-wise ripples smear reflections vertically
function brushed() { const n = 512, t = canvasTex(n, n, g => { const r = rng(41); g.fillStyle = 'rgb(128,128,255)'; g.fillRect(0, 0, n, n); for (let i = 0; i < 1500; i++) { const v = (r() + r() + r() - 1.5) * 15, x = r() * n, y = r() * n, l = 40 + r() * 260, h = 2 + r() * 9; g.fillStyle = `rgba(${128 + (r() - .5) * 8 | 0},${128 + v | 0},252,.4)`; g.fillRect(x, y, l, h); g.fillRect(x - n, y, l, h); } }, { srgb: false }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2.3, 3.2); return t; }
// Polished film mirrors its dark neighbourhood (own shadow, deck, black sky), which the coarse probe cannot know: bake it as streaks.
function tintFoil(m, depth, facets) { const g = m.geometry, p = g.attributes.position, n = g.attributes.normal, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), nx = n.getX(i), ny = n.getY(i), nz = n.getZ(i); let d;
    if (facets) { const q = vnoise(nx * 2.3 + x * 7 + 3, ny * 2.3 + y * 12, nz * 2.3 + z * 7) + .35 * vnoise(x * 34, y * 46, z * 34); d = .12 + .55 * ss(-.22, .02, q) + 1.1 * ss(.10, .26, q); } else { const a = Math.atan2(nz, nx); d = .5 + .55 * vnoise(Math.cos(a) * 5.5, 3, Math.sin(a) * 5.5) + .35 * vnoise(Math.cos(a) * 17, y * 2.2, Math.sin(a) * 17); d = (Math.min(1, Math.max(0, d)) + 1.0 * ss(.28, .5, vnoise(Math.cos(a) * 9 + 5, 1, Math.sin(a) * 9))) * mix(.55, 1, ss(.236, .30, y)); }
    const k = 1 - depth * (1 - d); const hot = Math.max(0, d - 1); c[i * 3] = k * (1 + hot); c[i * 3 + 1] = k * mix(.80, 1, Math.min(1, d)) * (1 + hot * 1.7); c[i * 3 + 2] = k * mix(.70, 1, Math.min(1, d)) * (1 + hot); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return m; }
// square foil box whose upper corners are folded in: triangular facets, softly pillowed sides
function tailored(a, y0, y1, cut) { const P = [], U = [], ns = 26, nc = 9, nv = 14, per = 4 * (ns + nc);
  const pt = (i, v) => { i = (i + per) % per; const q = Math.floor(i / (ns + nc)), k = i - q * (ns + nc), c = mix(.004, cut, v); let x, z; if (k < ns) { x = a; z = mix(-a + c, a - c, k / ns); } else { const t = (k - ns) / nc; x = a - c * t; z = a - c + c * t; }
    const w = .0032 * vnoise(i / per * 26 + q, v * 2.2, q * 3) + .0014 * vnoise(i * .33, v * 9, 7), h = Math.sin(v * PI) * .003, r = Math.hypot(x, z), s = 1 + (w + h) / r; x *= s; z *= s; const A = q * PI / 2, C = Math.cos(A), S = Math.sin(A); return [x * C - z * S, y0 + (y1 - y0) * v, x * S + z * C]; };
  const top = (i, t) => { const p = pt(i, 1); return [p[0] * (1 - t * .75), y1 + .0025 * vnoise(p[0] * (1 - t) * 40, t * 4, p[2] * 40) * Math.min(1, t * 3), p[2] * (1 - t * .75)]; };
  const put = (p, u, v) => { P.push(...p); U.push(u, v); }, uP = i => i / per * 8 * a * .92;
  for (let i = 0; i < per; i++) { for (let j = 0; j < nv; j++) { const v = j / nv, w = (j + 1) / nv, A = pt(i, v), B = pt(i + 1, v), C = pt(i + 1, w), D = pt(i, w); put(A, uP(i), A[1]); put(D, uP(i), D[1]); put(B, uP(i + 1), B[1]); put(B, uP(i + 1), B[1]); put(D, uP(i), D[1]); put(C, uP(i + 1), C[1]); }
    for (let j = 0; j < 5; j++) { const A = top(i, j / 5), B = top(i + 1, j / 5), C = top(i + 1, (j + 1) / 5), D = top(i, (j + 1) / 5); for (const q of [A, D, B, B, D, C]) put(q, q[0], q[2]); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); return smooth(g, .92); }
// ================================================================ PSEP
function buildPsep(mk, tex, M) {
  const root = new THREE.Group(), g = grp(root); g.rotation.y = -PI / 2; g.position.y = -.022; // authored as seen in 5948: x right (east), z toward the camera (south)
  const foil = [], drum = [], alu = [], white = [], dark = [], red = [];
  // pallet with pressed ribs
  const BW = .54, BD = .58; alu.push(rbox(BW, .010, BD, .003, 0, .098, 0), rbox(BW - .035, .115, BD - .035, .004, 0, .036, 0));
  for (const s of [-1, 1]) { alu.push(rbox(BW, .012, .022, .003, 0, .014, s * (BD / 2 - .011)), rbox(.022, .012, BD, .003, s * (BW / 2 - .011), .014, 0));
    for (let i = 0; i < 7; i++) { alu.push(box(.007, .082, .024, -BW / 2 + .012 + i * (BW - .024) / 6, .055, s * (BD / 2 - .013)), box(.024, .082, .007, s * (BW / 2 - .013), .055, -BD / 2 + .012 + i * (BD - .024) / 6)); }
    for (let i = 0; i < 12; i++) alu.push(bolt(-BW / 2 + .02 + i * (BW - .04) / 11, .1045, s * (BD / 2 - .009)), bolt(s * (BW / 2 - .009), .1045, -BD / 2 + .02 + i * (BD - .04) / 11)); }
  // deck blanket, sensor housing, drum
  foil.push(crumple(box(BW - .05, .024, BD - .05, 0, .113, 0), .007, .020, 11, 2));
  foil.push(tailored(.17, .122, .243, .074));
  const R = .138, y0 = .236, y1 = .478; { const c = new THREE.CylinderGeometry(R, R, y1 - y0, 120, 30, true).toNonIndexed(), p = c.attributes.position, u = c.attributes.uv;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), th = Math.atan2(z, x), e = Math.abs(y) / ((y1 - y0) / 2); const f = .0011 * vnoise(x * 34, y * 3 + 4, z * 34) + .0016 * vnoise(x * 13 + 3, y * 7, z * 13) * (1 - e * e * .7) + .0011 * vnoise(x * 90, y * 90, z * 90) * ss(.86, 1, e); const k = 1 + f / R; p.setXYZ(i, x * k, y + (y0 + y1) / 2, z * k); u.setXY(i, (th + PI) * R, y); } drum.push(smooth(c, .3)); }
  drum.push(lathe([[0, y1 - .006], [.05, y1 - .0065], [.10, y1 - .005], [R - .006, y1 - .004]], 64));
  alu.push(at(new THREE.TorusGeometry(R - .001, .0035, 8, 96).rotateX(PI / 2), 0, y1, 0), at(new THREE.TorusGeometry(R + .0005, .0022, 6, 96).rotateX(PI / 2), 0, y0 + .006, 0));
  { const th = 2.02, c = Math.cos(th), s = Math.sin(th), sx = -s, sz = c; // lap seam: silver tape with white stitches
    const strip = (w, h, d, off, y) => { const b = box(w, h, d); b.rotateY(-(th - PI / 2)); return at(b, c * (R + .0012) + sx * off, y, s * (R + .0012) + sz * off); };
    alu.push(strip(.013, y1 - y0 - .012, .0016, 0, (y0 + y1) / 2)); for (let i = 0; i < 21; i++) white.push(strip(.0045, .0066, .0028, -.0068, y0 + .015 + i * .0106)); }
  // top: white tape, level and three post gnomon
  { const t = new THREE.RingGeometry(R - .034, R - .008, 40, 1, -.62, 1.85).rotateX(-PI / 2); white.push(at(t, 0, y1 - .0005, 0)); white.push(box(.060, .003, .030, -.075, y1 - .003, .02)); }
  { const x = -.012, z = .098, h = .155; white.push(rbox(.060, .012, .022, .002, x, y1 + .004, z)); for (const i of [-1, 0, 1]) { alu.push(tube(V(x + i * .0175, y1 + .008, z), V(x + i * .0175, y1 + h, z), .0024, .0022, 10)); white.push(tube(V(x + i * .0175, y1 + .008, z), V(x + i * .0175, y1 + .03, z), .0052, .0046, 12)); red.push(tube(V(x + i * .0175, y1 + h - .010, z), V(x + i * .0175, y1 + h + .001, z), .0029, .0029, 10)); } alu.push(box(.043, .003, .006, x, y1 + h - .012, z)); }
  { const x = .045, z = -.03; alu.push(tube(V(x, y1 - .006, z), V(x, y1 + .008, z), .024, .023, 32)); dark.push(disc(.0195, y1 + .0084, x, z)); alu.push(at(new THREE.TorusGeometry(.0205, .0018, 6, 32).rotateX(PI / 2), x, y1 + .0085, z)); }
  // isotope heaters with cooling fins on the outer corners
  for (const [x, z] of [[-.205, -.225], [-.215, .06]]) { foil.push(crumple(at(new THREE.CylinderGeometry(.040, .043, .030, 26, 2), x, .134, z), .004, .014, 30, 1)); white.push(lathe([[0, .222], [.012, .222], [.030, .219], [.033, .214], [.033, .148]], 32).translate(x, 0, z)); for (let i = 0; i < 5; i++) white.push(at(new THREE.CylinderGeometry(.0385, .0385, .0024, 32), x, .158 + i * .0115, z)); alu.push(bolt(x, .224, z, .007, .006)); }
  // carry bracket on the front left corner
  white.push(rbox(.150, .010, .030, .002, -.300, .112, .245), rbox(.012, .040, .034, .002, -.232, .125, .245), rbox(.012, .034, .034, .002, -.300, .128, .245), rbox(.026, .013, .062, .002, -.365, .118, .245), rbox(.006, .052, .012, .002, -.300, .150, .250)); alu.push(tube(V(-.375, .127, .245), V(-.225, .127, .245), .0065, .0065, 14)); for (const x of [-.355, -.325, -.27]) alu.push(bolt(x, .119, .236), bolt(x, .119, .254));
  white.push(rbox(.030, .056, .012, .002, .190, .070, BD / 2 + .004), rbox(.060, .008, .030, .002, .190, .102, BD / 2 - .006)); red.push(box(.026, .0012, .014, -.12, .1048, .272), box(.014, .0012, .030, .25, .1048, .12));
  // electronics: small foil wrapped boxes and mast cup
  foil.push(crumple(box(.075, .085, .10, .205, .165, .07), .008, .016, 16, 9), crumple(box(.060, .060, .09, .115, .150, -.215), .008, .016, 18, 3));
  const mx = .215, mz = -.16, my = .238; foil.push(lathe([[.040, .118], [.041, .150], [.034, .158], [.0335, .166], [.0345, .200], [.034, my - .004], [.024, my - .002]], 40).translate(mx, 0, mz)); alu.push(at(new THREE.TorusGeometry(.0346, .0022, 6, 40).rotateX(PI / 2), mx, .162, mz));
  alu.push(plate([[-.013, 0], [.013, 0], [.013, .038], [0, .046], [-.013, .038]], [[0, .032, .004]], .004).rotateY(PI / 2).translate(mx - .0235, my - .008, mz), plate([[-.013, 0], [.013, 0], [.013, .038], [0, .046], [-.013, .038]], [[0, .032, .004]], .004).rotateY(PI / 2).translate(mx + .0235, my - .008, mz)); alu.push(tube(V(mx - .028, my + .024, mz), V(mx + .028, my + .024, mz), .0038, .0038, 10));
  // harness
  white.push(wire([[.115, .185, -.17], [.150, .235, -.155], [.185, .205, -.12], [.180, .15, -.06], [.19, .205, .03]], .0036), wire([[-.180, .150, .075], [-.195, .132, .15], [-.13, .129, .215], [0, .131, .232], [.13, .130, .225], [.205, .131, .17], [.205, .150, .118]], .0028), wire([[mx + .03, .14, mz + .02], [.25, .133, -.08], [.245, .13, .02], [.225, .15, .11]], .0026));
  alu.push(wire([[.195, .190, .085], [.158, .27, .095], [.150, .36, .04], [.146, .455, .02], [.12, .482, .01]].map((q, i) => i ? q : [.198, .170, .085]), .0034), wire([[-.19, .130, -.18], [-.20, .127, -.08], [-.17, .15, .0], [-.168, .20, .02]], .0030));
  red.push(tube(V(.1535, .30, .078), V(.1515, .325, .064), .0052, .0052, 10), tube(V(.165, .222, -.148), V(.178, .216, -.135), .0050, .0050, 10));
  for (const s of [-1, 1]) for (const z of [-.17, .17]) alu.push(rbox(.030, .094, .008, .002, s * .252, .152, z - .013), rbox(.030, .094, .008, .002, s * .252, .152, z + .013), tube(V(s * .256, .19, z - .020), V(s * .256, .19, z + .020), .004, .004, 10));
  // carry handle: narrow hoop that slides out of two guide tubes
  const hoop = grp(g, .135, 0, -.265); { for (const s of [-1, 1]) alu.push(tube(V(.135 + s * .026, .10, -.265), V(.135 + s * .026, .385, -.265), .0066, .0066, 14), tube(V(.135 + s * .026, .372, -.265), V(.135 + s * .026, .388, -.265), .0082, .0082, 14)); alu.push(box(.052, .010, .004, .135, .30, -.265), box(.052, .010, .004, .135, .18, -.265)); const w = .026, h = .50, pts = []; for (let i = 0; i <= 10; i++) { const a = PI * i / 10; pts.push([-Math.cos(a) * w * (i === 0 || i === 10 ? 1 : .96), h + Math.sin(a) * .024, 0]); } const l = [tube(V(-w, 0, 0), V(-w, h, 0), .0046, .0042, 10), tube(V(w, 0, 0), V(w, h, 0), .0046, .0042, 10), wire(pts, .0043, 24, 8), tube(V(-w, .30, 0), V(w, .30, 0), .003)]; add(hoop, l, M.alu); }
  tintFoil(add(g, foil, M.foil), .80, 1); tintFoil(add(g, drum, M.drum), .62, 0); add(g, alu, M.alu); add(g, white, M.white); add(g, dark, M.dark); add(g, red, M.red);
  // antenna: hinged mast, elevation/azimuth head, helix in its white radome
  const mast = grp(g, mx, my + .024, mz), ML = .335; add(mast, [tube(V(0, -.010, 0), V(0, ML - .02, 0), .0165, .0165, 28), lathe([[.0165, ML - .021], [.0160, ML - .016], [.0125, ML - .010], [0, ML - .009]], 28), rbox(.022, .034, .022, .003, 0, ML + .002, 0), wire([[.018, .02, .008], [.021, .10, .012], [.030, .17, .012], [.020, .25, .010], [.016, ML, .012]], .0026), wire([[-.017, .06, .012], [-.034, .12, .02], [-.03, .19, .022], [-.018, .23, .012]], .003)], M.white);
  add(mast, [tube(V(0, .045, 0), V(0, .057, 0), .0185, .0185, 28), tube(V(0, .20, 0), V(0, .212, 0), .0185, .0185, 28), tube(V(-.022, .206, .02), V(.026, .206, .02), .004), tube(V(-.030, ML + .012, 0), V(.030, ML + .012, 0), .007, .007, 16), at(new THREE.TorusGeometry(.030, .0035, 6, 28, 4.4).rotateX(PI / 2), 0, ML - .055, 0), wire([[0, ML - .055, .03], [.028, ML - .045, .044], [.052, ML - .036, .040]], .003)], M.alu);
  const ant = grp(mast, 0, ML + .012, 0), hol = []; for (const x of [-.026, 0, .026]) for (const y of [.012, .034, .056]) if (x || y !== .034) hol.push([x, y, .0036]);
  const pl = z => plate([[-.040, -.004], [.040, -.004], [.040, .070], [-.040, .070]], hol, .003).translate(0, 0, z);
  add(ant, [pl(.026), pl(-.026), box(.080, .003, .052, 0, .069, 0), box(.003, .072, .052, -.0385, .033, 0), tube(V(0, .064, 0), V(0, .105, 0), .0275, .0275, 36), lathe([[.0215, .100], [.0220, .104], [.0220, .588], [.0205, .5925], [0, .594]], 36)], M.white);
  add(ant, [tube(V(0, .104, 0), V(0, .108, 0), .0282, .0282, 36), tube(V(-.030, .034, 0), V(.030, .034, 0), .010, .010, 16), at(new THREE.TorusGeometry(.0222, .0011, 6, 36).rotateX(PI / 2), 0, .575, 0), tube(V(.041, .034, 0), V(.054, .034, 0), .011, .011, 18), bolt(.036, .0715, .02), bolt(-.036, .0715, .02), bolt(.036, .0715, -.02), bolt(-.036, .0715, -.02)], M.alu);
  // wings
  const T = panelTextures(), pm = mk({ map: T.map, roughnessMap: T.orm, metalnessMap: T.orm, normalMap: T.nrm, normalScale: new THREE.Vector2(.8, -.8), metalness: 1, roughness: 1 });
  const W = .335, H = .40, t = .010, wings = [];
  const panel = (mid, ex = []) => { const l = [at(uvRect(new THREE.PlaneGeometry(W, H), 0, 0, HALF, HALF), 0, 0, t / 2), at(uvRect(new THREE.PlaneGeometry(W, H).rotateY(PI), 500, mid ? 500 : 0, HALF, HALF), 0, 0, -t / 2)];
    for (const s of [-1, 1]) l.push(swatch(rbox(.006, H + .006, t + .003, .0012, s * W / 2, 0, 0)), swatch(rbox(W + .006, .006, t + .003, .0012, 0, s * H / 2, 0)));
    return l.concat(ex.map(e => swatch(e[0], e[1]))); };
  const hinge = (x, z) => { const o = []; for (const y of [-.16, -.06, .06, .16]) o.push([tube(V(x, y - .014, z), V(x, y + .014, z), .0042, .0042, 10)], [box(.022, .020, .0018, x, y, -t / 2 - .001)], [bolt(x - .008, y, -t / 2 - .003, .0025, .003, 'z')], [bolt(x + .008, y, -t / 2 - .003, .0025, .003, 'z')]); return o; };
  for (const s of [1, -1]) {
    const w = grp(g, s * .256, .19, 0); w.rotation.y = s > 0 ? 0 : PI; const arm = grp(w), L = .36, a = [];
    for (const z of [-.17, .17]) { a.push(rbox(L, .018, .010, .002, L / 2, 0, z)); for (const x of [.02, .17, L - .012]) a.push(bolt(x, 0, z + .006, .0045, .004, 'z'), bolt(x, 0, z - .006, .0045, .004, 'z')); }
    a.push(tube(V(L - .03, 0, -.17), V(L - .03, 0, .17), .005, .005, 10), tube(V(.10, 0, -.17), V(.10, 0, .17), .004, .004, 10), wire([[.03, .010, .164], [.12, .014, .160], [.22, .009, .163], [.33, .013, .158]], .0022)); add(arm, a, M.alu);
    const head = grp(arm, L, 0, 0), P = grp(head); P.rotation.y = PI / 2; P.position.x = .020;
    const ex = []; for (const x of [-.17 * .92, .17 * .92]) { ex.push([rbox(.012, H - .02, .010, .002, x, 0, -t / 2 - .006)], [rbox(.014, .05, .016, .002, x, 0, -t / 2 - .012)], [rbox(.016, .022, .014, .002, x, H / 2 - .016, -t / 2 - .010)]); for (let i = 0; i < 7; i++) ex.push([bolt(x, -.15 + i * .05, -t / 2 - .0125, .003, .003, 'z')]); }
    ex.push([tube(V(-.155, -.045, -t / 2 - .008), V(.155, -.045, -t / 2 - .008), .004)], [box(.03, .0015, .012, -.08, H / 2 + .0036, 0), 1]); add(P, panel(1, ex), pm);
    const fold = (d, pz) => { const o = grp(P, d * (W / 2 + .004), 0, pz), e = hinge(-d * (W / 2 + .004), pz); e.push([box(.028, .0015, .013, d * .06, H / 2 + .0036, 0), 1], [box(.018, .013, .0015, -d * .10, H / 2 - .008, t / 2 + .001), 1], [rbox(.010, .022, .010, .002, d * (W / 2 + .003), .05, 0)], [rbox(.010, .022, .010, .002, d * (W / 2 + .003), -.11, 0)]); add(o, panel(0, e), pm).position.set(d * (W / 2 + .004), 0, -pz); return o; };
    const A = fold(1, .0085), B = fold(-1, .0165);
    const so = grp(arm, .155, .004, 0), si = grp(arm); const two = f => [...f(-.154), ...f(.154)]; add(so, two(z => [tube(V(0, 0, z), V(0, .165, z), .0055, .0055, 12), tube(V(0, .155, z), V(0, .168, z), .0072, .0072, 12), tube(V(0, 0, z - .012), V(0, 0, z + .012), .005)]), M.alu); add(si, two(z => [tube(V(0, 0, z), V(0, -.20, z), .0036, .0036, 10), tube(V(0, 0, z - .010), V(0, 0, z + .010), .0045)]), M.alu);
    wings.push({ s, arm, head, A, B, so, si });
  }
  const E = 23.5 * PI / 180, pt = V();
  root.userData.deploy = k => {
    for (const w of wings) { const o = w.s > 0 ? 0 : .05, q = ss(o, .48 + o, k), th = PI / 2 * (1 - q), al = 30 * PI / 180 * ss(.15 + o, .55 + o, k); w.arm.rotation.z = th; w.head.rotation.z = al - th; const sl = w.head.position.x = mix(.170, .36, ss(.03 + o, .40 + o, k)); // the folded stack rides out along the arms while they swing down
     
      const b = -PI * (1 - ss(.46 + o, .68 + o, k)), a = -PI * (1 - ss(.62 + o, .86 + o, k)); w.B.rotation.y = -b; w.A.rotation.y = a;
      pt.set(-.002, H / 2 - .016, 0).applyAxisAngle(V(0, 0, 1), w.head.rotation.z); pt.x += sl; const dx = pt.x - .155, dy = pt.y - .004, r = Math.atan2(dy, dx) - PI / 2; w.so.rotation.z = w.si.rotation.z = r; w.si.position.set(pt.x, pt.y, 0); }
    hoop.position.y = mix(.105, .36, ss(.04, .26, k));
    const m = ss(.42, .74, k), n = ss(.60, .96, k); mast.rotation.x = PI / 2 * (1 - m) * .985; ant.rotation.x = -PI * .985 * (1 - n); ant.rotation.z = E * ss(.86, 1, k);
  };
  root.userData.deploy(1); return root;
}

// ================================================================ LRRR
// Total internal reflection shows three real edges and their three mirror images; sectors differ in brightness.
function cubeTexture() { const r = rng(1234); return canvasTex(1024, 1024, g => { g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 1024); for (let v = 0; v < 16; v++) { const x = (v % 4) * 256 + 128, y = (v >> 2) * 256 + 128;
  for (let f = 0; f < 6; f++) { const a = f * PI / 3, l = 18 + r() ** 2 * 120, q = g.createRadialGradient(x, y, 4, x, y, 128), c = (k, b) => `rgb(${l * k | 0},${l * k * 1.04 | 0},${l * k * (1.12 + b) | 0})`; q.addColorStop(0, c(.5 + r() * .6, .05)); q.addColorStop(.6, c(.7 + r() * .5, .1)); q.addColorStop(1, c(.4, .2)); g.fillStyle = q; g.beginPath(); g.moveTo(x, y); g.arc(x, y, 127, a, a + PI / 3 + .01); g.fill(); if (r() > .45) { const b = a + .15 + r() * .4; g.fillStyle = `rgba(200,212,230,${.10 + r() * .28})`; g.beginPath(); g.arc(x, y, 40 + r() * 80, b, b + .3); g.lineTo(x, y); g.fill(); } }
  for (let f = 0; f < 6; f++) { const a = f * PI / 3; g.strokeStyle = f & 1 ? 'rgba(6,8,10,.85)' : 'rgba(205,215,226,.75)'; g.lineWidth = f & 1 ? 3 : 2.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 127, y + Math.sin(a) * 127); g.stroke(); } } }); }
function buildLrrr(mk, tex, M) {
  const root = new THREE.Group(), g = grp(root); g.rotation.y = -PI / 2;
  const white = [], alu = [], red = [], BX = .60, BZ = .54, px = -.245, py = .078; // hinge line on the west side
  white.push(rbox(BX, .010, BZ, .003, 0, .030, 0)); for (const s of [-1, 1]) { white.push(rbox(BX, .058, .012, .003, 0, .003, s * (BZ / 2 - .006)), rbox(.012, .058, BZ, .003, s * (BX / 2 - .006), .003, 0)); for (let i = 0; i < 9; i++) alu.push(bolt(-.27 + i * .0675, .0365, s * (BZ / 2 - .010))); }
  const fin = (x, z, w, h, lean = 0) => white.push(plate([[-w / 2, 0], [w / 2, 0], [w * .16 + lean, h], [-w * .16 + lean, h]], h > .05 ? [[lean * .4, h * .36, w * .13]] : [], .005).translate(x, .034, z));
  for (const s of [-1, 1]) { const z = s * .222; fin(-.12, z, .055, .040, -.01); fin(-.05, z, .055, .046, -.01); fin(.16, z, .052, .060, 0); fin(.235, z, .030, .072, 0); white.push(box(.40, .010, .006, .05, .037, z));
    // curved, perforated tilt guide centred on the hinge
    const r0 = .262, r1 = .300, a0 = -.115, a1 = .60, pts = [], h = [], N = 16; for (let i = 0; i <= N; i++) { const a = mix(a0, a1, i / N); pts.push([Math.cos(a) * r1, Math.sin(a) * r1]); } for (let i = N; i >= 0; i--) { const a = mix(a0, a1, i / N); pts.push([Math.cos(a) * r0, Math.sin(a) * r0]); } for (let i = 0; i < 6; i++) { const a = mix(a0 + .12, a1 - .07, i / 5); h.push([Math.cos(a) * .281, Math.sin(a) * .281, .0085]); }
    white.push(plate(pts, h, .006).translate(px, py, s * .250)); for (const r of [r0, r1]) { const c = []; for (let i = 0; i <= 8; i++) { const a = mix(a0, a1, i / 8); c.push([px + Math.cos(a) * r, py + Math.sin(a) * r, s * .250]); } white.push(wire(c, .0045, 20, 8)); }
    white.push(plate([[-.030, 0], [.030, 0], [.013, .056], [-.013, .056]], [[0, .044, .005]], .006).translate(px, .034, s * .244)); alu.push(tube(V(px, py, s * .218), V(px, py, s * .254), .005, .005, 12), bolt(px, py, s * .256, .008, .006, 'z')); }
  white.push(rbox(.055, .026, .075, .003, -.318, .030, .205), rbox(.070, .022, .12, .003, .315, .028, .16), rbox(.020, .060, .020, .002, .275, .065, .12)); alu.push(tube(V(.275, .09, .12), V(.275, .125, .12), .006, .006, 14));
  { const c = [[.302, .035, -.07], [.330, .038, -.07], [.350, .045, -.065], [.355, .048, -.05], [.355, .048, .02], [.355, .048, .05], [.350, .045, .065], [.330, .038, .07], [.302, .035, .07]]; alu.push(wire(c, .0052, 40, 10)); }
  for (const x of [-.18, 0, .18]) white.push(box(.014, .010, BZ - .04, x, .040, 0)); red.push(box(.020, .0012, .034, -.318, .0438, .205), box(.030, .0012, .012, .10, .0358, .255));
  add(g, white, M.whiteB); add(g, alu, M.alu); add(g, red, M.red);
  // ---- array: 10 x 10 silica corner cubes in a machined panel
  const tilt = grp(g, px, py, 0), A = grp(tilt, .235, .048, 0), N = 10, P = .0446, SZ = .460, D = .074, face = [], ring = [], cube = [], cuv = []; const yT = D / 2;
  const tri = (o, a, b, c) => { o.push(...a, ...b, ...c); }, rn = rng(31), SEG = 24;
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const cx = (i - 4.5) * P, cz = (j - 4.5) * P, rA = .0197, rB = .0186, rC = .0168, dg = .0052, dr = .0040; const c = (r, y, a) => [cx + Math.cos(a) * r, y, cz + Math.sin(a) * r]; const sq = a => { const x = Math.cos(a), z = Math.sin(a), m = Math.max(Math.abs(x), Math.abs(z)), hw = P / 2; return [cx + x / m * hw, yT, cz + z / m * hw]; };
    for (let s = 0; s < SEG; s++) { const a = s / SEG * 2 * PI, b = (s + 1) / SEG * 2 * PI; const Q = (o, r1, y1, r2, y2) => { tri(o, c(r1, y1, a), c(r1, y1, b), c(r2, y2, a)); tri(o, c(r2, y2, a), c(r1, y1, b), c(r2, y2, b)); };
      tri(face, sq(a), c(rA, yT, a), sq(b)); tri(face, sq(b), c(rA, yT, a), c(rA, yT, b)); const F = (r1, y1, r2, y2) => { tri(face, c(r1, y1, a), c(r2, y2, a), c(r1, y1, b)); tri(face, c(r1, y1, b), c(r2, y2, a), c(r2, y2, b)); };
      F(rA, yT, rB, yT - .0011); F(rB, yT - .0011, rB, yT - dr); const G = (r1, y1, r2, y2) => { tri(ring, c(r1, y1, a), c(r2, y2, a), c(r1, y1, b)); tri(ring, c(r1, y1, b), c(r2, y2, a), c(r2, y2, b)); }; G(rB, yT - dr, rC, yT - dr); G(rC, yT - dr, rC, yT - dg); }
    // corner cube seen through its front window: depth foreshortened by the refractive index
    const o = (rn() * 3 | 0) * 2 * PI / 3 + ((i + j) & 1 ? PI : 0) + (rn() - .5) * .10, sl = 1.414 / 1.46, top = yT - dg, ap = [cx, top - rC * sl, cz]; for (let f = 0; f < 3; f++) for (let s = 0; s < 8; s++) { const p = u => { const d = (u / 8 - .5) * 2 * PI / 3; return [cx + Math.cos(o + f * 2 * PI / 3 + d) * rC, top - rC * sl * (1 - Math.cos(d)), cz + Math.sin(o + f * 2 * PI / 3 + d) * rC]; }; const a = p(s), b = p(s + 1); tri(cube, ap, b, a); { const vr = (i * 7 + j * 3 + (i * j) % 5) % 16, uv = q => { const X = (q[0] - cx) / rC, Z = (q[2] - cz) / rC, co = Math.cos(o + PI / 3), si = Math.sin(o + PI / 3); cuv.push(((vr % 4) + .5 + (X * co + Z * si) * .49) / 4, 1 - ((vr >> 2) + .5 + (Z * co - X * si) * .49) / 4); }; uv(ap); uv(b); uv(a); } tri(ring, [a[0], top, a[2]], a, [b[0], top, b[2]]); tri(ring, [b[0], top, b[2]], a, b); } }
  const geo = l => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(l, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(l.length / 3 * 2, 2)); return boxUV(q); };
  // edge strip, pocketed sides, floor with the retainer cups
  const hw = SZ / 2, in0 = P * 5, e = (hw - in0); const body = []; for (const s of [-1, 1]) { body.push(box(SZ, .004, e, 0, yT - .002, s * (in0 + e / 2)), box(e, .004, 2 * in0, s * (in0 + e / 2), yT - .002, 0)); }
  const side = []; for (const s of [-1, 1]) { side.push(box(SZ, .006, .012, 0, yT - .0072, s * (hw - .006)), box(SZ, .006, .012, 0, -yT + .003, s * (hw - .006)), box(SZ, .004, .010, 0, .004, s * (hw - .006)), box(.012, .006, SZ, s * (hw - .006), yT - .0072, 0), box(.012, .006, SZ, s * (hw - .006), -yT + .003, 0), box(.010, .004, SZ, s * (hw - .006), .004, 0), box(SZ - .03, D - .01, .003, 0, -.002, s * (hw - .013)), box(.003, D - .01, SZ - .03, s * (hw - .013), -.002, 0));
    for (let i = 0; i <= N; i++) { const x = (i - 5) * P * .985; side.push(box(.005, D - .006, .012, x, -.002, s * (hw - .006)), box(.012, D - .006, .005, s * (hw - .006), -.002, x)); if (i < N) for (const y of [.017, -.014]) { side.push(bolt(x + P / 2, y, s * (hw - .011), .0085, .006, 'z')); side.push(bolt(s * (hw - .011), y, x + P / 2, .0085, .006, 'x')); } } }
  side.push(box(SZ - .02, .003, SZ - .02, 0, -yT + .012, 0)); for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) side.push(at(new THREE.CylinderGeometry(.0165, .014, .012, 10, 1), (i - 4.5) * P, -yT + .006, (j - 4.5) * P));
  for (const s of [-1, 1]) { body.push(tube(V(.045, -.02, s * hw), V(.045, -.02, s * .262), .006, .006, 14), bolt(.045, -.02, s * .262, .011, .008, 'z')); } body.push(rbox(.030, .040, .060, .003, hw + .012, .004, .17));
  add(A, geo(face), M.plate); add(A, geo(ring), M.teflon); { const q = geo(cube); q.setAttribute('uv', new THREE.Float32BufferAttribute(cuv, 2)); add(A, q, M.cube); } add(A, side, M.whiteB); add(A, body, M.plate);
  { const l = []; for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 1], [0, -1]]) l.push(bolt(x * (hw - .0035), yT + .001, z * (hw - .0035), .0028, .002)); l.push(tube(V(-.03, yT, -hw - .012), V(-.03, yT + .004, -hw - .012), .010, .010, 20)); add(A, l, M.alu); }
  // aiming handle: telescoping gold anodised rod
  const rod = grp(g, -.318, .055, .245), out = tube(V(0, 0, 0), V(0, .30, 0), .0072, .0066, 14); add(rod, [out, tube(V(0, .285, 0), V(0, .305, 0), .0088, .0088, 14), tube(V(0, -.004, -.014), V(0, -.004, .014), .007), box(.016, .024, .008, 0, .004, 0)], M.bronze);
  const inn = grp(rod); add(inn, [tube(V(0, 0, 0), V(0, .27, 0), .0050, .0048, 12)], M.gold); add(inn, [lathe([[.0055, .245], [.0085, .252], [.0105, .275], [.0095, .292], [.004, .300], [0, .300]], 18)], M.yellow);
  root.userData.pole = rod; const E = 23.5 * PI / 180;
  root.userData.deploy = k => { tilt.rotation.z = E * ss(.35, .95, k); rod.rotation.z = mix(-PI / 2, 47 * PI / 180, ss(.0, .45, k)); inn.position.y = mix(.02, .275, ss(.35, .7, k)); };
  root.userData.deploy(1); return root;
}

// ================================================================ solar wind composition experiment
function buildSwc(mk, tex, M) {
  const root = new THREE.Group(), pole = grp(root), secs = [], n = 5, SL = .36, ST = .287, rs = [.0140, .0126, .0112, .0098, .0085];
  for (let i = 0; i < n; i++) { const l = [tube(V(0, 0, 0), V(0, SL, 0), rs[i], rs[i], 24)]; if (i < n - 1) l.push(tube(V(0, SL - .016, 0), V(0, SL + .001, 0), rs[i] + .0016, rs[i] + .0016, 24)); else l.push(tube(V(0, SL, 0), V(0, SL + .02, 0), .0105, .0105, 24)); if (!i) l.push(tube(V(0, -.14, 0), V(0, 0, 0), .003, rs[0], 20)); secs.push(add(pole, l, M.pole)); }
  const band = add(pole, tube(V(0, .285, 0), V(0, .345, 0), .0092, .0092, 24), M.red);
  // reel with spring, arm across the top of the staff
  const W = .30, L = 1.36, reel = grp(root), fz = .029; add(reel, [tube(V(-.168, 0, fz), V(.168, 0, fz), .0052, .0052, 14), tube(V(-.170, 0, fz), V(-.152, 0, fz), .0125, .0125, 24), tube(V(.152, 0, fz), V(.170, 0, fz), .0125, .0125, 24), rbox(.026, .030, .034, .003, 0, .0, .004)], M.alu);
  const roll = add(reel, at(new THREE.CylinderGeometry(1, 1, W, 32, 1, true).rotateZ(PI / 2), 0, 0, 0), M.roll); roll.position.z = fz;
  const map = canvasTex(256, 1024, (g, w, h) => { const r = rng(12); g.fillStyle = '#d3d3d8'; g.fillRect(0, 0, w, h); for (let i = 0; i < 170; i++) { g.fillStyle = `rgba(${r() > .5 ? '255,255,255' : '90,92,100'},${r() * .07})`; g.fillRect(r() * w - 40, r() * h, 60 + r() * 200, 1 + r() * 5); } for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(${r() > .5 ? '240,240,245' : '80,82,90'},${.08 + r() * .14})`; g.lineWidth = .8; const x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - .5) * 90, y + (r() - .5) * 60); g.stroke(); }
    const b = h * .945; g.fillStyle = '#7a5d33'; g.fillRect(0, b, w, h - b); for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(${r() > .5 ? '190,150,90' : '40,28,14'},${r() * .16})`; g.fillRect(r() * w - 20, b + r() * (h - b), 80, 1 + r() * 3); } g.fillStyle = 'rgba(90,90,96,.6)'; g.fillRect(0, b - 14, w, 1.5); g.fillStyle = 'rgba(120,52,48,.75)'; g.font = 'bold 15px Arial'; g.save(); g.translate(150, b - 24); g.scale(-1, .75); g.fillText('S W C', 0, 0); g.restore(); g.fillStyle = 'rgba(70,72,80,.35)'; g.fillRect(1, 0, 2, h); g.fillRect(w - 3, 0, 2, h); });
  const nm = rep(tex.crinkle, .55, 2.5), fm = mk({ map, color: 0xb4b6ba, metalness: .9, roughness: .40, normalMap: nm, normalScale: new THREE.Vector2(.07, .07), side: 2 });
  const nx = 14, ny = 96, fg = new THREE.PlaneGeometry(W, 1, nx, ny), fp = fg.attributes.position, foil = add(root, fg, fm); foil.frustumCulled = false;
  const hook = grp(root); add(hook, [box(.285, .010, .003, 0, 0, fz + .0015).rotateY(-.045), tube(V(0, 0, fz), V(0, 0, 0), .003), tube(V(0, -.008, 0), V(0, .008, 0), .0166, .0166, 24)], M.alu);
  root.userData.pole = pole; let last = -1;
  root.userData.deploy = k => {
    const u = ss(0, .5, k); secs.forEach((s, i) => { s.position.y = i * ST * u; }); band.position.y = secs[n - 1].position.y; const top = secs[n - 1].position.y + SL + .012; { const f = 1 - ss(.30, .47, k); reel.rotation.z = PI / 2 * f; reel.position.y = top - .150 * f; }
    const l = L * ss(.48, 1, k); if (l === last) { return; } last = l; const out = l / L, R = Math.sqrt(.0062 ** 2 + (1 - out) * .000085); roll.scale.set(1, R, R); foil.visible = l > .01;
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const v = j / ny, s = v * L - (L - l), d = Math.max(0, s), x = (i / nx - .5) * W, q = v * L, f = out > .999 ? 1 : .8 + .2 * out, h = Math.min(1, d * 5) * f, e = Math.min(1, (l - d) * 9 + .1);
      const tw = .055 * d / L * Math.sin(1.2 + d) + .015, w = (.0045 * Math.sin(q * 9 + x * 7) + .0022 * vnoise(x * 16, q * 11, 1) + .0011 * vnoise(x * 5, q * 47, 4)) * h * e + .005 * h * e * (x / W * 2) ** 2; const zz = fz + R + w + x * tw * h + (1 - out) * .02 * d; fp.setXYZ(j * (nx + 1) + i, x * (1 - .012 * Math.sin(q * 5) * h), top - d, s < 0 ? fz + R * .5 : zz); }
    fp.needsUpdate = true; fg.computeVertexNormals(); hook.position.y = top - l + .012; hook.visible = l > .02;
  };
  root.userData.deploy(1); return root;
}

export function buildEasep(mk, tex) {
  const v2 = a => new THREE.Vector2(a, a), base = mk;
  mk = (o, off) => base({ emissive: o.color ?? 0xffffff, emissiveMap: o.map ?? null, emissiveIntensity: .022, ...o }, off); // light scattered between neighbouring surfaces, as in the terrain shadows
  const M = {
    foil: mk({ color: 0xc46238, vertexColors: true, metalness: 1, roughness: .16, normalMap: rep(tex.crinkle, 5), normalScale: v2(.30), side: 2 }),
    drum: mk({ color: 0xc06a48, vertexColors: true, metalness: 1, roughness: .13, normalMap: brushed(), normalScale: v2(1), side: 2 }),
    alu: mk({ emissiveIntensity: .04, color: 0xdcdedf, metalness: .85, roughness: .38, normalMap: rep(tex.sheet, 6), normalScale: v2(1.1), roughnessMap: rep(tex.rough, 4) }),
    white: mk({ emissiveIntensity: .04, color: 0xdedcd5, metalness: 0, roughness: .62, map: rep(tex.grime, 5), side: 2 }), dark: mk({ color: 0x0c0d0f, roughness: .15 }), red: mk({ color: 0xb42a22, roughness: .6 }),
    whiteB: mk({ emissiveIntensity: .04, color: 0xe0e1df, metalness: .1, roughness: .5, map: rep(tex.grime, 4), roughnessMap: rep(tex.rough, 3) }),
    plate: mk({ color: 0xa4a7a9, metalness: .6, roughness: .5, emissiveIntensity: .10, normalMap: rep(tex.sheet, 4), normalScale: v2(.4), roughnessMap: rep(tex.rough, 5) }, .035),
    teflon: mk({ color: 0xc4c3bd, roughness: .6, emissiveIntensity: .06, side: 2 }, .035), cube: mk({ color: 0xa3adb8, metalness: 1, roughness: .07, emissive: 0xffffff, emissiveMap: cubeTexture(), emissiveIntensity: .16 }),
    bronze: mk({ color: 0x3a2f1c, metalness: .7, roughness: .4 }), gold: mk({ color: 0xa58a4a, metalness: .85, roughness: .36 }), yellow: mk({ color: 0xc9a62c, roughness: .55 }),
    pole: mk({ color: 0xcfcfca, metalness: .45, roughness: .42, roughnessMap: rep(tex.rough, 4) }), roll: mk({ color: 0xc4c5c9, metalness: .8, roughness: .4 }),
  };
  return { psep: buildPsep(mk, tex, M), lrrr: buildLrrr(mk, tex, M), swc: buildSwc(mk, tex, M) };
}
