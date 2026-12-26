import * as THREE from 'three'
import { C } from '../palette'
import { clamp, lerp, smooth } from '../journey'
import { roundedSlab } from './desk'
import { asset, canvas, contact, grain, rand, tex } from './textures'
import { layoutTitle } from '../content/title-strokes'

export interface BookFormat { w: number; h: number; set: 'wide' | 'tall'; single: boolean }
export interface Tab { label: string; color: string; ink: string; page: number }

interface Leaf { tex: THREE.Texture; ready: boolean; blob?: Blob; bmp?: ImageBitmap; gone?: boolean }

const SEG = 36, ROWS = 24, BOARD = 0.055, BLOCK = 0.34

/**
 * The sketchbook. A real stack of sheets: a hinged cover, two page blocks whose thickness
 * trades places as you read, and one bendable leaf that carries whichever sheet is turning.
 */
export class Book {
  group = new THREE.Group()
  /** nib target surface: the cover title plane, for the pen */
  title!: { mesh: THREE.Mesh; toLocal: (x: number, y: number) => THREE.Vector3; path: PenPath }
  fmt!: BookFormat
  leaves = 1
  tabs: { mesh: THREE.Mesh; step: number }[] = []
  onChange: () => void = () => {}

  private cover = new THREE.Group()
  private band!: THREE.Mesh
  private blockR!: THREE.Mesh; private blockL!: THREE.Mesh; private spine!: THREE.Mesh
  private left!: THREE.Mesh; private right!: THREE.Mesh
  private leafF!: THREE.Mesh; private leafB!: THREE.Mesh; private leafGeo!: THREE.BufferGeometry
  private inside!: THREE.Mesh; private footL!: THREE.Mesh
  private pages: string[] = []
  private store = new Map<string, Leaf>()
  private blank: THREE.Texture
  private ink!: { cv: HTMLCanvasElement; tex: THREE.CanvasTexture; drawn: number }
  private maxAniso = 8
  private top = { left: 0, right: 0 }
  surface(side: 'left' | 'right') { return this.top[side] }

  constructor(private renderer: THREE.WebGLRenderer) {
    this.maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy())
    this.blank = canvas(700, 900, (c, w, h) => {
      c.fillStyle = C.paper; c.fillRect(0, 0, w, h); grain(c, w, h, 5)
      c.fillStyle = 'rgba(120,108,100,.34)'; for (let x = 18; x < w; x += 25) for (let y = 18; y < h; y += 25) { c.beginPath(); c.arc(x, y, 1.6, 0, 7); c.fill() }
    })
  }

  build(fmt: BookFormat, pages: string[], tabs: Tab[]) {
    this.group.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose() })
    this.group.clear(); this.cover = new THREE.Group()
    this.store.forEach((s) => this.drop(s)); this.store.clear()
    this.fmt = fmt; this.pages = pages
    const { w, h } = fmt
    this.leaves = fmt.single ? pages.length - 1 : pages.length / 2 - 1

    const cloth = canvas(1024, 1024, (c, W, H) => {
      c.fillStyle = C.crimson; c.fillRect(0, 0, W, H); const r = rand(21)
      const weave = document.createElement('canvas'); weave.width = weave.height = 192; const q = weave.getContext('2d')!
      for (let y = 0; y < 192; y += 2) for (let x = 0; x < 192; x += 2) { const over = ((x + y) >> 1) % 2; q.fillStyle = over ? `rgba(255,120,110,${0.05 + r() * 0.09})` : `rgba(60,0,4,${0.05 + r() * 0.12})`; q.fillRect(x, y, 2, 2) }
      c.fillStyle = c.createPattern(weave, 'repeat')!; c.fillRect(0, 0, W, H)
      for (let i = 0; i < 60; i++) { const x = r() * W, y = r() * H, a = 120 + r() * 240; const f = c.createRadialGradient(x, y, 0, x, y, a); f.addColorStop(0, r() > 0.5 ? 'rgba(90,0,6,.045)' : 'rgba(255,120,110,.035)'); f.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = f; c.fillRect(x - a, y - a, a * 2, a * 2) }
      c.lineCap = 'round'; for (let i = 0; i < 24; i++) { const x = r() * W, y = r() * H, a = r() * 6.3, l = 8 + r() * 50; c.strokeStyle = `rgba(255,190,180,${0.08 + r() * 0.14})`; c.lineWidth = 0.8 + r(); c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke() }
      // the pressed groove where the cover bends
      const at = ((-(w + 0.09) / 2 + 0.25) / 5.7 + 0.5) * W, f = c.createLinearGradient(at - 9, 0, at + 11, 0); for (const [q, k] of [[0, 'rgba(50,0,4,0)'], [0.32, 'rgba(50,0,4,.42)'], [0.55, 'rgba(50,0,4,.10)'], [0.74, 'rgba(255,150,140,.26)'], [1, 'rgba(255,150,140,0)']] as [number, string][]) f.addColorStop(q, k)
      c.fillStyle = f; c.fillRect(at - 9, 0, 20, H)
      grain(c, W, H, 6)
    })
    cloth.wrapS = cloth.wrapT = THREE.RepeatWrapping
    const linen = tex('tex/cloth.webp', false); linen.wrapS = linen.wrapT = THREE.RepeatWrapping; linen.repeat.set(5, 5)
    const clothMat = new THREE.MeshStandardMaterial({ map: cloth, bumpMap: linen, bumpScale: 2.2, roughness: 0.84, envMapIntensity: 0.08 })
    const board = (bw: number) => {
      const g = roundedSlab(bw, h + 0.16, BOARD, 0.11, 0.014), p = g.attributes.position, uv = g.attributes.uv
      const cx = -bw / 2 + 0.11, cz = (h + 0.16) / 2 - 0.11
      for (let i = 0; i < p.count; i++) { // square at the hinge, rounded only where a hand would hold it
        const dx = p.getX(i) - cx, z = p.getZ(i), dz = Math.abs(z) - cz
        if (dx < 0 && dz > 0) { const f = Math.hypot(dx, dz) / Math.max(-dx, dz); p.setX(i, cx + dx * f); p.setZ(i, Math.sign(z) * (cz + dz * f)) }
      }
      g.computeVertexNormals()
      for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 5.7 + 0.5, p.getZ(i) / 5.7 + 0.5) // one piece of cloth, no seams
      return g
    }
    const mesh = (g: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D = this.group) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; parent.add(o); return o }

    const back = mesh(board(w + 0.09), clothMat); back.position.set((w + 0.09) / 2, 0, 0)
    this.spine = mesh(new THREE.CylinderGeometry(0.5, 0.5, h + 0.16, 24, 1, true, Math.PI, Math.PI).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ map: cloth, roughness: 0.82, envMapIntensity: 0.35, side: THREE.DoubleSide }))

    // page blocks: unit-height boxes, scaled as sheets move across
    const edges = canvas(64, 256, (c) => { c.fillStyle = '#EFEAE2'; c.fillRect(0, 0, 64, 256); const r = rand(2); for (let y = 0; y < 256; y += 3) { c.fillStyle = `rgba(110,90,80,${0.08 + r() * 0.26})`; c.fillRect(0, y, 64, 1) } })
    const em = new THREE.MeshLambertMaterial({ map: edges }), cap = new THREE.MeshLambertMaterial({ color: '#ffffff' })
    // the fore-edge is never perfectly square: a few sheets stand a hair proud of the one on top
    const proud = canvas(1024, 4, (c) => { c.fillStyle = C.paper; c.fillRect(0, 0, 1024, 4); for (const [x, a] of [[1014, 0.5], [1017.5, 0.32], [1020.5, 0.42]]) { c.fillStyle = `rgba(96,78,70,${a})`; c.fillRect(x, 0, 1.3, 4) } }); cap.map = proud
    const bg = new THREE.BoxGeometry(w + 0.036, 1, h).translate((w + 0.036) / 2, 0.5, 0)
    this.blockR = mesh(bg, [em, em, cap, cap, em, em] as unknown as THREE.Material)
    const bl = bg.clone().translate(-w - 0.036, 0, 0); { const uv = bl.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i)) }
    this.blockL = mesh(bl, [em, em, cap, cap, em, em] as unknown as THREE.Material)

    // page surfaces share the leaf's grid so they line up perfectly at rest
    const pageMat = (side: THREE.Side) => new THREE.MeshLambertMaterial({ map: this.blank, vertexColors: true, side })
    this.right = mesh(this.grid(false, 0), pageMat(THREE.FrontSide)); this.left = mesh(this.grid(true, 1), pageMat(THREE.BackSide))
    this.leafGeo = this.grid(false, 0)
    const backGeo = new THREE.BufferGeometry(); backGeo.setIndex(this.leafGeo.index); for (const k of ['position', 'normal', 'color']) backGeo.setAttribute(k, this.leafGeo.attributes[k])
    const uvb = this.leafGeo.attributes.uv.clone(); for (let i = 0; i < uvb.count; i++) uvb.setX(i, 1 - uvb.getX(i)); backGeo.setAttribute('uv', uvb)
    // paper is translucent: a standing sheet glows with the light behind it instead of going grey
    const leafMat = (side: THREE.Side) => { const m = pageMat(side); m.emissive.set('#ffeedd'); m.emissiveMap = this.blank; m.emissiveIntensity = 0; return m }
    this.leafF = mesh(this.leafGeo, leafMat(THREE.FrontSide)); this.leafB = mesh(backGeo, leafMat(THREE.BackSide))
    this.leafF.frustumCulled = this.leafB.frustumCulled = false; this.leafB.castShadow = false
    this.right.castShadow = this.left.castShadow = false

    // front cover, hinged at the spine
    const front = mesh(board(w + 0.09), clothMat, this.cover); front.position.set((w + 0.09) / 2, 0, 0)
    this.inside = mesh(new THREE.PlaneGeometry(w, h).rotateZ(Math.PI).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({ map: this.blank }), this.cover)
    this.inside.position.set(w / 2, -0.003, 0); this.inside.castShadow = false
    this.group.add(this.cover)
    const foot = contact(w + 0.09, h + 0.16, 0.42, 0.75, 0.1); foot.position.set((w + 0.09) / 2, 0.007, 0); this.group.add(foot)
    this.footL = contact(w + 0.09, h + 0.16, 0.3, 0.6, 0.1); this.footL.position.set(-(w + 0.13) / 2, 0.006, 0); this.group.add(this.footL)
    this.buildTitle(w, h)
    this.band = mesh(new THREE.BoxGeometry(0.13, 0.02, h + 0.19), new THREE.MeshStandardMaterial({ color: C.ink, roughness: 0.7, envMapIntensity: 0.4 }))

    // index tabs, glued to the first page of each project
    this.tabs = tabs.map((t, i) => {
      const n = tabs.length, th = Math.min(0.46, (h * 0.86) / n)
      const map = canvas(160, 300, (c, W, H) => {
        c.fillStyle = t.color; c.beginPath(); c.roundRect(0, 0, W, H, 26); c.fill()
        c.save(); c.translate(W * 0.5, H / 2); c.rotate(Math.PI / 2); c.fillStyle = t.ink; c.font = '600 50px "Kufam Variable", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t.label, 0, 0); c.restore()
      })
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.34, th * 0.93).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map, alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide }))
      m.castShadow = true; m.position.z = -h / 2 + h * 0.07 + th * (i + 0.5); m.userData.page = t.page
      this.group.add(m)
      return { mesh: m, step: fmt.single ? t.page : Math.floor(t.page / 2) }
    })
  }

  private grid(mirror: boolean, t: number) {
    const { w, h } = this.fmt, g = new THREE.BufferGeometry(), n = (SEG + 1) * (ROWS + 1)
    const pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), col = new Float32Array(n * 3), idx: number[] = []
    for (let j = 0, k = 0; j <= ROWS; j++) for (let i = 0; i <= SEG; i++, k++) {
      const s = i / SEG; uv.set([mirror ? 1 - s : s, 1 - j / ROWS], k * 2)
      const c = 0.70 + 0.30 * smooth(s / 0.13) - 0.02 * smooth((s - 0.9) / 0.1); col.set([c, c * 0.995, c * 0.99], k * 3)
      if (i < SEG && j < ROWS) { const a = k, b = k + 1, d = k + SEG + 1, e = d + 1; idx.push(a, d, b, b, d, e) }
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3))
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx)
    void w; void h
    this.bend(g, t, [0, 0])
    return g
  }

  /**
   * Shape a sheet at turn amount t (0 lies right, 1 lies left). It is held at one point of its free edge and rolls
   * over a slanted crease half way between where that point was and where it is now, the way paper does.
   * `at` is where it is held (0 top, 1 bottom), `drift` how far that point has moved up or down, in page heights.
   */
  private bend(g: THREE.BufferGeometry, t: number, floor: [number, number], at = 1, drift = 0) {
    const { w, h } = this.fmt, p = g.attributes.position as THREE.BufferAttribute, ds = w / SEG
    const cv = at * h; let pu = w * (1 - 2 * t), pv = cv + drift * h
    // paper does not stretch: the held point keeps its distance from both ends of the spine
    for (const end of [0, h]) { const far = Math.hypot(w, cv - end), now = Math.hypot(pu, pv - end); if (now > far) { pu *= far / now; pv = end + ((pv - end) * far) / now } }
    let nu = w - pu, nv = cv - pv; const d = Math.hypot(nu, nv); if (d > 1e-5) { nu /= d; nv /= d } else { nu = 1; nv = 0 }
    const r = Math.min(w * 0.135, h * 0.1) * Math.pow(Math.sin(Math.PI * clamp(d / (2 * w))), 0.75)
    const reach = Math.min((d + Math.PI * r) / 2, w * nu + (cv - 0) * nv, w * nu + (cv - h) * nv) // the crease never crosses the binding
    for (let j = 0, k = 0; j <= ROWS; j++) {
      const v = (j / ROWS) * h
      for (let i = 0; i <= SEG; i++, k++) {
        const u = i * ds, past = r > 1e-4 || d > 1e-5 ? reach + (u - w) * nu + (v - cv) * nv : -1
        let x = u, z = v, up = 0
        if (past > 0) {
          const a = r > 1e-5 ? past / r : 9, move = a < Math.PI ? r * Math.sin(a) - past : Math.PI * r - 2 * past
          x += move * nu; z += move * nv; up = a < Math.PI ? r * (1 - Math.cos(a)) : 2 * r
        }
        // how a resting page dips to the spine, and the two stacks it can lie on
        const e = Math.abs(x), dip = -0.05 * Math.exp(-e / 0.13) + 0.034 * Math.exp(-Math.pow((e - 0.46) / 0.34, 2))
        const base = lerp(lerp(floor[0], floor[1], smooth((t - 0.34) / 0.5)), x > 0 ? floor[0] : floor[1], clamp(e / ds))
        p.setXYZ(k, x, base + dip * (1 - smooth(up / 0.12)) + up, z - h / 2)
      }
    }
    p.needsUpdate = true; g.computeVertexNormals()
  }

  /* ------------------------------------------------------------ page textures */

  private rightPage(i: number) { return this.fmt.single ? this.pages[i] : this.pages[2 * i + 1] }
  private leftPage(i: number) { return this.fmt.single ? (i === 0 ? undefined : '') : this.pages[2 * i] }

  /** a page picture: fetched, then unpacked, then handed to the graphics card. Only the first may happen while a page turns */
  private unpack(s: Leaf) {
    const blob = s.blob; if (!blob) return; s.blob = undefined; this.unpacking++
    createImageBitmap(blob, { imageOrientation: 'flipY', premultiplyAlpha: 'none' }).then((bmp) => { if (s.gone) bmp.close(); else { s.bmp = bmp; this.onChange() } }).catch(() => {}).finally(() => { this.unpacking-- })
  }
  private upload(s: Leaf) {
    const bmp = s.bmp!; s.tex.image = bmp; s.tex.needsUpdate = true; this.renderer.initTexture(s.tex); s.ready = true
    s.tex.image = { width: bmp.width, height: bmp.height }; bmp.close(); s.bmp = undefined // the card has its own copy now
  }
  private unpacking = 0

  /** one step of preparing coming pages; called only while nothing moves, so a turn is never interrupted */
  settle() {
    for (const s of this.store.values()) if (s.bmp) { this.upload(s); return }
    if (!this.unpacking) for (const s of this.store.values()) if (s.blob) { this.unpack(s); return }
  }

  private page(id?: string, need = true): THREE.Texture {
    if (!id) return this.blank
    let s = this.store.get(id)
    if (!s) {
      const t = new THREE.Texture(); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = this.maxAniso; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter
      const slot: Leaf = (s = { tex: t, ready: false }); this.store.set(id, s)
      fetch(asset(`pages/${this.fmt.set}/${id}.webp`)).then((r) => { if (!r.ok) throw r.status; return r.blob() }).then((b) => { if (!slot.gone) { slot.blob = b; this.onChange() } }).catch(() => { /* a missing page simply stays blank paper */ })
    }
    if (need && !s.ready) { if (s.bmp) this.upload(s); else this.unpack(s) }
    return s.ready ? s.tex : this.blank
  }
  ready(i: number) { const a = this.rightPage(i), b = this.leftPage(i); return [a, b].every((id) => !id || this.store.get(id)?.ready) }

  private set(m: THREE.Mesh, t: THREE.Texture) { const mat = m.material as THREE.MeshLambertMaterial; if (mat.map !== t) { mat.map = t; if (mat.emissiveMap) mat.emissiveMap = t } }

  private drop(s: Leaf) { s.gone = true; s.tex.dispose(); s.bmp?.close(); s.bmp = s.blob = undefined }

  /** keep a small window of pages in memory: enough to flip quickly, little enough for phones */
  private window(v: number) {
    const c = Math.round(v), keep = new Set<string>(this.fmt.single ? [] : [this.pages[0]]) // the inside cover stays
    const order = [0, 1, -1, 2, -2, 3]
    for (const o of order) { const i = c + o; if (i < 0 || i > this.leaves) continue; for (const id of [this.rightPage(i), this.leftPage(i)]) if (id) { keep.add(id); this.page(id, false) } }
    for (const [id, s] of this.store) if (!keep.has(id)) { this.drop(s); this.store.delete(id) }
  }

  /* ------------------------------------------------------------ pose */

  update(open: number, page: number, write: number, hold = { at: 1, drift: 0 }) {
    const { w } = this.fmt, L = this.leaves
    const done = L ? page / L : 0, k = Math.floor(clamp(page, 0, L - 1e-6)), t = clamp(page - k)
    const o = smooth(open)
    const tR = Math.max(0.08, BLOCK * (1 - done * 0.8)), tL = Math.max(0.075, BLOCK * done * 0.92)
    this.blockR.scale.y = tR - 0.06; this.blockR.position.y = BOARD
    this.blockL.scale.y = tL - 0.06; this.blockL.position.y = BOARD; this.blockL.visible = page > 0.999 && open > 0.98 // until the first leaf has landed the inside of the cover shows
    const yR = BOARD + tR + 0.004, yL = BOARD + (this.blockL.visible ? tL : 0) + 0.004
    this.top = { left: yL, right: yR }

    // cover: hinge sinks as it swings, then lies flat on the desk
    const hinge = lerp(BOARD + BLOCK + 0.012, BOARD - 0.004, smooth(o * 1.1))
    this.cover.position.set(lerp(0, -0.02, o), hinge, 0)
    this.cover.rotation.z = Math.PI * o
    this.footL.visible = o > 0.6; (this.footL.material as THREE.MeshBasicMaterial).opacity = 0.6 * smooth((o - 0.6) / 0.4)
    this.spine.scale.set(lerp(0.16, 0.02, o), lerp((BLOCK + BOARD * 2) * 1.0, BOARD, o), 1)
    this.spine.position.set(0.015, lerp((BLOCK + BOARD * 2) / 2, BOARD / 2, o), 0)
    // the elastic slips off before the cover lifts
    const off = smooth(open * 5); this.band.visible = off < 1
    this.band.position.set(w * 0.88 + off * 0.75, BOARD * 2 + BLOCK + 0.022 - off * 0.05, 0); this.band.scale.y = 1

    this.right.position.y = yR; this.left.position.y = yL
    this.left.visible = open > 0.985 && done > 0.0001 && (page >= 1 || t > 0.999)
    const turning = t > 0.0005 && t < 0.9995
    this.leafF.visible = this.leafB.visible = turning
    if (open > 0.001) {
      this.window(page)
      if (!this.fmt.single) this.set(this.inside, this.page(this.pages[0]))
      this.set(this.right, this.page(this.rightPage(turning ? k + 1 : Math.round(page))))
      this.set(this.left, this.page(this.leftPage(turning ? k : Math.round(page)) || undefined))
      if (turning) {
        this.set(this.leafF, this.page(this.rightPage(k))); this.set(this.leafB, this.page(this.leftPage(k + 1) || undefined))
        const glow = Math.sin(Math.PI * t); (this.leafB.material as THREE.MeshLambertMaterial).emissiveIntensity = 0.1 * glow
        this.bend(this.leafGeo, t, [yR + 0.007, (k ? yL : BOARD + tL * t + 0.004) + 0.007], hold.at, hold.drift)
        ;(this.leafB.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true
      }
    } else if (open === 0 && this.store.size === 0 && write > 0) this.window(0) // warm up while the pen writes

    for (const tb of this.tabs) {
      const flipped = page > tb.step - 0.5 && !this.fmt.single, x = w + 0.17
      const near = clamp((page - (tb.step - 1)) * 1)
      const side = this.fmt.single ? 1 : near <= 0 ? 1 : near >= 1 ? -1 : 0
      tb.mesh.visible = side !== 0 && (side > 0 || open > 0.98) && !(this.fmt.single && page > tb.step)
      tb.mesh.position.x = side >= 0 ? x : -x
      tb.mesh.scale.x = side >= 0 ? 1 : 1
      tb.mesh.position.y = side >= 0 ? BOARD + tR * 0.5 : BOARD + tL * 0.5
      void flipped
    }
    this.drawInk(write)
  }

  /* ------------------------------------------------------------ title ink */

  private buildTitle(w: number, h: number) {
    const lay = layoutTitle(), W = w * 0.74, H = (W * lay.height) / lay.width, px = 1000, py = Math.round((px * lay.height) / lay.width), pad = 44
    const cv = document.createElement('canvas'); cv.width = px + pad * 2; cv.height = py + pad * 2
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = this.maxAniso
    const sx = W / px, geo = new THREE.PlaneGeometry(cv.width * sx, cv.height * sx).rotateX(-Math.PI / 2)
    const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: t, transparent: true, depthWrite: false })); m.receiveShadow = true; m.renderOrder = 2
    const cx = w * 0.47, cz = -h * 0.10
    m.position.set(cx, BOARD + 0.003, cz); this.cover.add(m)
    const path = new PenPath(lay.strokes, px / lay.width)
    this.ink = { cv, tex: t, drawn: -1 }
    this.title = { mesh: m, path, toLocal: (x, y) => new THREE.Vector3(cx + (x - px / 2) * sx, BOARD + 0.004, cz + (y - py / 2) * sx) }
    void H
  }

  private drawInk(write: number) {
    const { cv, tex: t } = this.ink, path = this.title.path, upto = path.at(write).len
    if (upto === this.ink.drawn) return
    const c = cv.getContext('2d', { willReadFrequently: true })!; const pad = 44 // kept in main memory: it is re-uploaded as the pen moves
    let from = this.ink.drawn
    if (upto < from || from < 0) { c.clearRect(0, 0, cv.width, cv.height); from = 0 }
    c.strokeStyle = C.paper; c.fillStyle = C.paper; c.lineCap = 'round'; c.lineJoin = 'round'
    // only the new ink is drawn, segment by segment, along the real letter path
    path.segments(from, upto, (ax, ay, bx, by, wd) => { c.lineWidth = wd; c.beginPath(); c.moveTo(ax + pad, ay + pad); c.lineTo(bx + pad, by + pad); c.stroke() })
    this.ink.drawn = upto; t.needsUpdate = true
  }

  /** world position of the nib, and whether it touches the cover */
  nib(write: number, out: THREE.Vector3) {
    const a = this.title.path.at(write), v = this.title.toLocal(a.x, a.y); v.y += a.lift * 0.22
    out.copy(this.cover.localToWorld(v)); return a
  }
}

/** Title strokes sampled to a polyline with hand-like timing: slow in tight curves, hops between letters. */
export class PenPath {
  private pts: { x: number; y: number; len: number; t: number; w: number; pen: boolean }[] = []
  private total = 0; private time = 0

  constructor(strokes: string[], scale: number) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', 'path')
    let prev: { x: number; y: number } | null = null
    strokes.forEach((d) => {
      el.setAttribute('d', d); const L = el.getTotalLength(), n = Math.max(4, Math.ceil(L / 9)), raw: { x: number; y: number }[] = []
      for (let i = 0; i <= n; i++) { const p = el.getPointAtLength((L * i) / n); raw.push({ x: p.x * scale, y: p.y * scale }) }
      if (prev) { const hop = Math.hypot(raw[0].x - prev.x, raw[0].y - prev.y); this.time += 70 + hop * 0.42 }
      raw.forEach((p, i) => {
        const a = raw[Math.max(0, i - 2)], b = raw[Math.min(n, i + 2)]
        let turn = Math.abs(Math.atan2(b.y - p.y, b.x - p.x) - Math.atan2(p.y - a.y, p.x - a.x)); if (turn > Math.PI) turn = 2 * Math.PI - turn
        const seg = i ? Math.hypot(p.x - raw[i - 1].x, p.y - raw[i - 1].y) : 0
        const ends = Math.min(1, 0.45 + Math.min(i, n - i) * 0.12)
        this.total += seg; if (i) this.time += (seg * (0.55 + turn * 1.5)) / ends
        const press = 1 - Math.min(turn, 0.6) * 0.18 + Math.sin(this.total * 0.013) * 0.05
        this.pts.push({ ...p, len: this.total, t: this.time, w: 74 * scale * press * (0.86 + 0.14 * ends), pen: i > 0 })
      })
      prev = raw[raw.length - 1]
    })
  }

  at(f: number) {
    const T = clamp(f) * this.time, P = this.pts; let lo = 0, hi = P.length - 1
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (P[m].t <= T) lo = m; else hi = m }
    const a = P[lo], b = P[hi], k = clamp((T - a.t) / Math.max(1e-6, b.t - a.t))
    const hop = !b.pen && f < 1, e = hop ? smooth(k) : k
    return { x: lerp(a.x, b.x, e), y: lerp(a.y, b.y, e), len: hop ? a.len : lerp(a.len, b.len, k), lift: hop ? Math.sin(Math.PI * k) : 0, down: f > 0 && f < 1 }
  }

  segments(from: number, to: number, draw: (ax: number, ay: number, bx: number, by: number, w: number) => void) {
    const P = this.pts
    for (let i = 1; i < P.length; i++) {
      const a = P[i - 1], b = P[i]
      if (!b.pen || b.len <= from - 6) continue
      if (a.len >= to) break
      const k = clamp((to - a.len) / Math.max(1e-6, b.len - a.len)); draw(a.x, a.y, lerp(a.x, b.x, k), lerp(a.y, b.y, k), b.w)
    }
  }
}
