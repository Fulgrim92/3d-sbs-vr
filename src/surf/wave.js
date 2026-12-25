// The Wave itself: the skin of the sea (wave-mesh.js, shaped by wave-shape.js) its look (wave-water.js), and whitewater, spray, mist and bubbles (wave-spray.js), and his board (wave-board.js).
import { createSheet } from './wave-mesh.js';
import { bakePatterns, createWaterSkin } from './wave-water.js';
import { createSpray } from './wave-spray.js';
import { createBoard } from './wave-board.js';
import { ease } from './wave-shape.js';
import { speed, T_IN } from './ride.js';

export function create(ctx) {
  const sheet = createSheet(), pat = bakePatterns(ctx), skin = createWaterSkin(ctx, sheet.geo, pat), spray = createSpray(ctx), board = createBoard(ctx), W = ctx.water.W; let last = -1, t = 0, wet = -1;
  // the skin is worked out only for moments that are drawn
  const pre0 = ctx.water.pre; ctx.water.pre = (rr, time) => { pre0(rr, time); if (last !== t) { last = t; sheet.fill(t); const S = sheet.S, y = skin.Y.value; y[0] = S.open; y[1] = S.long; y[2] = S.shut; y[3] = S.cx; spray.fill(t, S); board.fill(t, S, spray.lit); } };
  return { objects: [...board.objects, ...skin.objects, ...spray.objects], jobs: [...pat.jobs, ...spray.jobs],
    update() { t = ctx.water.age; const q = t - T_IN; skin.veil(ease(-.55, -.08, q) * (1 - ease(.12, 1.7, q)), t); W[60] = speed(t); if (wet !== ctx.water.wet) skin.show(wet = ctx.water.wet); } };
}
