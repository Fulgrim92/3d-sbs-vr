// Animals of The Descent: who meets him, when and where. Everything is a function of the seconds since the start (ctx.water.age).
import { rng } from '../ocean/core.js';
import { ground } from './ride.js';
import { CAST } from './life-cast.js';
import { rocks } from './life-rock.js';
export function create(ctx) { return stage(ctx, CAST(ctx), ground); }
import { Pack } from './life-pack.js';
import { Birds } from './life-birds.js';


export function stage(ctx, cast, H) {
  const jobs = [], objects = [], pack = new Pack(ctx, cast.beasts || [], H, jobs, rng(77)); objects.push(...pack.objects); const focus = new Float32Array(3);
  const birds = Object.entries(cast.birds || {}).map(([k, l]) => new Birds(ctx, k, l, jobs)); for (const b of birds) objects.push(...b.objects); if (cast.rocks) objects.push(...rocks(ctx, cast.rocks, jobs));
  return { objects, jobs, dive: 6, focus, pack, birds, update(dt, time, cam) { const t = ctx.water.age ?? time; pack.update(t, cam); for (const b of birds) b.update(t); if (cast.focus) cast.focus(t, focus, pack); } };
}
