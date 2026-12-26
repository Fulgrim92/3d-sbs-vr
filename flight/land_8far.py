"""far1 (2 m, 8 x 9 km), far2 (20 m, 30 x 30 km), far3 (120 m, 180 x 180 km): heights and albedo, nested and blended at their borders."""
from land_lib import *
from scipy import ndimage as nd
from land_7albedo import pp,ss,nc
LUM=np.array([.25,.65,.1],'f4')
def delit(c8,h,px,suns,cell,dry):
    C=LUT[c8] if c8.dtype==np.uint8 else c8; lg=np.log(C+.0025); lY=np.log(C@LUM+.0025); hh,ww=h.shape; s=nd.gaussian_filter(h,.7); gy,gx=np.gradient(s,px); n=1/np.sqrt(gx*gx+gy*gy+1); sig=max(3,240/px)
    hp=lambda a:a-nd.gaussian_filter(a,sig); I_=hp(lY); water=nd.maximum_filter(h,5)-nd.minimum_filter(h,5)<.02*px**.5; land=~water; box=lambda a:nd.uniform_filter(a*land,cell)[::4,::4]; best=None
    for az,el in suns:
        A,E=np.radians(az),np.radians(el); L_=cast(h,px,az,el,3000,.03); inc=np.clip((-gx*np.sin(A)*np.cos(E)+gy*np.cos(A)*np.cos(E)+np.sin(E))*n,0,1); q=hp(np.log(L_*inc+.07)); sc=nd.gaussian_filter(box(q*I_)/np.sqrt(box(q*q)*box(I_*I_)+1e-6),cell/12); sc=np.repeat(np.repeat(sc,4,0),4,1)[:hh,:ww]
        if best is None: best,lit,ic=sc,L_,inc; idx=np.zeros(h.shape,'u1'); i=0
        else: i+=1; w=sc>best; best=np.where(w,sc,best); lit=np.where(w,L_,lit); ic=np.where(w,inc,ic); idx[w]=i
    print('px',px,'suns used',[(s_,round(float((idx==j).mean()),2)) for j,s_ in enumerate(suns)],'corr',round(float(np.nanmean(best)),2),flush=True)
    good=((lit>.95)&(ic>.3)&land).astype('f4'); flat=lg-.6*np.log((.2+ic)/1.)[...,None]; v,g=nc(flat,good,max(2,60/px)); ref=pp(v,np.clip(g*4,0,1)); refY=np.log(np.exp(ref)@LUM); r=nd.gaussian_filter(lY,max(.4,2./px))-refY
    m=ss(-.4,-1.4,r)*np.clip(nd.gaussian_filter(nd.maximum_filter(1-lit,3),.8)*1.4,0,1)*land; sw=(m>.7).astype('f4'); sv,sg=nc(lg,sw,max(2,60/px)); k=np.clip(ref-sv,.6,3.1); k=np.where((sg>.01)[...,None],k,np.array([1.6,1.75,1.2],'f4')); 
    o=lg-(.6*np.log((.2+ic)/1.)*(1-m)*land)[...,None]+(k*m[...,None])*.95; A=np.clip(np.exp(o)-.0025,.001,1.3); snow=ss(.45,.62,C@LUM)*ss(1.25,1.08,C.max(-1)/(C.min(-1)+.01))*(h>1700)
    y=A@LUM; A*=(1.05*np.power(np.maximum(y,1e-3),.4))[...,None]; y=A@LUM; rg=A[...,0]/A[...,1]; bg=A[...,2]/A[...,1]; d=ss(.66,.92,rg)*(1-ss(.5,.75,bg))*ss(1900,1200,h)*dry; A=A+(y[...,None]*np.array([.62,1.22,.34],'f4')-A)*d[...,None]
    y=A@LUM; A*=(np.clip(y,.012,.5)/np.maximum(y,1e-4))[...,None]; return A,snow*.8,s,gx,gy,water
def snowfall(A,old,h,gx,gy,rng,px):
    sl=np.hypot(gx,gy); a=(-gx*.45+gy*.9)/np.maximum(sl,.15); a=np.clip(a,-1,1)*np.clip(sl/.35,0,1)  # 1 = looks north-east
    n=sum(nd.gaussian_filter(rng.normal(size=h.shape).astype('f4'),s_)*s_*3.5*w for s_,w in ((1,.4),(4,.5),(12,.5))); w=ss(2560,2760,h+230*a+75*n)*ss(1.5,.95,sl); w=np.maximum(w,old); return A*(1-w[...,None])+np.array([.78,.80,.83],'f4')*w[...,None]
def out(name,h,A):
    h=np.asarray(h,'<f4'); assert np.isfinite(h).all(); put(name+'.f32',h.tofile); a=np.round(srgb(A)*255).astype('u1'); put(name+'.rgb',a.tofile); Image.fromarray(a if a.shape[0]<2000 else a[::3,::3]).save(T+name+'.png'); print(name,h.shape,h.min(),h.max(),flush=True)
def bed(h,lake,px): d=nd.distance_transform_edt(lake)*px; return np.where(lake,LAKE-np.minimum(60,.5+d*.35),np.maximum(h,LAKE+.1))
def interp(a,step,x0,z1,X,Z): return nd.map_coordinates(a,[(z1-Z)/step-.5,(X-x0)/step-.5],order=1,mode='nearest').astype('f4')
def edge(h,k): i=np.arange(h.shape[0])[:,None]; j=np.arange(h.shape[1])[None]; return ss(0,k,np.minimum(np.minimum(i,h.shape[0]-1-i),np.minimum(j,h.shape[1]-1-j)))
rng=np.random.default_rng(3); suns=[(155,55),(131,47),(145,50),(160,45),(170,50),(120,40)]
c40=zoom2(np.load(T+'f3h.npy'),3).astype('f4'); im=Image.fromarray(np.load(T+'f3c.npy')); c3=np.asarray(im.resize((1500,1500),Image.BOX,box=(0,0,3600,3600))); h3=c40; X3,Z3=-89000.,92510.  # heights begin at N 1312520, photo at 1312500: 20 m aside, below a sixth of a pixel
h2=zoom2(np.load(T+'f2h.npy'),2).astype('f4'); c2=np.round(np.sqrt(zoom2((np.load(T+'f2c.npy').astype('f4')/255)**2,2))*255).astype('u1'); X2,Z2=-14000.,17500.
h1=np.load(S+'/swiss/h2.npy').astype('f4'); c1=np.load(S+'/swiss/c2.npy'); X1,Z1_=-3000.,7000.
# the lake in each grid
def lakemask(h,px,lo,hi,seed):
    f_=(h>lo)&(h<hi)&(nd.maximum_filter(h,3)-nd.minimum_filter(h,3)<.4); lab,_=nd.label(f_); k=lab[seed]; assert k; return nd.binary_dilation(lab==k,iterations=2)&(h<hi)
q=lambda x,z,x0,z1,s: (int((z1-z)/s),int((x-x0)/s))
print('lake levels',h1[q(-1500,800,X1,Z1_,2)],h2[q(-1500,800,X2,Z2,20)],h3[q(-3000,800,X3,Z3,120)]); lv2=float(h2[q(-1500,800,X2,Z2,20)]); lv3=float(h3[q(-3000,800,X3,Z3,120)])
l1=lakemask(h1,2,418.2,418.95,q(-1500,800,X1,Z1_,2)); l2=lakemask(h2,20,lv2-1,lv2+1,q(-1500,800,X2,Z2,20)); l3=(abs(h3-lv3)<2); lab,_=nd.label(l3); l3=lab==lab[q(-3000,800,X3,Z3,120)]
print('lake km2',l1.sum()*4e-6,l2.sum()*4e-4,l3.sum()*.0144)
A3,s3,_,gx,gy,w3=delit(c3,h3,120.,[(155,55),(160,45),(145,55)],120,.85); A3=snowfall(A3,s3,h3,gx,gy,rng,120)
A2,s2,_,gx,gy,w2=delit(c2,h2,20.,suns,100,.6); A2=snowfall(A2,s2,h2,gx,gy,rng,20)
A1,s1,_,gx,gy,w1=delit(c1,h1,2.,suns[:3],300,.5)
H3=bed(h3,l3,120); H2=bed(h2,l2,20); dp=np.load(T+'depth2.npy'); l1=dp>0; H1=np.where(l1,LAKE-dp,np.maximum(h1,LAKE+.1)).astype('f4')
# inside the fine region far1 takes the fine heights (also under water) and far1 its albedo tone from its own photo
f5=np.memmap(O+'h05.f32','f4','r',shape=(H,W)); a=np.empty((H//4,W//4),'f4')
for y in range(0,H,1000): a[y//4:y//4+250]=zoom2(np.array(f5[y:y+1000]),4)
o_=np.s_[500:500+H//4,1000:1000+W//4]; dd=(a-h1[o_])[~l1[o_]]; print('h05 - far1 on land',np.percentile(dd,[1,50,99])); e=edge(a,15); H1[o_]=np.where((a<LAKE)==(H1[o_]<LAKE),H1[o_]*(1-e)+a*e,a)
def grid(h,x0,z1,s): j=np.arange(h.shape[1]); i=np.arange(h.shape[0]); return np.meshgrid(x0+(j+.5)*s,z1-(i+.5)*s)
def nest(hi,xi,zi,si,ho,xo,zo,so,k):
    X,Z=grid(hi,xi,zi,si); b=interp(ho,so,xo,zo,X,Z); e=edge(hi,k); d=(b-hi)[e<.5]; print('border difference',np.percentile(d,[2,50,98])); w=(hi<LAKE); r=hi*e+b*(1-e); return np.where(w,np.minimum(hi,LAKE-.5),np.maximum(r,LAKE+.1))
off=float(np.median(interp(h2,20,X2,Z2,*grid(h1,X1,Z1_,2))[::7,::7]-h1[::7,::7])); print('far2 - far1 median',off)
m=~l2; H2[m]=np.maximum(H2[m]-off,LAKE+.1); m=~l3; H3[m]=np.maximum(H3[m]-off,LAKE+.1)
H2=nest(H2,X2,Z2,20,H3,X3,Z3,120,30).astype('f4'); H1=nest(H1,X1,Z1_,2,H2,X2,Z2,20,60).astype('f4')
# colours of the inner grids flow into the outer ones: same mean over a wide window
def tint(Ai,xi,zi,si,Ao,xo,zo,so,s_):
    X,Z=grid(Ai[...,0],xi,zi,si); B=np.stack([interp(Ao[...,k],so,xo,zo,X,Z) for k in range(3)],-1); f_=lambda a:np.stack([nd.gaussian_filter(a[...,k],s_/si) for k in range(3)],-1); r=np.clip(f_(B)/f_(Ai),.6,1.7); return r,edge(Ai[...,0],int(s_*3/si))
r,e=tint(A2,X2,Z2,20.,A3,X3,Z3,120.,800); A2=A2*(1+(r-1)*(1-e)[...,None])
r,e=tint(A1[::4,::4],X1,Z1_,8.,A2,X2,Z2,20.,150); r=1+(r-1)*(1-e)[...,None]; r=np.repeat(np.repeat(r,4,0),4,1)[:A1.shape[0],:A1.shape[1]]; A1=A1*r
for A_,h_ in ((A1,H1),(A2,H2),(A3,H3)):
    w=(h_<LAKE)[...,None]; d=(LAKE-h_)[...,None]; t=np.exp(-np.maximum(d,0)/8); A_[:]=np.where(w,np.array([.22,.24,.18],'f4')*t+np.array([.07,.13,.105],'f4')*(1-t),A_)
out('far1',H1,A1); out('far2',H2,A2); out('far3',H3,A3)
put('far.txt',lambda n:open(n,'w').write(f'far1 {X1:.0f} {Z1_:.0f} 2 {H1.shape[1]} {H1.shape[0]}\nfar2 {X2:.0f} {Z2:.0f} 20 {H2.shape[1]} {H2.shape[0]}\nfar3 {X3:.0f} {Z3:.0f} 120 {H3.shape[1]} {H3.shape[0]}\n'))
