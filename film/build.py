# makes film/film.html: the experience with the recorder built in and nothing hidden outside the view
import os,shutil,subprocess,sys
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); D=sys.argv[1]
shutil.rmtree(D+'/src',ignore_errors=True); os.makedirs(D,exist_ok=True); shutil.copytree(R+'/src',D+'/src')
for f in('build.mjs','package.json'): shutil.copy(R+'/'+f,D)
if not os.path.exists(D+'/node_modules'): os.symlink(R+'/node_modules',D+'/node_modules')
def sub(f,a,b):
    p=D+'/src/'+f; t=open(p).read(); assert t.count(a)==1,(f,a,t.count(a)); open(p,'w').write(t.replace(a,b))
sub('ocean/core.js',"const f = x * cam[3] + y * cam[4] + z * cam[5], d = x * x + y * y + z * z;\n  return","const f = x * cam[3] + y * cam[4] + z * cam[5], d = x * x + y * y + z * z; if (globalThis.FILM) return f > -r * 1.7 - 1;\n  return")
sub('ocean/core.js',"if (d > r * r * 1.5 && Math","if (globalThis.FILM ? f < -r * 1.7 - 1 : d > r * r * 1.5 && Math")
sub('peak/terrain.js',"    for (let s = 0; s < NS; s++) { let d = az","    if (globalThis.FILM) { for (let s = 0; s < NS; s++) objects[s].visible = true; for (const m of nmesh) m.visible = true; for (const m of land) m.visible = true; return; }\n    for (let s = 0; s < NS; s++) { let d = az")
sub('ocean/abyss.js',"stacks[5].visible = cam[5] > -.75; stacks[6].visible = cam[5] < .75;","stacks[5].visible = globalThis.FILM || cam[5] > -.75; stacks[6].visible = globalThis.FILM || cam[5] < .75;")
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
