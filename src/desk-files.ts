/** Pictures lying on the desk. They are fetched while the sky is still being prepared, so the desk is
    complete when the clouds open. Keep in step with the files that src/stage loads. */
const FILES = ['tex/wood', 'tex/cloth', 'tex/cup-wrap',
  ...['vin-halftone', 'coffee-stain', 'lp-sk-pages', 'ju-gold', 'hw-sheet', 'lp-poster', 'nxt-label', 'whj-fan', 'lp-sk-word', 'zl-tag',
    'stamp-united', 'stamp-future', 'stamp-peace', 'note-a', 'fr-stickers', 'raw-face', 'raw-burger', 'raw-973', 'raw-fries', 'raw-cup', 'raw-made',
    'lp-book-pink', 'ju-phone', 'fr-front'].map((n) => `art/${n}`)]

const held: HTMLImageElement[] = [] // kept so the browser does not drop them before the desk asks
export function fetchDesk() {
  for (const f of FILES) {
    const im = new Image(); im.crossOrigin = 'anonymous'; im.fetchPriority = 'low'
    im.src = new URL(`${f}.webp`, document.baseURI).href; held.push(im)
  }
}
