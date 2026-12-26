// The Salmon Run: rocks and the falls. Boulders in the river and in the inlet, the ledge the river falls over, the falling sheets of water, drops and mist with a faint rainbow.
import { InstancedBufferGeometry, InstancedBufferAttribute, HalfFloatType, RGBAFormat } from 'three';
import { ORD } from '../ocean/core.js';
import { ball, normals } from '../ocean/mesh.js';
import { ground, water, mid, wide, lip, flow, ease, LIP, STONES, HAUL, BARS, FALLS } from './ride.js';
import { geo, carve, cull, cl, vn, fbm, cell, smin, smax } from './kit.js';
import { patterns, GLSL_PAT } from './place-land.js';

const HI = FALLS.top, LO = FALLS.foot;
// ---- the look of wet and dry stone: speckled grey, cracks, moss where nothing washes it off, orange and pale lichen, dark where the water reaches
export const GLSL_ROCK = GLSL_PAT + /*glsl*/`
vec3 rockLook(vec3 P,vec3 q,inout vec3 n,float D,float ao,float seed,float mossy,out float gl){
  vec4 a=noid(q*vec3(1,1.6,1)+seed*17.,.21,D),b=noid(q+seed*7.,.83,D),c=noid(q,3.1,D),d=noid(q,9.7,D);
  vec3 al=mix(vec3(.105,.108,.112),vec3(.30,.29,.275),a.r*.55+b.r*.45);al*=.62+.42*c.r+.34*(d.a-.4);al=mix(al,vec3(.22,.165,.115),.45*smoothstep(.55,.72,b.b)*a.g);
  float cr=smoothstep(.10,.0,abs(b.r-.5)*(1.+3.*a.g));al*=1.-.45*cr*smoothstep(.45,.6,a.b);
  float over=P.y-level(P.xz),dry=smoothstep(.25,1.1,over+.5*(a.r-.5));al=mix(al,vec3(.42,.42,.36),dry*smoothstep(.66,.74,b.g*.6+c.b*.4)*.6);al=mix(al,vec3(.40,.20,.05),dry*smoothstep(.72,.78,c.g*.5+a.b*.5)*.5);
  // green slime under water and at its edge
  al=mix(al,vec3(.085,.10,.030)*(.7+.8*c.r),smoothstep(.15,-.25,over)*smoothstep(-.1,.7,n.y)*.55);
  n=normalize(n+(vec3(b.r,b.b,b.a)-.5)*.42+(vec3(c.b,c.r,c.a)-.5)*.34+(vec3(d.r,d.b,d.g)-.5)*.16);
  float m=smoothstep(.40,.62,n.y*.55+.45*a.g+.25*(b.r-.5)+.15*(ao-.5))*mossy*dry;gl=.22;
  if(m>.01){vec4 ma,mb;pat(tMA,tMB,q.xz+q.y*.37,4.,1024.,D,0.,ma,mb);vec3 mc=ma.rgb*vec3(1.05,1.15,.9);al=mix(al,mc,m);n=normalize(mix(n,n-vec3(mb.x,0.,mb.y)*.9,m));gl=mix(gl,.06,m);gWrap=.25*m;}
  return al;}
`;
const V_ROCK = /*glsl*/`in vec4 iA,iB,iC;out vec3 P,N,q;out vec3 k;void main(){vec3 p=position*iC.xyz;q=p*iA.w;P=iA.xyz+qrot(iB,q);N=qrot(iB,normalize(normal/iC.xyz));k=vec3(part.x,iC.w,iA.w);gl_Position=proj(P);}`;
const F_ROCK = GLSL_ROCK + /*glsl*/`in vec3 P,N,q;in vec3 k;void main(){if(unseen(P))discard;vec3 V=eyeP()-P,n=normalize(N);float D=length(V),gl;V/=D;vec3 a=rockLook(P,q,n,D,k.x,k.y,smoothstep(.25,.7,k.z)*step(125.,P.z)+.0,gl);
  if(P.z<135.){float o=P.y;a=mix(a,mix(vec3(.30,.29,.25),vec3(.05,.045,.03),smoothstep(.15,.05,o)),smoothstep(.55,.35,o)*.7);} // barnacles, and dark weed below them
  gAO=mix(.35,1.,k.x)*mix(.55,1.,sat((P.y-level(P.xz))*1.2+.75+n.y*.4));gRim=.5;o=vec4(shade(a,P,n,V,gl,0.,vec3(0)),1);}`;
const F_LEDGE = GLSL_ROCK + /*glsl*/`in vec3 P,N;in float k;void main(){if(unseen(P))discard;vec3 V=eyeP()-P,n=normalize(N);float D=length(V),gl;V/=D;vec3 a=rockLook(P,P,n,D,k,.3,smoothstep(12.2,13.4,abs(P.x)),gl);
  float wet=smoothstep(13.8,12.2,abs(P.x))*step(P.y,4.05);a=mix(a,vec3(.050,.062,.022),wet*.55*smoothstep(.35,.7,textureLod(tN,P*.31,0.).g));gWet=wet;gTop=P.z<lipZ(P.x)-.15||P.y>4.03?level(vec2(P.x,226.)):level(P.xz);gAO=mix(.25,1.,k);gRim=.5;o=vec4(shade(a,P,n,V,max(gl,.45*wet),0.,vec3(0)),1);}`;

// how far the rock stands out under the edge: ledges and broken blocks
const C = [0, 0, 0]; const step = (x, y) => { cell(x * .55, y * .95, 3.7, C); const b = (C[2] % 7) / 7; cell(x * 1.4 + 4, y * 2.1, 9.1, C); const s = (C[2] % 5) / 5; return Math.max(0, .05 + ease(HI, HI - .5, y) * .16 + ease(2.9, 2.6, y + .35 * vn(x * .4, 1, 2)) * (.22 + .5 * b) + ease(1.9, 1.7, y + .3 * vn(x * .5, 7, 2)) * (.2 + .5 * s)); };
function ledge(x, y, z) {
  const d = z - lip(x), a = Math.abs(x - .3), side = ease(12.2, 14.6, a), n = fbm(x * 1.1, y * 1.5, z * 1.1, 4); let top = HI - .25 + side * (.9 + .5 * vn(x * .7, 3, z * .5)) + .06 * n; for (const l of LIP) { const k = ease(l[3] * 1.35, l[3] * .8, Math.hypot(x - l[0], z - l[2])); top += (l[1] + .015 * n - top) * k; }
  cell(x * .9, y * 1.3, z * .9, C); const crack = .10 * ease(.12, 0, C[1] - C[0]);
  return Math.max(smax(y - top, -(d + step(x, y) * (1 - .3 * side) + .16 * n), .18) + crack, d - 3.6) * .72;
}

// ---- falling water. s = metres across, tau = seconds since it left the edge
const V_FALL = /*glsl*/`in vec4 k;uniform float layer;out vec3 P;out vec4 q;void main(){P=position;q=k;P.z+=.05*sin(k.x*1.7+uTime*1.1+k.y*5.)*k.y;gl_Position=proj(P);}`;
const F_FALL = /*glsl*/`in vec3 P;in vec4 q;uniform float layer; // q = across, seconds of fall, how much water, height left to fall
void main(){
  if(unseen(P))discard;vec3 e=eyeP(),d=P-e;float D=length(d);d/=D;float y=q.y-uTime+.37*layer,L=log2(max(pix(D),.0025)*64.),z=q.x*.11+.4*layer;
  // the pattern falls with the water: thick and thin pulses, ropes, threads, drops
  vec4 a=textureLod(tN,vec3(q.x*.45,y*.95,z),max(L-1.,0.)),b=textureLod(tN,vec3(q.x*1.7+.35*a.r,y*.50,z+.3),max(L+.8,0.)),c=textureLod(tN,vec3(q.x*5.7+.5*b.g,y*.72,z+.6),max(L+2.6,0.)),f=textureLod(tN,vec3(q.x*14.+.4*c.r,y*2.4,z+.8),max(L+3.8,0.));
  float n=.26*a.r+.36*b.r+.30*c.r+.16*f.r,rope=smoothstep(.34,.68,b.r*.5+c.r*.5),age=smoothstep(0.,.55,q.y),dens=q.z*(1.12-.28*layer)+.08-.36*age*(1.-q.z*.75);
  float m=smoothstep(1.02-dens*.95,1.20-dens*.80,n+.34),white=smoothstep(.05,.34,q.y+.12*(a.g-.5))*.8+.2*smoothstep(.45,.7,c.g);white=max(white,smoothstep(.56,.74,b.g)*.75);
  float foot=smoothstep(.40,.0,q.w);m=max(m,foot*sat(q.z*1.6)*smoothstep(.3,.6,n));m*=smoothstep(-.42,-.25,q.y);m*=smoothstep(.02,.16,q.z);if(m<.004)discard;
  vec3 N=normalize(vec3((c.b-.5)*1.3+(b.b-.5)*.8,.25,-1.)),V=-d;float sh=shadow(P+vec3(0,.02,0)),op=open(P);float c0=dot(d,L_SUN);
  vec3 lit=W[14].rgb*sh*(.30+.9*max(dot(N,L_SUN),0.)+.33*hgP(c0,.55))*(.45+.8*rope)+ambient(N)*mix(.55,1.,op)*(.38+.95*rope);vec3 col=lit*.3183*vec3(1.06,1.,.90)*(.78+.65*f.r);
  // thin smooth water at the edge: clear, dark, shining
  float F=.03+.97*pow(1.-max(dot(N,V),0.),5.);vec3 glassy=refl(reflect(d,N),3.)*max(F,.10)+W[14].rgb*sh*.12*pow(max(dot(reflect(d,N),L_SUN),0.),40.);float A=m*mix(.42,.95,white);
  col=mix(glassy+vec3(.02,.035,.028),col,white)*A;vec4 h=airLight(e,d,D,airSteps(D));o=vec4(col*h.a+h.rgb*A,A);
}`;
// drops that leave the falls and are thrown up at their foot; soft mist that rises there and drifts down the river, with the colours of the rainbow opposite the sun
const DROPS = 1500, MIST = 64, V_SPRAY = /*glsl*/`in vec4 iA,iB;out vec2 u;flat out vec4 c,f;
void main(){
  u=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;gl_Position=vec4(2,2,2,1);c=f=vec4(0);float life=iB.x,t=mod(uTime+iB.y*life,life),n=floor((uTime+iB.y*life)/life);vec3 h=h31(iB.z*911.+n*17.3),P,v=vec3(0);float s,a;bool mist=iB.w>.5;
  if(mist){float q=t/life;P=iA.xyz+vec3((h.x-.5)*2.5,.2+2.6*sqrt(q)*(.6+.8*h.y),-t*(.42+.3*h.z))+wind(iA.xyz)*t*.25;s=(.75+1.9*q)*(.7+.6*h.y);a=.115*iA.w*smoothstep(0.,.15,q)*sq(1.-q)*(1.4-.4*q);}
  else{v=vec3((h.x-.5)*1.6,iB.w<-.5?1.6+3.*h.y*h.y:.2*h.y,-(.5+1.6*h.z));P=iA.xyz+vec3((h.y-.5)*.5,0,0)+v*t-vec3(0,4.905*t*t,0);if(P.y<1.05)return;s=.006+.012*h.z*h.z;a=.8*iA.w;}
  float D=distance(P,eyeP());if(D<.4)return;float px=pix(D);if(s<px*.75){a*=sq(s/(px*.75));s=px*.75;}if(wetOf(P)>.5)return;
  vec3 d=normalize(P-eyeP());float cs=dot(d,L_SUN),sh=shadow(P);
  // a puff is metres wide: its light is the mean of twelve places in it, so that it does not blink as a whole when its middle leaves the shade of a branch
  if(mist){float k=smoothstep(88.2,91.,AGE)*smoothstep(128.9,126.,AGE);if(k>0.){float m=0.;for(int i=0;i<12;i++){float z=(float(i)+.5)/6.-1.,w=float(i)*2.39996,q=sqrt(1.-z*z);m+=shadow(P+vec3(cos(w)*q,z,sin(w)*q)*s*(.35+.4*fract(float(i)*.618)));}sh=mix(sh,m/12.,k);}}
  vec3 L=ambient(vec3(0,1,0))*open(P)*.30+W[14].rgb*sh*(.06+.30*hgP(cs,.62))*(mist?1.:1.8);
  if(mist){float an=acos(clamp(-cs,-1.,1.))*57.2958;vec3 r=(an-vec3(42.2,41.4,40.6))/vec3(.75,.7,.8),r2=(an-vec3(50.6,51.8,53.2))/1.1;L+=W[14].rgb*sh*.20*(exp(-r*r)+.28*exp(-r2*r2)+.10*step(an,40.8)*vec3(1));}
  c=vec4(haze(L,P),a*smoothstep(.4,2.5,D));f=vec4(mist?1.:0.,h.x*7.+iB.z,h.z*6.28,0);vec3 X=normalize(vec3(d.z,1e-4,-d.x)),Y=cross(d,X);
  if(!mist){X=normalize(cross(v-vec3(0,9.81*t,0),d)+1e-4);Y=cross(d,X)*2.6;}gl_Position=proj(P+(X*u.x+Y*u.y)*s);
}`;
const F_SPRAY = /*glsl*/`in vec2 u;flat in vec4 c,f;void main(){float r=dot(u,u);if(r>1.)discard;float a;if(f.x>.5){float cs=cos(f.z),sn=sin(f.z);vec2 w=mat2(cs,sn,-sn,cs)*u;vec4 n=textureLod(tN,vec3(w*.22+f.y,f.y),1.),m=textureLod(tN,vec3(w*.6+f.y,f.y+.3),1.);a=sq(1.-r)*sat(2.2*(n.r*.65+m.r*.35-.24));}else a=smoothstep(1.,.3,r);a*=c.a;o=vec4(c.rgb*a,a);}`;

// one geometry in many places: at = [x, y, z, size], turn = quaternion, stretch = [x, y, z, seed]
export const many = (g, list, like) => { const o = new InstancedBufferGeometry(); o.setIndex(g.index); for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); o.setAttribute('iA', new InstancedBufferAttribute(new Float32Array(list.flatMap((l) => l[0])), 4)); o.setAttribute('iB', new InstancedBufferAttribute(new Float32Array(list.flatMap((l) => l[1])), 4)); o.setAttribute('iC', new InstancedBufferAttribute(new Float32Array(list.flatMap((l) => l[2])), 4)); o.instanceCount = list.length; o.boundingSphere = like.boundingSphere; return o; };
export const yawQ = (a, tx = 0, tz = 0) => { const c = Math.cos(a / 2), s = Math.sin(a / 2), l = Math.hypot(1, tx, tz), x = tx / l, z = tz / l, w = 1 / l; return [x * c - z * s, w * s, z * c + x * s, w * c]; };
export function create(ctx) {
  const pt = patterns(ctx), objects = [], jobs = [], KIND = [], rnd = ctx.rnd, mk = (vs, fs, o) => ctx.mat({ vs, fs, uniforms: pt.uniforms, ...o });
  const rock = mk(V_ROCK, F_ROCK, { cast: true }); rock.userData.still = true;
  // six boulders, flat on top, worn round by ice and water
  for (let i = 0; i < 6; i++) { const e = i * 5.3, sx = 1 + .18 * Math.sin(i * 2.4), sz = 1 + .2 * Math.cos(i * 1.7), P = []; for (let k = 0; k < 5; k++) { const a = i * 1.1 + k * 2.3, y = -.1 + .5 * ((k * .618 + i * .3) % 1); P.push([Math.cos(a) * Math.sqrt(1 - y * y), y, Math.sin(a) * Math.sqrt(1 - y * y), .80 + .13 * ((k * .37 + i * .21) % 1)]); }
    const f = (x, y, z) => { const n = fbm(x * 1.3 + e, y * 1.3, z * 1.3, 4), q = Math.hypot(x / sx, (y + .55) / 1.25, z / sz); let d = (q - 1) * .82; for (const p of P) d = smax(d, x * p[0] + (y + .2) * p[1] + z * p[2] - p[3], .16); d = smax(d, y - .52 - .05 * vn(x * 1.6 + e, 1, z * 1.6), .14); return d - .13 * n; };
    for (let l = 0; l < 2; l++) jobs.push(carve(f, [-1.4, -1.25, -1.4, 1.4, .8, 1.4], l ? .24 : .11, (g) => { KIND[i + l * 6] = g; }, { ao: [.15, .4, .9] })); }
  const put = (list, n = 1) => { if (!list.length) return; const m = ctx.mesh(ctx.empty(), rock, ORD.SOLID + 1); m.userData.mirror = n != -1; objects.push(m); jobs.push(() => { m.geometry = many(n < 0 ? SM[-n] : KIND[n], list, m.geometry); let c = [0, 0, 0], r = 0; for (const l of list) for (let k = 0; k < 3; k++) c[k] += l[0][k] / list.length; for (const l of list) r = Math.max(r, Math.hypot(l[0][0] - c[0], l[0][1] - c[1], l[0][2] - c[2]) + l[0][3] * 2.3); cull(ctx, m, ...c, r); }); };
  const g6 = [[], [], [], [], [], []], big = [...STONES, ...HAUL].map((s, i) => { ctx.addSolid(s[0], s[1] - s[3], s[2], s[3]); return [[s[0], s[1] - .5 * s[3], s[2], s[3]], yawQ(i * 2.1), [1, 1, 1, (i * .37) % 1]]; }); for (let i = 0; i < HAUL.length; i++) { const l = big[STONES.length + i]; l[2][1] = 1.7; l[0][1] = HAUL[i][1] - .5 * HAUL[i][3] * 1.7; }
  big.forEach((l, i) => g6[i % 6].push(l));
  // more of them along the banks, at the foot of the falls and on the shores of the inlet
  const banks = []; for (let i = 0; i < 800 && banks.length < 96; i++) { const z = 146 + 122 * rnd(), side = rnd() < .5 ? -1 : 1, a = wide(z, side) + (rnd() - .35) * 2.6, x = mid(z) + side * a, r = .25 + .75 * rnd() ** 2.2; if (Math.abs(z - 173) < 14 && side < 0 || LIP.some((l) => Math.hypot(l[0] - x, l[2] - z) < 2.4) || STONES.some((s) => Math.hypot(s[0] - x, s[2] - z) < s[3] + r + .3) || banks.some((b) => Math.hypot(b[0][0] - x, b[0][2] - z) < (b[0][3] + r) * .9)) continue; banks.push([[x, ground(x, z) + r * (.0 + .3 * rnd()), z, r], yawQ(rnd() * 6.28, (rnd() - .5) * .4, (rnd() - .5) * .4), [1, .8 + .4 * rnd(), 1, rnd()]]); }
  for (const s of [[-12.6, 226.5, 1.3], [-11, 224.4, .8], [12.8, 226.2, 1.4], [13.6, 223.5, 1.0], [-14.2, 229.5, 1.5], [15.2, 229.8, 1.6], [-13.2, 233.8, .9], [14.0, 234.4, 1.0], [3.4, 227.6, .55], [-2.6, 227.9, .5], [-7.4, 227.2, .7], [8.2, 226.8, .75]]) banks.push([[s[0], Math.max(ground(s[0], s[1]) + s[2] * .2, water(s[0], s[1]) - .55 * s[2]), s[1], s[2]], yawQ(s[0] * 3), [1, 1, 1, rnd()]]);
  for (let i = 0; i < 150; i++) { const z = -70 + 200 * rnd(), side = rnd() < .5 ? -1 : 1, x = mid(z) + side * (wide(z, side) + (rnd() - .4) * 6), r = .7 + 2.6 * rnd() ** 2.4; banks.push([[x, ground(x, z) - r * .1 * rnd(), z, r], yawQ(rnd() * 6.28, (rnd() - .5) * .5, (rnd() - .5) * .5), [1, .7 + .5 * rnd(), 1, rnd()]]); }
  // rocks on the floor of the kelp forest
  const reef = []; for (let i = 0; i < 260; i++) { const x = (rnd() - .5) * 74, z = -48 + 92 * rnd(), r = .3 + 1.5 * rnd() ** 2.6; reef.push([[x, ground(x, z) + r * .1, z, r], yawQ(rnd() * 6.28, (rnd() - .5) * .8, (rnd() - .5) * .8), [1, .8 + .5 * rnd(), 1, rnd()]]); }
  for (const s of [[-4.6, 9, 1.9], [5.8, 17, 2.3], [-6.5, 24, 1.7], [4.4, 2, 1.4], [-3.4, -4, 1.3]]) reef.push([[s[0], ground(s[0], s[1]) + s[2] * .45, s[1], s[2]], yawQ(s[1]), [1, 1.25, 1, rnd()]]); ctx.reefRocks = reef;
  // large ones near him finely, the others coarsely; in stretches of the way
  const near = (l) => l[0][3] > .45 && (l[0][2] > 140 ? Math.abs(l[0][0] - mid(l[0][2])) < 17 : l[0][2] < 44 && Math.abs(l[0][0]) < 9 + l[0][3] * 4) ? 0 : 6, part = (l) => l[0][2] < 45 ? 0 : l[0][2] < 140 ? 1 : l[0][2] < 200 ? 2 : 3;
  for (let k = 0; k < 6; k++) { const L = [...g6[k], ...banks.filter((_, i) => i % 6 == k), ...reef.filter((_, i) => i % 6 == k)]; for (let q = 0; q < 4; q++) for (const f of [0, 6]) put(L.filter((l) => part(l) == q && near(l) == f), k + f); }
  // cobbles and small stones, in the shallows and on the bars
  const SM = []; for (const q of [1, 2]) jobs.push(() => { const b = ball({ sub: q, squash: [1, .62, .84], disp: (x, y, z) => 1 + .22 * fbm(x * 1.4 + 3, y * 1.4, z * 1.4, 3) }); SM[q] = geo({ position: [b.p, 3], normal: [normals(b), 3], part: [b.p.flatMap((_, i) => i % 3 ? [] : [cl(.55 + b.p[i + 1], .2, 1), 0, 0, 0]), 4] }, b.i); });
  const cob = [[], [], [], [], [], [], [], [], [], []]; for (let i = 0; i < 4200; i++) { const z = 146 + 118 * rnd(), side = rnd() < .5 ? -1 : 1, u = 1 - rnd() ** 1.6, x = mid(z) + side * u * (wide(z, side) + 1.2), dep = water(x, z) - ground(x, z); if (z > 224 && z < 233.5 || dep > 1 || dep < -.8) continue; const r = .045 + .20 * rnd() ** 3; cob[Math.min(4, (z - 146) / 24 | 0) + (r > .14 ? 5 : 0)].push([[x, ground(x, z) + r * .18, z, r], yawQ(rnd() * 6.28, (rnd() - .5) * .6, (rnd() - .5) * .6), [1, 1, 1, rnd()]]); } cob.forEach((c, i) => put(c, i < 5 ? -1 : -2));

  // the ledge
  const lm = mk('out vec3 P,N;out float k;void main(){P=position;N=normal;k=part.x;gl_Position=proj(P);}', F_LEDGE, { cast: true }); lm.userData.still = true; for (let i = 0; i < 2; i++) { const m = ctx.mesh(ctx.empty(), lm, ORD.SOLID + 1); m.userData.mirror = true; objects.push(m); jobs.push(carve(ledge, i ? [0, -1, 226.4, 17, 6, 235] : [-16.4, -1, 226.4, 0, 6, 235], .11, (g) => { m.geometry = g; cull(ctx, m, i ? 8.5 : -8.2, 2, 231, 10.5); }, { ao: [.2, .6, 1.4] })); }
  // the falling sheets: two, one behind the other
  for (let l = 0; l < 2; l++) { const m = ctx.mesh(ctx.empty(), ctx.mat({ vs: V_FALL, fs: F_FALL, blend: 'mix', side: 'both', uniforms: { layer: { value: l } } }), ORD.WATER + 6 - l); m.userData.mirror = true; objects.push(m);
    jobs.push(() => { const p = [], k = [], I = [], nx = 280, ny = 46, T = Math.sqrt(2 * (HI - LO + .1) / 9.81); for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const x = -13.8 + 28 * i / nx, f = flow(x), t = -.42 + (T + .42) * j / ny, v0 = (.55 + 1.35 * f) * (1 - .28 * l), y = t < 0 ? HI + .02 - .02 * ease(-.3, 0, t) - .05 * l : HI - .0 - 4.905 * t * t - .05 * l, d = t < 0 ? -t * 1.3 : -Math.max(v0 * t, (step(x, y) + .10 - .05 * l) * ease(0, .2, t)); p.push(x + .1 * Math.sin(x * 5) * t, Math.max(y, LO - .1), lip(x) + d); k.push(x, t, f, Math.max(0, y - LO)); if (i < nx && j < ny) { const v = j * (nx + 1) + i; I.push(v, v + nx + 1, v + 1, v + 1, v + nx + 1, v + nx + 2); } }
      m.geometry = geo({ position: [p, 3], k: [k, 4] }, I, m.geometry); cull(ctx, m, 0, 2.6, 229, 15); }); }
  const sp = ctx.mesh(ctx.empty(), ctx.mat({ vs: V_SPRAY, fs: F_SPRAY, blend: 'mix', side: 'both' }), ORD.MIX + 2); objects.push(sp); jobs.push(() => { const a = [], b = []; for (let i = 0; i < MIST + DROPS; i++) { let x, f; do { x = -13 + 26.5 * rnd(); f = flow(x); } while (rnd() > f); const v = .55 + 1.35 * f, foot = lip(x) - v * .77; if (i < MIST) { a.push(x, LO + .1, foot - .4 * rnd(), .5 + .7 * f); b.push(4.5 + 4 * rnd(), rnd(), rnd(), 1); } else if (i & 1) { a.push(x, LO + .1, foot, f); b.push(.75 + .3 * rnd(), rnd(), rnd(), -1); } else { a.push(x, HI, lip(x) - .1, f); b.push(.9, rnd(), rnd(), 0); } }
    const g = new InstancedBufferGeometry(); g.setIndex([0, 1, 2, 2, 1, 3]); g.setAttribute('iA', new InstancedBufferAttribute(new Float32Array(a), 4)); g.setAttribute('iB', new InstancedBufferAttribute(new Float32Array(b), 4)); g.instanceCount = MIST + DROPS; g.boundingSphere = sp.geometry.boundingSphere; sp.geometry = g; cull(ctx, sp, 0, 3, 225, 19); });
  return { objects, jobs, update() {} };
}
