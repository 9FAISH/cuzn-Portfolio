"""Draw the still sky shown while the 3D loads (public/tex/sky-wide.webp, sky-tall.webp). Run it again after changing the clouds, ribbon or opening camera; needs `npm run dev -- --port 5199`."""
import io, pathlib
from PIL import Image
from playwright.sync_api import sync_playwright
OUT = str(pathlib.Path(__file__).parent.parent / 'public' / 'tex') + '/'
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist'])
    for name,W,H,dpr,touch,size,q in (('wide',2400,1000,1,False,(2400,1000),74),('tall',720,960,2,True,(1200,1600),70)):
        c=b.new_context(viewport={'width':W,'height':H},device_scale_factor=dpr,has_touch=touch,is_mobile=touch,reduced_motion='reduce'); g=c.new_page(); g.goto('http://localhost:5199/'); g.wait_for_selector('html.ready',state='attached',timeout=30000)
        g.add_style_tag(content='#app>*:not(#stage),#sky{display:none!important}'); g.wait_for_timeout(2500); print(name,g.evaluate('__z.st.clouds.size'))
        im=Image.open(io.BytesIO(g.screenshot(type='png'))).convert('RGB').resize(size,Image.LANCZOS); im.save(OUT+f'sky-{name}.webp',quality=q,method=6)
    b.close()
