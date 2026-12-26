# films the whole film: python3 film/queue.py PAGE OUT [recorders]        (PAGE = test.html made by film/build.py; 4 recorders on 4 cores, each keeps one core busy)
# Every piece (240 pictures) is compressed at once in its final quality (H.264; CODEC=hevc for H.265) and only counts when it is whole, so the job may be interrupted at any time (also by a restart of the machine):
# start it again with the same words and it goes on; at most the pieces under way are lost. A finished scene is joined without compressing again: OUT/skywalk-NN.mp4 (NN = stop + 1), with sound.
#   python3 film/queue.py --status OUT        how far it is
#   film a scene again after a change: delete OUT/skywalk-NN.mp4, OUT/NN.* and OUT/parts/NN-*, start with the new page
# environment: ORDER=2,8,3 these stops first (numbers from 0; LIMIT=1: only these), CRF=19 quality, CRFS={"12":24} for single stops, PRESET=veryfast, MAXRATE=60 (Mbit/s, the most in one second), SHARP=.9 smaller faces, SHORT=4 only the first seconds of every stop (a trial)
import fcntl,glob,hashlib,json,os,shutil,signal,subprocess,sys,threading,time
R=os.path.dirname(os.path.abspath(__file__)); E=os.environ.get; FPS=30; PIECE=int(E('PIECE','240'))
if sys.argv[1]=='--status': print(open(sys.argv[2]+'/status.txt').read()); sys.exit()
SRC,OUT=sys.argv[1:3]; WORK=int(sys.argv[3]) if len(sys.argv)>3 else 4; PAGE=OUT+'/page.html'; os.makedirs(OUT+'/parts',exist_ok=True)
hold=open(OUT+'/lock','w')
try: fcntl.flock(hold,fcntl.LOCK_EX|fcntl.LOCK_NB)
except OSError: sys.exit('already running in '+OUT)
lock=threading.Lock(); kids=set(); ending=False
def log(*a):
    with lock: open(OUT+'/log.txt','a').write(time.strftime('%d %H:%M:%S ')+' '.join(map(str,a))+'\n')
def run(args,limit): # every child has its own group, so that stopping it takes its browser along
    p=subprocess.Popen(args,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True,start_new_session=True)
    with lock: kids.add(p)
    try: o,e=p.communicate(timeout=limit); c=p.returncode
    except subprocess.TimeoutExpired: os.killpg(p.pid,signal.SIGKILL); o,e=p.communicate(); c,e=99,'too slow'
    with lock: kids.discard(p)
    return subprocess.CompletedProcess(args,c,o,e)
def stop(*a):
    global ending; ending=True
    for p in list(kids):
        try: os.killpg(p.pid,signal.SIGTERM)
        except OSError: pass
    open(OUT+'/log.txt','a').write(time.strftime('%d %H:%M:%S ')+'stopped\n'); os._exit(1)
signal.signal(signal.SIGTERM,stop); signal.signal(signal.SIGINT,stop)
for f in glob.glob(OUT+'/parts/*.tmp.mp4')+glob.glob(OUT+'/*.tmp.*'): os.remove(f) # what an interruption left
# the page is copied, so that building again does not disturb a running job
h=lambda f: hashlib.md5(open(f,'rb').read()).hexdigest() if os.path.exists(f) else ''
if h(SRC)!=h(PAGE):
    if os.path.exists(PAGE): log('NEW PAGE: finished pieces are kept, all others come from the new one')
    shutil.copy(SRC,PAGE+'.new'); os.replace(PAGE+'.new',PAGE)
    if os.path.exists(OUT+'/stops.json'): os.remove(OUT+'/stops.json')
if not os.path.exists(OUT+'/stops.json'):
    r=run(['node','--expose-gc',R+'/shoot.cjs',PAGE,OUT+'/stops.tmp.json','all'],600)
    if r.returncode: sys.exit('the page does not start: '+r.stdout+r.stderr)
    os.replace(OUT+'/stops.tmp.json',OUT+'/stops.json')
LEN=[min(round(x),int(E('SHORT','9999'))) for x in json.load(open(OUT+'/stops.json'))]; ORDER=[int(x) for x in E('ORDER','').split(',') if x]; ORDER+=[] if E('LIMIT') else [s for s in range(len(LEN)) if s not in ORDER]
CRFS=json.loads(E('CRFS','{}')); M=E('MAXRATE','60')+'000'
COL=['-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-video_track_timescale','15360']
def codec(s): # H.264 by default: x265 takes 2 to 3 seconds of processor a picture here, half as much as the drawing; x264 veryfast .25 for nearly the same size and quality
    crf=str(CRFS.get(str(s),E('CRF','19')))
    if E('CODEC')=='hevc': return ['-c:v','libx265','-preset',E('PRESET','medium'),'-crf',crf,'-x265-params',f'log-level=error:pools=2:frame-threads=1:rc-lookahead=15:keyint=60:min-keyint=60:scenecut=0:open-gop=0:aq-mode=3:vbv-maxrate={M}:vbv-bufsize={M}:colorprim=bt709:transfer=bt709:colormatrix=bt709:range=limited','-tag:v','hvc1',*COL]
    return ['-c:v','libx264','-preset',E('PRESET','veryfast'),'-profile:v','high','-level','5.1','-crf',crf,'-maxrate',M+'k','-bufsize',M+'k','-g','60','-keyint_min','60','-sc_threshold','0','-aq-mode','3','-threads','2',*COL]
def frames(f):
    r=run(['ffprobe','-v','error','-count_packets','-select_streams','v','-show_entries','stream=nb_read_packets','-of','csv=p=0',f],120); return int(r.stdout.strip().strip(',') or 0) if r.returncode==0 else 0
part=lambda s,a:f'{OUT}/parts/{s+1:02d}-{a:04d}.mp4'; film=lambda s:f'{OUT}/skywalk-{s+1:02d}.mp4'
jobs=[(s,a,min(PIECE,LEN[s]*FPS-a)) for s in ORDER for a in range(0,LEN[s]*FPS,PIECE)]
T0=time.time(); made=0
def status():
    done=sum(n for s,a,n in jobs if os.path.exists(part(s,a)) or os.path.exists(film(s))); all=sum(n for s,a,n in jobs); v=made/max(1,time.time()-T0)
    t=f'{done} of {all} pictures ({100*done/max(all,1):.1f} %), '+(f'{1/v:.2f} s each, {(all-done)/v/3600:.1f} hours to go' if v else 'just started')+f', {shutil.disk_usage(OUT).free/1e9:.1f} GB free, '+time.strftime('%d %H:%M')
    open(OUT+'/status.txt','w').write(t+'\n'+' '.join(f'{s}:{sum(n for k,a,n in jobs if k==s and (os.path.exists(part(k,a)) or os.path.exists(film(k))))/(LEN[s]*FPS):.0%}' for s in ORDER)); return t
def piece(s,a,n):
    global made
    f=part(s,a); t=f.replace('.mp4','.tmp.mp4')
    if os.path.exists(f) or os.path.exists(film(s)): return
    while shutil.disk_usage(OUT).free<1.5e9: log('DISK FULL, waiting'); time.sleep(120)
    for go in range(3):
        t0=time.time(); r=run(['env','VCODEC='+json.dumps(codec(s)),'node','--expose-gc',R+'/shoot.cjs',PAGE,t,str(s),str(a),str(n),str(FPS)],n*60+900); k=frames(t) if r.returncode==0 else 0
        if k==n and '[e]' not in r.stdout:
            os.replace(t,f)
            with lock: made+=n
            log('piece',s,a,n,round((time.time()-t0)/n,2),'s a picture,',round(os.path.getsize(f)*8/(n/FPS)/1e6,1),'Mbit/s |',status()); return
        log('FAILED',s,a,'code',r.returncode,'pictures',k,(r.stdout+r.stderr)[-400:].replace('\n',' '))
        if k==n and go==2: os.replace(t,f) # whole, but the page complained: kept, see the log
def sound(s):
    j=f'{OUT}/{s+1:02d}.json'
    for go in range(3):
        if os.path.exists(j): return True
        t=j.replace('.json','.tmp.json'); r=run(['node','--expose-gc',R+'/shoot.cjs',PAGE,t,str(s)],1800)
        if r.returncode==0: os.replace(t.replace('.json','.wav'),j.replace('.json','.wav')); os.replace(t,j); log('sound',s,r.stdout.strip())
        else: log('SOUND FAILED',s,(r.stdout+r.stderr)[-300:].replace('\n',' '))
    return os.path.exists(j)
def join(s):
    f=film(s); L=[part(k,a) for k,a,n in jobs if k==s]
    if os.path.exists(f) or not all(map(os.path.exists,L)) or not sound(s): return
    l=f'{OUT}/{s+1:02d}.txt'; open(l,'w').write(''.join(f"file '{os.path.abspath(p)}'\n" for p in L)); t=f.replace('.mp4','.tmp.mp4'); T=LEN[s]
    r=run(['ffmpeg','-hide_banner','-loglevel','error','-y','-f','concat','-safe','0','-i',l,'-i',f'{OUT}/{s+1:02d}.wav','-map','0:v','-map','1:a','-c:v','copy',*(['-tag:v','hvc1'] if E('CODEC')=='hevc' else []),'-af',f'afade=t=out:st={T-2}:d=2,aresample=48000','-c:a','aac','-b:a','192k','-t',str(T),'-movflags','+faststart',t],3600); k=frames(t) if r.returncode==0 else 0
    if k!=T*FPS: return log('JOIN FAILED',s,r.stderr[-300:],k)
    os.replace(t,f); log('SCENE DONE',s,round(os.path.getsize(f)/1e6,1),'MB',round(os.path.getsize(f)*8/T/1e6,1),'Mbit/s')
    if not E('KEEP'): [os.remove(p) for p in L]
it=iter([j for j in jobs if not os.path.exists(part(*j[:2])) and not os.path.exists(film(j[0]))]); joining=threading.Lock()
def worker():
    while True:
        with lock: j=next(it,None)
        if j is None: return
        piece(*j)
        with joining: join(j[0])
log('START',WORK,'recorders |',status())
with joining: [join(s) for s in ORDER]
W=[threading.Thread(target=worker,daemon=True) for _ in range(WORK)]; [w.start() for w in W]
while any(w.is_alive() for w in W): time.sleep(1)
for s in ORDER: join(s)
left=[s for s in ORDER if not os.path.exists(film(s))]; log('END |',status(),'| not finished:',left or 'none'); sys.exit(1 if left else 0)
