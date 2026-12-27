"""heights of the two places as plain rasters: land1.py kauai|iceland OUT -> NAME.f32 (float32, north up) + NAME.txt (x0 y1 step w h, map metres)"""
import sys,os,numpy as np,rasterio,concurrent.futures as c
from rasterio.windows import from_bounds
from rasterio.enums import Resampling as RS
which,O=sys.argv[1:3]
os.environ.update(AWS_NO_SIGN_REQUEST='YES',GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',GDAL_HTTP_MULTIPLEX='YES',GDAL_CACHEMAX='256')
def save(n,a,x0,y1,st): a.astype('<f4').tofile(f'{O}/{n}.f32'); open(f'{O}/{n}.txt','w').write(f'{x0} {y1} {st} {a.shape[1]} {a.shape[0]}\n'); print(n,a.shape,'step',st,'empty %.2f %%'%(100*np.isnan(a).mean()),'from',np.nanmin(a),'to',np.nanmax(a),flush=True)
if which=='kauai':
    B='/vsicurl/https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/1m/Projects/HI_FEMAR9Kauai_2019_D19/TIFF/USGS_1M_4_x%dy%d_HI_FEMAR9Kauai_2019_D19.tif'
    x0,x1,y0,y1,st=424000,442000,2444000,2460000,2; out=np.full(((y1-y0)//st,(x1-x0)//st),np.nan,'f4')
    def one(k):
        try:
            with rasterio.open(B%k) as d:
                b=d.bounds; l,r,lo,hi=max(x0,b.left),min(x1,b.right),max(y0,b.bottom),min(y1,b.top)
                l=np.ceil(l/st)*st; lo=np.ceil(lo/st)*st; r=np.floor(r/st)*st; hi=np.floor(hi/st)*st
                if r<=l or hi<=lo: return
                a=d.read(1,window=from_bounds(l,lo,r,hi,d.transform),out_shape=(int((hi-lo)/st),int((r-l)/st)),resampling=RS.average).astype('f4'); a[a==d.nodata]=np.nan; a[a<-50]=np.nan
                j,i=int((y1-hi)/st),int((l-x0)/st); t=out[j:j+a.shape[0],i:i+a.shape[1]]; m=np.isnan(t)&~np.isnan(a); t[m]=a[m]
        except Exception as e: print(k,str(e)[:90],flush=True)
    with c.ThreadPoolExecutor(4) as e: list(e.map(one,[(x,y) for x in (42,43,44) for y in (244,245,246)]))
    save('kauai',out,x0,y1,st)
else:
    B='/vsicurl/https://pgc-opendata-dems.s3.us-west-2.amazonaws.com/arcticdem/mosaics/v4.1/%s_dem_tiles.vrt'
    def cut(n,res,x0,x1,y0,y1,st):
        with rasterio.open(B%res) as d: a=d.read(1,window=from_bounds(x0,y0,x1,y1,d.transform),out_shape=((y1-y0)//st,(x1-x0)//st),resampling=RS.average).astype('f4'); a[a==d.nodata]=np.nan
        save(n,a,x0,y1,st)
    j=[('ice_all','32m',1225000,1305000,-2655000,-2600000,20),('ice_sko','2m',1252000,1259000,-2637000,-2629000,2),('ice_rey','2m',1278000,1288000,-2641000,-2631000,2)]
    with c.ThreadPoolExecutor(3) as e: list(e.map(lambda a:cut(*a),j))
