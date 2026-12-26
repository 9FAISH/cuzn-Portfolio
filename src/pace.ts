/**
 * Decides when a device needs an easier picture. Some screens simply run at 30 frames a second (an iPhone
 * saving battery does), so slow frames alone prove nothing: a step down is a trial, and if frames
 * do not get quicker the step is undone and the matter is closed.
 */
export class Pace {
  private gaps: number[] = []
  private before = 0
  private closed = false
  constructor(private down: () => boolean, private up: () => void) {}
  frame(gap: number) {
    if (this.closed || gap > 250) return
    this.gaps.push(gap); if (this.gaps.length < 36) return
    const mid = this.gaps.sort((a, b) => a - b)[18]; this.gaps = []
    if (this.before && mid > this.before * 0.88) { this.up(); this.closed = true; return }
    this.before = 0
    if (mid > 23) { if (this.down()) this.before = mid; else this.closed = true }
  }
  /** something else is on screen; earlier frames say nothing about it */
  pause() { if (this.gaps.length) this.gaps = [] }
}
