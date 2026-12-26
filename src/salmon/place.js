// The Salmon Run: the place. Land, rocks and falls, water, waterfalls far off, forest and kelp, each in a file of its own.
import { ground } from './ride.js';
import * as land from './place-land.js';
import * as falls from './place-falls.js';
import * as sea from './place-water.js';
import * as far from './place-far.js';
import * as forest from './place-forest.js';
import * as kelp from './place-kelp.js';
export function create(ctx) {
  let dry = true; ctx.ground = ground; const M = [land, falls, sea, far, forest, kelp].map((m) => m.create(ctx));
  return { objects: M.flatMap((m) => m.objects), jobs: [...M.flatMap((m) => m.jobs || []), ...ctx.water.bakeForest()], update(dt, t, c) {
    for (const m of M) if (m.update) m.update(dt, t, c);
    // deep under water nothing of the land can be seen (the surface shows its rim by itself)
    const on = c[1] > ctx.water.W[11] - .3; if (on != dry) { dry = on; for (const m of [M[3], M[4]]) for (const o of m.objects) { if (!on) { o.userData.was = o.visible; o.visible = false; } else o.visible = o.userData.was; } }
  } };
}
