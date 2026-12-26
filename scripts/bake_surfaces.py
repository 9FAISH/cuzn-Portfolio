"""Bake tileable surfaces for the desk scene: painted wood (colour) and book cloth (height)."""
from pathlib import Path
import numpy as np
from PIL import Image
OUT=Path(__file__).resolve().parent.parent/'public/tex'; rng=np.random.default_rng(7)
def noise(h,w,cy,cx):                      # periodic by construction, cy/cx = feature size in px
    f=np.fft.rfft2(rng.normal(size=(h,w))); y=np.fft.fftfreq(h)[:,None]*cy; x=np.fft.rfftfreq(w)[None]*cx
    n=np.fft.irfft2(f*np.exp(-2*np.pi**2*(x*x+y*y)*.18),s=(h,w)); return (n-n.mean())/n.std()
N=1024; P=N//4; y,x=np.mgrid[0:N,0:N]
fine=noise(N,N,1.6,220); mid=noise(N,N,6,420); warp=noise(N,N,70,520); slow=noise(N,N,120,300); pore=noise(N,N,1.3,34)
v=np.zeros((N,N)); tone=np.zeros((N,N))
for k in range(4):
    s=slice(k*P,k*P+P); sh=int(rng.integers(N)); r=lambda a:np.roll(np.roll(a,sh,1),int(rng.integers(N)),0)[s]
    yy=(y[s]-k*P)/P; q=yy*rng.uniform(5,8)+r(warp)*.55+rng.uniform(0,1); ring=(q%1.)**2.2     # growth rings: slow rise, sudden edge
    v[s]=ring*.42+r(fine)*.10+r(mid)*.10-np.clip(r(pore)-1.5,0,2)*.35+r(slow)*.08; tone[s]=rng.uniform(-.13,.13)
v=np.clip(.52-v*.55+tone,0,1)[...,None]
c=lambda h:np.array([int(h[i:i+2],16) for i in(1,3,5)],float)
im=c('#D393A1')*(1-v)+c('#F7D6DB')*v
d=np.minimum(y%P,P-y%P)[...,None]; im*=1-.62*np.exp(-(d/1.5)**2)-.10*np.exp(-d/9.); hi=np.exp(-(((y%P)-5)/1.8)**2)[...,None]; im+=hi*14
Image.fromarray(im.clip(0,255).astype('uint8')).save(OUT/'wood.webp',quality=84,method=6)
M=512; y,x=np.mgrid[0:M,0:M]; n=M//13; n=40; th=2*np.pi*n/M
wx=noise(M,M,90,14)*.5; wy=noise(M,M,14,90)*.5; a=np.cos(x*th+wx); b=np.cos(y*th+wy); over=np.sign(np.sin(x*th/2)*np.sin(y*th/2))
h=np.where(over>0,.5+.5*(a*.35+.65)*(b*.0+1)*(.6+.4*np.cos(y*th+wy)),.5+.5*(b*.35+.65)*(.6+.4*np.cos(x*th+wx)))
h=h*(1+.10*noise(M,M,3,60)+.10*noise(M,M,60,3))+.05*noise(M,M,2,2); h=(h-h.min())/(h.max()-h.min())
Image.fromarray((h*255).astype('uint8')).convert('RGB').save(OUT/'cloth.webp',quality=82,method=6)
for f in('wood','cloth'): print(f,(OUT/f'{f}.webp').stat().st_size//1024,'KB')
