"""h05.f32: heights 0.5 m without trees, cliffs smoothed along their contours, lake bed invented."""
from land_lib import *
from scipy import ndimage as nd
h=np.load(T+'h.npy').astype('f4')
# the lake: the level part that hangs together
low=zoom2(h,2)  # 1 m
flat=nd.binary_opening(np.pad((low<LAKE+.12)&(nd.maximum_filter(low,5)-nd.minimum_filter(low,5)<.25),8,'edge'),iterations=2)[8:-8,8:-8]
lab,n=nd.label(flat); sz=np.bincount(lab.ravel()); sz[0]=0; k=[i for i in np.argsort(sz)[::-1][:5]]; print('level areas m2',sz[k])
lake=lab==k[0]; del lab,flat
lake=nd.binary_dilation(lake,iterations=6)&(low<LAKE+.10); lake=nd.binary_closing(np.pad(lake,8,'edge'),iterations=2)[8:-8,8:-8]&(low<LAKE+.3)
np.save(T+'lake1.npy',lake)
# smoothing of the land
g=nd.gaussian_filter(h,1.3); s=contour(h,g,.5); s=contour(s,nd.gaussian_filter(s,1.3),.5); del g; h=nd.gaussian_filter(s,.45); del s
# bed: depth from the distance to the real shore and the slope of the land behind it, on the 2 m grid of far1 (the lake goes on west of the fine raster)
h1=np.load(S+'/swiss/h2.npy').astype('f4'); l1=nd.binary_opening(np.pad((h1<LAKE+.2)&(nd.maximum_filter(h1,3)-nd.minimum_filter(h1,3)<.3),6,'edge'),iterations=1)[6:-6,6:-6]; lab,_=nd.label(l1); l1=lab==lab[3100,750]; assert l1[3100,750]; l1=nd.binary_dilation(l1,iterations=3)&(h1<LAKE+.3)
o_=np.s_[500:500+H//4,1000:1000+W//4]; l1[o_]=zoom2(lake.astype('f4'),2)>.5; del lab
lab,n=nd.label(~l1); sz=np.bincount(lab.ravel()); sz[0]=9999; l1|=(sz<40)[lab]; del lab  # buoys and faults in open water are not land (the small island stays)
r0=2500; lk=l1[r0:]; d,(iy,ix)=nd.distance_transform_edt(lk,return_indices=True); d=d.astype('f4')*2
sm=nd.gaussian_filter(h1[r0:],4); gy,gx=np.gradient(sm,2.); sl=nd.maximum_filter(np.hypot(gx,gy),13); slope=np.clip(sl*.9,.12,1.1)[iy,ix]; del iy,ix,sl
x=np.arange(4000)*2+1-3000.; z=7000-(np.arange(r0,4500)*2+1.); X,Z=np.meshgrid(x,z); beach=np.clip((X-900)/150,0,1)*np.clip((1420-Z)/80,0,1)*np.clip((Z+50)/100,0,1); slope=nd.gaussian_filter((slope*(1-beach)+beach/6.).astype('f4'),6)
nz=nd.gaussian_filter(np.random.default_rng(5).normal(size=lk.shape).astype('f4'),9); nz/=nz.std(); e=np.maximum(d-1,0); dep=slope*.62*np.minimum(e,14)+slope*np.maximum(e-14,0)*1.15  # a shallow shelf first
dep=60*np.tanh(dep/60)*(1-.10*np.clip(nz*.5+.5,0,1)*np.clip(e/20,0,1)); dep=nd.gaussian_filter(np.where(lk,np.maximum(dep,.05),-.1).astype('f4'),.7)
print('least depth farther than 80 m from the shore',dep[lk&(d>80)].min()); full=np.full(h1.shape,-.1,'f4'); full[r0:]=dep; np.save(T+'depth2.npy',np.where(l1,np.maximum(full,.05),0).astype('f4'))
q=full[o_][2000:]; q=np.pad(q,1,'edge'); q[:,0]=full[2499:4001,999]; D=nd.zoom(q,4,order=1,grid_mode=True,mode='nearest')[4:-4,4:-4]; del q,full
r0=4000; lk=lake[r0:].copy(); lb,n=nd.label(~lk); sz=np.bincount(lb.ravel()); sz[0]=9999; lk|=(sz<160)[lb]
m=np.repeat(np.repeat(lk,2,0),2,1); m=nd.gaussian_filter(m.astype('f4'),1.2)>.5
b=h[r0*2:]; b[m]=LAKE-np.maximum(D[m],.04); q=~m; b[q]=np.where(nd.binary_dilation(m,iterations=3)[q],np.maximum(b[q],LAKE+.03),b[q])
# everything else that is below the level (measuring faults, the pit behind the station) stays above the water
w=~m&(b<LAKE+.03); print('lifted',w.sum()); b[w]=LAKE+.03
print(h.min(),h.max(),(h<LAKE).sum()/4e6,'km2 water'); assert np.isfinite(h).all()
put('h05.f32',lambda n:h.astype('<f4').tofile(n))
