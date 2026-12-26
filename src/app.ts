import { CHAPTERS, PAGES, pagesFor, type Page } from './content/pages'
import { fetchDesk } from './desk-files'
import { clamp, Journey, range, STAGE } from './journey'
import type { Stage } from './stage/stage'
import { dialogs } from './ui/dialogs'
import { Pace } from './pace'
import { Hits } from './ui/hits'
import { pager } from './ui/pager'
import { reading } from './ui/reading'
import { shell } from './ui/shell'
import { measure, type Layout } from './view'

const hasWebGL = () => 'WebGL2RenderingContext' in window // a blocked GPU is caught when the scene is created

export async function start() {
  history.scrollRestoration = 'manual'
  const ui = shell(), root = document.documentElement, webgl = hasWebGL()
  const read = reading(ui, webgl), boxes = dialogs(ui), hits = new Hits(ui, boxes.artwork)
  ui.reading.addEventListener('click', (e) => { const z = (e.target as HTMLElement).closest<HTMLElement>('[data-zoom]'); if (z) boxes.artwork(z.dataset.zoom!, z.querySelector('img')?.alt ?? '') })
  const j = new Journey(ui.track), motion = matchMedia('(prefers-reduced-motion: reduce)')
  let stage: Stage | null = null, layout: Layout = measure(), list: Page[] = [], steps = 1

  /* ---- where things are ---- */
  const single = () => layout.view.fmt.single
  const stepOf = (id: string) => { const i = list.findIndex((p) => p.id === id); return i < 0 ? -1 : single() ? i : i >> 1 }
  const pagesAt = (s: number) => (single() ? [list[s]] : [list[2 * s], list[2 * s + 1]])
  const isOpen = () => j.open > 0.5
  const pages = pager(ui)

  function turn(d: number) {
    if (!isOpen()) { if (d > 0) j.unfold(); return }
    j.goTo(j.currentPage + d)
  }

  /** every link in the interface and in the book comes through here */
  function visit(id: string) {
    if (id === 'read') { read.open(pagesAt(j.currentPage)?.at(-1) && isOpen() ? pagesAt(j.currentPage).at(-1)!.id : undefined); return }
    if (read.on && webgl && id === 'contents') read.close()
    if (read.on) { read.goto(id, id === 'top'); return }
    if (id === 'top') { scrollTo({ top: 0, behavior: 'instant' }); return }
    const s = stepOf(id); if (s >= 0) j.goTo(s)
  }
  document.addEventListener('click', (e) => {
    const a = (e.target as HTMLElement).closest?.('a[href^="#"]') as HTMLAnchorElement | null; if (!a || e.metaKey || e.ctrlKey) return
    e.preventDefault(); if (swiped) return
    const id = a.getAttribute('href')!.slice(1); history.pushState(null, '', id === 'top' ? '#' : `#${id}`); visit(id)
  })
  addEventListener('popstate', () => { const id = location.hash.slice(1); if (read.on && id !== 'read') read.close(); visit(id || 'top') })

  /* ---- size and composition ---- */
  let wait = 0
  function relayout(first = false) {
    if (!first && !j.resting) { clearTimeout(wait); wait = window.setTimeout(relayout, 120); return } // never move the page under a moving finger
    const screen = layout.screen, before = layout.view.fmt, was = first ? null : isOpen() ? pagesAt(j.currentPage).at(-1)!.id : null, u = j.u
    layout = measure(); root.dataset.mode = layout.mode
    if (read.on) read.resize()
    const { fmt } = layout.view, changed = first || before.set !== fmt.set || before.single !== fmt.single
    if (changed) { list = pagesFor(fmt.set).filter((p) => !fmt.single || !p.only); steps = single() ? list.length : list.length / 2; pages.layout() }
    j.layout(layout.screen, steps, layout.step)
    if (stage) {
      if (changed) stage.setBook(fmt, list.map((p) => p.id), CHAPTERS.map((c) => ({ label: c.tab, color: c.color, ink: c.ink, page: list.findIndex((p) => p.id === c.page) })))
      stage.resize(layout.view, dpr())
    }
    if (!first && !read.on && (changed || screen !== layout.screen)) { if (was) j.goTo(stepOf(was)); else scrollTo({ top: u * layout.screen, behavior: 'instant' }) }
  }
  let sharp = false // the open book has its own setting, so turning a page never resizes the picture
  let bookQuality = 1 // found once, before the book is seen; the picture never changes size while a page turns
  const dpr = () => { const { w, h } = layout.view; return Math.max(1, Math.min(devicePixelRatio, 2, Math.sqrt(6.2e6 / (w * h))) * (sharp ? bookQuality : 1)) }
  const sharpen = (on: boolean) => { if (on === sharp) return; const a = dpr(); sharp = on; if (stage && dpr() !== a) redraw() }

  /* ---- hands: swipe, tap, keys, pointer ---- */
  let down: { x: number; y: number; t: number } | null = null, swiped = false
  addEventListener('pointerdown', (e) => { down = e.isPrimary && !document.querySelector('dialog[open]') && !read.on ? { x: e.clientX, y: e.clientY, t: e.timeStamp } : null; swiped = false }, { passive: true })
  addEventListener('pointerup', (e) => {
    if (!down || (e.pointerType === 'touch' && grip?.own)) { down = null; return }
    const dx = e.clientX - down.x, dy = e.clientY - down.y; down = null
    if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.6) { swiped = true; turn(dx < 0 ? 1 : -1); setTimeout(() => (swiped = false), 60) }
  })
  /* touch: outside the book the page scrolls as usual; in the open book the finger holds the paper */
  let grip: { x: number; y: number; own: boolean; side: boolean; trail: [t: number, d: number][] } | null = null, turned = false
  /** a finger (or two on a trackpad) pulls the leaf sideways: its edge goes where the hand goes */
  const pull = (x0: number, y0: number, x: number, y: number) => {
    const { w, bottom, top, h, fmt, pageScale } = layout.view, pw = fmt.w * pageScale, ph = fmt.h * pageScale, spine = fmt.single ? (w - pw) / 2 : w / 2, d = (x0 - x) / pw
    const from = Math.abs(x0 - spine) / pw, now = (x - spine) / pw, row = clamp((y0 - top - (h - top - bottom - ph) / 2) / ph)
    // onward the leaf leaves from its edge; back, on a single page, it comes in from the left to meet the finger
    const over = d > 0 || !fmt.single ? (Math.abs(d) / Math.max(from, 0.4)) / 2 : (clamp((1 + now) / 2, 0, 0.98)) * clamp(-d / 0.22)
    turned = true; j.drag((x0 - x) / w, performance.now(), { over, at: row > 0.62 ? 1 : row < 0.2 ? 0 : row, drift: clamp((y - y0) / ph, -0.45, 0.45) })
  }
  const zoomed = () => (visualViewport?.scale ?? 1) > 1.01
  addEventListener('touchstart', (e) => {
    if (grip?.own) j.drop(0, performance.now()) // a second finger, or a lift the phone never reported
    j.touch(); grip = null
    if (e.touches.length > 1 || !stage || read.on || zoomed() || document.querySelector('dialog[open]')) return
    grip = { x: e.touches[0].clientX, y: e.touches[0].clientY, own: false, side: false, trail: [] }
  }, { passive: true })
  addEventListener('touchmove', (e) => {
    if (!grip || e.touches.length > 1 || (!grip.own && (!j.inBook || !e.cancelable))) return
    if (e.cancelable) e.preventDefault()
    const { clientX: x, clientY: y } = e.touches[0], dx = grip.x - x, dy = grip.y - y
    if (!grip.own) { if (Math.hypot(dx, dy) < 7) return; grip.own = true; grip.side = Math.abs(dx) > Math.abs(dy); grip.x = x; grip.y = y; grip.trail = [[e.timeStamp, 0]]; if (grip.side) pull(x + Math.sign(dx) * 0.01, y, x, y); else j.drag(1e-4 * Math.sign(dy), performance.now()); return }
    const d = (grip.side ? dx / layout.view.w : dy / layout.screen); grip.trail.push([e.timeStamp, d]); if (grip.trail.length > 6) grip.trail.shift()
    if (grip.side) pull(grip.x, grip.y, x, y); else j.drag(d, performance.now())
  }, { passive: false })
  const lift = (e: TouchEvent) => {
    if (e.touches.length) return
    if (!grip?.own) { j.release(performance.now()); return }
    const now = e.timeStamp, tr = grip.trail, b = tr[tr.length - 1], a = tr.find(([t], i) => b[0] - t < 90 || i === tr.length - 2) ?? b
    j.drop(e.type === 'touchend' && b[0] > a[0] && now - b[0] < 90 ? (b[1] - a[1]) / Math.max(0.012, (b[0] - a[0]) / 1000) : 0, performance.now())
    swiped = true; setTimeout(() => { swiped = false }, 60); setTimeout(() => { grip = null }, 0)
  }
  addEventListener('touchend', lift, { passive: true }); addEventListener('touchcancel', lift, { passive: true })
  addEventListener('keydown', () => j.free())
  // two fingers sideways on a trackpad take the leaf along in the same way; one swipe, one page
  let slide = 0, slideTimer = 0, slideOff = 0, pace: [t: number, d: number][] = []
  addEventListener('wheel', (e) => {
    j.free(); const now = performance.now()
    if (!stage || read.on || e.ctrlKey || !j.inBook || document.querySelector('dialog[open]')) return
    if (!slideTimer && Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return
    e.preventDefault(); if (now < slideOff) { slideOff = now + 160; return } // the tail of a swipe that has already let go
    const { w } = layout.view; slide += clamp(e.deltaX, -90, 90); pace.push([now, slide / w]); if (pace.length > 6) pace.shift()
    const x0 = slide > 0 ? w * 0.86 : w * 0.14; pull(x0, layout.view.h * 0.7, x0 - slide, layout.view.h * 0.7)
    clearTimeout(slideTimer); slideTimer = window.setTimeout(() => {
      const a = pace[0], b = pace[pace.length - 1]; j.drop(b[0] > a[0] ? (b[1] - a[1]) / ((b[0] - a[0]) / 1000) : Math.sign(slide), performance.now())
      slide = 0; slideTimer = 0; pace = []; slideOff = performance.now() + 160
    }, 90)
  }, { passive: false })
  addEventListener('click', (e) => { if (swiped) { e.preventDefault(); e.stopPropagation() } }, true)
  ui.canvas.addEventListener('click', (e) => {
    if (!stage || swiped) return
    const tab = j.open > 0.98 ? stage.pickTab(e.clientX, e.clientY) : null
    if (tab !== null) { j.goTo(single() ? tab : tab >> 1); return }
    if (!stage.pickBook(e.clientX, e.clientY)) return
    if (!isOpen()) { if (j.cam > STAGE.arrive - 0.6) j.unfold(); return } // tap the cover to open it
    turn(e.clientX > layout.view.w / 2 ? 1 : -1) // tap the paper to turn it
  })
  addEventListener('keydown', (e) => {
    if (read.on || e.altKey || e.metaKey || e.ctrlKey || document.querySelector('dialog[open]')) return
    if (e.key === 'ArrowRight') turn(1); else if (e.key === 'ArrowLeft') turn(-1)
  })
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 }
  if (matchMedia('(pointer: fine)').matches) addEventListener('pointermove', (e) => {
    mouse.tx = (e.clientX / innerWidth) * 2 - 1; mouse.ty = (e.clientY / innerHeight) * 2 - 1
    if (stage && e.target === ui.canvas) ui.canvas.style.cursor = j.open > 0.98 ? (stage.pickTab(e.clientX, e.clientY) !== null || stage.pickBook(e.clientX, e.clientY) ? 'pointer' : '') : j.cam > STAGE.arrive - 0.6 && stage.pickBook(e.clientX, e.clientY) ? 'pointer' : ''
  }, { passive: true })

  /* ---- one loop; it only draws when something on the desk has changed ---- */
  const skyPace = new Pace(() => stage!.clouds.ease(), () => stage!.clouds.unease())
  const redraw = () => { stage!.resize(layout.view, dpr()); stage!.render(j, performance.now() / 1000, mouse) } // resizing empties the canvas: fill it again at once
  let lost = false, last = 0, unpacked = 0, hashed = '', shownIntro = -1, shownHint = ''
  let told = 0
  const coarse = matchMedia('(pointer: coarse)').matches
  function interfaceFor() {
    const sky = j.reduced ? (j.cam < 0.5 ? 1 : 0) : 1 - range(j.cam, 0.12, 0.62)
    if (sky !== shownIntro) { shownIntro = sky; ui.intro.style.opacity = String(sky); ui.intro.style.translate = `0 ${(1 - sky) * -40}px`; ui.intro.inert = sky < 0.5; ui.intro.style.visibility = sky ? '' : 'hidden' }
    const open = j.open > 0.6
    if (ui.pager.hidden === open) { ui.pager.hidden = !open; ui.book.hidden = !open }
    const hint = j.open < 0.02 && j.write > 0.99 && j.cam > STAGE.approach - 0.1 ? 'cover' : !turned && coarse && j.inBook && j.open === 1 && j.page < 0.02 && !document.querySelector('dialog[open]') ? 'turn' : ''
    if (j.open > 0.9 && j.page > 0.5) turned = true
    if (hint === 'turn' && !told) told = window.setTimeout(() => { turned = true; if (stage) stage.dirty = true }, 5000) // said once, then out of the way
    if (hint !== shownHint) { shownHint = hint; if (hint) ui.hint.textContent = hint === 'turn' ? 'swipe left to turn the page' : coarse ? 'swipe, or tap the cover to open it' : 'scroll, or click the cover to open it'; if (hint) ui.hint.classList.toggle('low', hint === 'turn'); ui.hint.classList.toggle('on', !!hint) }
    if (!open) { hits.hide(); if (hashed) { hashed = ''; history.replaceState(null, '', location.pathname + location.search) } return }
    const s = j.currentPage, shown = pagesAt(s), still = Math.abs(j.page - s) < 0.002 && j.open > 0.995 && j.cam > STAGE.open - 0.01
    pages.update(list, shown, steps)
    if (still && stage) {
      hits.show(layout.view.fmt.set, shown.map((page, i) => ({ page, rect: stage!.pageRect(!single() && i === 0 ? 'left' : 'right') })))
      const id = shown.at(-1)!.id
      if (hashed !== id) { hashed = id; history.replaceState(null, '', `#${id}`); boxes.mark(CHAPTERS.find((c) => c.id === shown.at(-1)!.chapter)?.page ?? '') }
    } else hits.hide()
  }
  function frame(now: number) {
    requestAnimationFrame(frame)
    const gap = now - last, dt = clamp(gap / 1000, 0, 0.05); last = now
    if (read.on || !stage || lost) return
    const moving = j.tick(dt, now), swayed = Math.abs(mouse.tx - mouse.x) > 0.002 && j.cam < STAGE.approach && !j.reduced
    if (swayed) mouse.x += (mouse.tx - mouse.x) * Math.min(1, dt * 4)
    // pictures of coming pages are unpacked while nothing moves: at once in the resting book, now and then before it
    if (!j.held && j.ready === 2 && (isOpen() ? !moving : j.resting && now - unpacked > 220)) { unpacked = now; stage.book.settle() }
    if (!(moving || swayed || stage.ambient(j) || stage.penMoving || stage.dirty)) return
    sharpen(j.open > 0.97)
    stage.render(j, now / 1000, mouse); interfaceFor()
    // a device that cannot keep up gets fewer pixels, never a stutter
    if (j.ready === 2 && j.cam < 2.4) skyPace.frame(gap); else skyPace.pause()
  }

  /* ---- begin ---- */
  j.reduced = motion.matches; motion.addEventListener('change', () => { j.reduced = motion.matches; if (stage) stage.dirty = true })
  relayout(true)
  let timer = 0, size = ''
  const onSize = () => { const l = measure(), k = `${l.view.w}x${l.view.h}x${l.screen}`; if (k === size) return; size = k; clearTimeout(timer); timer = window.setTimeout(relayout, 90) }
  onSize(); clearTimeout(timer); addEventListener('resize', onSize)
  const want = location.hash.slice(1)
  if (!webgl || want === 'read') { read.open(); root.classList.add('ready'); if (!webgl) { if (want) read.goto(want); return } }

  // let the still sky and the name reach the screen before the heavy work begins
  await new Promise<void>((go) => { const t = setTimeout(go, 400); requestAnimationFrame(() => requestAnimationFrame(() => { clearTimeout(t); setTimeout(go, 0) })) })
  const fonts = ['600 50px "Kufam Variable"', '400 24px Hand'].map((f) => document.fonts.load(f, 'Aa'))
  const [{ Stage: S }] = await Promise.all([import('./stage/stage').then((m) => { fetchDesk(); return m }), Promise.race([Promise.all(fonts), new Promise((r) => setTimeout(r, 2500))])])
  const phone = Math.min(screen.width, screen.height, layout.view.w) < 600, small = phone || matchMedia('(pointer: coarse)').matches
  const build = () => { stage = new S(ui.canvas, small, phone ? 130_000 : small ? 240_000 : 520_000); relayout(true) }
  try { build() } catch (err) { console.warn('3D is unavailable, showing the reading view', err); read.open(want || undefined); root.classList.add('ready'); return }
  // phones may take the graphics memory back, usually while the page is in the background: draw everything again
  let losses = 0, giveUp = 0
  ui.canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault(); lost = true; clearTimeout(giveUp)
    const plain = () => { read.open(isOpen() ? pagesAt(j.currentPage).at(-1)!.id : undefined) }
    if (++losses > 3) plain(); else giveUp = window.setTimeout(() => { if (document.visibilityState === 'visible') plain() }, 6000)
  })
  ui.canvas.addEventListener('webglcontextrestored', async () => {
    clearTimeout(giveUp); stage!.renderer.dispose()
    try { build(); await stage!.prepareSky(j); await stage!.prepareDesk(); lost = false } catch { read.open() }
  })
  const ready = async () => { await stage!.prepareDesk(); bookQuality = stage!.rehearse(j) }
  await stage!.prepareSky(j)
  if (want && !read.on && PAGES.some((p) => p.id === want)) { j.goTo(stepOf(want)); hashed = want }
  const direct = j.open > 0 || !!hashed
  if (direct) await ready()
  j.begin(direct ? 2 : 1); requestAnimationFrame((t) => { last = t; frame(t); root.classList.add('ready') })
  if (!direct) { await new Promise((r) => setTimeout(r, 60)); await ready(); j.begin(2) }
  if (import.meta.env.DEV) Object.assign(window, { __z: { j, st: stage } })
}
