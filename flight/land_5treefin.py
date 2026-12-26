"""trees_raw.npz -> trees.bin: kinds (shape, colour, altitude, neighbours), believable colours and heights."""
from land_lib import *
from scipy.spatial import cKDTree
d=np.load(T+'trees_raw.npz'); t=d['t'].copy(); c=d['c'].copy(); f_=d['f']; h=np.memmap(O+'h05.f32','f4','r',shape=(H,W)); rng=np.random.default_rng(1)
iy=np.clip(((Z1-t['z'])*2).astype(int),6,H-7); ix=np.clip(((t['x']-X0)*2).astype(int),6,W-7); sl=np.hypot(h[iy,ix+6]-h[iy,ix-6],h[iy+6,ix]-h[iy-6,ix])/6.
cap=np.where(sl>1.1,6+4.2*t['r'],12+8*t['r']); cap=np.minimum(cap,np.where(t['y']>1500,30,43)); k=t['h']>cap; print('heights capped',k.sum()); t['h'][k]=(cap*rng.uniform(.8,1,len(t)))[k]
keep=~((sl>2.6)&(t['h']>9)&(rng.random(len(t))<.5)); keep&=~((t['y']>1950)&(t['h']>4)); t,c,f_,sl=t[keep],c[keep],f_[keep],sl[keep]
Y,drop,rg,bg=f_.T; al=t['y']; P=np.c_[t['x'],t['z']]
s=np.clip((drop-1.1)*.6,-.6,.9)+np.clip((.115-Y)*13,-1.2,1.1)+np.clip((al-1120)/350,-.22,1.1)-np.clip((rg-.62)*2.5,0,.8)*(al<1450)+np.clip((bg-.36)*2,-.4,.5)
tr=cKDTree(P); _,nb=tr.query(P,k=9); s=.45*s+.55*np.median(s[np.where(nb<len(s),nb,0)],1)
con=s>0; kind=np.where(con,0,1).astype('u1'); kind[t['h']<3]=2; kind[(al>1650)&(t['h']<4)]=2
# colour: into albedo, brown (not yet in leaf) crowns become green, brightness into the range of the kind, neighbours stay different
hue=c/np.maximum(c@np.array([.25,.65,.1]),1e-3)[:,None]; y=np.maximum(Y,.01); y=np.log(y)
def rel(m):  # brightness relative to the kind, robust
    q=np.zeros(len(t)); a,b=np.percentile(y[m],[15,85]); q[m]=np.clip((y[m]-a)/(b-a)*2-1,-1.3,1.3); return q[m]
out=np.zeros((len(t),3))
for m,base,rng_,g0 in ((con,.043,.30,np.array([.62,1.22,.50])),(~con,.098,.26,np.array([.56,1.27,.34]))):
    hu=np.clip(hue[m],0,None); hu=hu/np.maximum(hu@np.array([.25,.65,.1]),1e-3)[:,None]; brown=np.clip((hu[:,0]/hu[:,1]-.52)/.18,0,1)[:,None]; w=.45+.5*brown; hu=hu*(1-w)+g0*w; out[m]=hu*(base*np.exp(rng_*rel(m)+rng.normal(0,.07,m.sum())))[:,None]
sh=kind==2; out[sh]*=.8
red=(rg>1.25)&(al<700)&(t['h']<14); out[red]=c[red]*.45; print('red leaved garden trees',red.sum())
t['c']=np.round(srgb(out)*255); t['k']=kind
def w(n):
    with open(n,'wb') as o: np.array([len(t)],'<u4').tofile(o); np.ascontiguousarray(t).tofile(o)
put('trees.bin',w); np.save(T+'kind.npy',kind); np.savez(T+'trees_fin.npz',t=t); print(len(t),t.dtype.itemsize,np.bincount(kind)); print([ (int(a),np.bincount(kind[(al>=a)&(al<a+200)],minlength=3).tolist()) for a in range(400,2400,200)])
