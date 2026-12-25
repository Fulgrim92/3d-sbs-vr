# films every scene in pieces, then joins and compresses them: python3 film/queue.py PAGE OUT [workers]. Finished pieces are kept, so it can be stopped and started again.
import json,os,subprocess,sys,threading,time
R=os.path.dirname(os.path.abspath(__file__)); PAGE,OUT=sys.argv[1:3]; WORK=int(sys.argv[3]) if len(sys.argv)>3 else 2; ONLY=int(sys.argv[4])-1 if len(sys.argv)>4 else -1 # a fourth number NN only compresses scene NN again
FPS=30; PIECE=150
os.makedirs(OUT+'/parts',exist_ok=True)
# the page knows how many stops there are and how long each lasts; ORDER=2,8,3 (environment) = these first or only these with LIMIT=1
if subprocess.run(['node','--expose-gc',R+'/shoot.cjs',PAGE,OUT+'/stops.json','all']).returncode: sys.exit('the page does not start')
LEN=[round(x) for x in json.load(open(OUT+'/stops.json'))]; ORDER=[int(x) for x in os.environ.get('ORDER','').split(',') if x]; ORDER+=[] if os.environ.get('LIMIT') else [s for s in range(len(LEN)) if s not in ORDER]
CRFS=json.loads(os.environ.get('CRFS','{}')) # {"12":31}: other quality for single stops (numbers from 0)
EXTRA={}; SOFT={}
HEVC=lambda s:['-c:v','libx265','-preset',os.environ.get('PRESET','medium'),'-crf',str(CRFS.get(str(s),os.environ.get('CRF','28'))),'-x265-params','log-level=error:pools=2:frame-threads=1:rc-lookahead=15:keyint=60:min-keyint=60:open-gop=0:aq-mode=3:vbv-maxrate=20000:vbv-bufsize=20000:colorprim=bt709:transfer=bt709:colormatrix=bt709:range=limited'+EXTRA.get(s,''),*SOFT.get(s,[]),'-tag:v','hvc1']
lock=threading.Lock()
def log(*a):
    with lock: open(OUT+'/log.txt','a').write(time.strftime('%d %H:%M:%S ')+' '.join(map(str,a))+'\n')
def run(args,limit):
    try: return subprocess.run(args,capture_output=True,text=True,timeout=limit)
    except subprocess.TimeoutExpired as e: return subprocess.CompletedProcess(args,99,'','too slow')
def frames(f):
    r=run(['ffprobe','-v','error','-count_packets','-select_streams','v','-show_entries','stream=nb_read_packets','-of','csv=p=0',f],60); return int(r.stdout.strip().strip(',') or 0) if r.returncode==0 else 0
part=lambda s,a:f'{OUT}/parts/{s+1:02d}-{a:04d}.mp4'
jobs=[(s,a,min(PIECE,LEN[s]*FPS-a)) for s in ORDER for a in range(0,LEN[s]*FPS,PIECE)]
def piece(s,a,n):
    f=part(s,a); t=f.replace('.mp4','.tmp.mp4')
    if os.path.exists(f): return True
    for go in range(3):
        t0=time.time(); r=run(['node','--expose-gc',R+'/shoot.cjs',PAGE,t,str(s),str(a),str(n),str(FPS)],5400); k=frames(t) if r.returncode==0 else 0
        if k==n: os.rename(t,f); log('piece',s+1,a,n,round((time.time()-t0)/n,2),'s/frame',round(os.path.getsize(f)*8/(n/FPS)/1e6,1),'Mbit/s'); return True
        log('FAILED',s+1,a,'code',r.returncode,'frames',k,(r.stdout+r.stderr)[-300:].replace('\n',' '))
    return False
def sound(s):
    j=f'{OUT}/{s+1:02d}.json'
    for go in range(3):
        if os.path.exists(j): return True
        t=j.replace('.json','.tmp.json'); r=run(['node','--expose-gc',R+'/shoot.cjs',PAGE,t,str(s)],900)
        if r.returncode==0: os.rename(t.replace('.json','.wav'),j.replace('.json','.wav')); os.rename(t,j); log('sound',s+1,r.stdout.strip())
        else: log('SOUND FAILED',s+1,(r.stdout+r.stderr)[-300:].replace('\n',' '))
    return os.path.exists(j)
def join(s,first=False):
    f=f'{OUT}/skywalk-{s+1:02d}.mp4'; L=[part(s,a) for k,a,n in jobs if k==s]
    if (os.path.exists(f) and s!=ONLY) or not all(map(os.path.exists,L)): return
    if not sound(s): return
    l=f'{OUT}/{s+1:02d}.txt'; open(l,'w').write(''.join(f"file '{os.path.abspath(p)}'\n" for p in L)); t=f.replace('.mp4','.tmp.mp4'); T=LEN[s]
    r=run(['nice','-n','-10' if first else '0','ffmpeg','-hide_banner','-loglevel','error','-y','-f','concat','-safe','0','-i',l,'-i',f'{OUT}/{s+1:02d}.wav','-map','0:v','-map','1:a',*HEVC(s),'-af',f'afade=t=out:st={T-2}:d=2,aresample=48000','-c:a','aac','-b:a','112k','-t',str(T),'-movflags','+faststart',t],14400)
    if r.returncode==0 and frames(t)==T*FPS: os.rename(t,f); log('SCENE DONE',s+1,round(os.path.getsize(f)/1e6,1),'MB')
    else: log('JOIN FAILED',s+1,r.stderr[-300:],frames(t))
if ONLY>=0: join(ONLY); sys.exit()
it=iter(jobs)
def worker():
    while True:
        with lock: j=next(it,None)
        if j is None: return
        piece(*j)
T=[threading.Thread(target=worker) for _ in range(WORK)]; [t.start() for t in T]
busy=set()
def packer(first): # beside the filming, finished scenes are compressed, two at a time
    while True:
        alive=any(t.is_alive() for t in T)
        for s in ORDER:
            with lock:
                if s in busy: continue
                busy.add(s)
            join(s,first)
            with lock: busy.discard(s)
        if not alive: return
        time.sleep(10)
if os.environ.get('NOJOIN'): [t.join() for t in T]; log('END'); sys.exit() # only films; film/pack.py compresses
P=[threading.Thread(target=packer,args=(k==0,)) for k in range(2)]; [t.start() for t in P]; [t.join() for t in P]
log('END')
