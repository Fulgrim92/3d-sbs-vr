"""swissBUILDINGS3D 3.0 (CityGML) -> triangles of roofs and walls (b.npz) and the raster of footprints (foot.npy, 0.5 m, building number)."""
from land_lib import *
import re,glob
from PIL import ImageDraw
tri=[];typ=[];bid=[];art=[]; n=0; seen=set()
for f_ in sorted(glob.glob(T+'b/*.gml')):
    b=-1; k=None; skip=False; val=False
    for l in open(f_,encoding='utf8'):
        if '<bldg:Building ' in l:
            i=l.split('"')[1]; skip=i in seen; seen.add(i); b=n; n+=1; art.append(''); k=None
        elif 'Surface gml:id' in l: k={'Roof':0,'Wall':1,'Grou':2}.get(l.split('<bldg:')[1][:4]) if '<bldg:' in l else k
        elif 'name="OBJEKTART"' in l: val=True
        elif val and '<gen:value>' in l: art[b]=re.sub('<[^>]*>','',l).strip(); val=False
        elif 'posList' in l and not skip and k is not None:
            p=np.fromstring(re.sub('<[^>]*>','',l),sep=' ').reshape(-1,3)-[2740000,1220000,0]
            if len(p)<4 or p[:,0].max()<X0 or p[:,0].min()>3000 or p[:,1].max()<-1000 or p[:,1].min()>Z1: continue
            for j in range(1,len(p)-2): tri.append(p[[0,j,j+1]]); typ.append(k); bid.append(b)
tri=np.array(tri,'f4')[:,:,[0,2,1]]; typ=np.array(typ,'u1'); bid=np.array(bid); print(len(tri),np.bincount(typ),len(np.unique(bid)))
import collections; u=np.unique(bid); print(collections.Counter(art[i] for i in u).most_common(20))
np.savez(T+'b.npz',tri=tri,typ=typ,bid=bid,art=np.array(art))
im=Image.new('I',(W,H),0); d=ImageDraw.Draw(im)
for t,k,b in zip(tri,typ,bid):
    if k==0: d.polygon([((p[0]-X0)*2-.5,(Z1-p[2])*2-.5) for p in t],fill=int(b)+1)
np.save(T+'foot.npy',np.asarray(im).astype('i4'))
