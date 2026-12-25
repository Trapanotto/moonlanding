// One set of intentions from keyboard, mouse, gamepad and touch screen.
import { Input } from '../input.js';
const cl = (x, a, b) => Math.min(b, Math.max(a, x));
export const TOUCH = matchMedia('(pointer: coarse)').matches && navigator.maxTouchPoints > 0 || /[?&]touch\b/.test(location.search);
export class Controls extends Input {
  constructor(canvas, root) {
    super(canvas); this.mx = this.my = this.lx = this.ly = 0; this.t = { x: 0, y: 0, on: null, look: null, b: {} }; this.jumpWas = false;
    if (TOUCH) this._touch(root); canvas.addEventListener('wheel', e => { if (this.enabled) this.wheel = (this.wheel || 0) + Math.sign(e.deltaY); }, { passive: true });
  }
  _touch(root) {
    const el = this.pads = document.createElement('div'); el.className = 'pads hide'; el.innerHTML = '<div class="stick"><i></i></div><div class="btns"></div>'; root.append(el); const st = el.firstChild, knob = st.firstChild, T = this.t;
    const move = e => { const r = st.getBoundingClientRect(), R = r.width / 2; let x = (e.clientX - r.left - R) / R, y = (e.clientY - r.top - R) / R; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } T.x = x; T.y = y; knob.style.transform = `translate(${x * R * .55}px,${y * R * .55}px)`; };
    st.addEventListener('pointerdown', e => { e.preventDefault(); T.on = e.pointerId; st.setPointerCapture(e.pointerId); move(e); }); st.addEventListener('pointermove', e => { if (e.pointerId === T.on) move(e); });
    const up = e => { if (e.pointerId !== T.on) return; T.on = null; T.x = T.y = 0; knob.style.transform = ''; }; st.addEventListener('pointerup', up); st.addEventListener('pointercancel', up);
    this.canvas.style.touchAction = 'none'; this.canvas.addEventListener('pointerdown', e => { if (e.pointerType !== 'touch' || T.look) return; T.look = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
    addEventListener('pointermove', e => { const l = T.look; if (!l || e.pointerId !== l.id) return; this.dx += (e.clientX - l.x) * 2.2; this.dy += (e.clientY - l.y) * 2.2; l.x = e.clientX; l.y = e.clientY; }); const end = e => { if (T.look?.id === e.pointerId) T.look = null; }; addEventListener('pointerup', end); addEventListener('pointercancel', end);
  }
  // buttons: [[key code, label, big], …]; they press the same keys as the keyboard
  buttons(list) {
    if (!this.pads) return; const s = JSON.stringify(list); if (s === this.bs) return; this.bs = s; const h = this.pads.lastChild; for (const c of Object.keys(this.t.b)) this.k.delete(c); this.t.b = {}; h.innerHTML = '';
    for (const [code, label, big] of list) { const b = document.createElement('button'); b.textContent = label; b.className = big ? 'big' : ''; b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); this.t.b[code] = 1; this.k.add(code); this.hit.add(code); b.classList.add('dn'); }); const off = () => { delete this.t.b[code]; this.k.delete(code); b.classList.remove('dn'); }; b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); h.append(b); }
  }
  read() { // once per frame
    const g = this.pad(), a = this, T = this.t; let x = a.ax('KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight') + T.x + (g?.lx || 0), y = -a.ax('KeyW', 'KeyS', 'ArrowUp', 'ArrowDown') - T.y - (g?.ly || 0); const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    const jump = a.k.has('Space') || !!g?.b[0], o = this.o = { x, y, yaw: cl(a.ax('KeyQ', 'KeyE') + (g ? (g.rt ? 1 : 0) - (g.lt ? 1 : 0) : 0), -1, 1), lx: a.dx * this.sens + (g?.rx || 0) * .045, ly: a.dy * this.sens + (g?.ry || 0) * .035, jump, jumpHit: jump && !this.jumpWas, jumpOff: !jump && this.jumpWas, boost: a.k.has('ShiftLeft') || a.k.has('ShiftRight') || !!g?.b[7], boostHit: a.pressed('ShiftLeft', 'ShiftRight') || !!g?.b[7] && !this.bw, use: a.pressed('KeyE', 'Enter') || !!g?.x, cam: a.pressed('KeyC') || !!g?.view, photo: a.pressed('KeyF') || !!g?.y, tv: a.pressed('KeyV') || !!g?.up, reset: a.pressed('KeyR') || !!g?.dn, back: a.pressed('KeyX', 'Backspace') || !!g?.bB, keys: a.pressed('KeyT'), pause: a.pressed('KeyP', 'Escape') || !!g?.start, zoom: this.wheel || 0 };
    this.jumpWas = jump; this.bw = !!g?.b[7]; this.wheel = 0; this.end(); return o;
  }
  showPads(on) { this.pads?.classList.toggle('hide', !on); }
}
