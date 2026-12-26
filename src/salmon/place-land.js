// The Salmon Run: the land. Sea floor, river bed, gravel bars, banks, forest floor and the walls of the fjord up to the snow, one skin from ground() in ride.js,
// fine along the way and coarse far off. Also the patterns of gravel and moss that other parts use (patterns()).
import { WebGLRenderTarget, HalfFloatType, UnsignedByteType, RGBAFormat } from 'three';
import { ORD } from '../ocean/core.js';
import { ground, water, mid, wide, ease } from './ride.js';
import { geo, cullHull, Baker, cl } from './kit.js';

// ---- gravel, 3.2 m of it, and forest floor, 4 m, painted once. *A = colour and height, *B = slope (rg), depth between the stones (b), a number for each stone (a)
const HEAD = /*glsl*/`precision highp float;precision highp int;precision highp sampler3D;out vec4 o;uniform sampler3D tN;uniform sampler2D t;
uvec3 pg(uvec3 v){v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;return v;}
vec3 h3(vec2 i,float n){return vec3(pg(uvec3(ivec2(mod(i,n))+4096,int(n)))&0xffffffu)/16777215.;}
`;
const F_GRAVEL = HEAD + /*glsl*/`
// one layer of rounded stones that lie over each other, n across; share = how many of the places are taken. returns height, distance from the edge, number of the stone
vec3 layer(vec2 p,float n,float share){vec2 q=p*n,i=floor(q),f=q-i;vec3 o=vec3(-1.,0.,0.);
  for(int y=-2;y<3;y++)for(int x=-2;x<3;x++){vec2 g=vec2(x,y);vec3 h=h3(i+g,n),k=h3(i+g+37.,n);if(k.x>share)continue;vec2 d=g+.05+.9*h.xy-f;float an=h.z*6.28;d=mat2(cos(an),sin(an),-sin(an),cos(an))*d;
    float R=.40+.26*k.z;d.y*=1.25+.45*h.x;d.x+=.18*d.y*d.y/R*(h.y-.5);float l=pow(pow(abs(d.x)/R,2.3)+pow(abs(d.y)/R,2.3),.4348);if(l>=1.)continue;float z=(pow(1.-l*l,.42)*R*(.62+.3*k.y)+(k.y-.5)*.30)/n;if(z>o.x)o=vec3(z,1.-l,k.y);}
  return o;}
void main(){
  vec2 p=gl_FragCoord.xy/1536.;vec4 z=textureLod(tN,vec3(p*2.,.3),0.),w=textureLod(tN,vec3(p*6.,.7),0.),f=textureLod(tN,vec3(p*19.,.1),0.);vec2 q=p+(w.rb-.5)*.006;
  float H=-.02+.012*(f.r-.5),id=0.,e=1.,sz=0.;vec3 l;
  l=layer(q,64.,.9);if(l.x>H+.0){H=max(l.x,0.);id=l.z;e=l.y;sz=.1;}
  l=layer(q+.31,31.,.62);l.x+=.004;if(l.x>H){H=l.x;id=l.z;e=l.y;sz=.3;}
  l=layer(q+.13,16.,.55*smoothstep(.35,.6,z.r)+.12);l.x+=.010;if(l.x>H){H=l.x;id=l.z;e=l.y;sz=.6;}
  l=layer(q+.57,8.,.42*smoothstep(.4,.62,z.b)+.04);l.x+=.018;if(l.x>H){H=l.x;id=l.z;e=l.y;sz=1.;}
  float s=fract(id*7.31),u=fract(id*13.7);
  vec3 c=mix(vec3(.15,.150,.148),vec3(.36,.345,.32),s*s);c=mix(c,vec3(.27,.21,.145),step(.30,u)*step(u,.46));c=mix(c,vec3(.10,.105,.115),step(.72,u));c=mix(c,vec3(.33,.24,.17),step(.90,u));c=mix(c,vec3(.55,.54,.50),step(.965,u));c=mix(c,vec3(.20,.235,.20),step(.55,u)*step(u,.66));
  c*=.72+.5*f.r+.25*(w.a-.5);if(sz<.05)c=vec3(.20,.18,.15)*(.7+.6*f.b);
  c*=mix(.60,1.,smoothstep(0.,.22,e));o=vec4(c,H*3.2);}`; // height in metres
const F_MOSS = HEAD + /*glsl*/`
void main(){
  vec2 p=gl_FragCoord.xy/1024.;vec4 a=textureLod(tN,vec3(p*2.,.35),0.),b=textureLod(tN,vec3(p*5.+.1*a.rg,.15),0.),c=textureLod(tN,vec3(p*14.,.65),0.),d=textureLod(tN,vec3(p*41.,.85),0.),e=textureLod(tN,vec3(p*vec2(9.,61.)+.4*a.rb,.25),0.);
  float cu=smoothstep(.25,.75,b.g),h=.05*a.r+.045*cu+.014*c.g+.007*d.r;
  vec3 m=mix(vec3(.045,.075,.014),vec3(.135,.17,.030),smoothstep(.3,.8,c.r*.5+d.r*.5))*(.6+.6*cu),l=mix(vec3(.075,.045,.022),vec3(.20,.115,.05),e.r);l=mix(l,vec3(.30,.19,.07),step(.77,d.b)*step(.5,c.b));
  float k=smoothstep(.42,.58,a.r*.55+b.b*.45);o=vec4(mix(m,l*(.6+.5*e.r),k),h*(1.-.4*k));}`;
const F_SLOPE = HEAD + /*glsl*/`uniform vec4 S; // size of the picture, metres across
float g(ivec2 d){return texelFetch(t,(ivec2(gl_FragCoord.xy)+d+ivec2(S.x))%int(S.x),0).a;}
void main(){float m=2.*S.y/S.x,h=g(ivec2(0));float x=(g(ivec2(1,0))-g(ivec2(-1,0)))/m,y=(g(ivec2(0,1))-g(ivec2(0,-1)))/m,k=0.;
  for(int i=0;i<16;i++){float a=float(i)*2.4,r=S.x*.0030*(1.+float(i)*.45);k+=clamp((g(ivec2(vec2(cos(a),sin(a))*r))-h)/(r*S.y/S.x),0.,1.);}
  o=vec4(x,y,1.-k/16.*.95,h);}`;
export function patterns(ctx) {
  if (ctx.riverPatterns) return ctx.riverPatterns; const B = new Baker(ctx), o = { mip: true, linear: true, wrap: 2 };
  const T = { gA: B.target(1536, 1536, RGBAFormat, HalfFloatType, o), gB: B.target(1536, 1536, RGBAFormat, HalfFloatType, o), mA: B.target(1024, 1024, RGBAFormat, HalfFloatType, o), mB: B.target(1024, 1024, RGBAFormat, HalfFloatType, o) }, jobs = [];
  const one = (fs, u, t) => { const f = () => { for (const x of T[t].textures) x.mipmapsAutoUpdate = true; const m = B.pass(fs, { tN: ctx.tN, ...u }); B.draw(m, T[t]); m.dispose(); }; f.heavy = 1; jobs.push(f); };
  one(F_GRAVEL, {}, 'gA'); one(F_SLOPE, { t: { value: T.gA.texture }, S: { value: new Float32Array([1536, 3.2, 0, 0]) } }, 'gB'); one(F_MOSS, {}, 'mA'); one(F_SLOPE, { t: { value: T.mA.texture }, S: { value: new Float32Array([1024, 4, 0, 0]) } }, 'mB');
  return ctx.riverPatterns = { jobs, uniforms: { tGA: { value: T.gA.texture }, tGB: { value: T.gB.texture }, tMA: { value: T.mA.texture }, tMB: { value: T.mB.texture } } };
}
export const GLSL_PAT = /*glsl*/`uniform sampler2D tGA,tGB,tMA,tMB;
float lodT(float d,float across,float size){return log2(max(pix(d)*size/across,1e-4))+.2;}
// colour + height and slope of a pattern laid over the ground, twice in two directions so that no repeat shows
void pat(sampler2D A,sampler2D B,vec2 q,float m,float size,float d,float gz,out vec4 a,out vec4 b){
  float l=lodT(d,m,size)+gz;vec2 u=q/m,w=vec2(q.x*.8-q.y*.6,q.x*.6+q.y*.8)/m*.83+.37;vec4 a1=textureLod(A,u,l),a2=textureLod(A,w,l),b1=textureLod(B,u,l),b2=textureLod(B,w,l);
  float n=textureLod(tN,vec3(q*.043,.5),0.).r,k=smoothstep(-.03,.03,(n-.5)*.35+a2.a-a1.a);
  b2.xy=vec2(b2.x*.8+b2.y*.6,-b2.x*.6+b2.y*.8);a=mix(a1,a2,k);b=mix(b1,b2,k);}
`;

const V_LAND = /*glsl*/`in vec4 k;out vec3 P,N;out vec4 q;void main(){P=position;N=normal;q=k;gl_Position=proj(P);}`;
const F_LAND = GLSL_PAT + /*glsl*/`in vec3 P,N;in vec4 q; // q = metres from the water's edge, height over the water, how much it is wall, hollow (0) or crest (1)
void main(){
  if(unseen(P)&&!(MIRROR>.5&&P.y<eyeP().y))discard; // in the mirror the bank goes on below the edge of the water, else the bright sky would shine through there
  vec3 n=normalize(N),V=eyeP()-P;float D=length(V);V/=D;float dp=level(P.xz)-P.y,gz=log2(1./max(dot(n,V),.18))*.5;
  vec3 al;float gl=.1,ao=1.;vec4 z=noid(P.zxy*vec3(1,1,1),.031,D),z2=noid(P,.23,D);
  if(q.z<.995){
    vec4 a,b;float bed=smoothstep(1.6,.2,q.x+(z.r-.5)*3.),sea=smoothstep(130.,100.,P.z);
    vec4 ga,gb,ma,mb;if(bed>.003){pat(tGA,tGB,P.xz,3.2,1536.,D,gz,ga,gb);}if(bed<.997){pat(tMA,tMB,P.xz,4.,1024.,D,gz,ma,mb);}
    // the bed: darker and greener where it never falls dry, brown film on the stones; on the bars pale, with sand between
    float dry=smoothstep(-.02,.22,-dp);vec3 g=ga.rgb;g*=mix(vec3(1.02,.96,.78)*1.05,vec3(1.12,1.08,1.),dry);g=mix(g,vec3(.135,.120,.050)*(.5+ga.a*6.),(1.-dry)*.40*smoothstep(.42,.7,z.r*.6+z2.r*.4));
    g=mix(g,g*vec3(.62,.80,.60),sea);g=mix(g,vec3(.23,.10,.13)*(.6+.8*z2.g),sea*.75*smoothstep(.55,.64,z2.r*.5+z.b*.5)); // crusts of pink algae in the sea
    float k=smoothstep(-.06,.06,(bed-.5)*.5+ga.a*.8-ma.a*.8);if(bed>.997)k=1.;if(bed<.003)k=0.;
    a=mix(ma,vec4(g,ga.a),k);b=mix(mb,gb,k);al=a.rgb;ao=b.b*mix(.75,1.,q.w);gl=mix(.10,.16,k);
    n=normalize(n-vec3(b.x,0.,b.y)*mix(1.1,1.,k)*(1.-.5*sea));
  }
  if(q.z>.005){
    // the walls: forest, broken by grey cliffs with dark streaks of water; above it bare rock and the first snow
    vec4 w=noid(P,.0061,D),r=noid(P*vec3(1,.35,1),.019,D),s=noid(P*vec3(1,.06,1),.045,D),c=noid(P,.085,D);float st=1.-n.y;vec3 n1=normalize(N);
    float high=smoothstep(560.,860.,P.y+260.*(w.r-.5)),cliff=smoothstep(.58,.80,st+.42*(r.r-.5)+.25*(w.b-.5)+.28*high);
    vec3 tree=mix(vec3(.014,.024,.014),vec3(.040,.050,.022),c.g*c.g)*(.7+.6*w.r);tree=mix(tree,vec3(.21,.13,.035),.6*smoothstep(.62,.72,r.b*.6+w.r*.4)*smoothstep(260.,40.,P.y));
    vec3 rock=mix(vec3(.13,.135,.14),vec3(.30,.29,.28),r.r*.6+s.r*.4)*(.65+.6*c.r);rock=mix(rock,vec3(.045,.05,.05),smoothstep(.55,.70,s.b)*.75);rock=mix(rock,vec3(.10,.12,.055),smoothstep(.5,.7,c.b)*.5*(1.-high));
    vec3 wal=mix(mix(tree,vec3(.085,.095,.045),high*.8),rock,cliff);vec3 g=vec3(c.r-.5,c.b-.5,r.b-.5);n1=normalize(n1+g*mix(1.5,.9,cliff));
    float sn=smoothstep(690.,900.,P.y+330.*(w.g-.5)+120.*(r.r-.5))*smoothstep(.62,.40,st+.25*(r.g-.5));wal=mix(wal,vec3(.80,.84,.90),sn);n1=normalize(mix(n1,normalize(N+g*.25),sn));
    float ao1=mix(.45+.75*c.g,1.,max(cliff,sn))*mix(.6,1.1,q.w);al=mix(al,wal,q.z);n=normalize(mix(n,n1,q.z));ao=mix(ao,ao1,q.z);gl=mix(gl,.12,q.z);gWrap=.15*q.z;
  }
  gAO=clamp(ao,0.,1.);gRim=mix(.6,.15,q.z);if(P.y>90.)gShadow=0.;
  o=vec4(shade(al,P,n,V,gl,0.,vec3(0)),1);}`;

export function create(ctx) {
  const pt = patterns(ctx), objects = [], jobs = [...pt.jobs];
  const mat = ctx.mat({ vs: V_LAND, fs: F_LAND, uniforms: pt.uniforms, cast: true, side: 'front' }); mat.userData.still = true;
  // rows across the valley: half a metre apart along the river, further and further apart beyond
  const Z = []; for (let z = -44; z < 128; z += 3) Z.push(z); for (let z = 128; z < 148; z += 1) Z.push(z); for (let z = 148; z < 264; z += (z > 226 && z < 233 ? .25 : .5)) Z.push(z); for (let z = 264; z < 310; z += 1) Z.push(z); { let d = 1.6, z = 310; while (z < 6500) { Z.push(z); z += d; d = Math.min(d * 1.07, 160); } d = 3.4; z = -44; while (z > -6500) { z -= d; Z.unshift(z); d = Math.min(d * 1.07, 160); } }
  const IN = []; for (let i = -15; i <= 15; i++) IN.push(Math.sin(i / 15 * Math.PI / 2) * .999); const OUT = [0]; { let s = 0, d = .28; while (s < 3600) { s += d; OUT.push(s); d = Math.min(Math.max(d * 1.115, s * .05), 120); } }
  const cols = [...OUT.slice().reverse().map((s) => [-1, s]), ...IN.slice(1, -1).map((u) => [0, u]), ...OUT.map((s) => [1, s])], nc = cols.length;
  const chunk = (r0, r1, order) => {
    const m = ctx.mesh(ctx.empty(), mat, order); m.userData.mirror = true; objects.push(m);
    jobs.push(() => {
      const p = [], n = [], k = [], I = [], hull = []; for (let r = r0; r <= r1; r++) { const z = Z[r], c = mid(z), wl = wide(z, -1), wr = wide(z, 1);
        for (let i = 0; i < nc; i++) { const [sd, s] = cols[i], x = c + (sd < 0 ? -wl - s : sd > 0 ? wr + s : s > 0 ? s * wr : s * wl), far = Math.max(sd ? s : 0, Math.abs(z - 200) - 110), e = Math.max(.12, far * .03), h = ground(x, z), a = ground(x + e, z) - h, b = ground(x, z + e) - h, l = Math.hypot(a, e, b); let y = h; const q = sd ? s : -1, wat = water(x, z);
          if (!sd && z > -58 && z < 40 && Math.abs(x) < 52) y -= 3; // here the reef has a finer skin of its own
          const w = z < 130 ? ease(14, 60, q) : ease(64, 120, q); let cur = .5; if (w > 0) { const g = Math.max(12, q * .12); cur = cl(.5 + (h * 4 - ground(x + g, z) - ground(x - g, z) - ground(x, z + g) - ground(x, z - g)) / g * .35, 0, 1); }
          p.push(x, y, z); n.push(-a / l, e / l, -b / l); k.push(sd ? s : -Math.min((1 - Math.abs(s)) * (s > 0 ? wr : wl), 60), h - wat, w, w > 0 ? cur : 1);
          if (r < r1 && i < nc - 1) { const v = (r - r0) * nc + i; I.push(v, v + nc, v + 1, v + 1, v + nc, v + nc + 1); } if ((r == r0 || r == r1) && (i % 9 == 0 || i == nc - 1)) hull.push(x, y - 60, z, x, y + 120, z); } }
      m.geometry = geo({ position: [p, 3], normal: [n, 3], k: [k, 4] }, I, m.geometry); cullHull(ctx, m, hull);
    });
  };
  const step = 26; for (let r = 0; r < Z.length - 1; r += step) { const z = Z[r]; chunk(r, Math.min(r + step, Z.length - 1), ORD.SOLID + 3 + Math.min(3, Math.abs(z - 200) / 500)); }
  // the reef under the kelp
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const m = ctx.mesh(ctx.empty(), mat, ORD.SOLID + 2), x0 = -54 + i * 27, z0 = -60 + j * 26, h = .36; objects.push(m); jobs.push(() => { const p = [], n = [], k = [], I = [], X = 75, Zn = 73; for (let b = 0; b <= Zn; b++) for (let a = 0; a <= X; a++) { const x = x0 + a * h, z = z0 + b * h, y = ground(x, z), u = ground(x + .2, z) - y, v = ground(x, z + .2) - y, l = Math.hypot(u, .2, v), edge = Math.min(1, Math.min(Math.abs(x + 54), Math.abs(54 - x), Math.abs(z + 60), Math.abs(44 - z)) / 3); p.push(x, y - (1 - edge) * 3.2, z); n.push(-u / l, .2 / l, -v / l); k.push(-60, -10, 0, 1); if (a < X && b < Zn) { const o = b * (X + 1) + a; I.push(o, o + X + 1, o + 1, o + 1, o + X + 1, o + X + 2); } }
    m.geometry = geo({ position: [p, 3], normal: [n, 3], k: [k, 4] }, I, m.geometry); cullHull(ctx, m, [x0, -14, z0, x0 + 27, -14, z0, x0, -14, z0 + 27, x0 + 27, -14, z0 + 27, x0, -5, z0, x0 + 27, -5, z0, x0, -5, z0 + 27, x0 + 27, -5, z0 + 27]); }); }
  return { objects, jobs };
}
