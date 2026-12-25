// All four-legged animals together: their bodies are built once per kind, every picture the ones on show get a row of bones each.
import { DataTexture, RGBAFormat, FloatType, UnsignedByteType, NearestFilter, LinearFilter, LinearMipmapLinearFilter, ClampToEdgeWrapping } from 'three';
import { ORD } from '../ocean/core.js';
import { KINDS, TW, build } from './life-body.js';
import { V_SKIN, F_SKIN, LOOK } from './life-rig.js';
import { Fx } from './life-fx.js';

const HORN = ['vec3(0)', 'vec3(.030,1.130,.610)', 'vec3(0)', 'vec3(0)', 'vec3(.040,1.520,.720)', 'vec3(0)'];
export const seen = (c, x, y, z, r) => { x -= c[0]; y -= c[1]; z -= c[2]; const f = 1.04 * (x * c[3] + y * c[4] + z * c[5]) + r * 1.45 + .2; return Math.abs(x * c[6] + y * c[7] + z * c[8]) < f && Math.abs(x * c[9] + y * c[10] + z * c[11]) < f; };
const within = (c, a) => seen(c, (a.x + a.px) / 2, (a.ya + a.yb) / 2, (a.z + a.pz) / 2, 2.1 * a.scale);
export class Pack {
  constructor(ctx, actors, H, jobs, rnd) {
    this.ctx = ctx; this.actors = actors; this.H = H; this.objects = []; this.kinds = []; const used = KINDS.filter((S) => actors.some((a) => a.S === S)), max = 40; this.max = max;
    this.D = new Float32Array(TW * max * 4); const tB = this.tB = new DataTexture(this.D, TW, max, RGBAFormat, FloatType); tB.minFilter = tB.magFilter = NearestFilter; tB.generateMipmaps = false; tB.needsUpdate = true;
    for (const S of used) {
      const B = build(S, jobs, rnd), tC = new DataTexture(B.px, B.AT, B.AT, RGBAFormat, UnsignedByteType), L = LOOK[S.id]; tC.minFilter = LinearMipmapLinearFilter; tC.magFilter = LinearFilter; tC.wrapS = tC.wrapT = ClampToEdgeWrapping; tC.generateMipmaps = true; tC.anisotropy = 4;
      const K = new Float32Array([14, 1, 0, S.fur]), K1 = new Float32Array([14, 1, 0, S.fur]), I = { value: new Float32Array(L.I) }, W = new Int32Array(max), W1 = new Int32Array(max), defs = (s) => `#define SHELL ${s}\n#define HORN ${HORN[S.id]}\n#define EARIN ${L.inn}\n#define EAROUT ${L.out}\n#define PUPIL ${L.pupil}\n#define BODY ${S.A[1].toFixed(2)}`;
      const skin = ctx.mesh(ctx.empty(), ctx.mat({ vs: V_SKIN, fs: F_SKIN, cast: true, defs: defs(0), uniforms: { tB: { value: tB }, tC: { value: tC }, K: { value: K }, rowOf: { value: W }, I } }), ORD.SOLID), hair = ctx.mesh(ctx.empty(), ctx.mat({ vs: V_SKIN, fs: F_SKIN, blend: 'mix', defs: defs(1), uniforms: { tB: { value: tB }, tC: { value: tC }, K: { value: K1 }, rowOf: { value: W1 }, I } }), ORD.MIX + 2);
      skin.visible = hair.visible = false; jobs.push(() => { tC.needsUpdate = true; skin.geometry = B.skin; hair.geometry = B.long; }); this.objects.push(skin, hair); this.kinds.push({ S, B, K, K1, W, W1, skin, hair, on: [], from: 0, near: 0, n: 0, sh: 1 });
    }
    for (const a of actors) jobs.push(() => a.make(a.ground || H)); this.fx = new Fx(ctx, H); this.objects.push(...this.fx.objects); this.live = [];
  }
  // which animals this picture shows: all of them, or for a face of the film's cube (cam = place, forward, right, up) those in it
  face(c) {
    for (const k of this.kinds) { let n = 0, m = 0; for (let i = 0; i < k.n; i++) { if (c && !within(c, k.on[i])) continue; k.W[n++] = k.from + i; if (i < k.near) k.W1[m++] = k.from + i; }
      k.skin.visible = n > 0; k.K[1] = Math.max(1, n); k.skin.geometry.instanceCount = n; k.hair.visible = m > 0; k.K1[1] = Math.max(1, m); k.hair.geometry.instanceCount = m * k.sh; k.skin.material.uniformsNeedUpdate = k.hair.material.uniformsNeedUpdate = true; }
  }
  update(t, cam) {
    let row = 0; const fx = this.fx; fx.begin(cam); this.live.length = 0;
    for (const k of this.kinds) {
      const on = k.on; on.length = 0; if (!k.B.ready) continue; for (const a of this.actors) if (a.S === k.S && a.N && t >= a.t0 && t <= a.t1) { a.seat(t); a.frame(a.rd(a.L)); a.far = Math.hypot(a.x - cam[0], a.z - cam[2]); on.push(a); } on.sort((a, b) => a.far - b.far);
      const from = row; let near = 0; for (const a of on) { if (row >= this.max) break; a.pose(t, this.D.subarray(row * TW * 4, (row + 1) * TW * 4)); row++; if (a.far < 22) near++; fx.tread(a, t, a.deep ?? 1); fx.leaps(a, t); fx.breath(a, t, a.puff ?? 1); this.live.push(a); }
      const n = row - from, d = on.length ? on[0].far : 99, sh = d < 5.5 ? 13 : d < 9 ? 9 : 6; k.from = from; k.n = n; k.near = near; k.sh = sh; k.K1[0] = sh;
    }
    this.face(null); globalThis.filmParts?.add(this);
    for (const a of this.actors) if (a.N && t > a.t1 && t < a.t1 + 14) fx.old(a, t); // tracks stay
    this.tB.needsUpdate = true; if (this.more) this.more(t, cam, fx); fx.end();
  }
}
