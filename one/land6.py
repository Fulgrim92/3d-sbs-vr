"""heights of the wider surroundings (Copernicus GLO-30, free) on the grid of glob/NAME.txt: land6.py NAME CRS LAT0 LAT1 LON0 LON1"""
import sys,os,numpy as np,rasterio,concurrent.futures as c
from rasterio.vrt import WarpedVRT
from rasterio.enums import Resampling as RS
from rasterio.transform import from_origin
from rasterio.warp import transform_bounds
os.environ.update(AWS_NO_SIGN_REQUEST='YES',GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR'); n,crs=sys.argv[1:3]; a,b,l,m=map(int,sys.argv[3:7]); x0,y1,st,w,h=[float(v) for v in open(f'glob/{n}.txt').read().split()]; w,h=int(w),int(h); o=np.zeros((h,w),'f4')
def one(k):
    la,lo=k; t='Copernicus_DSM_COG_10_%s%02d_00_%s%03d_00_DEM'%('N' if la>=0 else 'S',abs(la),'E' if lo>=0 else 'W',abs(lo))
    try:
        with rasterio.open(f'/vsicurl/https://copernicus-dem-30m.s3.amazonaws.com/{t}/{t}.tif') as d:
            B=transform_bounds(d.crs,crs,*d.bounds,densify_pts=21); i0,i1=max(0,int((B[0]-x0)/st)),min(w,int((B[2]-x0)/st)+1); j0,j1=max(0,int((y1-B[3])/st)),min(h,int((y1-B[1])/st)+1)
            if i1<=i0 or j1<=j0: return 0
            with WarpedVRT(d,crs=crs,transform=from_origin(x0+i0*st,y1-j0*st,st,st),width=i1-i0,height=j1-j0,resampling=RS.average,nodata=-999) as v: z=v.read(1)
        q=o[j0:j1,i0:i1]; np.maximum(q,z,out=q); return 1
    except Exception as e: return 0
with c.ThreadPoolExecutor(10) as e: r=list(e.map(one,[(x,y) for x in range(a,b+1) for y in range(l,m+1)]))
o.tofile(f'glob/{n}.f32'); print(n,'tiles',sum(r),'highest',o.max(),'land %.3f'%(o>.5).mean())
