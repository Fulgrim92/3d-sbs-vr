// What to do when the browser refuses WebGL 2. Chrome and Android WebView block a page after its graphics context was lost twice
// within two minutes, and a reload started by the page itself does not lift that block; only one started by the app or the user does.
const say = (t) => { const e = document.querySelector('#e'); e.style.display = 'grid'; e.textContent = ''; const d = document.createElement('div'); e.append(d); for (const s of t) { const p = document.createElement('p'); p.textContent = s; d.append(p); } return d; };
const btn = (d, t, f) => { const b = document.createElement('button'); b.textContent = t; b.onclick = f; d.append(b); };
const get = (k) => { try { return +sessionStorage[k] || 0; } catch (e) { return 9; } }, set = (k, v) => { try { sessionStorage[k] = v; } catch (e) {} };
const app = window.App && window.App.again ? window.App : null;
let why = '';

export const fresh = (w) => { if (app) app.again(typeof w == 'string' ? w : 'graphics reset'); else location.reload(); };
// what is about to happen, told to the Android app before it happens: if the graphics driver takes the app down, the next start leaves that part out
let now = '';
export const mark = (t) => { if (t != now && app && app.mark) { now = t; try { app.mark(t); } catch (e) {} } };
export const SKIP = new Set((new URLSearchParams(location.search).get('skip') || '').split(',').filter(Boolean));
export const fine = () => set('sky3dnull', 0);
export function open(cv) {
  cv.addEventListener('webglcontextcreationerror', (e) => { why = e.statusMessage || why; });
  const base = { antialias: false, alpha: false, depth: false, stencil: false };
  let gl = null;
  for (const o of [{ ...base, powerPreference: 'high-performance' }, base, undefined]) { try { gl = cv.getContext('webgl2', o); } catch (e) {} if (gl) break; }
  if (!gl) { rescue(); throw new Error('no WebGL 2: ' + why); }
  // 32-bit float targets, or else 16-bit ones, which are enough here
  const full = !!gl.getExtension('EXT_color_buffer_float'), half = !!gl.getExtension('EXT_color_buffer_half_float');
  if (!full && !half) { why = 'no floating-point colour'; rescue(true); throw new Error(why); }
  return [gl, full];
}
// for good = there is no point in trying again
export async function rescue(good, note) {
  if (note) why = note;
  const n = get('sky3dnull'), v = app && app.view ? app.view() : (/Chrome\/[\d.]+|Firefox\/[\d.]+|Version\/[\d.]+/.exec(navigator.userAgent) || ['unknown browser'])[0];
  if (!good && app && n < 2) { set('sky3dnull', n + 1); say(['Restarting the graphics\u2026']); setTimeout(() => (app.reload ? app.reload() : fresh()), 1500); return; }
  let old = false; try { old = !!(navigator.gpu && await navigator.gpu.requestAdapter()); } catch (e) {}
  const lite = () => { location.href = 'classic.html' + location.search; }, block = /block|loss|lost/i.test(why);
  const d = say([block && !good ? 'The phone\u2019s graphics had to restart, and the browser pauses 3D for up to two minutes. This page carries on by itself as soon as it may.'
    : old ? '3D graphics (WebGL 2) did not start here. Opening the space-only version, which works in another way\u2026'
      : '3D graphics (WebGL 2) did not start here. Close all apps and open Skywalk again. If that does not help, update \u201cAndroid System WebView\u201d and Chrome in the Play Store, or open the page in Chrome.', 'Reason: ' + (why || 'none given') + ' \u00b7 ' + v]);
  btn(d, 'Try again', () => { set('sky3dnull', 0); set('sky3dlost', 0); fresh('tried again by hand'); });
  if (old) { btn(d, 'Space-only version', lite); if (!block || good) setTimeout(lite, 6000); }
  if (!good) setInterval(() => { if (document.createElement('canvas').getContext('webgl2')) { set('sky3dnull', 0); location.reload(); } }, 5000);
}
