// The Descent, its heart: the snow, the skier's own gear and track, and the powder in the air.
// SNOW. Rings of squares round the viewer, 4 cm fine at his feet and 10 m at the horizon; every ring melts into the next coarser one before it ends, so
//   nothing ever jumps. Heights, slopes, large shadows and openness come from the maps of land.js, wind ripples and grain from two small tiles drawn here,
//   smeared along his way as far as a film camera would smear them (half of a 24th of a second), which also keeps them from flickering.
import { BufferGeometry, BufferAttribute, DataTexture, RGBAFormat, UnsignedByteType, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping } from 'three';
import { ORD } from '../ocean/core.js';
import { createGear } from './gear.js';
import { createPowder } from './powder.js';
import { ground, ride, dist, feet, pathX, when, speed, noise, AIR, CAVE, LAKE, LEN } from './ride.js';

// his track: G = place of his skis (x, y, z) and seconds since the start, M = metres he moves while the shutter is open (x, y, z), w = strength of his spray now
const GLSL_TRACK = /*glsl*/`
uniform vec4 G,M;
float zoneT(float z){return (1.-smoothstep(751.4,752.2,z)*(1.-smoothstep(799.5,800.5,z)))*(1.-smoothstep(1588.,1601.,z))*mix(1.,.12,smoothstep(592.,600.,z)*(1.-smoothstep(727.,733.,z)));}
float trackH(vec2 p){
  vec4 r=road(p.y);float e=(p.x-r.x)/sqrt(1.+r.y*r.y),a=abs(e);if(a>1.5)return 0.;
  float f=smoothstep(G.z+1.0,G.z+.30,p.y)*zoneT(p.y),T=r.z,s=e*(T<0.?-1.:1.),k=1.+.9*smoothstep(806.,801.,p.y)*step(799.,p.y); // s > 0 = inside of the turn
  vec4 nn=noi(vec3(p*.41,.3),1.)-.5;float n=nn.r,m=nn.g+nn.b*.5,h=-.15*k*exp(-pow(a/(.36+.10*sin(p.y*2.3+3.*sin(p.y*.77))*.5),4.));
  h-=(.026+.02*nn.a)*(exp(-sq((e-.17+.02*n)/.07))+exp(-sq((e+.17+.02*m)/.07)));
  h+=(.05+.13*abs(T))*exp(-sq((s+.66+.3*n)/.21))*(1.+1.3*m)+.035*exp(-sq((s-.60)/.13))*(1.+1.5*m);
  return h*f;}
`;

const V_SNOW = GLSL_TRACK + /*glsl*/`uniform vec4 L[12];out vec3 P;out float far;
void main(){
  vec4 l=L[int(position.y+.5)];vec2 i=position.xz;
  // near its edge every ring takes on the shape of the next one
  float e=max(abs(l.x+i.x*l.z-G.x),abs(l.y+i.y*l.z-G.z))/(l.z*HALF),k=smoothstep(.72,.93,e);i-=fract(i*.5)*2.*k;
  vec2 p=l.xy+i*l.z;float h=land(p);if(l.z<.3)h+=trackH(p);
  P=vec3(p.x,h,p.y);far=l.z;gl_Position=proj(P);
}`;
const F_SNOW = GLSL_TRACK + /*glsl*/`in vec3 P;in float far;uniform sampler2D tNN,tNM,tNF,tD;
// a map seen at a slant: one or two looks along the long side a of what the pixel covers (in dots), m = its short side
vec4 two(sampler2D t,vec2 p,vec2 s,vec2 a,float m){float L=length(a),l=log2(max(max(m,L*.45),1e-4));return L<1.2?textureLod(t,p*s,l):(textureLod(t,(p+a*.27)*s,l)+textureLod(t,(p-a*.27)*s,l))*.5;}
void main(){
  vec2 q=vec2(P.x-midX(P.z),P.z),k=which(q);vec3 e=eyeP()-P;float D=length(e);vec3 V=e/D;
  // what one pixel covers of the ground, from the distance and the slant alone, so that it is the same on both sides of an edge between two faces of the film
  float w0=pix(D),nv0=max(abs(dot(normalize(cross(dFdx(P),dFdy(P))),V)),.05);vec2 hd=normalize(e.xz+vec2(1e-5,0)),dx=vec2(hd.y,-hd.x)*w0,dz=hd*w0/nv0;float mz=.273*cos(P.z*.0105)+.2772*cos(P.z*.0231+1.1);
  vec2 u=(q-BF.xy)*BF.w+.5,gz=vec2(dz.x-mz*dz.y,dz.y);vec4 a=vec4(0);
  if(k.x<1.){vec2 sf=1./vec2(BFS),sm=1./vec2(BMS);if(k.y<1.)a=two(tNF,u,sf,gz*BF.w,w0*BF.w);if(k.y>0.)a=mix(a,two(tNM,(q-BM.xy)*BM.w+.5,sm,gz*BM.w,w0*BM.w),k.y);}
  if(k.x>0.){vec2 sn=1./vec2(BNS);a=mix(a,two(tNN,(q-BN.xy)*BN.w+.5,sn,gz*BN.w,w0*BN.w),k.x);}
  float up=1.-smoothstep(520.,860.,P.z),steepn=length(a.xy),px=max(length(dx),length(dz));
  // his track
  vec2 sl=a.xy;float tr=0.;
  if(abs(P.x-road(P.z).x)<2.&&P.z<G.z+1.1){float h=max(.012,px*.7),t0=trackH(P.xz),f=smoothstep(.5,.08,px);vec2 s=vec2(trackH(P.xz+vec2(h,0))-t0,trackH(P.xz+vec2(0,h))-t0)/h;sl+=s*f*.62;tr=t0*f;a.w*=1.+clamp(t0*4.,-.62,.2);}
  // wind ripples and grain, smeared by his speed
  vec2 mo=M.xz*smoothstep(26.,8.,D),w=vec2(-.9128,.4085);
  #define ROT(v) vec2(dot(v,w),dot(v,vec2(w.y,-w.x)))
  vec2 x1=ROT(P.xz),mv=ROT(mo);float ld=log2(sqrt(length(dx)*length(dz))*1024.+1e-6);
  vec4 t1,t2;
  if(dot(mo,mo)>1e-4){vec2 m1=mv*.31,m2=mv.yx*.083;t1=vec4(0);t2=t1;float l1=max(ld-1.69,log2(length(mv)*70.)),l2=max(ld-3.59,log2(length(mv)*19.));for(int i=0;i<4;i++){float j=(float(i)-1.5)*.25;t1+=textureLod(tD,x1*.31+m1*j,min(l1,2.));t2+=textureLod(tD,x1.yx*.083+.37+m2*j,min(l2,2.));}t1=t1*.5-1.;t2=t2*.5-1.;}
  else{t1=textureLod(tD,x1*.31,ld-1.69)*2.-1.;t2=textureLod(tD,x1.yx*.083+.37,ld-3.59)*2.-1.;}
  float pat=smoothstep(.35,.65,noi(vec3(P.xz*.031,.2),0.).r),keep=1.-smoothstep(.0,.03,-tr);
  vec2 ds=(t1.xy*.42*up*pat+t2.yx*.30*mix(.35,1.,up))*keep+(t1.zw*.16+t2.wz*.14)*(1.+3.*smoothstep(.02,.10,abs(tr)));
  sl+=vec2(ds.x*w.x+ds.y*w.y,ds.x*w.y-ds.y*w.x);
  vec3 N=normalize(vec3(-sl.x,1.,-sl.y));
  // rock where it is too steep for snow
  float rk=0.,led=0.;{vec2 sf=1./vec2(BFS);float big=length(textureLod(tNF,u*sf,1.).xy);if(big>.70){vec4 rn=noi(vec3(P.x*.017,P.y*.045,P.z*.017),0.),r2=noid(vec3(P.x,P.y*2.2,P.z),.05,D),r3=noid(P,.35,D);led=r2.r+(r3.r-.5)*.45*smoothstep(700.,150.,D);
    rk=smoothstep(.94,1.04,big+(rn.r-.5)*.55+(r2.g-.5)*.30+(steepn-big)*.35)*smoothstep(12.,30.,abs(q.x))*(1.-up*0.)*smoothstep(.70,.80,big);rk*=1.-.75*smoothstep(.56,.62,led);N=normalize(N+((r2.rgb-.5)*1.3+(r3.rgb-.5)*.7)*rk);}}
  float nl=dot(N,L_SUN),lit=a.z;
  // under the glacier: no sun, and the light of its two mouths
  float cv=smoothstep(597.,599.,P.z)*smoothstep(730.,728.,P.z)*smoothstep(12.,9.,abs(q.x)),cl=mix(1.,.06+.7*exp(-max(P.z-597.,0.)*.09)+.9*exp(-max(730.-P.z,0.)*.06),cv);lit*=1.-cv;
  lit*=shadow(P+vec3(0,.05,0));
  vec3 S=sunAt(P)*lit,wr=vec3(.08,.12,.20)+smoothstep(.0,.06,abs(tr))*vec3(.22,.26,.32),d=max((nl+wr)/(1.+wr),0.),al=mix(vec3(.80,.825,.855),vec3(.235,.215,.205)*(.55+.9*led),rk);wr*=1.-rk;
  vec3 c=al*(S*d+ambient(N)*(.5+.5*sat(a.w*2.))*cl)*.3183;
  c*=1.+.55*clamp(tr*3.,-.55,.1)-(1.-rk)*.35*clamp(dot(ds,vec2(.8,.6)),-.25,.25);
  // old wind crust between fresh snow: large soft patches, so that a slope with the sun behind him is not blank
  {vec4 cr=noi(vec3(P.xz*.045,.6),0.),c2=noi(vec3(P.x*.21,P.z*.12,.3),0.);c*=1.-(1.-rk)*smoothstep(.42,.70,cr.r*.6+c2.g*.4+t2.x*.10)*vec3(.17,.145,.11)*smoothstep(600.,200.,D);}
  // against the light the crust shines
  vec3 H=normalize(L_SUN+V);float nv=max(dot(N,V),.02),fr=pow(1.-max(dot(V,H),0.),5.),nh=max(dot(N,H),0.);
  c+=S*step(0.,nl)*(.25*pow(nh,24.)+1.2*pow(nh,140.)*up*pat*keep)*(.04+.96*fr)*.6;
  // crystals: few and large, fixed to the snow, seen the same by both eyes
  float gl=0.;if(D<140.){float lv=log2(max(D*.012,.02)),f0=fract(lv);for(int j=0;j<2;j++){float cs=exp2(floor(lv)+float(j))*2.2;vec2 cp=P.xz/cs,ci=floor(cp);vec3 r=h31(dot(mod(ci,512.),vec2(1.,512.))+float(j)*7.);
      vec2 o2=cp-ci-.25-.5*r.xy;vec3 fn=normalize(N+(h31(r.z*977.+3.)-.5)*1.3);float s=smoothstep(.982,.996,dot(fn,H))*smoothstep(.10,.03,length(o2));gl+=s*(j==0?1.-f0:f0);}}
  c+=S*gl*2.2*step(0.,nl)*smoothstep(1.5,6.,D);
  o=vec4(haze(c,P),1);
}`;

// two tiles of 1024 dots in one picture, as slopes: rg = wind ripples and flutes (x along the wind), ba = soft grain
function tile(ctx, T, jobs) {
  const N = 1024, h = new Float32Array(N * N * 2), wrap = (n) => { const a = new Float32Array(n * n); for (let i = 0; i < n * n; i++) a[i] = ctx.rnd(); return (x, y, m = n) => { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const I = ((i % m) + m) % m, J = ((j % m) + m) % m, I1 = (I + 1) % m, J1 = (J + 1) % m; return a[J * n + I] * (1 - u) * (1 - v) + a[J * n + I1] * u * (1 - v) + a[J1 * n + I] * (1 - u) * v + a[J1 * n + I1] * u * v; }; };
  const A = wrap(64), B = wrap(256), fb = (x, y, f, o) => { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += a * A(x * f, y * f, f); f *= 2; a *= .5; if (f > 64) break; } return s; };
  for (let r = 0; r < N; r += 32) jobs.push(() => { for (let j = r; j < r + 32; j++) for (let i = 0; i < N; i++) { const x = i / N, y = j / N;
    const w = fb(x, y, 4, 4), p = x * 19 + 3.2 * w + 1.3 * A(x * 8 + 3, y * 8, 8), s = p - Math.floor(p), rip = s < .72 ? Math.pow(s / .72, 1.4) : .5 + .5 * Math.cos((s - .72) / .28 * Math.PI), am = .2 + .8 * Math.min(1, Math.max(0, A(x * 6, y * 6 + 2, 6) * 2 - .45));
    const fl = Math.abs(A(x * 5 + 1.3 * w, y * 32, 32 > 5 ? 32 : 5) * 2 - 1); // long flutes
    h[(j * N + i) * 2] = rip * am * .011 + (1 - fl) * .008 * (1 - am * .6);
    h[(j * N + i) * 2 + 1] = fb(x, y, 8, 4) * .022 + B(x * 128, y * 128, 128) * .0022 + B(x * 256, y * 256, 256) * .0012; } });
  jobs.push(() => { const D = new Uint8Array(N * N * 4), g = N / 3.2, q = (v) => Math.max(0, Math.min(255, Math.round(v * 127.5 + 127.5))); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = (i + 1) % N, b = (i + N - 1) % N, c = (j + 1) % N, d = (j + N - 1) % N, k = (j * N + i) * 4;
    for (let e = 0; e < 2; e++) { const f = e ? 2.2 : 2; D[k + e * 2] = q((h[(j * N + a) * 2 + e] - h[(j * N + b) * 2 + e]) * g * .5 * f); D[k + e * 2 + 1] = q((h[(c * N + i) * 2 + e] - h[(d * N + i) * 2 + e]) * g * .5 * f); } }
    T.image = { data: D, width: N, height: N }; T.needsUpdate = true; });
}

export function create(ctx) {
  ctx.ground = ground; const objects = [], jobs = [], land = ctx.water.land;
  const T = new DataTexture(new Uint8Array(4), 1, 1, RGBAFormat, UnsignedByteType); T.wrapS = T.wrapT = RepeatWrapping; T.minFilter = LinearMipmapLinearFilter; T.magFilter = LinearFilter; T.generateMipmaps = true; tile(ctx, T, jobs);
  const HALF = 84, C = 42, NL = 10, S0 = .06, L = new Float32Array(48), G = new Float32Array(4), M = new Float32Array(4), un = { G: { value: G }, M: { value: M }, L: { value: L }, tD: { value: T } };
  // ---- the rings: 4 x 4 blocks each, the middle ones only in the finest
  const mat = ctx.mat({ vs: V_SNOW, fs: F_SNOW, uniforms: un, side: 'both', defs: '#define HALF ' + HALF + '.' }), blocks = [], IX = {}, index = (w, h) => { const k = w * 1000 + h; if (!IX[k]) { const I = [], v = w + 1; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const a = j * v + i; I.push(a, a + 1, a + v + 1, a, a + v + 1, a + v); } IX[k] = new BufferAttribute(new Uint16Array(I), 1); } return IX[k]; };
  for (let l = 0; l < NL; l++) for (let b = 0; b < 16; b++) {
    const bi = b % 4, bj = b >> 2, inner = bi > 0 && bi < 3 && bj > 0 && bj < 3; if (l && inner) continue;
    const e = l ? [-HALF, 2 - C, 0, C - 2, HALF] : [-HALF, -C, 0, C, HALF], w = e[bi + 1] - e[bi], h = e[bj + 1] - e[bj]; // two rows of overlap with the finer ring, where both are the same surface
    const g = new BufferGeometry(), p = new Float32Array((w + 1) * (h + 1) * 3); let k = 0; for (let j = 0; j <= h; j++) for (let i = 0; i <= w; i++) { p[k++] = i + e[bi]; p[k++] = l; p[k++] = j + e[bj]; }
    g.setAttribute('position', new BufferAttribute(p, 3)); const idx = index(w, h); g.setIndex(idx); const o = ctx.mesh(g, mat, ORD.SOLID + 6), q = { l, x: (bi - 1.5) * C, z: (bj - 1.5) * C, c: [0, 0, 0], r: 0 }; blocks.push(q); objects.push(o);
    o.onBeforeRender = () => { const u = ctx.U.value, x = q.c[0] - u[0], y = q.c[1] - u[1], z = q.c[2] - u[2], X = x * u[4] + y * u[5] + z * u[6], Y = x * u[8] + y * u[9] + z * u[10], Z = x * u[12] + y * u[13] + z * u[14], r = q.r, tx = u[11], ty = u[15], cx = u[16];
      const see = Z > -r && Math.abs(X / tx + Z * cx) < Z + r * Math.sqrt(1 / (tx * tx) + (1 + Math.abs(cx)) ** 2) && Math.abs(Y / ty) < Z + r * Math.sqrt(1 / (ty * ty) + 1); g.setDrawRange(0, see ? idx.count : 0); };
  }
  const gear = createGear(ctx, land); objects.push(...gear.objects); jobs.push(...gear.jobs); const powder = createPowder(ctx, land, { G: un.G, M: un.M }); objects.push(...powder.objects); jobs.push(...powder.jobs);
  const E = [0, 0, 0], E1 = [0, 0, 0]; let t0 = null;
  function update(dt, time) {
    if (t0 === null) t0 = time; const t = Math.min(LEN, Math.max(0, time - t0)); ride(t, E); ride(Math.min(LEN, t + 1 / 48), E1);
    gear.update(t); powder.update(t); G[0] = E[0]; G[1] = feet(t); G[2] = E[2]; G[3] = t; M[0] = E1[0] - E[0]; M[1] = E1[1] - E[1]; M[2] = E1[2] - E[2];
    for (let l = 0; l < NL; l++) { const s = S0 * 2 ** l; L[l * 4] = Math.round(E[0] / (2 * s)) * 2 * s; L[l * 4 + 1] = Math.round(E[2] / (2 * s)) * 2 * s; L[l * 4 + 2] = s; }
    for (const q of blocks) { const k = q.l * 4, s = L[k + 2]; q.c[0] = L[k] + q.x * s; q.c[2] = L[k + 1] + q.z * s; q.c[1] = ground(q.c[0], q.c[2]); q.r = C * s * 1.5 + 1; }
  }
  return { objects, jobs, update, start() { t0 = null; } };
}
