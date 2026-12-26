import { CHAPTERS, type Page } from '../content/pages'
import type { Shell } from './shell'

/** Where am I, and how do I move? One strip of paper that always answers both. */
export function pager(ui: Shell, go: (d: number) => void) {
  const el = ui.pager, [name, count] = [el.querySelector('b')!, el.querySelector('p span') as HTMLElement], ribbon = el.querySelector<HTMLElement>('.ribbon')!
  const [prev, next] = [...el.querySelectorAll('button')]
  prev.onclick = () => go(-1); next.onclick = () => go(1)
  let last = ''
  return {
    layout(list: Page[]) {
      last = ''
      ribbon.innerHTML = CHAPTERS.map((c) => { const n = list.filter((p) => p.chapter === c.id).length; return `<i style="flex:${n};--c:${c.color}" data-c="${c.id}" data-n="${n}"></i>` }).join('')
    },
    update(list: Page[], shown: Page[], step: number, steps: number) {
      const key = shown.map((p) => p.id).join() + steps; if (key === last) return; last = key
      const real = list.filter((p) => !p.only), nums = shown.filter((p) => !p.only).map((p) => real.indexOf(p) + 1), p = shown[shown.length - 1]
      name.textContent = [...new Set(shown.filter((x) => !x.only).map((x) => x.label))].join(' / ')
      count.textContent = `${nums.length > 1 ? `pages ${nums[0]} and ${nums[1]}` : `page ${nums[0]}`} of ${real.length}`
      prev.disabled = step <= 0; next.disabled = step >= steps - 1
      const at = list.indexOf(p)
      ribbon.querySelectorAll<HTMLElement>('i').forEach((i) => { const first = list.findIndex((x) => x.chapter === i.dataset.c); i.style.setProperty('--f', String(Math.min(1, Math.max(0, (at - first + 1) / +i.dataset.n!)))) })
    },
  }
}
