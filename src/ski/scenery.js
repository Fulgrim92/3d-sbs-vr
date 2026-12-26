// Everything that stands along The Descent (ride.js), put together: see the files scenery-*.js.
import * as far from './scenery-far.js';
import * as sky from './scenery-sky.js';
import * as rock from './scenery-rock.js';
import * as ice from './scenery-ice.js';
import * as forest from './scenery-forest.js';
import * as air from './scenery-air.js';
import * as lake from './scenery-lake.js';
import { EYE3 } from './scenery-kit.js';
export function create(ctx) {
  const land = far.create(ctx), mist = air.create(ctx), ice0 = lake.create(ctx), parts = [land, sky.create(ctx, land), rock.create(ctx), ice.create(ctx), forest.create(ctx), mist, ice0];
  ice0.hide.push(mist.objects[0]);
  return { objects: parts.flatMap((p) => p.objects), jobs: parts.flatMap((p) => p.jobs), dive: 6, update(dt, t, c) { for (let i = 0; i < 3; i++) EYE3[i] = c[i]; for (const p of parts) if (p.update) p.update(dt, t, c); }, setQuality() {} };
}
