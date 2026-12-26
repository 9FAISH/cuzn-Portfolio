import * as THREE from 'three'
import { C } from '../palette'
import { lerp, smooth } from '../journey'
import sizes from '../content/art-sizes.json'
import { laptop, phone } from './devices'
import { asset, canvas, contact, grain, rand, tex } from './textures'

const SIZE = sizes as unknown as Record<string, [number, number]>
type Place = [x: number, z: number, rot: number] | null
interface Prop { obj: THREE.Object3D; wide: Place; tall: Place; /** where it slides to when the open book needs the room (desktop) */ aside?: number }

const lambert = (o: THREE.MeshLambertMaterialParameters) => new THREE.MeshLambertMaterial(o)
const std = (color: string, roughness = 0.6, metalness = 0, env = 0.55) => new THREE.MeshStandardMaterial({ color, roughness, metalness, envMapIntensity: env })

export function roundedSlab(w: number, d: number, h: number, r: number, bevel = 0.02, bevelSegments = 2, curveSegments = 8) {
  const s = new THREE.Shape(), x = w / 2 - bevel, y = d / 2 - bevel; r = Math.max(0.01, r - bevel)
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0, false)
  s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2, false); s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI, false)
  s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5, false)
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.001, h - bevel * 2), bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments, curveSegments })
  g.rotateX(-Math.PI / 2); g.translate(0, bevel, 0)
  return g // sits on y = 0, top at y = h
}

export const shadowed = <T extends THREE.Object3D>(o: T, cast = true, recv = true) => { o.traverse((m) => { if (m.userData.contact) return; m.castShadow = cast; m.receiveShadow = recv }); return o }

/** A sheet lying on the desk. Corners lift a touch so it catches real shadow. */
export function sheet(name: string, w: number, seed = 1, border = 0, curl = 0.05, lift = 1) {
  const [iw, ih] = SIZE[name], d = (w * ih) / iw, r = rand(seed * 7 + 1), g = new THREE.Group()
  const bend = (geo: THREE.PlaneGeometry) => {
    const k = [r(), r(), r(), r()].map((v) => v * v * curl), p = geo.attributes.position
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) / geo.parameters.width + 0.5, v = p.getY(i) / geo.parameters.height + 0.5
      const c = (a: number, b: number) => Math.pow(Math.max(0, a + b - 1.15) / 0.85, 2)
      p.setZ(i, k[0] * c(u, v) + k[1] * c(1 - u, v) + k[2] * c(u, 1 - v) + k[3] * c(1 - u, 1 - v))
    }
    geo.computeVertexNormals(); geo.rotateX(-Math.PI / 2); return geo
  }
  if (border) curl = 0 // mounted prints lie flat so the mount and the print never intersect
  const add = (W: number, D: number, mat: THREE.Material, y: number) => {
    const m = new THREE.Mesh(bend(new THREE.PlaneGeometry(W, D, 10, 10)), mat); m.position.y = y; g.add(m)
  }
  if (border) add(w + border * 2, d + border * 2, lambert({ color: C.paper, side: THREE.DoubleSide }), 0)
  add(w, d, border ? lambert({ map: tex(`art/${name}.webp`), transparent: true, side: THREE.DoubleSide }) : lambert({ map: tex(`art/${name}.webp`), alphaTest: 0.35, alphaToCoverage: true, side: THREE.DoubleSide }), border ? 0.008 : 0)
  // vinyl stickers were photographed in shade: lift them so their white is white again
  if (lift !== 1) g.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.MeshLambertMaterial | undefined; m?.color.setScalar(lift) })
  return shadowed(g)
}

function pencil(color: string, len = 2.9) {
  const g = new THREE.Group(), r = 0.062, tip = 0.3
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number) => { geo.rotateZ(-Math.PI / 2); const o = new THREE.Mesh(geo, m); o.position.set(x, r, 0); g.add(o) }
  const body = std(color, 0.44, 0, 0.45); body.flatShading = true
  add(new THREE.CylinderGeometry(r, r, len, 6), body, 0)
  const wood = std('#E8C9A4', 0.8); wood.flatShading = true
  add(new THREE.CylinderGeometry(0.018, r, tip, 8), wood, len / 2 + tip / 2)
  add(new THREE.ConeGeometry(0.018, 0.08, 8), std(color, 0.5), len / 2 + tip + 0.04)
  add(new THREE.CylinderGeometry(r * 1.03, r * 1.03, 0.2, 14), std('#D9D4CE', 0.3, 0.85, 1), -len / 2 - 0.1)
  add(new THREE.CylinderGeometry(r, r * 0.92, 0.16, 14), std(C.rose, 0.9), -len / 2 - 0.27)
  return shadowed(g)
}

/** The WHJ cup, wrapped in Zainab's actual cup artwork (unrolled from her die-cut). */
function cup() {
  const g = new THREE.Group(), rt = 0.74, rb = 0.52, h = 1.62
  const wrap = tex('tex/cup-wrap.webp').clone(); wrap.wrapS = THREE.RepeatWrapping; wrap.colorSpace = THREE.SRGBColorSpace
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, 64, 1, true), new THREE.MeshStandardMaterial({ map: wrap, roughness: 0.55, envMapIntensity: 0.5 }))
  wall.position.y = h / 2; wall.rotation.y = 3.7; g.add(wall)
  const inner = new THREE.Mesh(new THREE.CylinderGeometry(rt - 0.02, rb, h, 48, 1, true), lambert({ color: '#F1E7DA', side: THREE.BackSide })); inner.position.y = h / 2 + 0.002; g.add(inner)
  const rim = new THREE.Mesh(new THREE.TorusGeometry(rt, 0.032, 10, 64).rotateX(Math.PI / 2), std('#5A3322', 0.45)); rim.position.y = h; g.add(rim)
  const coffee = canvas(256, 256, (c) => {
    const f = c.createRadialGradient(118, 118, 10, 128, 128, 128); f.addColorStop(0, '#C98A4B'); f.addColorStop(0.55, '#A86A34'); f.addColorStop(0.86, '#7A421D'); f.addColorStop(1, '#4B2411'); c.fillStyle = f; c.fillRect(0, 0, 256, 256)
    const r = rand(5); for (let i = 0; i < 90; i++) { c.fillStyle = `rgba(233,190,130,${0.1 + r() * 0.25})`; c.beginPath(); c.arc(30 + r() * 196, 30 + r() * 196, 1 + r() * 4, 0, 7); c.fill() }
  })
  const top = new THREE.Mesh(new THREE.CircleGeometry(rt - 0.055, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: coffee, roughness: 0.25, envMapIntensity: 0.6 })); top.position.y = h - 0.24; g.add(top)
  shadowed(g); inner.castShadow = false; return g
}

function vinyl() {
  const t = canvas(1024, 1024, (c) => { c.clearRect(0, 0, 1024, 1024) })
  const im = new Image(); im.src = asset('art/vin-halftone.webp')
  im.onload = () => { // her artwork is cropped by the page edge; its own other half completes the disc
    const c = (t.image as HTMLCanvasElement).getContext('2d')!, w = (im.width * 1024) / im.height
    c.save(); c.translate(1024, 1024); c.rotate(Math.PI); c.drawImage(im, 1024 - w, 0, w, 1024); c.restore(); c.drawImage(im, 1024 - w, 0, w, 1024); t.needsUpdate = true
  }
  const m = new THREE.Mesh(new THREE.CylinderGeometry(2.45, 2.45, 0.035, 96), [std('#1d1a1c', 0.5), new THREE.MeshStandardMaterial({ map: t, roughness: 0.42, envMapIntensity: 0.5 }), std('#1d1a1c')])
  m.position.y = 0.018; const g = new THREE.Group(); g.add(m); return shadowed(g)
}

function friesPack() {
  const g = new THREE.Group(), w = 1.3, d = 2.3
  g.add(new THREE.Mesh(roundedSlab(w, d, 0.5, 0.05, 0.02), std('#C81F25', 0.5)))
  const f = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.02, d - 0.02).rotateX(-Math.PI / 2), lambert({ map: tex('art/fr-front.webp') })); f.position.y = 0.503; g.add(f)
  return shadowed(g)
}

/** Paint strips in the same pill shape Zainab uses to document colour in her specs. */
function swatches() {
  const g = new THREE.Group()
  const list: [string, string, string][] = [[C.crimson, 'Crimson', C.paper], [C.pink, 'Pink', C.ink], [C.rose, 'Rose pink', C.ink], [C.powder, 'Powder', C.ink], [C.deep, 'Deep sea', C.paper], [C.lime, 'Lime', C.ink]]
  list.forEach(([hex, name, ink], i) => {
    const t = canvas(512, 112, (c, w, h) => { c.fillStyle = hex; c.fillRect(0, 0, w, h); c.fillStyle = ink; c.font = '600 40px "Kufam Variable", sans-serif'; c.textBaseline = 'middle'; c.fillText(name, 42, h / 2 + 2); c.font = '400 30px "Kufam Variable", sans-serif'; c.textAlign = 'right'; c.fillText(hex, w - 40, h / 2 + 2) })
    const geo = roundedSlab(1.85, 0.4, 0.02, 0.2, 0.004), p = geo.attributes.position, uv = geo.attributes.uv
    for (let k = 0; k < p.count; k++) uv.setXY(k, p.getX(k) / 1.85 + 0.5, 0.5 - p.getZ(k) / 0.4)
    const m = new THREE.Mesh(geo, lambert({ map: t })); m.position.set(Math.sin(i * 2.4) * 0.09, i * 0.021, (i - 2.5) * 0.425); m.rotation.y = Math.sin(i * 1.9 + 0.6) * 0.16; g.add(m)
  })
  return shadowed(g)
}

function cuttingMat(w: number, d: number) {
  const t = canvas(2048, Math.round((2048 * d) / w), (c, W, H) => {
    c.fillStyle = C.deep; c.fillRect(0, 0, W, H); const u = (W - 120) / (w * 2)
    for (let i = 0; i * u <= W - 120 + 1; i++) { c.strokeStyle = i % 4 ? 'rgba(199,227,240,.13)' : 'rgba(199,227,240,.36)'; c.lineWidth = i % 4 ? 1.5 : 2.5; c.beginPath(); c.moveTo(60 + i * u, 60); c.lineTo(60 + i * u, H - 60); c.stroke() }
    for (let i = 0; i * u <= H - 120 + 1; i++) { c.strokeStyle = i % 4 ? 'rgba(199,227,240,.13)' : 'rgba(199,227,240,.36)'; c.lineWidth = i % 4 ? 1.5 : 2.5; c.beginPath(); c.moveTo(60, 60 + i * u); c.lineTo(W - 60, 60 + i * u); c.stroke() }
    c.strokeStyle = 'rgba(199,227,240,.55)'; c.lineWidth = 3; c.strokeRect(60, 60, W - 120, H - 120)
    const r = rand(9); c.lineCap = 'round'
    for (let i = 0; i < 26; i++) { const x = r() * W, y = r() * H, a = r() * 6.3, l = 60 + r() * 300; c.strokeStyle = `rgba(10,30,38,${0.12 + r() * 0.2})`; c.lineWidth = 1 + r() * 1.5; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke() }
    grain(c, W, H, 9)
  })
  const geo = roundedSlab(w, d, 0.05, 0.22, 0.01), p = geo.attributes.position, uv = geo.attributes.uv
  for (let k = 0; k < p.count; k++) uv.setXY(k, p.getX(k) / w + 0.5, 0.5 - p.getZ(k) / d)
  return new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: t, roughness: 0.96, envMapIntensity: 0.05, bumpMap: speck(), bumpScale: 0.4 }))
}
/** the fine pebbled skin of a cutting mat */
const speck = () => { const t = canvas(256, 256, (c) => { c.fillStyle = '#808080'; c.fillRect(0, 0, 256, 256); grain(c, 256, 256, 90, 31) }); t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(9, 6); return t }

export class Desk {
  group = new THREE.Group()
  props: Prop[] = []
  private mats: Record<'wide' | 'tall', THREE.Mesh>
  /** the small stack level each sheet sits on, so overlaps never flicker */
  private level = 0.003

  constructor() {
    const wood = tex('tex/wood.webp')
    wood.wrapS = wood.wrapT = THREE.RepeatWrapping; wood.repeat.set(4.6, 3.7)
    const edge = canvas(256, 256, (c) => { const f = c.createRadialGradient(128, 128, 62, 128, 128, 126); f.addColorStop(0, '#fff'); f.addColorStop(0.55, '#bbb'); f.addColorStop(1, '#000'); c.fillStyle = f; c.fillRect(0, 0, 256, 256) })
    edge.colorSpace = THREE.NoColorSpace
    const top = new THREE.Mesh(new THREE.PlaneGeometry(50, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: wood, bumpMap: wood, bumpScale: 1.4, roughness: 0.6, envMapIntensity: 0.15, alphaMap: edge, transparent: true }))
    top.position.set(0, 0, -1); top.receiveShadow = true; top.renderOrder = -5; this.group.add(top)

    this.mats = { wide: cuttingMat(12.6, 8.4), tall: cuttingMat(6.9, 8.6) }
    for (const m of Object.values(this.mats)) { m.receiveShadow = true; m.castShadow = true; this.group.add(m) }
    this.mats.wide.rotation.y = 0.025; this.mats.tall.rotation.y = -0.03

    const S = (n: string, w: number, seed: number, b = 0, c = 0.09) => sheet(n, w, seed, b, c)
    const add = (obj: THREE.Object3D, wide: Place, tall: Place, y = 0, aside?: number, foot?: THREE.Mesh) => { const g = new THREE.Group(); obj.position.y += y; g.add(obj); if (foot) { foot.position.y = y ? 0.056 : 0.006; g.add(foot) } this.props.push({ obj: g, wide, tall, aside }); this.group.add(g) }
    const flat = (obj: THREE.Object3D, wide: Place, tall: Place, on = 0, aside?: number) => add(obj, wide, tall, on + (this.level += 0.0035), aside)

    add(vinyl(), [6.9, -4.3, 0.5], [3.1, -6.6, 0.4], 0, undefined, contact(4.85, 4.85, 0.2, 0.4, 2.4))
    const stain = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: tex('art/coffee-stain.webp'), transparent: true, opacity: 0.8, depthWrite: false }))
    stain.receiveShadow = true; stain.renderOrder = -4; add(stain, [4.3, -4.75, 0.4], [-0.6, 5.0, 0.4], 0.004)
    // loose work, lowest first
    flat(S('lp-sk-pages', 3.3, 2, 0.08), [-6.4, 1.9, 0.14], [-3.4, 3.7, 0.2], 0.05)
    flat(S('ju-gold', 2.1, 5, 0.1), [-7.2, 4.1, -0.2], null)
    flat(S('hw-sheet', 1.9, 6), [6.9, 3.6, -0.24], [3.3, 5.5, -0.2], 0.05)
    flat(S('lp-poster', 2.15, 7, 0.09), [-3.75, 2.7, 0.16], [-2.0, 5.2, 0.12], 0.05)
    flat(S('whj-fan', 2.9, 8, 0.12), [2.5, -4.5, -0.1], [1.3, -4.4, -0.12], 0.05)
    flat(S('nxt-label', 1.35, 9), [4.55, 3.3, 0.2], [2.9, 3.6, 0.22], 0.05)
    flat(S('lp-sk-word', 2.3, 10, 0.05), [-2.6, -3.9, 0.08], [-2.9, -2.6, 0.1], 0.05)
    flat(S('zl-tag', 0.95, 11, 0, 0.02), [-3.05, -1.55, -0.32], [-2.75, 0.4, -0.2], 0.05, -4.75)
    flat(S('stamp-united', 0.95, 12), [2.62, 3.05, -0.18], [0.9, 4.1, -0.2], 0.05)
    flat(S('stamp-future', 0.95, 13), [3.3, 3.75, 0.16], [1.75, 4.65, 0.14], 0.05)
    flat(S('stamp-peace', 0.95, 14), [2.45, 4.2, 0.05], [0.75, 5.3, 0.06], 0.05)
    flat(S('note-a', 1.25, 16, 0, 0.12), [3.0, -2.55, 0.1], [2.75, -1.3, 0.1], 0.05)
    flat(S('fr-stickers', 1.5, 17), [8.3, 1.2, 0.35], null)

    add(laptop(), [-5.95, -1.95, 0.3], [-1.45, -5.95, 0.16], 0.052, -7.0, contact(4.5, 3.15, 0.5, 0.7))
    add(phone(), [3.6, 0.35, -0.12], [2.85, 1.35, -0.14], 0.05, 4.75, contact(1.15, 2.42, 0.26, 0.6))
    add(cup(), [5.15, -1.9, 0], [2.7, -3.35, -0.5], 0.05, undefined, contact(1.02, 1.02, 0.4, 0.7, 0.5))
    add(friesPack(), [6.05, 0.95, 0.42], [-3.35, 1.2, 0.5], 0.052, 6.9, contact(1.3, 2.3, 0.36, 0.65, 0.05))
    add(swatches(), [-3.6, 0.55, 0.22], null, 0.05, -5.0)
    add(pencil(C.crimson), [-2.4, 0.9, 1.44], [-2.15, 1.7, 1.42], 0.05, -3.85, contact(3.4, 0.06, 0.13, 0.6, 0.03))
    add(pencil(C.lime, 2.5), [0.4, 3.35, 0.13], [-0.6, 3.05, 0.1], 0.05, undefined, contact(3.0, 0.06, 0.13, 0.6, 0.03))
    add(pencil(C.pink, 2.2), [-5.9, 0.75, 0.5], [1.6, -5.6, -0.5], 0.05, undefined, contact(2.7, 0.06, 0.13, 0.6, 0.03))
    const er = new THREE.Mesh(roundedSlab(0.72, 0.42, 0.22, 0.07, 0.04), std('#F6F1EC', 0.85)); shadowed(er)
    const sleeve = new THREE.Mesh(roundedSlab(0.46, 0.44, 0.235, 0.04, 0.02), std(C.deep, 0.7)); sleeve.position.x = 0.14; const e = new THREE.Group(); e.add(er, shadowed(sleeve)); add(e, [1.9, -3.1, 0.5], [2.0, 2.9, 0.5], 0.05, undefined, contact(0.72, 0.42, 0.15, 0.6, 0.06))
  }

  layout(tall: boolean) {
    this.mats.wide.visible = !tall; this.mats.tall.visible = tall
    for (const p of this.props) { const q = tall ? p.tall : p.wide; p.obj.visible = !!q; if (q) { p.obj.position.set(q[0], 0, q[1]); p.obj.rotation.y = q[2] } }
    this.tall = tall
  }
  private tall = false

  /** make room: nearby things are nudged outward as the cover swings open */
  makeRoom(open: number) {
    if (this.tall) return
    for (const p of this.props) if (p.aside !== undefined && p.wide) p.obj.position.x = lerp(p.wide[0], p.aside, smooth(open * 1.4))
  }
}
