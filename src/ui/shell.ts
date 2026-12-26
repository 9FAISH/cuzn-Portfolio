import { CHAPTERS } from '../content/pages'
import { MARK_BOX, MARK_PATH } from '../content/mark'

const icon = (d: string) => `<svg viewBox="0 0 28 28" aria-hidden="true"><path d="${d}"/></svg>`
export const ICON = {
  prev: icon('M23,14 C16,13 10,14 5,14 M11,7 C9,10 7,12 4,14 C7,16 9,18 12,21'),
  next: icon('M5,14 C12,13 18,14 23,14 M17,7 C19,10 21,12 24,14 C21,16 19,18 16,21'),
  close: icon('M6,6 C11,12 17,17 22,22 M22,6 C17,11 11,17 6,22'),
  down: icon('M14,4 C13,11 14,17 14,23 M7,16 C10,18 12,21 14,24 C16,21 18,19 21,17'),
}

/** All interface markup that sits above the scene. */
export function shell() {
  const app = document.getElementById('app')!
  app.innerHTML = `
    <a class="skip" href="#read">Read this portfolio as a simple page</a>
    <canvas id="stage" aria-hidden="true"></canvas>
    <header class="intro" id="intro">
      <h1><span>Zainab Alsalatna</span><span lang="ar" dir="rtl">زينب السلاطنة</span></h1>
      <p>Branding, packaging, stickers, type design and 3D from Bahrain</p>
      <p class="cue">scroll down through the clouds ${ICON.down}</p>
    </header>
    <main id="book" aria-label="Sketchbook" hidden>
      <div id="hits"></div>
      <div id="spoken" class="sr"></div>
    </main>
    <a class="mark" href="#top" aria-label="Back to the clouds"><svg viewBox="${MARK_BOX}" aria-hidden="true"><path d="${MARK_PATH}"/></svg></a>
    <button class="open-contents" type="button" aria-haspopup="dialog">Contents</button>
    <p class="hint" id="hint" aria-hidden="true"></p>
    <nav class="pager" id="pager" aria-label="Pages" hidden>
      <div class="ribbon" aria-hidden="true"></div>
      <button type="button" data-go="-1" aria-label="Previous page">${ICON.prev}</button>
      <p aria-live="polite"><b></b><span></span></p>
      <button type="button" data-go="1" aria-label="Next page">${ICON.next}</button>
    </nav>
    <dialog class="contents" aria-label="Contents">
      <button class="close" type="button" aria-label="Close contents">${ICON.close}</button>
      <h2>Inside</h2>
      <ol>${CHAPTERS.map((c, i) => `<li><a href="#${c.page}" style="--c:${c.color}"><b aria-hidden="true">${i < 9 ? i + 1 : '&amp;'}</b><span>${c.title}</span><em>${c.kind}</em></a></li>`).join('')}</ol>
      <p class="more"><a href="#read">Simple reading view</a><a href="#top">Back to the clouds</a></p>
    </dialog>
    <dialog class="zoom" aria-label="Artwork"><button class="close" type="button" aria-label="Close artwork">${ICON.close}</button><figure><img alt=""><figcaption></figcaption></figure></dialog>
    <div id="reading" hidden></div>
    <div id="track" aria-hidden="true"></div>`
  const $ = <T extends HTMLElement>(s: string) => app.querySelector(s) as T
  return {
    app, canvas: $<HTMLCanvasElement>('#stage'), intro: $('#intro'), book: $('#book'), hits: $('#hits'), spoken: $('#spoken'), hint: $('#hint'),
    pager: $('#pager'), contents: $<HTMLDialogElement>('dialog.contents'), contentsButton: $<HTMLButtonElement>('.open-contents'),
    zoom: $<HTMLDialogElement>('dialog.zoom'), reading: $('#reading'), track: $('#track'),
  }
}
export type Shell = ReturnType<typeof shell>
