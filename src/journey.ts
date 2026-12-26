/**
 * One scroll position drives the whole journey. Scroll is measured in "screens"; each stage
 * owns a range of screens. Nothing else in the app listens to scroll.
 */
export const STAGE = { clouds: 2.7, arrive: 3.9, approach: 4.7, write: 5.9, open: 6.9 } as const

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const smooth = (t: number) => { t = clamp(t); return t * t * (3 - 2 * t) }
export const range = (v: number, a: number, b: number) => clamp((v - a) / (b - a))

export interface PageStep { /** screens per page */ unit: number; /** screens spent turning */ turn: number; /** the page is taller than the screen and glides */ glide?: boolean }

export class Journey {
  /** px height of one "screen"; held stable so mobile URL bars don't shift the story */
  screen = 800
  u = 0
  /** damped channels the scene reads */
  cam = 0; write = 0; open = 0; page = 0; pan = 0
  steps = 1
  step: PageStep = { unit: 0.8, turn: 0.42 }
  reduced = false
  private lastScroll = 0
  private jumpTo: number | null = null

  constructor(private track: HTMLElement) {}

  layout(screen: number, steps: number, step: PageStep) {
    this.screen = screen; this.steps = steps; this.step = step
    this.limit = Math.min(this.limit, this.endOf(steps - 1)); this.stretch(Math.max(this.limit, this.reach()))
  }

  /**
   * The page is only ever as long as the visitor may travel for now, so a hard flick ends at the next
   * landing instead of racing through the book: first the sky, then the cover, then a few pages at a time.
   */
  private limit = 0
  private stretch(to: number) { this.limit = to; for (const h of ['vh', 'lvh']) this.track.style.height = `calc(100${h} + ${Math.round(to * this.screen)}px)` }
  /** 0 nothing is drawn yet, 1 the sky is ready, 2 the desk is ready too */
  ready: 0 | 1 | 2 = 0
  begin(to: 1 | 2) { this.ready = to; this.extend(true) }
  private endOf(i: number) { const { unit, turn, glide } = this.step; return STAGE.open + i * unit + (i >= this.steps - 1 ? unit * 0.6 : (unit - turn) * (glide ? 0.95 : 0.5)) }
  private reach() {
    if (this.ready < 2) return this.ready ? 1.3 : 0
    return this.open < 0.95 ? STAGE.open + 0.02 : this.endOf(Math.min(Math.round(this.page) + 3, this.steps - 1))
  }
  private extend(idle: boolean) {
    const to = this.reach(), over = window.scrollY - this.limit * this.screen > 1
    if (Math.abs(to - this.limit) < 1e-3) return
    if (to < this.limit) { if (idle && !this.held && this.u < to - 0.5) this.stretch(to); return }
    // while a flick is still gliding the end stays where it was: one flick, a few pages at most
    if (this.open >= 0.95 && this.limit > STAGE.open + 0.1 && this.page !== this.goal && (!idle || this.held)) return
    if (over) { // a sliding address bar leaves a little slack at the end; take it up before going on
      if (!idle || this.held) return
      window.scrollTo({ top: Math.floor(this.limit * this.screen), behavior: 'instant' })
    }
    this.stretch(to)
  }

  /** scroll offset (px) at which page `i` lies open and still */
  offsetOf(i: number) { return Math.round((STAGE.open + i * this.step.unit + 0.02) * this.screen) }

  readScroll(now: number) {
    const u = clamp(window.scrollY / this.screen, 0, this.limit), d = u - this.u
    if (Math.abs(d) > 1e-4) this.lastScroll = now
    this.u = u
    // a trembling finger or a settling flick is not a change of mind: turning back takes a clear move
    if ((u - this.furthest) * this.dir > 0) this.furthest = u
    else if (Math.abs(u - this.furthest) > 0.014) { this.dir = -this.dir; this.furthest = u }
  }
  private furthest = 0
  private lineUp(to: number) { window.scrollTo({ top: Math.round(to * this.screen), behavior: 'instant' }); this.u = this.furthest = clamp(window.scrollY / this.screen, 0, this.limit) }
  /** the finger has just left the glass; a flick may still be on its way */
  release(now: number) { this.held = false; this.lastScroll = now }
  get resting() { return !this.held && performance.now() - this.lastScroll > 160 }

  /** which way the visitor last moved: 1 onward, -1 back */
  private dir = 1
  private goal = 0
  private cover = 0
  private speed = 0
  /** a finger is on the glass: never move the scroll position under it */
  held = false

  /**
   * Where the pages want to be. While the visitor scrolls, the leaf follows; it never moves against
   * their direction. When they stop, whatever they started finishes the way it was going.
   */
  private pageTarget(idle: boolean) {
    const raw = Math.max(0, (this.u - STAGE.open) / this.step.unit), i = Math.min(Math.floor(raw), this.steps - 1)
    const f = (raw - i) * this.step.unit, rest = this.step.unit - this.step.turn
    const t = i >= this.steps - 1 ? 0 : clamp((f - rest) / this.step.turn), at = i + smooth(t)
    if (idle) this.goal = this.dir > 0 ? (t > 0.03 ? i + 1 : i) : t < 0.97 ? i : i + 1
    else this.goal = this.dir > 0 ? Math.max(this.goal, at) : Math.min(this.goal, at)
    this.panTarget = this.goal > i + 0.5 ? 0 : clamp(f / Math.max(rest * 0.92, 0.01)) * (1 - smooth(t))
    return this.goal
  }

  /** the cover follows the same rule: it is never left standing half open */
  private coverTarget(idle: boolean) {
    const u = Math.min(this.u, STAGE.open)
    if (u <= STAGE.write || u >= STAGE.open) this.cover = u
    else if (idle) this.cover = (this.dir > 0 ? u > STAGE.write + 0.08 : u > STAGE.open - 0.3) ? STAGE.open : STAGE.write // closing the book takes a deliberate scroll
    else this.cover = this.dir > 0 ? Math.max(u, this.cover) : Math.min(u, this.cover)
    return this.cover
  }

  /** once everything lies still, quietly line the scroll position up with it so the next nudge responds at once */
  private realign(now: number) {
    if (this.held || now - this.lastScroll < 320) return
    let to = -1
    if (this.u > STAGE.write && this.u < STAGE.open) {
      if (this.cam === this.cover && this.write === 1) to = this.cover === STAGE.open ? STAGE.open + 0.02 : STAGE.write - 0.04
    } else if (this.u >= STAGE.open && this.page === this.goal) {
      const rest = this.step.unit - this.step.turn, f = this.u - STAGE.open - this.goal * this.step.unit
      if (f < 0 || f > rest) to = STAGE.open + this.goal * this.step.unit + (this.step.glide ? (f < 0 ? 0.02 : rest * 0.95) : rest * 0.5)
    }
    if (to < 0) return
    this.lineUp(to)
  }
  private panTarget = 0

  get currentPage() { return clamp(Math.round(this.page), 0, this.steps - 1) }

  /** Jump to a page: far jumps skip ahead and only the last leaf turns, so nobody waits. */
  goTo(i: number) {
    i = clamp(i, 0, this.steps - 1)
    if (Math.abs(i - this.page) > 1.5 || this.open < 0.9) this.jumpTo = i
    this.goal = i
    this.stretch(Math.max(this.limit, this.endOf(Math.min(i + 3, this.steps - 1))))
    this.lineUp(this.offsetOf(i) / this.screen)
  }

  /** with reduced motion the camera never travels: it cuts between four still views */
  private station() {
    return this.u < 1.3 ? 0 : this.u < STAGE.approach - 0.5 ? STAGE.arrive : this.u < STAGE.write + 0.4 ? STAGE.write : STAGE.open
  }

  /** advance damped channels; returns true while anything is still moving */
  tick(dt: number, now: number): boolean {
    this.readScroll(now)
    const before = [this.cam, this.write, this.open, this.page, this.pan]
    const k = (tau: number) => (this.reduced ? 1 : 1 - Math.exp(-dt / tau))
    const chase = (v: number, to: number, tau: number, maxRate: number) => {
      const d = (to - v) * k(tau)
      const m = this.reduced ? Infinity : maxRate * dt
      const n = v + clamp(d, -m, m)
      return Math.abs(to - n) < 0.0004 ? to : n
    }
    const idle = now - this.lastScroll > 140, cover = this.coverTarget(idle)
    const uT = this.reduced ? this.station() : cover
    // a long flick travels quickly but never hurtles, a gentle scroll stays gentle
    this.cam = chase(this.cam, uT, 0.16, clamp(Math.abs(uT - this.cam) * 1.7, 1.4, 2.8))

    // the title writes itself at a hand's pace; scrolling well past hurries it along
    if (this.cam < 1.6) this.write = 0
    const wT = this.u > STAGE.approach - 0.12 ? 1 : 0
    if (this.reduced || this.jumpTo !== null) this.write = Math.max(this.write, wT)
    else if (wT > this.write && this.cam > STAGE.approach - 0.5)
      this.write = Math.min(wT, this.write + dt / (this.u > STAGE.open ? 1.5 : this.u > STAGE.write ? 2.4 : 4.2))

    const oT = this.reduced ? (uT >= STAGE.open ? 1 : 0) : range(cover, STAGE.write, STAGE.open - 0.08)
    const mayOpen = this.write > 0.985 || oT < this.open
    if (mayOpen) this.open = chase(this.open, oT, 0.12, 1.15)

    const pT = this.pageTarget(idle)
    if (this.jumpTo !== null) {
      const j = this.jumpTo
      this.cam = STAGE.open; this.write = 1; this.open = 1
      this.page = this.page < j ? Math.max(this.page, j - 0.999) : Math.min(this.page, j + 0.999)
      if (this.reduced) this.page = j
      this.speed = 0
      this.jumpTo = null
    }
    if (this.open > 0.93 || pT < this.page) {
      const gap = Math.abs(pT - this.page)
      if (gap > 6) { this.page = pT + Math.sign(this.page - pT) * 2; this.speed = 0 }
      // a critically damped spring: starts gently, never overshoots, carries its speed between scroll steps
      const w = 8 + Math.max(0, gap - 1.2) * 4, d = this.page - pT, m = (this.speed + w * d) * dt, e = Math.exp(-w * dt)
      this.speed = (this.speed - w * m) * e; this.page = pT + (d + m) * e
      if (this.reduced) { this.page = Math.round(pT); this.speed = 0 } else if (Math.abs(this.page - pT) < 0.0008 && Math.abs(this.speed) < 0.02) { this.page = pT; this.speed = 0 }
    }
    this.pan = chase(this.pan, this.panTarget, 0.14, 4)
    this.realign(now); this.extend(idle)
    const after = [this.cam, this.write, this.open, this.page, this.pan]
    return after.some((v, i) => Math.abs(v - before[i]) > 1e-5) || now - this.lastScroll < 520
  }
}
