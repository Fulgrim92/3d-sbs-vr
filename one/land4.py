"""the wider land from the free 120 m mosaic of Sentinel-2 (all land, no clouds): land4.py probe | region NAME CRS X0 X1 Y0 Y1 STEP | globe STEP_DEG"""
import sys,os,re,numpy as np,rasterio,urllib.request,concurrent.futures as c
from rasterio.vrt import WarpedVRT
from rasterio.enums import Resampling as RS
from rasterio.transform import from_origin
from rasterio.warp import transform_bounds
os.environ.update(AWS_NO_SIGN_REQUEST='YES',AWS_REGION='eu-central-1',GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',GDAL_CACHEMAX='256'); H='https://sentinel-s2-l2a-mosaic-120.s3.amazonaws.com/'; DAY='2019/7/20/'
def tiles():
    f='glob/tiles.txt'
    if os.path.exists(f): return open(f).read().split()
    t=[]; m=''
    while True:
        s=urllib.request.urlopen(H+'?delimiter=/&prefix='+DAY+'&marker='+m,timeout=60).read().decode(); q=re.findall(r'<Prefix>'+DAY+r'([^<]+)/</Prefix>',s); t+=q
        if '<IsTruncated>true' not in s or not q: break
        m=DAY+q[-1]+'/'
    open(f,'w').write(' '.join(t)); return t
def warp(t,b,crs,x0,y1,st,w,h):
    try:
        with rasterio.open('/vsicurl/'+H+DAY+t+'/%s.tif'%b,**({'overview_level':3} if crs=='EPSG:4326' else {})) as d:
            B=transform_bounds(d.crs,crs,*d.bounds,densify_pts=21)
            if crs=='EPSG:4326' and B[2]<B[0]: B=(B[0],B[1],180.,B[3]) if B[0]>0 and t[:2]!='01' else (-180.,B[1],B[2],B[3])
            i0,i1=max(0,int((B[0]-x0)/st)),min(w,int(np.ceil((B[2]-x0)/st))); j0,j1=max(0,int((y1-B[3])/st)),min(h,int(np.ceil((y1-B[1])/st)))
            if i1<=i0 or j1<=j0: return None
            with WarpedVRT(d,crs=crs,transform=from_origin(x0+i0*st,y1-j0*st,st,st),width=i1-i0,height=j1-j0,resampling=RS.average if st>200 or crs=='EPSG:4326' else RS.cubic) as v: return i0,j0,v.read(1)
    except Exception as e: return str(e)[:80]
a=sys.argv
if a[1]=='probe':
    t=tiles(); print(len(t),[x for x in t if x[:2] in('26','27','28') and x[2] in 'VW'],[x for x in t if x[:2] in('03','04','05') and x[2] in 'Q'])
    with rasterio.open('/vsicurl/'+H+DAY+'04Q/B04.tif') as d: print(d.profile,d.overviews(1),d.res,d.read(1,out_shape=(300,200)).max())
else:
    if a[1]=='region': n,crs=a[2:4]; x0,x1,y0,y1,st=map(float,a[4:9]); T=tiles(); W=transform_bounds(crs,'EPSG:4326',x0,y0,x1,y1); z=lambda l:int((l+180)//6)+1; T=[x for x in T if z(W[0])-1<=int(x[:2])<=z(W[2])+1 and abs('CDEFGHJKLMNPQRSTUVWX'.index(x[2])*8-76-(W[1]+W[3])/2)<(W[3]-W[1])/2+9]
    else: n,crs='globe','EPSG:4326'; st=float(a[2]); x0,x1,y0,y1=-180,180,-90,90; T=tiles()
    w,h=int(round((x1-x0)/st)),int(round((y1-y0)/st)); out=np.zeros((h,w,3),'u2' if a[1]=='region' else 'u2'); print(n,w,h,len(T),'tiles',flush=True); bad=0
    J=[(t,k,b) for t in T for k,b in enumerate(('B04','B03','B02'))]
    with c.ThreadPoolExecutor(24) as e:
        for (t,k,b),r in zip(J,e.map(lambda q:warp(q[0],q[2],crs,x0,y1,st,w,h),J)):
            if isinstance(r,str): bad+=1; (bad<4 and print(t,b,r,flush=True)); continue
            if r is None: continue
            i,j,v=r; q=out[j:j+v.shape[0],i:i+v.shape[1],k]; m=(v>0)&(q==0); q[m]=v[m]
    out.tofile(f'glob/{n}.u16'); open(f'glob/{n}.txt','w').write(f'{x0} {y1} {st} {w} {h}\n'); print(n,'bad',bad,'filled %.2f'%(out[...,0]>0).mean(),'p50/99',np.percentile(out[out>0][::97],[50,99]))
    from PIL import Image; s=max(1,w//1400); p=out[::s,::s].astype('f4'); Image.fromarray((np.clip(p/np.percentile(p[p>0],99.3),0,1)**(1/1.8)*255).astype('u1')).save(f'glob/{n}.jpg',quality=88)
