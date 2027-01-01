"""the whole sound of One Earth, worked out from the way of the camera: python sound.py OUT.wav (32 kHz, stereo). Music and nature are both made here, nothing is a recording."""
import sys, numpy as np, wave, time; T0=time.time(); say=lambda n: print(n,round(time.time()-T0,1),flush=True)
from scipy.signal import fftconvolve, butter, sosfilt, sosfiltfilt
R=32000; w=np.fromfile('way.bin').reshape(-1,24); T=len(w)/30; N=int(T*R); t=np.arange(N)/R; rng=np.random.default_rng(5); tw=np.arange(len(w))/30; wt=np.load('warp.npy'); F=lambda s: float(np.interp(s,wt[0],wt[1])); TAU=2*np.pi
alt=w[:,3]; TP=np.argmax(alt<0)/30; ice=w[:,10]>.5; x,z=w[:,20],w[:,21]
def cur(k): k=np.array(k,float); a=np.interp(t,k[:,0],k[:,1]); return a
def up(a): return np.interp(t,tw,a)
def sm(a,b,v): v=np.clip((v-a)/(b-a),0,1); return v*v*(3-2*v)
def noise(lo,hi,n=N,ch=2):
    o=[]
    for _ in range(ch): s=np.fft.rfft(rng.standard_normal(n)); f=np.fft.rfftfreq(n,1/R); s*=np.exp(-np.log(np.maximum(f,1)/np.sqrt(lo*hi))**2/(2*(np.log(hi/lo)/2)**2)); a=np.fft.irfft(s,n); o.append(a/a.std())
    return np.array(o)
def slow(per,lo=0.,hi=1.,ch=1): n=int(T/per)+4; q=np.array([np.interp(t/per,np.arange(n),rng.random(n)) for _ in range(ch)]); q=q*q*(3-2*q); return lo+(hi-lo)*q
mix=np.zeros((2,N)); wet=np.zeros((2,N))
def put(a,at,pan=0.,g=1.,rv=.4):
    i=int(at*R); 
    if a.ndim==1: a=np.stack([a*np.cos((pan+1)*np.pi/4),a*np.sin((pan+1)*np.pi/4)])*1.2
    a=a[:,max(0,-i):]; i=max(0,i); n=min(a.shape[1],N-i)
    if n>0: mix[:,i:i+n]+=a[:,:n]*g*(1-rv*.5); wet[:,i:i+n]+=a[:,:n]*g*rv
hz=lambda m: 440*2**((m-69)/12)
# ---- voices
from functools import lru_cache
@lru_cache(None)
def pad(m,dur,br=1.,att=2.2,rel=3.2):
    n=int((dur+rel)*R); q=np.arange(n)/R; e=sm(0,att,q)*(1-sm(dur,dur+rel,q)); f=hz(m); o=np.zeros((2,n))
    for c in range(2):
        for d in (-.055,.0,.06): 
            ph=TAU*rng.random(); vib=.0016*np.sin(TAU*(.17+.05*rng.random())*q+ph); e1=np.exp(1j*(TAU*f*2**(d*(1 if c else -1)/12)*q+vib*f+ph)).astype('c8'); ek=np.ones(n,'c8'); lf=np.exp(1j*TAU*q*.02).astype('c8'); l0=np.exp(1j*TAU*q*.06).astype('c8')
            for k in range(1,9):
                ek=ek*e1; l0=l0*lf
                if f*k<9000: o[c]+=ek.imag*(k**(-1.75+.25*br)/3)*(1 if k<3 else .5+.5*(l0*np.exp(1j*ph*k)).imag)
    return o*e
@lru_cache(None)
def choir(m,dur,att=2.5,rel=3.5):
    n=int((dur+rel)*R); q=np.arange(n)/R; e=sm(0,att,q)*(1-sm(dur,dur+rel,q)); f=hz(m); o=np.zeros((2,n))
    for c in range(2):
        for v in range(4):
            vb=np.cumsum(1+.0055*np.sin(TAU*(4.6+.7*rng.random())*q+6*rng.random())*sm(.5,2,q)+.0035*(rng.random()-.5)*2)/R*f*TAU
            e1=np.exp(1j*vb).astype('c8'); ek=np.ones(n,'c8')
            for k in range(1,14):
                ek=ek*e1; g=f*k; a=np.exp(-((g-620)/220)**2)+.55*np.exp(-((g-1080)/260)**2)+.16*np.exp(-((g-2600)/500)**2)+.25*np.exp(-g/300)
                if g<7000 and a>.01: o[c]+=(ek*np.exp(1j*rng.random()*6)).imag*(a/(4+.12*k))
    return o*e
@lru_cache(None)
def pluck(m,dec=2.6,hard=.5):
    n=int(dec*2.2*R); q=np.arange(n)/R; f=hz(m); a=np.zeros(n)
    for k in range(1,10):
        g=f*k*np.sqrt(1+.0004*k*k)
        if g<9000: a+=np.sin(TAU*g*q)*k**(-1.9+hard)*np.exp(-q*(1.6+.9*k)/dec*1.6)
    return a*sm(0,.006,q)
@lru_cache(None)
def bell(m,dec=5.):
    n=int(dec*1.6*R); q=np.arange(n)/R; f=hz(m); return sum(a*np.sin(TAU*f*r*q)*np.exp(-q*d/dec*3) for r,a,d in ((1,1,1),(2.004,.5,1.4),(2.76,.3,2.2),(4.1,.14,3),(5.4,.08,4)))*sm(0,.004,q)
def drum(f0=52,dec=1.3,g=1.): n=int(3*R); q=np.arange(n)/R; return (np.sin(TAU*(f0*q+f0*.35*(1-np.exp(-q*18))/18*3))*np.exp(-q*3/dec)+.35*sosfilt(butter(2,900,'low',fs=R,output='sos'),rng.standard_normal(n))*np.exp(-q*22))*g
say('start')
# ---- music: every row = second, length, bass, chord, melody notes; strength of the voices by place
D,E,Fs,G,A,B,Cs=62,64,66,67,69,71,73
CH={'D':(38,(50,57,62,66,69)),'Dj':(38,(50,57,61,64,69)),'Bm':(35,(47,54,59,62,69)),'G':(31,(43,50,59,62,66)),'A':(33,(45,52,57,59,64)),'Em':(40,(52,55,59,62,66)),'F#':(30,(42,49,54,57,61)),'Gm':(31,(43,50,58,62,65)),'Bb':(34,(46,53,58,62,69)),'C':(36,(48,55,60,62,67)),'F#m':(30,(42,49,57,61,64))}
rim=F(205.2); fall=F(31); fos=F(74.3); eru=F(92); au=F(119); space2=F(141); sun=F(166.5); end=T
prog=[]
def sec(a,b,names,st,mel=(),arp=0.,ch=0.,bs=1.): 
    n=len(names); d=round((b-a)/n,1)
    for i,c in enumerate(names): prog.append((a+i*(b-a)/n,d,c,st,mel[i] if i<len(mel) else (),arp,ch,bs))
sec(.5,fall,['D','Bm','G','Dj','A'],.55,[(),(74,),(69,),(74,76),(73,)],0,.35,.8)
sec(fall,F(41),['Em','A'],.65,[(),()],0,.2,1.2)
sec(F(41),F(63),['D','A','Bm','G','D','Em','G','A'],.8,[(66,69),(73,71),(69,66),(67,69),(74,69),(71,67),(66,67),(69,)],.8,.25)
sec(F(63),fos,['Bm','G'],.6,[(),()],.1,.5,.7)
sec(fos,F(90),['D','A','G','D'],1.,[(74,78),(76,73),(74,71),(69,74)],.7,1.)
sec(F(90),au,['Bm','G','Em','F#','Bm','Em'],.85,[(66,),(67,),(64,),(66,),(62,),(64,)],.25,.5,1.4)
sec(au,space2,['G','Dj','Em','Bm','G'],.6,[(78,81),(83,81),(78,),(81,78),(74,)],0,.75,.7)
sec(space2,sun,['Em','G','Bm','A'],.55,[(71,),(74,),(73,),(76,)],0,.45,.8)
sec(sun,rim,['D','G','Bm','A','G','Em','A'],.85,[(74,),(76,78),(74,),(73,76),(74,71),(71,74),(76,73)],.35,.7)
sec(rim,F(221),['D','A','Bm','G','D','G'],1.1,[(78,81),(76,73),(74,78),(74,71),(69,74),(71,74)],1.,1.)
sec(F(221),TP-.3,['Em','A','D','G','A'],.6,[(71,),(73,),(74,69),(71,),(76,)],.5,.25,.8)
sec(TP+1.5,end-3.2,['D','G','Bm','D'],.8,[(69,),(74,71),(73,69),(74,)],.0,.8,.8)
for a,d,c,st,mel,arp,cho,bs in prog:
    b,n=CH[c]; put(pad(b,d,.3,1.6,2.8),a,0,.050*st*bs,.25); 
    for i,m in enumerate(n): put(pad(m,d,.6+.5*st),a+.05*i,0,.021*st,.5)
    if cho>0: 
        for m in n[2:]: put(choir(m,d),a,0,.020*cho*st,.75)
    for i,m in enumerate(mel): u=a+d*(.12+i/ max(1,len(mel))); put(pluck(m,3.2,.55),u,-.15,.060*st,.6); put(pluck(m-12,3.2,.3),u,.15,.035*st,.5); put(choir(m,d/max(1,len(mel))*.8,.9,2.),u,0,.018*st*(.3+cho),.8)
    if arp>0:
        q=int(round(d/.42)); seq=[n[0]+12,n[1]+12,n[2]+12,n[3]+12,n[4]+12,n[3]+12,n[2]+12,n[1]+12]
        for k in range(q): put(pluck(seq[k%8],1.3,.35),a+k*d/q,.55*np.sin(k*1.3),.021*arp*(.75+.35*(k%4==0)),.5)
for s,m in ((3,81),(9.5,86),(16,78),(22,85)): put(bell(m),s,rng.uniform(-.7,.7),.020,.9)
say('chords')
u=au
while u<sun: put(bell(rng.choice([74,78,81,83,85,86,90]),4.5),u,rng.uniform(-.9,.9),rng.uniform(.008,.018),.95); u+=rng.uniform(.7,1.9)
u=TP+2
while u<end-3: put(bell(rng.choice([69,74,76,78,81]),4.),u,rng.uniform(-.8,.8),rng.uniform(.006,.013),.95); u+=rng.uniform(1.,2.3)
for s in np.arange(eru+1,au,2.9): put(drum(46,1.5),s,0,.16,.45); put(drum(58,.9),s+.72,.2,.08,.45)
for s in (F(37),fos+.2,rim,F(215)): put(drum(40,2.2),s,0,.30,.6)
for s,l in ((fall+6,6.),(rim,5.),(sun,6.)): n=int(l*R); q=np.linspace(0,1,n); nn=noise(1500,7000,n); put(nn*q**3*.5,s-l,0,.075,.6) # swell before the great moments
music,mwet=mix.copy(),wet.copy(); mix[:]=0; wet[:]=0
say('music')
# ---- nature
H=up(alt); vel=up(np.r_[np.linalg.norm(np.diff(w[:,:3]*(6371e3+alt[:,None]),axis=0),axis=1)*30,0]); air=sm(60e3,3e3,H)*(H>0); win=noise(160,900); hi=noise(700,3500)
mix+=win*(air*(.012+.040*sm(20,260,vel)*sm(20e3,1500,H)))*slow(1.7,.45,1.1,2); mix+=hi*(air*.010*sm(60,300,vel))*slow(.9,.2,1,2)
mix+=noise(28,75)*(cur([(0,.018),(24,.018),(fall,.045),(F(36),.0),(space2-6,0),(space2+4,.016),(F(186),.02),(F(194),0),(T,0)])) # the hum of space
re=noise(300,1300)*cur([(fall-2,0),(fall+3.5,.06),(F(38),.02),(F(41),0),(F(184),0),(F(191),.07),(F(197),.01),(F(200),0)]); mix+=re
coast=cur([(F(35),0),(F(41),1),(F(52),.9),(F(62),.35),(F(66),0),(F(217),0),(F(221),1),(F(226),.55),(F(230),.35),(TP,.25),(TP+.1,0)])*sm(420,30,H)
for per,g,lo,hh in ((8.3,.055,250,1700),(6.1,.045,400,3200),(11.7,.050,120,700)): 
    ph=t/per+.35*np.sin(t*.11+per); s=ph-np.floor(ph); e=sm(0,.18,s)*np.exp(-s*3.4); mix+=noise(lo,hh)*(coast*e*g*2.1); 
mix+=noise(200,2500)*(coast*.012)
lap=cur([(F(224),0),(F(228),1),(TP,1.1),(TP+.05,0)]); mix+=noise(350,1400)*(lap*.030)*slow(.35,0,1,2)**2
say('sea')
fd=np.where(ice,np.sqrt((x+27888)**2+(z-2627)**2+(alt-50)**2),1e9); fg=up(1/(1+(fd/190)**1.7)*(fd<1e8)); mix+=noise(70,420)*(fg*.115)+noise(500,5200)*(fg*fg*.12)
vd=np.where(ice,np.sqrt((x+37402)**2+(z-11600)**2+(alt-1600)**2),1e9); vg=up(w[:,13]*np.where(vd<1e8,1/(1+(vd/2600)**1.6),0)); mix+=noise(24,80)*(vg*.15)*slow(.55,.35,1.2,2); mix+=noise(150,800)*(vg*.055)*slow(.23,.1,1,2)
for s in np.arange(eru+3,F(128),2.1): 
    g=float(np.interp(s,t[::R//10],vg[::R//10])); n=int(4*R); q=np.arange(n)/R; b=noise(35,300,n)*np.exp(-q*1.5)*sm(0,.03,q); put(b,s+rng.uniform(-.7,.7),0,g*rng.uniform(.10,.30),.7)
for b0 in (102.17,106.52,113.04,121.74,126.09,128.26,134.78,136.96,139.13,141.30,147.83,152.17,154.35,156.52,158.70,160.87): # thunder after every bolt (the same dice as bolt() in shade.h); the way of the sound is shortened to a third, so that eye and ear still belong together
    k=min(len(vd)-1,int(b0*30)); s=b0+vd[k]/340*.33; g7=.10*min(1.,2600/vd[k])
    if g7<.02: continue
    n=int(4*R); q=np.arange(n)/R; cr=noise(200,2500,n)*(np.exp(-q*7)*(rng.random(n)>.2))+noise(40,200,n)*np.exp(-q*1.1); put(cr,s,rng.uniform(-.4,.4),g7,.8)
def gull(): 
    n=int(rng.uniform(.28,.5)*R); q=np.linspace(0,1,n); f=(900+650*np.sin(np.pi*q**.6))*rng.uniform(.9,1.15); p=np.cumsum(f)/R*TAU; return sum(np.sin(p*k)*a for k,a in ((1,.6),(2,1),(3,.55),(4,.3)))*np.sin(np.pi*q)**.7*.5
say('volcano')
for a,b,g in ((F(40),F(54),1.),(fos+3,F(87),.7)):
    s=a
    while s<b:
        p=rng.uniform(-.8,.8); l=rng.uniform(.25,1)*g
        for k in range(rng.integers(2,7)): put(gull(),s+k*.42,p,.020*l,.55)
        s+=rng.uniform(1.6,4.5)
def chirp(kind):
    n=int((.16 if kind else .5)*R); q=np.linspace(0,1,n); f=(3300+900*np.sin(TAU*q*1.5) if kind else 2100+500*np.sin(np.pi*q)+130*np.sin(TAU*9*q))*rng.uniform(.85,1.2); return np.sin(np.cumsum(f)/R*TAU)*np.sin(np.pi*q)
s=F(207)
while s<F(221.5):
    p=rng.uniform(-.9,.9); l=rng.uniform(.3,1)*float(sm(1300,120,np.interp(s,tw,alt))); k0=rng.integers(0,2)
    for k in range(rng.integers(1,6)): put(chirp(k0),s+k*(.2 if k0 else .62),p,.016*l,.6)
    s+=rng.uniform(.25,1.1)
say('birds')
# the plunge and what is below
n=int(3.2*R); q=np.arange(n)/R; put(noise(180,2600,n)*np.exp(-q*3.2)*sm(0,.02,q)+noise(35,120,n)*np.exp(-q*2)*1.2,TP-.06,0,.24,.3)
sea=(t>TP)*sm(TP,TP+.4,t)*(1-sm(T-3.5,T,t)); und=noise(45,260)*(sea*.040)*slow(1.9,.5,1,2)+noise(300,900)*(sea*.006); mix+=und
s=TP+.05
while s<T-3:
    k=np.exp(-(s-TP)*.9); f=rng.uniform(380,1500); n=int(.07*R); q=np.arange(n)/R; put(np.sin(TAU*(f*q+f*2.2*q*q*3))*np.exp(-q*50)*sm(0,.004,q),s,rng.uniform(-.9,.9),(.012+.10*k)*rng.uniform(.3,1),.4); s+=rng.exponential(.010+.14*(1-k)+.02)
def whale(f,d): # long gliding calls
    n=int(d*R); q=np.linspace(0,1,n); g=np.interp(q,np.linspace(0,1,len(f)),f); g=np.convolve(np.pad(g,4000,'edge'),np.hanning(8001)/np.hanning(8001).sum(),'valid')[:n]; g=g*(1+.006*np.sin(TAU*5.2*q*d)); p=np.cumsum(g)/R*TAU; return sum(np.sin(p*k)*a for k,a in ((1,1),(2,.55),(3,.22),(4,.10)))*sm(0,.12,q)*(1-sm(.72,1,q))
for s,f,d,p,g in ((3.,(150,210,330,300),3.4,.6,1.),(7.2,(420,380,520,700,640),2.6,.4,.7),(10.4,(110,95,140,210),3.8,.1,1.1),(14.2,(330,480,450,300),3.,-.2,.9),(16.4,(620,820,760),1.6,.2,.5)): put(whale(f,d),TP+s,p,.075*g,.95)
s=TP+5
while s<TP+17: 
    p=rng.uniform(-.7,.2)
    if rng.random()<.5: n=int(.7*R); q=np.linspace(0,1,n); f=7500+3500*np.sin(TAU*q*rng.uniform(.6,1.6)+6*rng.random()); put(np.sin(np.cumsum(f)/R*TAU)*np.sin(np.pi*q),s,p,.0075,.8)
    else:
        for k in range(rng.integers(8,22)): c=rng.standard_normal(90)*np.exp(-np.arange(90)/14); put(c,s+k*.035,p,.011,.6)
    s+=rng.uniform(1.,2.4)
say('below')
# ---- rooms
def rev(a,sec,dark): n=int(sec*R); q=np.arange(n)/R; ir=np.stack([sosfilt(butter(1,dark,'low',fs=R,output='sos'),rng.standard_normal(n))*np.exp(-q*6.9/sec)*sm(0,.02,q) for _ in range(2)]); ir/=np.sqrt((ir**2).sum(1))[:,None]; return np.stack([fftconvolve(a[c],ir[c])[:N] for c in range(2)])
music=music+rev(mwet,5.2,3800)*1.05; nat=mix+rev(wet,3.4,3000)*.8
lo=butter(2,620,'low',fs=R,output='sos'); m2=np.stack([sosfilt(lo,music[c]) for c in range(2)])*1.25; k=sm(TP-.05,TP+.25,t)*(1-.55*sm(TP+3,TP+12,t)); music=music*(1-k)+m2*k # under water the music comes through the water
duck=1-.30*np.minimum(1,fg*1.4+vg*.5); out=music*duck*1.55+nat; e=sm(0,2.5,t)*(1-sm(T-3.2,T-.15,t)); out*=e
out/=np.sqrt((out**2).mean())/.088; pk=np.abs(out).max(); out=np.tanh(out*1.05)/np.tanh(1.05)*.92 if pk>1 else out
mu=music*duck*1.55; print('music against nature, by 20 s:',[round(float(10*np.log10((mu[:,int(a*R):int((a+20)*R)]**2).mean()/(nat[:,int(a*R):int((a+20)*R)]**2).mean())),1) for a in np.arange(0,T-5,20)]); print('T',round(T,2),'plunge',round(TP,2),'peak',round(float(pk),2),'loudness by 20 s:',[round(float(20*np.log10(np.sqrt((out[:,int(a*R):int((a+20)*R)]**2).mean()))),1) for a in np.arange(0,T-5,20)])
f=wave.open(sys.argv[1],'wb'); f.setnchannels(2); f.setsampwidth(2); f.setframerate(R); f.writeframes((np.clip(out.T,-1,1)*32767).astype('<i2').tobytes()); f.close()
