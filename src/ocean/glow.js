// The glowing, soft-bodied animals of the midnight zone (dive 2), and a dumbo octopus that also lives at the vents (dive 3).
//
// create(ctx) follows the contract in core.js. In dive 2 it makes: three Atolla, six glass medusae, one giant phantom medusa,
// two siphonophores 16 m long (one winds upright loops round the viewer's way, a gate he swims through; one far ahead), comb jellies, a salp chain, a group of firefly squid with two glass squid, an anglerfish and a dumbo octopus.
// It uses the shared small lamps 0 (siphonophore), 1 (the anglerfish's lure) and 2 (whoever is flashing); lamp 3 is left free.
// CUES lights up chosen animals at fixed seconds of the visit, COURSE leads some of them to where the captions want them. The big lamp dims after the opening.
//
// HOW SOFT BODIES WORK. The CPU keeps one small float texture tR (32 x 32 texels). Rows hold bell profiles (radius, height, slope at
// 24 places from the crown to the edge, bent without stretching) and ropes (24 points that hang on by their distance only and are
// otherwise held by the water; w = how wide the bell was when that point's news left it, a chain of delays). The vertex shaders
// hang every tentacle, arm and zooid on these.
// SEE-THROUGH BODIES. Each animal is one closed piece of geometry whose triangles are listed far wall, organs, near wall. The far and
// near wall are the same triangles; the fragment shader keeps the half that belongs. Instances are sorted far to near on the CPU from
// the point between the eyes, so both eyes always blend in the same order.
import { InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, DynamicDrawUsage, DataTexture, RGBAFormat, FloatType, NearestFilter, Mesh, Sphere } from 'three';
import { ORD, Movers, fix, inView } from './core.js';
import { loft, fin, tube, ball, mirror, merge, path, sheet } from './mesh.js';

// ---- numbers. "estimate" = no source found, chosen by eye
const JEL = {
  tc: .63, tr: 3,        // Aurelia: contraction .63 s, refilling 3 times as long (Herschlag and Miller 2010, arXiv 1010.3357, after Dabiri)
  D0: .10,               // the bell those times are used for, m (estimate); larger medusae pulse more slowly (McHenry and Jed 2003, abstract): time grows with sqrt(D), estimate
  step: .8,              // bell widths travelled per pulse: Aurelia moves about one (same arXiv paper); .8 for these slower animals
  coast: .32,            // share of that won back while the bell refills, from the ring of water rolling up under it (Gemmell et al. 2013, PNAS, PMC3816424)
  // kind: D bell width, flat slope of the edge at rest and how it is reached, len longest rope (m), turn rad/s
  atolla: { D: .15, a: 1.42, p: 1.15, len: .95, turn: .35 }, // sizes estimate
  glass: { D: .34, a: 1.62, p: 1.45, len: 1.35, turn: .25 },
  giant: { D: 1.05, a: 1.85, p: 1.75, len: 5.6, turn: .10 }  // giant phantom jelly: bell over 1 m, arms can pass 10 m (MBARI, search summary)
};
const LIGHT = {
  ring: .60,             // Atolla: the first waves of light run at up to 60 cm/s, later ones slower (Herring and Widder 2004, abstract)
  slow: .82,             // each later wave (estimate)
  // emission maxima of 100 jellies lie between 440 and 506 nm (Haddock and Case 1999); in linear screen colour:
  blue: '.030,.330,1.', aqua: '.020,.62,.78', red: '1.,.055,.030' // red: the fluorescent lures of Erenna (Haddock et al. 2005), rare
};
const SIPH = { L: 16, U: .11, gap: .16, necto: 24, T: 1.25, // 40 to 50 m are reported for the largest; speed, spacing and beat are estimates. Jet to refill time 1 : 1 (Sutherland et al. 2019)
  wave: 1.1 };           // light along the stem, m/s (estimate)
const COMB = { L: .12, hz: 3.4, lag: .132, U: .035, turn: .5 }; // phase lag 13.2 % of a beat from plate to plate (Bolinopsis, PLOS Comput Biol 2023, PMC10697607). Tiny ones beat at up to 34 Hz; large ones slower (estimate)
const SQUID = { L: .06, U: .13, hz: .9, turn: 1.3 };    // Watasenia mantle 6 cm; jets .6 to 1.3 a second as in Loligo pealei (J. Exp. Biol. 208, 1125, 2005, search summary)
const ANGLER = { L: .16, U: .035, St: .3, sweep: .22, turn: .5, acc: .1, bank: .3, ease: .6, pitchMax: .5 }; // adult female; they mostly hang still and drift (Luck and Pietsch 2008, search summary). Speed, beat and sweep are estimates
const DUMBO = { L: .27, U: .075, hz: .21, up: .45, turn: .35 }; // 20 to 30 cm long; 7 to 16 fin strokes a minute when cruising, up to 30 at take-off (Cirroteuthis, Golikov et al. 2023). Speed estimate
const SALP = { n: 44, L: .042, U: .10, hz: .7 };        // slow salps pulse .7 times a second and make 5 cm/s, long chains swim in helices at 18 cm/s (MIT salp page; Science Advances 2024, PMC11095445). Zooid size estimate

const NP = 24, W = 32, H = 32, TAU = Math.PI * 2;
const cl = (x, a, b) => (x < a ? a : x > b ? b : x), sm = (a, b, x) => { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const bound = new Sphere();

// ---- instanced animals, drawn far to near. A xyz + scale, Q quaternion, C four free numbers, D tint + seed, X centre + reach used for culling and sorting
class Herd {
  constructor(ctx, n, mat, order) {
    this.n = n; this.A = new Float32Array(n * 4); this.Q = new Float32Array(n * 4); this.C = new Float32Array(n * 4); this.D = new Float32Array(n * 4).fill(1); this.X = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { this.Q[i * 4 + 3] = 1; this.A[i * 4 + 3] = 1; this.D[i * 4 + 3] = ctx.rnd(); }
    this.b = new InstancedInterleavedBuffer(new Float32Array(n * 16), 16); this.b.setUsage(DynamicDrawUsage); this.o = new Int32Array(n); this.d = new Float32Array(n);
    this.mesh = fix(new Mesh(ctx.empty(), mat), order); this.mesh.visible = false; this.ord = order; this.near = 99; this.most = n; this.lo = 0;
  }
  // two models: the full one, and one with about 40 % of its triangles for weak phones
  setGeo(full, low) { this.geo = [this.build(full), this.build(low || full)]; this.mesh.geometry = this.geo[this.lo]; this.ready = true; }
  level(q, least) { this.most = Math.max(Math.min(least, this.n), Math.ceil(this.n * Math.min(1, .35 + .75 * q))); this.lo = q < .5 ? 1 : 0; if (this.ready) this.mesh.geometry = this.geo[this.lo]; }
  build(src) {
    const g = new InstancedBufferGeometry(); g.setIndex(src.index); g.boundingSphere = bound; for (const k in src.attributes) g.setAttribute(k, src.attributes[k]);
    g.setAttribute('iA', new InterleavedBufferAttribute(this.b, 4, 0)); g.setAttribute('iB', new InterleavedBufferAttribute(this.b, 4, 4)); g.setAttribute('iC', new InterleavedBufferAttribute(this.b, 4, 8)); g.setAttribute('iD', new InterleavedBufferAttribute(this.b, 4, 12));
    g.instanceCount = 0; return g;
  }
  commit(cam) {
    if (!this.ready) return;
    const A = this.A, Q = this.Q, C = this.C, D = this.D, X = this.X, O = this.o, dd = this.d, b = this.b.array; let m = 0;
    for (let i = 0; i < this.most; i++) {
      const k = i * 4, x = X[k] - cam[0], y = X[k + 1] - cam[1], z = X[k + 2] - cam[2];
      if (!inView(cam, X[k], X[k + 1], X[k + 2], X[k + 3])) continue;
      const u = A[k] - cam[0], v = A[k + 1] - cam[1], w = A[k + 2] - cam[2], d = dd[i] = u * u + v * v + w * w; let j = m++; while (j > 0 && dd[O[j - 1]] < d) { O[j] = O[j - 1]; j--; } O[j] = i;
    }
    for (let j = 0, o = 0; j < m; j++, o += 16) { const k = O[j] * 4; for (let e = 0; e < 4; e++) { b[o + e] = A[k + e]; b[o + 4 + e] = Q[k + e]; b[o + 8 + e] = C[k + e]; b[o + 12 + e] = D[k + e]; } }
    this.mesh.visible = m > 0; this.mesh.geometry.instanceCount = m; if (m) { this.b.needsUpdate = true; this.near = Math.sqrt(dd[O[m - 1]]); if (this.far) this.mesh.geometry = this.geo[this.lo || this.near > this.far ? 1 : 0], this.mesh.geometry.instanceCount = m; }
    // see-through species are drawn in order of their nearest member
    if (this.ord == ORD.MIX) this.mesh.renderOrder = ORD.MIX + 8 / (1 + this.near * .3);
  }
}

// quaternion that turns +y onto the unit vector h the shortest way, then spins by a about it
function quatY(Q, k, x, y, z, a) {
  let qx = z, qy = 0, qz = -x, qw = 1 + y; if (qw < 1e-4) { qx = 1; qz = 0; qw = 0; }
  const l = 1 / Math.sqrt(qx * qx + qz * qz + qw * qw), s = Math.sin(a * .5), c = Math.cos(a * .5); qx *= l; qz *= l; qw *= l;
  Q[k] = qx * c - qz * s; Q[k + 1] = qw * s; Q[k + 2] = qz * c + qx * s; Q[k + 3] = qw * c;
}

// ---- shared GLSL
const ROPE = /*glsl*/`uniform highp sampler2D tR;
vec4 nod(int r,int i){return texelFetch(tR,ivec2(i&31,r+(i>>5)),0);}
// smooth curve through the points of a rope; x counts points
void rope(int r,float x,int n,out vec4 p,out vec3 t){
  x=clamp(x,0.,float(n)-1.001);int i=int(x);float f=x-float(i);
  vec4 b=nod(r,i),c=nod(r,i+1),a=i>0?nod(r,i-1):2.*b-c,d=i+2<n?nod(r,i+2):2.*c-b;
  vec4 u=.5*(c-a),v=a-2.5*b+2.*c-.5*d,w=.5*(d-a)+1.5*(b-c);
  p=((w*f+v)*f+u)*f+b;t=nrm(((3.*w*f+2.*v)*f+u).xyz);
}
// strip standing for a thin round thread: never thinner than a pixel, fades instead. s = -1..1 across
vec3 thread(vec3 c,vec3 t,float s,float r,out vec3 N,out float a){
  vec3 V=nrm(eyeP()-c),S=nrm(cross(t,V));float m=pix(distance(c,uC.xyz))*.75,R=max(r,m);a=r/R;N=S*(s*smoothstep(.4,3.,r/m));return c+S*(s*R);
}
`;
const SOFT = /*glsl*/`
// light inside a clear body: the lamp, the small lamps and the faint water, wrapped round because tissue scatters it
vec3 inside(vec3 P,vec3 N,vec3 V,float gl,out vec3 sp){
  vec3 L=nrm(W[8].xyz-P),E=lampOn(P);float nh=max(dot(N,nrm(L+V)),0.);
  sp=E*(pow(nh,110.)*2.2+pow(nh,18.)*.10)*gl;
  vec3 c=E*(.38+.62*abs(dot(N,L)))+wUp*(1.+.8*N.y);
  for(int i=0;i<4;i++)if(W[12+i].w>0.){vec4 g=W[12+i];vec3 l=g.xyz-P;float r=length(l)+1e-4;if(r>g.w*2.)continue;vec3 e=W[16+i].rgb*exp(-wC*r)/(1.+r*r*12./(g.w*g.w))*smoothstep(g.w*2.,g.w*.5,r);
    c+=e*(.45+.55*max(dot(N,l/r),0.));sp+=e*pow(max(dot(N,nrm(l/r+V)),0.),60.)*gl;}
  return c;
}
// thin-film colours along the edge
vec3 film(float x){return .55+.45*cos(6.2831853*(vec3(.62,.38,.12)+x));}
// a see-through surface. th = how much it hides when seen square on, em = its own light
vec4 clear(vec3 alb,float th,vec3 em,vec3 P,vec3 N,vec3 V,float gl,float ir){
  float nv=min(abs(dot(N,V)),1.),a=1.-exp(-th/(nv+.10)),fr=(1.-nv)*(1.-nv)*(1.-nv);vec3 sp,c=inside(P,N,V,gl,sp);
  vec3 rim=mix(vec3(.55,.8,1.),film(nv*1.35+P.y*.6),ir)*(c*.55+wUp*2.2)*fr*(.3+.7*gl);
  return vec4(haze(alb*c,P)*a+glow(rim+sp+em,P),a);
}
`;

// ---- medusae. ids: 0 far wall, 1 organs under the bell, 2 mouth arms, 3 tentacles, 4 near wall, 5 stalk
const KIND = ['atolla', 'glass', 'giant'];
const MED_V = /*glsl*/`centroid out vec3 P,N;centroid out vec4 q;centroid out float al;flat out vec4 t,c;flat out int id;
// iC = profile row, rope row, seconds since the alarm, contraction now
vec4 prof(float u){float x=clamp(u,0.,1.)*23.;int i=min(int(x),22),r=int(iC.x);return mix(nod(r,i),nod(r,i+1),x-float(i));}
vec3 fr(float f){return vec3(cos(f),0.,sin(f));}
float lap(float f){float k=.5+.5*cos(f);return 1.-pow(1.-k,3.);}
#if KIND==0
  #define NT 20.
  // a crown, a deep groove round it, twenty thick wedges, and lappets between the tentacles
  float skin(float u,float f){float w=.5+.5*cos(f*NT);return .085*(1.-smoothstep(.30,.50,u))-.012*exp(-sq((u-.52)/.035))+(.020+.030*w)*smoothstep(.53,.61,u)*(1.-smoothstep(.72,.90,u))+.006*(1.-smoothstep(.9,1.,u));}
  float edge(float u,float f){float v=1.-lap(f*NT);return u>.80?.80+(u-.80)*(1.-.62*v):u;}
#elif KIND==1
  #define NT 16.
  float skin(float u,float f){return .060*(1.-u*u)*(1.-.35*u)+.0035*cos(f*NT)*smoothstep(.45,.95,u)+.004;}
  float edge(float u,float f){float v=1.-lap(f*NT);return u>.86?.86+(u-.86)*(1.-.40*v):u;}
#else
  #define NT 20.
  float skin(float u,float f){return .035*(1.-u*u)+.006*cos(f*NT)*smoothstep(.3,.9,u)+.004*cos(f*NT*2.+1.)*smoothstep(.6,1.,u);}
  float edge(float u,float f){float v=1.-lap(f*NT);return u>.90?.90+(u-.90)*(1.-.5*v):u;}
#endif
vec3 bell(float u,float f,float off,out vec3 n){
  float v=edge(u,f);vec4 g=prof(v);vec3 e=fr(f),y=vec3(0,1,0),T=e*cos(g.z)-y*sin(g.z),n0=e*sin(g.z)+y*cos(g.z),B=cross(y,e);
  float h=skin(v,f),d1=(skin(v+.012,f)-h)/(.012*.62),d2=(skin(v,f+.012)-h)/(.012*max(g.x,.03));
  n=nrm(n0-T*d1+B*d2);return e*g.x+y*g.y+n0*(h+off);
}
vec3 wv(float s,float f,float k){return vec3(sin(s*k-uTime*.62+f*3.),sin(s*k*.7-uTime*.47+f*5.),cos(s*k*.9-uTime*.55+f*7.));}
// where a tentacle rooted at angle f is, s metres along (in bell widths of the instance scale)
vec3 tent(float f,float s,float u0){
  vec4 g=prof(u0),p;vec3 d,e=qrot(iB,fr(f)),root=toWorld(fr(f)*g.x+vec3(0,g.y,0)),p0,d0;vec4 a0;
  rope(int(iC.y),s/ROPEL*23.,24,p,d);rope(int(iC.y),0.,24,a0,d0);
  float open=1.+.35*sin(s*5.-uTime*.4+f*2.)*smoothstep(0.,.25,s),R=p.w*iA.w*mix(1.,.55,smoothstep(0.,ROPEL,s));
  vec3 er=nrm(e-d*dot(e,d)),e0=nrm(e-d0*dot(e,d0));
  return p.xyz+er*(R*open)+wv(s,f,WK)*(WA*min(s*2.,1.)*sqrt(s+.02))+(root-(a0.xyz+e0*(a0.w*iA.w)))*exp(-s*14.);
}
#if KIND>0
// a mouth arm: a long frilled curtain. k = which of four, s 0..1 along, v -1..1 across
vec3 arm(float k,float s,float v){
  float f=k*1.5707963+.4,L=ARML,m=s*L;vec4 p;vec3 d,e=qrot(iB,fr(f));
  #if KIND==2
  rope(int(iC.y)+int(k),s*23.,24,p,d);
  float w=mix(.06,.235,smoothstep(-.02,.26,s))*(1.-.82*smoothstep(.5,1.,s))*iA.w,ru=.24;
  #else
  rope(int(iC.y),m/ROPEL*23.,24,p,d);p.xyz+=nrm(e-d*dot(e,d))*(.050+.10*s)*iA.w;
  float w=mix(.05,.125,smoothstep(0.,.25,s))*(1.-.88*smoothstep(.35,1.,s))*iA.w,ru=.55;
  #endif
  vec3 S=nrm(cross(d,e)),O=cross(S,d);float x=m*FRK+k*2.1,g=v*v*sign(v);
  // edges carry more cloth than the middle, so they gather into frills that travel slowly down
  float a=sin(x-uTime*.8+v*1.3)+.30*sin(x*1.9-uTime*1.1+v*2.);
  return p.xyz+S*(w*(v*(1.-.13*a*a))+w*.35*sin(m*2.2-uTime*.35+k))+O*(w*ru*a*v*v+w*.55*(v*v-.35))+wv(m,f,1.7)*.035*s*iA.w*WM;
}
#endif
void main(){
  id=partId(part);t=iD;c=iC;al=1.;q=vec4(position,part.y);vec3 n;
  if(id==0||id==4||id==1){
    P=toWorld(bell(position.x,position.y,position.z,n));
    if(id==1){float e=prof(position.x).z;vec3 r=fr(position.y);n=normal.x*(r*cos(e)-vec3(0,sin(e),0))+normal.y*(r*sin(e)+vec3(0,cos(e),0))+normal.z*cross(vec3(0,1,0),r);}
    N=qrot(iB,n);
  }else if(id==5){P=toWorld(position);N=qrot(iB,normal);}
  else if(id==3){
    float s=position.x*part.w*ROPEL,f=position.y;vec3 a=tent(f,s,U0),b=tent(f,s+.012,U0);
    P=thread(a,nrm(b-a),position.z,TR*(1.-.72*position.x)*(1.+.25*sin(s*160.)*exp(-s*3.)),N,al);q.w=s;
  }
  #if KIND>0
  else{P=arm(position.y,position.x,position.z);vec3 a=arm(position.y,position.x+.006,position.z)-P,b=arm(position.y,position.x,position.z+.04)-P;N=nrm(cross(a,b));q.w=position.x*ARML;}
  #endif
  gl_Position=proj(P);
}`;
const MED_F = /*glsl*/`centroid in vec3 P,N;centroid in vec4 q;centroid in float al;flat in vec4 t,c;flat in int id;
const vec3 BLUE=vec3(${LIGHT.blue}),AQUA=vec3(${LIGHT.aqua});
float line(float x,float w,float px){float h=max(w,px);return exp(-sq(x/h))*w/h;}
// light that was set off age seconds ago at x = 0 and runs at speed v: a bright front with a fading tail
float front(float x,float age,float v,float fade){float d=age-x/v;return d<0.?0.:exp(-d/fade)*smoothstep(0.,.06,d);}
float soft1(float x,float age,float v,float fade){float d=age-x/v;return exp(-max(d,0.)/fade)*smoothstep(-.45,.35,d);} // the same with a soft beginning
vec2 fr2(float f){return vec2(cos(f),sin(f));}
void main(){
  vec3 V=nrm(eyeP()-P),n=nrm(N);float D=distance(P,uC.xyz),age=c.z;
  if(id==0&&dot(n,V)>=0.||id==4&&dot(n,V)<0.)discard;
  n=id==3?nrm(N+V*sqrt(max(1.-dot(N,N),0.))):facing(n,V);float u=q.x,f=q.y;vec3 em=vec3(0),alb;float th,gl=1.,ir=.5;
  #if KIND==0
  // Atolla: crimson velvet, nearly black in blue light
  if(id==0||id==4||id==5){
    float px=pix(D)/(t.a*.0+.15),a=noid(vec3(f*1.3,u*3.,t.w*7.),1.3,D/.6).r;
    float w=sat(.5+.5*cos(f*20.)),groove=exp(-sq((u-.52)/.03));
    alb=mix(vec3(.36,.018,.020),vec3(.62,.060,.030),smoothstep(.2,.9,u))*(.65+.7*a);alb=mix(alb,vec3(.10,.004,.012),groove*.8);
    alb+=vec3(.35,.09,.05)*pow(w,6.)*smoothstep(.55,.65,u)*(1.-smoothstep(.74,.84,u))*.6;
    th=mix(1.25,.22,smoothstep(.76,1.,u));th=mix(th,.62,smoothstep(.48,.0,u)*.6);vec4 gr=noid(vec3(fr2(f)*u*2.,t.w*5.),3.,D/.15);alb*=.75+.5*gr.g;n=nrm(n+(gr.rbr-.5)*.22);gl=.42;ir=.35;
    // burglar alarm: fronts of light race round the ring, each a little slower than the one before
    if(age<9.){float g=0.,R=.075,tt=age;for(int k=0;k<5;k++){float v=${LIGHT.ring.toFixed(2)}*pow(${LIGHT.slow},float(k)),per=6.2831853*R/v*1.6;float x=mod(f+(k==1?3.14159:0.)+float(k)*.7,6.2831853)*R;float d=tt-x/v;if(d>0.&&d<per*1.5)g+=exp(-d/.20)*smoothstep(0.,.05,d);tt-=per;}
      g*=1.-smoothstep(6.,9.,age);
      float cell=pow(sat(.5+.5*cos(f*20.)),1.5),rg=exp(-sq((u-.70)/.10))*(.35+.65*pow(w,2.))+1.3*exp(-sq((u-.90)/.05))*cell;
      em+=mix(BLUE,AQUA,.25)*g*(rg*9.+.25*exp(-u*2.));}
    em+=BLUE*.020*exp(-sq((u-.88)/.06))*(.6+.4*sin(uTime*.7+f*2.+t.w*9.));
  }else{alb=mix(vec3(.62,.045,.03),vec3(.75,.22,.20),u);th=.8*al*(1.-.6*u);gl=.35;float s=q.w;
    if(age<9.)em+=BLUE*.9*front(s,age-.25,.45,.16)*al*exp(-s*1.5);em+=vec3(.20,.012,.006)*.06*al;}
  #elif KIND==1
  if(id==0||id==4){
    // glass bell: sixteen canals that fork towards the edge, warts of stinging cells, a ring at the rim
    float r=.34*.5*max(sin(u*1.45),.03),px=pix(D)*1.2/r,x=(fract(f*16./6.2831853+.5)-.5)*6.2831853/16.;
    float ca=line(x,.022,px)*smoothstep(.12,.3,u),fk=(line(abs(x)-.095*smoothstep(.55,.95,u),.016,px))*smoothstep(.55,.65,u);
    vec2 g=vec2(f*22.,u*26.),ce=floor(g);float h=h11(dot(ce,vec2(17.,131.))+t.w*50.);vec2 o=fract(g)-.5-(vec2(h,fract(h*7.))-.5)*.6;
    float wart=step(.45,h)*smoothstep(.24,.06,length(o))*(1.-smoothstep(.1,.45,pix(D)*22./r))*smoothstep(.04,.2,u);
    float rg=line(u-.965,.014,pix(D)*5.);
    alb=mix(vec3(.30,.46,.72),vec3(.78,.52,.80),smoothstep(.35,1.,u))*t.rgb;th=.050+.16*(ca+fk)+.22*wart+.10*smoothstep(.75,1.,u);
    alb=mix(alb,vec3(.95,.80,.88),sat(ca+fk+wart)*.7);
    float beat=.35+.65*c.w;vec3 gc=mix(BLUE,vec3(.16,.22,1.),.35)*min(t.b,1.2);
    em=gc*(.012+.10*(ca+fk)*beat*(.4+u)+.30*rg*beat+.05*wart+.022*sq(1.-abs(dot(n,V))))*(id==0?.7:1.);
    // startled: rings of light widen from the crown and spill over the edge
    if(age<8.){float g2=front(u*.21,age,.32,.22)+.8*front(u*.21,age-1.3,.28,.22)+.6*front(u*.21,age-2.7,.25,.22);em+=mix(BLUE,AQUA,u)*g2*(.10+1.5*(ca+fk)+1.3*wart+2.2*rg)*1.5;}
    ir=.75;
  }else if(id==1){ // frilled gonads: four horseshoes
    float a=noid(vec3(q.xy*4.,q.w),1.,D).g;alb=mix(vec3(.95,.38,.55),vec3(1.,.66,.30),a)*t.rgb;th=.95;gl=.5;ir=.2;em=vec3(.42,.10,.50)*.050+BLUE*(age<8.?1.2*front(.05,age,.32,.6):0.);
  }else if(id==5){alb=vec3(.85,.55,.70);th=.35;}
  else if(id==2){ // mouth arms: thin lace, denser along the middle and the hem
    float v=q.z,h=pow(abs(v),6.),a=noid(vec3(q.w*3.,v*1.6,q.y*.37),1.5,D).b;
    alb=mix(vec3(.62,.50,.92),vec3(1.,.72,.82),h)*t.rgb;th=(.10+.30*exp(-v*v*14.)+.30*h+.14*a)*(1.-.55*u);
    em=mix(BLUE,vec3(.45,.20,1.),.5)*(.020+.075*h)*(1.-.6*u);if(age<8.)em+=BLUE*1.6*(front(q.w+.21,age,.42,.30)+.7*front(q.w+.21,age-1.3,.36,.30))*(.25+h);ir=.7;gl=.35;
  }else{alb=vec3(.80,.60,.85)*t.rgb;th=.34*al*(1.-.7*u);gl=.4;float s=q.w,be=.5+.5*sin(s*210.);be=mix(be,.5,smoothstep(.002,.006,pix(D)));
    em=mix(BLUE,vec3(.30,.25,1.),.4)*(.02+.10*be)*al*(1.-.7*u);if(age<8.)em+=BLUE*3.*al*(front(s+.21,age,.42,.22)+.8*front(s+.21,age-1.3,.38,.22)+.6*front(s+.21,age-2.7,.34,.22));}
  #else
  // giant phantom: deep crimson (MBARI), translucent like a lampshade; the red is darkest in the folds. bl = its blue light, kept apart so the red tissue does not dim it
  vec3 bl=vec3(0);  vec4 z=noid(vec3(f*1.2,u*2.2,q.w*.6),1.1,D);
  if(id==0||id==4){
    float rib=pow(sat(.5+.5*cos(f*20.)),4.);alb=mix(vec3(.32,.035,.085),vec3(.62,.10,.13),smoothstep(.1,.95,u))*(.7+.6*z.r);alb=mix(alb,vec3(.85,.30,.25),rib*.25*smoothstep(.3,.8,u));
    th=.62+.25*rib*u;em=mix(vec3(.95,.045,.07),vec3(.55,.05,.12),smoothstep(.1,.9,u))*(.6+.8*z.r)*(.040+.40*sq(1.-abs(dot(n,V)))+.16*rib*u);bl=BLUE*.12*line(u-.985,.010,pix(D)*2.);
    if(age<14.)bl+=mix(BLUE,vec3(.25,.25,1.),.5)*(soft1(u*.65,age,.40,.5)+.7*soft1(u*.65,age-3.,.34,.5))*(.05+.35*rib);ir=.45;gl=.7;
  }else if(id==2){
    float v=q.z,h=pow(abs(v),8.),pl=.5+.5*sin(q.w*26.+v*5.+z.r*6.),cl=mix(.5+.5*sin(v*(30.+9.*z.g)+q.y*4.+sin(q.w*2.3)*2.5+z.b*5.),.5,smoothstep(.004,.014,pix(D)));alb=mix(vec3(.42,.045,.10),vec3(.80,.20,.20),h*.8+.25*pl*(1.-smoothstep(.01,.03,pix(D))))*(.65+.7*z.b);
    th=(.30+.40*exp(-v*v*10.)+.3*h)*(1.-.45*u)*(.55+.9*cl);n=nrm(n+vec3(cl-.5,z.r-.5,z.b-.5)*.35);em=mix(vec3(.95,.06,.10),vec3(.50,.05,.11),smoothstep(0.,.6,u))*(.5+z.r)*(.030+.28*h+.05*pl+.06*exp(-v*v*24.))*(1.-.6*u);float bw=.5+.5*sin(q.w*1.9-uTime*.55+q.y*1.3);bw*=bw;bl=mix(BLUE,vec3(.22,.28,1.),.35)*(.30*h+.05*exp(-v*v*30.))*bw*bw;
    if(age<14.)bl+=mix(BLUE,vec3(.25,.25,1.),.4)*(soft1(q.w+.65,age,.75,.55)+.7*soft1(q.w+.65,age-3.,.65,.55))*(.05+.7*h+.25*exp(-v*v*30.));ir=.35;gl=.12;
  }else{alb=vec3(.6,.1,.1);th=.6;}
  #endif
  #if KIND==2
  alb*=mix(.95,2.3,smoothstep(1.6,5.,D))*(id==2?.45+.75*sq(q.z)+.35*z.g:1.);
  #endif
  o=clear(alb,th,em,P,n,V,gl,ir);
  #if KIND==2
  o.rgb=o.rgb*vec3(1.05,.42,.36)+glow(bl,P);
  #endif
}`;
// uniform parts of medusa geometry in (u, angle, offset) space
function shellPart(id, nu, na, at = (x) => x) { const p = sheet(nu, na, false, (a, b) => { const u = Math.max(at(a), .0008); return [u, b * TAU, 0, u, 0, 0]; }, id); p.n = new Float32Array(p.p.length); return p; }
function threads(id, list, ns) { // list of [angle, length share]
  const o = { p: [], q: [], i: [] }; for (const [f, l] of list) { const v = o.p.length / 3; for (let a = 0; a <= ns; a++) for (const s of [-1, 1]) { o.p.push(Math.pow(a / ns, 1.5), f, s); o.q.push(a / ns, s, id, l); } for (let a = 0; a < ns; a++) { const k = v + a * 2; o.i.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); } }
  o.n = new Float32Array(o.p.length); return o;
}
function curtains(id, ns, nv) { const o = { p: [], q: [], i: [] }; for (let k = 0; k < 4; k++) { const s = sheet(ns, nv, false, (a, b) => [a, k, b * 2 - 1, a, b * 2 - 1, 0], id), v = o.p.length / 3; o.p.push(...s.p); o.q.push(...s.q); for (const x of s.i) o.i.push(x + v); } o.n = new Float32Array(o.p.length); return o; }
// lo = 1: the simple model
function medusaGeo(kind, rnd, lo = 0) {
  if (kind == 0) { // rings crowd at the groove and the edge
    const at = path([[0], [.16], [.30], [.43], [.50], [.545], [.60], [.70], [.80], [.90], [1]]), L = []; for (let k = 0; k < 20; k++) L.push([(k + .5) / 20 * TAU, k == 3 ? 1 : .30 + .13 * rnd()]);
    const m = lo ? 10 : 16, k = lo ? 60 : 80; return [shellPart(0, m, k, (x) => at(x)[0]), threads(3, L, lo ? 12 : 22), shellPart(4, m, k, (x) => at(x)[0])];
  }
  if (kind == 1) {
    const L = [], N = lo ? 16 : 24, a1 = lo ? 13 : 26, b1 = lo ? 4 : 6; for (let k = 0; k < N; k++) L.push([(k + .5) / N * TAU, .55 + .45 * rnd()]);
    const org = { p: [], q: [], i: [], n: [] };
    for (let k = 0; k < 4; k++) { // a horseshoe tube on the ceiling, given in bell coordinates: centre line (u, angle), radius rho bell widths
      const s = sheet(a1, b1, true, (a, b) => { const g = (a - .5) * 4.4, f0 = k * TAU / 4 + .4, uc = .30 - .115 * Math.cos(g), fc = f0 + .44 * Math.sin(g) * (1 + .25 * Math.cos(g)), rho = .016 * (1 + .22 * Math.sin(a * 31)) * Math.min(1, 5 * Math.min(a, 1 - a) + .3), e = b * TAU; return [uc + Math.cos(e) * rho / .62 * Math.cos(g), fc + Math.cos(e) * rho * Math.sin(g) / .22, -.055 + Math.sin(e) * rho, a, Math.sin(e), 0]; }, 1), v = org.p.length / 3;
      for (let j = 0; j < s.p.length / 3; j++) { const e = (j % b1) / b1 * TAU, g = (Math.floor(j / b1) / a1 - .5) * 4.4; org.n.push(Math.cos(e) * Math.cos(g), Math.sin(e), -Math.cos(e) * Math.sin(g)); } org.p.push(...s.p); org.q.push(...s.q); for (const x of s.i) org.i.push(x + v);
    }
    const stalk = sheet(7, 12, true, (a, b) => { const r = .055 + .025 * Math.cos(a * 3) + .012 * Math.cos(b * TAU * 4) * a; return [Math.cos(b * TAU) * r, -.05 - a * .16, Math.sin(b * TAU) * r, a, 0, 0]; }, 5);
    const m = lo ? 8 : 14, k = lo ? 48 : 64; return [shellPart(0, m, k), org, stalk, lo ? curtains(2, 26, 4) : curtains(2, 42, 5), threads(3, L, lo ? 16 : 28), shellPart(4, m, k)];
  }
  return lo ? [shellPart(0, 9, 40), curtains(2, 50, 4), shellPart(4, 9, 40)] : [shellPart(0, 16, 60), curtains(2, 84, 5), shellPart(4, 16, 60)];
}

// ---- siphonophores. The stems lie in rows S0.. and S0 + 4.. of tR, one point every L/127 m from the float backwards
const S0 = 24, PHI = 1.2; // PHI: where on its loop the first one's head is when the dive begins
const SIPH_V = /*glsl*/`
uniform vec4 G; // age of the alarm, where it began (m), swimming effort, first row of its stem in tR
vec3 stem(float l,out vec3 t){vec4 p;rope(int(G.w),l*${(127 / SIPH.L).toFixed(5)},128,p,t);return p.xyz;}
void frame(vec3 t,out vec3 s,out vec3 b){s=nrm(cross(vec3(0,1,0),t));b=cross(t,s);}
`;
const PULSE = /*glsl*/`
uniform vec4 G;const vec3 BLUE=vec3(${LIGHT.blue}),AQUA=vec3(${LIGHT.aqua});
// waves of light run both ways from where the animal was disturbed, and a faint slow pattern always travels down the stem
float run(float l){float a=0.,d=abs(l-G.y);for(int k=0;k<3;k++){float x=G.x-float(k)*1.9-d/${SIPH.wave.toFixed(2)};if(x>0.)a+=exp(-x/.45)*smoothstep(0.,.08,x);}return a*(1.-smoothstep(16.,20.,G.x));}
float idle(float l){float x=.5+.5*sin(l*1.45-uTime*.55);x*=x;return x*x*x*(.6+.4*sin(l*.37+uTime*.11));}
`;
const STEM_V = /*glsl*/`centroid out vec3 P,N;centroid out float l,al;
void main(){l=position.x*${SIPH.L.toFixed(1)};vec3 t,s,b;vec3 c=stem(l,t);frame(t,s,b);float a=position.y,r=.0045*(1.+.35*sin(l*37.))*smoothstep(${SIPH.L.toFixed(1)},${(SIPH.L - 1).toFixed(1)},l);
  // the float: a small gas bladder at the very front
  float z=l/.055;if(l<.055)r=.0045+.0085*sqrt(max(1.-sq(z*2.-1.),0.));r*=min(position.x*400.+.02,1.);
  float m=pix(distance(c,uC.xyz))*.8;al=min(r/m,1.);r=max(r,m);N=s*cos(a)+b*sin(a);P=c+N*r;gl_Position=proj(P);}`;
const STEM_F = /*glsl*/`centroid in vec3 P,N;centroid in float l,al;
void main(){vec3 V=nrm(eyeP()-P),n=facing(nrm(N),V);float g=run(l),i=idle(l);vec3 alb=l<.055?vec3(.95,.25,.12):vec3(.75,.62,.80);
  o=clear(alb,.8*al,(BLUE*(.10+1.5*i)+mix(BLUE,AQUA,.3)*g*5.)*al,P,n,V,.6,.3);}`;
// swimming bells in two rows; each jets a little after its neighbour
const NEC_V = /*glsl*/`centroid out vec3 P,N;centroid out vec4 q;centroid out vec2 u;
void main(){float i=float(gl_InstanceID),l=.11+floor(i*.5)*.080+.040*mod(i,2.),sd=mod(i,2.)*2.-1.;vec3 t,s,b;vec3 c=stem(l,t);frame(t,s,b);float tw=l*1.1;vec3 S=(s*cos(tw)+b*sin(tw))*sd,ax=nrm(S*.86-t*.52),y=nrm(cross(ax,t)),x=cross(y,ax);
  float ph=fract(uTime/${SIPH.T.toFixed(2)}+l*1.9+mod(i,2.)*.5),k=ph<.5?smoothstep(0.,.5,ph):1.-smoothstep(.5,1.,ph);k*=G.z;
  float z=position.z,sz=.070*smoothstep(-2.,6.,i)*(.92+.16*h11(i)),w=1.-.30*k*smoothstep(.05,.8,z);
  vec3 p=vec3(position.xy*w,z*(1.+.10*k)),n=normal;P=c+S*.006+(x*p.x+y*p.y+ax*p.z)*sz;N=x*n.x+y*n.y+ax*n.z;q=vec4(position,part.y);u=vec2(l,k);gl_Position=proj(P);}`;
const NEC_F = /*glsl*/`centroid in vec3 P,N;centroid in vec4 q;centroid in vec2 u;
void main(){vec3 V=nrm(eyeP()-P),n=nrm(N);bool in1=q.w>.5;n=facing(n,V);float a=atan(q.y,q.x),D=distance(P,uC.xyz);
  float ca=exp(-sq(sin(a*2.)/.10))*(1.-smoothstep(.002,.006,pix(D))),rg=exp(-sq((q.z-.93)/.05));
  vec3 em=BLUE*(.006+.045*rg+.05*ca*u.y)+mix(BLUE,AQUA,.3)*run(u.x)*(.12+1.2*rg+.5*ca);
  o=clear(in1?vec3(.70,.78,.95):vec3(.45,.62,.85),in1?.10+.14*ca+.2*rg:.040,em,P,n,V,.45,.8);}`;
// one stem segment: glassy leaves, a feeding polyp, and a fishing line with lures
const COR_V = /*glsl*/`centroid out vec3 P,N;centroid out vec4 q;flat out int id;centroid out float l,al;
void main(){id=partId(part);float i=float(gl_InstanceID);vec3 h=h31(i*3.7+2.);l=1.52+(i+.5*(h.x-.5))*${SIPH.gap.toFixed(3)};al=1.;
  vec3 t,s,b;vec3 c=stem(l,t);frame(t,s,b);float tw=l*2.4+h.y*1.2,sw=.16*sin(uTime*.7-l*2.1);tw+=sw;vec3 S=s*cos(tw)+b*sin(tw),B=cross(t,S);
  float sz=(.75+.5*h.z)*smoothstep(${SIPH.L.toFixed(1)},${(SIPH.L - 3).toFixed(1)},l);q=vec4(position,part.x);
  if(id<2){vec3 p=position*sz,n=normal;float a=.10*sin(uTime*1.3-l*3.+p.x*20.)*part.w;p.y+=a*.05;P=c+S*p.x+B*p.y+t*p.z;N=S*n.x+B*n.y+t*n.z;}
  else{ // the line hangs, sways and is drawn after the stem; its lures flick like small animals swimming
    float L=(.34+.42*h.x)*sz,x=position.x;vec3 dn=vec3(0,-1,0);
    #define LINE(x) (c+dn*(L*(x)*(1.-.12*(x)))-t*(L*.42*(x)*(x))+(S*sin((x)*4.-uTime*.55+i)+B*cos((x)*3.3-uTime*.43+i*2.))*(.055*(x)))
    vec3 p=LINE(x),e=LINE(x+.02);vec3 T=nrm(e-p);
    if(id==2)P=thread(p,T,position.y,.0011,N,al);
    else{float fl=pow(sat(.5+.5*sin(uTime*(2.2+h.y)+i*4.+x*23.)),6.);vec3 o2=nrm(S*cos(x*31.+i)+B*sin(x*31.+i));vec3 r=p+o2*(.030+.014*fl)*sz+T*.012*fl;
      float R=max(.0042*sz,pix(distance(r,uC.xyz))*.9);al=min(.0042*sz/R,1.);P=r+(o2*position.z*1.9+T*position.y+cross(o2,T)*normal.z)*R;N=nrm(o2*position.z+T*position.y+cross(o2,T)*normal.z);}
  }
  gl_Position=proj(P);}`;
const COR_F = /*glsl*/`centroid in vec3 P,N;centroid in vec4 q;flat in int id;centroid in float l,al;
void main(){vec3 V=nrm(eyeP()-P),n=id==2?nrm(N+V*sqrt(max(1.-dot(N,N),0.))):facing(nrm(N),V),em,alb;float g=run(l),i=idle(l),th,gl=1.,ir=.3;
  if(id==0){alb=vec3(.50,.68,.92);th=.055;float m=exp(-sq(q.y*0.+q.w-.5)*30.);em=BLUE*(.016+.24*i+.12*m*i)+mix(BLUE,AQUA,.4)*g*(.9+.6*m);ir=.85;}
  else if(id==1){alb=mix(vec3(.95,.35,.20),vec3(.95,.72,.60),q.w);th=.75;gl=.6;em=vec3(.30,.05,.03)*.10+BLUE*(.10*i+1.1*g);}
  else if(id==2){float x=1.-.75*q.x;alb=vec3(.7,.6,.8);th=.35*al*x;em=(BLUE*(.030+.24*i)+BLUE*1.8*g)*al*x;gl=.3;}
  // lures: blue-green, and on every few lines the rare deep red
  else{vec3 r=fract(l*3.71)<.22?vec3(${LIGHT.red})*1.1:mix(BLUE,AQUA,.65);float b=.45+.55*sin(uTime*1.6+l*9.+q.x*20.);alb=vec3(.8);th=.5*al;em=r*(.7+2.4*b*b+3.*g)*al;}
  o=clear(alb,th,em,P,n,V,gl,ir);}`;
function nectoGeo(lo = 0) { // a bell with a wide mouth at z = 1: outer wall and the muscular sac inside
  const out = path([[.0, -.02], [.24, .02], [.40, .22], [.47, .5], [.44, .8], [.33, 1]]), inn = path([[0, .22], [.16, .24], [.29, .42], [.34, .66], [.32, .86], [.24, .985]]);
  const mk = (f, id, ns, na, flat) => sheet(ns, na, true, (a, b) => { const [r, z] = f(a), e = b * TAU, k = Math.sign(Math.cos(e)) * Math.pow(Math.abs(Math.cos(e)), .8), m = Math.sign(Math.sin(e)) * Math.pow(Math.abs(Math.sin(e)), .8); return [k * r, m * r * flat, z, a, id, 0]; }, id);
  return merge(lo ? [mk(inn, 1, 3, 7, .85), mk(out, 0, 4, 7, .85)] : [mk(inn, 1, 5, 10, .85), mk(out, 0, 5, 10, .85)]);
}
function cormGeo(lo = 0) {
  const P = [], ng = lo ? 6 : 10;
  for (let k = 0; k < 3; k++) { const e = k * 2.1 + .3; const s = sheet(lo ? 3 : 4, lo ? 1 : 2, false, (a, b) => { const w = .021 * Math.sin(Math.PI * Math.min(1, .12 + a * .88)) ** .8, v = b * 2 - 1, x = .004 + a * .058, y = v * w, c = .012 * (1 - v * v) + .018 * a * a; return [x * Math.cos(e) - c * Math.sin(e), x * Math.sin(e) + c * Math.cos(e), y - .015 * a + (k - 1) * .035, b, v, a]; }, 0); P.push(s); }
  P.push(tube({ pts: [[0, 0, .01, .004], [.010, -.012, .004, .0075], [.016, -.030, -.004, .0085], [.017, -.050, -.012, .005], [.017, -.060, -.016, .0062]], seg: lo ? [2, 3] : [4, 4], id: 1, end: 'open' }));
  const ln = { p: [], q: [], i: [], n: [] }; for (let a = 0; a <= ng; a++) for (const s of [-1, 1]) { ln.p.push(a / ng, s, 0); ln.q.push(a / ng, s, 2, 0); ln.n.push(0, 0, 0); } for (let a = 0; a < ng; a++) { const k = a * 2; ln.i.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); } P.push(ln);
  const lu = { p: [], q: [], i: [], n: [] }; for (const x of [.34, .54, .77, 1]) { const v = lu.p.length / 3; for (const [y, z, w] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { lu.p.push(x, y, z); lu.q.push(x, y, 3, 0); lu.n.push(0, 0, w); } for (const [a, b, c] of [[0, 2, 4], [2, 1, 4], [1, 3, 4], [3, 0, 4], [2, 0, 5], [1, 2, 5], [3, 1, 5], [0, 3, 5]]) lu.i.push(v + a, v + b, v + c); } P.push(lu);
  return merge(P);
}

// ---- comb jellies: mouth towards +z. ids 0 far wall, 1 gut and canals, 2 comb plates, 3 near wall
const combR = path([[.02], [.17], [.245], [.285], [.30], [.295], [.27], [.235], [.205]]), combFlat = .72;
function combGeo(lo = 0) {
  const P = [], body = (id) => sheet(lo ? 9 : 15, lo ? 16 : 24, true, (a, b) => { const e = b * TAU, r = combR(a)[0] * (1 + .035 * Math.cos(e * 8) * Math.sin(Math.PI * a)); return [r * Math.cos(e), r * combFlat * Math.sin(e), a - .5, a, 0, 0]; }, id);
  P.push(body(0));
  P.push(sheet(lo ? 6 : 12, lo ? 7 : 12, true, (a, b) => { const e = b * TAU, r = .010 + .10 * Math.pow(a, 1.8) * (1 - .15 * a); return [r * 1.3 * Math.cos(e), r * .42 * Math.sin(e), -.30 + a * .78, a, 0, 0]; }, 1)); // the flattened throat
  const pl = { p: [], q: [], i: [], n: [] }, M = lo ? 20 : 30;
  for (let k = 0; k < 8; k++) for (let j = 0; j < M; j++) {
    const e = (k + .5) / 8 * TAU, a = .10 + .72 * j / (M - 1), r = combR(a)[0] * 1.035, n = [Math.cos(e) * combFlat, Math.sin(e)], l = 1 / Math.hypot(...n), nx = n[0] * l, ny = n[1] * l, w = .024 * (.55 + .45 * Math.sin(Math.PI * a)), v = pl.p.length / 3;
    for (const h of [0, 1]) for (const s of [-1, 1]) { pl.p.push(r * Math.cos(e) - ny * w * s, r * combFlat * Math.sin(e) + nx * w * s, a - .5); pl.q.push(j / M, s, 2, h * (lo ? 1.3 : 1)); pl.n.push(nx, ny, 0); }
    pl.i.push(v, v + 1, v + 2, v + 2, v + 1, v + 3);
  }
  P.push(pl, body(3)); return merge(P);
}
const COMB_V = /*glsl*/`centroid out vec3 P,N;centroid out vec4 q;flat out vec4 t,c;flat out int id;centroid out float x;
void main(){id=partId(part);t=iD;c=iC;q=part;x=0.;vec3 p=position,n=normal;
  float br=1.+.030*sin(uTime*.8+iD.w*20.+p.z*5.);p.xy*=br;p.x*=mix(.86,1.1,fract(iD.w*7.3));
  if(id==2){ // each plate strikes a little after the one before it: the wave runs along the row
    float ph=iC.x-part.x*30.*${(COMB.lag * TAU).toFixed(4)},b=sin(ph)+.35*sin(2.*ph);x=ph;
    float a=1.05*b*iC.y;vec3 z=vec3(0,0,1),T=nrm(z-n*dot(z,n)),d=n*cos(a)*.75-T*(sin(a)*.8+.35);p+=n*.001+d*(.021*part.w);n=nrm(cross(d,cross(n,T)));}
  // the whole body bends into a turn
  p.xz=vec2(p.x+iC.z*p.z*p.z,p.z);
  P=toWorld(p);N=qrot(iB,n);if(id!=2){q.x=position.z+.5;q.y=atan(position.y/${combFlat},position.x);}gl_Position=proj(P);}`;
const COMB_F = /*glsl*/`centroid in vec3 P,N;centroid in vec4 q;flat in vec4 t,c;flat in int id;centroid in float x;
const vec3 BLUE=vec3(${LIGHT.blue}),AQUA=vec3(${LIGHT.aqua});
void main(){vec3 V=nrm(eyeP()-P),n=nrm(N);if(id==0&&dot(n,V)>=0.||id==3&&dot(n,V)<0.)discard;n=facing(n,V);float D=distance(P,uC.xyz),age=c.w;
  if(id==2){ // cilia packed like a crystal reflect one narrow colour that slides through the spectrum as the plate tilts
    float w=fract(.40*abs(dot(n,V))+.16*sin(x)+q.x*.9+x*.0398);vec3 rb=.5+.5*cos(6.2831853*(w-vec3(.08,.40,.72)));rb*=rb;
    float g=.22+.78*sq(.5+.5*sin(x+.8));vec3 E=lampOn(P)*2.+wUp*3.+vec3(.10,.11,.13);float e=1.-q.y*q.y;
    o=vec4(glow(rb*rb*E*g*e*(.45+.55*q.w)*4.6,P),0.);return;}
  float ro=abs(fract(q.y*8./6.2831853)-.5),ca=1.-smoothstep(.02,.12+pix(D)*30.,ro);vec3 em,alb;float th;
  float net=noid(vec3(q.x*2.2,q.y*.9,t.w*9.),1.6,D/1.2).g;
  if(id==1){alb=vec3(.95,.38,.40)*t.rgb;th=.12;em=vec3(.30,.05,.12)*.07;}
  else{alb=mix(vec3(.45,.62,.85),vec3(.85,.62,.80),smoothstep(.3,1.,q.x))*t.rgb;th=.022+.05*ca+.035*net;em=BLUE*(.012+.06*ca+.03*net);
    if(age<7.){float d=age-q.x*.9;float g=d>0.?exp(-d/.5)*smoothstep(0.,.1,d):0.;d-=1.7;g+=d>0.?.8*exp(-d/.5)*smoothstep(0.,.1,d):0.;em+=AQUA*g*(1.6*ca+.35*net+.08)*1.6;}}
  o=clear(alb,th,em,P,n,V,1.,.8);}`;

// ---- salps: glass barrels in a double row that winds in a helix
const SALP_V = /*glsl*/`uniform vec4 J;centroid out vec3 P,N;centroid out vec4 q;centroid out float k;flat out int id;
void main(){id=partId(part);float i=float(gl_InstanceID),l=floor(i*.5)*.044+mod(i,2.)*.022+.03,sd=mod(i,2.)*2.-1.;vec4 c;vec3 t;rope(${S0 - 1},l*${(31 / 1.24).toFixed(3)},32,c,t);
  vec3 s=nrm(cross(vec3(0,1,0),t)),b=cross(t,s);float a=l*5.2-J.x;vec3 h=s*cos(a)+b*sin(a),g=cross(t,h),ax=nrm(t+g*.36+h*sd*.22);
  // the chain winds round its own path, each animal leaning about 22 degrees out of line
  c.xyz+=h*.055*smoothstep(0.,.25,l);vec3 S=nrm(h-ax*dot(h,ax)),B=cross(ax,S);
  k=.5+.5*sin(J.y+i*2.4);k*=k;vec3 p=position;p.xy*=1.-.24*k*(1.-4.*p.z*p.z);float z=.042*(.85+.3*h11(i));
  P=c.xyz+S*(sd*.0135)+(S*p.x+B*p.y+ax*p.z)*z;N=S*normal.x+B*normal.y+ax*normal.z;q=vec4(position,l);gl_Position=proj(P);}`;
const SALP_F = /*glsl*/`uniform vec4 J;centroid in vec3 P,N;centroid in vec4 q;centroid in float k;flat in int id;
void main(){vec3 V=nrm(eyeP()-P),n=facing(nrm(N),V);float D=distance(P,uC.xyz),b=pow(sat(.5+.5*cos(q.z*44.)),5.)*step(abs(q.z),.36)*(1.-smoothstep(.0015,.004,pix(D)));
  float w=pow(sat(.5+.5*sin(q.w*7.-uTime*1.1)),8.);vec3 e=vec3(${LIGHT.blue});
  o=id==1?clear(vec3(.85,.30,.08),.6,vec3(.40,.11,.02)*(.10+.4*w),P,n,V,.8,.1):clear(vec3(.60,.72,.92),.045+.11*b,e*(.010+.10*w*(.3+b)),P,n,V,1.,.8);}`;
function salpGeo(lo = 0) { const f = path([[.03, -.5], [.15, -.47], [.235, -.30], [.26, 0], [.235, .30], [.17, .46], [.08, .5]]); return merge([ball({ r: .078, sub: 0, id: 1, at: [0, -.09, -.33] }), sheet(lo ? 5 : 8, lo ? 7 : 10, true, (a, b) => { const [r, z] = f(a), e = b * TAU; return [r * Math.cos(e), r * Math.sin(e), z, a, 0, 0]; }, 0)]); }

// ---- squid, mantle length 1, tail tip at +z (they travel tail first). ids 0 mantle, 1 fins, 2 head, 3 eyes, 4 arms, 5 feeding tentacles
function squidGeo(lo = 0) {
  const z = (s) => .5 - s, P = [];
  P.push(loft({ len: 1, id: 0, seg: lo ? [8, 8] : [15, 14], nose: .06, tail: .015, keys: [[0, .012, .012, -.012], [.08, .040, .036, -.036], [.25, .098, .092, -.090], [.5, .138, .132, -.130], [.75, .150, .142, -.142], [.93, .140, .134, -.134], [1, .128, .122, -.122]] }));
  const f = fin({ id: 1, len: 1, thick: .016, seg: lo ? [4, 3] : [7, 5], flex: 1, lead: [[.02, .012, z(.05)], [.17, .012, z(.19)], [.31, .012, z(.34)]], trail: [[.09, .012, z(.62)], [.19, .012, z(.55)], [.315, .012, z(.40)]] }); P.push(f, mirror(f));
  P.push(loft({ len: 1, id: 2, seg: lo ? [4, 8] : [7, 12], from: .96, to: 1.26, nose: .1, tail: .1, keys: [[.96, .085, .08, -.08], [1.06, .105, .092, -.092], [1.14, .112, .092, -.090], [1.22, .075, .068, -.070], [1.26, .06, .055, -.055]] }));
  const eye = ball({ r: .054, sub: lo ? 0 : 1, id: 3, at: [.088, -.004, z(1.125)], squash: [.75, 1, 1] }); P.push(eye, mirror(eye));
  for (let k = 0; k < 8; k++) { const a = (k + .5) / 8 * TAU, c = Math.cos(a), s = Math.sin(a), L = k == 5 || k == 6 ? .60 : .48, o = .10 + .05 * Math.cos(k * 2.3); const t = tube({ id: 4, seg: lo ? [4, 3] : [6, 4], pts: [[c * .045, s * .042, z(1.23), .021], [c * .075, s * .07, z(1.23 + L * .35), .018], [c * o, s * o * .9, z(1.23 + L * .7), .012], [c * o * 1.05, s * o, z(1.23 + L), .005]] }); if (k == 5 || k == 6) for (let v = 1; v < t.q.length; v += 4) t.q[v] = 1; else for (let v = 1; v < t.q.length; v += 4) t.q[v] = 0; P.push(t); }
  for (const m of [1, -1]) P.push(tube({ id: 5, seg: [lo ? 5 : 8, 3], pts: [[m * .04, -.01, z(1.24), .012], [m * .07, -.03, z(1.55), .008], [m * .05, -.05, z(1.85), .007], [m * .075, -.05, z(1.98), .015], [m * .08, -.045, z(2.06), .004]] }));
  return merge(P);
}
const SQ_V = /*glsl*/`centroid out vec3 P,N,M;centroid out vec4 q;flat out vec4 t,c;flat out int id;
void main(){id=partId(part);t=iD;c=iC;q=part;vec3 p=position,n=normal;M=p;
  float k=iC.x; // mantle squeeze 0..1
  if(id==0){float g=smoothstep(.02,.45,part.x)*(1.-.35*smoothstep(.8,1.,part.x));p.xy*=1.-.26*k*g;}
  if(id==1){float s=(.5-p.z);p.y+=.075*part.w*sin(iC.y-s*7.)*(1.-.4*k);p.x*=1.-.18*k;n=nrm(n+vec3(0,0,.35*part.w*cos(iC.y-s*7.)*sign(n.y+1e-4)));}
  if(id>=4){float s=part.x;vec2 w=vec2(sin(uTime*1.7+iD.w*40.+s*3.+p.x*30.),cos(uTime*1.4+iD.w*60.+s*3.+p.y*30.));p.xy=p.xy*(1.+(.55-1.0*k)*s*s)+w*.022*s*s;}
  p.y-=.10*sq(min(p.z+.2,0.))*(id>=4?1.:0.);
  P=toWorld(p);N=qrot(iB,n);gl_Position=proj(P);}`;
const SQ_F = /*glsl*/`centroid in vec3 P,N,M;centroid in vec4 q;flat in vec4 t,c;flat in int id;
const vec3 BLUE=vec3(${LIGHT.blue}),AQUA=vec3(${LIGHT.aqua});
void main(){vec3 V=nrm(eyeP()-P),n=facing(nrm(N),V),em=vec3(0),alb;float D=distance(P,uC.xyz),sc=t.r,gls=t.g,age=c.z,mm=pix(D)/sc,th=mix(2.6,.16,gls),gl=1.; // t = size, glassiness, 0, seed
  float a=atan(M.y,M.x),bel=smoothstep(.02,-.05,M.y);
  if(id==3){float r=length(M.yz-vec2(-.004,-.625))/.054;alb=mix(vec3(.01,.02,.03),vec3(.45,.62,.70),smoothstep(.55,.62,r));th=4.;em=BLUE*2.2*(.25+.75*flash(uTime,t.w,7.))*bel*smoothstep(.70,.95,r)*step(.5,1.);}
  else{
    // colour cells: tiny sacs of red-brown ink that open and close; waves of opening run along the body
    vec2 g=vec2(a*4.2,M.z*26.);vec2 ce=floor(g);float h=h11(dot(ce,vec2(13.7,71.3))+t.w*31.);vec2 of=fract(g)-.5-(vec2(h,fract(h*13.))-.5)*.5;
    float w=.5+.5*sin(M.z*9.+uTime*2.1+t.w*20.+1.6*sin(uTime*.37+t.w*9.));w=mix(w,1.,age<4.?exp(-age):0.);float R=mix(.12,.46,w*w),lod=1.-smoothstep(.012,.035,mm);
    float cr=mix(R*R*3.,smoothstep(R,R-.13,length(of)),lod)*(id==1?.5:1.);
    alb=mix(vec3(.40,.24,.25),vec3(.80,.72,.78),gls);alb=mix(alb,mix(vec3(.42,.055,.035),vec3(.55,.16,.03),h),cr*mix(.85,.75,gls));th+=cr*mix(0.,.5,gls);
    // lights: rows of small lamps on the underside, brighter where the ink opens
    vec2 k=vec2(a*7.,M.z*34.);vec2 kc=floor(k);float h2=h11(dot(kc,vec2(27.1,9.7))+t.w*77.);vec2 kf=fract(k)-.5;float dot1=mix(.10,smoothstep(.24,.05,length(kf)),1.-smoothstep(.010,.030,mm))*step(.35,h2);
    float up=bel*(id==0||id==2?1.:id==4?.6:0.);em=mix(BLUE,AQUA,.18+.35*step(.8,h2))*dot1*up*(.7+1.3*(.5+.5*sin(uTime*1.1+h2*20.+M.z*6.)));
    if(age<5.){float d=age-(.5-M.z)*.35;em+=BLUE*(d>0.?exp(-d/.45)*smoothstep(0.,.07,d):0.)*(3.*dot1+.12);}
    // the three great lamps at the tips of the fourth arms
    if(id==4){float tip=smoothstep(.80,.90,q.x)*q.y;em+=mix(BLUE,vec3(.5,.75,1.),.35)*tip*(.6+9.*max(flash(uTime,t.w,5.5),age<5.?exp(-age*.8):0.));}
    if(id==1){th=mix(.30,.07,gls);float ry=.5+.5*sin(M.x*90.);alb=mix(alb,vec3(.85,.75,.80),.4)*(.8+.3*ry*lod);}
    // organs show through the glass squid: the long silvery liver
    if(gls>.5&&id==0){float o1=exp(-sq((abs(M.z+.12))/.16))*smoothstep(.05,.9,abs(dot(n,V)));alb=mix(alb,vec3(1.,.62,.28),o1*.8);th+=.55*o1;em+=vec3(.5,.2,.05)*.05*o1;}
  }
  o=clear(alb,th,em,P,n,V,gl,.5);}`;

// ---- anglerfish, length 1. ids 0 skin, 1 fins, 2 teeth, 3 eyes, 4 fishing rod, 5 inside of the mouth, 6 lure, 7 pectoral fins
// rings from the tail to the lips and back into the throat: centre y, z, half width, half height, lean (top backwards)
const RING = [[.0, -.40, .030, .060, 0], [.0, -.34, .050, .085, 0], [.0, -.22, .115, .165, 0], [.01, -.07, .195, .250, .06], [.02, .08, .245, .310, .18], [.015, .18, .255, .325, .26], [.0, .275, .242, .298, .38], [-.018, .345, .218, .250, .50], [-.030, .378, .195, .210, .56], [-.028, .355, .168, .180, .55], [-.02, .24, .135, .15, .45], [.0, .06, .08, .09, .2], [.0, -.04, .01, .01, 0]];
const ringAt = path(RING);
function lipPoint(u, a, o = []) { ringAt(u, o); const [cy, cz, w, h, k] = o, s = Math.sin(a) * h; return [Math.cos(a) * w, cy + s * Math.cos(k), cz - s * Math.sin(k)]; }
function anglerGeo(rnd) {
  const P = [], z = (s) => .5 - s, nr = 40, lip = 8 / 12;
  const skin = sheet(nr, 32, true, (t, b) => {
    const a = b * TAU, p = lipPoint(t, a), s = .5 - p[2], out = t < lip ? 1 : 0;
    // brow, jaw and cheek bones; the lower jaw is heavy
    let k = 1 + out * (.035 * Math.sin(a * 3 + 1) * sm(.35, .55, t) + .05 * Math.exp(-(((a - 4.71) / .7) ** 2)) * sm(.45, .62, t));
    return [p[0] * k, p[1] * k, p[2], cl(s, 0, 1), Math.sin(a), 0];
  }, 0); for (let v = 0; v < skin.p.length / 3; v++) if (Math.floor(v / 32) / nr > lip + .01) skin.q[v * 4 + 2] = 5; P.push(skin);
  // needle teeth of uneven length, leaning inwards
  for (let k = 0; k < 30; k++) {
    const low = k % 2, e = (Math.floor(k / 2) + .5) / 15 * 2 - 1, a = (low ? -1 : 1) * Math.PI / 2 + e * 1.25 * (low ? 1 : -1) + (rnd() - .5) * .08, r = lipPoint(lip + .022, a), L = (low ? .115 : .085) * (.35 + .9 * rnd()) * (1 - .45 * e * e), dy = low ? 1 : -1;
    const lean = .28 + .2 * rnd(), dx = -r[0] * 1.1, dir = [dx, dy * .86, (low ? -.35 : -.1) - lean * .3], l = 1 / Math.hypot(...dir), q = dir.map((x) => x * l * L);
    P.push(tube({ id: 2, seg: [4, 4], pts: [[r[0], r[1] - dy * .008, r[2], .0068], [r[0] + q[0] * .4, r[1] + q[1] * .45, r[2] + q[2] * .3, .0052], [r[0] + q[0] * .75, r[1] + q[1] * .8, r[2] + q[2] * .75, .0030], [r[0] + q[0], r[1] + q[1], r[2] + q[2] * 1.2, .0006]] }));
  }
  const fl = (x) => ({ id: 1, len: 1, thick: .007, flex: 1, ...x });
  P.push(fin(fl({ seg: [9, 14], lead: [[0, .045, z(.87)], [0, .115, z(1.0)], [0, .175, z(1.13)], [0, .185, z(1.22)]], trail: [[0, -.045, z(.87)], [0, -.095, z(1.0)], [0, -.14, z(1.14)], [0, -.145, z(1.21)]] })));
  P.push(fin(fl({ seg: [7, 8], lead: [[0, .225, z(.60)], [0, .315, z(.64)], [0, .385, z(.72)]], trail: [[0, .075, z(.83)], [0, .185, z(.88)], [0, .30, z(.91)]] })), fin(fl({ seg: [6, 6], lead: [[0, -.16, z(.70)], [0, -.24, z(.74)], [0, -.30, z(.80)]], trail: [[0, -.075, z(.84)], [0, -.16, z(.89)], [0, -.25, z(.92)]] })));
  const pec = fin({ id: 7, len: 1, at: .42, thick: .006, flex: 1, seg: [6, 7], lead: [[.225, -.02, z(.44)], [.30, .02, z(.49)], [.345, .035, z(.57)]], trail: [[.205, -.10, z(.50)], [.27, -.11, z(.58)], [.33, -.07, z(.64)]] }); P.push(pec, mirror(pec));
  const eye = ball({ r: .021, sub: 1, id: 3, at: [.170, .205, .125] }); P.push(eye, mirror(eye));
  P.push(tube({ id: 4, seg: [14, 5], pts: [[0, .300, .085, .013], [0, .40, .10, .009], [0, .50, .21, .007], [0, .525, .35, .0065], [0, .475, .47, .008]] }));
  P.push(ball({ r: .040, sub: 2, id: 6, at: [0, .452, .505], squash: [1, 1.15, 1] }));
  for (let k = 0; k < 7; k++) { const a = k / 7 * TAU; P.push(tube({ id: 6, seg: [4, 3], pts: [[Math.cos(a) * .018, .44, .52 + Math.sin(a) * .018, .004], [Math.cos(a) * .045, .40, .54 + Math.sin(a) * .045, .003], [Math.cos(a) * .055, .355 - .02 * (k % 3), .55 + Math.sin(a) * .06, .0008]] })); }
  return merge(P);
}
const ESCA = [0, .452, .505];
const ANG_V = /*glsl*/`centroid out vec3 P,N,M;centroid out vec4 q;flat out vec4 t;flat out int id;
void main(){id=partId(part);t=iD;q=part;vec3 p=position,n=normal;M=p;
  // the lower jaw opens a little with every breath
  if(p.z>-.05&&(id==0||id==2||id==5)){float k=smoothstep(.05,-.12,p.y)*smoothstep(.0,.30,p.z);p.y-=k*(.020+.016*sin(uTime*.9));p.z-=k*.012*sin(uTime*.9);}
  if(id==7){float s=sign(p.x);hinge(p,n,vec3(s*.21,-.06,.03),nrm(vec3(.1*s,1.,.25)),s*(.25+.42*sin(uTime*2.1-part.w*.8+s*.6)));}
  if(id==4||id==6){float k=id==6?1.:part.x;vec2 w=vec2(sin(uTime*1.1),sin(uTime*1.63+1.))*k*k;p.x+=.045*w.x;p.y+=.030*w.y;p.z+=.02*w.x*k;}
  swimSide(p,n,vec4(clamp(.5-position.z,0.,1.),part.yz,id==1?part.w:0.),1.,iC,SUBCAR,1.1,${ANGLER.sweep});
  P=toWorld(p);N=qrot(iB,n);gl_Position=proj(P);}`;
const ANG_F = /*glsl*/`uniform float lure;centroid in vec3 P,N,M;centroid in vec4 q;flat in vec4 t;flat in int id;
void main(){vec3 V=nrm(eyeP()-P),n=facing(nrm(N),V),c,em=vec3(0);float D=distance(P,uC.xyz),g=.5,tl=0.;vec4 z=noid(M,2.6,D/.16),z2=noid(M+3.,9.,D/.16);gRim=1.6;
  if(id==0){ // loose black skin with fine folds, prickles and pale pores of the sense organs
    c=mix(vec3(.070,.036,.040),vec3(.21,.115,.10),z.r)*(.7+.6*z2.r);float f=sin((M.y*1.2+M.z*.5+z.r*.5)*58.)*(1.-smoothstep(.004,.012,pix(D)/.16));n=nrm(n+vec3(0,.12,.06)*f+(z2.rbr-.5)*.55);g=.62;
    vec2 k=vec2(atan(M.y,abs(M.x))*5.,M.z*15.);float h=h11(dot(floor(k),vec2(7.,57.)));float d=smoothstep(.20,.06,length(fract(k)-.5))*step(.72,h)*(1.-smoothstep(.01,.03,pix(D)/.16));c=mix(c,vec3(.34,.28,.26),d*.75);gAO=.6+.4*z.g;}
  else if(id==5){c=vec3(.075,.018,.020)*(.6+.8*z.r);g=.8;gAO=.25;}
  else if(id==2){c=mix(vec3(.34,.30,.24),vec3(.60,.66,.70),q.x);tl=.55;g=1.;gAO=.55+.45*q.x;}
  else if(id==3){float r=length(M-vec3(sign(M.x)*.170,.205,.125));c=vec3(.02,.03,.05);g=1.;gMir=.35;em=vec3(.02,.10,.16)*.15;}
  else if(id==1||id==7){float r=.5+.5*sin(q.y*(M.z<-.3&&id==1&&abs(M.y)<.2?50.:42.));r=mix(r*r,.4,smoothstep(.004,.012,pix(D)/.16));c=mix(vec3(.028,.020,.026),vec3(.13,.085,.08),r);tl=.55;g=.4;}
  else if(id==4){c=vec3(.10,.06,.06);tl=.3;em=vec3(${LIGHT.aqua})*.35*lure*smoothstep(.75,1.,q.x);}
  else{ // the lure: a clouded bulb full of glowing bacteria, with a dark cap and a clear window
    float w=smoothstep(-.6,.5,dot(nrm(M-vec3(0,.452,.505)),nrm(vec3(0,-.55,.8))));c=vec3(.35,.45,.5);tl=.8;em=mix(vec3(${LIGHT.blue}),vec3(${LIGHT.aqua}),.6)*lure*(.10+4.2*w*w*(.35+1.1*z.g)*pow(max(dot(n,V),0.),1.8)+.35*pow(max(1.-max(dot(n,V),0.),0.),3.));if(q.w>.01)em=mix(vec3(${LIGHT.blue}),vec3(${LIGHT.aqua}),.5)*lure*(.15+2.2*sq(q.x)*q.x);}
  o=vec4(shade(c,P,n,V,g,tl,em),1);}`;

// ---- dumbo octopus, length 1, crown of the head at +z, arms and web trail behind. ids 0 body and web, 1 ear fins, 2 eyes, 3 siphon
function dumboGeo(lo = 0) {
  const P = []; P.push(sheet(lo ? 24 : 38, lo ? 48 : 80, true, (a, b) => { b -= .085 * Math.sin(b * TAU * 8) / TAU; // closer together along the arms
    const t = a < .4 ? a / .4 * .42 : .42 + (a - .4) / .6 * .58; return [Math.max(t, .001), b * TAU, 0, t, 0, 0]; }, 0)); P[0].n = new Float32Array(P[0].p.length);
  const ear = fin({ id: 1, len: 1, thick: .030, tip: .3, flex: 1, seg: lo ? [7, 5] : [12, 7], lead: [[.10, .055, .335], [.19, .073, .400], [.29, .092, .415], [.36, .102, .385], [.398, .106, .340]], trail: [[.11, .045, .215], [.20, .055, .200], [.29, .072, .220], [.36, .090, .268], [.398, .104, .325]], cup: (t, c) => .02 * t * Math.sin(c * 3) }); P.push(ear, mirror(ear));
  const eye = ball({ r: .032, sub: 2, id: 2, at: [.136, .010, .175], squash: [.72, 1, 1] }); P.push(eye, mirror(eye));
  return merge(P);
}
const OCT_V = /*glsl*/`centroid out vec3 P,N,M;centroid out vec4 q;flat out vec4 t;flat out int id;
// iC = fin phase, web 0 closed .. 1 open, bend, stroke strength
vec3 oct(float u,float f){
  if(u<.42){float a=u/.42,h=min(a/.62,1.)*1.5707963,r=.166*sin(h)-.030*smoothstep(.62,1.,a);r*=1.+.035*cos(f*2.)*smoothstep(.3,.8,a);
    return vec3(cos(f)*r,sin(f)*r*.96,a<.62?.5-.20*(1.-cos(h)):.30-.18*(a-.62)/.38);}
  float b=(u-.42)/.58,k=sat(.5+.5*cos(f*8.)),rd=pow(k,5.);
  // the web hangs between the arms to some 70 % of their length (estimate): its hem dips from tip to tip like an umbrella's. No two arms are alike
  float w=iC.y,L=.66*(1.+.07*sin(f*3.+2.)+.05*sin(f*2.+.5))*mix(.70,1.,pow(k,7.)),al=(.24+1.05*w)*smoothstep(0.,.35,b)*(1.-.55*b*(1.-w))+.34*sin(b*4.-uTime*.7+2.2*sin(f*3.+1.)+1.4*cos(f*2.))*b*b*b;
  float r=.138+L*b*sin(al*.72)+.030*rd*(1.-.7*b)*smoothstep(0.,.12,b),z=.12-L*b*cos(al*.80);
  r*=1.-(.24-.12*w)*(1.-k)*sin(b*2.6);r+=.010*(1.-k)*sin(b*9.-uTime*1.1+f*2.)*b;
  float g=f+.07*sin(b*5.-uTime*.5+f)*b;return vec3(cos(g)*r,sin(g)*r,z);
}
void main(){id=partId(part);t=iD;q=part;vec3 p=position,n=normal;M=p;
  if(id==0){float u=position.x,f=position.y;p=oct(u,f);vec3 a=oct(u+.006,f)-oct(max(u-.006,0.),f),b=oct(u,f+.02)-oct(u,f-.02);n=nrm(cross(a,b));q=vec4(u,.5+.5*cos(f*8.),part.z,f);M=p;}
  if(id==1){ // ears beat like slow wings: root leads, tip follows, blade twists into the stroke
    float s=sign(p.x),lag=part.w*1.05,be=iC.w*(.62*sin(iC.x-lag)+.10)+.12;vec3 at=vec3(s*.115,.05,.29);
    hinge(p,n,at,vec3(1,0,0),s*0.+(-.38*iC.w*cos(iC.x-lag*.6))*part.w);hinge(p,n,at,vec3(0,0,1),s*be*(.55+.75*part.w));}
  float br=1.+.018*sin(uTime*.9)*smoothstep(.1,.3,p.z);p.xy*=br;
  p.x+=iC.z*sq(min(p.z-.2,0.));
  P=toWorld(p);N=qrot(iB,n);gl_Position=proj(P);}`;
const OCT_F = /*glsl*/`centroid in vec3 P,N,M;centroid in vec4 q;flat in vec4 t;flat in int id;
void main(){vec3 V=nrm(eyeP()-P),n0=nrm(N),n=facing(n0,V),c,em=vec3(0);float D=distance(P,uC.xyz),g=.38,tl=.45,px=pix(D)/t.r;vec4 z=noid(M,1.5,D/t.r),z2=noid(M+5.,6.,D/t.r);gRim=1.5;
  vec3 rose=vec3(.58,.17,.15),cream=vec3(.66,.34,.25),plum=vec3(.30,.060,.11);
  if(id==0){bool in1=dot(n0,V)<0.&&q.x>.45;float u=q.x,b=sat((u-.42)/.58);
    c=mix(cream,rose,smoothstep(.10,.75,u+.25*(z.r-.5)));c=mix(c,plum,smoothstep(.55,1.,b)*.6*(1.-q.y*.5));c*=.82+.36*z2.r;
    n=nrm(n+(z2.rbr-.5)*.18);tl=mix(.30,.90,smoothstep(.1,.5,b)*(1.-q.y*q.y*q.y));
    if(in1){c=mix(plum*1.1,vec3(.62,.20,.22),q.y);gAO=.55; // under the web: one row of suckers on each arm between two rows of soft hairs
      float s=b*21.,d=length(vec2(fract(s)-.5,(1.-q.y)*9.*mix(1.,.55,b)*1.2)),k=(1.-smoothstep(.01,.03,px))*step(.06,b)*step(b,.93);c=mix(c,vec3(1.,.80,.70),smoothstep(.36,.22,d)*k);c=mix(c,c*.4,smoothstep(.16,.08,d)*k);}
    // small pale freckles
    c=mix(c,vec3(1.,.86,.76),smoothstep(.72,.82,z2.g)*.35*(1.-b));}
  else if(id==1){c=mix(cream*.95,rose,.25+.6*q.w);float r=.5+.5*sin(q.y*34.);c*=.9+.14*mix(r,.5,smoothstep(.004,.012,px));tl=.70;c=mix(c,plum,.35*smoothstep(.75,1.,q.w));}
  else{float r=length((M.yz-vec2(.010,.175))/.032);c=mix(vec3(.006,.008,.012),vec3(.30,.42,.50),smoothstep(.66,.74,r)*(1.-smoothstep(.86,.96,r))*.33);c=mix(c,rose*.6,smoothstep(.90,.98,r));g=1.;tl=0.;em=vec3(.03,.08,.12)*.06*(1.-r);}
  if(DIVE==3)c*=vec3(.34,.20,.17)*(.55+.9*z2.b); // the lamps are close here
  o=vec4(shade(c,P,n,V,g,tl,em),1);}`;

// ==== behaviour ====
// contraction of the bell over one pulse: quick squeeze for a quarter of the time, elastic opening, a rest
const con = (p) => { p -= Math.floor(p); return p < .25 ? sm(0, .25, p) : 1 - sm(.25, .88, p); };
const thrust = (p) => { if (p < .25) { const s = Math.sin(Math.PI * p / .25); return s * s; } if (p > .42 && p < .72) { const s = Math.sin(Math.PI * (p - .42) / .30); return s * s * .30; } return 0; };

// glass medusae are not all blue: rose, amber and violet tissue as well (estimate); the light they make stays blue
const TINT = [null, [2.5, .60, .62], null, [1.9, .55, 1.0], [2.9, 1.15, .30], [2.7, .50, .50]];
// slow courses for the animals a caption or the film's pan waits for: [second of the visit, x, y, z]. The others wander near their homes
const COURSE = {
  // the giant comes over from the right out of the dark, hangs before the viewer when its name is read, and draws slowly ahead of him
  giant: [[0, 2.9, 1.9, 7.2], [24, 2.1, 1.8, 6.9], [44, 1.05, 1.7, 6.2], [60, .8, 1.7, 6.5], [80, .3, 1.7, 7.4], [100, -.8, 1.7, 7.4]],
  // the first glass medusa and the first Atolla open the scene close by, then make way
  glass: [[0, -.85, .25, -1.1], [12, -1.0, .15, -.9], [30, -1.7, -.5, -1.2], [90, -2.2, -.8, -1.5]],
  atolla: [[0, .75, .40, -1.3], [10, .85, .45, -1.1], [26, 1.3, .1, -1.6], [90, 1.8, 0, -2.2]],
  // over the vents the dumbo octopus comes out of the dark behind the great chimney, crosses in front of the viewer and leaves to the left
  dumbo: [[0, -.35, 1.3, 7.7], [22, -.35, 1.1, 7.1], [38, -.05, .92, 6.4], [48, .10, .80, 6.0], [58, -.30, .80, 5.75], [70, -.95, .98, 6.1], [84, -1.6, 1.35, 7.0], [104, -2.0, 1.8, 8.4]]
};
// moments that happen in every visit: at this second this animal lights up (its neighbours may answer)
const CUES = [[7, 'atolla', 0], [23, 'siph', 0], [42, 'squid', 0], [52, 'giant', 0]];
export function create(ctx, only) {
  const objects = [], jobs = [], foci = {}, want = (k) => !only || only.includes(k), deep = ctx.dive == 2, w = ctx.water, rnd = ctx.rnd, range = ctx.range;
  const T = new Float32Array(W * H * 4), tex = new DataTexture(T, W, H, RGBAFormat, FloatType); tex.internalFormat = 'RGBA32F'; tex.minFilter = tex.magFilter = NearestFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
  const tR = { value: tex }, ups = [], herds = [], swaps = [], add = (o) => { objects.push(o); return o; }, dbg = { T, stem: S0 * W };

  // ---- the scene has its own clock and keeps a copy of everything that moves, taken when the animals have settled: start() puts it
  // all back, so every visit plays the same scene and the captions find their animals. Scalars are kept by hold(() => (read them, return () => write them back))
  let low = false, clock = -2, moved = false, copies = null, puts = null, clock0 = 0; const kept = [], held = [], keep = (...a) => { kept.push(...a); }, hold = (f) => { held.push(f); }, keepM = (m) => keep(m.A, m.Q, m.C, m.H, m.F, m.W, m.u, m.goal, m.amp, m.roll, m.hz);
  const start = () => { if (copies) { for (let i = 0; i < kept.length; i++) kept[i].set(copies[i]); for (let i = 0; i < puts.length; i++) puts[i](); clock = clock0; } else if (moved) { copies = kept.map((a) => a.slice()); puts = held.map((f) => f()); clock0 = clock; } };
  // place on a course of [second, x, y, z] at second t
  const course = (K, t, o) => { let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const a = K[i], b = K[i + 1], f = cl((t - a[0]) / (b[0] - a[0]), 0, 1); for (let e = 0; e < 3; e++) o[e] = a[e + 1] + (b[e + 1] - a[e + 1]) * f; };
  const dice = new Float64Array([ctx.seed * 7349 + ctx.dive * 131 + 5]), luck = () => (dice[0] = dice[0] * 16807 % 2147483647) / 2147483647; keep(T, dice);

  // ---- alarms. Looking at an animal for a moment startles it; its flash sets off neighbours one after another, like a rumour
  const MAXB = 96, BP = new Float32Array(MAXB * 4), gaze = new Float32Array(MAXB), born = new Float32Array(MAXB).fill(-1e3), due = new Float32Array(MAXB).fill(1e9), rest = new Float32Array(MAXB), calm = new Float32Array(MAXB).fill(20), gap = new Float32Array(MAXB); let nB = 0, now = 0, lit = -1; keep(gaze, born, due, rest, calm); hold(() => { const a = lit; return () => { lit = a; }; });
  const beacon = (r, pause) => { BP[nB * 4 + 3] = r; rest[nB] = 3 + rnd() * 22; gap[nB] = pause; return nB++; };
  const fire = (i, spread) => { born[i] = now; rest[i] = now + gap[i] * (.8 + .6 * luck()); calm[i] = 16 + 34 * luck(); due[i] = 1e9; lit = i; if (spread) for (let j = 0; j < nB; j++) if (j != i && now > rest[j]) { const a = i * 4, b = j * 4, x = BP[a] - BP[b], y = BP[a + 1] - BP[b + 1], z = BP[a + 2] - BP[b + 2], d = Math.sqrt(x * x + y * y + z * z); if (d < 3.9 && luck() < .62) due[j] = Math.min(due[j], now + .5 + d / 1.6); } };
  function alarms(dt, cam) {
    for (let i = 0; i < nB; i++) {
      const k = i * 4, x = BP[k] - cam[0], y = BP[k + 1] - cam[1], z = BP[k + 2] - cam[2], d = Math.sqrt(x * x + y * y + z * z) + 1e-5, c = (x * cam[3] + y * cam[4] + z * cam[5]) / d, r = Math.atan2(BP[k + 3], d) + .07;
      gaze[i] = c > Math.cos(Math.min(r, .5)) ? gaze[i] + dt : Math.max(0, gaze[i] - dt * 2);
      if (now < rest[i]) continue; if (gaze[i] > .7) { fire(i, true); gaze[i] = 0; } else if (due[i] < now || now > rest[i] + calm[i]) fire(i, false);
    }
  }
  const cue = {}; // the beacon each cue sets off
  const age = (i) => Math.min(now - born[i], 99); dbg.fire = fire; dbg.born = born; dbg.BP = BP; dbg.nB = () => nB;

  // ---- medusae. Their spheres sit in ctx.solids and move with them, so every swimmer of the dive steers round them
  const S0L = ctx.nSolids, SO = ctx.solids; let nSph = 0;
  if (deep) for (let kind = 0; kind < 3; kind++) {
    const K = JEL[KIND[kind]]; if (!want(KIND[kind])) continue;
    const n = kind == 0 ? 3 : kind == 1 ? 6 : 1, ropes = kind == 2 ? 4 : 1, row = kind == 0 ? 0 : kind == 1 ? 6 : 18, seg = K.len / (NP - 1), tc = JEL.tc * Math.sqrt(K.D / JEL.D0), Tp = tc * (1 + JEL.tr), U = JEL.step * K.D / Tp;
    const f1 = (x) => x.toFixed(4), defs = `#define KIND ${kind}\n#define ROPEL ${f1(K.len)}\n#define ARML ${f1(kind == 2 ? K.len : .95)}\n#define FRK ${kind == 2 ? '7.5' : '26.'}\n#define U0 ${kind == 0 ? '.80' : '.985'}\n#define TR ${kind == 0 ? '.0020' : '.0012'}\n#define WK ${kind == 0 ? '7.' : '4.6'}\n#define WA ${kind == 0 ? '.022' : '.050'}\n#define WM ${kind == 2 ? '3.4' : '1.'}`;
    const mat = ctx.mat({ vs: ROPE + MED_V, fs: SOFT + MED_F, blend: 'mix', side: 'both', swarm: true, defs, uniforms: { tR } }), herd = new Herd(ctx, n, mat, ORD.MIX); add(herd.mesh);
    jobs.push(() => herd.setGeo(merge(medusaGeo(kind, rnd)), merge(medusaGeo(kind, rnd, 1)))); herds.push([herd, kind == 1 ? 4 : 3]);
    const m = new Movers(ctx, n, { L: K.D, U, turn: K.turn, acc: 1, pitchMax: 1.35, ease: tc * 2.5, bank: 0 });
    // arc length that gives a resting bell exactly one unit wide
    let S = 1; { let r = 0; for (let j = 1; j < NP; j++) r += Math.cos(K.a * Math.pow((j - .5) / (NP - 1), K.p)); S = .5 * (NP - 1) / r; }
    const ph = new Float32Array(n), wait = new Float32Array(n), vel = new Float32Array(n), home = new Float32Array(n * 4), spin = new Float32Array(n), id = new Int32Array(n), t0 = new Float32Array(3); keepM(m); keep(ph, wait, vel, spin);
    // how hard the bell must push to travel JEL.step bell widths a pulse against drag k u u + small linear losses
    const drag = 1.9 / K.D, lin = .22 / Tp; let push = 0; { let lo = 0, hi = 40 * K.D / (Tp * Tp); for (let it = 0; it < 18; it++) { push = (lo + hi) / 2; let u = 0, x = 0; for (let s = 0; s < 480; s++) { const h = Tp / 60; u = Math.max(0, u + h * (push * thrust((s % 60) / 60) - drag * u * u - lin * u)); if (s >= 240) x += u * h; } if (x / 4 > JEL.step * K.D) hi = push; else lo = push; } }
    const P0 = kind == 0 ? [[.75, .4, -1.3, 1.25], [-2.2, .7, 3.6, .9], [-1.2, -.5, -4.4, 1.1]] : kind == 1 ? [[-.85, .25, -1.1, 1], [-1.6, .3, 4.2, 1.15], [2.0, -.3, -3.6, .8], [1.3, .9, 3.4, .95], [2.7, -.9, 1.9, .62], [-1.9, -.5, -4.9, .9]] : [[3.0, 1.9, 7.6, 1.15]];
    for (let i = 0; i < n; i++) {
      const p = P0[i], k = i * 4; home.set([p[0], p[1], p[2], kind == 2 ? 1.2 : .55], k); m.place(i, p[0], p[1], p[2], range(-.6, .6), 1, range(-.6, .6), p[3]); ph[i] = rnd(); vel[i] = U; spin[i] = rnd() * TAU;
      quatY(herd.Q, k, m.H[i * 3], m.H[i * 3 + 1], m.H[i * 3 + 2], spin[i]); herd.D[k] = range(.85, 1.1); herd.D[k + 1] = range(.8, 1.05); herd.D[k + 2] = range(.9, 1.15); if (kind == 1 && TINT[i]) herd.D.set(TINT[i], k); id[i] = beacon(K.D * .6, kind == 2 ? 26 : 13); if (!i) cue[KIND[kind]] = id[0];
      for (let q = 0; q < ropes; q++) for (let j = 0; j < NP; j++) { const o = ((row + n + i * ropes + q) * W + j) * 4, d = j * seg * p[3] + .2 * K.D; T[o] = p[0] - m.H[i * 3] * d; T[o + 1] = p[1] - m.H[i * 3 + 1] * d; T[o + 2] = p[2] - m.H[i * 3 + 2] * d; T[o + 3] = .45; }
    }
    const sph = nSph, cBend = Math.cos(.34), iron = kind == 2 ? 1.6 : 2.4, way = COURSE[KIND[kind]], per = kind == 2 ? 3 : 1; nSph += n * per; for (let i = 0; i < n * per; i++) ctx.addSolid(0, -99, 0, .1);
    const focus = foci[KIND[kind]] = new Float32Array(3); dbg[KIND[kind]] = { m, U, Tp, push, vel, ph };
    ups.push((dt, time, cam) => {
      const A = m.A, Q = herd.Q, C = herd.C, X = herd.X;
      for (let i = 0; i < n; i++) {
        const k = i * 4, a = age(id[i]), sc = A[k + 3], D = K.D * sc;
        // pulse; now and then it pauses and drifts. An alarmed animal swims faster for a while
        if (wait[i] > 0) wait[i] -= dt; else { ph[i] += dt / Tp / Math.sqrt(sc) * (a < 6 && kind < 2 ? 1.5 : 1); if (ph[i] >= 1) { ph[i] -= 1; if (Math.sin(time * 1.7 + i * 5) > .72) wait[i] = Tp * .8; } }
        const run = wait[i] > 0 ? 0 : thrust(ph[i]) * sc * (a < 6 && kind < 2 ? 1.6 : 1); vel[i] = Math.max(.12 * U, vel[i] + dt * (push * run - drag / sc * vel[i] * vel[i] - lin * vel[i]));
        m.clear(i); m.wander(i, time * .6, U * K.turn * .35); m.push(i, 0, U * K.turn * (kind == 2 ? .40 : .22), 0);
        if (way && i == 0) course(way, time + 6, home);
        // steered back sideways only: they keep their crown up and, being a little heavier than water, sink when they have climbed too far
        const hx = home[k] - A[k], hy = home[k + 1] - A[k + 1], hz = home[k + 2] - A[k + 2], hd = Math.sqrt(hx * hx + hz * hz) + 1e-5, pull = U * K.turn * 1.1 * Math.min(1, Math.max(0, hd / home[k + 3] - .4)) / hd; m.push(i, hx * pull, Math.max(0, hy) * U * K.turn, hz * pull);
        const sink = dt * U * .85 * sm(-.1, .7, -hy); A[k + 1] -= sink; // arms and tentacles sink with the bell, so they are not pushed together
        const all = ctx.nSolids; ctx.nSolids = S0L; m.avoidWorld(i, cam, D * 1.2, kind == 2 ? 2.4 : .85 + D * .5); ctx.nSolids = all; for (let o = 0; o < nSph; o++) if (o < sph || o >= sph + n * per) { const a = (S0L + o) * 4; m.avoid(i, SO[a], SO[a + 1], SO[a + 2], SO[a + 3]); } m.u[i] = m.goal[i] = vel[i]; m.step(i, dt);
        // the bell: slope along the arc, bent more as it squeezes; the thin edge comes late and flares against the water
        const pr = (row + i) * W, p = ph[i], ds = S / (NP - 1); let r = 0, y = 0;
        for (let j = 0; j < NP; j++) {
          const u = j / (NP - 1), g = p - .11 * u * u, c = wait[i] > 0 && p < .02 ? 0 : con(g), dc = con(g + .02) - con(g - .02), e = sm(.68, 1, u), th = K.a * Math.pow(u, K.p) + c * (.70 * u + .50 * e) - dc * 1.7 * e, o = (pr + j) * 4;
          if (j) { const v = (th + t0[0]) * .5; r += Math.cos(v) * ds; y -= Math.sin(v) * ds; } t0[0] = th; T[o] = r; T[o + 1] = y; T[o + 2] = th; T[o + 3] = c;
        }
        spin[i] += dt * .03; const j3 = i * 3; quatY(Q, k, m.H[j3], m.H[j3 + 1], m.H[j3 + 2], spin[i]);
        const qx = Q[k], qy = Q[k + 1], qz = Q[k + 2], qw = Q[k + 3], hx1 = m.H[j3], hy1 = m.H[j3 + 1], hz1 = m.H[j3 + 2], ed = y * D * (kind == 2 ? .12 : 1), sg = seg * sc, e = 1 - Math.exp(-dt / (sg / .30));
        let far = 0;
        for (let q = 0; q < ropes; q++) {
          // root of this rope: the middle of the bell's edge, or for the giant the corner of its mouth
          let bx = 0, bz = 0, ox = 0, oz = 0; if (ropes > 1) { const f = q * TAU / 4 + .4; bx = Math.cos(f) * .10 * D; bz = Math.sin(f) * .10 * D; ox = Math.cos(f) * .035; oz = Math.sin(f) * .035; }
          const tx = 2 * (qy * bz), ty = 2 * (qz * bx - qx * bz), tz = 2 * (-qy * bx); // q x v for v = (bx, 0, bz)
          const rx = bx + qw * tx + (qy * tz - qz * ty), ry = qw * ty + (qz * tx - qx * tz), rz = bz + qw * tz + (qx * ty - qy * tx); let o = (row + n + i * ropes + q) * W * 4;
          T[o] = A[k] + hx1 * ed + rx; T[o + 1] = A[k + 1] + hy1 * ed + ry; T[o + 2] = A[k + 2] + hz1 * ed + rz; T[o + 3] = r;
          let px = -hx1, py = -hy1, pz = -hz1; // direction the rope leaves the bell
          for (let j = 1; j < NP; j++) { // it can go slack but not stretch
            const b = o; o += 4; const s = j / NP, sw = (kind == 2 ? .045 : .012) * s; // held by the water, sinking a little, stirred by slow eddies
            T[o] += dt * ox * s * (1 - s) + dt * sw * Math.sin(time * .31 + T[o + 1] * 1.9 + q * 2 + i); T[o + 1] -= dt * .010 + sink; T[o + 2] += dt * oz * s * (1 - s) + dt * sw * Math.cos(time * .27 + T[o] * 2.1 + q * 3);
            if (j < NP - 1) { const n1 = o + 4, g = Math.min(dt * iron, .4); T[o] += ((T[b] + T[n1]) * .5 - T[o]) * g; T[o + 1] += ((T[b + 1] + T[n1 + 1]) * .5 - T[o + 1]) * g; T[o + 2] += ((T[b + 2] + T[n1 + 2]) * .5 - T[o + 2]) * g; } // short kinks are smoothed out, wide curves stay
            let dx = T[o] - T[b], dy = T[o + 1] - T[b + 1], dz = T[o + 2] - T[b + 2]; const st = sg * Math.min(dt * (j < 4 ? 5 : kind == 2 ? .24 : .50), .5); dx += px * st; dy += py * st; dz += pz * st; // stiffness
            const cx = T[b] + dx - cam[0], cy = T[b + 1] + dy - cam[1], cz = T[b + 2] + dz - cam[2], cd = cx * cx + cy * cy + cz * cz; if (ctx.shy && cd < 1.0) { const g = (1 - cd) * .5; dx += cx * g; dy += cy * g; dz += cz * g; }
            let d0 = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-9; const cb = (dx * px + dy * py + dz * pz) / d0, cm = j > 1 ? cBend : .82;
            if (cb < cm) { // too sharp a corner: turn the piece back to the largest angle allowed
              const ax = dx - px * cb * d0, ay = dy - py * cb * d0, az = dz - pz * cb * d0, al = Math.sqrt(ax * ax + ay * ay + az * az) + 1e-9, sb = Math.sqrt(1 - cm * cm) / al; dx = (px * cm + ax * sb) * d0; dy = (py * cm + ay * sb) * d0; dz = (pz * cm + az * sb) * d0; }
            const d1 = d0 > sg ? sg : d0 < sg * .9 ? sg * .9 : d0, l = d1 / d0; dx *= l; dy *= l; dz *= l; T[o] = T[b] + dx; T[o + 1] = T[b + 1] + dy; T[o + 2] = T[b + 2] + dz; T[o + 3] += (T[b + 3] - T[o + 3]) * e; px = dx / d1; py = dy / d1; pz = dz / d1;
          }
          if (q == 0) far = o;
        }
        for (let e2 = 0; e2 < 3; e2++) herd.A[k + e2] = A[k + e2]; herd.A[k + 3] = D; X[k] = (A[k] + T[far]) * .5; X[k + 1] = (A[k + 1] + T[far + 1]) * .5; X[k + 2] = (A[k + 2] + T[far + 2]) * .5; X[k + 3] = K.len * sc * .52 + D * .6;
        for (let e2 = 0; e2 < per; e2++) { const a = (S0L + sph + i * per + e2) * 4, t = (row + n + i * ropes) * W * 4 + (kind == 2 ? e2 * 6 + 1 : 4) * 4; SO[a] = T[t]; SO[a + 1] = T[t + 1]; SO[a + 2] = T[t + 2]; SO[a + 3] = kind == 2 ? .42 : kind == 1 ? D * .75 : D * .8; }
        C[k] = row + i; C[k + 1] = row + n + i * ropes; C[k + 2] = a; C[k + 3] = con(p); const b4 = id[i] * 4; BP[b4] = A[k]; BP[b4 + 1] = A[k + 1]; BP[b4 + 2] = A[k + 2];
      }
      focus[0] = A[0]; focus[1] = A[1] - (kind == 2 ? 1.2 : 0); focus[2] = A[2]; herd.commit(cam);
    });
  }

  // ---- siphonophore: the bells in front pull, the long stem follows exactly where they went. The second one
  // turns the other way round behind the viewer, with the same shaders
  const parts = {}; // both draw the same shapes
  if (deep && want('siph')) for (let who = 0; who < 2; who++) {
    const G = { value: new Float32Array([99, 0, 1, S0 + who * 4]) }, un = { tR, G }, HN = 256, hist = new Float32Array(HN * 3), step = SIPH.L / 127, cx = who ? -2.7 : 0, cy = who ? .9 : .28, cz = who ? 7.6 : 1.55, dir = who ? 1 : -1;
    const stem = add(ctx.mesh(ctx.empty(), ctx.mat({ vs: ROPE + SIPH_V + STEM_V, fs: SOFT + PULSE + STEM_F, blend: 'mix', uniforms: un }), ORD.MIX + 1)), nec = add(ctx.mesh(ctx.empty(), ctx.mat({ vs: ROPE + SIPH_V + NEC_V, fs: SOFT + PULSE + NEC_F, blend: 'mix', side: 'both', uniforms: un }), ORD.MIX + 1.2)), cor = add(ctx.mesh(ctx.empty(), ctx.mat({ vs: ROPE + SIPH_V + COR_V, fs: SOFT + PULSE + COR_F, blend: 'mix', side: 'both', uniforms: un }), ORD.MIX + 1.1));
    const inst = (g, c) => { const o = new InstancedBufferGeometry(); o.setIndex(g.index); for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); o.instanceCount = c; o.boundingSphere = bound; return o; }, nC = Math.floor((SIPH.L - 1.7) / SIPH.gap);
    const rod = (n, m) => merge([sheet(n, m, true, (a, b) => { const u = a < .06 ? a * .15 : .009 + (a - .06) / .94 * .991; return [u, b * TAU, 0, u, 0, 0]; })]), G2 = [], use = () => { if (G2[2]) { const l = low || who ? 1 : 0; stem.geometry = G2[0][l]; nec.geometry = G2[1][l]; cor.geometry = G2[2][l]; } }; swaps.push(use);
    jobs.push(() => { if (!who) parts.stem = [rod(250, 4), rod(150, 3)]; G2[0] = parts.stem; }, () => { if (!who) parts.nec = [nectoGeo(), nectoGeo(1)]; G2[1] = parts.nec.map((g) => inst(g, SIPH.necto)); }, () => { if (!who) parts.cor = [cormGeo(), cormGeo(1)]; G2[2] = parts.cor.map((g) => inst(g, nC)); use(); });
    // the leader's path. The first one winds upright loops round the viewer's way, a tunnel of light he swims through; the other rings lie tilted,
    // widen and narrow again, and gently rise and fall
    let th = who ? 15 : PHI, head = 0, run = 0; const at = new Float32Array(3), last = new Float32Array(3);
    const where = (a) => { if (!who) { const r = 1.78 + .10 * Math.sin(a * .37 + .5); at[0] = cx + dir * r * Math.cos(a); at[1] = cy + r * Math.sin(a) + .05 * Math.sin(a * .73); at[2] = cz + .80 * Math.sin((a - PHI - 19.6) * .17); return r; } const r = 1.22 + .72 * Math.sin(a * .155 + .4), y = .42 * Math.sin(a * .155 + 1.9) + .20 * Math.sin(a * .73); at[0] = cx + dir * r * Math.cos(a); at[1] = cy + y + r * (.72 * (.82 * Math.sin(a) - .57 * Math.cos(a)) + .18 * Math.cos(a)); at[2] = cz + r * Math.sin(a); return r; };
    const move = (d) => { const r = where(th); last.set(at); where(th + .001); const l = Math.sqrt((at[0] - last[0]) ** 2 + (at[1] - last[1]) ** 2 + (at[2] - last[2]) ** 2) / .001; th += d / Math.max(l, .1); where(th); };
    for (let i = 0; i < HN; i++) { move(step); hist[head * 3] = at[0]; hist[head * 3 + 1] = at[1]; hist[head * 3 + 2] = at[2]; head = (head + 1) % HN; }
    const sb = [beacon(.30, 24), beacon(.30, 24), beacon(.30, 24), beacon(.30, 24)], focus = (who || (cue.siph = sb[0]), foci)[who ? 'siph2' : 'siph'] = new Float32Array(3); let seen = -1e3, where0 = 0; keep(hist, G.value); hold(() => { const a = th, b = head, c = run, d = seen, e = where0; return () => { th = a; head = b; run = c; seen = d; where0 = e; }; });
    ups.push((dt, time, cam) => {
      const u = SIPH.U * (.85 + .15 * Math.sin(time * TAU / SIPH.T * .5) + .25 * Math.sin(time * .13)); let left = u * dt; // steps no longer than the spacing of the trail
      while (left > 0) { const d = Math.min(left, step - run); move(d); run += d; left -= d; if (run >= step - 1e-6) { hist[head * 3] = at[0]; hist[head * 3 + 1] = at[1]; hist[head * 3 + 2] = at[2]; head = (head + 1) % HN; run = 0; } }
      const f = run / step, S = (S0 + who * 4) * W * 4;
      for (let j = 0; j < 128; j++) {
        const o = S + j * 4; if (!j) { T[o] = at[0]; T[o + 1] = at[1]; T[o + 2] = at[2]; } else { const a = ((head - j + HN) % HN) * 3, b = ((head - j - 1 + HN) % HN) * 3; T[o] = hist[a] * f + hist[b] * (1 - f); T[o + 1] = hist[a + 1] * f + hist[b + 1] * (1 - f); T[o + 2] = hist[a + 2] * f + hist[b + 2] * (1 - f); }
        const s = Math.min(1, j / 20) * .05; T[o] += s * Math.sin(time * .21 + j * .11); T[o + 1] += s * 1.4 * Math.sin(time * .17 + j * .083 + 1); T[o + 2] += s * Math.cos(time * .19 + j * .097);
      }
      for (let e = 0; e < 4; e++) { const o = S + (6 + e * 34) * 4, b = sb[e] * 4; BP[b] = T[o]; BP[b + 1] = T[o + 1]; BP[b + 2] = T[o + 2]; if (born[sb[e]] > seen + 14) { seen = born[sb[e]]; where0 = (6 + e * 34) * step; } }
      G.value[0] = Math.min(now - seen, 99); G.value[1] = where0; focus[0] = at[0]; focus[1] = at[1]; focus[2] = at[2];
      let see = false; for (let j = 4; j < 128; j += 11) { const a = S + j * 4; if (inView(cam, T[a], T[a + 1] - .2, T[a + 2], 1.0)) { see = true; break; } } stem.visible = nec.visible = cor.visible = see; if (see) nec.visible = inView(cam, T[S + 28], T[S + 29], T[S + 30], .9);
      if (who) return; const o = S + 24 * 4; w.light(0, T[o], T[o + 1], T[o + 2], 1.6, .02, .10, .32);
    });
  }

  // ---- comb jellies
  if (deep && want('comb')) {
    const n = 26, herd = new Herd(ctx, n, ctx.mat({ vs: COMB_V, fs: SOFT + COMB_F, blend: 'mix', side: 'both', swarm: true }), ORD.MIX), m = new Movers(ctx, n, { L: COMB.L, U: COMB.U, turn: COMB.turn, acc: .05, ease: .9, bank: 0, pitchMax: 1.2 }), hz = new Float32Array(n * 3), id = new Int32Array(n), ph = new Float32Array(n), focus = foci.comb = new Float32Array(3); dbg.comb = m; keepM(m); keep(ph); add(herd.mesh); herds.push([herd, 6]); jobs.push(() => herd.setGeo(combGeo(), combGeo(1)));
    const P0 = [[.62, .12, 2.35], [-.62, .30, 2.9], [.95, -.15, -2.3], [-.45, -.32, 2.2], [.55, .50, 3.5], [1.0, -.20, 2.9]]; while (P0.length < n) { const i = P0.length, a = i * 2.39996, r = 1.5 + 2 * ((i * .618) % 1); P0.push([Math.sin(a) * r, -1.3 + 2.8 * ((i * .381) % 1), .9 + Math.cos(a) * r * 1.35]); } // and all round him
    for (let i = 0; i < n; i++) { const p = P0[i]; hz.set(p, i * 3); m.place(i, p[0], p[1], p[2], range(-1, 1), range(-.5, .5), range(-1, 1), range(.95, 1.45)); herd.D[i * 4] = range(.9, 1.2); herd.D[i * 4 + 1] = range(.8, 1); herd.D[i * 4 + 2] = range(.85, 1.1); id[i] = beacon(.07, 12); ph[i] = rnd() * 6; }
    ups.push((dt, time, cam) => {
      const A = m.A;
      for (let i = 0; i < n; i++) {
        const k = i * 4, a = age(id[i]); m.clear(i); m.wander(i, time * .5, COMB.U * .35); m.seek(i, hz[i * 3], hz[i * 3 + 1], hz[i * 3 + 2], COMB.U * .5, .6); m.avoidWorld(i, cam, .3, .78);
        const go = .55 + .45 * Math.sin(time * .21 + i * 2.1), b = go * (a < 4 ? 1.8 : 1); m.goal[i] = COMB.U * b; m.step(i, dt); ph[i] = (ph[i] + dt * TAU * COMB.hz * (.35 + .65 * m.u[i] / COMB.U)) % (TAU * 100);
        for (let e = 0; e < 4; e++) { herd.A[k + e] = A[k + e]; herd.Q[k + e] = m.Q[k + e]; } herd.A[k + 3] = A[k + 3] * COMB.L; herd.C[k] = ph[i]; herd.C[k + 1] = Math.min(1, .45 + .55 * m.u[i] / COMB.U); herd.C[k + 2] = m.C[k + 2] * .35; herd.C[k + 3] = a;
        herd.X[k] = A[k]; herd.X[k + 1] = A[k + 1]; herd.X[k + 2] = A[k + 2]; herd.X[k + 3] = .08; const b4 = id[i] * 4; BP[b4] = A[k]; BP[b4 + 1] = A[k + 1]; BP[b4 + 2] = A[k + 2];
      }
      focus[0] = A[0]; focus[1] = A[1]; focus[2] = A[2]; herd.commit(cam);
    });
  }

  // ---- salp chain: the front animal leads, the others pass through the same water
  if (deep && want('salp')) {
    const J = { value: new Float32Array(4) }, me = add(ctx.mesh(ctx.empty(), ctx.mat({ vs: ROPE + SALP_V, fs: SOFT + SALP_F, blend: 'mix', uniforms: { tR, J } }), ORD.MIX + .5)), m = new Movers(ctx, 1, { L: .3, U: SALP.U, turn: .35, acc: .05, ease: 1.2, bank: 0, pitchMax: .8 }), focus = foci.salp = new Float32Array(3), HN = 64, hist = new Float32Array(HN * 3), step = 1.24 / 31; let head = 0, run = 0;
    let G2 = null; const use = () => { if (G2) me.geometry = G2[low ? 1 : 0]; }; swaps.push(use);
    jobs.push(() => { G2 = [0, 1].map((l) => { const g = salpGeo(l), o = new InstancedBufferGeometry(); o.setIndex(g.index); for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); o.instanceCount = SALP.n; o.boundingSphere = bound; return o; }); use(); });
    keepM(m); keep(hist, J.value); hold(() => { const a = head, b = run; return () => { head = a; run = b; }; });
    m.place(0, -2.4, -.7, 2.0, .3, .15, 1); for (let i = 0; i < HN; i++) { const d = (HN - i) * step; hist[i * 3] = m.A[0] - m.H[0] * d; hist[i * 3 + 1] = m.A[1] - m.H[1] * d; hist[i * 3 + 2] = m.A[2] - m.H[2] * d; }
    ups.push((dt, time, cam) => {
      const A = m.A, a = time * .045 - 1.7; m.clear(0); m.wander(0, time * .5, .012); m.seek(0, Math.sin(a) * 2.5, -.5 + .5 * Math.sin(time * .05), 2.5 + Math.cos(a) * 2.2, .03, .5); m.avoidWorld(0, cam, .4, 1.1); m.goal[0] = SALP.U; m.step(0, dt);
      run += m.u[0] * dt; if (run >= step) { run -= step; const o = head * 3; hist[o] = A[0] - m.H[0] * run; hist[o + 1] = A[1] - m.H[1] * run; hist[o + 2] = A[2] - m.H[2] * run; head = (head + 1) % HN; }
      const f = run / step, S = (S0 - 1) * W * 4; for (let j = 0; j < 32; j++) { const o = S + j * 4; if (!j) { T[o] = A[0]; T[o + 1] = A[1]; T[o + 2] = A[2]; } else { const p = ((head - j + HN) % HN) * 3, q = ((head - j - 1 + HN) % HN) * 3; for (let e = 0; e < 3; e++) T[o + e] = hist[p + e] * f + hist[q + e] * (1 - f); } }
      J.value[0] = (J.value[0] + m.u[0] * dt * 5.2) % TAU; J.value[1] = (J.value[1] + dt * TAU * SALP.hz) % TAU; focus[0] = T[S + 48]; focus[1] = T[S + 49]; focus[2] = T[S + 50];
      me.visible = inView(cam, focus[0], focus[1], focus[2], .75);
    });
  }

  // ---- squid: hover on their fins, then jet off together
  if (deep && want('squid')) {
    const n = 10, mat = ctx.mat({ vs: SQ_V, fs: SOFT + SQ_F, blend: 'mix', swarm: true }); mat.depthWrite = true;
    const herd = new Herd(ctx, n, mat, ORD.MIX), m = new Movers(ctx, n, { L: SQUID.L * 2, U: SQUID.U, turn: SQUID.turn, acc: .6, ease: .3, bank: .25, pitchMax: .8 }), ph = new Float32Array(n), fp = new Float32Array(n), vel = new Float32Array(n), id = new Int32Array(n), focus = foci.squid = new Float32Array(3); dbg.squid = m; keepM(m); keep(ph, fp, vel); add(herd.mesh); herds.push([herd, 10]); jobs.push(() => herd.setGeo(squidGeo(), squidGeo(1)));
    for (let i = 0; i < n; i++) { const g = i >= 8, k = i * 4; m.place(i, (g ? -2.2 : -1.1) + range(-.4, .4), range(-.3, .4), (g ? 1.4 : 2.9) + range(-.4, .4), 1, 0, range(-.3, .3), g ? 3.1 : range(.85, 1.15)); ph[i] = rnd(); herd.D[k] = SQUID.L * m.A[k + 3]; herd.D[k + 1] = g ? 1 : 0; herd.D[k + 2] = 0; id[i] = beacon(g ? .12 : .05, 9); } cue.squid = id[0];
    ups.push((dt, time, cam) => {
      const A = m.A;
      for (let i = 0; i < n; i++) {
        const k = i * 4, g = i >= 8, a = age(id[i]), sc = A[k + 3], hv = Math.sin(time * .19 + (g ? 2 + i : 0) + i * .13), go = a < 2.5 ? 1 : sm(-.1, .5, hv); // 0 hovering .. 1 travelling
        const sq = ph[i] = (ph[i] + dt * SQUID.hz * (.65 + .5 * go) / Math.sqrt(sc)) % 1, c = sq < .28 ? sm(0, .28, sq) : 1 - sm(.28, .9, sq), jet = sq < .28 ? Math.sin(Math.PI * sq / .28) : 0;
        vel[i] = Math.max(.012, vel[i] + dt * ((a < 2.5 ? 2.2 : 1) * jet * go * 1.15 * SQUID.U * 4.2 * SQUID.hz - vel[i] * 1.15 - vel[i] * vel[i] * 2.2));
        m.clear(i); m.wander(i, time * .8, .05); const tt = time * .05 + (g ? -2.6 : -1.2); m.seek(i, Math.sin(tt) * (g ? 2.5 : 1.5) + (i % 3 - 1) * .26, .12 + .25 * Math.sin(time * .11 + (g ? 2 : 0)) + (i % 4) * .13 - .2, (g ? 2.6 + Math.cos(tt) * 1.8 : 2.75 + Math.min(time, 90) * .022) + (i % 5 - 2) * .17, .10, .5);
        for (let j = 0; j < n; j++) if (j != i) { const b = j * 4, x = A[k] - A[b], y = A[k + 1] - A[b + 1], z = A[k + 2] - A[b + 2], d2 = x * x + y * y + z * z, r = .11 * (sc + A[b + 3]); if (d2 < r * r) { const e = .45 * (1 - Math.sqrt(d2) / r) / (Math.sqrt(d2) + .01); m.push(i, x * e, y * e, z * e); } }
        m.avoidWorld(i, cam, .3, .8 + .1 * sc); m.u[i] = m.goal[i] = vel[i]; m.step(i, dt);
        fp[i] = (fp[i] + dt * TAU * (1.9 - .9 * go) / Math.sqrt(sc)) % TAU; const Lm = SQUID.L * sc;
        for (let e = 0; e < 4; e++) { herd.A[k + e] = A[k + e]; herd.Q[k + e] = m.Q[k + e]; } herd.A[k + 3] = Lm;
        if (ctx.shy) { const X = A[k] - cam[0], Y = A[k + 1] - cam[1], Z = A[k + 2] - cam[2], d = Math.sqrt(X * X + Y * Y + Z * Z) + 1e-4; if (d < 1.1) { const g = (.62 + .48 * (d / 1.1) * (d / 1.1)) / d - 1; herd.A[k] += X * g; herd.A[k + 1] += Y * g; herd.A[k + 2] += Z * g; } } // the group parts round the viewer
        herd.C[k] = c * (.25 + .75 * go); herd.C[k + 1] = fp[i]; herd.C[k + 2] = a; herd.X[k] = herd.A[k]; herd.X[k + 1] = herd.A[k + 1]; herd.X[k + 2] = herd.A[k + 2]; herd.X[k + 3] = Lm * 1.7;
        const b4 = id[i] * 4; BP[b4] = A[k]; BP[b4 + 1] = A[k + 1]; BP[b4 + 2] = A[k + 2];
      }
      focus[0] = A[0]; focus[1] = A[1]; focus[2] = A[2]; herd.commit(cam);
    });
    foci.glassSquid = new Float32Array(3); ups.push(() => { foci.glassSquid[0] = m.A[32]; foci.glassSquid[1] = m.A[33]; foci.glassSquid[2] = m.A[34]; });
  }

  // ---- anglerfish: hangs almost still where the lamp ends, and lets the lure do the work
  if (deep && want('angler')) {
    const lure = { value: 1 }, herd = new Herd(ctx, 1, ctx.mat({ vs: ANG_V, fs: ANG_F, swarm: true, uniforms: { lure }, side: 'both' }), ORD.SOLID), m = new Movers(ctx, 1, ANGLER), focus = foci.angler = new Float32Array(3); add(herd.mesh); jobs.push(() => herd.setGeo(anglerGeo(rnd)));
    keepM(m); m.place(0, 1.4, -.45, 3.1, -.6, .05, -.5);
    ups.push((dt, time, cam) => {
      const A = m.A, Q = m.Q; m.clear(0); m.wander(0, time * .5, .006); m.seek(0, 1.4 + .3 * Math.sin(time * .05), -.45 + .15 * Math.sin(time * .07), 3.1, .010, .6); m.avoidWorld(0, cam, .25, 1.05);
      const act = sm(.55, .9, Math.sin(time * .14 + 1)); m.goal[0] = ANGLER.U * (.18 + .82 * act); m.amp[0] = .22 + .6 * act; m.step(0, dt);
      // the bulb brightens and fades like breathing, with quick flutters
      lure.value = .30 + .55 * (.5 + .5 * Math.sin(time * 1.25)) ** 2 + .35 * Math.max(0, Math.sin(time * 6.1)) * sm(.6, .95, Math.sin(time * .31));
      for (let e = 0; e < 4; e++) { herd.A[e] = A[e]; herd.Q[e] = Q[e]; herd.C[e] = m.C[e]; herd.X[e] = A[e]; } herd.A[3] = ANGLER.L; herd.X[3] = ANGLER.L;
      const x = (ESCA[0] + .045 * Math.sin(time * 1.1)) * ANGLER.L, y = (ESCA[1] + .03 * Math.sin(time * 1.63 + 1)) * ANGLER.L - .012, z = (ESCA[2] + .02) * ANGLER.L + .008, tx = 2 * (Q[1] * z - Q[2] * y), ty = 2 * (Q[2] * x - Q[0] * z), tz = 2 * (Q[0] * y - Q[1] * x);
      w.light(1, A[0] + x + Q[3] * tx + Q[1] * tz - Q[2] * ty, A[1] + y + Q[3] * ty + Q[2] * tx - Q[0] * tz, A[2] + z + Q[3] * tz + Q[0] * ty - Q[1] * tx, .42, .10 * lure.value, 1.9 * lure.value, 2.7 * lure.value);
      focus[0] = A[0]; focus[1] = A[1]; focus[2] = A[2]; herd.commit(cam);
    });
  }

  // ---- dumbo octopus: in dive 3 it cruises above the vent field
  if (ctx.dive > 1 && want('dumbo')) {
    const herd = new Herd(ctx, 1, ctx.mat({ vs: OCT_V, fs: OCT_F, swarm: true, side: 'both' }), ORD.SOLID + 1), m = new Movers(ctx, 1, { L: DUMBO.L, U: DUMBO.U, turn: DUMBO.turn, acc: .2, ease: 1.1, bank: .5, bankMax: .5, pitchMax: .75 }), focus = foci.dumbo = new Float32Array(3); let ph = 0, vel = DUMBO.U, open = .3, str = 1; keepM(m); hold(() => { const a = ph, b = vel, c = open, d = str; return () => { ph = a; vel = b; open = c; str = d; }; }); add(herd.mesh); herds.push([herd, 1]); herd.far = 3.4; jobs.push(() => herd.setGeo(dumboGeo(), dumboGeo(1)));
    const hx = deep ? -1.7 : .85, hy = deep ? -.6 : .25, hz = deep ? 3.4 : 2.45; m.place(0, hx, hy, hz, 1, .15, -.25); herd.D[0] = DUMBO.L; const way = !deep && COURSE.dumbo, at = new Float32Array(3); if (way) { course(way, -2, at); m.place(0, at[0], at[1], at[2], way[1][1] - at[0], 0, way[1][3] - at[2]); }
    ups.push((dt, time, cam) => {
      const A = m.A, a = time * .055 + .8, lift = sm(.5, .9, Math.sin(time * .09)); m.clear(0); m.wander(0, time * .5, .010);
      if (way) { course(way, time + 7, at); m.seek(0, at[0], at[1], at[2], .06, .3); } else m.seek(0, hx + Math.sin(a), hy + .35 * Math.sin(time * .08), hz + .7 * Math.cos(a), .022, .5);
      m.avoidWorld(0, cam, .45, .95);
      // each down stroke pushes, the up stroke recovers; the web closes with the push and drifts open like a parachute in the glide
      const f = DUMBO.hz * (1 + .9 * lift); ph = (ph + dt * TAU * f) % TAU; str += ((.75 + .25 * lift) - str) * dt; const dn = Math.max(0, -Math.cos(ph));
      vel = Math.max(.01, vel + dt * (dn * dn * DUMBO.U * f * TAU * 1.25 * (1 + .5 * lift) - vel * .55 - vel * vel * 3)); open += ((.62 - .55 * dn) * (1 - .35 * lift) - open) * Math.min(1, dt * 1.3);
      m.u[0] = m.goal[0] = vel; m.step(0, dt);
      for (let e = 0; e < 4; e++) { herd.A[e] = A[e]; herd.Q[e] = m.Q[e]; herd.X[e] = A[e]; } herd.A[3] = DUMBO.L; herd.X[3] = DUMBO.L * .75; herd.C[0] = ph; herd.C[1] = open; herd.C[2] = -m.C[2] * .5; herd.C[3] = str; focus[0] = A[0]; focus[1] = A[1]; focus[2] = A[2]; herd.commit(cam);
    });
  }

  const focus = foci.glass || foci.dumbo || Object.values(foci)[0] || new Float32Array(3);
  return { objects, jobs, dive: ctx.dive, focus, foci, dbg,
    // below .5 every animal changes to its simple model; the farthest ones go first (each herd says how many must stay)
    setQuality(q) { low = q < .5; for (const [h, least] of herds) h.level(q, least); for (const f of swaps) f(); },
    start,
    update(dt, time, cam) {
      time = now = clock += dt; moved = true; alarms(dt, cam);
      if (deep) { for (const c of CUES) if (clock >= c[0] && clock - dt < c[0])  fire(cue[c[1]], true); w.W[35] = w.p.power * (1 - .55 * sm(12, 24, clock)); } // the lamp steps back when the living lights take over
      for (let i = 0; i < ups.length; i++) ups[i](dt, time, cam);
      // whoever flashed last lights up the water around it
      if (deep) { if (lit >= 0) { const a = now - born[lit], g = a < 6 ? Math.min(a * 4, 1) * Math.exp(-a * .6) : 0; w.light(2, BP[lit * 4], BP[lit * 4 + 1], BP[lit * 4 + 2], 1.0, .05 * g, .50 * g, 1.5 * g); } }
      tex.needsUpdate = true;
    } };
}
