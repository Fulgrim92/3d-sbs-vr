// The land round The Wave.
import { shore } from './ride.js';
import { createIsle } from './land-isle.js';

export function create(ctx) {
  const G = { value: new Float32Array(4) }, isle = createIsle(ctx, G); let t0 = 0, fresh = true;
  return { objects: [...isle.objects], jobs: [...isle.jobs], isle, dive: 5, setQuality() {}, start() { fresh = true; },
    update(dt, time) { if (fresh) { t0 = time - dt; fresh = false; } const t = time - t0; G.value[0] = shore(t); G.value[1] = t; isle.sun(ctx.water.sun); } };
}
