import * as T from 'three'
import { box, scene, land } from './scene.js'
import { solid } from './art.js'
export const mobs = []
const floor = Math.floor
const flashDuration = 0.16
const eyes = new T.MeshBasicMaterial({ color: 0xff5941 })
export function ground(x, z, y = 79) {
  let a = floor(x),
    b = floor(z)
  while (y > 0 && !solid(land.get(a, y, b)) && land.get(a, y, b) !== 7) y--
  return y + 1
}
export function remove(m) {
  scene.remove(m.group)
  if (m.hitMaterials) for (const mat of m.hitMaterials.values()) mat.dispose()
  mobs.splice(mobs.indexOf(m), 1)
}
export function clearMobs() {
  while (mobs.length) remove(mobs[0])
  timer = 0
}
function spawn(x, z, kind) {
  let y = ground(x, z)
  if (y < 24 || [4, 5, 21, 23, 33].includes(land.get(floor(x), y - 1, floor(z)))) return
  let g = new T.Group(),
    legs = [],
    head = new T.Group(),
    tail = new T.Group(),
    bad = kind === 2,
    sheep = kind === 0
  let coat = bad ? 0x49345c : sheep ? 0xfff6d7 : 0xd7662e,
    face = bad ? 0x29253f : sheep ? 0x9c6551 : 0xed863a
  if (bad) {
    box(g, coat, 0, 0.82, 0, 0.64, 0.8, 0.48)
    box(g, face, 0, 1.46, 0, 0.79, 0.64, 0.64)
    for (let i of [-1, 1]) {
      box(g, 0x966898, i * 0.27, 1.86, 0, 0.15, 0.24, 0.17)
      box(g, eyes, i * 0.18, 1.45, 0.33, 0.19, 0.09, 0.04)
      box(g, coat, i * 0.43, 0.94, 0.22, 0.2, 0.23, 0.75)
    }
  } else {
    box(g, coat, 0, 0.71, 0, 0.84, 0.72, 1.17)
    head.position.set(0, 0.87, 0.35)
    tail.position.set(0, 0.72, -0.5)
    g.add(head, tail)
    box(head, face, 0, 0.96, 0.59, 0.63, 0.58, 0.58)
    box(head, sheep ? 0xf1b29a : 0xffdbad, 0, 0.87, 0.94, 0.37, 0.19, 0.15)
    box(head, 0x342735, 0, 0.93, 1.02, 0.17, 0.09, 0.045)
    if (sheep) box(head, coat, 0, 1.24, 0.57, 0.71, 0.19, 0.62)
    else {
      box(tail, coat, 0, 0, -0.38, 0.38, 0.38, 0.72)
      box(tail, 0xffe3c1, 0, 0, -0.78, 0.4, 0.4, 0.23)
      g.scale.setScalar(0.78)
    }
    for (let i of [-1, 1]) {
      box(
        head,
        face,
        i * (sheep ? 0.36 : 0.22),
        sheep ? 1.09 : 1.32,
        0.54,
        0.17,
        sheep ? 0.19 : 0.26,
        0.22,
      )
      box(head, 0x251d32, i * 0.186, 1.02, 0.893, 0.095, 0.11, 0.04)
    }
    for (const part of head.children) part.position.sub(head.position)
  }
  for (let j = 0; j < (bad ? 2 : 4); j++) {
    let leg = box(
      g,
      bad ? 0x272339 : 0x5e3937,
      j % 2 ? 0.22 : -0.22,
      0.24,
      bad ? 0 : j < 2 ? 0.38 : -0.38,
      0.22,
      0.48,
      0.22,
    )
    legs.push(leg)
  }
  g.position.set(x, y, z)
  scene.add(g)
  mobs.push({
    kind,
    group: g,
    legs,
    head,
    tail,
    phase: x + z,
    hp: bad ? 16 : 8,
    angle: Math.random() * 6.28,
    next: 0,
    walk: true,
    cd: 0,
    flash: 0,
    panic: 0,
    vy: 0,
  })
}
// The mill pasture is visible from the title screen and on a first visit.
export function pasture() {
  for (const [x, z, kind, angle] of [
    [8.5, 3.5, 0, -0.85],
    [10.5, 1.5, 0, 0.72],
    [-3.5, 9.5, 1, 0.96],
  ]) {
    const before = mobs.length
    spawn(x, z, kind)
    if (mobs.length === before) continue
    const m = mobs[before]
    m.angle = m.group.rotation.y = angle
    m.next = 5 + before
    m.walk = false
  }
}
function idle(m, t, near) {
  if (m.kind === 2) return
  const phase = t * 1.86 + m.phase
  const grazing = !m.walk && !near && m.kind === 0
  const tilt = grazing ? 0.84 * Math.max(0, Math.sin(phase * 0.63)) : 0.055 * Math.sin(phase)
  m.head.rotation.x = tilt
  m.head.position.y = 0.87 - 0.23 * tilt
  m.head.rotation.y = 0.18 * Math.sin(phase * 0.76)
  if (m.kind === 1) {
    m.tail.rotation.y = 0.32 * Math.sin(phase * 1.5)
    m.tail.rotation.x = 0.3 + 0.17 * Math.sin(phase)
  }
}
export function animatePasture(t) {
  for (const m of mobs) idle(m, t, false)
}
function tintAnimal(m, strength) {
  // Box materials are shared across animals. Only copy them on the first hit.
  if (!m.hitMaterials) {
    const copies = (m.hitMaterials = new Map())
    m.group.traverse((part) => {
      if (!part.isMesh) return
      const base = part.material
      if (!copies.has(base)) copies.set(base, base.clone())
      part.material = copies.get(base)
    })
  }
  for (const [base, mat] of m.hitMaterials) {
    mat.color.copy(base.color)
    mat.color.r *= 1 + 0.3 * strength
    mat.color.g *= 1 - 0.34 * strength
    mat.color.b *= 1 - 0.34 * strength
  }
}
export function hitMob(m, damage, p, give) {
  m.hp -= damage
  m.flash = flashDuration
  m.panic = 3
  if (m.hp <= 0) {
    p.kills++
    if (m.kind === 2) {
      remove(m)
      give(45, 2)
    } else {
      give(63, 1)
      if (!m.kind) give(60, 2)
    }
  }
}
let timer = 0
export function updateMobs(dt, p, night, hurt, creative, t) {
  timer -= dt
  if (timer <= 0) {
    timer = 0.75
    if (mobs.length < (night && !creative ? 18 : 12)) {
      let a = Math.random() * 6.28,
        d = 9 + Math.random() * 23
      let enemy = night && !creative && mobs.filter((m) => m.kind === 2).length < 6
      spawn(p.x + Math.cos(a) * d, p.z + Math.sin(a) * d, enemy ? 2 : Math.random() < 0.66 ? 0 : 1)
    }
  }
  for (let m of [...mobs]) {
    let g = m.group,
      v = g.position,
      bad = m.kind === 2,
      x = p.x - v.x,
      z = p.z - v.z,
      r = Math.hypot(x, z)
    if (r > 54 || (bad && !night)) {
      remove(m)
      continue
    }
    m.next -= dt
    m.cd -= dt
    if (m.flash > 0) {
      m.flash = Math.max(0, m.flash - dt)
      if (!bad) tintAnimal(m, Math.min(1, (2 * m.flash) / flashDuration))
    }
    if (m.hp <= 0) {
      if (!m.flash) remove(m)
      continue
    }
    m.panic -= dt
    if (m.next < 0) {
      m.next = 1 + Math.random() * 4
      m.angle = Math.random() * 6.28
      m.walk = Math.random() > 0.38
    }
    const chase = bad && r < 22 && !creative
    if (chase || m.panic > 0) {
      m.angle = Math.atan2(x, z) + (chase ? 0 : Math.PI)
      m.walk = true
    }
    if (chase && r < 1.38 && Math.abs(v.y - p.y) < 1.4) {
      m.walk = false
      if (
        m.cd <= 0 &&
        !solid(land.get(floor((v.x + p.x) / 2), floor(p.y + 0.9), floor((v.z + p.z) / 2)))
      ) {
        hurt(3)
        m.cd = 1.1
      }
    }
    let speed =
        (chase ? 2.45 : m.panic > 0 ? 3.4 : 0.94) * (m.walk ? 1 : 0) * (m.flash > 0 ? -1.8 : 1),
      dx = Math.sin(m.angle) * speed * dt,
      dz = Math.cos(m.angle) * speed * dt
    let free = (a, h, b) => !solid(land.get(floor(a), floor(h), floor(b)))
    if (m.walk) {
      let nx = v.x + dx,
        nz = v.z + dz,
        high = bad ? 1.79 : 1.24
      if (
        free(nx, v.y + 0.05, nz) &&
        free(nx, v.y + high, nz) &&
        land.get(floor(nx), floor(v.y - 0.5), floor(nz)) !== 7
      ) {
        v.x = nx
        v.z = nz
      } else if (free(nx, v.y + 1.05, nz) && free(nx, v.y + high + 1, nz) && m.vy === 0) m.vy = 6.8
      else if (!chase) m.next = 0
    }
    m.vy -= 17 * dt
    let h = v.y + m.vy * dt
    if (m.vy < 0 && (!free(v.x, h, v.z) || land.get(floor(v.x), floor(h), floor(v.z)) === 7)) {
      h = floor(h) + 1
      m.vy = 0
    }
    v.y = h
    const delta = m.angle - g.rotation.y
    g.rotation.y += Math.atan2(Math.sin(delta), Math.cos(delta)) * (1 - Math.exp(-10 * dt))
    idle(m, t, r < 3)
    g.rotation.z = m.flash > 0 ? 0.27 : 0
    m.legs.forEach(
      (l, i) =>
        (l.rotation.x = m.walk ? Math.sin(t * 10) * (i === 0 || i === 3 ? 1 : -1) * 0.55 : 0),
    )
  }
}
