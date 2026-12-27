import * as T from 'three'
import { Land } from './land.js'
import { meadow } from './meadow.js'
import { makeHand } from './hand.js'
const C = (x) => new T.Color(x),
  V = (...a) => new T.Vector3(...a)
export const scene = new T.Scene(),
  cam = new T.PerspectiveCamera(55, 1, 0.045, 260)
const canvasEl = document.getElementById('world')
let renderer
try {
  renderer = new T.WebGLRenderer({
    canvas: canvasEl,
    antialias: true,
    powerPreference: 'high-performance',
    alpha: false,
  })
} catch (e) {
  document.getElementById('loading').textContent =
    'Sunvale needs WebGL 2. Enable hardware acceleration or open this file in another browser.'
  throw e
}
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFShadowMap
renderer.shadowMap.autoUpdate = false
renderer.autoClear = false
export function resize() {
  renderer.setPixelRatio(Math.min(1.5, devicePixelRatio, 1900 / innerWidth))
  renderer.setSize(innerWidth, innerHeight, false)
  cam.aspect = innerWidth / innerHeight
  cam.updateProjectionMatrix()
}
resize()
addEventListener('resize', resize)
cam.rotation.order = 'YXZ'
const sky = new T.Mesh(
  new T.SphereGeometry(205, 32, 18),
  new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: {
      zenith: { value: C(0x4dacfa) },
      horizon: { value: C(0xc4edff) },
      sun: { value: V() },
      day: { value: 1 },
    },
    vertexShader:
      'varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 ray;uniform vec3 zenith,horizon,sun;uniform float day;
 void main(){vec3 d=normalize(ray);float a=max(dot(d,sun),0.);
 vec3 col=mix(horizon,zenith,pow(smoothstep(-.03,.64,d.y),.58));
 float m=max(dot(d,-sun),0.);
 col+=vec3(.25,.53,1.)*(pow(m,12.)*.09+pow(m,116.)*.21)*(1.-day);
 col+=vec3(1.,.69,.32)*(pow(a,13.)*.32+pow(a,160.)*.63)*day;
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
 }`,
  }),
)
sky.renderOrder = -10
scene.add(sky)
scene.fog = new T.Fog(0xc6e9ff, 18, 93)
const light = new T.DirectionalLight(0xfff1d4, 2.25),
  ambient = new T.HemisphereLight(0xfffaff, 0xb6b2db, 1.84)
scene.add(light, light.target, ambient)
light.castShadow = true
light.shadow.mapSize.set(2048, 2048)
Object.assign(light.shadow.camera, {
  left: -39,
  right: 39,
  top: 39,
  bottom: -39,
  near: 0.2,
  far: 143,
})
light.shadow.bias = -0.00028
light.shadow.normalBias = 0.027
light.shadow.radius = 1.6
const cube = new T.BoxGeometry(1, 1, 1),
  materials = new Map()
export function box(parent, color, x, y, z, w, h, d, shade = true) {
  let mat = color?.isMaterial ? color : materials.get(color)
  if (!mat) {
    mat = new T.MeshLambertMaterial({ color })
    materials.set(color, mat)
  }
  let mesh = new T.Mesh(cube, mat)
  mesh.position.set(x, y, z)
  mesh.scale.set(w, h, d)
  mesh.castShadow = mesh.receiveShadow = shade
  parent.add(mesh)
  return mesh
}
const sails = new T.Group()
// The front roof overhang ends at z = -14. Keep the entire rotor in front of it.
sails.position.set(14.5, 37, -13.6)
scene.add(sails)
for (let a = 0; a < 4; a++) {
  const blade = new T.Group()
  blade.rotation.z = Math.PI * 0.5 * a
  sails.add(blade)
  box(blade, 0x5b3026, 0, 3.78, 0, 0.32, 7.46, 0.38)
  box(blade, 0x71392a, -0.86, 4.8, -0.04, 1.68, 5.46, 0.18)
  box(blade, 0xfff0cd, -0.87, 4.8, 0.06, 1.38, 5.14, 0.18)
  for (let t of [2.4, 3.6, 4.8, 6, 7.2]) box(blade, 0xc18951, -0.85, t, 0.16, 1.55, 0.095, 0.04)
  box(blade, 0xb73721, -0.86, 6.77, 0.18, 1.41, 0.47, 0.1)
}
box(sails, 0x482630, 0, 0, -1.25, 1.5, 1.5, 3.5)
box(sails, 0xe3983d, 0, 0, 0.64, 0.87, 0.87, 0.42)
let clouds = new T.Group()
scene.add(clouds)
const cloudMat = new T.MeshBasicMaterial({ color: 0xfffdf5, fog: false }),
  shadowMat = new T.MeshBasicMaterial({ color: 0xdeeeff, fog: false })
let state = 1746
function random() {
  state = (state * 16807) % 2147483647
  return state / 2147483647
}
for (let n = 0; n < 60; n++) {
  let x = random() * 250 - 125,
    z = random() * 240 - 120,
    y = 20 + random() * 19
  for (let j = 0; j < 5; j++) {
    let a = x + Math.floor(random() * 7) * 2,
      b = z + Math.floor(random() * 5) * 2,
      w = 6 + Math.floor(random() * 8),
      h = 1 + Math.floor(random() * 4)
    box(clouds, cloudMat, a, y + h / 2, b, w, h, 5, false)
    box(clouds, shadowMat, a, y - 0.15, b, w, 0.3, 5, false)
  }
}
// Batch cloud blocks into two draws.
for (let material of [cloudMat, shadowMat]) {
  let blocks = clouds.children.filter((m) => m.material === material)
  let batch = new T.InstancedMesh(cube, material, blocks.length)
  blocks.forEach((m, i) => {
    m.updateMatrix()
    batch.setMatrixAt(i, m.matrix)
    clouds.remove(m)
  })
  clouds.add(batch)
}
let flock = []
for (let i = 0; i < 7; i++) {
  let bird = new T.Group()
  for (let d of [-1, 1]) {
    let wing = new T.Group()
    box(wing, 0x44313b, d * 0.39, 0, 0, 0.83, 0.11, 0.24, false)
    bird.add(wing)
  }
  bird.scale.setScalar(0.42 + random() * 0.32)
  scene.add(bird)
  flock.push(bird)
}
const sun = box(
    scene,
    new T.MeshBasicMaterial({ color: 0xfff8cc, fog: false }),
    0,
    0,
    0,
    12,
    12,
    1,
    false,
  ),
  moon = box(
    scene,
    new T.MeshBasicMaterial({ color: 0xe4faff, fog: false }),
    0,
    0,
    0,
    9,
    9,
    1,
    false,
  )
const starsGeo = new T.BufferGeometry(),
  starsPos = []
for (let i = 0; i < 1400; i++) {
  let d = V(random() - 0.5, random() * 0.5, random() - 0.5)
    .normalize()
    .multiplyScalar(160)
  starsPos.push(...d.toArray())
}
starsGeo.setAttribute('position', new T.Float32BufferAttribute(starsPos, 3))
const stars = new T.Points(
  starsGeo,
  new T.PointsMaterial({
    color: 0xfffcdd,
    size: 1.7,
    sizeAttenuation: false,
    fog: false,
    transparent: true,
    depthWrite: false,
  }),
)
scene.add(stars)
let rainGeo = new T.BufferGeometry(),
  raindrops = new Float32Array(3600)
for (let i = 0; i < raindrops.length; i += 6) {
  let x = random() * 32 - 16,
    y = random() * 21,
    z = random() * 32 - 16
  raindrops.set([x, y, z, x - 0.06, y + 0.55, z], i)
}
rainGeo.setAttribute('position', new T.BufferAttribute(raindrops, 3))
let rain = new T.LineSegments(
  rainGeo,
  new T.LineBasicMaterial({ color: 0xb6e2ff, transparent: true, opacity: 0.39 }),
)
rain.frustumCulled = false
scene.add(rain)
const beamMat = new T.MeshBasicMaterial({
  color: 0x86ffff,
  transparent: true,
  opacity: 0.49,
  depthWrite: false,
})
let beams = new T.Group()
scene.add(beams)
export let land
export function beacons() {
  beams.clear()
  for (let [k, edits] of Object.entries(land.edits)) {
    for (let [q, v] of Object.entries(edits))
      if (v === 34) {
        let [a, b] = k.split(',').map(Number),
          x = a * 16 + (q & 15) + 0.5,
          y = (q >> 8) + 1,
          z = b * 16 + ((q >> 4) & 15) + 0.5
        box(beams, beamMat, x, y + 40, z, 0.39, 80, 0.39, false)
        box(beams, beamMat, x, y + 40, z, 0.16, 80, 0.16, false)
      }
  }
}
export function loadLand(seed, edits, facing) {
  land?.dispose()
  land = new Land(scene, seed, edits, facing)
  beacons()
  renderer.shadowMap.needsUpdate = true
}
const drawHand = makeHand(box)
const drawMeadow = meadow(scene)
let weather = 0
let last = -100
export function render(
  t,
  menu,
  opt,
  time = 0.38,
  storm = false,
  under = false,
  swing = 0,
  motion,
  item = 0,
  dt = 0,
  clean = false,
) {
  if (menu) {
    cam.position.set(0, 34.3, 19.5)
    cam.rotation.set(-0.111, -0.014 + 0.011 * Math.sin(t * 0.086), 0, 'YXZ')
    cam.fov = Math.max(58, (2 * Math.atan(0.65 / cam.aspect) * 180) / Math.PI)
    cam.updateProjectionMatrix()
  }
  weather += ((storm ? 1 : 0) - weather) * (1 - Math.exp(-dt * 1.6))
  if (menu) weather = 0
  const angle = (time - 0.25) * Math.PI * 2,
    s = Math.sin(angle),
    day = T.MathUtils.smoothstep(s, -0.23, 0.35),
    dusk = Math.exp(-s * s * 19),
    gray = weather * 0.65
  let dir = V(-Math.cos(angle) * 0.84, s, 0.48).normalize()
  let u = sky.material.uniforms
  u.sun.value.copy(dir)
  u.day.value = day
  u.zenith.value
    .set(0x111641)
    .lerp(C(0x347ee4), day)
    .lerp(C(0x7768be), dusk * 0.43)
    .lerp(C(0x52637c), gray)
  u.horizon.value
    .set(0x48457b)
    .lerp(C(0xc1edff), day)
    .lerp(C(0xff9061), dusk * 0.9)
    .lerp(C(0x96a3b0), gray)
  scene.fog.color.copy(under ? C(0x19759b) : u.horizon.value)
  scene.fog.near = under ? 0.1 : menu ? 22 : opt.distance * 3.5
  scene.fog.far = under ? 17 : (menu ? 109 : opt.distance * 16) * (1 - weather * 0.33)
  sky.position.copy(cam.position)
  light.position.copy(cam.position).addScaledVector(dir, s < -0.08 ? -68 : 68)
  light.target.position.copy(cam.position)
  light.intensity = (0.4 + day * 1.89) * (1 - gray)
  light.color.set(0x849afa).lerp(C(0xffecc5), day).lerp(C(0xff955b), dusk)
  ambient.intensity = (0.59 + day * 0.98) * (1 - gray * 0.4)
  ambient.color.set(0x92a6ff).lerp(C(0xeaefff), day)
  ambient.groundColor.set(0x575489).lerp(C(0xbfc2e6), day)
  if (light.castShadow !== opt.shadows) {
    light.castShadow = opt.shadows
    renderer.shadowMap.enabled = opt.shadows
  }
  if (t - last > (menu ? 0.4 : 0.15)) {
    renderer.shadowMap.needsUpdate = true
    last = t
  }
  sun.position.copy(cam.position).addScaledVector(dir, 145)
  moon.position.copy(cam.position).addScaledVector(dir, -145)
  sun.lookAt(cam.position)
  moon.lookAt(cam.position)
  stars.position.copy(cam.position)
  stars.material.opacity = (1 - day) * (1 - weather)
  stars.visible = stars.material.opacity > 0.01
  sun.visible = moon.visible = weather < 0.65
  clouds.position.set(
    cam.position.x + Math.sin(t * 0.022) * 24 - 2,
    Math.max(32, cam.position.y * 0.5),
    cam.position.z,
  )
  cloudMat.color
    .set(0x292843)
    .lerp(C(0xfffef3), day)
    .lerp(C(0xfcb897), dusk * 0.85)
    .lerp(C(0x687184), gray)
  shadowMat.color.copy(cloudMat.color).multiply(C(0xd7e5ff))
  flock.forEach((bird, i) => {
    bird.visible = day > 0.35 && weather < 0.65
    bird.position.set(
      4 + ((t * 1.55 + i * 1.7) % 96) - 10,
      44 + Math.sin(t * 0.7 + i * 1.21) * 1.2 + i * 0.37,
      -29 - i * 1.6,
    )
    bird.children.forEach(
      (w, j) => (w.rotation.z = (j === 0 ? -1 : 1) * (0.2 + Math.sin(t * 5 + i) * 0.42)),
    )
  })
  sails.rotation.z = 1.13 - t * 0.15
  sails.visible = cam.position.distanceTo(sails.position) < 105 && land.get(14, 37, -17) !== 0
  land.lamp.value = item === 15 || item === 34 ? 0.86 : 0
  land.wave.value = t
  land.breeze.value = 1 + weather * 1.25
  land.sunlight.value = day * (1 - gray)
  drawMeadow(land, cam, t, day, weather, under, canvasEl.height)
  beamMat.opacity = 0.53 + 0.14 * Math.sin(t * 2.7)
  const ra = Math.floor(cam.position.x),
    rb = Math.floor(cam.position.z)
  rain.visible =
    weather > 0.05 &&
    !under &&
    cam.position.y > land.generate(ra >> 4, rb >> 4).top[(ra & 15) + 16 * (rb & 15)]
  if (rain.visible) {
    rain.material.opacity = weather * 0.39
    rain.position.copy(cam.position)
    for (let j = 1; j < raindrops.length; j += 6) {
      let y = (j * 348.33 - t * 17) % 21
      raindrops[j] = ((y + 21) % 21) - 10
      raindrops[j + 3] = raindrops[j] + 0.55
    }
    rainGeo.attributes.position.needsUpdate = true
  }
  renderer.clear()
  renderer.render(scene, cam)
  if (!menu && opt.hand && !clean)
    drawHand(
      renderer,
      cam.aspect,
      item,
      day * (1 - gray * 0.7),
      swing,
      motion,
      t,
      dt,
      opt.bob,
      opt.touch,
    )
}
