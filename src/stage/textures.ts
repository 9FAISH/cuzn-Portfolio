import * as THREE from 'three'

/** Asset URLs resolve against the page so the build can live in any folder. */
export const asset = (p: string) => new URL(p, document.baseURI).href

let onReady: () => void = () => {}
export const setTextureListener = (f: () => void) => { onReady = f }

const cache = new Map<string, THREE.Texture>()
const loader = new THREE.TextureLoader()

export function tex(path: string, srgb = true): THREE.Texture {
  const hit = cache.get(path)
  if (hit) return hit
  const t = loader.load(asset(path), () => onReady())
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  cache.set(path, t)
  return t
}

export function canvas(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void) {
  const c = document.createElement('canvas'); c.width = w; c.height = h
  draw(c.getContext('2d')!, w, h)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
  return t
}

/** small deterministic random so every visit has the same desk */
export function rand(seed: number) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}

const tiles = new Map<string, HTMLCanvasElement>()
/** paper grain: one small noise tile, repeated, so building the desk stays quick */
export function grain(g: CanvasRenderingContext2D, w: number, h: number, amt: number, seed = 3) {
  const key = `${amt}/${seed}`
  let t = tiles.get(key)
  if (!t) {
    t = document.createElement('canvas'); t.width = t.height = 192
    const c = t.getContext('2d')!, d = c.createImageData(192, 192), r = rand(seed)
    for (let i = 0; i < d.data.length; i += 4) { const n = (r() - 0.5) * amt; d.data[i] = d.data[i + 1] = d.data[i + 2] = n > 0 ? 255 : 0; d.data[i + 3] = Math.abs(n) * 1.6 }
    c.putImageData(d, 0, 0); tiles.set(key, t)
  }
  g.save(); g.fillStyle = g.createPattern(t, 'repeat')!; g.fillRect(0, 0, w, h); g.restore()
}

const contacts = new Map<string, THREE.Texture>()
/** The dark, soft line where a thing touches the desk. w and d are its footprint, spread how far the shade reaches. */
export function contact(w: number, d: number, spread = 0.3, strength = 0.55, round = 0.15) {
  const W = w + spread * 2, D = d + spread * 2, k = 220 / Math.max(W, D), key = [W, D, spread, round].map((v) => v.toFixed(2)).join()
  let t = contacts.get(key)
  if (!t) {
    t = canvas(Math.max(8, Math.round(W * k)), Math.max(8, Math.round(D * k)), (c, cw, ch) => {
      c.shadowColor = '#000'; c.fillStyle = '#000'; c.shadowOffsetX = cw * 3
      for (const [blur, a, grow] of [[1.5, 0.55, 0.12], [0.55, 0.75, 0.04]]) { c.globalAlpha = a; c.shadowBlur = spread * k * blur; const g = spread * grow; c.beginPath(); c.roundRect((spread - g) * k - cw * 3, (spread - g) * k, (w + g * 2) * k, (d + g * 2) * k, round * k); c.fill() }
    })
    contacts.set(key, t)
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: t, color: '#160a10', transparent: true, opacity: strength, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }))
  m.renderOrder = -3; m.userData.contact = true
  return m
}
