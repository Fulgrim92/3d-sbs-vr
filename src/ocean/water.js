// Ocean water: how light travels to a surface and from there to the eye, plus the water itself (surface from below, shafts, particles).
//
// GLSL every module can call (vertex or fragment shader):
//   vec3 shade(vec3 albedo, vec3 P, vec3 N, vec3 V, float gloss, float translucency, vec3 emission)
//        the whole look of a surface: sun with caustics or lamps, light of the water, wet highlight, rim light, haze to the eye.
//        P world position, N unit normal towards the eye's side, V = normalize(eyeP() - P). gloss 0 matt .. 1 polished,
//        translucency 0 .. 1 lets light through thin fins, tentacles and leaves.
//        Optional: set these globals first: gAO (1 = open, 0 = hidden from ambient light), gMir (0..1 silvery mirror, sardines),
//        gCau (caustic strength, 1), gRim (rim light, 1), gVeil (1; 0 = no shade under a body overhead, see haze).
//   vec3 glow(vec3 emission, vec3 P)     light sent out by a thing, dimmed and tinted by the water (use with blend 'add')
//   vec3 haze(vec3 colour, vec3 P)       any colour seen through the water between P and the eye, water light added (solid or mix)
//   vec3 waterLight(vec3 dir)            what the open water looks like in a direction
//   float caustic(vec3 P, float soft)    sunlight pattern at P, mean 1. soft = extra blur in metres
//   vec3 sunAt(vec3 P)                   sunlight at P without the pattern (falls off with depth, red first)
//   float flash(float t, float seed, float every)   0..1 envelope of one bioluminescent flash about every so many seconds
// For 'mix' surfaces write o = vec4(shade(...) * a, a).
//
// JS: water.surf, water.p (the numbers below for this dive), water.set() after changing them, water.light(i, x, y, z, reach, r, g, b)
// four small lamps (0..3) that light everything in the dark dives, water.lampFollow. The integrator calls water.update and water.pre.
//
// Sources. Loss of daylight with depth (Kd): Jerlov type I water, .023 at 475 nm, .051 at 525 nm, .242 at 600 nm per metre (HydroLight
// values quoted in a Stanford EE367 report, Deng 2020, read as a search summary only). Pure water absorbs least near 420 nm, .0062 per metre (Sogandares and Fry 1997).
// The beam loss used for haze adds scattering, chosen for 30 to 50 m of visibility (estimate). Ocean scattering is strongly forward: mean
// cosine .9185 for Petzold's averaged measurements (a Henyey-Greenstein fit read as a search summary only); a softer .5 lobe stands in for multiple scattering (estimate).
// Refractive index 1.333: critical angle 48.6 degrees. The sun's disc is .53 degrees wide, so its pattern blurs by about 7 mm per metre of depth.
// Marine snow sinks 17 to 100 m a day near the surface (Eos research spotlight on aggregates), that is .2 to 1.2 mm a second. Bioluminescence
// peaks at 440 to 500 nm.
import { WebGLRenderTarget, RawShaderMaterial, GLSL3, NoBlending, CustomBlending, AddEquation, OneFactor, Mesh, Camera, BufferGeometry, InstancedBufferGeometry, BufferAttribute, HalfFloatType, RGBAFormat,
  RGBFormat, UnsignedInt101111Type, RepeatWrapping, LinearFilter, LinearMipmapLinearFilter } from 'three';
import { ORD, fix } from './core.js';

// ---- the table: one row per dive, everything the integrator may tune. Colours are linear light, lengths metres, rates per metre
export const DIVES = [
  { // 0 Coral Garden
    depth: 8,                       // the surface is this far above the viewer
    c: [.17, .052, .042],           // light lost along the line of sight (red eased from .26: a film crew's white balance)
    kd: [.16, .048, .036],          // daylight lost per metre of depth
    sea: [.030, .270, .490],        // colour and strength of the light the water scatters, level with the viewer
    g: .46,                         // how strongly it scatters forward (brighter towards the sun)
    mood: [.30, .92, .50],          // how much more light comes from above than from below, on top of kd (natural log per unit of height of the look)
    sun: [2.62, 2.12, 1.86],        // sunlight on a surface level with the viewer (already partly white balanced, as a film crew would)
    up: [.29, .42, .50], down: [.29, .29, .25], // light of the water from above, and bounced from the bottom
    elev: 58, azim: 35,             // sun above the horizon and round from +z towards +x, in air
    cau: 1.0, tile: 7, shaft: 1.0, rim: 1, chop: 1, sky: [.44, .71, 1.02], disc: 30, pace: .85, snow: 1200, size: 1 },
  { // 1 Giants of the Blue
    depth: 15,
    c: [.235, .053, .037], kd: [.20, .045, .024],
    sea: [.015, .138, .400], g: .50,
    mood: [.60, 1.25, .85],
    sun: [1.75, 2.25, 2.55], up: [.10, .36, .66], down: [.012, .055, .13],
    elev: 66, azim: 20, cau: .9, tile: 11, shaft: 1.25, rim: 1.2, chop: 1.1, sky: [.55, .84, 1.18], disc: 40, pace: .72, snow: 700, size: .9 },
  { // 2 The Midnight Zone
    depth: 800,
    c: [.25, .062, .042], kd: [.24, .051, .023],
    sea: [.0005, .0034, .0125], g: .35,
    sun: [0, 0, 0], up: [.0012, .0085, .026], down: [.0004, .0016, .006],
    elev: 90, azim: 0, cau: 0, tile: 8, shaft: 0, rim: 1.4, chop: 0, sky: [0, 0, 0], disc: 0, snow: 2200, size: 1,
    lamp: [.80, .88, 1.0], power: 7.0, round: .50, cone: 42, soft: 30, back: .0017, from: [.75, .95, -.5], sparks: 1 },
  { // 3 Black Smokers
    depth: 2500,
    c: [.26, .078, .056], kd: [.24, .051, .023],
    sea: [.0004, .0014, .0032], g: .3,
    sun: [0, 0, 0], up: [.004, .011, .017], down: [.012, .007, .004],
    elev: 90, azim: 0, cau: 0, tile: 8, shaft: 0, rim: 1, chop: 0, sky: [0, 0, 0], disc: 0, snow: 2600, size: 1.1,
    lamp: [1.0, .88, .90], power: 26.0, round: .62, cone: 44, soft: 26, back: .0007, from: [1.0, 1.3, -.6], sparks: 0 }
];

export const GLSL_WATER = /*glsl*/`
uniform vec4 W[21];
uniform sampler2D tC,tW,tL;
#define wC W[0].rgb
#define wSurf W[0].w
#define wK W[1].rgb
#define wSea W[2].rgb
#define wG W[2].w
#define wL W[3].xyz
#define wTile W[3].w
#define wSun W[4].rgb
#define wUp W[5].rgb
#define wRim W[5].w
#define wDown W[6].rgb
float gAO=1.,gMir=0.,gCau=1.,gRim=1.,gVeil=1.;
// Henyey-Greenstein lobe on top of an even glow; x = cosine to the sun
float phase(float x){float g=wG,k=1.+g*g-2.*g*x;return .30+.70*(1.-g*g)/(k*sqrt(k));}
// rate at which the light of the water builds up along a ray: looking down it also gets darker, looking up brighter
vec3 rate(vec3 d){return max(wC-wK*d.y,wC*.12);}
vec3 seaTop(){return W[20].rgb;} // light of the water at the viewer's own depth
vec3 waterLight(vec3 d){
  #if SUNLIT
  // radiance falls steeply from the zenith to the nadir, and green faster than blue: turquoise overhead, indigo below
  return seaTop()*phase(dot(d,wL))*wC/rate(d)*exp(W[12].rgb*d.y*(.33-.67*d.y));
  #else
  return seaTop()*(.55+.45*d.y)*wC/rate(d);
  #endif
}
#if SUNLIT
vec3 sunAt(vec3 P){return wSun*exp(wK*min(P.y,wSurf)/max(wL.y,.3));}
vec2 cuv(vec3 P){return (P.xz-wL.xz/wL.y*(P.y-wSurf))/wTile;}
// the sun's disc and small-angle scattering soften the pattern with depth, and scattering on the way to the eye blurs it with
// distance (.003 per metre, estimate); near the surface there has been no room to focus. The disc alone would blur by .007 per metre of depth: half
  // of that is used, so that the net stays crisp (artistic)
float caustic(vec3 P,float soft){
  float dp=max(wSurf-P.y,0.),D=distance(P,uC.xyz),b=.0035*dp+soft+.003*D,l=log2(max(b*1.2,pix(D))*256./wTile+1e-6);
  float k=textureLod(tC,cuv(P),max(l,0.)).r;
  // waves come in groups: the net is strong in one place and faint a few metres on, and wanders slowly
  float gr=.84+.36*sin(P.x*.83+P.z*.47+uTime*.21)*sin(P.z*.71-P.x*.39-uTime*.16);
  k=(k-1.)*W[1].w*gCau*gr*smoothstep(0.,2.5,dp)*exp(-dp*.022);
  return max(1.+(k>0.?k/(1.+.26*k):k*.92),0.);
}
#else
vec3 sunAt(vec3 P){return vec3(0);}
float caustic(vec3 P,float soft){return 1.;}
#endif
#if !SUNLIT
// light of the explorer's lamp and the four small lamps on a surface; w = wrap for translucent things
vec3 lampOn(vec3 P){vec3 l=W[8].xyz-P;float r2=dot(l,l),r=sqrt(r2+1e-6);
  return W[10].rgb*(W[8].w*mix(W[11].w,1.,smoothstep(W[9].w,W[7].w,dot(-l/r,W[9].xyz)))/(r2+1.5))*exp(-wC*r);}
#endif
// light the lamp makes the water itself scatter back, from the eye out to distance D
vec3 lampBeam(vec3 d,float D){
  #if SUNLIT
  return vec3(0);
  #else
  vec3 l=W[8].xyz-eyeP();float b=dot(l,d),h=sqrt(max(dot(l,l)-b*b,0.)+1.1);
  float a=(atan((D-b)/h)+atan(b/h))/h,t=min(3.5,D*.6);
  float k=smoothstep(W[9].w-.22,1.,dot(normalize(d*t-l),W[9].xyz));
  return W[10].rgb*W[8].w*W[10].w*a*k*exp(-wC*3.);
  #endif
}
vec3 haze(vec3 col,vec3 P){
  vec3 v=P-eyeP();float D=sqrt(dot(v,v)+1e-8);vec3 d=v/D,w=waterLight(d)*(1.-exp(-rate(d)*D));
  #if SUNLIT
  // a body overhead shades the water below itself, so less light is scattered in front of it and it stands dark against the sky (.35 is an estimate)
  w*=1.-.65*gVeil*smoothstep(.2,.8,d.y)*smoothstep(24.,9.,D);
  #endif
  return col*exp(-wC*D)+w+lampBeam(d,D);
}
vec3 glow(vec3 e,vec3 P){return e*exp(-wC*distance(P,eyeP()));}
vec3 shade(vec3 alb,vec3 P,vec3 N,vec3 V,float gloss,float tl,vec3 em){
  float nv=sat(dot(N,V)),fr=sq(sq(1.-nv)),F=.03+.97*fr*(1.-nv)*(1.-.45*fr),shin=exp2(3.+6.5*gloss),up=N.y*.5+.5;
  vec3 R=reflect(-V,N),col,spec;
  vec3 amb=mix(wDown,wUp,up*up*(3.-2.*up))*exp(wK*clamp(P.y,-30.,wSurf)*.8);
  vec3 body=alb*(1.-.85*gMir);
  col=body*amb*gAO;
  fr*=1.15/(1.+2.4*fr);
  #if SUNLIT
  float nl=dot(N,wL),lit=max(nl,0.)*(1.-.5*tl)+tl*(.22+.45*max(-nl,0.)),nh=max(dot(N,nrm(wL+V)),0.);
  // where the sun only grazes a surface its rays are spread out, and so is their pattern
  gCau*=.25+.75*smoothstep(-.1,.75,nl);float k=caustic(P+N*.004,0.);vec3 S=sunAt(P)*k;
  // light that passes through thin tissue comes out more strongly coloured
  col+=S*(body*max(nl,0.)*(1.-.5*tl)+body*mix(vec3(1),sqrt(alb+.02),.6)*tl*(.22+.45*max(-nl,0.)+.5*sq(sq(max(-dot(V,wL),0.)))))*.55*(.4+.6*gAO);
  spec=S*(pow(nh,shin)*(.05+.95*F)*(.15+shin*.018)*gloss*max(sign(nl),0.));
  vec3 env=waterLight(R)*smoothstep(-.7,.2,R.y)+wUp*smoothstep(.45,.95,R.y)*1.4;
  col+=spec+env*mix(F*gloss*.6,.75,gMir)*gAO*mix(vec3(1),alb*1.6+.12,gMir);
  if(gMir>0.)col+=S*pow(nh,20.)*gMir*.7;
  // light arriving from behind the animal wraps round its edge
  col+=(waterLight(-V)*.55+S*.07*max(dot(wL,-V)*.5+.5,0.))*fr*wRim*gRim*(.35+.65*up)*(.5+.5*gAO);
  #else
  spec=vec3(0);
  vec3 L0=W[8].xyz-P,ld=nrm(L0),E=lampOn(P);float nl=dot(N,ld),nh=max(dot(N,nrm(ld+V)),0.);
  col+=E*(body*(max(nl,0.)*(1.-.5*tl)+tl*(.25+.6*max(-nl,0.)))*(.35+.65*gAO));spec=E*pow(nh,shin)*(.05+.95*F)*(.12+shin*.016)*gloss;
  if(gMir>0.)spec+=E*gMir*(pow(nh,18.)*1.6+.12);
  for(int i=0;i<4;i++){vec4 g=W[12+i];vec3 l=g.xyz-P;float r2=dot(l,l),r=sqrt(r2+1e-6);
    if(g.w>0.){vec3 e=W[16+i].rgb*exp(-wC*r)/(1.+r2*12./(g.w*g.w))*smoothstep(g.w*2.,g.w*.5,r);l/=r;float q=dot(N,l);
      col+=e*(body*(max(q*.8+.2,0.)*(1.-.5*tl)+tl*(.25+.6*max(-q,0.))));spec+=e*pow(max(dot(N,nrm(l+V)),0.),shin)*(.05+.95*F)*(.12+shin*.016)*gloss;}}
  col+=spec+(wUp*(.25+1.1*up)+E*.05)*fr*wRim*gRim;
  #endif
  return haze(col+em,P);
}
// quick rise, slow fade
float flash(float t,float seed,float every){float x=t/every+seed*17.31,c=floor(x);x=(x-c)*every;float d=h11(c+seed*91.7)*every*.6;x-=d;return x<0.?0.:min(x*6.,1.)*exp(-max(x-.17,0.)*2.2);}
`;

// ---- waves. One tile of sea, made of real gravity-capillary waves that repeat over the tile, moving by their own dispersion relation
const NW = 18;
const V_TRI = /*glsl*/`precision highp float;out vec2 n;void main(){n=vec2(gl_VertexID&1,gl_VertexID>>1)*2.;gl_Position=vec4(n*2.-1.,0,1);}`;
const F_WAVES = /*glsl*/`precision highp float;in vec2 n;out vec4 o;uniform vec4 K[${NW}]; // direction (repeats per tile), slope, phase
void main(){vec3 s=vec3(0);for(int i=0;i<${NW};i++){vec4 k=K[i];float a=6.2831853*dot(k.xy,n)+k.w,c=cos(a),l=length(k.xy);s+=vec3(k.xy/l*c,sin(a)/(6.2831853*l))*k.z;}o=vec4(s,1);}`;
// light through that sea: a fine net of rays, bent at the surface, lands on a plane; each mesh is as bright as it has shrunk
const V_CAUS = /*glsl*/`precision highp float;uniform sampler2D tW;uniform vec3 S;out vec2 a;out vec2 b; // S = net cells, reach in tiles per unit slope, margin
void main(){int m=int(S.x);ivec2 c=ivec2(gl_VertexID%(m+1),gl_VertexID/(m+1));vec2 g=(vec2(c)/S.x)*(1.+2.*S.z)-S.z;
  vec2 s=textureLod(tW,g,0.).xy;a=g;b=g-s*S.y;gl_Position=vec4(b*2.-1.,0,1);}`;
const F_CAUS = /*glsl*/`precision highp float;in vec2 a;in vec2 b;out vec4 o;
void main(){vec2 x=dFdx(a),y=dFdy(a),u=dFdx(b),v=dFdy(b);float k=abs(x.x*y.y-x.y*y.x)/max(abs(u.x*v.y-u.y*v.x),1e-12);o=vec4(vec3(min(k,14.)),1);}`;

// ---- what lies behind everything: open water, the surface from below, shafts of light
// Sunlit seas: a globe of directions whose pole is the sun. Columns of light run along the sun's rays, so in perspective they all meet at the sun,
// and at the point opposite: along a meridian of this globe one always looks through the same columns. The light is summed at the corners,
// sharp from meridian to meridian and spread smoothly along them. A pixel then costs four texture reads looking up at the waves and none anywhere else.
// Dark seas: the corners of a 56 x 42 grid on the screen do
const BX = 56, BY = 42, GP = 180, GT = 22, RAY = 9;
const V_BACK = /*glsl*/`out vec3 r,w;
#if SUNLIT
void main(){
  const float DP=6.2831853/${GP}.;
  float ph=float(gl_VertexID%${GP + 1})*DP,th=float(gl_VertexID/${GP + 1})/${GT}.*3.14159265;
  vec3 X=nrm(cross(wL,vec3(.31,.0,.95))),Z=cross(X,wL),d=wL*cos(th)+(X*cos(ph)+Z*sin(ph))*sin(th),e=eyeP();
  vec3 v=vec3(dot(d,uR.xyz),dot(d,uU.xyz),dot(d,uF.xyz));vec4 q=projV(v);gl_Position=vec4(q.xy,v.z*.999999,v.z);r=d;w=vec3(0);
  // nothing to do for corners well outside the picture
  float m=max(v.z,0.);if(v.z<-.3||abs(v.x)>(uU.w*(1.+abs(uP.x)))*m*1.3+.3||abs(v.y)>uF.w*m*1.3+.3)return;
  vec3 k=rate(d);float D=400.,dep=wSurf-e.y;if(d.y>.02&&dep>0.)D=dep/d.y;
  // the ray crosses the columns sideways in this direction, at sp metres for each metre of its length
  vec2 st=d.xz-wL.xz/wL.y*d.y;float sp=max(length(st),1e-4),T=1./(wTile*2.2);st/=sp;vec2 u0=(e.xz-wL.xz/wL.y*(e.y-wSurf))*T;
  // the columns are read at fixed distances to the side, each only as sharp as the meridians there are apart, and weighed by how much of the light they send arrives
  float a=0.,wg=0.,g=0.,E0=1.;int n=int(W[4].w);
  for(int i=0;i<n;i++){
    float g1=(g+.30)*1.62,t1=i==n-1?D:min(g1/sp,D),E1=exp(-k.g*t1),c=(g+g1)*.5,z=(i&1)==1?2.3:1.;
    float o=(E0-E1)*smoothstep(0.,4.,wSurf-e.y-d.y*min(c/sp,D));
    a+=o*(textureLod(tL,(u0+st*c*T)*z+.37*z,log2(max(max(c*DP*1.45,.17)*z*T*96.,1.))).r-1.);wg+=o;E0=E1;g=g1;}
  float sh=a/max(wg,.05);sh*=W[6].w*smoothstep(-1.2,.3,dot(d,wL))*(1.-.6*smoothstep(.5,.95,d.y));sh=sh>0.?sh:sh/(1.-1.1*sh);
  w=waterLight(d)*(1.-exp(-k*D))*max(1.+sh*vec3(.7,1.08,1.),0.);
}
#else
void main(){
  vec2 n=vec2(gl_VertexID%${BX + 1},gl_VertexID/${BX + 1})/vec2(${BX},${BY})*2.-1.;gl_Position=vec4(n,1,1);
  // darkness, with slow clouds of slightly thicker water in the lamp
  vec3 d=rayN(n),e=eyeP();r=d;w=waterLight(d)+lampBeam(d,60.)*(.55+.9*noi(d*.33+e*.02+vec3(0,uTime*.0015,0),2.).r);
}
#endif
`;
const F_BACK = /*glsl*/`in vec3 r,w;
#if SUNLIT
vec3 skyL(vec3 r){
  // clear sky seen through the surface: deep above, pale at the horizon, and the glare round the sun
  float s=max(dot(r,W[11].xyz),0.);
  vec3 c=W[7].rgb*mix(vec3(1.25,1.12,1.),vec3(.55,.80,1.),sqrt(sat(r.y)));
  return c+vec3(1.,.95,.84)*(W[7].w*exp((s-1.)*900.)+W[7].w*.16*exp((s-1.)*70.)+.32*exp((s-1.)*9.));
}
#endif
void main(){
  vec3 col=w;
  #if SUNLIT
  vec3 d=normalize(r),e=eyeP();float dep=wSurf-e.y,D=dep/max(d.y,1e-3);
  // further off than five times the reach of blue-green light the waves are lost in the haze
  if(d.y>.02&&dep>0.&&D*min(wC.g,wC.b)<5.){
    vec3 Q=e+d*D;float px=pix(D)/d.y,l=log2(px*18.3+1e-6);
    // three sizes of the same sea at odd angles, so no repeat shows
    vec2 q=Q.xz;vec2 s=textureLod(tW,q/7.,max(l,0.)).xy*.62;
    s+=(textureLod(tW,vec2(q.x*.8+q.y*.6,q.y*.8-q.x*.6)/19.+.31,max(l-1.4,0.)).xy)*.55;
    s+=(textureLod(tW,vec2(q.x*.6-q.y*.8,q.y*.6+q.x*.8)/47.+uTime*vec2(.006,.004),max(l-2.7,0.)).xy)*.42;
    s*=W[11].w;
    vec3 N=normalize(vec3(-s.x,1.,-s.y));float ci=min(dot(d,N),1.),k2=1.-1.7769*(1.-ci*ci);
    float ct=sqrt(max(k2,0.));vec3 rs=normalize(1.333*d+(ct-1.333*ci)*N);
    float g=1.-min(ct,1.),F=.02+.98*g*g*sqrt(g),in1=smoothstep(-.05-.06*min(px,1.),.16+.2*min(px,1.),k2);
    vec3 m=reflect(d,-N);vec3 mir=waterLight(normalize(vec3(m.x,-abs(m.y),m.z)))*(.36+1.25*sat(.5+(s.x*wL.x+s.y*wL.z)*3.5))+wDown*.10;
    // every ripple is a small lens for the sky behind it
    float lens=textureLod(tC,(q-.4*s)/7.,max(l+.6,1.2)).r;
    col+=mix(mir,skyL(rs)*(1.-F)*(.38+.52*min(lens,4.))+mir*F,in1)*exp(-wC*D);
  }
  #endif
  o=vec4(max(col*(1.+(ign(gl_FragCoord.xy)-.5)*.045),0.),1);
}`;
// a few near columns of light with real depth, anchored in the water and turned about their own axis towards the viewer
const SROW = 7;
const V_SHAFT = /*glsl*/`out vec2 q;out vec3 c;
void main(){
  vec3 h=h31(float(gl_InstanceID)*7.13+3.);const float B=18.;
  vec2 xz=mod(h.xy*B-uC.xz,B)-.5*B+uC.xz;float r=length(xz-uC.xz);
  vec3 m=vec3(xz.x,0.,xz.y),ax=wL,sd=nrm(cross(ax,m-uC.xyz));
  float w=mix(.14,.62,h.z*h.z),x=float(gl_VertexID&1)*2.-1.,y=float(gl_VertexID>>1)/float(${SROW});
  float up=(wSurf-m.y)/ax.y*.96;vec3 P=m+ax*mix(-9.,up,y)+sd*x*w;
  float k=textureLod(tL,cuv(m)*.6,log2(max(w*60./wTile,2.))).r;
  float b=min(max(k-.95,0.)*1.4,.9)*smoothstep(1.6,3.6,r)*smoothstep(B*.5,B*.36,r);
  vec3 v=P-eyeP();float D=length(v);q=vec2(x,y);
  c=seaTop()*phase(dot(v/max(D,1e-3),wL)*.8)*exp(wK*(P.y-uC.y)*.5)*exp(-wC*D)*(b*W[6].w*.13);
  gl_Position=b>.004?proj(P):vec4(2,2,2,1);
}`;
const F_SHAFT = /*glsl*/`in vec2 q;in vec3 c;
void main(){float x=1.-q.x*q.x;o=vec4(c*(x*x*x*smoothstep(0.,.45,q.y)*(1.-.35*smoothstep(.75,1.,q.y))),0);}`;

// ---- specks in the water: a box of them that wraps round the viewer, drifting with the water and sinking very slowly
const V_SNOW = /*glsl*/`uniform vec4 N;flat out vec4 c;
void main(){
  float id=float(gl_VertexID);vec3 h=h31(id+1.7),g=h31(id*1.31+77.);
  const float B=7.5;
  // current about 2 cm/s, sway from the waves above in shallow water, sinking .2 to 1.2 mm/s
  vec3 dr=vec3(.021,-(.0002+.001*g.x),.013)*uTime+.05*vec3(sin(uTime*.31+h.y*40.),.6*sin(uTime*.23+h.z*40.),cos(uTime*.27+h.x*40.));
  #if SUNLIT
  dr.xz+=.05*vec2(sin(uTime*.9+h.z*2.),cos(uTime*.8))*exp(-(wSurf-uC.y)*.12);
  #endif
  vec3 P=mod(h*B+dr-uC.xyz,B)-.5*B+uC.xyz;vec3 v=toView(P);float D=length(v);
  float s=.0014+.0046*g.y*g.y*g.y,px=s*N.x*2./max(pix(D),1e-5),sz=clamp(px*1.5,2.6,18.);
  float a=min(px*px*2.2/(sz*sz),1.)*(px>6.?36./(px*px)*.6+.4:1.)*smoothstep(.45,1.1,D)*smoothstep(B*.5,B*.33,D);
  vec3 e,d=nrm(P-uC.xyz);
  #if SUNLIT
  // they light up where they drift through a shaft
  float x=dot(d,wL),k=max(textureLod(tL,cuv(P)*.6,2.).r,0.);e=sunAt(P)*caustic(P,.02)*(.35+.65*k*k)*(.24+1.8*pow(max(x*.5+.5,0.),5.))+wUp*.8;
  #else
  e=lampOn(P)*(.8+1.6*g.z)*2.2+wUp*.8;
  for(int i=0;i<4;i++)if(W[12+i].w>0.){float r=distance(P,W[12+i].xyz);e+=W[16+i].rgb*.5/(1.+r*r*12./sq(W[12+i].w));}
  #endif
  e/=1.+.45*max(e.r,max(e.g,e.b));
  c=vec4(glow(e,P)*a,0);
  #if !SUNLIT
  // now and then a tiny creature flashes blue
  float f=N.y*step(.93,g.z)*flash(uTime,h.x,23.);if(f>.003){float p2=.004/max(pix(D),1e-5);sz=clamp(p2*3.,2.5,16.);c=vec4(glow(vec3(.06,.42,1.)*5.*f,P)*min(p2*p2*9./(sz*sz),1.)*smoothstep(.45,1.,D)*smoothstep(B*.5,B*.33,D),1);}
  #endif
  gl_PointSize=sz;gl_Position=max(max(c.r,c.g),c.b)>.0008&&v.z>.05?projV(v):vec4(2,2,2,1);
}`;
const F_SNOW = /*glsl*/`flat in vec4 c;void main(){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);o=vec4(c.rgb*(c.w>0.?exp(-r*4.):exp(-r*2.2))*max(1.-r,0.)*1.5,0);}`;

// ---- a ring at zero depth hides what the lens can never show, before anything is shaded
export const V_MASK = /*glsl*/`void main(){float a=float(gl_VertexID>>1)*6.2831853/48.,e=sqrt(max(uQ.y,0.)),r=(gl_VertexID&1)==0?e*1.0022:max(4.,e*4.);
  vec2 p=vec2(cos(a),sin(a))*r;gl_Position=uQ.y>0.?vec4(p.x/uU.w+uP.x,p.y/uF.w,-1,1):vec4(2,2,2,1);}`;

const cam = new Camera(); cam.matrixAutoUpdate = cam.matrixWorldAutoUpdate = false;
let shared = null; // the light maps are the same for every dive and drawn once per frame

// index list of a grid of a x b cells whose corners the vertex shader places from gl_VertexID
function net(a, b) {
  const I = new Uint16Array(a * b * 6); for (let y = 0, k = 0; y < b; y++) for (let x = 0; x < a; x++) { const v = y * (a + 1) + x; I[k++] = v; I[k++] = v + 1; I[k++] = v + a + 1; I[k++] = v + a + 1; I[k++] = v + 1; I[k++] = v + a + 2; }
  const g = new BufferGeometry(); g.setIndex(new BufferAttribute(I, 1)); return g;
}
// one sea: its slopes, and the light it throws. cells = net size, res = pixels of the light map, most = waves used
function sea(rr, cells, wres, res, most) {
  const HDR = rr.extensions.has('EXT_color_buffer_float') ? { format: RGBFormat, type: UnsignedInt101111Type, internalFormat: 'R11F_G11F_B10F' } : { format: RGBAFormat, type: HalfFloatType };
  const K = new Float32Array(NW * 4), f0 = new Float32Array(NW), wv = new Float32Array(NW); let a = 12345 + most; const rnd = () => (a = (a * 48271) % 2147483647) / 2147483647;
  // wavelengths from 1/2 to 1/15 of a 7 m tile, spread round the wind; slopes chosen so the sea focuses at a few metres
  for (let i = 0; i < NW; i++) {
    const l = 2 + 12.5 * Math.pow((i + .5) / NW, 1.25), th = .5 + (i % 2 ? 1 : -1) * (.25 + 1.35 * rnd()); let x = Math.round(l * Math.cos(th)), y = Math.round(l * Math.sin(th)); if (!x && !y) x = 2;
    const m = Math.hypot(x, y), k = 2 * Math.PI * m / 7; K[i * 4] = x; K[i * 4 + 1] = y; K[i * 4 + 2] = i < most ? .058 * Math.pow(m / 5, -.35) : 0; f0[i] = rnd() * 6.283;
    wv[i] = Math.sqrt(9.81 * k + 7.3e-5 * k * k * k); // gravity and surface tension
  }
  const wT = new WebGLRenderTarget(wres, wres, { type: HalfFloatType, format: RGBAFormat, wrapS: RepeatWrapping, wrapT: RepeatWrapping, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, depthBuffer: false });
  const cT = new WebGLRenderTarget(res, res, { ...HDR, wrapS: RepeatWrapping, wrapT: RepeatWrapping, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, depthBuffer: false });
  const raw = (vs, fs, uniforms, add) => new RawShaderMaterial({ glslVersion: GLSL3, vertexShader: vs, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false, blending: add ? CustomBlending : NoBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneFactor, transparent: !!add, side: 2 });
  const tri = new BufferGeometry(); tri.setDrawRange(0, 3);
  const waves = fix(new Mesh(tri, raw(V_TRI, F_WAVES, { K: { value: K } })), 0);
  // reach: at depth d a ray is moved by d (1 - 1/1.333) slope; 5.2 m of water over a 7 m tile
  const caus = fix(new Mesh(net(cells, cells), raw(V_CAUS, F_CAUS, { tW: { value: wT.texture }, S: { value: new Float32Array([cells, 5.2 * .25 / 7, .11]) } }, true)), 0);
  const nets = { [cells]: caus.geometry };
  return { wT, cT, cells(n) { caus.geometry = nets[n] || (nets[n] = fix(new Mesh(net(n, n)), 0).geometry); caus.material.uniforms.S.value[0] = n; }, draw(t) {
    for (let i = 0; i < NW; i++) K[i * 4 + 3] = (f0[i] - wv[i] * t) % 6.2831853;
    rr.setRenderTarget(wT); rr.render(waves, cam); rr.setRenderTarget(cT); rr.clear(true, false, false); rr.render(caus, cam);
  } };
}
function makeMaps(rr) {
  const live = sea(rr, 128, 128, 256, NW), slow = sea(rr, 64, 64, 96, 11); let last = -1, turn = 0;
  // shafts follow the long, slow waves: columns that flicker at the pace of ripples would be tiring to look at. They change so little that every third frame is enough
  return { live, slow, setQuality(q) { live.cells(q < .5 ? 64 : q < .8 ? 96 : 128); }, draw(t, pace) { if (t === last) return; last = t; live.draw(t * pace); if (turn++ % 3 == 0) slow.draw(t * pace * .12); rr.setRenderTarget(null); } };
}

export function createWater(ctx, over) {
  const p = { ...DIVES[ctx.dive], ...over }, W = new Float32Array(84), sunny = ctx.dive < 2, rr = ctx.rr;
  if (sunny && !shared) shared = makeMaps(rr);
  const uniforms = { W: { value: W }, tC: { value: sunny ? shared.live.cT.texture : null }, tW: { value: sunny ? shared.live.wT.texture : null }, tL: { value: sunny ? shared.slow.cT.texture : null } };
  const w = { p, W, uniforms, surf: p.depth, objects: [], jobs: [], lampFollow: true, set, light, update, setQuality, pre() { if (sunny) shared.draw(ctx.U.value[3], p.pace); } };
  ctx.water = w; // the materials below need it
  function set() {
    const v3 = (i, a, s) => { W[i * 4] = a[0]; W[i * 4 + 1] = a[1]; W[i * 4 + 2] = a[2]; if (s != null) W[i * 4 + 3] = s; };
    const el = p.elev * Math.PI / 180, az = p.azim * Math.PI / 180, ce = Math.cos(el), r = ce / 1.333, y = Math.sqrt(1 - r * r); // Snell's law at a flat surface
    v3(0, p.c, p.depth); v3(1, p.kd, p.cau); v3(2, p.sea, p.g); v3(3, [Math.sin(az) * r, y, Math.cos(az) * r], p.tile); v3(4, p.sun, RAY); if (sunny) v3(12, p.mood); v3(5, p.up, p.rim); v3(6, p.down, p.shaft);
    v3(7, p.sky, p.disc); v3(11, [Math.sin(az) * ce, Math.sin(el), Math.cos(az) * ce], p.chop);
    if (p.lamp) { W[7 * 4 + 3] = Math.cos(Math.max(2, p.cone - p.soft) * Math.PI / 180); W[39] = Math.cos(p.cone * Math.PI / 180); W[35] = p.power; v3(10, p.lamp, p.back); W[47] = p.round ?? .12; } // round: how much of the lamp's light also goes to the sides and behind
  }
  set();
  // small lamp i: position, reach in metres, colour times strength
  function light(i, x, y, z, reach, r, g, b) { const k = 48 + i * 4, j = 64 + i * 4; W[k] = x; W[k + 1] = y; W[k + 2] = z; W[k + 3] = reach; W[j] = r; W[j + 1] = g; W[j + 2] = b; }
  let dx = 0, dy = 0, dz = 0;
  function update(dt, time, cam) {
    const y = Math.max(-40, Math.min(40, cam[1])); W[80] = W[8] * Math.exp(W[4] * y); W[81] = W[9] * Math.exp(W[5] * y); W[82] = W[10] * Math.exp(W[6] * y);
    if (!p.lamp || !w.lampFollow) return;
    // the lamp sits above the viewer's right shoulder and lags behind the gaze like a hand-held light
    const k = dx || dy || dz ? 1 - Math.exp(-dt * 2.2) : 1; dx += (cam[3] - dx) * k; dy += (cam[4] - dy) * k; dz += (cam[5] - dz) * k;
    let h = Math.sqrt(dx * dx + dz * dz); if (h < .05) h = .05; const rx = dz / h, rz = -dx / h, fx = dx / h, fz = dz / h, f = p.from;
    const X = W[32] = cam[0] + rx * f[0] + fx * f[2], Y = W[33] = cam[1] + f[1], Z = W[34] = cam[2] + rz * f[0] + fz * f[2];
    // aimed so the beam meets the gaze about 5 m out
    const ax = cam[0] + dx * 5 - X, ay = cam[1] + dy * 5 - Y, az = cam[2] + dz * 5 - Z, l = 1 / Math.sqrt(ax * ax + ay * ay + az * az); W[36] = ax * l; W[37] = ay * l; W[38] = az * l;
  }
  const count = (g, a) => { g.setDrawRange(0, a); return g; }, N = new Float32Array([p.size, p.sparks || 0, 0, 0]);
  const ring = new BufferGeometry(), ri = []; for (let i = 0; i < 48; i++) ri.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); ring.setIndex(new BufferAttribute(new Uint16Array(ri), 1));
  const mm = ctx.mat({ vs: V_MASK, fs: 'void main(){o=vec4(0);}', side: 'both' }); mm.colorWrite = false; mm.depthFunc = 1; // always
  const mb = ctx.mat({ vs: V_BACK, fs: F_BACK, side: 'both' }); mb.depthWrite = false;
  const snow = ctx.mesh(count(new BufferGeometry(), p.snow), ctx.mat({ vs: V_SNOW, fs: F_SNOW, blend: 'add', uniforms: { N: { value: N } } }), ORD.SNOW, true);
  w.objects.push(ctx.mesh(ring, mm, ORD.MASK), ctx.mesh(sunny ? net(GP, GT) : net(BX, BY), mb, ORD.WATER), snow);
  if (sunny && p.shaft > 0) {
    const g = new InstancedBufferGeometry(); g.setIndex(net(1, SROW).index); g.instanceCount = 26;
    w.objects.push(ctx.mesh(g, ctx.mat({ vs: V_SHAFT, fs: F_SHAFT, blend: 'add' }), ORD.SHAFT)); w.shaft = g;
  }
  function setQuality(q) { snow.geometry.setDrawRange(0, Math.round(p.snow * (.4 + .6 * q))); if (w.shaft) w.shaft.instanceCount = Math.round(10 + 16 * q); if (sunny) { W[19] = q < .5 ? 7 : RAY; shared.setQuality(q); } }
  return w;
}
