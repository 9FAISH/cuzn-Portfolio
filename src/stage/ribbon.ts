import * as THREE from 'three'
import { C } from '../palette'
import { canvas } from './textures'

/**
 * The thread of the story: a crimson ribbon, looped like the letters of Loopy, that falls
 * through the clouds and ends as the sketchbook's bookmark.
 */
export function makeRibbon(): THREE.Mesh {
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
  const loop = (c: THREE.Vector3, r: number, n = 7, dir = 1) => Array.from({ length: n }, (_, i) => { const a = (i / (n - 1)) * Math.PI * 2.1 - 0.4; return V(c.x + dir * Math.sin(a) * r, c.y - i * 0.35 + Math.cos(a) * r * 0.9, c.z + i * 0.35) })
  const pts = [
    V(-34, 58, -34), V(-24, 50.5, -20), V(-15.5, 46, -9), ...loop(V(-9.4, 42.8, -2), 2), V(0, 41.7, 2), V(8, 38, 2), V(7, 33.5, -1),
    ...loop(V(1.5, 30.5, -3), 1.9, 7, -1), V(-5, 25, -7), V(-6, 19, -10), V(-1, 13, -11.5), V(4, 8, -11), V(3.4, 4, -9), V(1.2, 1.3, -6.6), V(0.4, 0.42, -4.6), V(0.62, 0.30, -3.3), V(0.7, 0.33, -2.3), V(0.7, 0.33, -1.6),
  ]
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), N = 1500, W = 0.34
  const pos: number[] = [], uv: number[] = [], idx: number[] = [], up = V(0, 1, 0)
  for (let i = 0; i <= N; i++) {
    const t = i / N, p = curve.getPointAt(t), d = curve.getTangentAt(t)
    const flat = THREE.MathUtils.smoothstep(t, 0.86, 0.94) // lies flat once it reaches the desk
    const side = V(0, 0, 0).crossVectors(d, up).normalize(), nrm = V(0, 0, 0).crossVectors(side, d).normalize()
    const a = (1 - flat) * (Math.sin(t * 34) * 0.9 + t * 4), w = (W / 2) * (1 + (1 - flat) * 0.9)
    const s = side.multiplyScalar(Math.cos(a)).add(nrm.multiplyScalar(Math.sin(a))).multiplyScalar(w)
    pos.push(p.x - s.x, p.y - s.y, p.z - s.z, p.x + s.x, p.y + s.y, p.z + s.z)
    uv.push(0, t * 260, 1, t * 260)
    if (i < N) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2) }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals()
  const weave = canvas(64, 64, (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, 64, 64); for (let y = 0; y < 64; y += 4) { c.fillStyle = 'rgba(90,0,0,.16)'; c.fillRect(0, y, 64, 2) } c.fillStyle = 'rgba(70,0,0,.30)'; c.fillRect(3, 0, 2, 64); c.fillRect(59, 0, 2, 64) })
  weave.wrapS = weave.wrapT = THREE.RepeatWrapping
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: C.crimson, map: weave, roughness: 0.38, side: THREE.DoubleSide, envMapIntensity: 0.9, clippingPlanes: [new THREE.Plane(V(0, 0, -1), 99)], clipShadows: true }))
  m.castShadow = m.receiveShadow = true; m.frustumCulled = false
  return m
}
