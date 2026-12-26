"""land_preview.py OUT.png "x y z yaw pitch fov" ...  (yaw 180 = south, y < 400 = metres above ground)"""
from land_lib import *
import sys, mshio
so=T+'land_preview.so'; src=HERE+'/land_preview.c'
if not os.path.exists(so) or os.path.getmtime(so)<os.path.getmtime(src): subprocess.check_call(f'gcc -O3 -march=native -ffast-math -fopenmp -shared -fPIC {src} -o {so} -lm',shell=True)
V=ct.CDLL(so)
class G(ct.Structure): _fields_=[('h',ct.c_void_p),('c',ct.c_void_p),('w',ct.c_int),('hh',ct.c_int),('x0',ct.c_float),('z1',ct.c_float),('s',ct.c_float)]
h=np.fromfile(O+'h05.f32','f4').reshape(H,W); h0=np.memmap(O+'h05.f32','f4','r',shape=(H,W)); c=np.fromfile(O+'alb05.rgb','u1'); p=lambda a:a.ctypes.data_as(ct.c_void_p); f=ct.c_float
t=np.fromfile(O+'trees.bin','u1')[4:].copy(); V.trees(p(h),p(c),W,H,f(X0),f(Z1),p(t),ct.c_long(len(t)//24))
if os.path.exists(O+'houses.msh'): P_,_,C_,I_=mshio.load(O+'houses.msh'); P_,C_,I_=map(np.array,(P_,C_,I_)); V.mesh(p(h),p(c),W,H,f(X0),f(Z1),p(P_),p(C_),p(I_),ct.c_long(len(I_)))
K=[(h,c,W,H,X0,Z1,.5)]
if os.path.exists(O+'far.txt'):
    for l in open(O+'far.txt'): n,x,z,s,w,k=l.split(); w,k=int(w),int(k); K.append((np.fromfile(O+n+'.f32','f4'),np.fromfile(O+n+'.rgb','u1'),w,k,float(x),float(z),float(s)))
g=(G*len(K))(*[G(a.ctypes.data,b.ctypes.data,w,k,x,z,s) for a,b,w,k,x,z,s in K]); sun=np.array([.80,.47,-.37],'f4'); sun/=np.linalg.norm(sun); Q=1100,700; R=[]
for a in sys.argv[2:]:
    x,y,z,yaw,pit,fov=map(float,a.split()); y=y if y>400 else y+float(h0[int((Z1-z)*2),int((x-X0)*2)]); o=np.empty((Q[1],Q[0],3),'f4'); e=np.array([x,y,z],'f4'); V.view(g,len(K),p(e),f(np.radians(yaw)),f(np.radians(pit)),f(np.radians(fov)),p(sun),*Q,p(o)); o=o*.95; o=o*(1+o/6)/(1+o); R.append((srgb(np.clip(o*1.25,0,1))*255).astype('u1'))
n=int(np.ceil(len(R)/2)); R+= [R[0]*0]*(n*2-len(R)); Image.fromarray(np.vstack([np.hstack(R[i*2:i*2+2]) for i in range(n)]) if len(R)>2 or 1 else R[0]).save(T+sys.argv[1])
