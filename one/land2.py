"""colours of the ground from Sentinel-2, on the grids of land1.py at 10 m: NAME.ref = float16 [h][w][4] red green blue near-infrared reflectance"""
import sys,os,numpy as np,rasterio,concurrent.futures as c
from rasterio.vrt import WarpedVRT
from rasterio.enums import Resampling as RS
from rasterio.transform import from_origin
os.environ.update(AWS_NO_SIGN_REQUEST='YES',GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR'); n,crs,x0,x1,y0,y1,st,p=sys.argv[1:9]; x0,x1,y0,y1,st=map(int,(x0,x1,y0,y1,st)); w,h=(x1-x0)//st,(y1-y0)//st
def one(b):
    with rasterio.open('/vsicurl/https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/%s/%s.tif'%(p,b)) as d, WarpedVRT(d,crs=crs,transform=from_origin(x0,y1,st,st),width=w,height=h,resampling=RS.cubic) as v: return v.read(1)/1e4
with c.ThreadPoolExecutor(4) as e: a=np.stack(list(e.map(one,['B04','B03','B02','B08'])),-1)
a.astype('<f2').tofile(f'raw/{n}.ref'); open(f'raw/{n}.ref.txt','w').write(f'{x0} {y1} {st} {w} {h}\n'); print(n,a.shape,a.mean((0,1)).round(3),'empty %.1f %%'%(100*(a[...,0]==0).mean()))
from PIL import Image; Image.fromarray((np.clip(a[::2,::2,:3]*3.2,0,1)**(1/1.8)*255).astype('u1')).save(f'raw/{n}.jpg',quality=88)
