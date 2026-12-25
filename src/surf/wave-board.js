// His board: a shortboard of 1.88 m, 50 cm wide, 6 cm thick, with a pointed nose, a squash tail, three fins, and a plain design: ivory with one broad band of the sea's
// own green, a thin coral line, and a cedar stringer down the middle. It lies in the water while he waits, planes on the skin of the wave later, and stays up when he goes under.
import { BufferGeometry, BufferAttribute } from 'three';
import { ORD } from '../ocean/core.js';
import { sect, NC, TROUGH, WALL, ease } from './wave-shape.js';
import { ride, board, at, arcs, T_IN } from './ride.js';

const V_BOARD = /*glsl*/`uniform vec4 B[4];in vec2 uvb;out vec3 P,N;out vec2 q;out float dk;
void main(){P=B[3].xyz+B[0].xyz*position.x+B[1].xyz*position.y+B[2].xyz*position.z;N=B[0].xyz*normal.x+B[1].xyz*normal.y+B[2].xyz*normal.z;q=uvb;dk=normal.y;gl_Position=B[3].w>.5?proj(P):vec4(2,2,2,1);}`;
const F_BOARD = /*glsl*/`uniform vec4 B[4];in vec3 P,N;in vec2 q;in float dk; // q = metres across and along the deck
void main(){
  vec3 V=normalize(eyeP()-P),n=normalize(N);float px=pix(distance(P,eyeP())),w=max(px,.0012);
  #define BAND(x,a,b) (smoothstep(a-w,a+w,x)*(1.-smoothstep(b-w,b+w,x)))
  vec3 c=vec3(.86,.83,.74);float y=q.y+.30*q.x*q.x*6.,g=noi(vec3(q*9.,.3),2.).r;
  // the band, with a second thin one behind it, and the coral line
  c=mix(c,vec3(.015,.20,.22),BAND(y,.30,.47));c=mix(c,vec3(.80,.16,.09),BAND(y,.485,.500));c=mix(c,vec3(.015,.20,.22),BAND(y,.515,.523));
  c=mix(c,vec3(.33,.13,.05),(1.-smoothstep(.0035,.0035+w,abs(q.x)))*step(0.,dk));
  // grip at the tail, wax where he stands
  float pad=BAND(q.y,-.86,-.56)*(1.-smoothstep(.155,.155+w,abs(q.x)))*step(.3,dk);float gr=smoothstep(.3,.7,sin(q.x*420.)*sin(q.y*420.)*.5+.5);c=mix(c,vec3(.035,.05,.055)*(.7+.6*gr),pad);
  float wax=smoothstep(.45,.62,noi(vec3(q*4.,.7),1.).g)*BAND(q.y,-.5,.28)*(1.-smoothstep(.12,.2,abs(q.x)))*step(.3,dk);c=mix(c,vec3(.92),wax*.25);
  // beads of water: each a small lens, bright on the side away from the sun
  vec2 e=q*vec2(46.,46.),i=floor(e);vec3 r=h31(dot(i,vec2(1.,157.))+7.);vec2 f=(e-i-.2-.6*r.xy)/(.10+.26*r.z*r.z);float m=dot(f,f),bd=step(m,1.)*step(.35,r.y)*step(.2,dk)*(1.-pad)*smoothstep(.006,.002,px);
  float gl=.62;if(bd>0.){n=normalize(n+(B[0].xyz*f.x+B[2].xyz*f.y)*.75);c*=.80+.55*sat(dot(vec3(f.x,0,f.y),vec3(dot(L_SUN,B[0].xyz),0,dot(L_SUN,B[2].xyz)))*-1.);gl=.85;}
  // a thin film of water runs over the rest
  else{vec2 s=vec2(noi(vec3(q*3.+vec2(0,uTime*.8),.2),1.).r-.5,noi(vec3(q*3.+vec2(3.,uTime*.8),.6),1.).r-.5);n=normalize(n+(B[0].xyz*s.x+B[2].xyz*s.y)*.10*(1.-pad*.6));gl=mix(gl,.35,pad);}
  gSun=B[0].w*(P.y<gTop?.35:1.);gAO=B[1].w;gWrap=.15;
  o=vec4(shade(c,P,n,V,gl,0.,vec3(0)),1);
}`;

export function createBoard(ctx) {
  const p = [], nr = [], uv = [], I = [], L = 1.88, NU = 64, NV = 28;
  const wid = (u) => { const a = .25 * Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs((u - .455) / (u > .455 ? .546 : .60)), u > .455 ? 2.1 : 2.6))); return Math.max(.0008, a * (u < .012 ? .6 + .4 * u / .012 : 1)); };
  const rock = (u) => .115 * Math.pow(Math.max(0, (u - .45) / .55), 2.6) + .045 * Math.pow(Math.max(0, (.45 - u) / .45), 2.2), th = (u) => .031 * Math.pow(Math.max(0, 4 * u * (1 - u)), .35) + .002;
  for (let i = 0; i <= NU; i++) { const u = i / NU, z = (u - .5) * L, w = wid(u); for (let j = 0; j <= NV; j++) { const a = (j / NV * 2) % 2, e = a < 1 ? 1 - 2 * a : 2 * a - 3, c = Math.sign(e) * Math.pow(Math.abs(e), .7), x = w * c, y = th(u) * (a < 1 ? 1 : -1) * Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(c), a < 1 ? 2.6 : 4))); p.push(x, y + rock(u), z); uv.push(x, z); if (i < NU && j < NV) { const q = i * (NV + 1) + j; I.push(q, q + 1, q + NV + 1, q + NV + 1, q + 1, q + NV + 2); } } }
  const fin = (x0, z0, h, lean) => { const b = p.length / 3, n = 9; for (let i = 0; i <= n; i++) { const f = i / n, c = .115 * (1 - .75 * f * f) , back = -.075 * f * f; for (let s = 0; s < 2; s++) for (let k = 0; k < 3; k++) { p.push(x0 + lean * f * h + (s ? 1 : -1) * (k == 1 ? .0045 : .0004) * (1 - f * .7), -.02 - f * h, z0 + back + c * (k / 2 - .5)); uv.push(.0, -.7); } } for (let i = 0; i < n; i++) for (let s = 0; s < 2; s++) for (let k = 0; k < 2; k++) { const q = b + i * 6 + s * 3 + k; I.push(q, q + 1, q + 6, q + 6, q + 1, q + 7); } };
  fin(0, -.80, .115, 0); fin(.16, -.66, .11, .22); fin(-.16, -.66, .11, -.22);
  const P = new Float32Array(p), N = new Float32Array(p.length); for (let i = 0; i < I.length; i += 3) { const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, ax = P[b] - P[a], ay = P[b + 1] - P[a + 1], az = P[b + 2] - P[a + 2], bx = P[c] - P[a], by = P[c + 1] - P[a + 1], bz = P[c + 2] - P[a + 2], x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx; for (const q of [a, b, c]) { N[q] += x; N[q + 1] += y; N[q + 2] += z; } }
  // the seam of the tube, and which way is out
  for (let i = 0; i <= NU; i++) { const a = i * (NV + 1) * 3, b = a + NV * 3; for (let k = 0; k < 3; k++) N[a + k] = N[b + k] = N[a + k] + N[b + k]; } for (let i = 0; i < N.length; i += 3) { const l = 1 / (Math.hypot(N[i], N[i + 1], N[i + 2]) || 1); for (let k = 0; k < 3; k++) N[i + k] *= l; } { const k = ((NU / 2) * (NV + 1) + NV / 4 | 0) * 3; if (N[k + 1] < 0) for (let i = 0; i < N.length; i++) N[i] = -N[i]; }
  const g = ctx.empty(); g.setAttribute('position', new BufferAttribute(P, 3)); g.setAttribute('normal', new BufferAttribute(N, 3)); g.setAttribute('uvb', new BufferAttribute(new Float32Array(uv), 2)); g.setIndex(I); g.setDrawRange(0, I.length);
  const B = { value: new Float32Array(16) }, m = ctx.mesh(g, ctx.mat({ vs: V_BOARD, fs: F_BOARD, uniforms: { B }, side: 'both' }), ORD.SOLID), Q = new Float64Array(NC * 2), a = [0, 0, 0], b = [0, 0, 0], c = [0, 0, 0];
  const slope = (t, S, o) => { // the water's own up at his place
    sect(b[2], S, Q); const L = at(arcs, t); let q = 0, i = TROUGH + 1; for (; i < WALL && q < L; i++) q += Math.hypot(Q[i * 2] - Q[i * 2 - 2], Q[i * 2 + 1] - Q[i * 2 - 1]); const u = Math.min(WALL, i + 4) * 2, v = Math.max(TROUGH, i - 5) * 2, dx = Q[u] - Q[v], dy = Q[u + 1] - Q[v + 1], l = Math.hypot(dx, dy) || 1; o[0] = dy / l; o[1] = -dx / l; };
  const n0 = [0, 1];
  return { objects: [m], fill(t, S, lit) {
    const w = B.value; board(t, b); if (t > T_IN) { w[15] = 0; return; } w[15] = 1; board(t - .25, a); board(t + .25, c); const up = ease(18.6, 21.5, t); slope(t, S, n0);
    let fx = (c[0] - a[0]) * 2, fy = (c[1] - a[1]) * 2, fz = (c[2] - a[2]) * 2 + 1.5; { const l = 1 / Math.hypot(fx, fy, fz); fx *= l; fy *= l; fz *= l; }
    fy += (1 - up) * (.17 + .02 * Math.sin(t * 1.1)) + up * .05; const lean = .85 * up; let nx = n0[0] * lean + (1 - up) * .015 * Math.sin(t * .9), ny = lean * n0[1] + 1 - lean, nz = 0;
    { const l = 1 / Math.hypot(fx, fy, fz); fx *= l; fy *= l; fz *= l; } const d = nx * fx + ny * fy; nx -= d * fx; ny -= d * fy; nz -= d * fz; { const l = 1 / Math.hypot(nx, ny, nz); nx *= l; ny *= l; nz *= l; }
    w[0] = ny * fz - nz * fy; w[1] = nz * fx - nx * fz; w[2] = nx * fy - ny * fx; w[4] = nx; w[5] = ny; w[6] = nz; w[8] = fx; w[9] = fy; w[10] = fz;
    const o = .40 - .12 * up; w[12] = b[0] + fx * o + nx * .03; w[13] = b[1] + fy * o + ny * (.02 + .05 * up) - (1 - up) * .05; w[14] = b[2] + fz * o; w[3] = lit(b[0], b[1] + .1, b[2], S); w[7] = 1 - .5 * ease(56, 62, t);
  } };
}
