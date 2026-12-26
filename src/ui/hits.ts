import wide from '../content/hits-wide.json'
import tall from '../content/hits-tall.json'
import { pageHTML, type Page } from '../content/pages'
import type { Shell } from './shell'

interface Hit { x: number; y: number; w: number; h: number; zoom?: string; alt?: string; href?: string }
interface Rect { x: number; y: number; w: number; h: number }
const HITS = { wide, tall } as unknown as Record<'wide' | 'tall', Record<string, Hit[]>>

/** Real links and buttons laid exactly over the printed pages, plus the page text for screen readers. */
export class Hits {
  private shown = ''
  constructor(private ui: Shell, private onZoom: (name: string, alt: string) => void) {}

  show(set: 'wide' | 'tall', pages: { page: Page; rect: Rect }[]) {
    const key = set + pages.map((p) => p.page.id).join()
    if (key !== this.shown) {
      this.shown = key
      this.ui.hits.replaceChildren(...pages.map(({ page }) => {
        const box = document.createElement('div')
        for (const h of HITS[set][page.id] ?? []) {
          const el = document.createElement(h.zoom ? 'button' : 'a')
          el.style.cssText = `left:${h.x * 100}%;top:${h.y * 100}%;width:${h.w * 100}%;height:${h.h * 100}%`
          if (h.zoom) { (el as HTMLButtonElement).type = 'button'; el.setAttribute('aria-label', `See larger: ${h.alt}`); el.onclick = () => this.onZoom(h.zoom!, h.alt!) }
          else { (el as HTMLAnchorElement).href = h.href!; el.setAttribute('aria-label', this.nameOf(page, h.href!)) }
          box.append(el)
        }
        return box
      }))
      // images become their descriptions; links already exist in the layer above
      this.ui.spoken.innerHTML = pages.map(({ page }) => pageHTML(page, set).replace(/<img[^>]*alt="([^"]*)"[^>]*>/g, (_, alt) => (alt ? `<span>Image: ${alt}. </span>` : '')).replace(/<(\/?)a[\s>]/g, (_, c) => (c ? '</span>' : '<span ')).replace(/ (id|style|data-zoom)="[^"]*"/g, '')).join('')
    }
    pages.forEach(({ rect }, i) => { const b = this.ui.hits.children[i] as HTMLElement; b.style.cssText = `left:${rect.x}px;top:${rect.y}px;width:${rect.w}px;height:${rect.h}px` })
    this.ui.hits.classList.add('on')
  }
  hide() { this.ui.hits.classList.remove('on') }

  private nameOf(page: Page, href: string) {
    const d = new DOMParser().parseFromString(page.html, 'text/html').body // inert: a live element would start fetching its pictures
    const a = [...d.querySelectorAll('a')].find((x) => x.getAttribute('href') === href)
    a?.querySelectorAll('[aria-hidden]').forEach((x) => x.remove())
    return [...(a?.children.length ? a.children : [a!])].map((x) => x?.textContent?.trim()).join(', ') || href
  }
}
