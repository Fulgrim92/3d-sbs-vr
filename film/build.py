# makes film/film.html: the experience with the recorder built in and nothing hidden outside the view
import glob,os,re,shutil,subprocess,sys
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); D=sys.argv[1]
shutil.rmtree(D+'/src',ignore_errors=True); os.makedirs(D,exist_ok=True); shutil.copytree(R+'/src',D+'/src')
for f in('build.mjs','package.json'): shutil.copy(R+'/'+f,D)
if not os.path.exists(D+'/node_modules'): os.symlink(R+'/node_modules',D+'/node_modules')
def sub(f,a,b):
    p=D+'/src/'+f; t=open(p).read(); assert t.count(a)==1,(f,a,t.count(a)); open(p,'w').write(t.replace(a,b))
# ---- everything is seen: nothing is left out because of where he looks
sub('ocean/core.js',"  x -= cam[0]; y -= cam[1]; z -= cam[2];\n","  if (globalThis.FILM) return true;\n  x -= cam[0]; y -= cam[1]; z -= cam[2];\n")
sub('ocean/core.js',"if (d > r * r * 1.5 && Math","if (!globalThis.FILM && d > r * r * 1.5 && Math")
sub('ocean/core.js',"|| cnt[l] >= cap[l])) l++;","|| !globalThis.FILM && cnt[l] >= cap[l])) l++;") # and the fine models are not rationed
sub('peak/terrain.js',"    for (let s = 0; s < NS; s++) { let d = az","    if (globalThis.FILM) { for (let s = 0; s < NS; s++) objects[s].visible = true; for (const m of nmesh) m.visible = true; for (const m of land) m.visible = true; return; }\n    for (let s = 0; s < NS; s++) { let d = az")
sub('ocean/abyss.js',"stacks[5].visible = cam[5] > -.75; stacks[6].visible = cam[5] < .75;","stacks[5].visible = globalThis.FILM || cam[5] > -.75; stacks[6].visible = globalThis.FILM || cam[5] < .75;")
# ---- but what a face does not show is not sent through it: filmFace(cam) is called before every face (cam = place, forward, right, up), and with null for everything (shadows, the next picture)
sub('ocean/core.js',"export class Swarm {","""const filmAll = new Set(); globalThis.filmParts = filmAll; // things with a face(cam)
// can a ball be seen in the picture of 90 degrees that looks along cam? (plus a little for the padding and the eyes' distance)
export function inFace(c, x, y, z, r) { if (!c) return true; x -= c[0]; y -= c[1]; z -= c[2]; const f = 1.04 * (x * c[3] + y * c[4] + z * c[5]) + r * 1.45 + .2; return Math.abs(x * c[6] + y * c[7] + z * c[8]) < f && Math.abs(x * c[9] + y * c[10] + z * c[11]) < f; }
// instances of 16 numbers in the order they were written: only those in the face stay
export function sift(s, b, m, n, c, R) { const L = b.array, F = s.full || (s.full = new Map()); let o = F.get(b); if (!o) F.set(b, o = new Float32Array(L.length)); if (s.fresh) { o.set(L.subarray(0, n * 16)); m.userData.on = m.visible; } if (!m.userData.on) return; let k = 0;
  for (let i = 0; i < n; i++) { const j = i * 16; if (!inFace(c, o[j], o[j + 1], o[j + 2], o[j + 3] * R)) continue; for (let e = 0, q = k * 16; e < 16; e++) L[q + e] = o[j + e]; k++; } m.visible = k > 0; m.geometry.instanceCount = k; if (k) b.needsUpdate = true; }
export class Swarm {
  face(c) { for (let l = 0; l < this.levels; l++) sift(this, this.bufs[l], this.objects[l], this.cnt[l], c, this.radius); this.fresh = false; }""")
sub('ocean/core.js',"if (c) bufs[l].needsUpdate = true; }\n","if (c) bufs[l].needsUpdate = true; } this.fresh = true; filmAll.add(this);\n")
# the live version makes animals coarser when there are too many near ones for the headset; the film need not
sub('ocean/abyss.js',"function fit(s, far0, far1) {","function fit(s, far0, far1) { if (globalThis.FILM) return;")
sub('ocean/school.js',"function fit(s) {","function fit(s) { if (globalThis.FILM) return trim(s);")
# the reef's stretches
sub('ocean/reef.js',"import { ORD, inView,","import { ORD, inFace, inView,")
sub('ocean/reef.js',"    X0[0] = X1[0] = turn;\n","    X0[0] = X1[0] = turn; globalThis.filmParts.add(me); runsFor(); }\n  const all = new Uint8Array(NS), me = { face(c) { all.set(vis); if (c) for (let i = 0; i < NS; i++) { const k = i * 4; if (vis[i] && !inFace(c, ball4[k], ball4[k + 1], ball4[k + 2], ball4[k + 3])) vis[i] = 0; } runsFor(); vis.set(all); } };\n  function runsFor() {\n")
sub('peak/terrain.js',"import { ORD, rng, fix } from '../ocean/core.js';","import { ORD, rng, fix, split } from '../ocean/core.js';")
# ---- the picture is bent at the corners of the triangles only, so large triangles near him would not meet at the edges of the faces: they are split
sub('ocean/core.js',"export class Swarm {","""// P = positions, I = triangles; every edge longer than far(x, y, z of its middle) is halved until none is left. Both triangles at an edge decide alike, so no gaps open
export function split(P, I, far) { P = Array.from(P); I = Array.from(I); for (let go = 0, more = true; more && go < 6; go++) { more = false; const M = new Map(), J = [];
  const mid = (a, b) => { const k = a < b ? a + '_' + b : b + '_' + a; let m = M.get(k); if (m === undefined) { a *= 3; b *= 3; const x = (P[a] + P[b]) / 2, y = (P[a + 1] + P[b + 1]) / 2, z = (P[a + 2] + P[b + 2]) / 2; m = Math.hypot(P[a] - P[b], P[a + 1] - P[b + 1], P[a + 2] - P[b + 2]) > far(x, y, z) ? P.push(x, y, z) / 3 - 1 : -1; M.set(k, m); } if (m >= 0) more = true; return m; };
  for (let i = 0; i < I.length; i += 3) { let a = I[i], b = I[i + 1], c = I[i + 2], x = mid(a, b), y = mid(b, c), z = mid(c, a); const n = (x >= 0) + (y >= 0) + (z >= 0);
    if (!n) { J.push(a, b, c); continue; } if (n == 3) { J.push(a, x, z, x, b, y, z, y, c, x, y, z); continue; }
    for (let k = 0; k < 2 && !(n == 1 ? x >= 0 : x >= 0 && y >= 0); k++) [a, b, c, x, y, z] = [b, c, a, y, z, x]; // turned until the split edges come first
    if (n == 1) J.push(a, x, c, x, b, c); else J.push(x, b, y, a, x, y, a, y, c); }
  I = J; } return [new Float32Array(P), new Uint32Array(I)]; }
export class Swarm {""")
sub('peak/terrain.js',"    const pa = new BufferAttribute(P, 3); for (let s = 0; s < QN; s++) {","    for (let s = 0; s < QN; s++) {")
sub('peak/terrain.js',"      const g = new BufferGeometry(); g.setAttribute('position', pa); g.setIndex(new BufferAttribute(new Uint16Array(I), 1)); g.boundingSphere = nmesh[s]","      const [P2, I2] = split(P, I, (x, y, z) => .09 * Math.hypot(x, z - Math.max(ZA, Math.min(ZB, z)), 1.5)); const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(P2, 3)); g.setIndex(new BufferAttribute(I2, 1)); g.boundingSphere = nmesh[s]")
sub('ocean/abyss.js',"a = 11, rows = 8, p = []","a = 16, rows = 24, p = []")
sub('peak/clouds.js',"nu = 72, nv = 14; //","nu = 180, nv = 42; //"); sub('peak/clouds.js',"Math.min(1, j / 2.5)","Math.min(1, j / 7.5)")
sub('peak/beasts.js',"vec3 v=toView(iP.xyz);v.xy+=c*iP.w;P=iP.xyz;gl_Position=projV(v);}","P=iP.xyz;vec3 e=P-uC.xyz,X=nrm(vec3(e.z,0,-e.x));gl_Position=proj(P+(X*c.x+cross(nrm(e),X)*c.y)*iP.w);}") # clouds of breath face him, not the camera
# ---- stereo all round (film/rig.js explains it). uH = up axis of the picture, w = half the distance between the eyes, minus for the left eye.
# odsP: how far this eye has moved for the point at e (from the middle of the head); eyeD: where this eye is for the direction d.
# Both follow the same rule, so points and rays agree.
# ---- even pixels. A flat picture of 90 degrees wastes 40 percent of its pixels near the edges and is coarsest in the middle. So every corner is drawn where the atlas
# wants it: tangent t at e = t (1 + k - k|t|), k = 1/3, straight on beyond the edge so that clipping still works. The meshes are fine enough for that; rays are worked out for each pixel.
# uK = k, 2 / pixels across, 2 / pixels up, angle that fine things are measured by. uU.w and uF.w = how far the picture reaches (e of its edge).
ODS="""float odsR(float s){return uH.w*(1.-smoothstep(.85,.995,abs(s)));}
vec3 odsP(vec3 e){float y=dot(e,uH.xyz);vec3 h=e-uH.xyz*y;float q=dot(h,h),r=odsR(y/sqrt(q+y*y+1e-12));q=max(q,r*r*1.0001+1e-12);return(cross(uH.xyz,h)*(r*sqrt(q-r*r))+h*(r*r))/q;}
vec3 eyeD(vec3 d){vec3 x=cross(uH.xyz,d);return uC.xyz+uR.xyz*uR.w+x*(odsR(dot(d,uH.xyz)/length(d))/max(length(x),1e-4));}
vec2 warp(vec3 v){vec2 a=abs(v.xy);float z=max(v.z,1e-6),k=uK.x;return vec2(a.x<=v.z?v.x*(1.+k-k*a.x/z):sign(v.x)*(k*max(v.z,0.)+(1.-k)*a.x),a.y<=v.z?v.y*(1.+k-k*a.y/z):sign(v.y)*(k*max(v.z,0.)+(1.-k)*a.y));}
vec2 bent(vec2 t){return warp(vec3(t,1));}
vec2 unbent(vec2 e){float k=uK.x;if(k<.01)return e;vec2 a=min(abs(e),1.3);return sign(e)*((1.+k)-sqrt((1.+k)*(1.+k)-4.*k*a))/(2.*k);}
vec3 rayQ(vec2 n){vec2 q=unbent(vec2((n.x-uP.x)*uU.w,n.y*uF.w));return uF.xyz+uR.xyz*q.x+uU.xyz*q.y;}
// a sprite's size in this picture's pixels, across and up, for a size of 1 in pixels of the angle uK.w
vec2 spr(vec4 g){vec2 t=unbent(vec2(g.x/g.w-uP.x,g.y/g.w)*vec2(uU.w,uF.w)),d=1.+uK.x-2.*uK.x*min(abs(t),vec2(1));return uK.w*sqrt((1.+min(dot(t,t),2.3))*(1.+min(t*t,vec2(1.3))))*d/(uK.yz*vec2(uU.w,uF.w));}
"""
UU="uniform vec4 U[8];\n#define uH U[6]\n#define uK U[7]"
PV="flat out vec2 zS;void main(){main0();vec2 z=spr(gl_Position);float m=max(z.x,z.y);gl_PointSize*=m;zS=m/z;}"; PF="flat in vec2 zS;\n#define PTC ((gl_PointCoord-.5)*zS+.5)\n"
sub('ocean/core.js',"uniform vec4 U[6];",UU)
sub('ocean/core.js',"vec3 eyeP(){return uC.xyz+uR.xyz*uR.w;}",ODS+"""#if FRAG && !CAST
vec3 rayF(){return normalize(rayQ(gl_FragCoord.xy*uK.yz-1.));} // direction of this pixel
vec3 eyeP(){return eyeD(rayF());}
#else
vec3 eyeP(){return uC.xyz+uR.xyz*uR.w;}
#endif""")
sub('ocean/core.js',"vec3 toView(vec3 p){vec3 e=p-uC.xyz;return","vec3 toView(vec3 p){vec3 e=p-uC.xyz;e-=odsP(e);return")
sub('ocean/core.js',"vertexShader: head + med + GLSL_PART + GLSL_SWIM + sw + vs,","vertexShader: '#define FRAG 0\\n' + head + med + GLSL_PART + GLSL_SWIM + sw + (/gl_PointSize/.test(vs) ? vs.replace(/void main\\(\\s*\\)/, 'void main0()') + '\\n"+PV+"' : vs),")
sub('ocean/core.js',"fragmentShader: head + 'out vec4 o;\\n'","fragmentShader: '#define FRAG 1\\n' + head + 'out vec4 o;\\n'")
sub('ocean/core.js',"med + fs),","med + (/gl_PointCoord/.test(fs) ? '"+PF.replace('\n','\\n')+"' + fs.replace(/gl_PointCoord/g, 'PTC') : fs)),")
sub('ocean/core.js',"vec4 projV(vec3 v){return vec4(v.x/uU.w+v.z*uP.x,v.y/uF.w,v.z*1.0000067-.4000013,v.z);}","vec4 projV(vec3 v){vec2 w=warp(v);return vec4(w.x/uU.w+v.z*uP.x,w.y/uF.w,v.z*1.0000067-.4000013,v.z);}")
sub('ocean/core.js',"vec4 projV(vec3 v){return vec4(v.x/uU.w+v.z*uP.x,v.y/uF.w,v.z*1.00025003-.1000125,v.z);}","vec4 projV(vec3 v){vec2 w=warp(v);return vec4(w.x/uU.w+v.z*uP.x,w.y/uF.w,v.z*1.00025003-.1000125,v.z);}")
sub('ocean/core.js',"vec3 rayN(vec2 n){return normalize(uF.xyz+uR.xyz*((n.x-uP.x)*uU.w)+uU.xyz*(n.y*uF.w));}","vec3 rayN(vec2 n){return normalize(rayQ(n));}")
# skies on one big triangle: the direction is worked out in every pixel, not between the corners
for f in glob.glob(D+'/src/*/*.js'):
    s=open(f).read()
    if 'r=uF.xyz+uR.xyz*((n.x-uP.x)*uU.w)+uU.xyz*(n.y*uF.w);' in s: assert 'normalize(r)' in s,f; open(f,'w').write(s.replace('normalize(r)','rayF()') if '/src/ocean/' not in f else s)
    elif '*uU.w' in s and not f.endswith(('core.js','water.js')): print('look at',f,': it works with uU.w itself')
sub('ocean/water.js',"d=wL*cos(th)+(X*cos(ph)+Z*sin(ph))*sin(th),e=eyeP();","d=wL*cos(th)+(X*cos(ph)+Z*sin(ph))*sin(th),e=eyeD(d);")
sub('ocean/water.js',"vec3 d=normalize(r),e=eyeP();float dep","vec3 d=rayF(),e=eyeD(d);float dep") # the surface from below: the direction of the pixel itself, a net of directions no longer fits the bent faces
sub('ocean/water.js',"const BX = 56, BY = 42,","const BX = 120, BY = 120,") # the dark water's light is worked out at the corners of a net on the screen: finer, so that the faces fit
sub('peak/camp.js',"(uR.xyz*u.x+vec3(0,1,0)*u.y)*.34;","(nrm(vec3(e.z,0,-e.x))*u.x+vec3(0,1,0)*u.y)*.34;") # the lamp's glow faces him, not the camera
if os.environ.get('ODSTEST'): # a test: shows where big triangles bend the stereo. Brightness = how wrong the eye's place is, white = by the whole distance from the middle of the head
    sub('ocean/core.js',"vec3 toView(vec3 p){vec3 e=p-uC.xyz;e-=odsP(e);","#if FRAG\nin vec3 zO;\n#define ZO(x)\n#else\nout vec3 zO;\n#define ZO(x) zO=x\n#endif\nvec3 toView(vec3 p){vec3 e=p-uC.xyz,z=odsP(e);e-=z;ZO(z);")
    sub('ocean/core.js',": fs)),",": fs).replace(/void main\\(\\s*\\)/, 'void main1()') + '\\nvoid main(){main1();o=vec4(vec3(o.a*min(length(zO-eyeP()+uC.xyz)/max(abs(uH.w),1e-6),1.)),o.a);}'),")
# space: rays start at eyeR(), points go through toEye(), round things are drawn square to their own direction (bill)
P=D+'/src/shaders.js'; t=open(P).read()
def rep(a,b,n=1):
    global t; assert t.count(a)==n,(a,t.count(a)); t=t.replace(a,b)
rep("uniform vec4 U[6];",UU); rep("vec3 eyeP(){return uC.xyz+uR.xyz*uR.w;}","vec3 eyeP(){return uC.xyz+uR.xyz*uR.w;}\n"+ODS)
rep("vec3 ray(){vec2 q=vec2((n.x-uP.x)*uU.w,n.y*uF.w);if(uQ.y>0.&&dot(q,q)>uQ.y)discard;return normalize(uF.xyz+uR.xyz*q.x+uU.xyz*q.y);}\n","vec3 ray(){return normalize(rayQ(n));}\nvec3 eyeR(){return eyeD(ray());}\n")
L=t.split('\nexport const '); L=[l.replace('eyeP()','eyeR()') if re.match(r'\w+ = RAY',l) else l for l in L]; t='\nexport const '.join(L)
rep("vec3 toView(vec3 e){return vec3(dot(e,uR.xyz),dot(e,uU.xyz),dot(e,uF.xyz));}\n","""vec3 toView(vec3 e){return vec3(dot(e,uR.xyz),dot(e,uU.xyz),dot(e,uF.xyz));}
vec4 pv(vec3 v){vec2 w=warp(v);return vec4(w.x/uU.w+v.z*uP.x,w.y/uF.w,0,v.z);}
vec3 toEye(vec3 p){vec3 e=p-uC.xyz;return toView(e-odsP(e))-vec3(uR.w,0,0);}
// corner q of a square round v (view axes) that faces the eye and reaches the angle a (as a tangent)
vec4 bill(vec3 v,vec2 q,float a){float l=length(v);vec3 d=v/l,X=normalize(cross(toView(uH.xyz),d)+vec3(1e-5,0,0)),Y=cross(d,X);v+=(X*q.x+Y*q.y)*(a*l);return pv(v);}
""")
rep("toView(pw-uC.xyz)-vec3(uR.w,0,0)","toEye(pw)",3); rep("toView(a.xyz-uC.xyz)-vec3(uR.w,0,0)","toEye(a.xyz)")
rep("uniform vec4 B;out vec2 n;\nvec2 ext","uniform vec4 B;out vec2 n;\n#define BR (B.w+abs(uH.w))\nvec2 ext"); rep("if(dot(v,v)>B.w*B.w*1.01){","if(dot(v,v)>BR*BR*1.01){"); rep("if(v.z<-B.w){","if(v.z<-BR){"); rep("ext(v.x,v.z,B.w)/uU.w+uP.x,by=ext(v.y,v.z,B.w)/uF.w","bent(ext(v.x,v.z,BR))/uU.w+uP.x,by=bent(ext(v.y,v.z,BR))/uF.w")
rep("gl_PointSize=rp*2.;gl_Position=vec4(v.x/uU.w+v.z*uP.x,v.y/uF.w,0,v.z);","gl_Position=pv(v);vec2 z=spr(gl_Position);float m=max(z.x,z.y);gl_PointSize=rp*2.*m;zS=m/z;"); rep("flat out vec4 c;out float pr;","flat out vec4 c;out float pr;flat out vec2 zS;"); rep("flat in vec4 c;in float pr;out vec4 o;","flat in vec4 c;in float pr;out vec4 o;"+PF); rep("vec2 q=gl_PointCoord*2.-1.;","vec2 q=PTC*2.-1.;"); rep("vec4 cl(vec3 d){vec3 v=toView(d);return vec4(v.x/uU.w+v.z*uP.x,v.y/uF.w,0,v.z);}","vec4 cl(vec3 d){return pv(toView(d));}")
# distance instead of depth, which changes from face to face
rep("px=max(v.z,1e-3)*uF.w*uP.w,rx","dv=length(v),px=dv*uF.w*uP.w,rx"); rep("float fd=smoothstep(.15,.4,v.z/uP.y)*hid*ed;","float fd=smoothstep(.15,.4,dv/uP.y)*hid*ed;"); rep("if(v.z<=0.||al<.004)","if(v.z<-.3*dv||al<.004)")
rep("vec3 lv=toView(l);","vec3 X=normalize(cross(uH.xyz,rd)),lv=vec3(dot(l,X),dot(l,cross(rd,X)),dot(l,rd));"); rep("smoothstep(30.,6.,v.z)),al);","smoothstep(30.,6.,dv)),al);")
rep("s=vec4(lv,rp);\n  gl_Position=vec4(v.x/uU.w+v.z*(uP.x+q.x*rp*uP.z),v.y/uF.w+v.z*q.y*rp*uP.w,0,v.z);","s=vec4(lv,rp);\n  gl_Position=bill(v,q,rp*uF.w*uP.w);")
rep("smoothstep(.2,.75,v.z/uP.y);","smoothstep(.2,.75,length(v)/uP.y);"); rep("if(v.z<=.05||R<=0.)","if(v.z<-.5*length(v)||R<=0.)")
rep("  float rp=R*1.04/(v.z*uF.w*uP.w);\n  gl_Position=vec4(v.x/uU.w+v.z*(uP.x+q.x*rp*uP.z),v.y/uF.w+v.z*q.y*rp*uP.w,0,v.z);","  gl_Position=bill(v,q,R*1.04/length(v));")
rep("to=normalize(c.xyz-eyeP());\n  vec3 X=normalize(cross(uU.xyz,to)),Y=cross(to,X);if(dot(X,uR.xyz)<0.)X=-X;","e0=c.xyz-uC.xyz,to=normalize(e0-odsP(e0));\n  vec3 X=normalize(cross(uH.xyz,to)),Y=cross(to,X);")
rep("sc=760./max(v.z,1.)","sc=760./max(length(v),1.)"); rep("smoothstep(.2,.45,v.z/uP.y)","smoothstep(.2,.45,length(v)/uP.y)"); rep("sc=1050./max(v.z,1.)","sc=1050./max(length(v),1.)")
rep("  gl_Position=vec4(v.x/uU.w+v.z*(uP.x+q.x*rp*uP.z),v.y/uF.w+v.z*q.y*rp*uP.w,0,v.z);\n  if(v.z<=0.)","  gl_Position=bill(v,q,rp*uF.w*uP.w);\n  if(v.z<-.3)")
# constellation lines: a strip along the great circle, its width an angle
a=t.index("  vec2 k=cor();vec4 A=cl(a),B=cl(b);"); b=t.index("export const F_LINE"); t=t[:a]+"""  vec2 k=cor();float w=uF.w*uP.w;vec3 N=normalize(cross(a,b));len=length(b-a)/w;q=vec2((k.x*.5+.5)*len,k.y*2.);gl_Position=cl((k.x<0.?a:b)+N*(k.y*2.*w));
}`;
"""+t[b:]
rep("lb=fr;","lb=fr+.8;"); rep("lb=lg;","lb=lg+.5;") # grooves one pixel wide would crawl, and cost the film a fortune
# inside the rings the near swarm reaches as far behind him as ahead
rep("dot(k0,GB))+.2;const float W=.42;","dot(k0,GB));const float W=.60;"); open(P,'w').write(t)
sub('main.js',"quads(30000), mat('#define NEARBY","quads(43000), mat('#define NEARBY"); sub('main.js',"const NRK = 170,","const NRK = 226,"); sub('main.js',"z = pz - 880, S = .45;","z = pz - 880, S = .6;"); sub('main.js',"* B[11]) + .22;","* B[11]);")
sub('main.js',"const UL = new Float32Array(24), UR = new Float32Array(24)","const UL = new Float32Array(32), UR = new Float32Array(32)")
# ---- the clock and the camera
sub('main.js',"const free = mode || !hasO || !head, a","const free = !globalThis.FILM && (mode || !hasO || !head), a")
sub('main.js',"\n  eye(UL, mono ? 0 : -swap,","\n  if (globalThis.FILM) return filmShot(px, py, pz, rx, ry, rz, ux, uy, uz, gx, gy, gz, D, sep, dv, ring, ex);\n  eye(UL, mono ? 0 : -swap,")
sub('main.js',"function resize() {\n","function resize() {\n  if (globalThis.FILM) return;\n")
sub('main.js',"    if (ph > DW[cur]) {","    if (!globalThis.FILM && ph > DW[cur]) {")
sub('main.js',"Math.min(1, sf + dt / 3);","Math.min(1, sf + dt / 3); if (globalThis.FILM) sf = 1;")
sub('main.js',"  snd.scene(pend >= 0 ? ''","  if (globalThis.FILM) { if (FILM.log) FILM.log.push([k >= 0 ? SID[k] : SPACE[cur], { ...SI }]); return; }\n  snd.scene(pend >= 0 ? ''")
sub('ocean/water.js',"if (turn++ % 3 == 0)","if (globalThis.FILM || turn++ % 3 == 0)") # the sunbeams move in every picture
sub('ocean/water.js',"slow = sea(rr, 64, 64, 96, 11)","slow = sea(rr, 320, 128, 384, 11)") # and are drawn from a finer net, so they do not flicker; the softness stays the same (4 times the size = 2 steps smaller)
sub('ocean/water.js',"max(c*DP*1.45,.17)*z*T*96.","max(c*DP*1.45,.17)*z*T*384."); sub('ocean/water.js',"log2(max(w*60./wTile,2.))","log2(max(w*240./wTile,8.))"); sub('ocean/water.js',"textureLod(tL,cuv(P)*.6,2.)","textureLod(tL,cuv(P)*.6,4.)"); sub('ocean/reef.js',"uTime*.004),1.5)","uTime*.004),3.5)")
sub('peak/air.js',"|| (turn++ & 1))) return;","|| (!globalThis.FILM && (turn++ & 1)))) return;") # the shadows on the mountain move in every picture as well
open(D+'/src/main.js','a').write('\n//DBG\n'+open(R+'/film/rig.js').read()+'\n//DBG\n')
subprocess.run(['node','build.mjs'],cwd=D,env={**os.environ,'KEEP':'1'},check=True)
