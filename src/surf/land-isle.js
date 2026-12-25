// The island of The Wave: a worn-down volcano of the South Seas, in the manner of Moorea and Tahiti. World frame: X = metres towards the shore, Z = along the
// wave, both from the place where he waits; the picture's x is X - shore(t). Everything here stands still in the world.
//
// The land is grown, not drawn: a dome is lifted while rivers cut into it by the stream power law dh/dt = U - K A^m S (m = .45, n = 1), solved downstream first
// with the implicit scheme of Braun and Willett 2013 (Geomorphology 180-181, 170). Slopes are held below a cliff's steepness. That gives the knife ridges, the
// fluted walls and the amphitheatre valleys by itself. Plugs of hard rock (small K) are left standing as spires. Heights are an estimate in the
// range of the real ones (Moorea's Tohiea 1207 m, Mouaroa 880 m).
// Light: sky light is baked by looking round the horizon from every corner; shadows of the sun from the height of the horizon on the sun's side, so
// they stay right while it climbs.
import { BufferGeometry, BufferAttribute } from 'three';
import { Parts, cut } from './land-parts.js';
import { ORD, rng } from '../ocean/core.js';

export const C = 12, NX = 500, NZ = 1020, X0 = 1500, Z0 = -5400; // cell size, grid, corner in the world
const cl = (x, a, b) => (x < a ? a : x > b ? b : x), ss = (a, b, x) => { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
// value noise with smooth slopes, -1..1
const T = new Float32Array(65536); { const r = rng(90210); for (let i = 0; i < 65536; i++) T[i] = r() * 2 - 1; }
export function vn(x, y) { const i = Math.floor(x), j = Math.floor(y); x -= i; y -= j; x = x * x * x * (x * (x * 6 - 15) + 10); y = y * y * y * (y * (y * 6 - 15) + 10); const a = (j & 255) << 8, b = ((j + 1) & 255) << 8, p = i & 255, q = (i + 1) & 255, u = T[a + p], v = T[b + p]; return (u + (T[a + q] - u) * x) * (1 - y) + (v + (T[b + q] - v) * x) * y; }
export const fbm = (x, y, n = 4) => { let s = 0, a = .5; for (let i = 0; i < n; i++) { s += a * vn(x, y); const t = x * 1.62 + y * 1.18 + 17.3; y = y * 1.62 - x * 1.18 + 9.1; x = t; a *= .5; } return s; };

// the coast: distance from the wave's start. A deep bay opens abreast of the ride, a headland reaches out ahead
export const coast = (z) => 1930 - 330 * Math.exp(-(((z - 3300) / 900) ** 2)) + 520 * Math.exp(-(((z - 1350) / 420) ** 2)) - 130 * Math.exp(-(((z + 900) / 700) ** 2)) + 420 * Math.exp(-(((z + 2700) / 520) ** 2)) + 90 * vn(z / 330, 3.3) + 40 * vn(z / 120, 8.1) + 1500 * ss(5000, 6900, z) + 1300 * ss(-3900, -5400, z);
// spires: X, Z, radius of the plug, how much faster it is lifted
export const SPIRES = [[3050, 3650, 210, 1.7], [2950, 3050, 130, 1.1], [3500, 2350, 260, 1.5], [3850, 1250, 330, 1.7], [3150, 420, 170, 1.45], [3500, -450, 300, 1.55], [3000, -1500, 200, 1.4], [3700, -2300, 330, 1.6], [3400, -3600, 260, 1.3], [3700, 4700, 280, 1.3], [4600, 300, 500, 1.6], [4500, 2800, 420, 1.55]];

export function createIsle(ctx, G) {
  const n = NX * NZ, H = new Float32Array(n), up = new Float32Array(n), Kr = new Float32Array(n), rec = new Int32Array(n), order = new Int32Array(n), area = new Float32Array(n), len = new Float32Array(n), cap = new Float32Array(n), jobs = [], isle = { H, stream: area, rec, objects: [], jobs, falls: [] };
  const D8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => [a + b * NX, Math.hypot(a, b) * C]);
  jobs.push(() => {
    for (let j = 0, k = 0; j < NZ; j++) { const z = Z0 + j * C, c = coast(z); for (let i = 0; i < NX; i++, k++) {
      const x = X0 + i * C, d = x - c - 60 * fbm(x / 260, z / 260, 3), far = ss(X0 + NX * C - 100, X0 + NX * C - 1500, x) * ss(Z0 + 150, Z0 + 900, z) * ss(Z0 + NZ * C - 150, Z0 + NZ * C - 900, z);
      let u = .10 + .9 * ss(180, 1500, d + 160 * fbm(x / 500 + 7, z / 500, 3)), hard = 1; for (const [a, b, r, s] of SPIRES) { const q = Math.exp(-((x - a) ** 2 + (z - b) ** 2) / (r * r)); u += s * q; hard *= 1 - .62 * q; }
      up[k] = d > 0 ? 1.35 * Math.min(u, 3.4) * (.35 + .65 * far) : 0; Kr[k] = hard * (1 + .35 * fbm(x / 700, z / 700 + 40, 3)); H[k] = d > 0 ? d * .02 + .5 * T[(k * 7919) & 65535] * .2 : Math.max(-40, d * .02);
      cap[k] = 1.55 + .95 * vn(x / 310, z / 310 + 90) + .55 * Math.max(0, 1 - hard) * 2;
    } }
    // the edge of the grid is sea as well
    for (let i = 0; i < NX; i++) up[i] = up[n - 1 - i] = 0; for (let j = 0; j < NZ; j++) up[j * NX] = up[j * NX + NX - 1] = 0;
  });
  const cnt = new Int32Array(n + 1), kids = new Int32Array(n), stack = new Int32Array(n);
  function step(dt, last) {
    for (let k = 0; k < n; k++) { rec[k] = k; if (up[k] <= 0) continue; let b = 0; const h = H[k]; for (let q = 0; q < 8; q++) { const o = k + D8[q][0], s = (h - H[o]) / D8[q][1]; if (s > b) { b = s; rec[k] = o; len[k] = D8[q][1]; } } }
    cnt.fill(0); for (let k = 0; k < n; k++) if (rec[k] != k) cnt[rec[k] + 1]++; for (let k = 0; k < n; k++) cnt[k + 1] += cnt[k]; const at = cnt.slice(0, n); for (let k = 0; k < n; k++) if (rec[k] != k) kids[at[rec[k]]++] = k;
    let m = 0; for (let k = 0; k < n; k++) if (rec[k] == k) { let s = 0; stack[s++] = k; while (s) { const v = stack[--s]; order[m++] = v; for (let q = cnt[v]; q < cnt[v + 1]; q++) stack[s++] = kids[q]; } }
    area.fill(C * C); for (let a = n - 1; a >= 0; a--) { const k = order[a]; if (rec[k] != k) area[rec[k]] += area[k]; }
    if (last) return;
    for (let a = 0; a < n; a++) { const k = order[a], r = rec[k]; if (r == k) { if (up[k] > 0) H[k] += up[k] * dt * .2; continue; } const F = .040 * Kr[k] * dt * Math.pow(area[k], .45) / len[k]; let h = (H[k] + up[k] * dt + F * Math.max(H[r], 0)) / (1 + F); const top = H[r] + cap[k] * len[k] * (1 + .25 * T[(k * 31) & 65535]); H[k] = h > top ? top : h; }
  }
  for (let i = 0; i < 70; i++) jobs.push(() => step(i < 40 ? 24 : 12));
  // a little creep of the soil rounds what a grid leaves jagged; crests stay sharp
  jobs.push(() => { const o = new Float32Array(H); for (let j = 1; j < NZ - 1; j++) for (let i = 1; i < NX - 1; i++) { const k = j * NX + i, m = (o[k - 1] + o[k + 1] + o[k - NX] + o[k + NX]) / 4 - o[k]; H[k] = (o[k] + m * (m > 0 ? .30 : .08)) * (o[k] > 0 ? 1.28 : 1) + (o[k] > 14 ? 4.5 * T[(k * 13) & 65535] : 0); } step(0, true); });

  // ---- light, corners, triangles
  const N = new Int8Array(n * 4), L = new Uint8Array(n * 4), hz = new Float32Array(n); let geo;
  const hAt = (x, z) => { x = (x - X0) / C; z = (z - Z0) / C; const i = cl(x | 0, 0, NX - 2), j = cl(z | 0, 0, NZ - 2), k = j * NX + i; x = cl(x - i, 0, 1); z = cl(z - j, 0, 1); return (H[k] * (1 - x) + H[k + 1] * x) * (1 - z) + (H[k + NX] * (1 - x) + H[k + NX + 1] * x) * z; };
  isle.height = hAt;
  for (let part = 0; part < 8; part++) jobs.push(() => {
    const j0 = NZ * part >> 3, j1 = NZ * (part + 1) >> 3, DIR = []; for (let a = 0; a < 8; a++) DIR.push([Math.cos(a * Math.PI / 4 + .2), Math.sin(a * Math.PI / 4 + .2)]);
    for (let j = j0; j < j1; j++) for (let i = 0; i < NX; i++) {
      const k = j * NX + i, h = H[k], a = H[i ? k - 1 : k], b = H[i < NX - 1 ? k + 1 : k], c = H[j ? k - NX : k], d = H[j < NZ - 1 ? k + NX : k], x = (a - b) / (2 * C), z = (c - d) / (2 * C), l = 127 / Math.hypot(x, 1, z); N[k * 4] = x * l; N[k * 4 + 1] = l; N[k * 4 + 2] = z * l;
      let v = 0; if (h > -2) for (const [p, q] of DIR) { let t = 0; for (let s = 2, e = 0; e < 7; e++, s *= 1.75) { const u = i + p * s | 0, w = j + q * s | 0; if (u < 0 || w < 0 || u >= NX || w >= NZ) break; const g = (H[w * NX + u] - h) / (s * C); if (g > t) t = g; } v += 1 - t / Math.sqrt(1 + t * t); }
      L[k * 4] = v / 8 * 255; const cv = (a + b + c + d) / 4 - h; L[k * 4 + 1] = cl(128 + cv * 9, 0, 255); L[k * 4 + 2] = cl(Math.log2(area[k] / 144) * 14, 0, 255); // sky, hollow or crest, size of the stream
    }
  });
  const mat = ctx.mat({ vs: V_ISLE, fs: F_ISLE, uniforms: { G } }), parts = new Parts(G), meshes = Array.from({ length: 90 }, () => ctx.mesh(ctx.empty(), mat, ORD.SOLID + 6)); isle.parts = parts; isle.objects.push(...meshes);
  jobs.push(() => {
    const P = new Float32Array(n * 3), I = [], EYE = [[0, 0], [300, 300], [700, 650]];
    for (let j = 0, k = 0; j < NZ; j++) for (let i = 0; i < NX; i++, k++) { P[k * 3] = X0 + i * C; P[k * 3 + 1] = H[k]; P[k * 3 + 2] = Z0 + j * C; }
    // only what can face him: the far flanks are left out
    // and beyond FAR one square stands for four (one column of both, so that no gap opens)
    const FAR = globalThis.FILM ? 2900 : 3900, half = Math.round((FAR - X0) / C / 2) * 2;
    for (const [e, i0, i1] of [[1, 0, half + 2], [2, half, NX - 1]]) for (let j = 0; j < NZ - e; j += e) for (let i = i0; i < i1 && i < NX - e; i += e) {
      const n1 = NX * e, k = j * NX + i, a = H[k], b = H[k + e], c = H[k + NX * e], d = H[k + NX * e + e]; if (Math.max(a, b, c, d) < -1) continue; const x = P[k * 3], z = P[k * 3 + 2], nx = (a - b + c - d) / (2 * C * e), nz = (a - c + b - d) / (2 * C * e); let ok = false; for (const E of EYE) { const u = E[0] - x, w = E[1] - z, l = Math.hypot(u, w); if ((nx * u + nz * w) / l > -.22 - a / l) ok = true; } if (!ok) continue;
      if (Math.abs(a - d) < Math.abs(b - c)) I.push(k, k + n1, k + n1 + e, k, k + n1 + e, k + e); else I.push(k, k + n1, k + e, k + e, k + n1, k + n1 + e);
    }
    geo = new BufferGeometry(); geo.setIndex(new BufferAttribute(new Uint32Array(I), 1)); geo.setAttribute('position', new BufferAttribute(P, 3)); geo.setAttribute('normal', new BufferAttribute(N, 4, true)); geo.setAttribute('color', new BufferAttribute(L, 4, true)); geo.setAttribute('hz', new BufferAttribute(hz, 1)); cut(parts, meshes, geo, 640);
  });
  // the horizon towards the sun, as the tangent of its height; worked out when the sun's side is known
  let done = false; isle.sun = (sun) => {
    if (done || !geo) return; done = true; const l = Math.hypot(sun[0], sun[2]) || 1, p = sun[0] / l, q = sun[2] / l; let i, j;
    for (j = 0; j < NZ; j++) for (i = 0; i < NX; i++) { const k = j * NX + i, h = H[k]; let t = -.2; if (h > -2) for (let s = 1.5; s < 420; s *= 1.16) { const x = i + p * s, z = j + q * s, u = x | 0, w = z | 0; if (x < 0 || z < 0 || u >= NX - 1 || w >= NZ - 1) break; const m = w * NX + u, fx = x - u, fz = z - w, g = ((H[m] * (1 - fx) + H[m + 1] * fx) * (1 - fz) + (H[m + NX] * (1 - fx) + H[m + NX + 1] * fx) * fz - h) / (s * C); if (g > t) t = g; } hz[k] = t; }
    geo.attributes.hz.needsUpdate = true;
  };
  return isle;
}

// air over a warm sea holds more water low down: it veils the feet of the ridges and fills the valleys. d = metres, y = height
export const GLSL_MIST = /*glsl*/`
vec3 mist(vec3 c,vec3 P){vec3 e=eyeP(),v=P-e;float D=length(v),y=max(P.y,1.),k=(1.-exp(-y/260.))*260./y;
  float a=1.-exp(-D*(.000052*k+.0000085));return mix(c,skyB(vec3(v.x,D*.035,v.z)/D,5.)*1.02,a);}
`;
const V_ISLE = /*glsl*/`uniform vec4 G;in float hz;out vec3 P,N;out vec4 q;out float h;
void main(){P=position-vec3(G.x,0,0);N=normal;q=color;h=hz;gl_Position=proj(P);}`;
const F_ISLE = GLSL_MIST + /*glsl*/`uniform vec4 G;in vec3 P,N;in vec4 q;in float h;
void main(){
  vec3 X=P+vec3(G.x,0,0),V=eyeP()-P,n=nrm(N);float D=length(V);V/=D;
  // looks: large patches, tree crowns, fine leaves. The noise is stretched down the slope on the steep walls, where it becomes flutes and ledges
  vec4 a=noid(X,.0019,D),b=noid(X,.0083,D),c=noid(X,.029,D),d=noid(vec3(X.x,X.y*.16,X.z),.017,D),e=noid(X,.011,D);
  float st=1.-n.y,hollow=q.g*2.-1.,wet=smoothstep(.25,.6,q.b);
  float wall=smoothstep(.22,.5,st);
  vec3 nn=nrm(n+(vec3(c.r,.5,c.b)-.5)*1.5*(1.-.5*wall)+(vec3(e.r,.5,e.b)-.5)*.9+(vec3(d.r,.5,d.b)-.5)*2.4*wall);
  vec3 forest=mix(vec3(.018,.046,.012),vec3(.050,.092,.020),c.g*.7+b.r*.5-.1),fern=mix(vec3(.060,.110,.024),vec3(.120,.155,.040),b.b),rock=mix(vec3(.030,.029,.022),vec3(.090,.082,.060),d.g*.6+c.b*.4);
  float crest=smoothstep(.02,-.35,hollow+(b.r-.5)*.5);
  vec3 col=mix(forest,fern,sat(crest*.55+smoothstep(.25,.5,st)*.35+smoothstep(.45,.62,a.r)*.45));
  col=mix(col,forest*.72,wet*.7);
  float bare=smoothstep(.58,.70,st+(d.r-.5)*.60+(a.b-.5)*.30);col=mix(col,rock,bare*.85);col*=.55+.9*mix(c.g,d.g,wall*.6);
  // coast: coconut groves and a strip of coral sand
  float low=smoothstep(9.,3.,X.y);col=mix(col,mix(vec3(.045,.080,.022),vec3(.085,.110,.035),c.g),smoothstep(26.,8.,X.y));col=mix(col,vec3(.60,.54,.42),smoothstep(3.4,2.2,X.y+(c.r-.5)*1.4));
  gAO=mix(.25,1.,q.r)*(1.-.45*smoothstep(.0,.6,hollow))*(.62+.5*c.g);
  float s=max(L_SUN.y,0.)/max(length(L_SUN.xz),1e-3);gSun=smoothstep(-.012,.02,s-h);gShadow=0.;gWrap=.12;gRim=.12;
  o=vec4(mist(shade(col,P,nn,V,.10,0.,vec3(0)),P),1);
}`;
