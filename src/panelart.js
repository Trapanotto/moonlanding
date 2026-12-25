import { engrave } from './engrave.js';
// Drawing helpers shared by every instrument panel.
export function panelBase(c, w, h, S, ox, oy) {
  c.fillStyle = '#8a8f90'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 60000; i++) { const v = Math.random(); c.fillStyle = v > .5 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.045)'; c.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 1 + Math.random() * 2); }
  for (let i = 0; i < 70; i++) { c.strokeStyle = `rgba(${i % 3 ? 40 : 210},${i % 3 ? 42 : 212},${i % 3 ? 44 : 210},.16)`; c.lineWidth = 1; c.beginPath(); const x = Math.random() * w, y = Math.random() * h; c.moveTo(x, y); c.lineTo(x + (Math.random() - .5) * 60, y + (Math.random() - .5) * 60); c.stroke(); }
  // handling wear: rubbed edges, retouched paint, fine scuffs
  for (let i = 0; i < 26; i++) { const x = Math.random() * w, y = Math.random() * h, a = 30 + Math.random() * 130, g = c.createRadialGradient(x, y, 0, x, y, a), k = i % 2 ? '205,212,212' : '58,62,64'; g.addColorStop(0, `rgba(${k},.10)`); g.addColorStop(.7, `rgba(${k},.05)`); g.addColorStop(1, `rgba(${k},0)`); c.fillStyle = g; c.fillRect(x - a, y - a, 2 * a, 2 * a); }
  for (let i = 0; i < 150; i++) { let x = Math.random() * w, y = Math.random() * h; const e = Math.random() * 6.3; c.strokeStyle = i % 4 ? 'rgba(200,206,204,.22)' : 'rgba(40,42,44,.3)'; c.lineWidth = .8 + Math.random() * 1.4; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 4; k++) { x += Math.cos(e) * (4 + Math.random() * 14); y += Math.sin(e) * (4 + Math.random() * 14); c.lineTo(x, y); } c.stroke(); }
  c.setTransform(S, 0, 0, S, -ox * S, -oy * S);
}
export const F = (c, s, b = 600) => { c.font = `${b} ${s}px "Futura","Century Gothic","Gill Sans MT","Arial Narrow",Arial`; c.textAlign = 'center'; c.textBaseline = 'middle'; engrave(c, s, b); };
export const T = (c, t, x, y, s = 8.4, col = '#f6f7f3') => { c.fillStyle = col; F(c, s); c.fillText(t, x, y); };
export const screw = (c, x, y, r = 4.6) => { const g = c.createRadialGradient(x - 1, y - 1, .5, x, y, r); g.addColorStop(0, '#b6bbbb'); g.addColorStop(.75, '#6a6f70'); g.addColorStop(1, '#2d3031'); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.strokeStyle = '#2b2e2f'; c.lineWidth = 1; const a = (x * 7 + y * 3) % 3; for (const q of [a, a + 1.57]) { c.beginPath(); c.moveTo(x - Math.cos(q) * r * .6, y - Math.sin(q) * r * .6); c.lineTo(x + Math.cos(q) * r * .6, y + Math.sin(q) * r * .6); c.stroke(); } };
export const hazard = (c, x, y, w, h, t) => { c.save(); c.beginPath(); c.rect(x, y, w, h); c.rect(x + t, y + t, w - 2 * t, h - 2 * t); c.clip('evenodd'); c.fillStyle = '#d9a21c'; c.fillRect(x, y, w, h); c.fillStyle = '#16171a'; for (let i = -h; i < w + h; i += 11) { c.beginPath(); c.moveTo(x + i, y); c.lineTo(x + i + 5.5, y); c.lineTo(x + i + 5.5 - h, y + h); c.lineTo(x + i - h, y + h); c.fill(); } c.restore(); };
export const frame = (c, x, y, w, h, t, tx) => { c.strokeStyle = '#e8eae6'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x, y + h); c.lineTo(x, y + 5); c.quadraticCurveTo(x, y, x + 5, y); c.lineTo(x + w - 5, y); c.quadraticCurveTo(x + w, y, x + w, y + 5); c.lineTo(x + w, y + h); c.stroke(); if (t) { F(c, 9.2); const m = c.measureText(t).width; c.fillStyle = '#8a8f90'; c.fillRect((tx ?? x + w / 2) - m / 2 - 5, y - 6, m + 10, 12); T(c, t, tx ?? x + w / 2, y, 9.2); } };

