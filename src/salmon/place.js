// The Salmon Run: the place. Land, rocks and falls, water, forest and kelp, each in a file of its own.
import { ground } from './ride.js';
import * as land from './place-land.js';
import * as falls from './place-falls.js';
import * as sea from './place-water.js';
import * as forest from './place-forest.js';
import * as kelp from './place-kelp.js';
export function create(ctx) {
  ctx.ground = ground; const M = [land, falls, sea, forest, kelp].map((m) => m.create(ctx));
  return { objects: M.flatMap((m) => m.objects), jobs: [...M.flatMap((m) => m.jobs || []), ...ctx.water.bakeForest()], update(dt, t, c) { for (const m of M) if (m.update) m.update(dt, t, c); } };
}
