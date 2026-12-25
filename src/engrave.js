// The lettering engraved on the panels: a geometric single-stroke alphabet in the style of the real legends.
// Glyphs are drawn in units of the capital height, y = 0 at the top; [advance width, path]
const G = {
  A: [.80, 'M0 1L.4 0L.8 1M.14 .67H.66'], B: [.52, 'M0 .46H.24A.23 .23 0 0 0 .24 0H0V1H.25A.27 .27 0 0 0 .25 .46'], C: [.83, 'M.82 .12A.5 .5 0 1 0 .82 .88'], D: [.72, 'M0 0V1H.22A.5 .5 0 0 0 .22 0Z'], E: [.48, 'M.48 0H0V1H.48M0 .48H.44'], F: [.46, 'M.46 0H0V1M0 .48H.42'],
  G: [.98, 'M.85 .14A.5 .5 0 1 0 .98 .54H.58'], H: [.62, 'M0 0V1M.62 0V1M0 .47H.62'], I: [0, 'M0 0V1'], J: [.32, 'M.32 0V.74A.2 .24 0 0 1 0 .88'], K: [.58, 'M0 0V1M.54 0L.02 .54M.17 .39L.58 1'], L: [.42, 'M0 0V1H.42'], M: [.86, 'M0 1L.10 0L.43 .8L.76 0L.86 1'], N: [.68, 'M0 1V0L.68 1V0'],
  O: [.98, 'M.49 0A.49 .5 0 1 0 .491 0'], P: [.50, 'M0 1V0H.23A.27 .27 0 0 1 .23 .54H0'], Q: [.98, 'M.49 0A.49 .5 0 1 0 .491 0M.62 .68L.98 1.04'], R: [.54, 'M0 1V0H.23A.27 .27 0 0 1 .23 .54H0M.24 .54L.54 1'], S: [.50, 'M.45 .16A.22 .22 0 0 0 .25 0A.23 .24 0 0 0 .16 .45L.34 .53A.24 .25 0 0 1 .24 1A.25 .25 0 0 1 0 .80'],
  T: [.50, 'M0 0H.5M.25 0V1'], U: [.60, 'M0 0V.68A.3 .32 0 0 0 .6 .68V0'], V: [.74, 'M0 0L.37 1L.74 0'], W: [1.08, 'M0 0L.27 1L.54 .08L.81 1L1.08 0'], X: [.62, 'M0 0L.62 1M.62 0L0 1'], Y: [.62, 'M0 0L.31 .5L.62 0M.31 .5V1'], Z: [.58, 'M0 0H.58L0 1H.58'],
  0: [.56, 'M.28 0A.28 .5 0 1 0 .281 0'], 1: [.20, 'M0 .16L.2 0V1'], 2: [.52, 'M.01 .27A.25 .26 0 1 1 .46 .40L0 1H.52'], 3: [.52, 'M.04 .18A.22 .23 0 1 1 .24 .46A.27 .27 0 1 1 0 .80'], 4: [.56, 'M.42 1V0L0 .74H.56'], 5: [.52, 'M.47 0H.14L.08 .42A.28 .30 0 1 1 0 .86'], 6: [.54, 'M.40 0L.05 .58M.27 .46A.27 .27 0 1 0 .271 .46'], 7: [.50, 'M0 0H.5L.14 1'], 8: [.53, 'M.265 0A.21 .22 0 1 0 .266 0M.265 .45A.265 .275 0 1 0 .266 .45'], 9: [.54, 'M.14 1L.49 .42M.27 0A.27 .27 0 1 0 .271 0'],
  '/': [.36, 'M0 1.06L.36 -.06'], '.': [0, 'M0 .98V1'], ',': [.04, 'M.04 .97L0 1.12'], '-': [.28, 'M0 .56H.28'], '+': [.44, 'M0 .55H.44M.22 .33V.77'], '±': [.44, 'M0 .42H.44M.22 .18V.66M0 .96H.44'], '°': [.2, 'M.1 0A.1 .1 0 1 0 .101 0'], ':': [0, 'M0 .34V.36M0 .94V.96'], '%': [.72, 'M.62 0L.08 1M.15 .02A.14 .17 0 1 0 .151 .02M.56 .62A.14 .17 0 1 0 .561 .62'], '&': [.70, 'M.70 1L.15 .33A.17 .18 0 1 1 .43 .32L.1 .62A.23 .22 0 1 0 .60 .70'],
  '(': [.16, 'M.16 -.06A.8 .8 0 0 0 .16 1.06'], ')': [.16, 'M0 -.06A.8 .8 0 0 1 0 1.06'], "'": [0, 'M0 0V.22'], '‑': [.28, 'M0 .56H.28'], '₂': [.30, 'M.01 .72A.14 .15 0 1 1 .27 .79L0 1.12H.30'], e: [.47, 'M.01 .68H.47A.235 .32 0 1 0 .41 .90'], ' ': [.26, '']
};
const P = {}, GAP = .27, LW = .165;
const width = t => { let w = 0; for (const c of t) w += G[c][0] + GAP; return w - GAP + LW; };
export const canEngrave = t => { for (const c of t) if (!G[c]) return false; return t.length > 0; };
// makes fillText and measureText of this context use the alphabet wherever it has all letters
export function engrave(c, size, bold = 600) {
  c._es = size; c._eb = bold; if (c._eng) return; c._eng = true; const ft = c.fillText.bind(c), mt = c.measureText.bind(c);
  c.measureText = t => canEngrave(String(t)) ? { width: width(String(t)) * c._es * .72 } : mt(t);
  c.fillText = (t, x, y, max) => {
    t = String(t); if (!canEngrave(t)) return max ? ft(t, x, y, max) : ft(t, x, y); const h = c._es * .72, w = width(t) * h, sx = max && w > max ? max / w : 1; let u = LW / 2;
    c.save(); c.translate(x - (c.textAlign === 'center' ? w * sx / 2 : c.textAlign === 'right' ? w * sx : 0), y - h / 2); c.scale(h * sx, h); c.strokeStyle = c.fillStyle; c.lineWidth = c._eb >= 700 ? .20 : LW; c.lineCap = 'round'; c.lineJoin = 'round';
    for (const ch of t) { const g = G[ch]; if (g[1]) { c.save(); c.translate(u, 0); c.stroke(P[ch] ||= new Path2D(g[1])); c.restore(); } u += g[0] + GAP; } c.restore();
  };
}
