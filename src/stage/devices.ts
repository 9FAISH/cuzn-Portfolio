import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { C } from '../palette'
import { roundedSlab, shadowed, sheet } from './desk'
import { asset, canvas, grain } from './textures'

const metal = (color: string, roughness: number, map?: THREE.Texture) => new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.62, envMapIntensity: 0.95, map: map ?? null })
/** a lit display behind glass: the picture glows, the glass above it still catches the room */
const display = (map: THREE.Texture) => new THREE.MeshStandardMaterial({ color: '#050506', roughness: 0.16, emissive: '#ffffff', emissiveMap: map, envMapIntensity: 0.4 })
const glass = () => new THREE.MeshStandardMaterial({ color: '#08080a', roughness: 0.14, envMapIntensity: 0.55 })
const SANS = '"Source Sans 3 Variable", sans-serif'

/** flat rounded panel in the x/z plane, artwork filling it edge to edge */
function panel(w: number, d: number, r: number, mat: THREE.Material) {
  const s = new THREE.Shape(), x = w / 2, y = d / 2
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0, false); s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2, false)
  s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI, false); s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5, false)
  const g = new THREE.ShapeGeometry(s, 10), p = g.attributes.position, uv = g.attributes.uv
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / d + 0.5)
  return new THREE.Mesh(g.rotateX(-Math.PI / 2), mat)
}
const brushed = () => { const t = canvas(256, 256, (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, 256, 256); grain(c, 256, 256, 26, 12) }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1.1, 1.1); return t }
/** soft diagonal window reflection */
const sheen = (c: CanvasRenderingContext2D, w: number, h: number, a: number) => { const f = c.createLinearGradient(0, 0, w, h * 0.7); f.addColorStop(0.42, 'rgba(255,255,255,0)'); f.addColorStop(0.421, `rgba(255,255,255,${a})`); f.addColorStop(0.7, `rgba(255,255,255,${a * 0.25})`); f.addColorStop(0.701, 'rgba(255,255,255,0)'); c.fillStyle = f; c.fillRect(0, 0, w, h) }

/* ------------------------------------------------------------------ MacBook */

interface Key { x: number; y: number; w: number; h: number; t: string; sub?: string; at?: 'l' | 'r' }
/** the real 14.5-unit layout, six rows, inverted-T arrows */
function keyLayout(): Key[] {
  const out: Key[] = [], row = (y: number, list: [string, number?, string?, ('l' | 'r')?][]) => { let x = 0; for (const [t, w = 1, sub, at] of list) { out.push({ x, y, w, h: 1, t, sub, at }); x += w } }
  row(0, [['esc', 1.5, undefined, 'l'], ...Array.from({ length: 12 }, (_, i) => [`F${i + 1}`] as [string]), ['', 1]])
  row(1, [['`', 1, '~'], ...[...'1234567890-='].map((k, i) => [k, 1, '!@#$%^&*()_+'[i]] as [string, number, string]), ['delete', 1.5, undefined, 'r']])
  row(2, [['tab', 1.5, undefined, 'l'], ...[...'QWERTYUIOP'].map((k) => [k] as [string]), ['[', 1, '{'], [']', 1, '}'], ['\\', 1, '|']])
  row(3, [['caps lock', 1.75, undefined, 'l'], ...[...'ASDFGHJKL'].map((k) => [k] as [string]), [';', 1, ':'], ["'", 1, '"'], ['return', 1.75, undefined, 'r']])
  row(4, [['shift', 2.25, undefined, 'l'], ...[...'ZXCVBNM'].map((k) => [k] as [string]), [',', 1, '<'], ['.', 1, '>'], ['/', 1, '?'], ['shift', 2.25, undefined, 'r']])
  row(5, [['fn', 1, undefined, 'l'], ['control', 1, undefined, 'r'], ['option', 1, undefined, 'r'], ['command', 1.25, undefined, 'r'], ['', 5], ['command', 1.25, undefined, 'l'], ['option', 1, undefined, 'l']])
  out.push({ x: 11.5, y: 5.5, w: 1, h: 0.5, t: '◀' }, { x: 12.5, y: 5, w: 1, h: 0.5, t: '▲' }, { x: 12.5, y: 5.5, w: 1, h: 0.5, t: '▼' }, { x: 13.5, y: 5.5, w: 1, h: 0.5, t: '▶' })
  return out
}

/** Modelled on the laptop in Zainab's own RAW mockup: space grey, black keys, speaker dots, stickers on the palm rest. */
export function laptop() {
  const g = new THREE.Group(), W = 5.1, D = 3.6, H = 0.17, skin = brushed(), alu = metal('#8b8d93', 0.5, skin)
  g.add(new THREE.Mesh(roundedSlab(W, D, H, 0.22, 0.04, 4, 12), alu))
  const on = (m: THREE.Object3D, x: number, z: number, y = 0.001) => { m.position.set(x, H + y, z); g.add(m); return m }

  // keyboard: a dark well with separate, bevelled keycaps
  const U = 0.303, KW = 14.5 * U, KD = 6 * U, kz = -0.6, keys = keyLayout(), px = 118, gap = 0.045
  const well = canvas(1024, 440, (c, w, h) => { c.fillStyle = '#0b0b0d'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(0,0,0,.9)'; c.lineWidth = 10; c.strokeRect(0, 0, w, h); c.strokeStyle = 'rgba(255,255,255,.10)'; c.lineWidth = 2; c.beginPath(); c.moveTo(20, h - 3); c.lineTo(w - 20, h - 3); c.stroke() })
  on(panel(KW + 0.05, KD + 0.05, 0.07, new THREE.MeshLambertMaterial({ map: well })), 0, kz)
  const caps = canvas(Math.round(14.5 * px), 6 * px, (c, w, h) => {
    c.fillStyle = '#19191c'; c.fillRect(0, 0, w, h)
    for (const k of keys) {
      const x = k.x * px, y = k.y * px, kw = k.w * px, kh = k.h * px
      const f = c.createLinearGradient(0, y, 0, y + kh); f.addColorStop(0, '#26262a'); f.addColorStop(0.5, '#1b1b1e'); f.addColorStop(1, '#202024'); c.fillStyle = f; c.fillRect(x, y, kw, kh)
      c.fillStyle = '#e9e9ec'; c.textBaseline = 'middle'
      if (k.t.length > 1 && !/^F\d/.test(k.t)) { c.font = `400 21px ${SANS}`; c.textAlign = k.at === 'r' ? 'right' : 'left'; c.fillText(k.t, k.at === 'r' ? x + kw - 17 : x + 17, y + kh - 25) }
      else if (/^F\d/.test(k.t)) { c.font = `400 20px ${SANS}`; c.textAlign = 'center'; c.fillText(k.t, x + kw / 2, y + kh - 27) }
      else if (k.sub) { c.font = `400 33px ${SANS}`; c.textAlign = 'center'; c.fillText(k.sub, x + kw / 2, y + 36); c.fillText(k.t, x + kw / 2, y + 80) }
      else if (k.t) { const arrow = k.h < 1; c.font = arrow ? '400 18px sans-serif' : `400 42px ${SANS}`; c.textAlign = 'center'; c.fillText(k.t, x + kw / 2, y + kh / 2 + (arrow ? 1 : 3)) }
    }
    // Touch ID
    c.strokeStyle = 'rgba(255,255,255,.18)'; c.lineWidth = 2.5; c.beginPath(); c.arc(14 * px, px / 2, 35, 0, 7); c.stroke()
  })
  caps.anisotropy = 16
  const geos = keys.map((k) => {
    const a = roundedSlab(k.w * U - gap, k.h * U - (k.h < 1 ? gap * 0.55 : gap), 0.032, 0.042, 0.011, 2, 3), p = a.attributes.position, uv = a.attributes.uv
    const cx = (k.x + k.w / 2) * U - KW / 2, cz = (k.y + k.h / 2) * U - KD / 2
    for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + cx) / KW + 0.5, 0.5 - (p.getZ(i) + cz) / KD)
    return a.translate(cx, 0, cz)
  })
  on(new THREE.Mesh(mergeGeometries(geos), new THREE.MeshStandardMaterial({ map: caps, roughness: 0.62, envMapIntensity: 0.55 })), 0, kz, 0.003)

  // speaker perforation either side of the keys
  const dots = canvas(160, 1280, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = 'rgba(22,22,25,.92)'; for (let y = 8; y < h; y += 16) for (let x = 8; x < w; x += 16) { c.beginPath(); c.arc(x, y, 4.4, 0, 7); c.fill() } })
  dots.anisotropy = 16
  for (const s of [-1, 1]) on(new THREE.Mesh(new THREE.PlaneGeometry(0.21, 1.72).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: dots, transparent: true })), s * (KW / 2 + 0.17), kz)

  // glass trackpad in its fine dark seam
  on(panel(2.16, 1.3, 0.09, new THREE.MeshLambertMaterial({ color: '#2f3033' })), 0, 1.07)
  on(panel(2.135, 1.275, 0.08, metal('#7d7f85', 0.58)), 0, 1.07, 0.003)
  // thumb scoop on the front edge, and the four-millimetre shadow gap at the hinge
  const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.045, 0.03), new THREE.MeshLambertMaterial({ color: '#5a5b5f' })); scoop.position.set(0, H - 0.02, D / 2 - 0.012); g.add(scoop)
  const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, W * 0.8, 16).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#17171a', roughness: 0.7, envMapIntensity: 0.4 })); hinge.position.set(0, H - 0.015, -D / 2 + 0.05); g.add(hinge)

  // RAW stickers, on the palm rest where her own mockup puts them
  const st = (n: string, w: number, x: number, z: number, r: number) => { const s = sheet(n, w, 3, 0, 0, 1.22); s.position.set(x, H + 0.004, z); s.rotation.y = r; g.add(s) }
  st('raw-face', 0.68, 1.68, 0.86, 0.1); st('raw-burger', 0.46, 2.2, 1.42, -0.2); st('raw-fries', 0.36, 1.5, 1.44, 0.2); st('raw-973', 0.32, 2.24, 0.62, 0.05); st('raw-cup', 0.32, -1.5, 1.2, -0.2); st('raw-made', 0.82, -1.86, 0.66, 0.15)
  shadowed(g)

  // lid: aluminium shell, black glass to the edge, a lit display with its camera notch
  const lid = new THREE.Group(), LH = 3.52; lid.position.set(0, H + 0.005, -D / 2 + 0.05)
  const shell = new THREE.Mesh(roundedSlab(W, LH, 0.065, 0.2, 0.02, 3, 12), alu); shell.position.set(0, -0.065, -LH / 2); lid.add(shell)
  const face = panel(W - 0.035, LH - 0.035, 0.185, glass()); face.position.set(0, 0.002, -LH / 2); lid.add(face)
  const SW = W - 0.17, SH = SW * 0.65, scr = canvas(1840, 1196, (c, w, h) => { c.fillStyle = '#2c2a2e'; c.fillRect(0, 0, w, h) }); scr.anisotropy = 16
  const im = new Image(); im.src = asset('art/lp-book-pink.webp'); im.onload = () => { workspace((scr.image as HTMLCanvasElement).getContext('2d')!, im); scr.needsUpdate = true }
  const s = panel(SW, SH, 0.09, display(scr)); s.position.set(0, 0.006, -LH + 0.085 + SH / 2); lid.add(s)
  lid.rotation.x = 1.12 // leaning back
  g.add(shadowed(lid, true, false)); g.scale.setScalar(0.9)
  return g
}

/** the design app on her screen, with the Loopy specimen open */
function workspace(c: CanvasRenderingContext2D, im: HTMLImageElement) {
  const W = 1840, H = 1196, text = (s: string, x: number, y: number, size = 19, color = '#d8d6da', weight = 400) => { c.fillStyle = color; c.font = `${weight} ${size}px ${SANS}`; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(s, x, y) }
  const box = (x: number, y: number, w: number, h: number, f: string, r = 0) => { c.fillStyle = f; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill() }
  box(0, 0, W, H, '#4b484d'); box(0, 0, W, 44, '#1d1c1f')
  let x = 28; for (const [i, m] of ['Loopy', 'File', 'Edit', 'Object', 'Type', 'Select', 'View', 'Window'].entries()) { text(m, x, 23, 20, '#f2f0f3', i ? 400 : 700); x += c.measureText(m).width + 28 }
  text('Sun 11:45', W - 118, 23, 20, '#f2f0f3'); c.strokeStyle = '#f2f0f3'; c.lineWidth = 2; c.beginPath(); c.roundRect(W - 176, 15, 32, 16, 4); c.stroke(); box(W - 173, 18, 21, 10, '#f2f0f3', 2)
  for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(W - 206, 32, 5 + i * 6, -Math.PI * 0.75, -Math.PI * 0.25); c.stroke() }
  box(0, 44, W, 52, '#353338'); ['#FF5F57', '#FEBC2E', '#28C840'].forEach((k, i) => { c.fillStyle = k; c.beginPath(); c.arc(30 + i * 26, 70, 8, 0, 7); c.fill() })
  box(120, 52, 260, 44, '#4b484d', 6); text('loopy-specimen  @ 100%', 138, 75, 18)
  // tools
  box(0, 96, 62, H, '#353338'); c.strokeStyle = '#cfccd2'; c.lineWidth = 2.4; c.lineJoin = 'round'
  const tools = ['M22,8 L22,34 L28,28 L33,38', 'M20,34 L38,12', 'M18,32 C22,10 34,10 40,32', 'M20,12 H40 M30,12 V36', 'M19,12 H41 V34 H19 Z', 'M30,10 A13,13 0 1 0 30.1,10', 'M20,36 L24,26 L38,12 L42,16 L28,32 Z', 'M20,20 H40 M20,28 H40', 'M22,34 L38,34 L38,18 Z', 'M26,12 A10,10 0 1 0 26.1,12 M34,32 L42,40']
  tools.forEach((d, i) => { c.save(); c.translate(1, 116 + i * 58); if (i === 3) { box(4, -2, 52, 50, '#5d5a61', 6) } c.stroke(new Path2D(d)); c.restore() })
  box(14, 716, 28, 28, C.crimson); c.strokeStyle = '#fff'; c.strokeRect(26, 730, 28, 28)
  // artboard
  c.save(); c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 34; c.shadowOffsetY = 10; const iw = 1240, ih = (iw * im.height) / im.width; c.drawImage(im, 128, 170, iw, ih); c.restore()
  c.strokeStyle = '#4aa3ff'; c.lineWidth = 2; c.strokeRect(226, 330, 168, 196); for (const [a, b] of [[226, 330], [394, 330], [226, 526], [394, 526]]) { box(a - 5, b - 5, 10, 10, '#fff'); c.strokeRect(a - 5, b - 5, 10, 10) }
  // panels
  box(1450, 96, 390, H, '#353338'); const head = (t: string, y: number) => { box(1450, y, 390, 38, '#2a282c'); text(t, 1470, y + 20, 18, '#f2f0f3', 600) }
  head('Swatches', 96); ['#EF6729', '#1E8FD6', '#F3B933', '#19964C', '#F3B9CF', C.ink, C.crimson, C.pink, C.rose, C.lime, C.powder, C.deep, C.paper, C.sky].forEach((k, i) => box(1470 + (i % 7) * 50, 152 + Math.floor(i / 7) * 50, 42, 42, k, 3))
  head('Character', 272); box(1470, 326, 350, 40, '#232125', 4); text('Loopy', 1484, 347, 19); box(1470, 378, 168, 40, '#232125', 4); text('Regular', 1484, 399, 19); box(1652, 378, 168, 40, '#232125', 4); text('100 pt', 1666, 399, 19)
  head('Layers', 448); ['Letters', 'Loops', 'Page numbers', 'Pink spread'].forEach((t, i) => { const y = 494 + i * 58; if (!i) box(1450, y, 390, 56, '#55525a'); c.fillStyle = '#cfccd2'; c.beginPath(); c.arc(1482, y + 28, 7, 0, 7); c.fill(); box(1508, y + 9, 50, 38, ['#F3B9CF', '#EF6729', '#4b484d', '#F3B9CF'][i], 2); text(t, 1576, y + 29, 19) })
  // camera notch, cut into the menu bar
  box(W / 2 - 104, -20, 208, 58, '#050506', 12); c.fillStyle = '#16202c'; c.beginPath(); c.arc(W / 2, 17, 6, 0, 7); c.fill()
  sheen(c, W, H, 0.055)
}

/* ------------------------------------------------------------------- iPhone */

export function phone() {
  const g = new THREE.Group(), W = 1.17, D = 2.45, H = 0.14, ti = metal('#8a857f', 0.34)
  g.add(new THREE.Mesh(roundedSlab(W, D, H, 0.205, 0.045, 5, 14), ti))
  // buttons and antenna breaks
  const bit = (w: number, h: number, d: number, x: number, z: number, m: THREE.Material) => { const b = new THREE.Mesh(roundedSlab(w, d, h, 0.012, 0.005, 1, 3), m); b.position.set(x, H / 2 - h / 2, z); g.add(b) }
  bit(0.03, 0.05, 0.36, W / 2 + 0.004, -0.36, ti); bit(0.03, 0.05, 0.13, -W / 2 - 0.004, -0.78, ti); bit(0.03, 0.05, 0.22, -W / 2 - 0.004, -0.5, ti); bit(0.03, 0.05, 0.22, -W / 2 - 0.004, -0.22, ti)
  const seam = new THREE.MeshLambertMaterial({ color: '#6b6763' }); for (const sx of [-1, 1]) for (const sz of [-1, 1]) bit(0.012, H * 0.7, 0.02, (sx * W) / 2 - sx * 0.004, sz * 0.92, seam)
  const front = panel(W - 0.05, D - 0.05, 0.182, glass()); front.position.y = H + 0.002; g.add(front)

  const w = 1080, h = 2300, scr = canvas(w, h, (c) => { c.fillStyle = '#000'; c.fillRect(0, 0, w, h) }); scr.anisotropy = 16
  const im = new Image(); im.src = asset('art/ju-phone.webp')
  im.onload = () => {
    // her profile design, re-spaced for the taller display: status bar, page, tab bar
    const c = (scr.image as HTMLCanvasElement).getContext('2d')!, k = w / im.width, part = (sy: number, sh: number, dy: number) => c.drawImage(im, 0, sy, im.width, sh, 0, dy, w, sh * k)
    c.fillStyle = '#000'; c.fillRect(0, 0, w, h)
    part(0, 50, 38); part(54, 1149, 152)
    const bar = h - 97 * k, row = 152 + 1149 * k + 4; if (row < bar) { c.fillStyle = '#D9CFBE'; for (let i = 0; i < 3; i++) c.fillRect((25 + i * 203.5) * k, row, 201 * k, bar - row) }
    c.fillStyle = '#000'; c.fillRect(0, bar, w, h - bar); part(1203, 97, bar)
    // camera island
    c.fillStyle = '#0a0a0c'; c.beginPath(); c.roundRect(w / 2 - 160, 34, 320, 92, 46); c.fill(); const l = c.createRadialGradient(w / 2 + 112, 78, 2, w / 2 + 112, 80, 22); l.addColorStop(0, '#31466b'); l.addColorStop(0.5, '#141b2b'); l.addColorStop(1, '#0a0a0c'); c.fillStyle = l; c.beginPath(); c.arc(w / 2 + 112, 80, 22, 0, 7); c.fill()
    sheen(c, w, h, 0.075); scr.needsUpdate = true
  }
  const s = panel(W - 0.1, D - 0.1, 0.158, display(scr)); s.position.y = H + 0.005; g.add(s)
  return shadowed(g, true, false)
}
