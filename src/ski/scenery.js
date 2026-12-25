// Everything that stands along The Descent (ride.js), put together: see the files scenery-*.js.
import * as far from './scenery-far.js';
import * as sky from './scenery-sky.js';
import * as rock from './scenery-rock.js';
export function create(ctx) {
  const land = far.create(ctx), parts = [land, sky.create(ctx, land), rock.create(ctx)];
  return { objects: parts.flatMap((p) => p.objects), jobs: parts.flatMap((p) => p.jobs), dive: 6, update(dt, t, c) { for (const p of parts) if (p.update) p.update(dt, t, c); }, setQuality() {} };
}
