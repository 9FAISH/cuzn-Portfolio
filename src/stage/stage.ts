import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { C } from '../palette'
import { clamp, type Journey, lerp, range, smooth, STAGE } from '../journey'
import { Clouds } from './clouds'
import { Desk } from './desk'
import { Book, type BookFormat, type Tab } from './book'
import { Pen } from './pen'
import { makeRibbon } from './ribbon'
import { setTextureListener } from './textures'

const FOV = 30, TAN = Math.tan((FOV / 2) * (Math.PI / 180))
interface Key { u: number; x: number; y: number; z: number; pitch: number }
export interface View { w: number; h: number; top: number; bottom: number; side: number; fmt: BookFormat; pageScale: number }

export class Stage {
  renderer: THREE.WebGLRenderer
  scene = new THREE.Scene()
  camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 420)
  clouds: Clouds; desk = new Desk(); book: Book; pen = new Pen()
  view!: View
  private ribbon: THREE.Mesh
  dirty = true
  private lamp: THREE.SpotLight; private gobo: { cv: HTMLCanvasElement; tex: THREE.CanvasTexture; leaf: HTMLCanvasElement; last: number }
  private keys: Key[] = []
  private read = { z: 0, s: 100 }
  private nib = new THREE.Vector3()
  private shadowStamp = ''
  private env: THREE.Texture

  constructor(canvas: HTMLCanvasElement, small: boolean, skyPixels: number) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
    const r = this.renderer
    r.toneMapping = THREE.NoToneMapping // artwork must keep its true colours
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false
    r.localClippingEnabled = true // the bookmark disappears between the sheets
    r.setClearColor(new THREE.Color(C.sky))
    setTextureListener(() => { this.dirty = true; this.shadowStamp = ''; this.artwork++ })

    const pm = new THREE.PMREMGenerator(r); this.env = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose()
    this.scene.fog = new THREE.Fog(new THREE.Color('#EFE3E9'), 26, 74)

    // Light is calibrated so white paper facing up renders as (almost exactly) its own colour.
    // A warm sun and a cool sky: each is tinted, their sum on the page is neutral, so only shadows show the blue.
    const rgb = (r: number, g: number, b: number) => new THREE.Color().setRGB(r, g, b, THREE.LinearSRGBColorSpace), sun = [1, 0.965, 0.9], share = 0.63, up = 0.779
    this.scene.add(new THREE.HemisphereLight(rgb(1 - share * sun[0], 1 - share * sun[1], 1 - share * sun[2]), rgb(0.36, 0.27, 0.28), Math.PI))
    this.lamp = new THREE.SpotLight(rgb(sun[0], sun[1], sun[2]), (Math.PI * share) / up, 0, 0.44, 0.8, 0)
    this.lamp.position.set(-17, 29.5, -17); this.lamp.target.position.set(0, 0, 0)
    this.lamp.castShadow = true; this.lamp.shadow.mapSize.set(small ? 1536 : 2560, small ? 1536 : 2560); this.lamp.shadow.radius = 5
    this.lamp.shadow.camera.near = 16; this.lamp.shadow.camera.far = 66; this.lamp.shadow.bias = -0.0006; this.lamp.shadow.normalBias = 0.018
    this.scene.add(this.lamp, this.lamp.target)
    this.gobo = this.makeGobo(); this.lamp.map = this.gobo.tex

    this.clouds = new Clouds(small, skyPixels); this.book = new Book(r)
    this.book.onChange = () => { this.dirty = true }
    this.ribbon = makeRibbon(); this.clouds.setThread(this.ribbon)
    this.scene.add(this.ribbon, this.clouds.group, this.desk.group, this.book.group, this.pen.group)
    this.reflect()
  }

  /** Reflections only for objects that have a sheen. Paper and artwork stay free of tint. */
  private reflect() {
    this.scene.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial; for (const x of Array.isArray(m) ? m : [m]) if (x?.isMeshStandardMaterial && !x.envMap) { x.envMap = this.env; x.envMapIntensity *= 0.5; x.needsUpdate = true } })
  }

  /** Palm and window light, as in Zainab's own NXT and turntable photography. */
  private makeGobo() {
    const S = 1024, cv = document.createElement('canvas'); cv.width = cv.height = 320 // it is a soft shadow; small is enough
    const leaf = document.createElement('canvas'); leaf.width = leaf.height = S
    const g = leaf.getContext('2d')!; g.fillStyle = '#000'; g.shadowColor = '#000'; g.shadowBlur = 13; g.shadowOffsetX = S * 2 // soft copies of leaves drawn out of sight
    const frond = (x: number, y: number, a: number, L: number) => {
      g.save(); g.translate(x - S * 2, y); g.rotate(a)
      for (let i = 0; i < 17; i++) for (const s of [-1, 1]) { const p = i / 17, l = L * 0.46 * Math.sin(Math.PI * (0.16 + p * 0.8)); g.save(); g.translate(p * L, p * p * 26); g.rotate(s * (0.95 - p * 0.55)); g.beginPath(); g.ellipse(l / 2, 0, l / 2, 6.4 - p * 2, 0, 0, 7); g.fill(); g.restore() }
      g.restore()
    }
    // the visible desk is roughly the middle third of the projected image
    frond(250, 330, 0.42, 300); frond(330, 210, 1.0, 260); frond(235, 470, 0.05, 210); frond(800, 700, 3.55, 270); frond(760, 330, 2.7, 190)
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace
    tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter
    const soft = document.createElement('canvas'); soft.width = soft.height = 320; soft.getContext('2d')!.drawImage(leaf, 0, 0, 320, 320)
    return { cv, tex, leaf: soft, last: -1 }
  }
  private drawGobo(strength: number, time: number) {
    const key = Math.round(strength * 40) + (strength > 0.02 ? Math.round(time * 12) / 100 : 0)
    if (key === this.gobo.last) return; this.gobo.last = key
    const g = this.gobo.cv.getContext('2d', { willReadFrequently: true })!, S = 320
    g.globalAlpha = 1; g.fillStyle = '#fff'; g.fillRect(0, 0, S, S)
    if (strength > 0.01) { g.globalAlpha = 0.62 * strength; g.save(); g.translate(S / 2, S / 2); g.rotate(Math.sin(time * 0.5) * 0.012); g.scale(1.04, 1.04); g.translate(-S / 2 + Math.sin(time * 0.7), -S / 2); g.drawImage(this.gobo.leaf, 0, 0); g.restore() }
    // the pool of light falls away towards the edges of the desk
    if (strength > 0.01) { const f = g.createRadialGradient(S * 0.47, S * 0.47, S * 0.12, S * 0.5, S * 0.5, S * 0.42); f.addColorStop(0, 'rgba(60,34,40,0)'); f.addColorStop(1, `rgba(60,34,40,${0.4 * strength})`); g.globalAlpha = 1; g.fillStyle = f; g.fillRect(0, 0, S, S) }
    this.gobo.tex.needsUpdate = true
  }

  private below() { return [this.desk.group, this.book.group, this.pen.group] }
  /** the sky comes first; what lies under it waits, unseen, until it is ready */
  async prepareSky(j: Journey) {
    for (const g of this.below()) g.visible = false
    await this.clouds.prepare(this.renderer)
    const c = this.camera, k = this.sample(1); c.position.set(k.x, k.y, k.z); c.rotation.set((-k.pitch * Math.PI) / 180, 0, 0); c.updateMatrixWorld(); this.clouds.measure(this.renderer, c)
    this.render(j, 0, { x: 0, y: 0 }); this.clouds.restart()
  }
  async prepareDesk() {
    const show = (on: boolean) => { for (const g of this.below()) g.visible = on }
    show(true); const done = this.renderer.compileAsync(this.scene, this.camera).catch(() => {}); show(false)
    await done; show(true); this.dirty = true; this.shadowStamp = ''
  }

  /**
   * Turn a page once behind the still sky: everything the book needs is then compiled, and its cost is known.
   * Returns how much of the full sharpness this device can turn pages at.
   */
  rehearse(j: Journey) {
    const r = this.renderer, gl = r.getContext(), px = new Uint8Array(4), open = Object.assign(Object.create(j) as Journey, { cam: STAGE.open, write: 1, open: 1, page: 0.4, pan: 0 }), still = { x: 0, y: 0 }
    const turn = (page: number) => { open.page = page; this.render(open, 0, still); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px) }
    const seen = this.clouds.freeze(); turn(0); turn(0.4)
    const t = performance.now(); turn(0.5); turn(0.6); turn(0.7); const ms = (performance.now() - t) / 3
    this.clouds.thaw(seen); this.shadowStamp = ''; this.render(j, performance.now() / 1000, still)
    return ms > 13 ? Math.max(0.6, Math.sqrt(13 / ms)) : 1
  }

  /**
   * While the visitor reads, only the book moves. The desk around it is drawn once, kept as a picture, and laid
   * under the book, so turning a page costs a phone or an upright tablet a handful of objects instead of a whole desk.
   */
  private plate?: { tex: THREE.FramebufferTexture; key: string; quad: THREE.Mesh }
  private readingFrame(j: Journey) {
    if (!this.calm || !this.view.fmt.single || this.penHold > 0 || this.penMoving) return false
    const r = this.renderer, size = r.getDrawingBufferSize(new THREE.Vector2()), key = [size.x, size.y, this.camera.position.z.toFixed(4), this.artwork].join()
    const feet = this.book.group.children.filter((o) => o.userData.contact && o.visible) // the shade at its foot belongs to the desk
    const rest = [this.desk.group, this.pen.group, this.clouds.group, ...feet]
    if (this.plate?.key !== key) {
      if (j.page % 1) return false // a leaf in the air would leave its shadow behind
      if (this.plate && (this.plate.tex.image.width !== size.x || this.plate.tex.image.height !== size.y)) { this.plate.tex.dispose(); this.plate.quad.removeFromParent(); (this.plate.quad.material as THREE.Material).dispose(); this.plate = undefined }
      if (!this.plate) {
        const tex = new THREE.FramebufferTexture(size.x, size.y), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))
        const quad = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { t: { value: tex } }, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 u; void main(){ u = position.xy*.5+.5; gl_Position = vec4(position.xy,0.,1.); }', fragmentShader: 'varying vec2 u; uniform sampler2D t; void main(){ gl_FragColor = vec4(texture2D(t,u).rgb,1.); }' }))
        quad.frustumCulled = false; quad.renderOrder = -100; quad.visible = false; this.scene.add(quad); this.plate = { tex, key, quad }
      }
      this.plate.key = key
      r.shadowMap.needsUpdate = true; r.render(this.scene, this.camera) // everything, for the shadows
      const near = [this.ribbon, ...this.book.group.children].filter((o) => o.visible && !o.userData.contact); for (const o of near) o.visible = false
      r.render(this.scene, this.camera); r.copyFramebufferToTexture(this.plate.tex)
      for (const o of near) o.visible = true
      r.shadowMap.needsUpdate = true
    }
    for (const o of rest) o.visible = false
    this.plate.quad.visible = true; r.render(this.scene, this.camera); this.plate.quad.visible = false
    for (const o of rest) o.visible = true
    return true
  }
  /** counts pictures that have arrived, so the kept desk is redrawn with them */
  private artwork = 0

  /** while reading, whatever the open book hides is not drawn, and what lies out of view throws no shadow */
  private put: (() => void)[] = []; private calm = false
  private quiet(on: boolean) {
    if (on === this.calm) return; this.calm = on; this.shadowStamp = ''
    if (!on) { for (const back of this.put) back(); this.put = []; return }
    this.scene.updateMatrixWorld()
    const { fmt, h, top, bottom } = this.view, glide = Math.max(0, fmt.h - (h - top - bottom) / this.read.s)
    const f = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse)), s = new THREE.Sphere(), b = new THREE.Box3()
    const hidden = new THREE.Box3(new THREE.Vector3(fmt.single ? -fmt.w / 2 : -fmt.w, -9, -fmt.h / 2), new THREE.Vector3(fmt.single ? fmt.w / 2 : fmt.w, 0.4, fmt.h / 2)).expandByVector(new THREE.Vector3(-0.06, 0, -0.06))
    for (const g of [this.desk.group, this.pen.group]) g.traverse((o) => {
      const m = o as THREE.Mesh; if (!m.isMesh || !m.visible) return
      if (!m.geometry.boundingBox) m.geometry.computeBoundingBox()
      b.copy(m.geometry.boundingBox!).applyMatrix4(m.matrixWorld)
      if (hidden.containsBox(b)) { m.visible = false; this.put.push(() => { m.visible = true }); return }
      b.getBoundingSphere(s); s.radius += 0.3 + Math.max(0, b.max.y) + glide // room for the shadow it throws, and for a tall page gliding
      if (m.castShadow && !f.intersectsSphere(s)) { m.castShadow = false; this.put.push(() => { m.castShadow = true }) }
    })
  }

  setBook(fmt: BookFormat, pages: string[], tabs: Tab[]) { this.book.build(fmt, pages, tabs); this.reflect() }

  resize(v: View, dpr: number) {
    this.view = v; this.quiet(false)
    this.renderer.setPixelRatio(dpr); this.renderer.setSize(v.w, v.h, false)
    this.camera.aspect = v.w / v.h; this.camera.updateProjectionMatrix()
    const { fmt } = v, aspect = v.w / v.h, tall = aspect < 0.95
    this.desk.layout(tall)
    this.penRest = tall ? [2.35, 2.35, 0.6] : [2.6, 3.85, 0.7]

    // reading: straight above, page(s) fitted into the space the interface leaves free
    const s = v.pageScale, d = v.h / (2 * TAN * s)
    this.read = { z: (v.bottom - v.top) / 2 / s, s }

    // the desk seen from a chair; pulled back until the composition fits the screen shape
    const need = tall ? 7.0 : 13.2, dist = Math.max(need / (2 * TAN * aspect), tall ? 14 : 13.2)
    const p = tall ? 66 : 57, a = (p * Math.PI) / 180, cz = tall ? -0.35 : -0.35
    const hero = { y: dist * Math.sin(a), z: cz + dist * Math.cos(a), pitch: p }
    const cs = Math.min((v.w - v.side * 2) / (fmt.w * (tall ? 1.16 : 1.5)), (v.h - v.top - v.bottom) / (fmt.h * 1.12)), cd = v.h / (2 * TAN * cs)
    const cover = { y: cd * Math.sin((78 * Math.PI) / 180), z: cd * Math.cos((78 * Math.PI) / 180), pitch: 78 }
    this.keys = [
      { u: 0, x: 0, y: 47, z: 34, pitch: 1.5 },
      { u: 0.7, x: 0, y: 43, z: 27, pitch: 11 },
      { u: 1.5, x: 0.4, y: 35, z: 17, pitch: 36 },
      { u: 2.2, x: 0.3, y: Math.max(28, Math.min(34, hero.y * 1.16)), z: hero.z + 3, pitch: p - 3 },
      { u: STAGE.clouds, x: 0, y: tall ? Math.max(hero.y * 1.07, 21) : Math.max(hero.y * 1.35, 21), z: hero.z * (tall ? 1.07 : 1.3), pitch: p },
      { u: STAGE.arrive - 0.35, x: 0, ...hero }, { u: STAGE.arrive, x: 0, ...hero },
      { u: STAGE.approach, x: 0, ...cover }, { u: STAGE.write, x: 0, ...cover },
      { u: STAGE.open, x: 0, y: d + 0.34, z: this.read.z, pitch: 90 }, // 0.34: the page lies on a stack, not on the desk
    ]
    this.dirty = true; this.shadowStamp = ''
  }

  private sample(u: number): Key {
    const K = this.keys; if (u <= K[0].u) return K[0]; if (u >= K[K.length - 1].u) return K[K.length - 1]
    let i = 0; while (u > K[i + 1].u) i++
    const a = K[i], b = K[i + 1], h = b.u - a.u, t = (u - a.u) / h
    const f = (g: (k: Key) => number) => { // monotone cubic: smooth through keys, never overshoots
      const sl = (p: Key, q: Key) => (g(q) - g(p)) / (q.u - p.u), m = sl(a, b)
      const tan = (l: number, r: number) => (l * r <= 0 ? 0 : (2 * l * r) / (l + r))
      const m0 = i ? tan(sl(K[i - 1], a), m) : 0, m1 = i + 2 < K.length ? tan(m, sl(b, K[i + 2])) : 0
      const t2 = t * t, t3 = t2 * t
      return g(a) * (2 * t3 - 3 * t2 + 1) + h * m0 * (t3 - 2 * t2 + t) + g(b) * (3 * t2 - 2 * t3) + h * m1 * (t3 - t2)
    }
    return { u, x: f((k) => k.x), y: Math.exp(f((k) => Math.log(k.y))), z: f((k) => k.z), pitch: f((k) => k.pitch) }
  }

  /** is there ambient motion worth rendering for? */
  ambient(j: Journey) { return !j.reduced && (j.cam < STAGE.approach - 0.02 || (j.write > 0 && j.write < 1)) }

  render(j: Journey, time: number, mouse: { x: number; y: number }) {
    const u = j.cam, { fmt } = this.view
    const o = smooth(j.open)
    const k = this.sample(u)
    const sway = j.reduced ? 0 : 1 - range(u, STAGE.arrive, STAGE.approach)
    this.camera.position.set(k.x + mouse.x * 0.35 * sway, k.y, k.z)
    const pan = (fmt.h - (this.view.h - this.view.top - this.view.bottom) / this.read.s) / 2
    if (pan > 0.02 && u > STAGE.write) this.camera.position.z += lerp(-pan, pan, j.pan) * o // tall pages glide past while you scroll
    this.camera.rotation.set((-k.pitch * Math.PI) / 180, 0, 0)

    // the closed book sits centred; as it opens the spine slides to where it needs to be
    const b = this.book.group, closedX = -(fmt.w + 0.09) / 2, openX = fmt.single ? -fmt.w / 2 : 0
    const settle = smooth(range(u, STAGE.arrive, STAGE.approach + 0.1))
    b.rotation.y = lerp(0.055, 0, settle)
    b.position.set(lerp(closedX * Math.cos(b.rotation.y), openX, o), 0.05, lerp(-closedX * Math.sin(b.rotation.y) * -1, 0, 1) * (1 - settle))
    this.book.update(j.open, j.page, j.write, j.hold)
    ;(this.ribbon.material as THREE.Material).clippingPlanes![0].constant = j.open > 0.01 ? -fmt.h / 2 : 99

    // pen: lifts from the desk, writes, returns
    b.updateMatrixWorld(true)
    this.desk.makeRoom(j.open)
    this.pen.setRest(lerp(this.penRest[0], this.penRest[1], smooth(j.open * 1.4)), this.penRest[2], 1.72)
    const n = this.book.nib(clamp(j.write), this.nib)
    const reach = range(u, STAGE.approach - 0.42, STAGE.approach - 0.06)
    const leave = range(j.write, 0.985, 1) * 1
    this.penHold = j.reduced ? 0 : reach * (1 - this.penLeave(leave))
    this.pen.update(this.penHold, this.nib, n.down ? time : 0)

    this.clouds.update(j.reduced ? 0 : time, this.camera.position, 1 - smooth(range(u, 3.1, 3.7)), smooth(range(u, 1.75, 2.55)))
    this.drawGobo(1 - smooth(range(u, STAGE.approach - 0.2, STAGE.write + 0.4)), j.reduced ? 0 : time)

    this.camera.updateMatrixWorld(); this.quiet(u >= STAGE.open && j.open === 1)
    // shadows are only recomputed when something that casts one has moved
    const stamp = [j.open, j.page, j.hold.drift, this.penHold, j.write < 1 && this.penHold > 0 ? j.write : 0, u < STAGE.approach + 0.2 ? Math.round(settle * 500) : 1].map((v) => v.toFixed(4)).join()
    if (stamp !== this.shadowStamp) { this.renderer.shadowMap.needsUpdate = true; this.shadowStamp = stamp }
    if (!this.readingFrame(j)) { this.clouds.before(this.renderer, this.camera, j.reduced); this.renderer.render(this.scene, this.camera) }
    this.dirty = false
  }
  private penRest = [2.6, 3.85, 0.7]
  private penHold = 0; private left = 0; private leftAt = 0
  penLeave(done: number) { // time-based put-down once the last stroke lands
    const now = performance.now(), dt = Math.min(0.05, (now - this.leftAt) / 1000); this.leftAt = now
    this.left = clamp(this.left + (done >= 1 ? dt / 0.9 : -dt / 0.3)); return this.left
  }
  get penMoving() { return this.left > 0 && this.left < 1 }

  /** on-screen rectangle (CSS px) of a page while it lies still */
  pageRect(side: 'left' | 'right') {
    const { fmt, w, h } = this.view, g = this.book.group, y = this.book.surface(side)
    this.camera.updateMatrixWorld()
    const at = (x: number, z: number) => { const v = g.localToWorld(new THREE.Vector3(x, y, z)).project(this.camera); return [(v.x + 1) * w / 2, (1 - v.y) * h / 2] }
    const a = at(side === 'left' ? -fmt.w : 0, -fmt.h / 2), b = at(side === 'left' ? 0 : fmt.w, fmt.h / 2)
    return { x: a[0], y: a[1], w: b[0] - a[0], h: b[1] - a[1] }
  }

  /** is the pointer over the closed cover or the open pages? */
  pickBook(x: number, y: number) {
    const ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2((x / this.view.w) * 2 - 1, -(y / this.view.h) * 2 + 1), this.camera)
    return ray.intersectObject(this.book.group, true).length > 0
  }

  /** which project tab is under the pointer? */
  pickTab(x: number, y: number): number | null {
    const ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2((x / this.view.w) * 2 - 1, -(y / this.view.h) * 2 + 1), this.camera)
    const hit = ray.intersectObjects(this.book.tabs.map((t) => t.mesh).filter((m) => m.visible))[0]
    return hit ? hit.object.userData.page : null
  }
}
