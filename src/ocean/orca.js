// The killer whale, for Giants of the Blue and The Salmon Run: one shape, one skin.
//
// Males of the northern residents 6.5 to 7.5 m with a back fin to 1.8 m, females 5.5 to 6.2 m with a low curved one (Ford, Ellis and Balcomb, Killer Whales; field guides).
//   Outline and the pattern (eye patch, saddle, white chin, belly and the lobe that climbs the flank) by eye after side photographs: estimates.
//   ids: 0 body, 1 tall fin of a bull, 6 curved fin of a cow, 2 flukes, 3/4 flippers, 5 eye.  iD = 1 bull 0 cow, height of the water, mouth 0..1, seed. Calves are known by their size
import { RAKE } from './giants.js';
import { loft, fin, ball, mirror, merge, n } from './mesh.js';

export const OL = 7.2;
const g2 = (x, w) => Math.exp(-x * x / (w * w)), sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export function orca(k) {
  const L = OL, z = (s) => (.5 - s) * L, P = [], K = (r) => [r[0], r[1] * L, r[2] * L, r[3] * L, r[4] || 2, r[5] ?? .5];
  P.push(loft({ len: L, to: .975, seg: [n(88, k, 16), n(42, k, 10)], nose: .02, tail: .02, crowd: .28, id: 0, keys: [[0, .018, -.004, -.034], [.012, .030, .010, -.043], [.035, .045, .028, -.053], [.07, .061, .050, -.066, 2.1], [.11, .074, .068, -.079, 2.1], [.16, .086, .084, -.092, 2.1], [.24, .099, .101, -.106, 2.1],
    [.34, .106, .112, -.115, 2.1], [.44, .103, .113, -.113, 2], [.54, .089, .101, -.099, 2], [.64, .069, .082, -.079, 1.9], [.73, .049, .062, -.058, 1.8], [.81, .031, .046, -.040, 1.6], [.88, .018, .033, -.027, 1.5], [.935, .0105, .021, -.016, 1.6], [.975, .005, .008, -.006, 2]].map(K),
    disp: (s, a) => { const y = Math.sin(a); return L * (.0016 * g2((s - .150) / .035, 1) * -sm(.3, -.4, y) + .0030 * g2((s - .052) / .022, 1) * g2(y - .75, .45) + .0016 * g2((s - .30) / .03, 1) * g2(y + .55, .3) + -.0026 * g2(y - .11 + s * 3.0, .08) * sm(.004, .015, s) * (1 - sm(.075, .095, s)) - .0040 * g2((s - .098) / .006, 1) * g2(y - .97, .10) + .0022 * g2((s - .108) / .02, 1) * g2(y - .16, .16)); } }));
  const F = (id, lead, trail, thick) => P.push(fin({ id, len: L, thick: thick * L, tip: .3, seg: [n(20, k, 6), n(8, k, 3)], flex: 1, at: .47, lead: lead.map((p) => [0, p[0] * L, z(p[1])]), trail: trail.map((p) => [0, p[0] * L, z(p[1])]) }));
  F(1, [[.080, .385], [.135, .412], [.200, .436], [.270, .456], [.325, .470], [.352, .482]], [[.080, .530], [.135, .516], [.200, .508], [.270, .502], [.325, .497], [.351, .490]], .024);
  F(6, [[.080, .390], [.130, .425], [.170, .458], [.197, .490], [.206, .514]], [[.080, .525], [.120, .507], [.158, .506], [.188, .514], [.2055, .521]], .022);
  const fl = fin({ id: 2, len: L, thick: .024 * L, tip: .25, seg: [n(20, k, 5), n(8, k, 3)], flex: 1, lead: [[0, 0, z(.905)], [.035 * L, 0, z(.922)], [.080 * L, 0, z(.948)], [.118 * L, 0, z(.980)], [.137 * L, 0, z(1.006)]], trail: [[0, 0, z(.980)], [.028 * L, 0, z(.994)], [.072 * L, 0, z(.994)], [.112 * L, 0, z(1.002)], [.1365 * L, 0, z(1.011)]] }); P.push(fl, mirror(fl));
  const pc = fin({ id: 3, len: L, at: .24, thick: .030 * L, tip: .4, seg: [n(18, k, 5), n(8, k, 3)], flex: 1, lead: [[.045 * L, 0, z(.198)], [.090 * L, 0, z(.205)], [.135 * L, 0, z(.222)], [.172 * L, 0, z(.250)], [.190 * L, 0, z(.285)]], trail: [[.045 * L, 0, z(.275)], [.085 * L, 0, z(.292)], [.125 * L, 0, z(.310)], [.160 * L, 0, z(.318)], [.186 * L, 0, z(.302)]] }); P.push(pc, mirror(pc, 4));
  if (k > .3) { const e = ball({ r: .034, sub: 1, id: 5, at: [.0710 * L, .006 * L, z(.100)], squash: [.6, .75, 1], s: .100 }); P.push(e, mirror(e)); }
  return merge(P);
}
export const V_ORCA = /*glsl*/`out vec3 P,N,M;out vec4 q;flat out vec4 t;flat out vec3 fw,ub;flat out vec2 wh2;
void main(){vec3 p=position,n=normal;int id=partId(part);q=part;t=iD;fw=qrot(iB,vec3(0,0,1));ub=qrot(iB,vec3(0,1,0));wh2=vec2(iC.z,smoothstep(.62,.50,iA.w));M=p/LO;vec4 pt=part;
  if(id==1&&iD.x<.5||id==6&&iD.x>.5)p=vec3(0,0,p.z);
  if(id==1)p.x+=.10*LO*part.w*part.w*(iC.z*.6+.10*sin(iD.w*9.));
  if(id==1||id==6)pt.w=0.;
  if(id==3||id==4){float s=id==3?1.:-1.;float k=mix(.92,1.15,iD.x);vec3 r=vec3(s*.070,-.062,.262)*LO;p=r+(p-vec3(r.x,0.,r.z))*k;M.y=p.y/LO;
    float w=sin(uTime*1.3+iD.w*40.)*.06+.10*iC.y*sin(iC.x-1.6);hinge(p,n,r,vec3(0,1,0),s*(.26+.20*part.w));hinge(p,n,r,vec3(0,0,1),s*(-.78+w-iC.z*s*.5));}
  swimUp(p,n,pt,LO,iC,CETACEA,1.25,.2);P=toWorld(p);N=qrot(iB,n);gl_Position=proj(P);}`;
// what differs between the two seas: AIR = the animal can come out of the water (The Salmon Run)
export const F_ORCA = RAKE + /*glsl*/`in vec3 P,N,M;in vec4 q;flat in vec4 t;flat in vec3 fw,ub;flat in vec2 wh2;
void main(){
  float air=0.;
#ifdef AIR
  gTop=t.y;air=smoothstep(-.02,.05,P.y-gTop);
#endif
  vec3 V=nrm(eyeP()-P),n=nrm(N),c;int id=partId(q);float s=q.x,y=M.y,an=q.y,D=distance(P,uC.xyz),pm=pix(D),px=pm/LO,g=.74,tl=0.,sd=M.x>0.?1.:-1.,yg=wh2.y;
  vec4 a=noid(M*LO+t.w*3.,.35,D),b=noid(M*LO+t.w*5.,2.6,D),f=noid(M*LO+t.w*5.,14.,D);
  // black is a very dark slate that clouds over where old skin comes off; white is ivory, in a calf orange like tea with milk
  vec3 blk=mix(vec3(.013,.016,.021),vec3(.046,.053,.062),b.r*.55+a.b*.45)*(.75+.5*f.g),wh=mix(vec3(.60,.60,.55),vec3(.80,.79,.735),b.g*.6+a.g*.4);
  blk=mix(blk,blk*1.5+vec3(.010,.007,.004),yg);wh=mix(wh,wh*vec3(.98,.80,.56),yg);
  float w=.0024+px,j=(a.r-.5)*.013+(b.r-.5)*.006+(f.r-.5)*.0032,white=0.,edge=1.;c=blk;
  if(id==0){
    // eye patch: a long oval behind and above the eye, blunt in front, drawn out behind, every whale's own
    vec2 e=vec2(s-.150-.004*sd*(t.w-.5),y-.0255-.05*(s-.15)+2.8*sq(max(s-.15,0.))*(t.w-.4));e.x/=e.x<0.?.037:.070;e.y+=.0035*e.x;e.y/=.0215-.0045*smoothstep(-.2,1.,e.x);edge=(pow(pow(abs(e.x),2.3)+pow(abs(e.y),2.3),.435)-1.)*.0190+(f.r-.5)*.0030+(b.r-.5)*.0025;
    // chin and throat up to the lips, the chest between the flippers, a narrow band, then the lobe that climbs the flank behind the back fin
    float lip=-.0115-.022*s,ch=mix(lip+.004*smoothstep(.09,.15,s),-.056,smoothstep(.160,.232,s));ch=mix(ch,-.076,smoothstep(.215,.26,s));ch=mix(ch,-.098,smoothstep(.25,.36,s));
    float belly=max(ch*step(s,.5)-.3*step(.5,s),-.100-.3*step(s,.45));belly-=.12*smoothstep(.70,.78,s);
    edge=min(edge,max(y-belly-j*(.25+.5*smoothstep(.06,.14,s)),abs(M.x)-.030-j-.10*smoothstep(.30,.20,s)-.06*smoothstep(.50,.60,s)));
    // the lobe: a leaf that rounds off high on the flank and points back, on a stalk that comes up from the belly; between it and the belly a wedge of black
    float l1=(length(vec2((s-.690)/.071,(y+.021+.20*(s-.690)+j)/.043))-1.)*.047,l0=max(max(y-(s-.572)*1.75+.112+j*.6,s-.660),y+.018),lk=max(.022-abs(l0-l1),0.)/.022,l2=min(l0,l1)-lk*lk*.0055;edge=min(edge,l2);
    white=smoothstep(w,-w,edge);
    // the black next to it is never quite black: a breath of grey, streaked along the body
    float br=smoothstep(.016,.0,edge)*(.35+1.1*b.b)*smoothstep(.02,.10,s);blk=mix(blk,vec3(.135,.140,.145),br*.32);
    // the saddle: a grey swoosh on both sides behind the fin that reaches forward under its foot, smoky at the edges
    float u=(s-.572+.012*sd*(t.w-.4))/.072,v=(an-.90+.16*u*u-.10*u)/.30,st=noid(vec3(M.x*LO*2.,M.y*LO*2.,M.z*LO*.5)+t.w*7.,2.2,D).r;
    float sa=smoothstep(1.10,.45,length(vec2(u,v))+(a.g-.5)*.42+(st-.5)*.45)*smoothstep(.25,.62,an)*(1.-.75*yg);sa*=1.-.6*smoothstep(.52,.60,b.g)*step(.5,t.w)*smoothstep(-.1,.5,u);
    c=mix(blk,vec3(.29,.30,.305)*(.68+.35*b.b+.35*st),sa*.88);
    float ml=y-lip;gAO=1.-.75*smoothstep(.0024+px,.0006,abs(ml))*smoothstep(.088,.075,s)*smoothstep(.002,.01,s);
    float bh=smoothstep(.010,.005,length(vec2(M.x,(s-.098)*1.8)))*step(0.,y);gAO*=1.-.8*bh;
    // folds round the eye; soft creases of the neck and the flank, deeper on the side to which it bends
    float er=length(vec2(s-.1005,(y-.0055)*1.3))*LO,rg=smoothstep(.022,.004,abs(er-.058))*smoothstep(.1,.02,pm*6.);gAO*=1.-.5*rg;c=mix(c,vec3(.075,.070,.068),smoothstep(.075,.045,er)*.6*(1.-white));
    float cz=M.z*LO*6.5+(a.g-.5)*2.6+M.y*LO*1.7,x=fract(cz)-.5,cr=exp(-sq((.5-abs(x))/.13))*smoothstep(.13,.19,s)*smoothstep(.40,.27,s)*smoothstep(.65,-.1,an)*(.22+1.3*max(sd*wh2.x,0.))*(1.-smoothstep(.02,.07,pm));
    n=nrm(n+fw*sign(x)*cr*.55);gAO*=1.-.45*cr;
    // ivory in the shade of the belly turns grey
    c=mix(c,wh*(.60+.40*smoothstep(-.6,.6,N.y))*(1.-.35*smoothstep(-.012,.0,edge)*b.b),white);
  }else if(id==5){float r=length((M-vec3(sd*.0710,.006,.400))*vec3(0,LO,LO));c=mix(vec3(.0025,.003,.005),vec3(.060,.030,.018),smoothstep(.010,.013,r)*smoothstep(.024,.020,r)*.8);g=1.25;}
  else if(id==2){
    // below, the flukes are white with a dark rim and a dark root
    float x=abs(M.x)/.137,u=smoothstep(.15,-.15,dot(N,ub));white=u*smoothstep(.95,.78,q.y+(b.r-.5)*.12)*smoothstep(.02,.16,q.y)*smoothstep(1.02,.84,x)*smoothstep(-.02,.10,x+(b.g-.5)*.08);c=mix(blk,wh*.86,white);tl=.05;
  }else if(id==1){c=blk*(1.+.5*smoothstep(.4,.7,a.g));tl=.02;}
  // tooth rakes: sets of parallel lines, grey on black, darker on white; fine single scratches between them
  float old=(1.-yg)*(id==5?0.:1.);vec2 sk=vec2(M.z,id==0?an*.17:M.y+M.x)*LO;
  float ln=(rake(sk*.60+t.w*7.+sd*3.,.60,pm,51.)+.8*rake(sk*.42+t.w*3.-sd*5.+.5,.42,pm,87.))*old,hr=1.-smoothstep(.0,.012+px*18.,abs(noid(vec3(M.x*.3,M.y*2.,M.z*.4)*LO+t.w*7.,.8,D).b-.5));
  c=mix(c,mix(vec3(.17,.178,.185),vec3(.36,.35,.32),white),min(ln*.55+hr*.26*smoothstep(.45,.7,a.b)*old,.6));
  c*=.84+.32*f.g;if(id!=5)n=nrm(n+(vec3(a.r,a.b,a.g)-.5)*.10+(vec3(b.r,b.b,b.g)-.5)*.11+(vec3(f.r,f.b,f.g)-.5)*.07*(1.-smoothstep(.01,.04,pm)));
  // wet skin takes the bright water above on every edge that is turned up; in the air it is polished stone with a running film of water
  float nv=1.-sat(dot(n,V)),n4=sq(nv*nv);vec3 em=waterLight(reflect(-V,n))*(.035+.34*n4)+wUp*.20*nv*nv*smoothstep(-.1,.8,N.y);
#ifdef AIR
  em=mix(mirrorOf(P,reflect(-V,n))*(.035+.34*n4)+wUp*.20*nv*nv*smoothstep(-.1,.8,N.y),vec3(0),air);g=mix(g,1.02,air);gWrap=.12*(1.-air);
#endif
  if(id==5)em*=2.2;else if(id==3||id==4){em*=.45;g*=.6;c*=.6;}
  gRim=1.2;gCau=1.5;o=vec4(shade(c,P,n,V,g,tl,em),1);
}`;
