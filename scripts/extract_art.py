"""Pull Zainab's artwork out of her portfolio PDF and folders into web-sized WebP.
Artwork is only ever resized, never recoloured. Originals are opened read-only.
usage: python scripts/extract_art.py        (needs: pymupdf pillow numpy)
"""
import sys, io
from pathlib import Path
import pymupdf
from PIL import Image, ImageChops
Image.MAX_IMAGE_PIXELS = None
SITE = Path(__file__).resolve().parent.parent
ROOT = SITE.parent
W = ROOT / 'website project i can use' / 'website project i can use'
OUT = SITE / 'public' / 'art'; OUT.mkdir(parents=True, exist_ok=True)

def save(im, name, mx=1400, q=86):
    im = im.convert('RGBA') if 'A' in im.getbands() else im.convert('RGB')
    if im.mode == 'RGBA':
        bb = im.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox()
        if bb: im = im.crop(bb)
        if im.getchannel('A').getextrema()[0] == 255: im = im.convert('RGB')
    if max(im.size) > mx: im.thumbnail((mx, mx), Image.LANCZOS)
    im.save(OUT / f'{name}.webp', quality=q, method=5)
    print(f'{name:22s} {im.size} {im.mode} {(OUT/f"{name}.webp").stat().st_size//1024}KB')

pf = pymupdf.open(ROOT / 'NEW PROTOFOLIO spread .pdf')
smask = {}
for p in pf:
    for i in p.get_images(full=True): smask[i[0]] = i[1]
def x(xref):
    px = pymupdf.Pixmap(pf, xref)
    if px.colorspace is None or px.colorspace.n != 3: px = pymupdf.Pixmap(pymupdf.csRGB, px)
    if px.alpha: px = pymupdf.Pixmap(px, 0)
    im = Image.frombytes('RGB', (px.width, px.height), px.samples)
    if smask[xref]:
        m = pymupdf.Pixmap(pf, smask[xref])
        im.putalpha(Image.frombytes('L', (m.width, m.height), m.samples).resize(im.size))
    return im
XREFS = {
 'nxt-banner':4,'nxt-sketch':6,'nxt-label':8,'nxt-cafe':13,'nxt-post-1':17,'nxt-post-2':19,'nxt-post-3':21,'nxt-tray':26,'nxt-cup':28,'nxt-takeaway':29,
 'coffee-stain':15,'pin':314,'note-a':320,'note-b':318,'note-c':106,'note-d':139,
 'zl-emboss':34,'zl-tag-flat':36,'zl-sketch':40,'zl-post-1':45,'zl-post-2':49,'zl-post-3':47,'zl-receipt':51,'zl-tag':56,'zl-bag':58,'zl-set':62,
 'whj-fan':69,'whj-cups-sketch':73,'whj-dhow':78,'whj-stack':80,'whj-trio':84,'whj-fan-brown':91,'whj-logo-sketch':95,'whj-espresso':100,'whj-pair':104,
 'vin-lighting':113,'vin-halftone':115,'vin-rug':117,'vin-gray':119,'vin-metal':121,'vin-velvet':123,'vin-sketch':125,'vin-sketch-top':127,'vin-top':132,'vin-front':133,'vin-arm':137,
 'raw-mac':144,'raw-pack':145,'raw-line':147,'raw-metal':148,
 'hw-blank':153,'hw-sheet':159,'hw-patterns':161,'hw-pigeon':165,'hw-wtc':167,'hw-pearl':169,'hw-dallah':171,'hw-pack':178,'hw-phone':180,'hw-fort':182,
 'ju-labels':194,'ju-bottle-line':198,'ju-logo':202,'ju-sketch':204,'ju-post-1':210,'ju-post-2':212,'ju-post-3':214,'ju-cream':218,'ju-phone':219,'ju-bottles':224,'ju-kraft':226,'ju-bottles-many':228,
 'fr-dieline':233,'fr-sketch':237,'fr-dip':239,'fr-fries':243,'fr-back':247,'fr-box':249,'fr-front':251,'fr-pack':252,
 'lp-book-orange':267,'lp-book-pink':274,
 'app-ai':278,'app-ps':276,'app-draw':71,'app-blender':111,'app-glyphs':269,
}
only = set(sys.argv[1:])
want = lambda n: not only or n in only
for n, r in XREFS.items():
    if want(n): save(x(r), n, 1500 if n in ('whj-fan','fr-dieline','whj-fan-brown') else 1300)

def file(name, path, mx=1300):
    if want(name): save(Image.open(path), name, mx)
file('vin-hero', W/'3d/IMG_1237.PNG'); file('vin-plan', W/'3d/IMG_1241.PNG'); file('vin-detail', W/'3d/IMG_1242.PNG')
file('ju-gold', W/'branding/juraa/my tok-05.png', 1100); file('ju-karkade', W/'branding/juraa/my tok-06.png', 1100); file('ju-spanish', W/'branding/juraa/my tok-07.png', 1100)
file('fr-stickers', W/'packging/with the fries final/stickers/with the stickers .png', 1400)
file('nxt-door', W/'branding/nxt/instgram post welcoming ai-01 3.JPG', 1000)
file('nxt-tease', W/'branding/nxt/instgram post welcoming ai 3.JPG', 1000)

