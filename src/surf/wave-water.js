// What the water of The Wave looks like: from the air (reflection, light that shines through, foam) and from below.
import { BufferGeometry, InstancedBufferGeometry, WebGLRenderTarget, RGBAFormat, RepeatWrapping, LinearFilter, LinearMipmapLinearFilter, LinearMipmapNearestFilter, Scene, Mesh, Camera, RawShaderMaterial, GLSL3, NoBlending } from 'three';
import { ORD, fix } from '../ocean/core.js';
import { TUBE } from './wave-shape.js';

// ---- two tiles of pattern, painted once. tF: r lace of foam (a net of threads; the more foam, the more of it counts), g ribs, b ripples, a froth.
// tG: slopes of the ribs (rg) and of the ripples (ba)
const HEAD = /*glsl*/`precision highp float;precision highp int;precision highp sampler3D;out vec4 o;uniform sampler3D tN;uniform sampler2D t;`;
const F_FOAM = HEAD + /*glsl*/`
uvec3 pg(uvec3 v){v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;return v;}
vec2 h2(vec2 i){return vec2(pg(uvec3(ivec2(i)+4096,77)).xy)*(1./4294967296.);}
// distance to the wall between two cells, n cells per tile
float cell(vec2 p,float n){p*=n;vec2 i=floor(p),f=p-i;float a=9.,b=9.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(x,y),q=g+.08+.84*h2(mod(i+g,n)+n*3.)-f;float d=length(q);if(d<a){b=a;a=d;}else b=min(b,d);}return b-a;}
void main(){
  vec2 p=gl_FragCoord.xy/1024.;vec4 a=textureLod(tN,vec3(p*2.,.31),0.),b=textureLod(tN,vec3(p*5.+.2,.73),0.),e=textureLod(tN,vec3(p*1.,.12),0.),g=textureLod(tN,vec3(p*13.,.5),0.);
  vec2 w=p+(a.rb-.5)*.085+(b.br-.5)*.030+(g.rb-.5)*.006;
  float l1=exp(-cell(w,5.)*9.),l2=exp(-cell(w+.13,12.)*6.5),l3=exp(-cell(w+.31,29.)*5.),l4=exp(-cell(w+.31,67.)*4.);
  float f=max(l1,max(l2*.86,max(l3*.68,l4*.5)))*(.72+.5*e.r)+.22*(b.r-.5)+.12*(g.a-.5);
  // ribs: long soft folds, drawn out along the first axis; ripples: finer, crossing
  vec4 r0=textureLod(tN,vec3(p*vec2(1.,3.),.15),0.),r1=textureLod(tN,vec3(p*vec2(2.,5.)+.22*r0.rg,.55),0.),r4=textureLod(tN,vec3(p*vec2(2.,13.)+.30*r0.gb+.15*r1.rg,.95),0.),r2=textureLod(tN,vec3(p*vec2(6.,11.)+.2*r0.rb,.85),0.),r3=textureLod(tN,vec3(p*vec2(17.,14.)+.2*r1.rb,.35),0.);
  o=vec4(f,r0.r*.9+r1.r*.40+r4.r*.20*smoothstep(.35,.75,r0.b),r2.r*.6+r3.r*.32,l4*.5+g.a*.5);}`;
const F_SLOPE = HEAD + /*glsl*/`
vec2 T(int x,int y){return texelFetch(t,(ivec2(gl_FragCoord.xy)+ivec2(x,y))&1023,0).gb;}
void main(){vec2 x=(T(1,0)-T(-1,0))*512.,y=(T(0,1)-T(0,-1))*512.;o=vec4(x.x,y.x,x.y,y.y)*vec4(1./SR,1./SR,1./SP,1./SP)*.5+.5;}`.replace(/SR/g, '24.').replace(/SP/g, '60.');
export function bakePatterns(ctx) {
  const rr = ctx.rr, tri = new BufferGeometry(), cam = new Camera(), sc = new Scene(); tri.setDrawRange(0, 3); cam.matrixAutoUpdate = cam.matrixWorldAutoUpdate = sc.matrixAutoUpdate = sc.matrixWorldAutoUpdate = false;
  const T = () => new WebGLRenderTarget(1024, 1024, { format: RGBAFormat, wrapS: RepeatWrapping, wrapT: RepeatWrapping, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, depthBuffer: false }), f = T(), g = T(); f.texture.minFilter = LinearMipmapNearestFilter; // foam needs no more, and it costs half
  const pass = (fs, to, u) => () => { const m = fix(new Mesh(tri, new RawShaderMaterial({ glslVersion: GLSL3, vertexShader: 'precision highp float;void main(){gl_Position=vec4(vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.,0,1);}', fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, blending: NoBlending, side: 2 })), 0); sc.children = [m]; rr.setRenderTarget(to); rr.render(sc, cam); rr.setRenderTarget(null); m.material.dispose(); };
  const a = pass(F_FOAM, f, { tN: ctx.tN, t: { value: null } }), b = pass(F_SLOPE, g, { tN: ctx.tN, t: { value: f.texture } }); a.heavy = b.heavy = 1;
  return { uniforms: { tF: { value: f.texture }, tG: { value: g.texture } }, jobs: [a, b] };
}

const fl = (x) => x.toFixed(5);
export const GLSL_TUBE = /*glsl*/`uniform vec4 Y; // Y = where the lip lands (m behind the breaking point), how long the tube stays open, how far it has shut, crest x
const vec2 E1=vec2(XE1),E2=vec2(XE2);
float tipAt(float s){float u=s/Y.x;return u<0.?200.+26.*max(-1.,s/14.)-clamp((-s-14.)*2.2,0.,90.):200.+172.*(u>.9?1.-.1*exp((.9-u)*10.):u);}
// a ray that starts at P inside the hollow of the wave (c = middle and size of the hollow there): does it get out into the open? x = 1 yes .. 0 no, y = where it strikes (degrees round
// from the front of the tube), z = metres behind the breaking point there. The hollow is taken as a straight pipe of elliptic section
vec3 pipe(vec3 P,vec3 D,vec4 c,float s){
  vec2 q=(P.xy-c.xy)/c.z,A=vec2(dot(q,E1)/XA,dot(q,E2)/XB),d=vec2(dot(D.xy,E1)/XA,dot(D.xy,E2)/XB)/c.z;
  float l=length(A);if(l>.97)A*=.97/l;float a=dot(d,d)+1e-5,b=dot(A,d),t=(-b+sqrt(max(b*b+a*(1.-dot(A,A)),0.)))/a;vec2 h=A+d*t;
  float al=atan(h.y,h.x)*57.29578;if(al<43.)al+=360.;float s1=s-D.z*t,tip=tipAt(s1);return vec3(smoothstep(-13.,13.,al-tip),al,s1);}
// is the sun above the crest that lies between it and P?
float sunOver(vec3 P,float s){float x=P.x-(Y.w-1.2);if(x<=0.)return 1.;float t=x/max(-L_SUN.x,.02),h=P.y+L_SUN.y*t,s1=s-L_SUN.z*t;float hc=1.6+2.7*smoothstep(-70.,-6.,s1)-2.*smoothstep(Y.x+10.,Y.x+30.,s1);return smoothstep(-.5,.6,h-hc);}
`.replace('XE1', fl(Math.cos(TUBE[2])) + ',' + fl(-Math.sin(TUBE[2]))).replace('XE2', fl(-Math.sin(TUBE[2])) + ',' + fl(-Math.cos(TUBE[2]))).replace(/XA/g, fl(TUBE[0])).replace(/XB/g, fl(TUBE[1]));

const V_SKIN = /*glsl*/`in vec4 d0,d1,d2;out vec3 P,N;out vec4 va,vb,vc;void main(){P=position;N=normal;va=d0;vb=d1;vc=d2;gl_Position=proj(P);}`;
const COMMON = /*glsl*/`in vec3 P,N;in vec4 va,vb,vc;vec4 a,b,c;uniform sampler2D tF,tG;` + GLSL_TUBE + /*glsl*/`
// finest detail worth showing: size of a pixel on the surface, or the way the surface moves while the shutter is open, whichever is more
// at the edge of a corner the smoothed samples may look a little past the end of a triangle: keep the values in their range
void get(){a=vec4(va.xy,max(va.zw,0.));b=vec4(sat(vb.x),vb.y,vb.z,sat(vb.w));c=vec4(vc.xy,max(vc.z,.1),sat(vc.w));}
float lodOf(float m,float D,float cv,float blur){float p=pix(D)/m,q=p/max(cv,.02);return log2(max(sqrt(p*q)*.8+.25*q,blur)*1024.+1e-6);} // m = metres one tile covers, cv = how squarely one looks at it
`;
const F_AIR = COMMON + /*glsl*/`
vec3 skyR(vec3 R,float b){b=mix(5.5,b,smoothstep(-.02,.24,R.y));vec3 c=skyB(vec3(R.x,max(R.y,.03),R.z),b);return R.y<.06?mix(c,vec3(.025,.11,.16),smoothstep(.06,-.28,R.y)):c;}
void main(){
  get();vec3 V=eyeP()-P;float D=length(V);V/=D;vec3 n0=nrm(N);if(dot(n0,V)<.02)n0=normalize(n0+V*(.03-dot(n0,V)));
  float s=a.y,far=smoothstep(-28.,-62.,s),wall=c.w*(1.-.5*far),X=P.x+SHORE,t=AGE,on=b.w; // on = 1 on the face and the inside of the lip, 0 on the open sea and on the outside
  vec3 U=normalize(vec3(-n0.y,n0.x,0.)+1e-5),Zt=normalize(vec3(0,0,1)-n0*n0.z); // up the face, and along the wave
  // how far the pattern slides past the eye while the shutter is open
  vec3 mv=vec3(0,0,-W[15].x);float bl=length(mv-V*dot(mv,V))*.006;
  // ---- small waves: on the open sea the live ones, on the face ribs and ripples that are drawn up it
  vec2 q=vec2(X,P.z),f1=vec2(a.x-3.0*t,P.z+.16*a.x+(.10+.9*far)*(.5*sin(a.x*.8+1.9*sin(P.z*.31))+.25*sin(a.x*1.9+P.z*.83))),sl=vec2(0);float rough=.07,c0=dot(n0,V),lq=lodOf(7.,D,c0,bl/7.),lf=lodOf(3.,D,c0,bl/3.),f0=0.,fr=0.,cov=b.x;
  float wk=exp(-max(b.z,0.)*.45)*smoothstep(-.02,.22,b.z)*smoothstep(9.,5.,b.z),ww=.16+.22*sqrt(max(b.z,0.)),wv=b.y/ww;
  cov=max(cov,wk*(.75*exp(-wv*wv*.7)+.5*exp(-sq(abs(wv)-1.5)*5.)));
  float th=mix(1.05,.02,cov),wd=.16+.10*cov+.03*max(lq,0.); // foam shows where the pattern rises above th
  float l1=lq-3.;rough+=.05*smoothstep(0.,5.,l1);
  if(wall<.99){vec2 sw=textureLod(tW,vec2(q.x*.6-q.y*.8,q.y*.6+q.x*.8)/53.,max(l1-2.9,0.)).xy*.24; // each size of wave only where it can still be told apart
    if(l1<7.)sw+=textureLod(tW,vec2(q.x*.8+q.y*.6,q.y*.8-q.x*.6)/19.+.31,max(l1-1.4,0.)).xy*.22;if(l1<5.5)sw+=textureLod(tW,q/7.,max(l1,0.)).xy*.20;
    if(l1<4.)sw+=textureLod(tW,vec2(q.x*.7-q.y*.71,q.y*.7+q.x*.71)/2.6,max(l1+1.4,0.)).xy*.20;if(l1<2.5)sw+=textureLod(tW,vec2(q.x*.95+q.y*.31,q.y*.95-q.x*.31)/1.07+.6,max(l1+2.7,0.)).xy*.12;
    sl=vec2(-sw.x,sw.y)*(1.-wall);}
  if(wall>.002){
    vec2 r1=(textureLod(tG,f1/vec2(9.,4.6),max(lf-.6,1.)).xy-.5)*48.,r2=(textureLod(tG,f1/vec2(2.9,1.3)+.37,max(lf+1.2,1.)).zw-.5)*120.;
    float ms=.5+.5*sin(f1.y*.83+1.3*sin(f1.x*.31+f1.y*.21))*sin(f1.x*.52-f1.y*.17+1.7*sin(f1.y*.37));
    sl+=wall*(r1/vec2(9.,4.6)*vec2(.28,.17)*mix(1.,.3,smoothstep(5.,30.,D))*(.35+.9*ms)+r2/vec2(2.9,1.3)*.05);
    if(cov>.01){f0=textureLod(tF,f1/vec2(7.,2.6),max(lf+.2,0.)).r*wall;if(f0+.06>th-wd*.3||wk>.01)fr=textureLod(tF,f1/vec2(2.2,1.1),max(lf+2.4,0.)).a*wall;} }
  if(wk>.01)f0=max(f0,textureLod(tF,f1/vec2(1.9,.95)+.4,max(lf+1.,0.)).r*sat(wk*3.)*exp(-wv*wv*.3));
  if(cov>.01&&wall<.998){f0+=textureLod(tF,q/5.5,max(lq+.35,0.)).r*(1.-wall);if(f0+.06>th-wd*.3)fr+=textureLod(tF,q/1.7,max(lq+3.6,0.)).a*(1.-wall);}
  sl.x+=wk*wv*exp(-wv*wv)*.5;
  vec3 n=normalize(n0-U*sl.x-Zt*sl.y);if(dot(n,V)<.01)n=normalize(n+V*(.02-dot(n,V)));
  float cv=dot(n,V),F=.02+.98*pow(1.-cv,5.)/(1.+3.*rough);
  // ---- reflection: sky, or the other side of the tube
  vec3 R=reflect(-V,n),re=skyR(R,rough*30.);float in0=smoothstep(-9.,1.,s)*on*smoothstep(-.2,.35,dot(n0.xy,normalize(c.xy-P.xy))),sv=1.;bool foamy=cov>.01&&f0+.06>th-wd*.3;
  if(in0>.001){vec3 ho=pipe(P+n0*.05,R,c,s);
    float up=smoothstep(110.,215.,ho.y)*smoothstep(372.,300.,ho.y),dk=.2+.8*exp(-max(ho.z-3.,0.)*.09);vec3 inner=mix(vec3(.010,.055,.080),vec3(.07,.34,.30),up)*dk;
    re=mix(re,inner,in0*(1.-ho.x)*smoothstep(43.,80.,ho.y));}
  vec3 H=normalize(V+L_SUN);float nh=max(dot(n,H),0.),al2=rough*rough;al2=max(al2*al2*4.,3e-4);float dg=al2/(3.14159*sq(nh*nh*(al2-1.)+1.)),nl=max(dot(n,L_SUN),0.);
  if(foamy||dg*nl>.01){sv=sunOver(P,s);if(in0>.001&&sv>0.)sv*=mix(1.,pipe(P+n0*.05,L_SUN,c,s).x,in0);}
  vec3 spec=W[14].rgb*min(dg*.25/max(max(cv,nl),.08),14.)*(.02+.98*pow(1.-max(dot(V,H),0.),5.))*step(.001,nl)*sv;
  // ---- light inside the water: the sun shines in from behind, gets greener the further it comes, and is scattered to the eye
  const vec3 kg=vec3(.60,.108,.112);float A=F;vec3 body=vec3(0);
  if(on>0.){
    vec3 rd=refract(-V,n,.75);float Lm=a.z/clamp(dot(rd,-n0),.3,1.),L=min(Lm,14.),x=dot(rd,L_SUN);
    float ph=.16+.50*pow(max(.5+.5*x,0.),3.)+1.2*pow(max(x,0.),12.);
    // the back of the wave is a sheet of small lenses: soft moving light and dark in the glow
    vec2 lu=vec2(a.x*.55-t*1.1,P.z)/9.;float lens=textureLod(tC,lu,max(lodOf(9.,D,c0,bl/9.)-1.2,1.6)).r;lens=mix(1.,lens,.75*smoothstep(26.,2.,a.w));
    vec3 g=vec3(0);for(int i=0;i<2;i++){float e=i==0?.21:.79,l=L*e,sp=a.w*(1.-l/max(Lm,.01));g+=(W[14].rgb*ph*lens*exp(-kg*(sp+l))*.60+vec3(.12,.20,.25)*exp(-kg*(Lm*(1.-e)*1.5+l)))*exp(-.10*l);}
    g*=(1.-exp(-.30*L))*.5*on;
    vec3 deep=waterLight(rd)*(.22+.55*exp(-a.w*.045))*(1.-exp(-wC*Lm*1.2)),Tr=exp(-(kg+.03)*Lm);
    // what lies behind, seen through the water
    vec3 o1=normalize(-V+(n0-n)*.8);float sx=max(dot(o1,L_SUN),0.);vec3 thr=Tr.b>.02?skyR(o1,3.)+W[14].rgb*(1.4*pow(sx,90.)+.35*pow(sx,14.))*lens:vec3(0);
    float down=max(smoothstep(.12,.60,V.y)*smoothstep(2.,7.,Lm),1.-smoothstep(0.,.8,on));
    body=mix(deep+g+thr*Tr,g,down);A=1.-(1.-F)*down;}
  vec3 col=body*(1.-F)+re*F+spec;
  // ---- foam
  if(foamy){
    float fo=smoothstep(th-wd*.3,th+wd,f0+.10*(fr-.5))*smoothstep(0.,.08,cov);fo=max(fo,smoothstep(.86,1.,cov));
    float ao=1.-.72*in0*smoothstep(0.,1.,s/Y.x)*(1.-.55*exp(-max(s,0.)*.12));vec3 fn=normalize(n0+(n-n0)*2.+Zt*(fr-.5)*.5+U*(f0-.5)*.35);
    vec3 lit=W[14].rgb*sv*max(dot(fn,L_SUN)*.75+.25,0.)+ambient(fn)*ao+W[14].rgb*vec3(.5,.8,.75)*exp(-kg*a.w*1.2)*on*.55;
    col=mix(col,lit*.3183*vec3(.90,.93,.94)*(.52+.45*fr+.28*f0),fo);A=mix(A,1.,fo);}
  if(D>60.){vec3 T=exp(-D*W[12].rgb);col=col*T+skyB(vec3(-V.x,.012,-V.z),4.5)*(1.-T)*A;}
  o=vec4(max(col,0.),A);
}`;

// ---- the same skin seen from under water: the sky in a bright round window, a mirror beyond it, foam as shining cloud
const GLSL_RAYS = /*glsl*/`
// sunbeams far off: along a line from the sun one always looks through the same waves, so in the picture they all fan out from it
float rays(vec3 d){vec3 X=nrm(cross(L_WATER,vec3(.31,.0,.95))),Z=cross(X,L_WATER);vec2 q=vec2(dot(d,X),dot(d,Z));float r=length(q);q/=max(r,1e-3);
  float a=noi(vec3(q*.62,AGE*.013),1.5).r,b=noi(vec3(q*2.1+.4,AGE*.02),1.).r;return (smoothstep(.42,.78,a*.6+b*.4)-.25)*smoothstep(.02,.35,r)*smoothstep(-1.,.2,dot(d,L_WATER));}
`;
const F_WET = COMMON + GLSL_RAYS + /*glsl*/`
void main(){
  get();vec3 d=P-eyeP();float D=length(d);d/=D;vec3 n0=nrm(N);if(dot(n0,d)<.02)n0=normalize(n0+d*(.03-dot(n0,d)));
  float wall=c.w,s=a.y,X=P.x+SHORE,t=AGE;vec3 U=normalize(vec3(-n0.y,n0.x,0.)+1e-5),Zt=normalize(vec3(0,0,1)-n0*n0.z);
  vec2 q=vec2(X,P.z);float c0=dot(n0,d),l0=lodOf(7.,D,c0,0.)-3.;
  vec2 sw=textureLod(tW,q/7.,max(l0,0.)).xy*.62+textureLod(tW,vec2(q.x*.8+q.y*.6,q.y*.8-q.x*.6)/19.+.31,max(l0-1.4,0.)).xy*.55+textureLod(tW,vec2(q.x*.6-q.y*.8,q.y*.6+q.x*.8)/47.+t*vec2(.006,.004),max(l0-2.7,0.)).xy*.42;
  vec2 f1=vec2(a.x-3.0*t,P.z);vec4 r1=(textureLod(tG,f1/vec2(9.,3.4),max(lodOf(5.,D,c0,0.),1.))-.5)*48.;
  vec2 sl=mix(vec2(-sw.x,sw.y),r1.xy/vec2(9.,3.4)*.25+vec2(-sw.x,sw.y)*.3,wall);vec3 n=normalize(n0-U*sl.x-Zt*sl.y);
  float ci=min(dot(d,n),1.),k2=1.-1.7769*(1.-ci*ci),ct=sqrt(max(k2,0.));vec3 rs=normalize(1.333*d+(ct-1.333*ci)*n);
  float g=1.-min(ct,1.),F=.02+.98*g*g*sqrt(g),in1=smoothstep(-.05,.18,k2);
  vec3 m=reflect(d,-n),mir=waterLight(normalize(vec3(m.x,-abs(m.y),m.z)))*(.45+.9*sat(.5+dot(n-n0,L_WATER)*3.));
  float sx=max(dot(rs,L_SUN),0.);vec3 sk=skyB(vec3(rs.x,abs(rs.y),rs.z),2.)*vec3(.50,.84,.92)+W[14].rgb*(6.*pow(sx,600.)+.9*pow(sx,60.)+.12*pow(sx,8.));
  float lens=textureLod(tC,(q-.4*sw)/7.,max(l0+1.,1.2)).r;
  vec3 col=mix(mir,sk*(1.-F)*(.42+.5*min(lens,4.))+mir*F,in1);
  float cov=b.x,lf=max(lodOf(5.,D,c0,0.),0.),f0=textureLod(tF,mix(q/5.5,f1/vec2(7.,2.6),step(.5,wall)),lf).r,f2=textureLod(tF,q/2.1,lf+1.4).a;
  float th=mix(1.05,.02,cov),fo=smoothstep(th-.1,th+.3,f0+.15*(f2-.5))*smoothstep(0.,.08,cov);
  float f3=textureLod(tF,q/13.+.3,lf+.5).b;vec3 fc=(W[4].rgb*.20*(.3+.7*sat(dot(n0,L_WATER)))+wUp*.55)*vec3(.40,.86,1.)*(.10+1.3*f2)*(.45+1.1*smoothstep(.25,.75,f3));
  col=mix(col,fc,fo*.92);
  col=col*exp(-wC*D)+waterLight(d)*(1.+.9*rays(d)*vec3(.7,1.05,1.))*(1.-exp(-rate(d)*D));o=vec4(col*(1.+(ign(gl_FragCoord.xy)-.5)*.03),1);
}`;
// ---- a floor far down, so that open water has a colour everywhere when it is seen from the air; and the water all round when he is in it
const V_DEEP = /*glsl*/`out vec3 r;void main(){vec2 n=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.;r=uF.xyz+uR.xyz*((n.x-uP.x)*uU.w)+uU.xyz*(n.y*uF.w);gl_Position=WET>.5?vec4(2,2,2,1):vec4(n,.99999,1);}`;
const F_DEEP = /*glsl*/`in vec3 r;void main(){vec3 d=normalize(r);if(d.y>-.0008)discard;vec3 e=eyeP();o=vec4(haze(vec3(0),e+d*min((e.y+30.)/-d.y,20000.)),1);}`;
const V_SEA = /*glsl*/`out vec3 r;void main(){vec2 n=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.;r=uF.xyz+uR.xyz*((n.x-uP.x)*uU.w)+uU.xyz*(n.y*uF.w);gl_Position=WET<.5?vec4(2,2,2,1):vec4(n,.9999998,1);}`;
const F_SEA = GLSL_RAYS + /*glsl*/`in vec3 r;void main(){vec3 d=normalize(r);o=vec4(waterLight(d)*(1.+.9*rays(d)*vec3(.7,1.05,1.))*(1.+(ign(gl_FragCoord.xy)-.5)*.045),1);}`;
// near beams with real depth, as in ocean/water.js
const V_BEAM = /*glsl*/`out vec2 q;out vec3 c;
void main(){
  vec3 h=h31(float(gl_InstanceID)*7.13+3.);const float B=22.;vec2 xz=mod(h.xy*B-uC.xz,B)-.5*B+uC.xz;float r=length(xz-uC.xz);
  vec3 m=vec3(xz.x,0.,xz.y),ax=L_WATER,sd=nrm(cross(ax,m-uC.xyz));float w=mix(.10,.55,h.z*h.z),x=float(gl_VertexID&1)*2.-1.,y=float(gl_VertexID>>1)/20.;
  vec3 P=m+ax*mix(-12.,-.1,y)+sd*x*w;float k=textureLod(tL,cuv(m)*.6,4.).r,b=(.30+min(max(k-.95,0.)*1.6,.9))*smoothstep(1.6,3.6,r)*smoothstep(B*.5,B*.34,r);
  vec3 v=P-eyeP();float D=length(v);q=vec2(x,y);c=W[8].rgb*phase(dot(v/max(D,1e-3),L_WATER)*.8)*exp(wK*(P.y-uC.y)*.5)*exp(-wC*D)*b*.17;gl_Position=WET>.5&&b>.004?proj(P):vec4(2,2,2,1);
}`;
const F_BEAM = /*glsl*/`in vec2 q;in vec3 c;void main(){float x=1.-q.x*q.x;o=vec4(c*(x*x*x*smoothstep(0.,.45,q.y)*(1.-.6*smoothstep(.75,1.,q.y))),0);}`;
// ---- the moment the wall goes over him: for half a second all is white and turquoise turmoil
const V_VEIL = /*glsl*/`uniform vec4 K;out vec3 r;void main(){vec2 n=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.;r=uF.xyz+uR.xyz*((n.x-uP.x)*uU.w)+uU.xyz*(n.y*uF.w);gl_Position=K.x>.002?vec4(n,-.9999,1):vec4(2,2,2,1);}`;
const F_VEIL = /*glsl*/`uniform vec4 K;in vec3 r;void main(){vec3 d=normalize(r);float t=K.y;vec4 a=noi(d*.55+vec3(t*.10,-t*.16,0.),1.),b=noi(d*1.3+a.rgb*.5+vec3(-t*.1,-t*.3,t*.1),1.);
  vec4 e=noi(d*3.4+b.rgb*.35+vec3(t*.2,-t*.7,0.),1.);float f=smoothstep(.30,.80,a.g*.48+b.g*.42+(e.g-.45)*.45),k=K.x,su=pow(max(dot(d,L_WATER),0.),5.);k=sat(k*1.9-(1.-k)*(1.-f)*1.2);vec3 c=mix(vec3(.03,.34,.42),vec3(.62,.93,.98),f*(.45+.4*d.y)+.12)*(.55+.38*d.y+.7*su);o=vec4(c*k,k);}`;

export function createWaterSkin(ctx, geo, pat) {
  const Y = { value: new Float32Array(4) }, u = { ...pat.uniforms, Y };
  const mk = (fs, side) => { const m = ctx.mat({ vs: V_SKIN, fs, blend: 'mix', uniforms: u, side }); m.depthWrite = true; return ctx.mesh(geo, m, ORD.WATER - 2); };
  const air = mk(F_AIR, 'front'), wet = mk(F_WET, 'back'), tri = new BufferGeometry(); tri.setDrawRange(0, 3);
  const dm = ctx.mat({ vs: V_DEEP, fs: F_DEEP, side: 'both' }), deep = ctx.mesh(tri, dm, ORD.SOLID - 1), m = ctx.mat({ vs: V_SEA, fs: F_SEA, side: 'both' }); m.depthWrite = false; const sea = ctx.mesh(tri, m, ORD.WATER);
  const bg = new InstancedBufferGeometry(), I = []; for (let i = 0; i < 20; i++) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); bg.setIndex(I); bg.instanceCount = 34; const beam = ctx.mesh(bg, ctx.mat({ vs: V_BEAM, fs: F_BEAM, blend: 'add' }), ORD.SHAFT);
  const K = { value: new Float32Array(4) }, vm = ctx.mat({ vs: V_VEIL, fs: F_VEIL, blend: 'mix', side: 'both', uniforms: { K } }), over = ctx.mesh(tri, vm, ORD.ADD + 10); vm.depthTest = false;
  return { objects: [deep, sea, air, wet, beam, over], air, wet, Y, veil(k, t) { K.value[0] = k; K.value[1] = t; over.visible = k > .002; }, show(w) { air.visible = deep.visible = !w; wet.visible = sea.visible = beam.visible = !!w; } };
}
