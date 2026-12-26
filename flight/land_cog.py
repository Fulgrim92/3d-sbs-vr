import io,urllib.request as U,tifffile,numpy as np
class R(io.RawIOBase):
    def __init__(s,u,B=1<<18): s.u=u; s.p=0; s.B=B; s.c={}; r=U.urlopen(U.Request(u,method='HEAD'),timeout=60); s.n=int(r.headers['content-length']); s.t=0
    def seekable(s): return True
    def readable(s): return True
    def tell(s): return s.p
    def seek(s,o,w=0): s.p=o if w==0 else s.p+o if w==1 else s.n+o; return s.p
    def blk(s,i):
        if i not in s.c:
            for k in range(4):
                try: s.c[i]=U.urlopen(U.Request(s.u,headers={'Range':f'bytes={i*s.B}-{min(s.n,(i+1)*s.B)-1}'}),timeout=60).read(); s.t+=len(s.c[i]); break
                except Exception as e: err=e
        return s.c[i]
    def read(s,n=-1):
        if n<0: n=s.n-s.p
        a=s.p; b=min(s.n,a+n); o=b''.join(s.blk(i) for i in range(a//s.B,(b+s.B-1)//s.B)); k=a//s.B*s.B; s.p=b; return o[a-k:b-k]
if __name__=='__main__':
    r=R('https://data.geo.admin.ch/ch.swisstopo.swissaltiregio/swissaltiregio/swissaltiregio_2056_5728.tif'); print(r.n)
    t=tifffile.TiffFile(r)
    for p in t.pages: print(p.shape,p.dtype,p.is_tiled and p.tile,p.compression)
    p=t.pages[0]; print({k.name:str(k.value)[:200] for k in p.tags if 'Geo' in k.name or 'Model' in k.name or 'GDAL' in k.name}); print(r.t)
