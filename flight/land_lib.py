import numpy as np, ctypes as ct, os, subprocess
from PIL import Image
S='/tmp/claude-0/s/584410812072/scratchpad'; T=S+'/flight/tmp/'; O=S+'/flight/out/'; HERE=os.path.dirname(os.path.abspath(__file__))
LAKE=418.66; W,H=8000,14000; X0,Z1=-1000.,6000.
CORR=np.array([(1543,4180),(1480,3700),(1400,3300),(1650,2900),(1840,2600),(1810,2100),(1700,1700),(1350,1250)],float)
if not os.path.exists(T+'land_c.so') or os.path.getmtime(T+'land_c.so')<os.path.getmtime(HERE+'/land_c.c'): subprocess.check_call(f'gcc -O3 -march=native -ffast-math -fopenmp -shared -fPIC {HERE}/land_c.c -o {T}land_c.so -lm',shell=True)
L=ct.CDLL(T+'land_c.so'); F=np.ctypeslib.ndpointer('f4',flags='C'); I=np.ctypeslib.ndpointer('i4',flags='C'); f=ct.c_float; i=ct.c_int
L.contour.argtypes=[F,F,i,i,f,F]; L.cast.argtypes=[F,i,i,f,f,f,f,f,f,f,F]; L.svf.argtypes=[F,i,i,f,f,F]; L.peaks.argtypes=[F,i,i,f,f,f,f,I,ct.c_long]; L.peaks.restype=ct.c_long
fc=lambda a: np.ascontiguousarray(a,'f4')
def contour(a,g,px): o=np.empty(a.shape,'f4'); L.contour(fc(a),fc(g),*a.shape,px,o); return o
def cast(a,px,az,el,maxd,soft=.03,top=None):
    """az = compass direction to the sun (degrees), el = its height; 1 = lit"""
    o=np.empty(a.shape,'f4'); A=np.radians(az); L.cast(fc(a),*a.shape,px,np.sin(A),-np.cos(A),np.tan(np.radians(el)),maxd,float(a.max() if top is None else top),soft,o); return o
def svf(a,px,maxd): o=np.empty(a.shape,'f4'); L.svf(fc(a),*a.shape,px,maxd,o); return o
def peaks(a,px,k0,k1,mn,n=4000000): o=np.empty(n,'i4'); c=L.peaks(fc(a),*a.shape,px,k0,k1,mn,o,n); return o[:c].copy()
lin=lambda c: np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4).astype('f4')
LUT=lin(np.arange(256)/255.).astype('f4')
def srgb(c): c=np.clip(c,0,1); return np.where(c<=.0031308,c*12.92,1.055*np.power(c,1/2.4,dtype='f4')-.055).astype('f4')
def corrdist(x,z):
    d=np.full(np.broadcast(x,z).shape,1e9,'f4')
    for a,b in zip(CORR[:-1],CORR[1:]):
        v=b-a; t=np.clip(((x-a[0])*v[0]+(z-a[1])*v[1])/(v@v),0,1); d=np.minimum(d,np.hypot(x-a[0]-t*v[0],z-a[1]-t*v[1]))
    return d
def put(name,write):
    write(O+name+'.part'); os.rename(O+name+'.part',O+name)
def normal(h,px): gy,gx=np.gradient(h,px); n=1/np.sqrt(gx*gx+gy*gy+1); return -gx*n,n,gy*n  # east, up, north (row 0 = north)
def zoom2(a,k):  # block mean
    h,w=a.shape[0]//k*k,a.shape[1]//k*k; return a[:h,:w].reshape(h//k,k,w//k,k,*a.shape[2:]).mean((1,3))
