// Where he comes to rest under water: the living reef of the next scene, the Coral Garden (dive 0), with its fish, its light and its water, set down below the place
// where the wave leaves him. So the end of this scene and the beginning of the next are one and the same place.
// How: a second, complete set of ocean things (createCtx with dive 0, reef.js, school.js) is made and its eye is moved: every one of its shaders gets the
// app's eye uniform minus the place where the garden stands. Only the depth buffer is written the way this scene writes it.
import { createCtx } from '../ocean/core.js';
import * as reef from '../ocean/reef.js';
import * as school from '../ocean/school.js';
import { shore, END, LEN } from './ride.js';

export const FROM = 89.21; // seconds: before this nothing of it is drawn or moved; from this moment on the foam hides everything
export function createGarden(ctx, { back = false } = {}) {
  // reef frame: sea level at y = 8, the swimmer's first place in the next scene at (0, .05, -2.3)
  const at = new Float32Array(3), end = [shore(LEN) + END[0] + .0, -8, END[2] + 2.6], u0 = new Float32Array(ctx.U.value.length || 24), U = { get value() { u0.set(ctx.U.value); u0[0] -= at[0]; u0[1] -= at[1]; u0[2] -= at[2]; return u0; } };
  const sub = createCtx({ rr: ctx.rr, U, tN: ctx.tN, dive: 0, seed: 1, quality: 1 }), cam = new Float32Array(6), objects = [], jobs = [];
  const near = 'v.z*1.00025003-.1000125', far = 'v.z*1.0000067-.4000013', mat = sub.mat;
  const fix = (m) => { if (m.vertexShader.includes(near)) m.vertexShader = m.vertexShader.replace(near, far); return m; };
  for (const o of sub.water.objects) fix(o.material); sub.mat = (o) => fix(mat(o));
  const mods = [reef, school].map((m) => m.create(sub));
  if (back) objects.push(...sub.water.objects.filter((o) => o.renderOrder != -100 && o.renderOrder != 20)); // without the headset's ring
  for (const m of mods) { objects.push(...m.objects); jobs.push(...(m.jobs || [])); } jobs.unshift(...sub.water.jobs);
  const kept = objects.map(() => true); let on = null; const mine = new Set(), fc = new Float32Array(16), proxy = { face(c) { if (!on) return; if (c) { fc.set(c); for (let i = 0; i < 3; i++) fc[i] -= at[i]; } for (const p of mine) p.face(c ? fc : null); } };
  return { objects, jobs, sub, mods, end, start() { on = null; }, update(dt, time, t, c) {
    const now = t > FROM; at[0] = end[0] - shore(t); at[1] = end[1]; at[2] = end[2];
    if (!now) { if (on !== false) { objects.forEach((o, i) => { kept[i] = o.visible; o.visible = false; }); on = false; } return; }
    if (!on) { objects.forEach((o, i) => { o.visible = kept[i]; }); for (const m of mods) if (m.start) m.start(); on = true; }
    for (let i = 0; i < 6; i++) cam[i] = c[i] - (i < 3 ? at[i] : 0);
    const F = globalThis.filmParts, had = F && new Set(F);
    sub.water.update(dt, time, cam); for (const m of mods) if (m.update) m.update(dt, time, cam);
    if (F) { for (const p of F) if (!had.has(p)) { F.delete(p); mine.add(p); } F.add(proxy); } // the recorder's faces are asked in the garden's own frame
  }, pre(rr, time) { if (on) sub.water.pre(rr, time); } };
}
