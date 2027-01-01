import subprocess,sys,numpy as np,glob
from concurrent.futures import ThreadPoolExecutor
def one(f):
    r=subprocess.run(['ffmpeg','-v','error','-ss','1','-i',f,'-frames:v','1','-f','rawvideo','-pix_fmt','gray','-'],stdout=subprocess.PIPE).stdout; g=np.frombuffer(r,'u1').reshape(2160,3840).astype(float)
    def dev(y,a,b,s): return np.abs(g[y,a:b]-g[y-3*s,a:b]).mean()
    return f[-8:-4],[round(dev(y,a,b,s),1) for y,a,b,s in ((1087,0,1088,1),(1087,1088,1920,1),(1088,0,1920,-1),(543,1088,1920,1),(544,1088,1920,-1))]
with ThreadPoolExecutor(2) as e:
    for f,v in e.map(one,sorted(glob.glob('out/p???.mp4'))): print(f,v,'  <<<' if max(v)>8 else '')
