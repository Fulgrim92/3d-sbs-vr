import subprocess,sys,numpy as np
# jump.py EXE FROM TO : change from picture to picture, looking ahead, small pictures
e,a,b=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); W,H=480,270
r=subprocess.run([e,'-m',str(a),str(b),'1',str(W),str(H)],stdout=subprocess.PIPE,stderr=subprocess.DEVNULL).stdout
p=np.frombuffer(r,'u1').reshape(-1,H,W,3).astype('f4'); d=np.abs(np.diff(p,axis=0)).mean((1,2,3)); 
m=np.array([np.median(np.r_[d[max(0,i-5):i],d[i+1:i+6]]) for i in range(len(d))]); q=d/(m+.05); o=np.argsort(-q)[:4]
print(e,a,b,'n',len(p),'median %.2f'%np.median(d),'worst',[(a+int(i)+1,round(float(q[i]),2),round(float(d[i]),2)) for i in o])
