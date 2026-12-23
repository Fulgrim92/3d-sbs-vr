// Example module, dev only: a school of yellow-tailed blue fusiliers over rippled sand. Shows the whole contract; copy the parts you need.
import { ORD, Movers, Hash } from '../core.js';
import { loft, fin, ball, mirror, merge, ground, n } from '../mesh.js';

// one table of numbers per species
const FUS = {
  L: .28,          // total length, m (estimate for a grown Caesio teres seen on a reef)
  U: .45,          // cruising speed, m/s = 1.6 body lengths a second (estimate)
  St: .31,         // Strouhal number of Pacific jack mackerel, a similar open-water perciform (table in Eloy 2012, arXiv 1102.0223)
  sweep: .2,       // tail tip travel side to side / L (steady carangiform swimmers: 2 x .1, Videler and Hess 1984 via arXiv 1604.01065)
  wave: 1.0,       // body wavelength / L (same source)
  turn: 2.2, acc: .9, bank: .28, ease: .18
}; // tail beat follows: f = St U / (sweep L) = 2.5 Hz

function fish(k) {
  const L = FUS.L, z = (s) => (.5 - s) * L;
  const body = loft({ len: L, to: .86, id: 0, seg: [n(34, k), n(18, k, 6)], nose: .05, tail: .05, crowd: .15, keys: [
    // s, half width, back, belly, squareness, height of the widest point (all x L)
    [0, .010, .008, -.012, 2, .5], [.05, .030, .040, -.036, 2, .5], [.14, .052, .082, -.080, 2.1, .5], [.28, .062, .112, -.112, 2.1, .52], [.42, .058, .112, -.114, 2, .52],
    [.58, .042, .084, -.088, 2, .52], [.70, .024, .048, -.050, 2, .5], [.78, .013, .027, -.028, 2, .5], [.86, .007, .030, -.030, 2, .5]].map((r) => [r[0], r[1] * L, r[2] * L, r[3] * L, r[4], r[5]]),
    disp: (s, a) => -.0016 * Math.exp(-(((s - .215 - .02 * Math.cos(a * 2)) / .006) ** 2)) * Math.max(0, Math.cos(a) ** 2) }); // edge of the gill cover
  const P = [body];
  const up = .108 * L, seg = [n(9, k, 2), n(6, k, 2)];
  // forked tail: two lobes. Edges run from base to tip as [x, y, z]
  for (const m of [1, -1]) P.push(fin({ id: 1, len: L, thick: .0022, seg, flex: 1, lead: [[0, m * .012 * L, z(.83)], [0, m * .055 * L, z(.89)], [0, m * .118 * L, z(.96)], [0, m * .165 * L, z(1.0)]], trail: [[0, m * -.004 * L, z(.875)], [0, m * .035 * L, z(.915)], [0, m * .092 * L, z(.965)], [0, m * .160 * L, z(1.004)]] }));
  P.push(fin({ id: 2, len: L, thick: .0016, seg, flex: .7, lead: [[0, .085 * L, z(.30)], [0, up + .022 * L, z(.33)], [0, up + .050 * L, z(.37)]], trail: [[0, .046 * L, z(.70)], [0, .078 * L, z(.69)], [0, .080 * L, z(.70)]] })); // back fin
  P.push(fin({ id: 2, len: L, thick: .0016, seg, flex: .7, lead: [[0, -.075 * L, z(.55)], [0, -.108 * L, z(.575)], [0, -.128 * L, z(.60)]], trail: [[0, -.046 * L, z(.71)], [0, -.064 * L, z(.715)], [0, -.076 * L, z(.725)]] })); // anal fin
  if (k > .4) {
    const pec = fin({ id: 3, len: L, at: .26, thick: .0012, seg, flex: 1, lead: [[.054 * L, -.018 * L, z(.245)], [.095 * L, -.028 * L, z(.31)], [.112 * L, -.050 * L, z(.40)]], trail: [[.053 * L, -.048 * L, z(.262)], [.078 * L, -.060 * L, z(.33)], [.108 * L, -.056 * L, z(.405)]] }); P.push(pec, mirror(pec));
    const eye = ball({ r: .019 * L, sub: k > .8 ? 2 : 1, id: 4, at: [.034 * L, .018 * L, z(.088)], squash: [.55, 1, 1], s: .088 }); P.push(eye, mirror(eye));
  }
  return merge(P);
}

const VS = /*glsl*/`out vec3 P,N,M;out vec4 q;flat out vec4 t;
void main(){
  vec3 p=position,n=normal;q=part;M=p;t=iD;
  // breast fins: held close at speed, sculling when the tail rests
  if(partId(part)==3){float s=sign(p.x);hinge(p,n,vec3(s*.0150,-.008,.066),nrm(vec3(0.,1.,.25)),s*(.10+.16*sin(uTime*7.+iD.w*30.)*(1.2-iC.y)));}
  swimSide(p,n,part,.28,iC,SUBCAR,1.,.2);
  P=toWorld(p);N=qrot(iB,n);gl_Position=proj(P);
}`;
const FS = /*glsl*/`in vec3 P,N,M;in vec4 q;flat in vec4 t;
void main(){
  vec3 V=nrm(eyeP()-P),n=nrm(N);int id=partId(q);float s=q.x,D=distance(P,uC.xyz);vec3 c;float g=.75,tl=.12;gMir=0.;
  if(id==4){ // eye: black pupil, gold ring
    float r=length(M.yz-vec2(.018*.28,(.5-.088)*.28))/(.019*.28);c=mix(vec3(.004),vec3(.75,.62,.30),smoothstep(.50,.58,r));g=1.;gMir=.2*smoothstep(.5,.6,r);
  }else{
    float y=M.y/.28,edge=.028-.26*(s-.45)+.004*sin(s*40.);vec4 z=noid(M+t.w,9.,D);
    vec3 blue=mix(vec3(.035,.17,.62),vec3(.07,.40,.80),z.r),gold=vec3(.95,.62,.05),belly=vec3(.62,.60,.66);
    float back=smoothstep(-.02,.02,y-max(edge,-.01)-(z.b-.5)*.02);
    c=mix(blue,belly,smoothstep(-.02,-.085,y));c=mix(c,gold,back*smoothstep(.22,.42,s));c=mix(c,gold,smoothstep(.72,.80,s));
    c=mix(c,blue*.7,smoothstep(.05,.0,s)*.6);
    // scales: rows of small overlapping plates that catch the light one after another
    if(id==0){float a=pix(D)*260.;vec2 u=vec2(s*78.,(y+.2)*62.);u.x+=.5*mod(floor(u.y),2.);vec2 f=fract(u)-.5;float e=length(f+vec2(.18,0))*1.6,k=(1.-smoothstep(.1,.5,a))*smoothstep(.12,.2,s);
      c*=1.+k*(.30*smoothstep(.85,.35,e)-.16);n=nrm(n+k*.20*vec3(0,f.y,f.x));gMir=.22*(1.-back);c=mix(c,vec3(.25,.75,1.)*c*1.8,k*.35*h11(dot(floor(u),vec2(1.,57.))));}
    else{ // fins: rays and thin skin between them
      float r=.5+.5*sin(q.y*(id==1?70.:90.)*(1.-.35*q.w));r=mix(r,.5,smoothstep(.15,.6,pix(D)*350.));c=(id==3?vec3(.75,.70,.72):c)*(.75+.5*r);tl=.75;g=.35;if(id==1)c=mix(c,vec3(.015,.012,.03),smoothstep(.93,.99,q.w));}
  }
  c*=t.rgb;o=vec4(shade(c,P,n,V,g,tl,vec3(0)),1);
}`;
const SAND_V = /*glsl*/`out vec3 P,N;void main(){P=position;N=normal;gl_Position=proj(P);}`;
const SAND_F = /*glsl*/`in vec3 P,N;void main(){float D=distance(P,uC.xyz);vec4 a=noid(P,.35,D),b=noid(P+3.,5.,D);
  float w=P.x*1.1+P.z*.35+(a.r-.5)*1.1,r=sin(w*22.),f=1.-smoothstep(.02,.12,pix(D)*10.);
  vec3 n=nrm(N+vec3(.9,0,.3)*cos(w*22.)*.22*f+(b.rbr-.5)*.25*f);
  o=vec4(shade(mix(vec3(.58,.52,.40),vec3(.74,.70,.60),a.b)*(.86+.18*r*f)*(.85+.3*b.r),P,n,nrm(eyeP()-P),.15,0.,vec3(0)),1);}`;

export function create(ctx) {
  const N = 90, floor = (x, z) => -2.2 + .22 * Math.sin(x * .43 + 1) * Math.cos(z * .37) + .1 * Math.sin(x * 1.1 + z * .8);
  const objects = [], jobs = [], sunny = ctx.dive != 1;
  if (sunny) {
    ctx.ground = floor; const sand = ctx.mesh(ctx.empty(), ctx.mat({ vs: SAND_V, fs: SAND_F }), ORD.SOLID + 1); objects.push(sand);
    jobs.push(() => { sand.geometry = merge([ground({ h: floor, r1: 60, rings: 54, spokes: 90 })]); });
  }
  const swarm = ctx.swarm({ n: N, radius: FUS.L * .6, dist: [1.4, 4.5], cap: [14, 40], mat: ctx.mat({ vs: VS, fs: FS, swarm: true }) }), geos = [];
  objects.push(...swarm.objects);
  for (const k of [1, .5, .25]) jobs.push(() => { geos.push(fish(k)); if (geos.length == 3) swarm.setGeo(geos); });
  const m = new Movers(ctx, N, FUS, swarm), hash = new Hash(N, 1.1), focus = new Float32Array(3);
  for (let i = 0; i < N; i++) {
    m.place(i, ctx.range(-1.6, 1.6), ctx.range(-.8, .7), 3.6 + ctx.range(-1, 1), 1, 0, .2, ctx.range(.8, 1.12));
    const v = ctx.range(.85, 1.1); swarm.D[i * 4] = v; swarm.D[i * 4 + 1] = v; swarm.D[i * 4 + 2] = v * ctx.range(.95, 1.08);
  }
  return { objects, jobs, dive: 0, focus, setQuality() {},
    update(dt, time, cam) {
      if (ctx.dive > 1) ctx.water.light(0, Math.sin(time * .5) * 1.5, -1.6, 3.5, 2.5, .1, .7, 1.8); // a small glowing thing, dark dives only
      hash.build(m.A, N);
      // the school as a whole circles the viewer about 3.6 m away
      const a = time * .12 + .25, tx = Math.sin(a) * 3.6, tz = Math.cos(a) * 3.6, ty = -.2 + .35 * Math.sin(time * .17);
      for (let i = 0; i < N; i++) {
        m.clear(i); hash.flock(m, i, .30, .60, 1.05, 1.1, .8, .35); m.wander(i, time, .16); m.seek(i, tx, ty, tz, .55, 2); m.avoidWorld(i, cam, .35, .9);
        m.goal[i] = FUS.U * (.9 + .25 * Math.sin(time * .4 + m.sd[i])); m.step(i, dt);
      }
      focus[0] = m.A[0]; focus[1] = m.A[1]; focus[2] = m.A[2];
      swarm.commit(cam);
    } };
}
