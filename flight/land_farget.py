"""fetch heights and photo of far2, far3"""
import sys; sys.path[:0]=['/tmp/claude-0/s/584410812072/scratchpad/wt/fly/flight']
from land_cog import *; from PIL import Image; import concurrent.futures as cf
T='/tmp/claude-0/s/584410812072/scratchpad/flight/tmp/'
r=R('https://data.geo.admin.ch/ch.swisstopo.swissaltiregio/swissaltiregio/swissaltiregio_2056_5728.tif'); t=tifffile.TiffFile(r)
def heights(pi,step,e0,n1,w,h):
    p=t.pages[pi]; ox,oy=int(round((e0-2385000)/step)),int(round((1404000-n1)/step)); o=np.zeros((h,w),'f4'); tw=(p.imagewidth+255)//256
    J=[(y,x) for y in range(oy//256,(oy+h-1)//256+1) for x in range(ox//256,(ox+w-1)//256+1)]
    B=set()
    for y,x in J:
        i=y*tw+x; a,n=p.dataoffsets[i],p.databytecounts[i]; B.update(range(a//r.B,(a+n)//r.B+1))
    with cf.ThreadPoolExecutor(8) as q: list(q.map(r.blk,B))
    for y,x in J:
        i=y*tw+x; r.seek(p.dataoffsets[i]); b=r.read(p.databytecounts[i]); a=p.decode(b,i)[0]; a=np.squeeze(a)
        ys,xs=y*256-oy,x*256-ox; a0,b0=max(0,ys),max(0,xs); a1,b1=min(h,ys+a.shape[0]),min(w,xs+a.shape[1]); o[a0:a1,b0:b1]=a[a0-ys:a1-ys,b0-xs:b1-xs]
    return o
def photo(z,step,e0,n1,w,h):
    ox,oy=int(round((e0-2420000)/step)),int(round((1350000-n1)/step)); o=np.zeros((h,w,3),'u1')
    def g(k):
        y,x=k
        for i in range(4):
            try: a=np.asarray(Image.open(io.BytesIO(U.urlopen(f'https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.swissimage/default/current/2056/{z}/{x}/{y}.jpeg',timeout=40).read())).convert('RGB')); break
            except Exception as e: a=None; err=e
        if a is None: print('none',k,err); return
        ys,xs=y*256-oy,x*256-ox; a0,b0=max(0,ys),max(0,xs); a1,b1=min(h,ys+256),min(w,xs+256); o[a0:a1,b0:b1]=a[a0-ys:a1-ys,b0-xs:b1-xs]
    with cf.ThreadPoolExecutor(8) as q: list(q.map(g,[(y,x) for y in range(oy//256,(oy+h-1)//256+1) for x in range(ox//256,(ox+w-1)//256+1)]))
    return o
E3,N3=2651000,1312520  # far3 1500 px of 120 m
if 1:
    np.save(T+'f3h.npy',heights(1,40,2651000-0,1312520+0,4500,4500)); print(r.t)
    np.save(T+'f3c.npy',photo(18,50,2651000,1312500,3600,3600))
    np.save(T+'f2h.npy',heights(0,10,2726000,1237500,3000,3000)); print(r.t)
    np.save(T+'f2c.npy',photo(20,10,2726000,1237500,3000,3000))
    a=np.load(T+'f3h.npy');b=np.load(T+'f2h.npy');print(a.min(),a.max(),b.min(),b.max())
    Image.fromarray(np.hstack([np.load(T+'f3c.npy')[::4,::4],np.load(T+'f2c.npy')[::3,::3][:900]])).save(T+'far.png') if 0 else None
    Image.fromarray(np.load(T+'f3c.npy')).resize((1100,1100)).save(T+'f3.png'); Image.fromarray(np.load(T+'f2c.npy')).resize((1100,1100)).save(T+'f2.png')
