// Address switches, stored settings and the choice of picture quality; read first, because shaders depend on it.
export const params = new URLSearchParams(location.search), DBG = params.has('dbg'), AUTO = params.has('auto');
export const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { } } };
export const QUAL = { hoch: { N: 1536, msaa: 4, scale: 1, min: .6 }, mittel: { N: 1024, msaa: 4, scale: .85, min: .5, mapA: 3072 }, niedrig: { N: 512, msaa: 2, scale: .7, min: .4, mapA: 2048, mapB: 1024, lite: true } };
// what this machine can probably do; a run that was too slow leaves a note for the next one
export function guess() {
  const n = store.get('eagle.auto'); if (QUAL[n]) return n; const touch = matchMedia('(pointer: coarse)').matches && !matchMedia('(pointer: fine)').matches, mem = navigator.deviceMemory || 8, cores = navigator.hardwareConcurrency || 8; let gpu = ''; try { const g = document.createElement('canvas').getContext('webgl2'), e = g.getExtension('WEBGL_debug_renderer_info'); gpu = String(g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER)); g.getExtension('WEBGL_lose_context')?.loseContext(); } catch { }
  if (touch || /Mali|Adreno|PowerVR|SwiftShader|llvmpipe|Basic Render/i.test(gpu) || mem <= 4) return 'niedrig'; if (/Intel|Radeon\(TM\) Graphics|Radeon Graphics|Vega \d\b/i.test(gpu) || cores <= 4) return /Arc/i.test(gpu) ? 'mittel' : 'niedrig'; if (/GTX (9|10[0-6])|RTX 20|Apple/i.test(gpu)) return 'mittel'; return 'hoch';
}
const forced = [params.get('q'), store.get('eagle.q')].find(q => QUAL[q]);
export const AUTO_Q = !forced, QUALITY = forced || guess(), LITE = QUALITY === 'niedrig';
