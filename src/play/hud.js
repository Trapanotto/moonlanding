// Arcade interface on top of the plain one: title with stars, score, gauges, markers, results.
import { Hud } from '../hud.js';
import * as THREE from 'three';
import { TOUCH } from './controls.js';
const el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h !== undefined) e.innerHTML = h; return e; }, K = (k, t) => `<li><kbd>${k}</kbd><span>${t}</span></li>`;
export const nf = n => Math.round(n).toLocaleString('de-CH').replace(/[’']/g, ' '), tf = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0').replace('.', ',')}`;
export const stars = n => `<b class="st" aria-label="${n} von 3 Sternen">${'★'.repeat(n)}<i>${'★'.repeat(3 - n)}</i></b>`;
export const KEYS = { flight: [['W A S D', 'Fähre in diese Richtung kippen'], ['LEERTASTE', 'Haupttriebwerk'], ['UMSCHALT', 'dazu: Turboschub'], ['Q / E', 'um die Hochachse drehen'], ['MAUS', 'Kamera'], ['R', 'neu starten'], ['P', 'Pause']], walk: [['W A S D', 'laufen'], ['UMSCHALT', 'rennen'], ['LEERTASTE', 'hüpfen, in der Luft halten: Jetpack'], ['MAUS', 'umsehen'], ['E', 'benutzen, einsteigen'], ['F', 'Foto'], ['1 / 3', 'Probenschaufel, Flagge'], ['C', 'Helm- oder Aussensicht'], ['V', 'Fernsehbild'], ['T', 'Übersicht'], ['P', 'Pause']], ride: [['W / S', 'Gas, bremsen und zurück'], ['A / D', 'lenken'], ['UMSCHALT', 'Turbo'], ['LEERTASTE', 'driften'], ['R', 'aufrichten'], ['C', 'Helm- oder Aussensicht'], ['E', 'aussteigen']], golf: [['A / D', 'zielen (auch mit der Maus)'], ['LEERTASTE', 'halten: ausholen, loslassen: schlagen'], ['C', 'Helm- oder Aussensicht'], ['E', 'aufhören']] };
export class ArcadeHud extends Hud {
  constructor(root) {
    super(root); const a = this.a = el('div', 'arc hide', `<div class="pop" aria-live="polite"></div><div class="gauges"></div><div class="meter hide"><i></i><u></u></div><div class="timer hide"></div><div class="marks"></div><div class="res hide"></div>`); root.insertBefore(a, this.menu); const q = s => a.querySelector(s); this.pop = q('.pop'); this.ga = q('.gauges'); this.me = q('.meter'); this.ti = q('.timer'); this.mk = q('.marks'); this.res = q('.res'); this.mks = [];
    if (TOUCH) { this.pb = el('button', 'pbtn hide', 'Pause'); root.append(this.pb); document.body.classList.add('touch'); }
  }
  flight() { } setCoach(t, w) { super.setCoach(t, w); }
  title({ quality, setQuality, start, eva }) {
    const b = this.best || {}, rows = [['landing', 'Landung'], ['race', 'Rover-Rennen'], ['golf', 'Mondgolf'], ['hunt', 'Sammeln'], ['tasks', 'Forschung']], tot = rows.reduce((s, [k]) => s + (b[k]?.stars || 0), 0);
    this.menu.innerHTML = `<h1>Eagle</h1><p class="sub">Lande sie selbst. Dann gehört der Mond dir.</p>
      <p class="lead">Bring die Mondfähre von Hand herunter, weich, gerade und mit dem letzten Treibstoff. Danach steigst du aus: Rover fahren, Golf spielen, mit dem Jetpack auf Schatzsuche gehen.</p>
      <nav><button class="go" id="m-go">Landung starten</button><button id="m-eva">Direkt auf den Mond</button></nav>
      ${b.total ? `<table class="best"><tbody>${rows.map(([k, n]) => `<tr><th>${n}</th><td>${stars(b[k]?.stars || 0)}</td><td>${b[k]?.text || ''}</td></tr>`).join('')}<tr><th>Beste Mission</th><td>${tot} von 15 Sternen</td><td>${nf(b.total)} Punkte</td></tr></tbody></table>` : ''}
      <div class="opts"><span>Bildqualität</span>${['auto', 'hoch', 'mittel', 'niedrig'].map(q => `<button data-q="${q}" aria-pressed="${q === (this.qSet || quality)}">${q}</button>`).join('')}</div>
      <details><summary>Steuerung</summary><div class="two"><ul>${KEYS.flight.map(k => K(...k)).join('')}</ul><ul>${KEYS.walk.map(k => K(...k)).join('')}</ul></div><p>Gamepad: linker Stick steuert, rechter Stick schaut, A springt oder gibt Schub, RT ist Turbo, X benutzt.</p></details>
      <details><summary>Über das Spiel</summary><p>Funkverkehr: Originalaufnahmen der NASA vom Juli 1969 (gemeinfrei). Bild der Erde: NASA-Foto AS11-40-5924. Der ursprüngliche Simulator aus der Kabine ist noch da: <a href="?klassisch">zum Simulator</a>.</p></details>`;
    const q = s => this.menu.querySelector(s); q('#m-go').onclick = start; q('#m-eva').onclick = eva; this.menu.querySelectorAll('[data-q]').forEach(x => x.onclick = () => setQuality(x.dataset.q)); this.show(this.menu, true);
  }
  arcade(on) { this.show(this.a, on); if (this.pb) this.show(this.pb, on); if (!on) { this.pop.innerHTML = ''; this.markers([]); this.show(this.res, false); } }
  clearPops() { this.pop.replaceChildren(); }
  award(n, t, big) { const e = el('p', big ? 'big' : '', `${t}${n ? ` <b>+${nf(n)}</b>` : ''}`); this.pop.prepend(e); while (this.pop.children.length > 1) this.pop.lastChild.remove(); setTimeout(() => e.classList.add('off'), big ? 3200 : 2000); setTimeout(() => e.remove(), big ? 3800 : 2600); }
  // [[name, value, unit, class, bar 0..1 | null], …]
  gauges(list) { const key = list.map(g => g[0] === 'Steigen' ? 'Sinken' : g[0]); if (key.join() !== this.gn) { const old = (this.gn || '').split(','); this.gn = key.join(); this.ga.innerHTML = key.map(k => `<div${old.includes(k) ? ' style="animation:none"' : ''}><span></span><b></b><i></i></div>`).join(''); for (const k of Object.keys(this._c)) if (k.startsWith('g')) delete this._c[k]; } list.forEach(([n, v, u, c, bar], i) => { const e = this.ga.children[i]; this.set(e.children[0], 'gn' + i, n); this.set(e.children[1], 'gv' + i, `${v}<small>${u || ''}</small>`); if (e.className !== (c || '')) e.className = c || ''; const b = e.children[2]; b.style.display = bar == null ? 'none' : ''; if (bar != null) b.style.setProperty('--k', bar.toFixed(3)); }); }
  meter(on, p, mark) { this.show(this.me, on); if (on) { this.me.style.setProperty('--k', p.toFixed(3)); this.me.lastChild.style.display = mark == null ? 'none' : ''; if (mark != null) this.me.style.setProperty('--m', mark.toFixed(3)); } }
  timer(t, sub) { this.show(this.ti, t !== null); if (t !== null) this.set(this.ti, 'ti', `<b>${tf(t)}</b><span>${sub || ''}</span>`); }
  _out(p, cam) { const v = this._v.copy(p).project(cam); return v.z > 1 || Math.abs(v.x) > .94 || v.y > .9 || v.y < -.9; }
  // world points as labels; off-screen ones stick to the edge
  markers(list, cam, from) {
    const w = innerWidth, h = innerHeight, v = this._v ||= new THREE.Vector3(); while (this.mks.length < list.length) { const e = el('div', 'mk', '<i></i><span></span>'); this.mk.append(e); this.mks.push(e); }
    const side = [0, 0]; this.mks.forEach((e, i) => { const m = list[i]; if (!m) { e.style.display = 'none'; return; } const d = Math.hypot(m.p.x - from.x, m.p.z - from.z); if (d < (m.hide ?? 5)) { e.style.display = 'none'; return; } if (m.edge && !this._out(m.p, cam)) { e.style.display = 'none'; return; } v.copy(m.p).project(cam); let x = v.x, y = v.y; const back = v.z > 1, off = back || Math.abs(x) > .94 || y > .74 || y < -.62; if (back) { x = -x; y = -.62; if (Math.abs(x) < .94) x = Math.sign(x || 1) * .94; } x = Math.min(.94, Math.max(-.94, x)); y = Math.min(.74, Math.max(-.62, y)); if (off && document.body.classList.contains('touch')) { if (!m.edge) { e.style.display = 'none'; return; } y = Math.max(.12, Math.min(h > w ? .3 : .5, y)); } else if (off && !m.edge) { const r = x > 0 ? 1 : 0; y = -.84 + .075 * side[r]++; x = r ? .12 : -.12; } e.style.display = ''; e.style.transform = `translate(${((x + 1) / 2 * w).toFixed(1)}px,${((1 - y) / 2 * h).toFixed(1)}px)`; const cl = 'mk' + (off ? ' off' : '') + (m.hot ? ' hot' : '') + (x > .8 || off && x < 0 && x > -.5 ? ' rt' : x < -.8 || off && x > 0 && x < .5 ? ' lf' : ''); if (e.className !== cl) e.className = cl; e.style.setProperty('--c', m.c || '#fff'); this.set(e.lastChild, 'mk' + i, `${off && x < 0 ? '← ' : ''}${m.n} <small>${d < 1000 ? Math.round(d) + ' m' : (d / 1000).toFixed(1).replace('.', ',') + ' km'}</small>${off && x > 0 ? ' →' : ''}`); });
  }
  result(html) { this.show(this.res, !!html); if (html) this.res.innerHTML = html; }
}
