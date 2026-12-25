// German interface: title, flight strip, captions, tasks, camera, debrief.
const el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h !== undefined) e.innerHTML = h; return e; };
const KEY = (k, t) => `<li><kbd>${k}</kbd><span>${t}</span></li>`;
export const FLIGHT_KEYS = [['W / S', 'Nase senken, Nase heben'], ['A / D', 'nach links, nach rechts neigen'], ['Q / E', 'gieren'], ['R / F', 'Sinkrate verringern, erhöhen (je 0,3 m/s)'], ['LEERTASTE', 'Triebwerk aus nach Bodenkontakt'], ['MAUS', 'umsehen'], ['H', 'Hilfen ein oder aus'], ['T', 'Tasten anzeigen'], ['P', 'Pause']];
export const EVA_KEYS = [['W A S D', 'gehen, auf der Leiter hoch und runter'], ['UMSCHALT', 'in weiten Sätzen laufen'], ['LEERTASTE', 'springen'], ['MAUS', 'umsehen'], ['E', 'benutzen'], ['1', 'Probenschaufel'], ['2', 'Hasselblad-Kamera'], ['3', 'Flagge'], ['V', 'Fernsehbild ein und aus'], ['T', 'Tasten anzeigen'], ['P', 'Pause']];
export const ASC_KEYS = [['LEERTASTE', 'Countdown, dann zünden'], ['MAUS', 'umsehen'], ['T', 'Tasten anzeigen'], ['P', 'Pause']];
export class Hud {
  constructor(root) {
    const load = document.querySelector('.load'); this.root = root; root.innerHTML = '';
    this.menu = el('section', 'menu'); this.strip = el('section', 'strip hide'); this.cap = el('div', 'cap'); this.hintE = el('div', 'hint'); this.coach = el('div', 'coach'); this.toastE = el('div', 'toast'); this.tasks = el('aside', 'tasks hide'); this.keys = el('aside', 'keys hide'); this.finder = el('div', 'finder hide'); this.over = el('section', 'over hide'); this.bars = el('div', 'bars'); this.plq = el('div', 'plq'); this.load = load || el('div', 'load');
    root.append(this.bars, this.finder, this.strip, this.coach, this.cap, this.hintE, this.toastE, this.plq, this.tasks, this.keys, this.menu, this.over, this.load);
    this.strip.innerHTML = `<div class="vel"><svg viewBox="-50 -50 100 100" aria-hidden="true"><circle r="46" class="ring"/><circle r="15" class="ok"/><path d="M-46 0H46M0-46V46" class="ax"/><path class="lm" d="M0-7L5 5L0 2L-5 5Z"/><line class="vec" x1="0" y1="0" x2="0" y2="0"/><circle class="dot" r="4"/></svg></div>
      <dl><div><dt>Höhe</dt><dd id="h-alt"></dd></div><div><dt id="h-vt">Sinkrate</dt><dd id="h-vs"></dd></div><div><dt>Vorwärts</dt><dd id="h-vf"></dd></div><div id="h-lw"><dt>Seitlich</dt><dd id="h-vl"></dd></div><div id="h-fw"><dt>Treibstoff</dt><dd id="h-fu"></dd></div><div id="h-gw"><dt>Boden unten</dt><dd id="h-gr"></dd></div></dl>`;
    this.q = k => this.strip.querySelector(k); this.finder.innerHTML = `<div class="frame">${Array.from({ length: 25 }, (_, i) => `<i style="left:${10 + (i % 5) * 20}%;top:${10 + Math.floor(i / 5) * 20}%"></i>`).join('')}<span class="cnt"></span></div><div class="flash"></div>`;
    this._c = {}; for (const e of [this.cap, this.toastE, this.coach, this.hintE]) e.setAttribute('aria-live', 'polite'); this.over.setAttribute('role', 'dialog'); this.over.setAttribute('aria-modal', 'true'); this.tasks.setAttribute('aria-label', 'Aufgaben');
  }
  set(e, k, v) { if (this._c[k] !== v) { this._c[k] = v; e.innerHTML = v; } }
  show(e, on) { e.classList.toggle('hide', !on); }
  title({ start, eva, ascent, quality, setQuality, ready }) {
    this.menu.innerHTML = `<h1>Eagle</h1><p class="sub">Die letzten 150 Meter</p>
      <p class="lead">20. Juli 1969. Die Automatik steuert auf ein Geröllfeld zu. Du bist Neil Armstrong, übernimmst von Hand und suchst einen Platz zum Aufsetzen, bevor der Treibstoff zur Neige geht.</p>
      <nav><button class="go" id="m-go">Landung beginnen</button><button id="m-eva">Direkt zum Ausstieg</button><button id="m-asc">Rückstart</button></nav>
      <div class="opts"><span>Bildqualität</span>${['hoch', 'mittel', 'niedrig'].map(q => `<button data-q="${q}" aria-pressed="${q === quality}">${q}</button>`).join('')}</div>
      <details><summary>Steuerung</summary><div class="two"><ul>${FLIGHT_KEYS.map(k => KEY(...k)).join('')}</ul><ul>${EVA_KEYS.slice(0, 8).map(k => KEY(...k)).join('')}</ul></div></details>
      <details><summary>Quellen</summary><p>Funkverkehr: Originalaufnahmen der NASA vom 20. und 21. Juli 1969 (gemeinfrei), einzelne Sätze gekürzt und nach Flughöhe abgespielt. Bild der Erde: Ausschnitt aus NASA-Foto AS11-40-5924. Mondfähre, Kabine, Gelände und Geräusche sind nachgebaut, nach NASA-Fotos und dem 16-mm-Film der Landung.</p></details>`;
    this.menu.querySelector('#m-go').onclick = start; this.menu.querySelector('#m-eva').onclick = eva; this.menu.querySelector('#m-asc').onclick = ascent; this.menu.querySelectorAll('[data-q]').forEach(b => b.onclick = () => setQuality(b.dataset.q)); this.show(this.menu, true);
  }
  caption(l) { if (!l) { this.cap.classList.remove('on'); return; } this.cap.innerHTML = `<b>${l[1]}</b>${l[2]}`; this.cap.classList.add('on'); }
  hint(h) { const v = h ? `${h[0] ? `<kbd>${h[0]}</kbd>` : ''}${h[1]}` : ''; this.set(this.hintE, 'hint', v); this.hintE.classList.toggle('on', !!h); }
  toast(t, s = 4.5) { this.toastE.textContent = t; this.toastE.classList.add('on'); clearTimeout(this._tt); this._tt = setTimeout(() => this.toastE.classList.remove('on'), s * 1000); }
  setCoach(t, warn) { this.set(this.coach, 'coach', t || ''); this.coach.classList.toggle('on', !!t); this.coach.classList.toggle('warn', !!warn); }
  keysPanel(list, on) { if (list) this.keys.innerHTML = `<ul>${list.map(k => KEY(...k)).join('')}</ul>`; this.show(this.keys, on ?? this.keys.classList.contains('hide')); }
  flight(d) {
    const n = (v, k = 1) => v.toFixed(k).replace('.', ',').replace('-', '−').replace(/^−(0,0*)$/, '$1'); this.set(this.q('#h-alt'), 'a', `${d.alt < 10 ? n(Math.max(0, d.alt)) : Math.round(d.alt)}<small>m</small>`); this.set(this.q('#h-vs'), 'b', `${n(d.vs)}<small>m/s</small>`); this.set(this.q('#h-vf'), 'c', `${n(d.vf)}<small>m/s</small>`); this.set(this.q('#h-vl'), 'd', `${n(Math.abs(d.vl))}<small>m/s ${Math.abs(d.vl) < .05 ? '' : d.vl > 0 ? 'rechts' : 'links'}</small>`);
    this.set(this.q('#h-fu'), 'e', `${Math.max(0, Math.round(d.fuel))}<small>s</small>`); this.q('#h-fw').className = d.fuel < 30 ? 'bad' : d.fuel < 60 ? 'warn' : ''; this.set(this.q('#h-gr'), 'f', d.ground); this.q('#h-gw').className = d.ground === 'eben' ? 'good' + (d.alt < 90 && d.assist ? '' : ' gone') : 'warn' + (d.alt < 90 && d.assist ? '' : ' gone'); this.q('#h-vs').parentElement.className = !d.up && d.alt < 25 && d.vs > 1.6 ? 'warn' : '';
    this.set(this.q('#h-vt'), 'vt', d.up ? 'Steigrate' : 'Sinkrate'); this.q('#h-lw').className = d.up ? 'gone' : ''; const v = this.q('.vel'); this.show(v, d.assist && !d.down); if (d.down) this.q('#h-gw').className = 'gone'; if (d.assist) { const m = Math.hypot(d.vf, d.vl), k = m > 1e-3 ? Math.min(44, 15 * Math.pow(m / 1.0, .55)) / m : 0, x = d.vl * k, y = -d.vf * k; const o = this.q('.dot'), l = this.q('.vec'); o.setAttribute('cx', x.toFixed(1)); o.setAttribute('cy', y.toFixed(1)); l.setAttribute('x2', x.toFixed(1)); l.setAttribute('y2', y.toFixed(1)); v.classList.toggle('good', m < 1.0); }
  }
  setTasks(list) { this.set(this.tasks, 'tasks', `<ol>${list.map(t => `<li class="${t.done ? 'done' : ''}"><span>${t.name}</span>${t.n ? `<em>${t.c}/${t.n}</em>` : ''}${t.key ? `<kbd>${t.key}</kbd>` : ''}</li>`).join('')}</ol>`); }
  cinema(on) { this.bars.classList.toggle('on', on); if (!on) this.cap.classList.remove('high'); }
  plaque(on) { this.plq.innerHTML = '<span><kbd>E</kbd>Weiter</span>'; this.plq.classList.toggle('on', on); if (on) this.toastE.classList.remove('on'); this.cap.classList.toggle('high', on); }
  viewfinder(on, n) { this.show(this.finder, on); if (on) this.set(this.finder.querySelector('.cnt'), 'cnt', `Bild ${n + 1}`); }
  flash() { const f = this.finder.querySelector('.flash'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); }
  panel(html, acts = {}) { this.toastE.classList.remove('on'); this.cap.classList.add('low'); this.over.innerHTML = `<div class="card">${html}</div>`; this.show(this.over, true); for (const [id, fn] of Object.entries(acts)) this.over.querySelector('#' + id).onclick = fn; this.over.querySelector('button')?.focus({ preventScroll: true }); }
  closePanel() { this.cap.classList.remove('low'); this.show(this.over, false); this.over.innerHTML = ''; }
}
