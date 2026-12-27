import * as T from 'three'
import { icon, plant, texture, tile, sampleFaceEdges } from './art.js'

const isPick = (i) => i >= 50 && i <= 52

// A separate camera keeps the wrist and tools clear of nearby walls.
export function makeHand(box) {
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-1, 1, 0.5, -0.5, 0.01, 6)
  camera.position.z = 3
  const sky = new T.HemisphereLight(0xfff6ef, 0xafa7cb, 1.9)
  const sun = new T.DirectionalLight(0xffecc1, 2.3)
  sun.position.set(-3, 6, 4)
  const wrist = new T.Group(),
    sleeve = new T.Group(),
    grip = new T.Group()
  scene.add(wrist, sky, sun)
  wrist.add(sleeve, grip)
  sleeve.rotation.set(-0.32, 0.1, 0.55)
  box(sleeve, 0x30627a, 0, -0.525, 0, 0.147, 0.9, 0.16)
  box(sleeve, 0x498a96, 0, -0.092, 0, 0.151, 0.04, 0.163)
  box(sleeve, 0x773e31, 0, -0.064, 0, 0.144, 0.025, 0.159)
  box(sleeve, 0xf6b442, -0.036, -0.063, 0.081, 0.03, 0.032, 0.01)
  box(sleeve, 0xe8975c, 0, -0.006, 0, 0.133, 0.098, 0.139)
  box(sleeve, 0xffb674, -0.047, 0.023, 0.062, 0.055, 0.057, 0.048)
  const blockMaterial = new T.MeshLambertMaterial({ map: texture, alphaTest: 0.4 })
  blockMaterial.onBeforeCompile = sampleFaceEdges
  const models = new Map()
  function model(i) {
    let g = new T.Group()
    if (!i) return g
    if (i < 44 && !plant(i)) {
      const geo = new T.BoxGeometry(0.205, 0.205, 0.205)
      const uv = geo.attributes.uv
      for (let v = 0; v < uv.count; v++) {
        const a = tile(i, Math.floor(v / 4))
        uv.setXY(
          v,
          ((a % 16) + 0.016 + 0.968 * uv.getX(v)) / 16,
          1 - ((a >> 4) + 0.984 - 0.968 * uv.getY(v)) / 16,
        )
      }
      const block = new T.Mesh(geo, blockMaterial)
      block.position.set(-0.044, 0.134, -0.05)
      block.rotation.set(0.45, -0.58, -0.05)
      g.add(block)
    } else if (i === 44 || (i >= 50 && i <= 57)) {
      // Build the head in stepped bands with a lighter cutting edge.
      const part = (color, x, y, w, h, d, z = 0) => box(g, color, x, y, z, w, h, d)
      let [edge, metal, shadow] =
        i === 50
          ? [0xffce72, 0xc9823e, 0x743b24]
          : [52, 54, 56].includes(i)
            ? [0xffda99, 0xef8149, 0x993e2a]
            : [0xe4e9ed, 0x9c9da8, 0x4b4558]
      const sword = i === 55 || i === 56
      // End the shaft inside the palm so the butt can't poke through the wrist.
      const length = sword ? 0.105 : i === 44 ? 0.255 : 0.225
      part(0x75422d, 0, length / 2, 0.043, length, 0.044)
      part(0xc37a3e, -0.011, length / 2, 0.018, length - 0.002, 0.003, 0.023)
      if (i !== 44) {
        part(0x502838, 0, 0.067, 0.051, 0.061, 0.051)
        part(0xf2ad52, 0, 0.091, 0.053, 0.012, 0.053)
      }
      if (isPick(i)) {
        g.scale.setScalar(1.38)
        for (let j = -3; j <= 3; j++) {
          const height = 0.224 - [0, 0.003, 0.021, 0.052][Math.abs(j)]
          // Join the narrow tips flush to the next step, with no overlapping bands.
          const tip = Math.abs(j) === 3
          const x = tip ? Math.sign(j) * 0.115 : j * 0.04
          const w = tip ? 0.03 : 0.04
          part(shadow, x, height - 0.03, w, 0.026, 0.057)
          part(metal, x, height, w, 0.034, 0.06)
          part(edge, x, height + 0.0215, w, 0.009, 0.06)
        }
        part(shadow, 0, 0.218, 0.061, 0.074, 0.073)
        part(0xf0af54, 0, 0.22, 0.035, 0.035, 0.004, 0.038)
      } else if (sword) {
        part(metal, 0, 0.21, 0.064, 0.23, 0.027)
        part(edge, -0.025, 0.215, 0.015, 0.219, 0.033)
        part(shadow, 0.026, 0.211, 0.012, 0.23, 0.03)
        part(metal, 0, 0.336, 0.036, 0.022, 0.027)
        part(edge, 0, 0.351, 0.015, 0.014, 0.025)
        part(0x783c2e, 0, 0.094, 0.169, 0.028, 0.055)
        part(0xffb940, 0, 0.109, 0.164, 0.015, 0.046)
      } else if (i === 53 || i === 54) {
        part(shadow, 0, 0.223, 0.126, 0.075, 0.067)
        part(metal, -0.07, 0.22, 0.087, 0.102, 0.061)
        part(edge, -0.119, 0.22, 0.025, 0.132, 0.05)
        part(0xffbc65, 0, 0.222, 0.034, 0.04, 0.007, 0.036)
      } else if (i === 57) {
        part(shadow, 0, 0.242, 0.061, 0.081, 0.054)
        part(metal, 0, 0.307, 0.131, 0.111, 0.031)
        part(edge, 0, 0.368, 0.097, 0.016, 0.032)
      }
      g.rotation.set(0.08, -0.42, -0.24)
      g.position.z = -0.035
    } else {
      const map = new T.TextureLoader().load(icon(i))
      map.colorSpace = T.SRGBColorSpace
      map.minFilter = map.magFilter = T.NearestFilter
      const face = new T.Mesh(
        new T.PlaneGeometry(0.24, 0.24),
        new T.MeshLambertMaterial({ map, alphaTest: 0.45 }),
      )
      face.position.set(-0.028, 0.123, -0.005)
      face.rotation.z = 0.18
      g.add(face)
    }
    return g
  }
  let current,
    lift = 0
  return (renderer, aspect, item, light, swing, motion, t, dt, animate, touch) => {
    if (current !== item) {
      grip.clear()
      if (!models.has(item)) models.set(item, model(item))
      grip.add(models.get(item))
      current = item
      lift = 0.115
    }
    lift *= Math.exp(-dt * 17)
    const compact = touch && aspect < 1
    const pick = isPick(item)
    const scale = compact ? Math.min(0.41, aspect) : Math.min(1, aspect * 0.76)
    const inset = touch && aspect > 1.6 ? 0.4 : pick ? 0.3 : 0.235
    const reach = pick ? Math.min(0.235, aspect * 0.2) : Math.min(0.29, aspect * 0.28)
    const lit = item === 15 || item === 34
    sky.intensity = lit ? 2.15 : 0.76 + 1.09 * light
    sun.intensity = lit ? 2.3 : 0.48 + 1.9 * light
    sky.color.set(0x9bb0ff).lerp(new T.Color(0xfff7ee), lit ? 1 : light)
    camera.left = -aspect / 2
    camera.right = aspect / 2
    camera.updateProjectionMatrix()
    const bob = animate ? motion.stride : 0
    const sway = animate ? Math.sin(motion.phase) * bob * 0.024 + motion.sway : 0
    const bounce = animate
      ? Math.sin(t * 2.6) * 0.004 +
        Math.cos(motion.phase * 2) * bob * 0.012 +
        motion.landing * 0.038
      : 0
    wrist.scale.setScalar(scale)
    wrist.position.set(
      aspect * 0.5 - inset * scale - swing * reach + sway * scale,
      -0.5 +
        scale *
          ((compact ? 0.245 : aspect < 1 ? 0.31 : 0.136) +
            (item ? 0 : 0.024) +
            bounce +
            swing * 0.083 -
            lift),
      0,
    )
    const twist = item >= 50 && item <= 57 ? 1.05 : 0.63
    sleeve.rotation.z = 0.55 - swing * (twist - 0.18)
    wrist.rotation.set(0.04 + 0.38 * swing, 0.07 - 0.18 * swing, swing * twist + sway * 1.7)
    renderer.clearDepth()
    renderer.render(scene, camera)
  }
}
