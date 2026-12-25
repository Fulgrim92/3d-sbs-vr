# compresses all finished pieces (filmed/parts) for ONE app under the 400 MiB sending limit: python3 film/pack.py OUT NN=CRF [NN=CRF ...]. Pieces already done at that crf are kept; every scene ends as OUT/skywalk-NN.mp4
# The glasses show about 100 of the 180 degrees: the middle gets the full quality, the rim and the poles (stretched wide in this projection) get less.
import glob,os,subprocess,sys,threading,time
R=os.path.dirname(os.path.abspath(__file__)); F=R+'/../filmed'; OUT=sys.argv[1]; WANT=[(int(a.split('=')[0]),float(a.split('=')[1])) for a in sys.argv[2:]]
LEN=[40,46,93,84,80,76,103,40,42,50,56,50,56,60]; FPS=30; os.makedirs(OUT+'/pieces',exist_ok=True); lock=threading.Lock()
ROI='addroi=427:448:1066:1024:0,addroi=2347:448:1066:1024:0,addroi=213:267:1494:1386:3/51,addroi=2133:267:1494:1386:3/51,addroi=0:0:3840:1920:5/51'
EXTRA={11:':cbqpoffs=-5:crqpoffs=-5',8:':cbqpoffs=-6:crqpoffs=-6'}; SOFT={11:'gblur=sigma=0.7,'}; BUSY=(3,4,6,7,11) # busy scenes: no smoothing filter, it washes out the detail
X='log-level=error:pools=1:frame-threads=1:rc-lookahead=20:keyint=150:min-keyint=150:scenecut=0:open-gop=0:aq-mode=3:vbv-maxrate=20000:vbv-bufsize=20000:colorprim=bt709:transfer=bt709:colormatrix=bt709:range=limited'
def log(*a):
    with lock: open(OUT+'/log.txt','a').write(time.strftime('%d %H:%M:%S ')+' '.join(map(str,a))+'\n')
def frames(f): return int(subprocess.run(['ffprobe','-v','error','-count_packets','-select_streams','v','-show_entries','stream=nb_read_packets','-of','csv=p=0',f],capture_output=True,text=True).stdout.strip().strip(',') or 0)
name=lambda s,c,p:f'{OUT}/pieces/{c:g}-{os.path.basename(p)}'
src={s:sorted(glob.glob(f'{F}/parts/{s:02d}-????.mp4')) for s,c in WANT}
def one(s,c,p):
    o=name(s,c,p); t=o.replace('.mp4','.tmp.mp4')
    if os.path.exists(o): return
    r=subprocess.run(['ffmpeg','-v','error','-y','-i',p,'-an','-vf',SOFT.get(s,'')+ROI,'-c:v','libx265','-preset','medium','-crf',f'{c:g}','-x265-params',X+(':no-sao=1' if s in BUSY else '')+EXTRA.get(s,''),'-tag:v','hvc1','-video_track_timescale','15360',t],capture_output=True,text=True)
    if r.returncode==0 and frames(t)==frames(p): os.rename(t,o)
    else: log('FAILED',o,r.stderr[-300:])
def join(s,c):
    L=[name(s,c,p) for p in src[s]]; T=LEN[s-1]; f=f'{OUT}/skywalk-{s:02d}.mp4'; t=f.replace('.mp4','.tmp.mp4'); l=f'{OUT}/{s:02d}.txt'
    if not all(map(os.path.exists,L)): return log('FAILED',s,'pieces missing')
    open(l,'w').write(''.join(f"file '{os.path.abspath(p)}'\n" for p in L))
    r=subprocess.run(['ffmpeg','-v','error','-y','-f','concat','-safe','0','-i',l,'-i',f'{F}/{s:02d}.wav','-map','0:v','-map','1:a','-c:v','copy','-tag:v','hvc1','-af',f'afade=t=out:st={T-2}:d=2,aresample=48000','-c:a','aac','-b:a','112k','-t',str(T),'-movflags','+faststart',t],capture_output=True,text=True)
    if r.returncode==0 and frames(t)==T*FPS: os.rename(t,f); log('SCENE DONE',s,f'crf {c:g}',round(os.path.getsize(f)/1e6,1),'MB')
    else: log('FAILED join',s,r.stderr[-300:],frames(t))
jobs=[(s,c,p) for s,c in WANT for p in src[s]]; left={s:len(src[s]) for s,c in WANT}; it=iter(jobs)
def worker():
    while True:
        with lock: j=next(it,None)
        if j is None: return
        one(*j)
        with lock: left[j[0]]-=1; last=left[j[0]]==0
        if last: join(j[0],j[1])
T=[threading.Thread(target=worker) for _ in range(4)]; [t.start() for t in T]; [t.join() for t in T]; log('END')
