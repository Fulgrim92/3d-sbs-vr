// All four-legged animals together (after ski/life-pack.js): their bodies are built once per kind, every picture the ones on show get a row of bones each.
import { DataTexture, InstancedBufferAttribute, DynamicDrawUsage, RGBAFormat, FloatType, UnsignedByteType, NearestFilter, LinearFilter, LinearMipmapLinearFilter, ClampToEdgeWrapping } from 'three';
import { ORD } from '../ocean/core.js';
import { inFace, mirrored } from './life-kit.js';
import { KINDS, TW, build } from './life-body.js';
import { V_SKIN, F_SKIN, LOOK } from './life-rig.js';

const HORN = ['vec3(0)', 'vec3(0)', 'vec3(0)', 'vec3(0)', 'vec3(.040,1.520,.720)', 'vec3(0)'];
export class Pack {
  constructor(ctx, actors, H, jobs) {
    this.ctx = ctx; this.actors = actors; this.H = H; this.objects = []; this.kinds = []; const used = KINDS.filter((S) => actors.some((a) => a.S === S)), max = 40; this.max = max;
    this.D = new Float32Array(TW * max * 4); const tB = this.tB = new DataTexture(this.D, TW, max, RGBAFormat, FloatType); tB.minFilter = tB.magFilter = NearestFilter; tB.generateMipmaps = false; tB.needsUpdate = true;
    for (const S of used) {
      const B = build(S, jobs), tC = new DataTexture(B.px, B.AT, B.AT, RGBAFormat, UnsignedByteType), L = LOOK[S.id]; tC.minFilter = LinearMipmapLinearFilter; tC.magFilter = LinearFilter; tC.wrapS = tC.wrapT = ClampToEdgeWrapping; tC.generateMipmaps = true; tC.anisotropy = 4;
      const K = new Float32Array([14, 1, 0, S.fur]), K1 = new Float32Array([14, 1, 0, S.fur]), I = { value: new Float32Array(L.I) }, defs = (s) => `#define SHELL ${s}\n#define HORN ${HORN[S.id]}\n#define EARIN ${L.inn}\n#define EAROUT ${L.out}\n#define PUPIL ${L.pupil}\n#define HAIR ${L.hair}`;
      const skin = ctx.mesh(ctx.empty(), ctx.mat({ vs: V_SKIN, fs: mirrored(F_SKIN), cast: true, defs: defs(0), uniforms: { tB: { value: tB }, tPelt: { value: tC }, K: { value: K }, I } }), ORD.SOLID), hair = ctx.mesh(ctx.empty(), ctx.mat({ vs: V_SKIN, fs: F_SKIN, blend: 'mix', defs: defs(1), uniforms: { tB: { value: tB }, tPelt: { value: tC }, K: { value: K1 }, I } }), ORD.MIX + 2);
      skin.visible = hair.visible = false; skin.userData.mirror = true; const R = new InstancedBufferAttribute(new Float32Array(max * 2), 2), RH = new InstancedBufferAttribute(new Float32Array(1040), 2); R.setUsage(DynamicDrawUsage); RH.setUsage(DynamicDrawUsage); jobs.push(() => { tC.needsUpdate = true; B.skin.setAttribute('iR', R); B.long.setAttribute('iR', RH); skin.geometry = B.skin; hair.geometry = B.long; }); this.objects.push(skin, hair); this.kinds.push({ S, B, R, RH, skin, hair, on: [] });
    }
    for (const a of actors) jobs.push(() => a.make(a.ground || H)); this.live = []; globalThis.filmParts?.add(this);
  }
  update(t, cam) {
    let row = 0; this.live.length = 0; globalThis.filmParts?.add(this);
    for (const k of this.kinds) {
      const on = k.on; on.length = 0; if (!k.B.ready) continue; for (const a of this.actors) if (a.S === k.S && a.N && t >= a.t0 && t <= a.t1) { a.seat(t); a.frame(a.rd(a.L)); a.far = Math.hypot(a.x - cam[0], a.z - cam[2]); on.push(a); } on.sort((a, b) => a.far - b.far);
      for (const a of on) { if (row >= this.max) break; a.row = row; a.pose(t, this.D.subarray(row * TW * 4, (row + 1) * TW * 4)); row++; this.live.push(a); }
    }
    this.tB.needsUpdate = true; this.face(null);
  }
  // who is drawn, nearest first, and with how many layers of hair; c = one face of the film camera (place, forward, right, up), null = all
  face(c) {
    for (const k of this.kinds) { if (!k.B.ready) continue; let n = 0, m = 0; const R = k.R.array, Q = k.RH.array;
      for (const a of this.live) { if (a.S !== k.S || c && !inFace(c, a.x, a.ya, a.z, 1.9 * a.scale)) continue; R[n * 2] = a.row; n++; const f = a.far / a.scale, sh = Math.min(f < 5 ? 18 : f < 8 ? 13 : f < 13 ? 9 : f < 22 ? 6 : f < 32 ? 4 : 0, 520 - m); for (let i = 1; i <= sh; i++) { Q[m * 2] = a.row; Q[m * 2 + 1] = i / sh; m++; } }
      k.skin.visible = n > 0; k.skin.geometry.instanceCount = n; k.R.needsUpdate = n > 0; k.hair.visible = m > 0; k.hair.geometry.instanceCount = m; k.RH.needsUpdate = m > 0; }
  }
}
