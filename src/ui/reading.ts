import { CHAPTERS, pageHTML, PAGES } from '../content/pages'
import type { Shell } from './shell'

/** The same pages as one ordinary scrolling document. Also what visitors get when WebGL is missing. */
export function reading(ui: Shell, canReturn: boolean) {
  const el = ui.reading, root = new URL('.', document.baseURI).href
  let set = ''
  const build = () => {
    const w = document.documentElement.clientWidth, s = w < 640 ? 'tall' : 'wide', two = w >= 1000
    const unit = s === 'tall' ? 390 : 560, zoom = two ? Math.min(1.12, (w - 72) / 1140) : Math.min(1.25, (w - 16) / unit)
    el.style.setProperty('--zoom', zoom.toFixed(3)); el.classList.toggle('two', two)
    if (s === set) return; set = s
    el.innerHTML = `<header><h1>Zainab Alsalatna</h1><p>Branding, packaging, stickers, type design and 3D from Bahrain</p>${canReturn ? '<a class="btn" href="#contents">Open the sketchbook instead</a>' : ''}</header>`
      + PAGES.filter((p) => !p.only).map((p) => { const c = CHAPTERS.find((x) => x.page === p.id); return `<div class="sheet${c || p.id === 'contents' ? ' starts' : ''}" data-id="${p.id}" tabindex="-1">${pageHTML(p, s, root).replace(/<img /g, '<img loading="lazy" decoding="async" ')}</div>` }).join('')
  }
  return {
    on: false,
    open(id?: string) { this.on = true; el.hidden = false; document.documentElement.classList.add('is-reading'); build(); this.goto(id ?? 'contents', !id) },
    close() { this.on = false; el.hidden = true; document.documentElement.classList.remove('is-reading') },
    goto(id: string, top = false) { const t = el.querySelector<HTMLElement>(`[data-id="${id}"]`); if (top || !t) scrollTo(0, 0); else { t.scrollIntoView({ block: 'start' }); t.focus({ preventScroll: true }) } },
    resize: build,
  }
}
