"""Derived cut-outs and 3D textures. usage: extract_derived.py [stamps|raw|cups|loop|font]"""
import sys
from pathlib import Path
import numpy as np, pymupdf
from PIL import Image, ImageFilter
Image.MAX_IMAGE_PIXELS=None
sys.stdout.reconfigure(encoding='utf-8')
SITE=Path(__file__).resolve().parent.parent; ROOT=SITE.parent
W=ROOT/'website project i can use'/'website project i can use'; ART=SITE/'public/art'; TEX=SITE/'public/tex'
def save(im,name,mx=900,d=ART,q=88):
    if im.mode=='RGBA':
        bb=im.getchannel('A').point(lambda v:255 if v>8 else 0).getbbox(); im=im.crop(bb)
    if max(im.size)>mx: im.thumbnail((mx,mx),Image.LANCZOS)
    im.save(d/f'{name}.webp',quality=q,method=5); print(name,im.size,(d/f'{name}.webp').stat().st_size//1024,'KB')
job=sys.argv[1]
if job=='stamps':
    sp=pymupdf.open(next(p for p in (W/'stickers').rglob('*.pdf') if p.stat().st_size//10**6==52))
    names=dict(zip(range(3,9),('sea','pride','united','hospitality','peace','future')))
    for k,n in names.items():
        best=max((i for i in sp.get_page_images(k,full=True) if i[1]),key=lambda i:i[2]*i[3],default=None)
        print(k,n,[(i[0],i[1],i[2],i[3]) for i in sp.get_page_images(k,full=True)][:5])
        if not best: continue
        px=pymupdf.Pixmap(sp,best[0]); px=pymupdf.Pixmap(pymupdf.csRGB,px) if px.colorspace.n!=3 else px
        if px.alpha: px=pymupdf.Pixmap(px,0)
        m=pymupdf.Pixmap(sp,best[1]); im=Image.frombytes('RGB',(px.width,px.height),px.samples)
        im.putalpha(Image.frombytes('L',(m.width,m.height),m.samples).resize(im.size)); save(im,f'stamp-{n}',900)
if job=='raw':
    line=Image.open(ART/'raw-metal.webp').convert('RGB'); a=np.asarray(line).astype(float)
    mx,mn=a.max(-1),a.min(-1)
    pink=(a[...,0]-a[...,1]>38); white=(mn>236)
    m=pink|white
    im=Image.fromarray((m*255).astype('uint8')).filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.MinFilter(5)).filter(ImageFilter.MedianFilter(5))
    # connected components on a small grid
    g=np.asarray(im)>127; lab=np.zeros(g.shape,int); n=0; boxes=[]
    for y0,x0 in zip(*np.nonzero(g)):
        if lab[y0,x0]: continue
        n+=1; st=[(y0,x0)]; lab[y0,x0]=n; ys=[];xs=[]
        while st:
            y,x=st.pop(); ys.append(y);xs.append(x)
            for dy,dx in((1,0),(-1,0),(0,1),(0,-1)):
                Y,X=y+dy,x+dx
                if 0<=Y<g.shape[0] and 0<=X<g.shape[1] and g[Y,X] and not lab[Y,X]: lab[Y,X]=n; st.append((Y,X))
        if len(ys)>3000: boxes.append((n,min(xs),min(ys),max(xs)+1,max(ys)+1,len(ys)))
    print(boxes)
    for i,(k,x0,y0,x1,y1,_) in enumerate(boxes):
        al=Image.fromarray(((lab==k)*255).astype('uint8')).filter(ImageFilter.GaussianBlur(.8))
        o=line.convert('RGBA'); o.putalpha(al); save(o.crop((x0-2,y0-2,x1+2,y1+2)),f'raw-s{i}',600)
if job=='cups':
    # unroll the brown WHJ cup fan (an annular sector) into a rectangle for a real 3D cup
    im=Image.open(ART/'whj-fan-brown.webp').convert('RGBA'); a=np.asarray(im).astype(float); H,Wd=a.shape[:2]
    al=a[...,3]>128
    top=[(x,np.nonzero(al[:,x])[0]) for x in range(0,Wd,6)]
    pts=np.array([(x,v[0]) for x,v in top if len(v)],float)
    # fit the outer arc using the central, unambiguous columns
    P=pts[(pts[:,0]>Wd*.12)&(pts[:,0]<Wd*.88)]
    A=np.c_[2*P,np.ones(len(P))]; s=np.linalg.lstsq(A,(P**2).sum(1),rcond=None)[0]; cx,cy=s[:2]; R=np.sqrt(s[2]+cx*cx+cy*cy)
    col=np.nonzero(al[:,int(cx)])[0]; r0=cy-col[-1]
    ys,xs=np.nonzero(al); th=np.arctan2(xs-cx,cy-ys); rr=np.hypot(xs-cx,ys-cy); mid=abs(rr-(R+r0)/2)<6
    t0,t1=th[mid].min(),th[mid].max(); print('fan',cx,cy,R,r0,t0,t1)
    OW,OH=1536,512; T,Rr=np.meshgrid(np.linspace(t0+.012,t1-.012,OW),np.linspace(R-5,r0+5,OH))
    X=np.clip(cx+Rr*np.sin(T),0,Wd-2);Y=np.clip(cy-Rr*np.cos(T),0,H-2);xi,yi=X.astype(int),Y.astype(int);fx,fy=(X-xi)[...,None],(Y-yi)[...,None]
    o=(a[yi,xi]*(1-fx)+a[yi,xi+1]*fx)*(1-fy)+(a[yi+1,xi]*(1-fx)+a[yi+1,xi+1]*fx)*fy
    save(Image.fromarray(o[...,:3].astype('uint8')),'cup-wrap',1536,TEX)
if job=='loop':
    lp=pymupdf.open(W/'loop/LOOP PROCESS BOOK.pdf')
    for p in (9,10,11,12,13,17,18,19,20,22):
        for j,i in enumerate(lp.get_page_images(p,full=True)):
            px=pymupdf.Pixmap(lp,i[0])
            if px.width*px.height<20000: continue
            if px.colorspace is None: continue
            if px.colorspace.n!=3: px=pymupdf.Pixmap(pymupdf.csRGB,px)
            if px.alpha: px=pymupdf.Pixmap(px,0)
            im=Image.frombytes('RGB',(px.width,px.height),px.samples)
            if i[1]:
                m=pymupdf.Pixmap(lp,i[1]); im.putalpha(Image.frombytes('L',(m.width,m.height),m.samples).resize(im.size))
            save(im,f'lp-p{p}-{j}',1100)
    pf=pymupdf.open(ROOT/'NEW PROTOFOLIO spread .pdf'); pg=pf[21]
    r=pymupdf.Rect(710,45,812,192); px=pg.get_pixmap(matrix=pymupdf.Matrix(8,8),clip=r,alpha=False); save(Image.frombytes('RGB',(px.width,px.height),px.samples),'lp-poster-raw',1200)
if job=='font':
    from fontTools.ttLib import TTFont
    f=TTFont(sys.argv[2]); f.flavor='woff2'; f.save(SITE/'public/fonts/loopy.woff2'); print('font ok')
if job=='nxtlogo': # the final NXT logo, lifted from the cup label
    from PIL import ImageOps
    im=ImageOps.invert(Image.open(ART/'nxt-label.webp').convert('L').crop((34,214,364,480)).resize((990,798),Image.LANCZOS))
    o=Image.new('RGBA',im.size,(0,5,0,0)); o.putalpha(im.point(lambda v:max(0,min(255,(v-96)*4)))); o.save(ART/'nxt-logo.webp',quality=90); print('nxt logo ok')
