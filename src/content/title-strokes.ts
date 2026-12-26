/**
 * "Zainab's Space", written as single-line pen strokes.
 *
 * The letterforms follow Zainab's own typeface, Loopy (the looped a, n, b, e, p and S),
 * redrawn as centre-lines in the order a hand would write them, so the pen can travel the
 * real letter paths. The n's stem is kept short so it can't be misread as an h.
 *
 * Units: 1000/em, baseline y = 0, y grows downwards.
 */
export interface Glyph { adv: number; strokes: string[] }

export const GLYPHS: Record<string, Glyph> = {
  Z: { adv: 560, strokes: ['M35,-690 C170,-712 330,-706 470,-716 C350,-500 170,-240 28,-8 C170,-26 330,-4 505,-22'] },
  a: { adv: 478, strokes: ['M42,-318 C98,-408 206,-424 282,-372 C362,-316 382,-214 350,-122 C318,-30 230,6 148,-2 C58,-10 26,-86 62,-154 C108,-240 262,-268 446,-122'] },
  i: { adv: 190, strokes: ['M78,-384 C70,-250 66,-120 96,-6', 'M74,-540 C84,-552 98,-546 94,-530 C90,-518 74,-524 78,-538'] },
  n: { adv: 470, strokes: ['M66,-428 C112,-330 150,-214 142,-108 C136,-30 104,2 72,-4 C26,-14 22,-94 48,-172 C92,-306 188,-398 276,-382 C376,-362 366,-190 382,-4'] },
  b: { adv: 452, strokes: ['M112,-724 C104,-540 98,-350 106,-196 C114,-62 176,2 264,-4 C362,-10 418,-88 402,-176 C380,-296 210,-344 -6,-330'] },
  "'": { adv: 150, strokes: ['M78,-716 C94,-668 78,-612 40,-572'] },
  s: { adv: 390, strokes: ['M322,-326 C270,-408 118,-416 84,-326 C46,-216 318,-232 320,-112 C322,2 120,26 34,-76'] },
  S: { adv: 560, strokes: ['M440,-588 C414,-704 292,-744 190,-696 C76,-642 74,-512 182,-456 C290,-400 448,-356 452,-204 C456,-54 316,14 194,2 C66,-10 14,-112 62,-192 C106,-264 214,-240 236,-142 C248,-84 242,-10 236,58'] },
  p: { adv: 480, strokes: ['M44,-306 C96,-394 208,-420 296,-374 C396,-320 412,-186 356,-86 C302,8 170,24 92,-44 C22,-106 46,-228 118,-240 C186,-248 186,-148 184,-60 C182,90 176,200 172,318'] },
  c: { adv: 462, strokes: ['M356,-286 C318,-392 178,-416 98,-330 C20,-242 26,-96 112,-30 C194,30 312,-2 366,-84'] },
  e: { adv: 470, strokes: ['M-20,-246 C80,-116 372,-150 388,-268 C400,-374 254,-420 150,-362 C36,-296 24,-120 116,-42 C206,30 344,0 412,-92'] },
}

/** A flourish under the last line; ends the performance the way a signature does. */
export const FLOURISH = 'M0,0 C420,-64 980,-70 1470,-14'

export interface TitleLayout { width: number; height: number; strokes: string[] }

/** Lay lines out and return absolute path strings (translated via numbers, not transforms). */
export function layoutTitle(lines = ["Zainab's", 'Space'], lineGap = 1010): TitleLayout {
  const widths = lines.map((l) => [...l].reduce((w, c) => w + GLYPHS[c].adv, 0))
  const width = Math.max(...widths)
  const strokes: string[] = []
  lines.forEach((line, li) => {
    let x = (width - widths[li]) / 2 + (li ? 60 : -20)
    const y = 760 + li * lineGap
    ;[...line].forEach((ch, ci) => {
      const bob = Math.sin(ci * 2.1 + li) * 9 // hands never sit exactly on the baseline
      for (const s of GLYPHS[ch].strokes) strokes.push(shift(s, x, y + bob))
      x += GLYPHS[ch].adv
    })
  })
  strokes.push(shift(FLOURISH, (width - 1600) / 2 + 420, 760 + (lines.length - 1) * lineGap + 215))
  return { width, height: 760 + (lines.length - 1) * lineGap + 380, strokes }
}

function shift(d: string, dx: number, dy: number) {
  return d.replace(/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g, (_, a, b) => `${+a + dx},${+b + dy}`)
}
