// All four-legged animals together: their bodies are built once per kind, every picture the ones on show get a row of bones each.
import { DataTexture, RGBAFormat, FloatType, UnsignedByteType, NearestFilter, LinearFilter, LinearMipmapLinearFilter, ClampToEdgeWrapping } from 'three';
import { ORD } from '../ocean/core.js';
import { KINDS, TW, build } from './life-body.js';
import { V_SKIN, F_SKIN, LOOK } from './life-rig.js';
import { Fx } from './life-fx.js';

const HORN = ['vec3(0)', 'vec3(.030,1.130,.610)', 'vec3(0)', 'vec3(0)', 'vec3(.040,1.520,.720)', 'vec3(0)'];
export class Pack {
  constructor(ctx, actors, H, jobs, rnd) {
    this.ctx = ctx; this.actors = actors; this.H = H; this.objects = []; this.kinds = []; const used = KINDS.filter((S) => actors.some((a) => a.S === S)), max = 40; this.max = max;
    this.D = new Float32Array(TW * max * 4); const tB = this.tB = new DataTexture(this.D, TW, max, RGBAFormat, FloatType); tB.minFilter = tB.magFilter = NearestFilter; tB.generateMipmaps = false; tB.needsUpdate = true;
    for (const S of used) {
      const B = build(S, jobs, rnd), tC = new DataTexture(B.px, B.AT, B.AT, RGBAFormat, UnsignedByteType), L = LOOK[S.id]; tC.minFilter = LinearMipmapLinearFilter; tC.magFilter = LinearFilter; tC.wrapS = tC.wrapT = ClampToEdgeWrapping; tC.generateMipmaps = true; tC.anisotropy = 4;
      const K = new Float32Array([14, 1, 0, S.fur]), K1 = new Float32Array([14, 1, 0, S.fur]), I = { value: new Float32Array(L.I) }, defs = (s) => `#define SHELL ${s}\n#define HORN ${HORN[S.id]}\n#define EARIN ${L.inn}\n#define EAROUT ${L.out}\n#define PUPIL ${L.pupil}\n#define BODY ${S.A[1].toFixed(2)}`;
      const skin = ctx.mesh(ctx.empty(), ctx.mat({ vs: V_SKIN, fs: F_SKIN, cast: true, defs: defs(0), uniforms: { tB: { value: tB }, tC: { value: tC }, K: { value: K }, I } }), ORD.SOLID), hair = ctx.mesh(ctx.empty(), ctx.mat({ vs: V_SKIN, fs: F_SKIN, blend: 'mix', defs: defs(1), uniforms: { tB: { value: tB }, tC: { value: tC }, K: { value: K1 }, I } }), ORD.MIX + 2);
      skin.visible = hair.visible = false; jobs.push(() => { tC.needsUpdate = true; skin.geometry = B.skin; hair.geometry = B.long; }); this.objects.push(skin, hair); this.kinds.push({ S, B, K, K1, skin, hair, on: [] });
    }
    for (const a of actors) jobs.push(() => a.make(a.ground || H)); this.fx = new Fx(ctx, H); this.objects.push(...this.fx.objects); this.live = [];
  }
  update(t, cam) {
    let row = 0; const fx = this.fx; fx.begin(cam); this.live.length = 0;
    for (const k of this.kinds) {
      const on = k.on; on.length = 0; if (!k.B.ready) continue; for (const a of this.actors) if (a.S === k.S && a.N && t >= a.t0 && t <= a.t1) { a.seat(t); a.frame(a.rd(a.L)); a.far = Math.hypot(a.x - cam[0], a.z - cam[2]); on.push(a); } on.sort((a, b) => a.far - b.far);
      const from = row; let near = 0; for (const a of on) { if (row >= this.max) break; a.pose(t, this.D.subarray(row * TW * 4, (row + 1) * TW * 4)); row++; if (a.far < 26) near++; fx.tread(a, t, a.deep ?? 1); fx.leaps(a, t); fx.breath(a, t, a.puff ?? 1); this.live.push(a); }
      const n = row - from, d = on.length ? on[0].far : 99, sh = d < 5 ? 18 : d < 10 ? 14 : 10; k.skin.visible = n > 0; k.K[1] = Math.max(1, n); k.K[2] = from; k.skin.geometry.instanceCount = n; k.hair.visible = near > 0; k.K1[0] = sh; k.K1[1] = Math.max(1, near); k.K1[2] = from; k.hair.geometry.instanceCount = near * sh;
    }
    for (const a of this.actors) if (a.N && t > a.t1 && t < a.t1 + 14) fx.old(a, t); // tracks stay
    this.tB.needsUpdate = true; if (this.more) this.more(t, cam, fx); fx.end();
  }
}
