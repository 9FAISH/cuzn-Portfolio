/**
 * Every page of the sketchbook. Text comes from Zainab's own documents: her portfolio PDF, the
 * With the Fries deck, the Hakayat Watan story and the Loopy process book. Nothing is invented.
 *
 * Each element carries two placements, [x, y, width, rotation] in page pixels:
 *   w = the 560x720 book page (desktop, laptop, tablet)   t = the 390x660 page (phones)
 * Use `null` to leave an element out of one of them.
 */
import { MARK_BOX, MARK_PATH } from './mark'

type P = [number, number, number, number?] | null
export interface Page { id: string; chapter: string; label: string; html: string; only?: 'wide' }
export interface Chapter { id: string; title: string; kind: string; tab: string; page: string; color: string; ink: string }

/** Edit contact details here; re-run `npm run pages` afterwards. */
export const CONTACT = { email: 'byzainab22@gmail.com', credit: 'ZAINAB.DESIGN' }

const st = (w: P, t: P) => `style="${w ? `--wx:${w[0]};--wy:${w[1]};--ww:${w[2]};--wr:${w[3] ?? 0};` : ''}${t ? `--tx:${t[0]};--ty:${t[1]};--tw:${t[2]};--tr:${t[3] ?? 0}` : ''}"`
const cls = (c: string, w: P, t: P) => `a ${c}${w ? '' : ' no-w'}${t ? '' : ' no-t'}`
const box = (html: string, w: P, t: P, c = '') => `<div class="${cls(c, w, t)}" ${st(w, t)}>${html}</div>`
/** artwork: always tappable to see it larger */
const art = (name: string, alt: string, w: P, t: P, c = 'photo') => `<div class="${cls(c, w, t)}" ${st(w, t)} data-zoom="${name}"><img src="/art/${name}.webp" alt="${alt}"></div>`
/** a photograph that fills the whole page; `at` is its focal point */
const full = (name: string, alt: string, at = '50% 50%') => `<div class="a full" data-zoom="${name}"><img src="/art/${name}.webp" alt="${alt}" style="object-position:${at}"></div>`
const deco = (name: string, w: P, t: P, c = '') => `<div class="${cls(c, w, t)}" ${st(w, t)} aria-hidden="true"><img src="/art/${name}.webp" alt=""></div>`
const hand = (s: string, w: P, t: P, c = '') => box(s, w, t, `hand ${c}`)
const rule = (d: 'h' | 'v', w: [number, number, number] | null, t: [number, number, number] | null, c = '') => d === 'h'
  ? `<div class="${cls(`rule-h ${c}`, w, t)}" ${st(w, t)}></div>`
  : `<div class="${cls('rule-v', w, t)}" style="${w ? `--wx:${w[0]};--wy:${w[1]};--ww:0;--wh:${w[2]};` : ''}${t ? `--tx:${t[0]};--ty:${t[1]};--tw:0;--th:${t[2]}` : ''}"></div>`
const DOOD: Record<string, [string, string]> = {
  arrow: ['0 0 90 60', 'M4,8 C22,44 48,52 82,40 M66,28 L83,40 L68,54'],
  arrowUp: ['0 0 60 80', 'M10,76 C2,48 12,22 44,8 M24,6 L45,7 L40,28'],
  ring: ['0 0 120 70', 'M70,6 C24,2 2,20 6,40 C10,64 58,68 90,60 C122,50 120,18 84,8 C66,2 46,6 36,12'],
  under: ['0 0 160 16', 'M3,8 C40,2 96,2 157,6 C120,8 70,10 40,14'],
  loop: ['0 0 200 60', 'M2,40 C30,44 50,40 62,26 C74,10 56,0 48,14 C40,32 70,48 96,38 C116,30 124,8 108,6 C94,6 98,34 124,38 C150,42 176,34 198,20'],
  scrib: ['0 0 70 40', 'M4,30 L18,8 L20,32 L34,8 L36,32 L50,8 L52,30 L66,10'],
  star: ['0 0 40 40', 'M20,3 L20,37 M4,20 L36,20 M8,8 L32,32 M32,8 L8,32'],
  cross: ['0 0 110 60', 'M6,50 C40,36 70,22 104,8 M8,12 C40,24 72,38 102,52'],
}
const dood = (k: string, w: P, t: P, c = 'c-red') => `<svg class="${cls(`dood ${c}`, w, t)}" ${st(w, t)} viewBox="${DOOD[k][0]}" aria-hidden="true"><path d="${DOOD[k][1]}"/></svg>`
const pills = (list: [string, string, boolean?][], w: P, t: P) => box(list.map(([n, h, dark]) => `<div class="pill" style="background:${h};color:${dark ? '#F8F6F2' : '#33251F'}"><span>${n}</span><i>${h.toUpperCase()}</i></div>`).join(''), w, t, 'pills')
const APP: Record<string, string> = { ai: 'Illustrator', ps: 'Photoshop', blender: 'Blender', glyphs: 'Glyphs', draw: 'Drawing app' }
const apps = (a: string[]) => `<div class="apps">${a.map((k) => `<img src="/art/app-${k}.webp" alt="${APP[k]}">`).join('')}</div>`
const spec = (parts: [string, string][]) => `<div class="spec">${parts.map(([h, p]) => `<div><h3>${h}</h3><p>${p}</p></div>`).join('')}</div>`
const title = (n: string, t: string, w: P, tt: P) => box(`<h2>${t}</h2>`, w, tt) + `<div class="a num" ${st(w ? [w[0], w[1] - 54, 100] : null, tt ? [tt[0], tt[1] - 50, 100] : null)} aria-hidden="true">${n}</div>`
const mark = (w: P, t: P, c = '') => `<svg class="${cls(c, w, t)}" ${st(w, t)} viewBox="${MARK_BOX}" role="img" aria-label="Zainab's logo"><path fill="currentColor" d="${MARK_PATH}"/></svg>`
const corner = '<div class="a fold" aria-hidden="true"></div>'
const crumple = '<div class="a crumple" aria-hidden="true"></div>'

export const CHAPTERS: Chapter[] = [
  { id: 'nxt', title: 'NXT Level', kind: 'Branding', tab: 'NXT', page: 'nxt-a', color: '#33251F', ink: '#F8F6F2' },
  { id: 'zl', title: 'Zainab Line', kind: 'Branding', tab: 'Line', page: 'zl-a', color: '#D3A89E', ink: '#33251F' },
  { id: 'whj', title: 'WHJ cups', kind: 'Packaging', tab: 'WHJ', page: 'whj-a', color: '#B8CBD0', ink: '#33251F' },
  { id: 'hw', title: 'Hakayat Watan', kind: 'Stickers', tab: 'Watan', page: 'hw-a', color: '#C99A45', ink: '#33251F' },
  { id: 'ju', title: 'Juraa', kind: 'Branding', tab: 'Juraa', page: 'ju-a', color: '#632A0B', ink: '#F8F6F2' },
  { id: 'fr', title: 'With the Fries', kind: 'Packaging', tab: 'Fries', page: 'fr-a', color: '#ED2224', ink: '#F8F6F2' },
  { id: 'raw', title: 'RAW stickers', kind: 'Stickers', tab: 'RAW', page: 'raw-a', color: '#F296C3', ink: '#33251F' },
  { id: 'lp', title: 'Loopy', kind: 'Type design', tab: 'Loopy', page: 'lp-a', color: '#EF6729', ink: '#33251F' },
  { id: 'vin', title: 'Vinyl record', kind: '3D', tab: 'Vinyl', page: 'vin-a', color: '#1F2F55', ink: '#F8F6F2' },
  { id: 'me', title: 'About & contact', kind: 'Zainab', tab: 'Hello', page: 'about', color: '#CCDF86', ink: '#33251F' },
]

const STAMPS: [string, string, string][] = [['sea', 'From the sea', 'من البحر'], ['pride', 'Pride & belonging', 'الفخر والانتماء'], ['united', 'United we stand', 'وطن يجمعنا'], ['hospitality', 'Hospitality', 'الكرم'], ['peace', 'Peace & coexistence', 'السلام والتعايش'], ['future', 'Towards a better future', 'نحو مستقبل أفضل']]

const G = (c: string, x: number, y: number, r: number, col: string, s = 80) => `<span class="a glyph" style="--wx:${x};--wy:${y};--ww:90;--wr:${r};color:${col};font-size:${s}px" aria-hidden="true">${c}</span>`
const ALPHA = 'AbRgLoSyNeKpDaWfQhMuBdTxEwZcJk'
const endGlyphs = [...ALPHA].map((c, i) => { const col = i % 5, row = Math.floor(i / 5); return G(c, 18 + col * 112 + (row % 2) * 26, 4 + row * 122, ((i * 37) % 40) - 20, ['#F8F6F2', '#EF6729', '#1E8FD6', '#F3B933', '#19964C', '#B5171A'][(i * 5 + row) % 6], 92) }).join('')

const pages: Omit<Page, 'chapter' | 'label'>[] = [
  { id: 'end', only: 'wide', html: '<div class="a endpaper"></div>' + endGlyphs
    + box(`<p class="hand">this sketchbook belongs to</p><p class="kf" style="font-size:27px;font-weight:700;line-height:1.2;margin-top:10px">Zainab Alsalatna</p><p class="ar" style="font-size:25px;font-weight:600">زينب السلاطنة</p>`, [120, 268, 320, -2], null, 'plate') },
  { id: 'contents', html: corner
    + box('<h2 style="font-size:78px">Inside</h2>', [44, 46, 300], [28, 34, 260]) + dood('under', [46, 116, 150], [30, 94, 128])
    + mark([446, 48, 72], [306, 36, 58])
    + box(`<ol class="toc">${CHAPTERS.map((c, i) => `<li><a href="#${c.page}"><b aria-hidden="true">${i < 9 ? i + 1 : '&amp;'}</b><span>${c.title}</span><em>${c.kind}</em></a></li>`).join('')}</ol>`, [44, 150, 472], [28, 122, 334])
    + hand('tap a line to go straight there, or keep scrolling and the pages turn', [44, 646, 380], [28, 598, 270], 's') },

  /* 01 ------------------------------------------------------------------ */
  { id: 'nxt-a', html: rule('h', [0, 44, 560], [0, 36, 390]) + rule('v', [36, 0, 720], [22, 0, 660]) + rule('v', [330, 44, 676], null)
    + title('1', 'NXT Level', [54, 128, 260], [40, 106, 300])
    + box(spec([['Project overview', 'A full branding project for a contemporary coffee shop concept, developed from brand naming to a complete visual identity.'], ['Design approach', 'Minimal aesthetics, bold typography and bilingual elements, for a modern and distinctive personality with a local connection.'], ['Final outcome', 'Packaging, signage, printed materials and promotional visuals for its launch at Layali Al Muharraq.']]), [36, 206, 294], [22, 176, 212], 'pad')
    + box(apps(['ai', 'ps']), [54, 654, 200], [40, 616, 120])
    + art('nxt-cup', 'NXT Level takeaway cup with the printed label', [344, 236, 196, 3], [246, 200, 132, 4], 'cut')
    + hand('hello, Muharraq', [366, 536, 180, -4], [250, 404, 130, -4]) + dood('arrowUp', [436, 566, 34], [318, 440, 26]) },
  { id: 'nxt-b', html: hand('pencil first', [52, 52, 200], [30, 34, 200], 'l')
    + art('nxt-sketch', 'Pencil sketch of the NXT logo with its Arabic line', [40, 88, 300, -1.5], [24, 70, 250, -1.5], 'mul')
    + dood('arrow', [350, 206, 78], [290, 168, 62]) + hand('then the grid', [394, 170, 130], [272, 132, 100])
    + `<svg class="a dood" style="--wx:70;--wy:322;--ww:420;--tx:22;--ty:262;--tw:346;stroke-width:1.4;stroke-dasharray:5 5" viewBox="0 0 420 300" aria-hidden="true"><path d="M0,28H420M0,40H420M0,260H420M0,272H420M54,0V300M66,0V300M352,0V300M364,0V300"/></svg>`
    + art('nxt-logo', 'Final NXT logo in English and Arabic', [143, 362, 273], [82, 295, 225], '')
    + pills([['Black', '#000500', true], ['White', '#FFFFFF']], [54, 646, 210], [28, 530, 176])
    + box('<h3>Font</h3><p class="small">Panorama Naskh, Arabic<br>Kufam, English</p>', [352, 644, 180], [236, 530, 140]) },
  { id: 'nxt-c', html:
      art('nxt-post-1', 'Poster: Your NXT little obsession', [34, 62, 248, -2.4], [22, 48, 206, -2.4], 'print pinned')
    + art('nxt-door', 'Launch poster with a doorway in Muharraq seen through the cup shape', [306, 88, 220, 2.2], [196, 214, 172, 3], 'print pinned')
    + art('nxt-post-3', 'Stacked NXT cups on a folding chair', [66, 392, 214, 1.6], [26, 338, 178, -1.5], 'print pinned')
    + art('nxt-tease', 'Teaser poster: Guess what’s coming NXT', [318, 410, 188, -2], [222, 454, 142, -2.5], 'print pinned')
    + hand('the cup becomes a window onto the old streets of Muharraq', [300, 660, 240], [240, 60, 132], 's') + dood('arrow', null, [262, 160, 48]) },
  { id: 'nxt-d', html: art('nxt-cafe', 'Two NXT cups held in front of a white thobe', [0, 0, 560], [-100, 0, 560], 'bleed')
    + deco('coffee-stain', [330, 452, 260, 20], [196, 470, 230, 20], 'stain')
    + art('nxt-takeaway', 'Takeaway tray with two NXT cups', [44, 452, 190, -3], [24, 440, 160, -3], 'print tape')
    + hand('first stop: Layali Al Muharraq, Bahrain', [262, 596, 220, -2], [206, 566, 160, -2]) },

  /* 02 ------------------------------------------------------------------ */
  { id: 'zl-a', html: art('zl-emboss', 'Zainab Line logo in raised rose-pink paper', [0, -80, 560], [0, -40, 390], 'bleed')
    + box('', [0, 352, 560], [0, 268, 390], 'cover')
    + title('2', 'Zainab Line', [40, 438, 300], [26, 344, 300])
    + box('<p>A branding project for an abaya line that reflects modesty, femininity and timeless elegance.</p><p>The concept combines a geometric Arabic logotype with soft pink, cream and warm brown tones, a balance between modern design and feminine elegance.</p>', [40, 508, 310], [26, 408, 338])
    + pills([['Rose pink', '#D3A89E'], ['Brown', '#3F2015', true], ['Beige', '#EDDFD3']], [376, 520, 156], [26, 556, 190]) + box(apps(['ai', 'ps']), [376, 636, 80], [282, 580, 80]) },
  { id: 'zl-b', html: hand('bars and dots that spell زينب', [44, 48, 320], [26, 34, 300], 'l')
    + art('zl-sketch', 'Pencil sketch of the geometric Arabic logotype', [44, 106, 360, -1], [22, 84, 290, -1], 'mul')
    + dood('ring', [32, 292, 96], [13, 235, 78]) + hand('the dots sit where Arabic puts them', [44, 398, 210], [26, 318, 180], 's')
    + art('zl-tag', 'Garment tag with a brown ribbon: elegance was made for you', [372, 372, 148, 5], [248, 322, 122, 5], 'cut')
    + box('<h3>Final outcome</h3><p>Shopping bags, garment tags, fabric labels, wrapping paper and social media designs.</p>', [44, 520, 250], [26, 420, 190])
    + box('<h3>Font</h3><p class="small">Panorama Naskh, Arabic<br>Source Sans, English</p>', [44, 632, 240], [26, 556, 190]) },
  { id: 'zl-c', html:
      art('zl-post-1', 'Pink wrapping paper crossed with branded ribbon', [36, 60, 236, -2], [22, 46, 196, -2], 'print pinned')
    + art('zl-post-2', 'Sewing machine under the wall logo', [292, 96, 232, 2.4], [190, 236, 182, 2.4], 'print pinned')
    + art('zl-post-3', 'Pale blue hanger printed with the logo', [70, 372, 232, 1.4], [28, 420, 176, -1.6], 'print pinned')
    + deco('note-a', [346, 420, 170, 0], [236, 480, 130, 0], 'cut') + hand('one logo: ribbon, wall, hanger', [374, 464, 118, 5], [254, 512, 96, 5], 's') + dood('loop', [330, 640, 190], null) },
  { id: 'zl-d', html: `<div class="a" style="--wx:0;--wy:0;--ww:560;--tx:0;--ty:0;--tw:390;height:58%;background:#3F2015"></div>`
    + art('zl-set', 'Brown bag, pink tissue, wrapped gift and card', [30, 92, 500], [4, 86, 382], 'cut')
    + art('zl-receipt', 'Printed price list showing an abaya', [44, 398, 236, -3], [22, 356, 196, -3], 'print tape2')
    + art('zl-bag', 'Brown shopping bag', [322, 384, 206, 2], [228, 378, 146, 2], 'cut') + hand('elegance was made for you', [292, 640, 256, -2], [26, 604, 250, -2]) },

  /* 03 ------------------------------------------------------------------ */
  { id: 'whj-a', html: title('3', 'WHJ cups', [40, 112, 300], [26, 94, 280])
    + hand('one drawing that wraps all the way round', [300, 84, 220], [224, 60, 140], 's') + dood('arrow', [452, 132, 60], [306, 122, 48])
    + art('whj-fan', 'Flat cup artwork: the Bahraini flag flowing over the skyline, dhow and fisherman', [8, 196, 544, 0], [-24, 184, 438, 0], 'mul')
    + box('<p>An illustrated paper cup for <span class="kf">WHJ</span> <span class="ar">وهج</span>, marking <strong>1971 to 2026</strong>: the flag streams from the Bahrain World Trade Center to a fisherman mending his net.</p>', [40, 470, 300], [26, 402, 338])
    + pills([['Crimson', '#B5171A', true], ['Dark espresso', '#33251F', true], ['Slate', '#4F5A5F', true], ['Dark cocoa', '#36261F', true]], [346, 474, 188], [26, 520, 200]) + box(apps(['draw']), [40, 640, 60], [300, 570, 60]) },
  { id: 'whj-b', html: full('whj-dhow', 'Archive photograph of a dhow behind the stacked cups')
    + art('whj-stack', 'Three illustrated cups stacked', [280, 40, 212, 0], [214, 42, 148, 0], 'cut')
    + art('whj-trio', 'The three sides of the illustrated cup', [36, 440, 488, -1], [14, 420, 362, -1], 'print tape red')
    + box('<p class="hand">three sides, one story</p>', [300, 652, 218, 2], [150, 592, 214, 2], 'slip') },
  { id: 'whj-c', html: hand('and one in coffee brown', [44, 40, 320], [26, 30, 300], 'l')
    + art('whj-cups-sketch', 'Pencil sketch of both sides of the brown cup', [60, 84, 430, 0], [30, 70, 330, 0], 'mul')
    + art('whj-fan-brown', 'Flat die-cut artwork of the brown cup with map, dhow and causeway', [36, 384, 488, -1], [8, 304, 374, -1], 'cut')
    + hand('sketch', [254, 346, 70], [176, 270, 60], 's') + hand('die-cut', [450, 604, 90], [310, 472, 80], 's')
    + pills([['Coffee brown', '#4A2114', true], ['Dark espresso', '#33251F', true]], [44, 620, 200], [26, 526, 190]) + box(apps(['ai']), [276, 636, 60], [310, 540, 60]) },
  { id: 'whj-d', html: full('whj-espresso', 'Espresso pouring into the brown WHJ cup')
    + art('whj-logo-sketch', 'Pencil sketch of the WHJ calligraphic logo', [282, 536, 252, 3], [168, 512, 206, 3], 'print tape lime') },

  /* 04 ------------------------------------------------------------------ */
  { id: 'hw-a', html: rule('h', [0, 44, 560], [0, 36, 390]) + rule('v', [36, 0, 720], [22, 0, 660])
    + title('4', 'Hakayat Watan', [54, 128, 420], [40, 106, 330]) + box('<p class="ar" style="font-size:25px;font-weight:700;text-align:right;white-space:nowrap">حكاية وطن</p>', [330, 60, 196], [190, 48, 176])
    + box('<p>A sticker project celebrating Bahraini culture, heritage and national values through visual storytelling.</p><p>Inspired by postage stamps, each sticker tells its own story.</p>', [54, 206, 250], [40, 172, 324])
    + hand('six stories, one nation', [54, 384, 250], [40, 312, 300], 'l') + dood('under', [54, 420, 190], [40, 346, 180])
    + art('stamp-sea', 'Stamp: From the sea, the World Trade Center inside a string of pearls', [318, 190, 214, 4], [206, 366, 164, 4], 'cut')
    + box('<h3>From the sea</h3><p class="small">“I wanted this stamp to begin the story, because it reflects one of the sides most tied to Bahrain’s history since ancient times.”</p>', [54, 474, 252], [40, 372, 154]) + box(apps(['ai', 'ps']), [54, 654, 100], [40, 616, 100]) },
  { id: 'hw-b', html: hand('collected first', [44, 40, 220], [26, 28, 220], 'l')
    + art('hw-pigeon', 'Drawn pigeon on a scroll', [40, 86, 122, -3], [22, 70, 96, -3], 'cut') + art('hw-wtc', 'Drawing of the Bahrain World Trade Center', [170, 110, 214, 0], [124, 84, 160, 0], 'cut')
    + art('hw-dallah', 'Tile illustration of a coffee pot', [404, 74, 116, 3], [292, 58, 82, 3], 'cut') + deco('hw-pearl', [330, 226, 56], [238, 188, 44], 'cut')
    + hand('patterns for every story', [44, 298, 260], [26, 244, 260])
    + art('hw-patterns', 'Six traditional pattern strips in blue, red, green, gold and teal', [44, 332, 324, 0], [26, 276, 236, 0], '')
    + box('<p class="small">Blue for the sea, calm and trust. Green for growth, with the palm. Gold for warmth and welcome, with the gazelle. Emerald for peace. Red for strength and pride.</p>', [390, 334, 140], [278, 280, 96])
    + art('hw-blank', 'The empty aged-paper stamp before any artwork', [400, 532, 112, 4], [270, 520, 88, 4], 'cut')
    + hand('the blank stamp, waiting', [228, 616, 150], [122, 566, 140], 's') + dood('arrow', [326, 646, 60], [200, 604, 48]) },
  { id: 'hw-c', html: STAMPS.map(([k, en, ar], i) => {
      const c = i % 3, r = Math.floor(i / 3), c2 = i % 2, r2 = Math.floor(i / 2), rot = [-2, 1.5, -1, 2, -1.5, 1][i]
      return art(`stamp-${k}`, `Stamp: ${en}`, [30 + c * 172, 44 + r * 334, 158, rot], [42 + c2 * 166, 22 + r2 * 212, 128, rot], 'cut') + box(`<p class="hand s" style="text-align:center">${en}</p><p class="ar" style="text-align:center;font-size:12.5px">${ar}</p>`, [30 + c * 172, 262 + r * 334, 158], null)
    }).join('') },
  { id: 'hw-d', html: full('hw-fort', 'A Bahraini fort with its flag', '46% 50%')
    + art('hw-phone', 'Phone case covered with the stamps', [52, 214, 214, -4], [18, 190, 158, -4], 'cut') + art('hw-pack', 'The packed sticker sheet', [292, 270, 236, 4], [188, 250, 184, 4], 'cut')
    + box('<p class="hand" style="font-size:23px">read each stamp on its own, or all six as one story</p>', [306, 622, 210, 0], [196, 548, 160, 0], 'slip') },

  /* 05 ------------------------------------------------------------------ */
  { id: 'ju-a', html: crumple + title('5', 'Juraa', [40, 112, 200], [26, 94, 200]) + box('<p class="ar" style="font-size:34px;font-weight:700;color:#632A0B">جرعة</p>', [188, 92, 120], [170, 78, 110])
    + box(spec([['Project overview', 'Branding for a coffee brand inspired by the concept of a daily dose of coffee.'], ['Design approach', 'The identity draws on the meaning of Juraa (dose), working the shape of a capsule into the logo to playfully represent coffee addiction.'], ['Final outcome', 'Packaging stickers, social media designs and a menu.']]), [40, 190, 268], [26, 162, 196])
    + art('ju-bottle-line', 'Line drawing of the Juraa bottle and label', [336, 128, 192, 2], [240, 152, 136, 2], 'mul')
    + pills([['Chestnut', '#632A0B', true], ['Greige', '#C9C1B2'], ['Beige', '#CFC6B0'], ['Brown', '#702F0E', true]], [40, 558, 220], [26, 540, 190]) + box(apps(['ai', 'ps']), [340, 640, 80], [280, 580, 80])
    + hand('coffee, by the dose', [340, 556, 190, -3], [236, 470, 150, -3]) },
  { id: 'ju-b', html: hand('drawn, then cut into the grid', [44, 44, 380], [26, 32, 330], 'l')
    + art('ju-sketch', 'Pencil sketch of the Juraa logotype', [44, 92, 320, -1], [26, 80, 264, -1], 'mul') + dood('arrow', [386, 210, 80], [296, 182, 62])
    + `<svg class="a dood" style="--wx:48;--wy:320;--ww:464;--tx:20;--ty:272;--tw:350;stroke-width:1.3;stroke-dasharray:5 5" viewBox="0 0 464 250" aria-hidden="true"><path d="M0,26H464M0,38H464M0,212H464M0,224H464M46,0V250M58,0V250M406,0V250M418,0V250"/></svg>`
    + art('ju-logo', 'Final Juraa logotype with the drip bag inside the first letter', [122, 362, 316, 0], [76, 304, 238, 0], '')
    + dood('ring', [112, 380, 96], [66, 316, 76]) + hand('the drip bag hides in here', [44, 596, 170], [26, 486, 140]) + dood('arrowUp', [132, 530, 40], [92, 440, 28])
    + box('<h3>Font</h3><p class="small">Panorama Naskh, Arabic<br>Avenir Next and Kufam, English</p>', [310, 606, 220], [196, 556, 180]) },
  { id: 'ju-c', html:
      art('ju-gold', 'Cold brew poster: coffee inside a drip bag, 1.5 dinar', [30, 44, 262, -2], [16, 34, 214, -2], 'print tape')
    + art('ju-karkade', 'Hibiscus poster: karkade inside a drip bag, 0.700', [274, 178, 256, 2.4], [160, 206, 214, 2.4], 'print tape lime')
    + art('ju-spanish', 'Iced Spanish latte poster, one dinar', [40, 378, 250, 1], [20, 402, 186, -1.4], 'print tape powder')
    + hand('cold brew, karkade, Spanish latte: prescribed daily', [316, 552, 200, -2], [226, 510, 140, -2]) },
  { id: 'ju-d', html: full('ju-kraft', 'Coffee tool icons cut from paper on crumpled kraft', '40% 50%')
    + art('ju-bottles', 'Two glass bottles with Juraa labels', [250, 330, 290, 3], [142, 314, 232, 3], 'cut')
    + art('ju-phone', 'Juraa social media profile', [40, 396, 142, -4], [22, 372, 116, -4], 'cut')
    + box('<p class="hand">“where every cup feels like home”</p>', [36, 34, 200, -2], [22, 24, 180, -2], 'slip') },

  /* 06 ------------------------------------------------------------------ */
  { id: 'fr-a', html: title('6', 'With the Fries', [40, 112, 400], [26, 94, 330])
    + box('<p>With The Fries is a Bahraini food truck serving loaded fries at local events and festivals.</p><p>The repackaging takes its form from a cigarette box: humour and an unexpected visual approach, carrying an anti-smoking message.</p>', [40, 186, 270], [26, 158, 338])
    + hand('“the only addiction we approve of”', [40, 400, 250, -2], [26, 322, 300, -2], 'l c-red')
    + art('fr-sketch', 'Pencil sketch of the open fries box', [318, 176, 222, 2], [196, 388, 176, 2], 'mul')
    + pills([['Fries red', '#ED2224', true], ['Off white', '#F7F5F3'], ['Pink', '#F8C5D4'], ['Pale green', '#E8EAD8']], [40, 494, 220], [26, 410, 152])
    + box('<h3>Material</h3><p class="small">350 gsm SBS paperboard, matte lamination, food-safe coating, ketchup pocket die-cut.</p>', [318, 536, 208], [26, 540, 158]) + box(apps(['ai', 'ps']), [40, 640, 80], [310, 46, 60]) },
  { id: 'fr-b', html: hand('flat, it is a map of the whole joke', [40, 38, 420], [26, 28, 300], 'l')
    + art('fr-dieline', 'The full die line of the fries box', [46, 86, 212, 0], [22, 100, 180, 0], 'cut')
    + art('fr-dip', 'Close-up of the pull-out ketchup pocket: dip it', [286, 104, 244, 2], [212, 118, 164, 2], 'print tape')
    + hand('hidden ketchup pocket', [300, 316, 190], [222, 264, 140]) + dood('arrowUp', [492, 300, 30], [350, 254, 22])
    + box('<h3>Unboxing</h3><p class="small"><strong>Notice</strong> the cigarette-box design.<br><strong>Open</strong> the lid to reveal the fries.<br><strong>Discover</strong> the hidden ketchup pocket.<br><strong>Dip.</strong></p>', [290, 392, 236], [222, 346, 154])
    + art('fr-back', 'Back of the box: Warning, fries are the only addiction we approve of', [308, 520, 98, -4], [226, 512, 70, -4], 'cut') + art('fr-front', 'Front of the box', [420, 516, 100, 4], [304, 510, 71, 4], 'cut') },
  { id: 'fr-c', html: `<div class="a" style="--wx:0;--wy:0;--ww:560;--tx:0;--ty:0;--tw:390;height:100%;background:url(/art/fr-fries.webp) center/cover"></div>`
    + art('fr-box', 'The finished fries box, open and full', [58, 70, 444, 0], [28, 96, 336, 0], 'cut') },
  { id: 'fr-d', html: art('fr-stickers', 'Sticker sheet: The Fries Addiction', [40, 44, 300, -2], [22, 30, 226, -2], 'print')
    + art('fr-pack', 'The sticker sheet in its sleeve, held in hand', [290, 330, 238, 3], [176, 296, 196, 3], 'print tape red')
    + hand('fun warnings to finish the pack', [366, 120, 160], [264, 90, 110]) + dood('arrow', [388, 214, 66, 48], [288, 206, 50, 50])
    + box('<p class="small">The stickers complete the packaging, adding fun warning messages and making the design more playful.</p>', [42, 566, 226], [24, 572, 330]) },

  /* 07 ------------------------------------------------------------------ */
  { id: 'raw-a', html: title('7', 'RAW stickers', [40, 112, 360], [26, 94, 330])
    + box('<p>A sticker collection created for RAW, a burger brand, to enhance its identity and brand experience: playful graphics that reflect the brand’s personality and burger culture.</p>', [40, 186, 280], [26, 160, 338])
    + art('raw-line', 'Outline drawing of all the stickers', [44, 316, 262, -1], [22, 280, 210, -1], 'mul')
    + hand('lines', [330, 344, 80], [240, 296, 70]) + dood('arrow', [350, 372, 62], [262, 326, 50]) + hand('then pink', [418, 406, 110], [300, 370, 90])
    + art('raw-face', 'Sticker: smiling man in a ghutra', [364, 446, 160, 5], [252, 406, 118, 5], 'cut') + deco('raw-973', [440, 196, 92, 0], [262, 548, 70, 0], 'cut')
    + pills([['RAW pink', '#F296C3'], ['Dark espresso', '#33251F', true]], [348, 640, 176], [26, 592, 176]) + box(apps(['ai', 'ps']), null, [300, 612, 80]) },
  { id: 'raw-b', html: art('raw-mac', 'RAW stickers on the corner of a laptop', [0, 0, 480], [0, 0, 372], '')
    + art('raw-pack', 'RAW sticker pack volume 01', [300, 366, 224, 4], [186, 382, 172, 4], 'cut')
    + deco('raw-burger', [46, 616, 94, -8], [26, 500, 92, -8], 'cut') + deco('raw-fries', [166, 606, 76, 6], [122, 556, 66, 6], 'cut') + hand('made in Bahrain, 100% cooked', [40, 572, 256, -2], [26, 452, 150, -3]) },

  /* 08 ------------------------------------------------------------------ */
  { id: 'lp-a', html: `<div class="a" style="--wx:38;--wy:56;--ww:420;--tx:24;--ty:44;--tw:340;font:400 var(--lp)/1 Loopy;color:#EF6729;letter-spacing:-2px">Loopy</div>`
    + box('<span class="num" style="font-size:44px">8</span>', [492, 52, 40], [352, 22, 30])
    + box('<blockquote>“a bespoke display typeface influenced by the idea of a knot, representing unity and connection”</blockquote>', [40, 244, 440, 0], [26, 194, 338, 0])
    + art('lp-sk-first', 'First notebook page of letter sketches', [36, 360, 330, -2], [16, 324, 262, -2], 'print tape')
    + art('lp-sk-word', 'The word adhesion written in one looping line', [226, 564, 290, 2], [128, 510, 240, 2], 'print tape powder')
    + hand('starting to sketch letters with a loop', [390, 372, 140], [290, 344, 92], 's') + hand('5 Oct', [390, 442, 80], [290, 444, 80], 's c-red') + hand('first “adhesion”', [66, 636, 150], [22, 592, 100], 's') },
  { id: 'lp-b', html: art('lp-sk-thick', 'Sketches testing stroke thickness on A to F', [30, 40, 360, 1.4], [14, 30, 280, 1.4], 'print tape lime')
    + hand('trying thickness and loop style', [408, 78, 126], [302, 56, 84], 's') + hand('7 Oct', [408, 158, 80], [302, 156, 80], 's c-red')
    + art('lp-sk-ae', 'Heavier sketches of a and e', [212, 252, 318, -2], [118, 208, 258, -2], 'print tape') + hand('feedback from my tutor: make them more simple', [40, 306, 156], [20, 236, 92], 's') + dood('arrow', [120, 392, 72], [44, 350, 54])
    + art('lp-sk-adh', 'Outlined letters spelling adhesion on ruled paper', [36, 470, 316, 1], [18, 416, 250, 1], 'print tape2') + hand('second try, making them with weight', [376, 540, 150], [284, 470, 92], 's')
    + dood('scrib', [420, 636, 60], [300, 590, 50], 'c-deep') },
  { id: 'lp-c', html: hand('then into Glyphs', [40, 40, 260], [26, 28, 240], 'l') + box(apps(['glyphs', 'ai', 'ps']), [430, 44, 96], [276, 32, 96])
    + `<div class="a mul" style="--wx:40;--wy:84;--ww:230;--tx:20;--ty:72;--tw:170;" data-zoom="lp-gl-A"><img src="/art/lp-gl-A.webp" alt="Bezier outline of the capital A"></div>`
    + `<div class="a" style="--wx:296;--wy:104;--ww:226;--tx:206;--ty:84;--tw:166;font:400 210px/1 Loopy" aria-hidden="true"><span class="lpA">A</span></div>`
    + hand('I took feedback from my friend and used the first one', [300, 306, 210], [212, 238, 156], 's')
    + `<div class="a mul" style="--wx:44;--wy:388;--ww:196;--tx:20;--ty:308;--tw:146" data-zoom="lp-gl-a2"><img src="/art/lp-gl-a2.webp" alt="Bezier outline of the lowercase a"></div>`
    + `<div class="a mul" style="--wx:262;--wy:412;--ww:130;--tx:182;--ty:330;--tw:100" data-zoom="lp-gl-h"><img src="/art/lp-gl-h.webp" alt="Bezier outline of the lowercase h"></div>`
    + `<div class="a mul" style="--wx:404;--wy:398;--ww:130;--tx:288;--ty:318;--tw:90" data-zoom="lp-gl-D"><img src="/art/lp-gl-D.webp" alt="Bezier outline of the capital D"></div>`
    + hand('the first a was not clear, so this is the final after development', [280, 612, 240], [150, 500, 216], 's') + dood('arrowUp', [232, 606, 36], [112, 486, 28])
    + hand('a lot of process', null, [26, 600, 200], 's c-red') },
  { id: 'lp-d', html: `<div class="a endpaper"></div>`
    + `<div class="a specimen" style="--wx:30;--wy:34;--ww:500;--tx:20;--ty:26;--tw:350;font-family:Loopy" role="img" aria-label="The full Loopy alphabet, set in the typeface itself">${[...'AaBbCcDdEeFfGgHhIiJjKkLlMmNnOoPpQqRrSsTtUuVvWwXxYyZz'].map((c, i) => `<span style="color:${['#EF6729', '#1E8FD6', '#F8F6F2', '#F3B933', '#19964C', '#33251F'][Math.floor(i / 2) % 6]}">${c}</span>`).join('')}</div>` },
  { id: 'lp-e', html: art('lp-book-orange', 'Loopy specimen book, orange spread', [18, 30, 490, -1.5], [6, 34, 378, -1.5], 'cut')
    + art('lp-book-pink', 'Loopy specimen book, pink spread of letters', [148, 318, 394, 2], [34, 262, 350, 2], 'cut')
    + box('<h3>Looking back</h3><p>“My idea centred around a knot, where every letter features a tiny loop or interconnected aspect that gives the typeface its distinctiveness.”</p>', [36, 612, 480], [26, 524, 338]) },
  { id: 'lp-f', html: art('lp-poster', 'Loopy type specimen poster', [36, 58, 296, -2], [22, 44, 238, -2], 'print pinned')
    + box('<p>“Each letter features a tiny loop or interconnected aspect that gives the typeface its distinctiveness.”</p>', [360, 90, 168], [272, 74, 104], 'small')
    + `<div class="a" style="--wx:360;--wy:262;--ww:180;--tx:270;--ty:300;--tw:110;font:400 64px/1 Loopy;color:#1E8FD6" aria-hidden="true">Aa<br>Rr</div>`
    + box('<h3>Reflection</h3><p>“Working on this project gave me the chance to delve into creativity and grasp the inner workings of type design. Keeping consistent thickness, spacing and overall balance was challenging. The final outcome filled me with pride.”</p>', [40, 534, 400], [26, 430, 338])
    + dood('loop', [340, 676, 190], [160, 596, 170]) },

  /* 09 ------------------------------------------------------------------ */
  { id: 'vin-a', html: title('9', 'Vinyl record', [40, 112, 320], [26, 94, 320])
    + box('<p>A 3D design project: modelling a record player and presenting it through realistic product visualisation.</p><p>It explores modelling, textures, materials and lighting to capture the nostalgic aesthetic of vinyl.</p>', [40, 188, 300], [26, 160, 338])
    + box(apps(['blender']), [40, 366, 60], [26, 306, 60]) + deco('vin-halftone', [376, -26, 230], [276, -50, 160], '')
    + hand('planning the light', [300, 344, 230], [166, 296, 212], 'l') + art('vin-lighting', 'Sketch of the lighting plan: two lamps and a camera around the player', [112, 384, 340, 0], [36, 346, 314, 0], 'mul') },
  { id: 'vin-b', html: art('vin-sketch', 'Pencil sketch of the open record player', [34, 30, 296, 0], [16, 22, 226, 0], 'mul') + art('vin-sketch-top', 'Pencil sketch of the deck from above', [226, 300, 306, 0], [130, 236, 246, 0], 'mul')
    + hand('quilted sides', [352, 84, 130], [256, 60, 110])
    + hand('knobs, arm, platter', [70, 408, 130], [22, 324, 100])
    + box(`<div style="display:flex;justify-content:space-between">${[['rug', 'Rug'], ['gray', 'Gray'], ['metal', 'Metal'], ['velvet', 'Velvet']].map(([k, n]) => `<div style="width:22%;text-align:center"><img src="/art/vin-${k}.webp" alt="${n} material"><p class="hand s" style="margin-top:6px">${n}</p></div>`).join('')}</div>`, [70, 582, 420], [26, 494, 338]) },
  { id: 'vin-c', html: full('vin-front', 'Final render: navy record player on a red patterned rug')
    + box('<p class="hand">final render</p>', [388, 640, 134, -2], [236, 600, 134, -2], 'slip') },
  { id: 'vin-d', html: art('vin-hero', 'Render of the record player in window light', [32, 44, 496, -1], [16, 34, 358, -1], 'print tape')
    + art('vin-plan', 'Render from above on the rug', [40, 396, 270, 1.5], [22, 292, 218, 1.5], 'print tape powder') + art('vin-detail', 'Render detail of the quilted side', [318, 448, 210, -2.5], [186, 442, 178, -2.5], 'print tape lime')
    + hand('soft window light, like late afternoon', [60, 602, 220], [26, 472, 140]) },

  /* the last pages ------------------------------------------------------- */
  { id: 'about', html: mark([42, 56, 150], [28, 44, 128])
    + box('<p class="kf" style="font-size:34px;font-weight:700;line-height:1.1">Zainab Alsalatna</p><p class="ar" style="font-size:27px;font-weight:600;text-align:left">زينب السلاطنة</p>', [40, 178, 420], [26, 146, 340])
    + box('<p style="font-size:17px">Branding, packaging, stickers, typefaces and 3D, in Arabic and English, most of it rooted in Bahrain.</p>', [40, 278, 330], [26, 236, 330])
    + rule('h', [40, 372, 480], [26, 322, 338], 'thin')
    + box(`<h3>Works in</h3><div class="apps" style="flex-wrap:wrap;gap:10px 18px;margin-top:8px">${[['ai', 'Illustrator'], ['ps', 'Photoshop'], ['glyphs', 'Glyphs'], ['blender', 'Blender']].map(([k, n]) => `<span style="display:flex;gap:7px;align-items:center"><img src="/art/app-${k}.webp" alt="">${n}</span>`).join('')}</div>`, [40, 390, 300], [26, 338, 270])
    + box(`<h3>In this book</h3><p class="small">3 identities, 3 packs, 2 sticker collections, 1 typeface and 1 record player.</p>`, [40, 500, 250], [26, 446, 200])
    + deco('stamp-united', [366, 400, 150, 5], [246, 420, 118, 5], 'cut') + deco('raw-cup', [300, 560, 62, -8], [180, 548, 50, -8], 'cut') },
  { id: 'contact', html: corner + deco('coffee-stain', [330, -60, 270, 0], [236, -50, 210, 0], 'stain')
    + box('<h2 style="font-size:92px">Say hello</h2>', [42, 118, 420], [28, 104, 330]) + dood('under', [46, 206, 250], [30, 186, 220])
    + box(`<a class="mail" href="mailto:${CONTACT.email}">${CONTACT.email}</a>`, [42, 252, 400], [28, 226, 340])
    + box(`<p class="small">Look for the credit <strong class="kf">${CONTACT.credit}</strong> on the work.</p>`, [42, 326, 340], [28, 296, 320])
    + box(`<a href="#contents"><div class="sticky">back to the first page</div></a>`, [72, 428, 168, -4], [30, 384, 146, -4]) + box(`<a href="#top"><div class="sticky" style="background:linear-gradient(168deg,#f9d0dc,#f3b9cb)">up through the clouds again</div></a>`, [296, 450, 168, 3], [204, 408, 146, 3])
    + hand('thank you for looking through my sketchbook', [42, 660, 400], [28, 600, 330]) },
]

const LABEL: Record<string, string> = { end: 'Inside cover', contents: 'Contents' }
const chapterOf = (id: string) => (id === 'about' || id === 'contact' ? 'me' : CHAPTERS.some((c) => id.startsWith(c.id + '-')) ? id.split('-')[0] : 'front')
export const PAGES: Page[] = pages.map((p) => { const c = chapterOf(p.id); return { ...p, chapter: c, label: LABEL[p.id] ?? CHAPTERS.find((k) => k.id === c)!.title } })
export const pagesFor = (set: 'wide' | 'tall') => PAGES.filter((p) => !p.only || p.only === set)

/** Markup for one page, exactly as it is printed into the book. `root` is where /art lives. */
export function pageHTML(p: Page, set: 'wide' | 'tall', root = '/') {
  const list = pagesFor(set), i = list.indexOf(p), left = set === 'wide' && i % 2 === 0
  const bare = ['end', 'fr-c', 'vin-c', 'whj-d', 'lp-d', 'hw-d', 'whj-b'].includes(p.id)
  return `<section class="page ${set}" id="${set}-${p.id}" aria-label="${p.label}">${p.html.replace(/(["(])\/art\//g, `$1${root}art/`)}${bare ? '' : `<span class="folio ${left ? 'L' : 'R'}" aria-hidden="true">${set === 'wide' ? i : i + 1}</span>`}</section>`
}
