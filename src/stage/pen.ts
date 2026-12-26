import * as THREE from 'three'
import { C } from '../palette'
import { clamp, lerp, smooth } from '../journey'

/** A paint-marker style pen whose nib is the origin, barrel pointing up +Y. */
export class Pen {
  group = new THREE.Group()
  private rest = new THREE.Vector3(); private restRot = 0
  private q0 = new THREE.Quaternion(); private q1 = new THREE.Quaternion()

  constructor() {
    const m = (color: string, r = 0.35, metal = 0) => new THREE.MeshStandardMaterial({ color, roughness: r, metalness: metal, envMapIntensity: 0.8 })
    const add = (g: THREE.BufferGeometry, mat: THREE.Material, y: number) => { const o = new THREE.Mesh(g, mat); o.position.y = y; o.castShadow = true; this.group.add(o) }
    add(new THREE.ConeGeometry(0.032, 0.1, 14).rotateX(Math.PI), m(C.paper, 0.5), 0.05)
    add(new THREE.CylinderGeometry(0.066, 0.034, 0.24, 18), m('#D8D3CD', 0.25, 0.8), 0.22)
    add(new THREE.CylinderGeometry(0.115, 0.07, 0.34, 24), m(C.ink, 0.4), 0.51)
    add(new THREE.CylinderGeometry(0.115, 0.115, 1.7, 24), m(C.lime, 0.32), 1.53)
    add(new THREE.CylinderGeometry(0.118, 0.118, 0.08, 24), m(C.paper, 0.4), 2.18)
    add(new THREE.CylinderGeometry(0.1, 0.115, 0.22, 24), m(C.ink, 0.4), 2.49)
  }

  setRest(x: number, z: number, rot: number, y = 0.17) { this.rest.set(x, y, z); this.restRot = rot }

  /** hold: 0 lying on the desk, 1 in the writing hand */
  update(hold: number, nib: THREE.Vector3, time: number) {
    const h = smooth(hold)
    this.q0.setFromEuler(new THREE.Euler(-Math.PI / 2, 0, this.restRot, 'YXZ')); this.q0.setFromEuler(new THREE.Euler(0, this.restRot, Math.PI / 2 - 0.028, 'YXZ'))
    const wob = Math.sin(time * 5.3) * 0.018
    this.q1.setFromEuler(new THREE.Euler(0.62 + wob, 0, -0.62 + Math.sin(nib.x * 2.2) * 0.07, 'XYZ'))
    this.group.quaternion.slerpQuaternions(this.q0, this.q1, h)
    this.group.position.lerpVectors(this.rest, nib, h)
    this.group.position.y += Math.sin(Math.PI * clamp(h)) * 1.3 + lerp(0, 0.0, h)
  }
}
