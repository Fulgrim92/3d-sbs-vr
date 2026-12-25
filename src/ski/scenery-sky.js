// The clouds of The Descent: the sea of clouds in the valleys on all sides, scarves of cloud on the great mountains, banners of snow on their summits, high cirrus.
//
// THE SEA is a real volume with a lumpy top, walked through ray by ray. That is dear, so it is done once a picture for all twelve faces of the film: into a panorama
//   round the viewer (colour, cover, and how far away the cloud is). Every eye then only looks it up and writes the distance as depth, so rocks and slopes stand in front of the
//   cloud or in it where they should. The rays stop at the land (scenery-far.js map), so the cloud laps softly against every mountain. The two eyes share one panorama: the nearest
//   cloud is some 300 m away, where 63 mm between the eyes make a fifth of a pixel.
//   Light: air.js; droplets send most light onward (two-lobe estimate made by eye after Bohren and Huffman 1983). The clouds run about 6 times faster than life.
// SCARVES, BANNERS and CIRRUS are the sheets of peak/clouds.js with other places and sizes.
import { RGBAFormat, HalfFloatType, UnsignedByteType, RedFormat, Mesh, BufferGeometry } from 'three';
import { ORD, GLSL_BASE } from '../ocean/core.js';
import { GLSL_AIR } from '../peak/air.js';
import { Baker, geo, gridI, seen } from './scenery-kit.js';
import { C, R0, LR } from './scenery-far.js';

const RAD = Math.PI / 180, TAU = Math.PI * 2, PW = 2048, PH = 576;
// a tile of billows: rounded heads upon rounded heads. r = height, g b = its slope
const F_TILE = /*glsl*/`precision highp float;precision highp int;out vec4 o;uniform vec4 K;uniform sampler2D tH;
vec3 h3(vec2 i,float m){i=mod(i,m);uvec3 v=uvec3(uint(i.x)+uint(m)*71u,uint(i.y)+977u,uint(m));v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;return vec3(v)*(1./4294967296.);}
float dome(vec2 p,float m){p*=m;vec2 i=floor(p);float s=0.;for(int k=0;k<9;k++){vec2 j=i+vec2(k%3-1,k/3-1);vec3 h=h3(j,m);vec2 d=j+.12+.76*h.xy-p;float q=1.-dot(d,d)*(1.1+.9*h.z);if(q>0.){float e=sqrt(q)*(.5+.5*q)*(.55+.45*fract(h.z*7.7));e*=e;e*=e;s+=e*e;}}return pow(s,.125);}
void main(){vec2 u=gl_FragCoord.xy/1024.;
  if(K.x<.5){vec2 q=u+.018*vec2(sin(6.2832*(u.y*3.+.2)),sin(6.2832*(u.x*2.+.7)))+.007*vec2(sin(6.2832*u.y*7.),sin(6.2832*(u.x*8.+.3)));float a=.52,h=0.,up=1.,m=5.;for(int i=0;i<5;i++){float d=dome(q,m);h+=a*d*up;up*=.45+.6*d;a*=.47;m=floor(m*2.2+1.);}
    h*=.62+.38*sin(6.2832*(u.x+u.y+.1))*sin(6.2832*(u.x*2.-u.y+.4));o=vec4(h,0,0,1);}
  else{ivec2 i=ivec2(gl_FragCoord.xy);o=vec4(texelFetch(tH,i,0).r,0,0,1);}}`;
export const PANO = /*glsl*/`
// the panorama: angle round, and height angle, finest near the horizon
float upOf(float v){float t=v*2.-1.;return radians(-3.+17.*t+(t<0.?69.*t*t*t:0.));}
float vOf(float e){float y=degrees(e)+3.;if(y>0.)return (y/17.)*.5+.5;const float p=17./69.;float q=-y/69.,s=sqrt(p/3.);return .5-.5*2.*s*sinh(asinh(1.5*q/(p*s))/3.);}
`;
const F_PANO = GLSL_BASE.replace('gl_FragCoord', 'gl_FragCoord') + GLSL_AIR + PANO + /*glsl*/`
layout(location=0) out vec4 o;layout(location=1) out vec4 o1;
uniform sampler2D tW,tL;uniform vec4 D;
vec2 lmap(vec2 p){p-=vec2(${C[0].toFixed(1)},${C[1].toFixed(1)});float r=length(p);vec2 h=textureLod(tL,vec2(atan(p.x,p.y)*.15915494,log(max(r,1.)/${R0.toFixed(1)})/${LR.toFixed(6)}),1.).rg;return vec2(h.x+h.y-r*r*7.8e-8,r);}
float top(vec2 p,float sp){float a=textureLod(tW,(p+D.xy)/8600.,max(log2(sp*.119),0.)).r,b=textureLod(tW,(p+D.zw).yx/2300.+.37,max(log2(sp*.445),0.)).r;
  float far=smoothstep(2500.,9000.,length(p-uC.xz));return CLOUD_Y-150.+(a-.25)*mix(420.,620.,far)+(b-.35)*150.*(.35+a);}
void main(){
  vec2 u=gl_FragCoord.xy/vec2(${PW}.,${PH}.);float az=u.x*6.2831853,el=upOf(u.y);vec3 d=vec3(sin(az)*cos(el),sin(el),cos(az)*cos(el)),E=uC.xyz;
  const float HI=430.;float T=1.,Z=0.,wt=0.,t=E.y>CLOUD_Y+HI?(d.y<-1e-4?(CLOUD_Y+HI-E.y)/d.y:1e6):60.;vec3 S=vec3(0);
  float n1=.5+.5*ign(gl_FragCoord.xy),light=-1.;vec3 Lc=vec3(0),Ac=vec3(0);vec2 LX=normalize(L_SUN.xz);
  if(t<42000.){
    vec2 L=lmap(E.xz+d.xz*t);
    for(int i=0;i<52;i++){
      vec3 p=E+d*t;if(t>44000.||(d.y>0.&&p.y>CLOUD_Y+HI))break;p.y-=0.;L=lmap(p.xz);if(p.y<L.x-t*.002)break;
      float drop=t*t*7.8e-8,sp=max(t*.004,8.),y=p.y+drop,g=y-top(p.xz,sp);
      float soft=26.+t*.006,ds;
      if(g<soft*2.6){
        vec4 n=noi(vec3(p.x+D.x*3.,y*1.5,p.z+D.y*3.)/760.,max(0.,log2(t/9000.))),m=noi(vec3(p.x+D.x*3.,y*1.3+D.x*.4,p.z+D.y*3.)/210.,max(0.,log2(t/2600.)));
        g+=((n.r-.5)*2.4+(m.r-.5)*1.3*(1.-smoothstep(3000.,12000.,t)))*soft*1.5;
        float q=sat(-g/soft),lap=smoothstep(-20.,70.,y-L.x);
        if(q>0.){
          if(light<0.){ // the light on the surface that was struck: other heads, and mountains, in the way of the sun
            float k=0.;for(int j=0;j<4;j++){float s=90.*pow(2.6,float(j));vec2 a=p.xz+LX*s;k+=max(0.,top(a,sp+s*.15)-(y+20.+s*L_SUN.y/length(L_SUN.xz)))/(60.+s*.18);}
            float land=1.;for(int j=0;j<5;j++){float s=700.*pow(2.1,float(j));vec2 a=p.xz+LX*s;land=min(land,smoothstep(60.+s*.03,-60.-s*.03,lmap(a).x-(y+s*L_SUN.y/length(L_SUN.xz))));}
            float e=6.+sp;vec2 gr=vec2(top(p.xz+vec2(e*4.,0),sp)-top(p.xz-vec2(e*4.,0),sp),top(p.xz+vec2(0,e*4.),sp)-top(p.xz-vec2(0,e*4.),sp))/(8.*e);vec3 N=normalize(vec3(-gr.x,1.,-gr.y));
            light=exp(-k*1.1)*land;float c=sat(dot(d,L_SUN)),h=sat((y-CLOUD_Y+140.)/330.);
            float nl=dot(N,L_SUN);
            Lc=sunAt(p)*light*(max((nl+.30)/1.30,0.)*.36+.05*pow(c,5.)+.10*pow(c,30.));
            Ac=ambient(N)*.3183*mix(.42,1.,h)*vec3(.86,.97,1.10);
          }
          float back=pow(sat(dot(d,L_SUN)),6.);ds=max(soft*.55,t*.010);
          float a=1.-exp(-q*lap*ds/(soft*.9));vec3 c=Lc*(1.+back*2.2*sat(1.-q*1.4))+Ac;
          S+=T*a*c;Z+=T*a*t;wt+=T*a;T*=1.-a;if(T<.02){T=0.;break;}
        }else ds=max(soft*.5,t*.010);
      }else ds=clamp((g-soft*2.)*(d.y<0.?.85/(max(-d.y,.05)+.42):1.6),max(soft*.5,t*.012),t*.22+260.);
      if(i==0)ds*=n1;t+=ds;
    }
  }
  if(wt>.001){Z/=wt;S/=wt;S=haze(S,E+d*Z);S*=1.-T;}else Z=6e4;
  o=vec4(S,1.-T);o1=vec4(Z/1000.);
}`;
const V_ALL = PANO + /*glsl*/`out vec3 r;void main(){vec2 n=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.;r=uF.xyz+uR.xyz*((n.x-uP.x)*uU.w)+uU.xyz*(n.y*uF.w);gl_Position=vec4(n,.5,1);}`;
const F_ALL = PANO + /*glsl*/`in vec3 r;uniform highp sampler2D tP,tZ;
void main(){vec3 d=normalize(r);float e=asin(clamp(d.y,-1.,1.));vec2 u=vec2(atan(d.x,d.z)*.15915494,vOf(e));if(u.y>.998||u.y<.002)discard;
  // smooth interpolation (cubic B-spline in four looks), or the pixels of the panorama show
  vec2 s=vec2(${PW}.,${PH}.),x=u*s-.5,f=fract(x);x-=f;vec2 f2=f*f,f3=f2*f,w0=(1.-3.*f+3.*f2-f3)/6.,w1=(4.-6.*f2+3.*f3)/6.,w3=f3/6.,w2=1.-w0-w1-w3,a=w0+w1,b=w2+w3,p0=(x-.5+w1/a)/s,p1=(x+1.5+w3/b)/s;
  vec4 c=(textureLod(tP,p0,0.)*a.x+textureLod(tP,vec2(p1.x,p0.y),0.)*b.x)*a.y+(textureLod(tP,vec2(p0.x,p1.y),0.)*a.x+textureLod(tP,p1,0.)*b.x)*b.y;
  if(c.a<.003)discard;float z=textureLod(tZ,u,0.).r*1000.*dot(d,uF.xyz);gl_FragDepth=clamp((1.0000067-.4000013/z)*.5+.5,0.,.9999998);
  o=vec4(c.rgb+(ign(gl_FragCoord.xy)-.5)*c.rgb*.02,c.a);}`;

// ---- sheets, as in peak/clouds.js. part = place, distance they drift; color = half width, half height, seed, speed
const V_WISP = /*glsl*/`out vec3 q,Tr,In,Su,Am;out vec4 k;out vec2 uv;flat out vec4 sd;
void main(){
  float s=fract(color.z+uTime*color.w/part.w);vec3 C=part.xyz+vec3(W[10].x,0,W[10].y)*(s-.5)*part.w,f=C-uC.xyz;f.y=0.;f=normalize(f);vec3 R=vec3(f.z,0,-f.x);
  uv=position.xy;vec3 P=C+R*uv.x*color.x+vec3(0,1,0)*(uv.y+.25*sin(uv.x*2.6+color.z*40.))*color.y-f*(1.-uv.x*uv.x)*color.x*.3;
  q=vec3(uv.x*color.x,uv.y*color.y*1.6,color.z*3000.)+vec3(-uTime*color.w*.35,0,uTime*color.w*.12);
  vec3 v=P-eyeP();float D=length(v);v/=D;Tr=through(P);In=skyLut(v,.012)*(1.-Tr);Su=sunAt(P);Am=ambient(vec3(0,.6,0))*.3183;
  float c=sat(dot(v,L_SUN));k=vec4(smoothstep(0.,.22,s)*smoothstep(1.,.78,s)*smoothstep(250.,600.,D),.26+1.1*pow(c,6.)+2.4*pow(c,32.),dot(L_SUN,R),L_SUN.y);
  sd=vec4(1./(color.y*4.4),0,0,0);gl_Position=proj(P);
}`;
const F_WISP = /*glsl*/`in vec3 q,Tr,In,Su,Am;in vec4 k;in vec2 uv;flat in vec4 sd;
void main(){
  float r=dot(uv,uv),e=1.-r;if(e<=.0){o=vec4(0);return;}
  vec4 a=noi(q*sd.x*.5,0.),b=noi(q*sd.x*1.7+a.r*.35,0.),g=noi(q*sd.x*5.1+b.r*.3,0.);
  float d=(a.r-.5)*1.5+(b.r-.5)*.70+(b.b-.5)*.25+(g.r-.5)*.3+e*1.05-.60;if(d<=.0){o=vec4(0);return;}
  float u=noi((q+vec3(k.z,k.w+.25,0)*.22/sd.x)*sd.x*.5,0.).r*1.5-.75+e*.7-.55-uv.x*k.z*.5-uv.y*.25,A=1.-exp(-d*d*4.5);
  vec3 c=Su*(k.y*exp(-max(u,0.)*2.6)*(1.-.45*A)+.04)*.62+Am*(.75+.25*uv.y);
  A*=k.x*.86;o=vec4(c*Tr+In,1)*A;
}`;
const V_BAN = /*glsl*/`out vec3 c,Tr,In;out vec4 q;
void main(){
  float s=position.x,t=position.y;vec3 w=vec3(W[10].x,0,W[10].y),n=vec3(-w.z,0,w.x);float h=color.x*(.10+.90*pow(s,.75));
  vec3 P=part.xyz+w*(s*part.w-color.x*.25)+vec3(0,1,0)*(h*(t-.35)+color.x*(.32*s-.05+.10*s*sin(s*7.-uTime*.35+color.y*9.)))+n*color.x*(.5*t*s+.35*s*sin(s*5.-uTime*.27+color.y*5.));
  q=vec4(s*part.w-uTime*48.,h*t,s,t);vec3 v=P-eyeP();v=normalize(v);Tr=through(P);In=skyLut(v,.012)*(1.-Tr);float m=sat(dot(v,L_SUN));
  c=sunAt(P)*(.30+.9*pow(m,6.)+.06*t)*.75+ambient(vec3(0,.5,0))*.3183;Tr*=color.z;gl_Position=proj(P);
}`;
const F_BAN = /*glsl*/`in vec3 c,Tr,In;in vec4 q;
void main(){
  vec4 a=noi(vec3(q.x/4600.,q.y/1900.+q.z*.12,uTime*.012),0.),b=noi(vec3(q.x/2700.+a.r*.12,q.y/560.+a.b*.10,.4),0.);
  float e=1.-q.w*q.w,d=max(.40+.5*exp(-q.z*9.)+(a.r-.5)*2.4+(b.r-.5)*1.1*sqrt(q.z)+(b.b-.5)*.5,0.);d*=e*smoothstep(0.,.05,q.z)*pow(1.-q.z,1.6)*(1.6+.4*q.w);if(d<=.002){o=vec4(0);return;}
  float A=(1.-exp(-d*2.2))*smoothstep(0.,.3,e);o=vec4(c*(.62+.38*sat(.5+.6*q.w+(b.r-.5)*1.5))*Tr+In,1)*A;
}`;
const V_CIR = /*glsl*/`out vec3 d,c;out float m;
void main(){d=position;m=part.x;vec3 Q=uC.xyz+d*(6200./(d.y+.05));float k=sat(dot(d,L_SUN));
  c=(sunAt(vec3(0,3500,0))*(.17+.50*pow(k,5.)+.9*pow(k,30.))+ambient(vec3(0,-.5,0))*.12+sky(vec3(L_SUN.x,.03,L_SUN.z))*.22)*through(Q);
  gl_Position=proj(uC.xyz+d*50000.);}`;
const F_CIR = /*glsl*/`in vec3 d,c;in float m;
void main(){
  vec2 p=normalize(d).xz/(d.y+.07);p=vec2(p.x*.94+p.y*.34,p.y*.94-p.x*.34);p.x-=uTime*.004;
  vec4 a=noi(vec3(p*vec2(.07,.11),.31),0.);float x=p.x+(a.b-.5)*1.6,y=p.y+(a.r-.5)*1.5+.10*sin(p.x*1.7+a.b*5.);
  vec4 f=noi(vec3(x*.10,y*.46,.12+a.r*.3),0.),g=noi(vec3(x*.33+f.r*.25,y*1.25+f.b*.3,.7),0.);
  float A=max((f.r-.5)*1.3+(f.b-.5)*.6+(g.r-.5)*.75+(g.b-.5)*.55+(g.a-.5)*.22+(a.r-.5)*1.0+.55*m-.12,0.);A=(1.-exp(-A*A*1.5-A*.18))*m;if(A<.003){o=vec4(0);return;}
  o=vec4(c*A,A*.42);
}`;
// degrees round from C, metres away, height, half width, half height, speed (m/s)
const WISPS = [[-25, 5000, 520, 1150, 130, 17], [-14, 5600, 40, 1300, 150, 16], [-38, 5400, 1150, 900, 105, 18], [-61, 1500, -150, 480, 46, 9], [-52, 1700, 120, 420, 40, 9], [-104, 4300, 700, 1100, 130, 16], [-120, 4400, 150, 1200, 140, 16], [181, 2300, 900, 520, 60, 10], [186, 2500, 1350, 480, 50, 10], [172, 2500, 420, 560, 70, 10],
  [141, 4600, 500, 1200, 130, 15], [128, 4400, 50, 1100, 130, 15], [112, 2100, -330, 520, 60, 11], [63, 3300, -620, 800, 80, 13], [100, 8200, 700, 1700, 190, 24], [-52, 8300, 900, 1700, 200, 24], [84, 13000, 350, 2200, 240, 30], [163, 10500, 1200, 1900, 210, 26]];
const hill = (az, r, y, ...q) => [C[0] + Math.sin(az * RAD) * r, y - 25, C[1] + Math.cos(az * RAD) * r, ...q];
const BAN = [hill(-25, 6400, 3050, 3300, 760, 1), hill(181, 3150, 2050, 1500, 330, .85), hill(-108, 5200, 2620, 2300, 560, .8), hill(141, 5600, 2440, 2300, 560, .8), hill(-52, 9800, 3100, 3300, 750, .8), hill(108, 10500, 2600, 3200, 700, .7)];
const CIRRUS = [[1.9, 2.6, 3.4, 1.0, 20, 1], [-1.6, 3.6, 3.0, .9, 28, .9], [3.6, -.6, 2.6, .9, 10, .9], [-.6, .7, 1.9, .5, 30, .6], [-3.4, -1.0, 2.4, .9, 24, .7], [.8, -3.2, 2.8, .8, 16, .7], [-1.2, -1.6, 1.6, .4, 34, .5]];

export function create(ctx, land) {
  const objects = [], jobs = [], B = new Baker(ctx), tP = { value: null }, tZ = { value: null }, D = { value: new Float32Array(4) }, wd = ctx.water.windDir;
  const add = (m, order) => { const o = ctx.mesh(ctx.empty(), m, order); objects.push(o); return o; }, like = ctx.empty();
  let tile, pano, P, E = new Float32Array(24);
  jobs.push(() => { tile = B.target(1024, 1024, RedFormat, HalfFloatType, { mip: 1, wrap: 2 }); }); const pt = B.pass(F_TILE, { K: { value: new Float32Array(4) }, tH: { value: null } }); B.tiles(jobs, () => pt, () => tile, 4, 2);
  jobs.push(() => { pano = B.target(PW, PH, RGBAFormat, HalfFloatType, { linear: 1, count: 2 }); tP.value = pano.textures[0]; tZ.value = pano.textures[1];
    P = B.pass('#define FRAG 0\n#define DIVE 6\n#define CAST 0\n#define SUNLIT 1\n' + F_PANO, { ...ctx.water.uniforms, U: { value: E }, tN: ctx.tN, tW: { value: tile.texture }, tL: land.map, D }); });
  const full = new BufferGeometry(); full.setDrawRange(0, 3); full.boundingSphere = like.boundingSphere;
  const all = ctx.mesh(full, ctx.mat({ vs: V_ALL, fs: F_ALL, blend: 'mix', side: 'both', uniforms: { tP, tZ } }), ORD.MIX - 6); objects.push(all);

  const fill = (o, p, q, c, I) => { const a = { position: [p, 3] }; if (q) a.part = [q, 4]; if (c) a.color = [c, 4]; o.geometry = geo(a, I, like); };
  const cir = add(ctx.mat({ vs: V_CIR, fs: F_CIR, blend: 'mix', side: 'both' }), ORD.WATER + 2);
  jobs.push(() => { const p = [], q = [], I = [], nu = 96, nv = 18;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const e = (3 + 87 * Math.pow(j / nv, 1.5)) * RAD, a = i / nu * TAU, x = Math.sin(a) * Math.cos(e), z = Math.cos(a) * Math.cos(e), y = Math.sin(e), X = x / (y + .07), Z = z / (y + .07); let m = 0;
      for (const b of CIRRUS) { const c = Math.cos(b[4] * RAD), s = Math.sin(b[4] * RAD), dx = X - b[0], dz = Z - b[1], u = (dx * c + dz * s) / b[2], w = (dz * c - dx * s) / b[3]; m = Math.max(m, b[5] * Math.max(0, 1 - Math.pow(u * u + w * w, .8))); }
      p.push(x, y, z); q.push(m * Math.min(1, j / 2.5), 0, 0, 0); }
    const T = gridI([], 0, nu, nv); for (let k = 0; k < T.length; k += 3) if (q[T[k] * 4] + q[T[k + 1] * 4] + q[T[k + 2] * 4] > 0) I.push(T[k], T[k + 1], T[k + 2]); fill(cir, p, q, null, I); });
  const wisp = add(ctx.mat({ vs: V_WISP, fs: F_WISP, blend: 'mix', side: 'both' }), ORD.MIX - 5);
  jobs.push(() => { const p = [], q = [], c = [], I = []; WISPS.sort((a, b) => b[1] - a[1]).forEach((w, k) => { const v = p.length / 3; for (let j = 0; j <= 4; j++) for (let i = 0; i <= 10; i++) { p.push(i / 5 - 1, j / 2 - 1, 0); q.push(C[0] + Math.sin(w[0] * RAD) * w[1], w[2], C[1] + Math.cos(w[0] * RAD) * w[1], w[3] * 3.2); c.push(w[3], w[4], k * .618 % 1, w[5]); } gridI(I, v, 10, 4); }); fill(wisp, p, q, c, I); });
  const ban = add(ctx.mat({ vs: V_BAN, fs: F_BAN, blend: 'mix', side: 'both' }), ORD.MIX - 5);
  jobs.push(() => { const p = [], q = [], c = [], I = []; BAN.forEach((b, k) => { const v = p.length / 3; for (let j = 0; j <= 6; j++) for (let i = 0; i <= 24; i++) { p.push(Math.pow(i / 24, 1.3), j / 3 - 1, 0); q.push(b[0], b[1], b[2], b[3]); c.push(b[4], k * .37 + .1, b[5], 1); } gridI(I, v, 24, 6); }); fill(ban, p, q, c, I); });

  const off = (x) => x; let was = -1;
  return { objects, jobs, update(dt, t, c) {
    const d = D.value; d[0] = off(-wd[0] * 26 * t); d[1] = off(-wd[1] * 26 * t); d[2] = off(-wd[0] * 34 * t); d[3] = off(-wd[1] * 34 * t);
    if (!pano || globalThis.FILM && FILM.dry > 3) return; if (t == was) return; was = t;
    E.set([c[0], c[1], c[2], t, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 1, 1, 0, 3, 2 / PW, 2 / PH, 0, 0, 0, 0]); B.draw(P, pano);
  } };
}
