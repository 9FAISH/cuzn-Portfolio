import type { Page } from '../content/pages'
import type { Shell } from './shell'

/** Says which page is open, for people who listen to the page; nothing of it is drawn. */
export function pager(ui: Shell) {
  const name = ui.pager.querySelector('b')!, count = ui.pager.querySelector('span')!
  let last = ''
  return {
    layout() { last = '' },
    update(list: Page[], shown: Page[], steps: number) {
      const key = shown.map((p) => p.id).join() + steps; if (key === last) return; last = key
      const real = list.filter((p) => !p.only), nums = shown.filter((p) => !p.only).map((p) => real.indexOf(p) + 1)
      name.textContent = [...new Set(shown.filter((x) => !x.only).map((x) => x.label))].join(' / ')
      count.textContent = `${nums.length > 1 ? `pages ${nums[0]} and ${nums[1]}` : `page ${nums[0]}`} of ${real.length}`
    },
  }
}
