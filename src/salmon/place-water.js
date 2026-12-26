// The Salmon Run: the water. The quiet inlet that mirrors its walls, the clear river with its current, riffles and lines of foam, the pool, and all of it seen from below;
// rings, wakes and white water where animals break the surface (ctx.water.event, ctx.water.wake). The falls have a file of their own.
import { HalfFloatType, RGBAFormat, InstancedBufferGeometry } from 'three';
import { ORD } from '../ocean/core.js';
import { ground, water, mid, wide, lip, ease, flow, STONES } from './ride.js';
import { geo, cullHull, Baker } from './kit.js';
import { NRING, NWAKE, NDROP } from './light.js';

// where the water runs: speed in m/s along x and z, how white it is, how deep. It streams round the boulders as round a cylinder, and leaves foam behind them
export function current(x, z, o) {
  const dz = .5, sx = (mid(z + dz) - mid(z - dz)), side = x < mid(z) ? -1 : 1, u = Math.abs(x - mid(z)) / wide(z, side), dep = Math.max(0, water(x, z) - ground(x, z)), L = lip(x), below = z < L;
  let v = z < 130 ? 0 : (below ? .85 * ease(128, 152, z) : .45 + .5 * ease(240, 231, z)) * Math.max(0, 1 - u ** 4) * (.55 + .6 * ease(1.3, .35, dep)) * (dep > 0 ? 1 : 0); if (below) v *= 1 + .5 * ease(218, 228, z);
  let X = -v * sx, Zv = -v, foam = 0; const rif = ease(.42, .12, dep) * ease(.0, .06, dep) * ease(145, 156, z); foam += rif * .42 * (z < 240 ? 1 : .25);
  if (z > 145) for (const s of STONES) { const dx = x - s[0], dy = z - s[2], r = s[3] * .95, d2 = dx * dx + dy * dy; if (d2 > 90) continue; if (s[2] > L && below || s[2] < L && !below) continue; const q = r * r / Math.max(d2, r * r * .8), c = dx * X + dy * Zv; // a cylinder in a stream
      const U = X, Q = Zv; X += (U - 2 * c * dx / Math.max(d2, .01)) * q; Zv += (Q - 2 * c * dy / Math.max(d2, .01)) * q;
      const dw = -dy, w = Math.abs(dx) - r * .55 - dw * .06; if (dw > 0) { const e = Math.exp(-dw * .30); X += U * -.0; Zv -= Zv * .75 * ease(.5, -.2, w) * ease(5, 1, dw); foam += e * (.62 * Math.exp(-((w / .28) ** 2)) + .18 * ease(.2, -.2, w)); } else foam += .75 * Math.exp(-(((Math.sqrt(d2) - r) / .22) ** 2)); }
  if (below) { const d = L - z; foam += (1.05 * ease(3.6, .4, d) + .42 * ease(12, 2, d)) * (.45 + .7 * flow(x)) * ease(-14, -12, x) * ease(14.5, 12.5, x); } else foam += .25 * ease(1.2, .1, z - L) * flow(x);
  o[0] = X; o[1] = Zv; o[2] = Math.min(1, foam); o[3] = dep; return o; }

// ---- lace of foam and small slopes, painted once: r threads, g froth, ba slopes of small ripples
const F_LACE = /*glsl*/`precision highp float;precision highp int;precision highp sampler3D;out vec4 o;uniform sampler3D tN;
uvec3 pg(uvec3 v){v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;return v;}
vec2 h2(vec2 i){return vec2(pg(uvec3(ivec2(i)+4096,77)).xy)*(1./4294967296.);}
float cell(vec2 p,float n){p*=n;vec2 i=floor(p),f=p-i;float a=9.,b=9.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(x,y),q=g+.08+.84*h2(mod(i+g,n)+n*3.)-f;float d=length(q);if(d<a){b=a;a=d;}else b=min(b,d);}return b-a;}
float hr(vec2 p){vec4 a=textureLod(tN,vec3(p*2.,.4),0.),b=textureLod(tN,vec3(p*5.+.13*a.rb,.8),0.),c=textureLod(tN,vec3(p*13.+.1*b.rb,.2),0.);return a.r+.42*b.r+.15*c.r;}
void main(){
  vec2 p=gl_FragCoord.xy/1024.;vec4 a=textureLod(tN,vec3(p*2.,.31),0.),b=textureLod(tN,vec3(p*5.+.2,.73),0.),g=textureLod(tN,vec3(p*13.,.5),0.);vec2 w=p+(a.rb-.5)*.085+(b.br-.5)*.030+(g.rb-.5)*.006;
  float l1=exp(-cell(w,6.)*9.),l2=exp(-cell(w+.13,13.)*6.5),l3=exp(-cell(w+.31,31.)*5.),l4=exp(-cell(w+.31,71.)*4.);
  float f=max(l1,max(l2*.86,max(l3*.68,l4*.5)))*(.72+.5*a.b)+.22*(b.r-.5)+.12*(g.a-.5);const float e=1./512.;
  o=vec4(f,l4*.5+g.a*.5,(hr(p+vec2(e,0))-hr(p-vec2(e,0)))*256.*.25,(hr(p+vec2(0,e))-hr(p-vec2(0,e)))*256.*.25);}`;

export const GLSL_RINGS = /*glsl*/`
// slope of the rings that spread from what broke the surface at q, and white water there (z)
vec3 rings(vec2 q){vec3 s=vec3(0);
  for(int i=0;i<NRING;i++){if(Rk[i].w<.5)break;vec4 g=Rg[i];vec2 d=q-g.xy;float t=g.z,k=Rk[i].x;if(q.y>150.)d.y+=.6*t;float r=length(d)+1e-3,sz=g.w,reach=(k>2.5&&k<3.5?1.6:1.)*(1.2+1.5*t)*(.6+.5*sqrt(sz));if(r>reach+1.5||abs(level(q)-Rk[i].z)>.5)continue;
    float L=.16+.22*sqrt(sz)+.05*t,ph=6.2832*(r-(.62+.35*sqrt(sz))*t)/L,front=(r-(.62+.35*sqrt(sz))*t)/(L*(1.6+.9*t));float a=exp(-front*front)*min(sz,3.)*.34*exp(-t*.42)/sqrt(.35+r)*smoothstep(0.,.25,t)*(Rk[i].w*2.-1.);if(k>2.5&&k<3.5)a*=.5;
    s.xy+=d/r*a*cos(ph);
    if(k>.5&&k!=3.){float R=sz*(k>3.5?.95:k>1.5?.75:.30)*(1.-exp(-t*2.6))*(1.+.10*t),life=k>3.5?.20:k>1.5?.42:.9;s.z+=smoothstep(R*1.15,R*.35,r+.25*R*sin(atan(d.y,d.x)*5.+Rk[i].y*9.))*exp(-t*life)*smoothstep(0.,.15,t)*(k>1.5?1.15:.75)*(Rk[i].w*2.-1.);}
  }
  for(int i=0;i<NWAKE;i++){if(float(i)>=Y[9].z)break;vec4 w=Wk[i];if(w.z<=0.)continue;vec2 d=q-w.xy;float v=w.w,run=step(.05,v);vec2 dir=run>.5?-Wd[i].xy:vec2(0.,-1.);float U=max(v,.7*step(150.,w.y));if(U<.05)continue;float al=dot(d,dir),ac=dot(d,vec2(dir.y,-dir.x)),ab=abs(ac),len=w.z*9.;if(al<-w.z*1.6||al>len||ab>len*.5+w.z)continue;
    float arm=ab-w.z*.35-max(al,0.)*.34,k=6.2832/(.10+.34*w.z),e=exp(-sq(arm/(.10+.10*w.z+.05*max(al,0.))))*smoothstep(len,len*.2,al)*smoothstep(-w.z*1.4,-w.z*.2,al);
    s.xy+=(vec2(dir.y,-dir.x)*sign(ac)*.9-dir*.45)*e*cos(arm*k)*.34*min(w.z*1.6,1.)*min(U,2.);s.z+=exp(-sq(ab/(w.z*.42+.03*max(al,0.))))*smoothstep(-w.z*1.1,-w.z*.5,al)*exp(-max(al,0.)/(w.z*(1.+1.6*U)))*min(U*.42,.8);}
  return s;}
`.replace(/NRING/g, NRING).replace(/NWAKE/g, NWAKE);

const V_TOP = /*glsl*/`in vec4 k;out vec3 P;out vec4 q;void main(){P=position;P.y+=waves(P.xz);q=k;gl_Position=proj(P);}`;
const F_TOP = GLSL_RINGS + /*glsl*/`in vec3 P;in vec4 q;uniform sampler2D tF; // q = current (xz), white, depth
void main(){
  vec3 e=eyeP(),V=e-P;float D=length(V);V/=D;if(wetOf(P)>.5||q.w<-.12)discard;
  float river=smoothstep(128.,152.,P.z),pool=smoothstep(231.,240.,P.z),fp=pix(D)/max(V.y,.05),lp=log2(fp*.62+1e-6); // fp = how much of the water one pixel sees
  // ---- small waves. The sea: long quiet ones and a breath of wind here and there; the river: ripples carried by the current, in two layers that take turns
  vec2 s=vec2(0),x=P.xz;float bl=0.;
  if(river<.999){float cat=smoothstep(.45,.75,textureLod(tN,vec3(x*.0065+uTime*.0011,.4),0.).r+.18*textureLod(tN,vec3(x*.021,.9),0.).r);
    vec2 a=textureLod(tW,x/9.+.1,max(lp+log2(128./9.),0.)).xy*.050+textureLod(tW,vec2(x.x*.8+x.y*.6,x.y*.8-x.x*.6)/23.+.31,max(lp+log2(128./23.),0.)).xy*.060+textureLod(tW,vec2(x.x*.6-x.y*.8,x.y*.6+x.x*.8)/2.7,max(lp+log2(128./2.7),0.)).xy*.075*cat;
    s+=a*(1.-river)*(.35+.9*cat);bl+=cat*1.2*(1.-river);}
  if(river>.001){float T=1.15,f=uTime/T,n0=textureLod(tN,vec3(x*.11,.3),0.).r;f+=n0*1.3;vec2 sum=vec2(0);float sp=length(q.xy),am=(.016+.050*smoothstep(.15,1.1,sp)+.085*q.z)*mix(1.,.30,pool);
    for(int i=0;i<2;i++){float u=fract(f+float(i)*.5),w=1.-abs(u*2.-1.);vec2 o=x-q.xy*(u-.5)*T+float(i)*3.7;
      sum+=w*(textureLod(tF,o/2.3,max(lp+log2(1024./2.3),0.)).ba*.62+textureLod(tF,vec2(o.x*.8-o.y*.6,o.x*.6+o.y*.8)/.93,max(lp+log2(1024./.93),0.)).ba*.40);}
    // standing waves where it runs fast over shallow ground
    float sw=smoothstep(.55,.9,sp)*smoothstep(.75,.3,q.w)*(1.-pool);sum+=vec2(.12,.75)*sw*sin(x.y*8.5+sin(x.x*2.1+uTime*.6)*1.4+sin(x.x*.7)*2.+uTime*.5);
    s+=sum*am*2.1*river;bl+=(.5+2.*q.z+4.*smoothstep(.004,.08,fp)*am*8.)*river;}
  vec3 rg=rings(x);s+=rg.xy;
  vec3 N=normalize(vec3(-s.x,1.,-s.y));float cv=max(dot(N,V),.012),F=.02+.98*pow(1.-cv,5.)/(1.+.8*bl*sat(1.-cv*3.));
  vec3 R=reflect(-V,N);R.y=abs(R.y)+.004;vec2 fo=forest(P+vec3(0,.6,0),0.);
  float lr=log2(1.+pix(D)/max(V.y,.05)*0.+bl*.9);vec3 re=refl(R,lr*mix(1.3,1.8,river));
  // ---- the sun on the ripples, and light that comes up out of the water
  float sh=q.z<1.5?shadow(P+vec3(0,.05,0)):1.;vec3 H=normalize(V+L_SUN);float nh=max(dot(N,H),0.),ro=.014+.020*bl+min(fp*.10,.06),dg=ro/(3.14159*sq(nh*nh*(ro-1.)+1.));
  vec3 sun=W[14].rgb*sh*min(dg*.25/max(cv,.08),4.)*(.02+.98*pow(1.-max(dot(V,H),0.),5.));
  float A=F;vec3 c=re*F+sun;
  // ---- foam: threads on the current, froth where it is white
  float w=q.z*river+rg.z;if(w>.012){vec2 o=x+vec2(0.);float T=2.6,f=uTime/T+textureLod(tN,vec3(x*.11,.3),0.).r,fo1=0.,fr=0.;if(river>.5){for(int i=0;i<2;i++){float u=fract(f+float(i)*.5),k=1.-abs(u*2.-1.);vec2 p=x-q.xy*(u-.5)*T+float(i)*2.3;vec2 b=textureLod(tF,p*vec2(1.,.62)/1.7,max(lp+log2(1024./1.7)+.2,0.)).rg;fo1+=k*b.r;fr+=k*textureLod(tF,p/.6,max(lp+log2(1024./.6),0.)).g;}}else{fo1=textureLod(tF,x/2.6,max(lp+9.,0.)).r;fr=textureLod(tF,x/.9,max(lp+10.,0.)).g;}
    w=min(w,1.);float th=mix(1.02,.20,w),m=smoothstep(th-.05,th+.26,fo1+.25*(fr-.5))*smoothstep(0.,.06,w);
    vec3 fn=normalize(N+vec3((fr-.5)*.6,0.,(fo1-.5)*.4)),lit=W[14].rgb*sh*(.25+.75*max(dot(fn,L_SUN),0.))+ambient(fn)*fo.g;c=mix(c,lit*.3183*vec3(.86,.90,.89)*(.30+.85*fr),m*.94);A=mix(A,1.,m*.94);}
  float ed=smoothstep(-.012,.02,q.w);c*=ed;A*=ed;
  vec4 a=airLight(e,-V,D,airSteps(D));o=vec4(max(c*a.a+a.rgb*A,0.),A);NEARFADE
}`;
// ---- the surface from below: a round window full of sky and dark trees, the mirror of the deep beyond it
const V_LOW = /*glsl*/`in vec4 k;out vec3 P;out vec4 q;void main(){P=position;P.y+=waves(P.xz);q=k;gl_Position=uC.y>eyeTop+.13?vec4(2,2,2,1):proj(P);}`;
const F_LOW = GLSL_RINGS + /*glsl*/`in vec3 P;in vec4 q;uniform sampler2D tF;
void main(){
  if(MIRROR>.5||wetOf(P)<.5)discard;vec3 d=P-eyeP();float D=length(d);d/=D;vec2 x=P.xz;float river=smoothstep(128.,152.,P.z),px=pix(D)/max(abs(d.y),.05),l=log2(px+1e-6);
  vec2 s=textureLod(tW,x/7.,max(l+4.2,0.)).xy*.52+textureLod(tW,vec2(x.x*.8+x.y*.6,x.y*.8-x.x*.6)/19.+.31,max(l+2.8,0.)).xy*.50+textureLod(tW,vec2(x.x*.6-x.y*.8,x.y*.6+x.x*.8)/47.+uTime*vec2(.006,.004),max(l+1.5,0.)).xy*.40;
  s*=mix(1.,.30,river);if(river>.5)s+=textureLod(tF,(x+vec2(0.,uTime*.22))/1.6,max(l+9.3,0.)).ba*.05;vec3 rg=rings(x);s+=rg.xy*1.2;
  vec3 N=normalize(vec3(-s.x,1.,-s.y));float ci=min(max(dot(d,N),0.),1.),k2=1.-1.7769*(1.-ci*ci),ct=sqrt(max(k2,0.));vec3 rs=normalize(1.333*d+(ct-1.333*ci)*N);
  float g=1.-min(ct,1.),F=.02+.98*g*g*sqrt(g),i1=smoothstep(-.05-.06*min(px,1.),.16+.2*min(px,1.),k2);
  vec3 m=reflect(d,-N),mir=waterLight(normalize(vec3(m.x,-abs(m.y)-.02,m.z)))*(.42+1.15*sat(.5+(s.x*wL.x+s.y*wL.z)*3.5))+wDown*.12;
  // the sky, with the walls and the trees round its edge
  float az=atan(rs.x,rs.z),rim=.30+.17*sin(az*3.+1.)+.09*sin(az*7.+2.);vec3 sk=mix(vec3(.050,.075,.050),skyB(vec3(rs.x,abs(rs.y),rs.z),1.5),smoothstep(rim-.07,rim+.05,rs.y));float sx=max(dot(rs,L_SUN),0.);
  sk+=W[14].rgb*(7.*pow(sx,700.)+1.1*pow(sx,60.)+.16*pow(sx,8.));float lens=textureLod(tC,(x-.4*s)/7.,max(l+5.6,1.2)).r;
  vec3 c=mix(mir,sk*vec3(.86,1.,.86)*(1.-F)*(.42+.50*min(lens,4.))+mir*F,i1);
  float w=q.z*river+rg.z;if(w>.02){float f=textureLod(tF,(x+vec2(0.,uTime*.5*river))/2.1,max(l+9.,0.)).r,k=smoothstep(mix(1.,.1,min(w,1.)),1.1,f+.35*w);c=mix(c,(W[4].rgb*.17+wUp*.9)*vec3(.75,1.,.85),k*.85);}
  o=vec4(veil(c,d,D)*(1.+(ign(gl_FragCoord.xy)-.5)*.03),1);
}`;

// ---- the surface right at his eyes. The picture begins 20 cm in front of him; when he passes through the water the surface comes closer than that, so what is missing is drawn by a small disc of its own
const V_NEAR = /*glsl*/`uniform vec4 nk;out vec3 P;out vec4 q;void main(){P=vec3(uC.x+position.x,0,uC.z+position.z);P.y=level(P.xz)+waves(P.xz);q=nk;gl_Position=proj(P);gl_Position.z+=.396;}`;
const nearOnly = (fs, below) => fs.replace('void main(){', `void main(){if(MIRROR>.5||toView(P).z>=.27||distance(P,uC.xyz)<.078||P.y${below ? '<' : '>'}uC.y)discard;`);

// ---- drops, spray and the breath of whales, thrown up by the events. 200 for each, all worked out from the time since it happened
const PER = 200, V_DROP = /*glsl*/`uniform vec4 Dg[NDROP],Dk[NDROP];out vec2 u;flat out vec4 c,f;
void main(){
  int i=gl_InstanceID/${PER},j=gl_InstanceID%${PER};vec4 g=Dg[i],r=Dk[i];gl_Position=vec4(2,2,2,1);u=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;c=f=vec4(0);
  if(r.w<.5||r.x<.5)return;float t=g.z,k=r.x,sz=g.w;vec3 h=h31(float(j)*1.37+r.y*977.+1.),h2=h31(float(j)*2.11+r.y*477.+91.);vec3 b=vec3(g.x,r.z,g.y),P,v;float a,s;
  if(k>2.5&&k<3.5){ // the breath of a whale: a tall soft cloud of fine drops, shot up in half a second, that drifts and thins out
    float st=h.x*.45,q=t-st;if(q<=0.||q>7.||j>130)return;float up=sz*(.06+1.02*h.y)*(1.-exp(-q*3.6)),w=sz*(.02+.26*h.y*sqrt(h.y))*(1.-exp(-q*2.6))+.05*q*sqrt(sz)*h.y;P=b+vec3((h.z-.5)*w,up-.05*q*q*.5,(h2.x-.5)*w)+wind(b)*(.25+1.1*h.y)*q;
    s=sz*(.022+.060*h2.y)*(.8+.50*q)*(.35+1.5*h.y);a=.19*smoothstep(0.,.12,q)*exp(-q*.75)*smoothstep(7.,5.,q);f=vec4(1,h2.x,0,0);
  }else{
    float big=k>3.5?1.:k>1.5?.75:.5,st=(k>1.5?h2.z*h2.z*.45:h2.z*.08),q=t-st;if(q<=0.)return;float an=h.x*6.2832,vv=sqrt(sz)*(k>3.5?4.2:k>1.5?3.1:2.3)*(.35+.75*h.y),el=.85+.55*h.z*(k>1.5?.8:1.);v=vec3(cos(an)*cos(el),sin(el),sin(an)*cos(el))*vv;
    P=b+vec3(cos(an),0,sin(an))*sz*.22*big*(.5+h2.x)+v*q-vec3(0,4.9*q*q,0);if(P.y<r.z-.02)return;bool mist=j%4==0;s=mist?sz*(.10+.16*h2.y)*(.6+q):(.006+.016*h2.y*h2.y)*(1.+.35*sqrt(sz));a=mist?.17*exp(-q*2.):.9;f=vec4(mist?1.:0.,h2.x,0,0);}
  vec3 e=eyeP();float D=distance(P,e);if(D<.45)return;float px=pix(D);if(s<px*.7){a*=sq(s/(px*.7));s=px*.7;}
  if(wetOf(P)>.5||P.y<uC.y-900.)return;
  vec3 w=normalize(P-e),L=ambient(vec3(0,1,0))*open(P)*.36+W[14].rgb*shadow(P)*(.10+.32*hgP(dot(w,L_SUN),.6))*(f.x>.5?1.:1.7);f.z=1.6*pow(max(dot(w,L_SUN),0.),6.); // thin mist with the sun behind it glows at its edge
 
  c=vec4(haze(L,P),a*smoothstep(.45,1.2,D));vec3 X=normalize(vec3(w.z,1e-4,-w.x)),Y=cross(w,X);if(f.x<.5){X=normalize(cross(v-vec3(0,9.8*t,0),w)+1e-4);Y=cross(w,X)*1.8;}
  gl_Position=proj(P+(X*u.x+Y*u.y)*s);
}`;
const F_DROP = /*glsl*/`in vec2 u;flat in vec4 c,f;void main(){float r=dot(u,u);if(r>1.)discard;float a;if(f.x>.5){vec4 n=textureLod(tN,vec3(u*.16+f.y*7.,f.y),1.);a=sq(1.-r)*sat(.2+1.7*(n.r-.25));}else a=smoothstep(1.,.4,r);a*=c.a;o=vec4(c.rgb*(f.x>.5?1.+f.z*(1.-smoothstep(.0,.13,a)):.6+1.2*smoothstep(.5,0.,length(u-vec2(-.2,.3))))*a,a);}`;

export function create(ctx) {
  const objects = [], jobs = [], B = new Baker(ctx), T = B.target(1024, 1024, RGBAFormat, HalfFloatType, { mip: true, linear: true, wrap: 2 }), u = { tF: { value: T.texture } };
  const bake = () => { T.texture.mipmapsAutoUpdate = true; const m = B.pass(F_LACE, { tN: ctx.tN }); B.draw(m, T); m.dispose(); }; bake.heavy = 1; jobs.push(bake); ctx.lace = u.tF;
  const top = ctx.mat({ vs: V_TOP, fs: F_TOP.replace('NEARFADE', 'if(abs(uC.y-eyeTop)<.4)o*=smoothstep(.2,.27,toView(P).z);'), blend: 'mix', uniforms: u, side: 'front' }), low = ctx.mat({ vs: V_LOW, fs: F_LOW, uniforms: u, side: 'back' }); top.depthWrite = true;
  // two skins: up to the falls, and above them. Rows and columns as fine as what is to be seen there
  const skin = (zs, cols, clip) => { const a = ctx.mesh(ctx.empty(), top, ORD.WATER + 2), b = ctx.mesh(ctx.empty(), low, ORD.SOLID + 6); objects.push(a, b); const wet0 = zs[0] < 149 && zs.at(-1) > -90 || zs.at(-1) > 233;
    jobs.push(() => { const p = [], k = [], I = [], hull = [], nc = cols.length, o = [0, 0, 0, 0]; for (let j = 0; j < zs.length; j++) for (let i = 0; i < nc; i++) { let z = zs[j]; const s = cols[i], c = mid(z), x = c + s * (wide(z, s) + (z > 128 ? .9 : 12)); if (clip) z = clip(x, z); current(x, z, o); p.push(x, water(x, clip > 0 ? z + .02 : z), z); k.push(o[0], o[1], o[2], water(x, z) - ground(x, z)); if (j < zs.length - 1 && i < nc - 1) { const v = j * nc + i; I.push(v, v + nc, v + 1, v + 1, v + nc, v + nc + 1); } if ((j == 0 || j == zs.length - 1) && (i % 8 == 0 || i == nc - 1)) hull.push(x, water(x, z) - .3, z, x, water(x, z) + .3, z); }
      a.geometry = b.geometry = geo({ position: [p, 3], k: [k, 4] }, I, a.geometry); cullHull(ctx, a, hull); if (wet0) cullHull(ctx, b, hull); else b.visible = false; }); return [a, b, wet0]; };
  const seq = (a, b, d, g = 1) => { const o = []; for (let z = a; z < b - d * .3; z += d) { o.push(z); d *= g; } o.push(b); return o; }, even = (n, p = 1) => { const o = []; for (let i = -n; i <= n; i++) o.push(Math.sign(i) * Math.pow(Math.abs(i) / n, p)); return o; };
  // where he passes through the surface it lies a hand's breadth from his eyes: there it is 5 cm fine, or the bent picture of the film camera sets its near edge beside the one of the small disc
  const fineZ = (zs, a, b, n) => zs.flatMap((z, i) => i < zs.length - 1 && z >= a && z < b ? Array.from({ length: n }, (_, k) => z + (zs[i + 1] - z) * k / n) : [z]), fineX = (cols, w) => { const o = cols.filter((s) => Math.abs(s * w) > 1.25); for (let k = -24; k <= 24; k++) o.push(k * .05 / w); return o.sort((a, b) => a - b); };
  const S = []; { const far = []; let z = -120, d = 14; while (z > -6500) { far.unshift(z); z -= d; d *= 1.1; } far.unshift(z); S.push(skin(far, even(14))); }
  const sea = even(60, 1.6); for (let z = -120; z < 118; z += 34) { const by = z < 60 && z + 34 > 48; S.push(skin(fineZ(seq(z, Math.min(z + 34, 118), z > -20 ? .42 : z > -60 ? 1.2 : 3), 48, 60, 8), by ? fineX(sea, wide(54, 1) + 12) : sea)); }
  const rv = even(56); S.push(skin(seq(118, 150, .5), rv)); for (let z = 150; z < 222; z += 18) S.push(skin(seq(z, z + 18, .25), rv));
  S.push(skin(seq(222, 231.5, .125), rv, (x, z) => Math.min(z, lip(x) - .02))); S.push(skin(fineZ(seq(228.5, 246, .16), 241, 246, 3), fineX(rv, wide(243, 1) + .9), (x, z) => Math.max(z, lip(x) + .03))); S.push(skin(seq(246, 264, .25), rv)); S.push(skin(seq(264, 330, .6), rv)); S.push(skin(seq(330, 900, 3, 1.04), even(14)));
  const nk = { value: new Float32Array(4) }, disc = { p: [], I: [] }; /* whole up to the middle: he sees it there from 10 to 20 cm above and below */ for (let j = 0; j <= 19; j++) for (let i = 0; i <= 80; i++) { const r = j ? .062 * Math.pow(1.13, j - 1) : 0, a = i / 80 * 6.28318; disc.p.push(Math.sin(a) * r, 0, Math.cos(a) * r); if (j < 19 && i < 80) { const v = j * 81 + i; disc.I.push(v, v + 81, v + 1, v + 1, v + 81, v + 82); } }
  const near = [F_TOP, F_LOW].map((fs, i) => { const m = ctx.mat({ vs: V_NEAR, fs: nearOnly(fs, i).replace('NEARFADE', '{float a=smoothstep(.2,.27,toView(P).z);o*=(1.-a)/max(1.-a*o.a,1e-3);}'), blend: i ? 'solid' : 'mix', uniforms: { ...u, nk }, side: 'both' }); m.depthTest = m.depthWrite = false; const o = ctx.mesh(geo({ position: [disc.p, 3] }, disc.I, ctx.empty()), m, ORD.WATER + (i ? 2.4 : 1.9) /* the near one first, the far one fades in over it: together exactly one surface */); o.visible = false; objects.push(o); return o; });
  const q = new InstancedBufferGeometry(); q.setIndex([0, 1, 2, 2, 1, 3]); q.instanceCount = NDROP * PER; const dm = ctx.mat({ vs: V_DROP.replace(/NDROP/g, NDROP), fs: F_DROP, blend: 'mix', side: 'both', uniforms: ctx.water.drops.uniforms }), dr = ctx.mesh(q, dm, ORD.MIX + 4); objects.push(dr);
  return { objects, jobs, update(dt, t, c) { const h = c[1] - ctx.water.W[11], low = h < .2; for (const s of S) if (s[2]) s[1].visible = low; near[0].visible = h > -.14 && h < .4; near[1].visible = h < .14 && h > -.4; if (Math.abs(h) < .4) current(c[0], c[2], nk.value); const n = ctx.water.drops.n; dr.visible = n > 0; q.instanceCount = Math.max(1, n) * PER; } };
}
