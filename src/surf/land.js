// The land round The Wave: the island with its clouds, the reef line and the lagoon, the sea floor under the ride, and the coral garden where he comes to rest.
import { shore } from './ride.js';
import { createIsle } from './land-isle.js';
import { createClouds } from './land-cloud.js';
import { createShore } from './land-shore.js';
import { createBed } from './land-bed.js';
import { createGarden } from './land-garden.js';

export function create(ctx, o = {}) {
  const G = { value: new Float32Array(4) }, isle = createIsle(ctx, G), clouds = createClouds(ctx, G), coast = createShore(ctx, G, isle), bed = createBed(ctx, G), garden = o.garden === false ? null : createGarden(ctx), all = [isle, clouds, coast, bed, garden].filter(Boolean); let t0 = 0, fresh = true;
  const dry = [...isle.objects, ...clouds.objects, ...coast.objects], shown = new Map();
  return { objects: all.flatMap((p) => p.objects), jobs: all.flatMap((p) => p.jobs || []), isle, dive: 5, setQuality() {}, start() { fresh = true; if (garden) garden.start(); },
    update(dt, time, cam) {
      if (fresh) { t0 = time - dt; fresh = false; } const t = time - t0, s = G.value[0] = shore(t), wet = ctx.water.wet > .5; G.value[1] = t;
      isle.sun(ctx.water.sun); clouds.bake(ctx.water.sun); for (const m of dry) m.visible = !wet; isle.parts.show(!wet, cam); coast.parts.show(!wet, cam); // from below the water nothing of the land is seen
      bed.update(cam[0] + s, cam[2], s, cam, garden && wet); if (garden) garden.update(dt, time, t, cam);
    } };
}
