"""the whole island of Kauai at 10 m heights: raw/kauai_all"""
import os,numpy as np,rasterio,re,concurrent.futures as c
from rasterio.windows import from_bounds
from rasterio.enums import Resampling as RS
os.environ.update(AWS_NO_SIGN_REQUEST='YES',GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR'); B='/vsicurl/https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/1m/Projects/HI_FEMAR9Kauai_2019_D19/TIFF/USGS_1M_4_x%dy%d_HI_FEMAR9Kauai_2019_D19.tif'
x0,x1,y0,y1,st=410000,472000,2414000,2464000,10; o=np.full(((y1-y0)//st,(x1-x0)//st),np.nan,'f4'); T=[(41,244),(41,245),(42,243),(42,244),(42,245),(42,246),(43,243),(43,244),(43,245),(43,246),(44,242),(44,243),(44,244),(44,245),(44,246),(45,242),(45,243),(45,244),(45,245),(45,246),(46,243),(46,244),(46,245),(46,246)]
def one(k):
    with rasterio.open(B%k) as d:
        b=d.bounds; l,r=np.ceil(b.left/st)*st,np.floor(b.right/st)*st; lo,hi=np.ceil(b.bottom/st)*st,np.floor(b.top/st)*st; l,r,lo,hi=max(l,x0),min(r,x1),max(lo,y0),min(hi,y1)
        a=d.read(1,window=from_bounds(l,lo,r,hi,d.transform),out_shape=(int((hi-lo)/st),int((r-l)/st)),resampling=RS.average).astype('f4'); a[(a==d.nodata)|(a<-50)]=np.nan; j,i=int((y1-hi)/st),int((l-x0)/st); t=o[j:j+a.shape[0],i:i+a.shape[1]]; m=np.isnan(t)&~np.isnan(a); t[m]=a[m]
with c.ThreadPoolExecutor(6) as e: list(e.map(one,T))
o.tofile('raw/kauai_all.f32'); open('raw/kauai_all.txt','w').write(f'{x0} {y1} {st} {o.shape[1]} {o.shape[0]}\n'); print(o.shape,np.isnan(o).mean(),np.nanmax(o))
