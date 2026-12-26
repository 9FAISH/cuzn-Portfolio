import type { Shell } from './shell'

const art = (n: string) => new URL(`art/${n}.webp`, document.baseURI).href

/** Contents sheet and artwork viewer: native dialogs, so focus and Escape behave. */
export function dialogs(ui: Shell) {
  const { contents, zoom } = ui, img = zoom.querySelector('img')!, cap = zoom.querySelector('figcaption')!
  for (const d of [contents, zoom]) {
    d.querySelector<HTMLButtonElement>('.close')!.onclick = () => d.close()
    d.addEventListener('click', (e) => { if (e.target === d || (d === zoom && e.target !== img)) d.close() })
  }
  ui.contentsButton.onclick = () => contents.showModal()
  contents.addEventListener('click', (e) => { if ((e.target as HTMLElement).closest('a')) contents.close() })
  img.onclick = () => zoom.classList.toggle('big')
  return {
    artwork(name: string, alt: string) { zoom.classList.remove('big'); img.removeAttribute('src'); img.src = art(name); img.alt = alt; cap.textContent = alt; zoom.showModal() },
    mark(id: string) { contents.querySelectorAll('a[href]').forEach((a) => (a.getAttribute('href') === `#${id}` ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'))) },
  }
}
