import type { View } from './stage/stage'
import type { BookFormat } from './stage/book'
import type { PageStep } from './journey'

const TALL = { w: 3.2, h: 5.415, set: 'tall' as const, single: true }
const WIDE = { w: 3.5, h: 4.5, set: 'wide' as const, single: false }
const probe = (h: string) => { const e = document.createElement('i'); e.style.cssText = `position:fixed;top:0;visibility:hidden;pointer-events:none;width:0;height:${h}`; document.body.append(e); return e }
let big: HTMLElement, small: HTMLElement

export interface Layout { view: View; step: PageStep; screen: number; mode: 'phone' | 'phone-wide' | 'tablet' | 'spread' }

/**
 * Four compositions, not one scaled down:
 *   phone       one tall page, authored for narrow screens
 *   phone-wide  the same page at reading size; it glides past as you scroll
 *   tablet      one full book page, upright
 *   spread      both pages
 * Heights use the largest/smallest viewport units, so a sliding address bar never moves the story.
 */
export function measure(): Layout {
  big ??= probe('100lvh'); small ??= probe('100svh')
  const w = document.documentElement.clientWidth, h = big.offsetHeight || innerHeight, seen = Math.min(small.offsetHeight || h, h), hidden = h - seen
  const make = (mode: Layout['mode'], fmt: BookFormat, top: number, bottom: number, side: number, scale: number, step: PageStep): Layout =>
    ({ mode, screen: seen, step, view: { w, h, top, bottom: bottom + hidden, side, fmt, pageScale: scale } })
  const aspect = w / seen

  if (seen < 520 && aspect > 1) return make('phone-wide', TALL, 6, 6, 12, Math.min(w * 0.58, 460) / TALL.w, { unit: 1.9, turn: 0.5, glide: true, over: Math.max(0.05, ((Math.min(w * 0.58, 460) / TALL.w) * TALL.h - seen + 12) / seen) })
  if (w < 600 && aspect < 0.8) {
    const top = 54, bottom = 14, fit = (seen - top - bottom) / TALL.h
    // never shrink the page below reading size: if it is taller than the screen it glides
    const scale = Math.min((w - 16) / TALL.w, Math.max(fit, 300 / TALL.w)), over = (scale * TALL.h - (seen - top - bottom)) / seen
    return make('phone', TALL, top, bottom, 8, scale, over > 0.03 ? { unit: 0.8 + over * 1.6, turn: 0.55, glide: true, over } : { unit: 0.74, turn: 0.58 })
  }
  if (aspect < 1.05) { const f = { ...WIDE, single: true }; return make('tablet', f, 62, 34, 40, Math.min((w - 84) / f.w, (seen - 96) / f.h), { unit: 0.64, turn: 0.5 }) }
  const side = w < 1100 ? 44 : 64
  return make('spread', WIDE, 58, 34, side, Math.min((w - side * 2) / (WIDE.w * 2), (seen - 92) / WIDE.h), { unit: 0.62, turn: 0.48 })
}
