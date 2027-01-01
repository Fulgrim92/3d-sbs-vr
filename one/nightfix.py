import numpy as np
from PIL import Image
from scipy.ndimage import maximum_filter, uniform_filter
a=np.fromfile('glob/night.raw','u1').reshape(2048,4096).astype('f4'); b=np.fromfile('glob/blue.raw','u1').reshape(2048,4096,3).astype('f4')
lum=b.mean(2); la=90-np.arange(2048)/2048*180
br=np.clip((uniform_filter(maximum_filter(lum,7),5)-75)/45,0,1)   # snow, ice, sand: bright ground
br=np.maximum(br,(np.clip((np.abs(la)-58)/4,0,1))[:,None])         # far north and south: snow in the map of the night
thr=33+27*br; l=np.maximum(0,a-thr); g=np.where(l>0,33+l*(1+.45*br),np.minimum(a,33))
g=np.clip(g,0,255).astype('u1'); g.tofile('glob/night2.raw')
def p(n,la,lo): y=int((90-la)/180*2048); x=int((lo+180)/360*4096); print(n,int(a[y-1:y+2,x-1:x+2].max()),'->',int(g[y-1:y+2,x-1:x+2].max()), 'bright %.2f'%br[y,x])
for t in (('Iceland mid',65,-18),('Reykjavik',64.14,-21.9),('Dublin',53.35,-6.26),('London',51.5,-.1),('Greenland',72,-40),('Sahara',22,5),('NYC',40.7,-74),('Edmonton',53.5,-113.5),('Oslo',59.9,10.7),('Cairo',30.05,31.25),('LA',34,-118.2),('Seattle',47.6,-122.3),('Honolulu',21.3,-157.9)): p(*t)
Image.fromarray(np.vstack([np.clip((x.astype('f4')-33)*3,0,255)[::2,::2] for x in (a,g)]).astype('u1')).save('film/chk/nt.png')
