"""Print the sketchbook: render every HTML page to a texture and record its tappable areas.
Needs the dev server (npm run dev) and playwright for Python.
usage: python scripts/render_pages.py [--set wide|tall] [--only id,id] [--url http://localhost:5173] [--proof out.jpg]"""
import argparse, io, json, sys
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright
S = Path(__file__).resolve().parent.parent
a = argparse.ArgumentParser(); a.add_argument('--set'); a.add_argument('--only'); a.add_argument('--url', default='http://localhost:5173'); a.add_argument('--proof'); A = a.parse_args()
SCALE = {'wide': 2.5, 'tall': 2.75}
with sync_playwright() as p:
    b = p.chromium.launch()
    for st in ([A.set] if A.set else ['wide', 'tall']):
        g = b.new_page(viewport={'width': 2320, 'height': 1500}, device_scale_factor=1 if A.proof else SCALE[st])
        g.on('console', lambda m: print('!', m.text) if m.type == 'error' else None); g.on('pageerror', lambda e: print('!!', e))
        g.goto(f'{A.url}/pages.html?set={st}' + (f'&only={A.only}' if A.only else '')); g.wait_for_function('window.__ready', timeout=30000)
        if A.proof: g.screenshot(path=A.proof, full_page=True, type='jpeg', quality=80); continue
        out = S / 'public/pages' / st; out.mkdir(parents=True, exist_ok=True); mf = S / f'src/content/hits-{st}.json'
        hits = json.loads(mf.read_text('utf8')) if mf.exists() and A.only else {}
        for el in g.query_selector_all('.page'):
            pid = el.get_attribute('id').split('-', 1)[1]
            im = Image.open(io.BytesIO(el.screenshot(type='png'))).convert('RGB'); im.save(out / f'{pid}.webp', quality=84, method=4)
            hits[pid] = el.evaluate("""e=>{const R=e.getBoundingClientRect();return [...e.querySelectorAll('a,[data-zoom]')].filter(x=>x.offsetWidth).map(x=>{const r=x.getBoundingClientRect();const n=v=>+v.toFixed(4);
              const o={x:n((r.x-R.x)/R.width),y:n((r.y-R.y)/R.height),w:n(r.width/R.width),h:n(r.height/R.height)};if(x.dataset.zoom){o.zoom=x.dataset.zoom;o.alt=(x.querySelector('img')||{}).alt||''}else o.href=x.getAttribute('href');return o})}""")
        mf.write_text(json.dumps(hits, separators=(',', ':'), ensure_ascii=False), 'utf8')
        files = [f for f in out.glob('*.webp')]; print(st, len(files), 'pages', sum(f.stat().st_size for f in files) // 1024, 'KB')
    b.close()
