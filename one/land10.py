"""the ice cap: the measured heights carry fine steps of the survey; smooth them above 900 m where it is not steep (run once)"""
import numpy as np, scipy.ndimage as nd, os
b=open('raw/ice_all.txt').read().split(); w,h=int(b[3]),int(b[4]); a=np.fromfile('raw/ice_all.f32','<f4').reshape(h,w); q=np.nan_to_num(a,nan=0.); s=nd.gaussian_filter(q,2.4); gy,gx=np.gradient(s,20.); sl=np.hypot(gx,gy); k=np.clip((s-900)/200,0,1)*np.clip((.42-sl)/.17,0,1); k=nd.gaussian_filter(k,1.5); d=q-s; print('steps',np.abs(d[k>.9]).mean()); a=np.where(np.isnan(a),a,q-d*k); a.astype('<f4').tofile('raw/ice_all.f32')
