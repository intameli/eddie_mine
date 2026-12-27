import * as T from 'three'
import { solid, clear, plant, tile, texture, sampleFaceEdges } from './art.js'
export const H = 80,
  SEA = 22
const canyonTop = 27
const clamp = (v, l = 0, h = 1) => Math.max(l, Math.min(h, v)),
  smooth = (t) => t * t * (3 - 2 * t),
  lerp = (a, b, t) => a + t * (b - a)
export function hash(s) {
  let a = 17
  for (let c of String(s)) a = (Math.imul(31, a) + c.charCodeAt(0)) | 0
  return a
}
const key = (x, z) => x + ',' + z,
  offset = (x, y, z) => (x & 15) + (z & 15) * 16 + y * 256
const dirs = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
]
const sides = dirs.map(([x, y, z], d) => {
  let u = x ? [0, 0, -x] : y ? [1, 0, 0] : [z, 0, 0],
    v = y ? [0, 0, -y] : [0, 1, 0]
  return [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([a, b]) => [u[0] * a, u[1] * a, u[2] * a, v[0] * b, v[1] * b, v[2] * b])
})
const corners = [0, 1, 2, 0, 2, 3]
export class Land {
  constructor(scene, seed, edits = {}, facing = {}) {
    this.scene = scene
    this.seed = hash(seed)
    this.data = new Map()
    this.meshes = new Map()
    this.edits = edits
    this.facing = facing
    this.struct = new Map()
    this.dirty = new Set()
    this.lamp = { value: 0 }
    this.wave = { value: 0 }
    this.breeze = { value: 1 }
    this.sunlight = { value: 1 }
    this.mat = new T.MeshLambertMaterial({ map: texture, vertexColors: true, alphaTest: 0.4 })
    this.mat.onBeforeCompile = (s) => {
      sampleFaceEdges(s)
      s.uniforms.clock = this.wave
      s.uniforms.lamp = this.lamp
      s.uniforms.sunlight = this.sunlight
      s.uniforms.breeze = this.breeze
      s.vertexShader =
        'attribute float glow, wind; uniform float clock, breeze; varying float vGlow;\n' +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          vGlow=glow;
          if (wind>0.) {
            vec2 cell=floor(position.xz);
            float gust=sin(.74*cell.x+.43*cell.y+clock*1.65)+.36*sin(3.13*clock+cell.y);
            transformed.xz=clamp(position.xz+vec2(.065,.024)*wind*breeze*gust,cell+.01,cell+.99);
          }`,
        )
      s.fragmentShader =
        'uniform float lamp,sunlight,clock; varying float vGlow;\n' +
        s.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
          vec3 glowTint=vGlow<0. ? vec3(.24,1.04,1.42) : vec3(1.48,.84,.34);
          float flicker=.98+.024*sin(clock*4.)+.016*sin(clock*7.);
          float held=lamp*pow(max(0.,1.-length(vViewPosition)*.125),1.5);
          outgoingLight+=diffuseColor.rgb/max(vColor.rgb,.025)*glowTint*(abs(vGlow)*mix(1.1,.33,sunlight)+held)*flicker;
          #include <opaque_fragment>`,
        )
    }
    this.water = new T.MeshLambertMaterial({
      map: texture,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      // A glass pane and the water behind it can share a face.
      polygonOffset: true,
      polygonOffsetUnits: 1,
      side: T.DoubleSide,
      vertexColors: true,
    })
    this.water.onBeforeCompile = (s) => {
      sampleFaceEdges(s)
      s.uniforms.clock = this.wave
      s.uniforms.sunlight = this.sunlight
      s.vertexShader =
        'uniform float clock; varying vec3 wpos;\n' +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          wpos=position;
          if (fract(position.y) > .5)
            transformed.y+=0.044*sin(position.x*1.2+clock)*cos(position.z*.92+clock*.8);`,
        )
      s.fragmentShader =
        'uniform float clock,sunlight; varying vec3 wpos;\n' +
        s.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
          vec2 p=floor(wpos.xz*12.)/12.;
          float k=sin(p.x*2.2+sin(p.y*6.)+clock*1.25)+sin(p.y*10.+clock*1.3);
          float fresnel=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.);
          vec3 glint=vec3(.68,.93,1.)*(.09+.91*sunlight);
          outgoingLight+=glint*(.17*fresnel+step(1.89,k)*.47+step(1.72,k)*.12);
          diffuseColor.a+=fresnel*.16;
          #include <opaque_fragment>`,
        )
    }
    this.buildMill()
  }
  rand(x, z, k = 0) {
    let a =
      (Math.imul(x, 374761393) + Math.imul(z, 668265263) + this.seed + Math.imul(k, 1442695041)) | 0
    a = Math.imul(a ^ (a >>> 13), 1274126177)
    return ((a ^ (a >>> 16)) >>> 0) / 4294967296
  }
  noise(x, z, k = 0) {
    let a = Math.floor(x),
      b = Math.floor(z),
      u = smooth(x - a),
      v = smooth(z - b)
    return (
      lerp(
        lerp(this.rand(a, b, k), this.rand(a + 1, b, k), u),
        lerp(this.rand(a, b + 1, k), this.rand(a + 1, b + 1, k), u),
        v,
      ) *
        2 -
      1
    )
  }
  river(z) {
    return -4.5 + 7 * Math.sin(-z * 0.097) - 0.016 * (z + 21) ** 2 * clamp((z + 20) / 20)
  }
  height(x, z) {
    const n = (s, k) => this.noise(x / s, z / s, k)
    let scatter = n(8, 2) * 1.2 + n(4, 3) * 0.5,
      large = n(45, 4),
      med = n(21, 5)
    let h = 26 + large * 10 + med * 5 + scatter + Math.max(0, n(34, 1)) ** 2 * 23
    let mix = 1 - smooth(clamp((Math.hypot(x, z + 7) - 39) / 39))
    if (mix > 0) {
      let hill =
        26 + med * 3 + scatter + Math.max(0, Math.abs(x) - 20) * 0.35 + Math.max(0, -z - 36) * 0.63
      let river = Math.abs(x - this.river(z))
      hill = lerp(18 + scatter * 0.55, hill, smooth(clamp((river - 2) / 9)))
      hill = lerp(27, hill, smooth(clamp((Math.hypot(x - 14, z + 19) - 5) / 5)))
      hill = lerp(
        hill,
        30 + scatter * 0.56 + Math.abs(x) * 0.16,
        smooth(clamp((z - 3) / 12)) * clamp((26 - Math.abs(x)) / 13),
      )
      if (z < -39)
        hill +=
          Math.max(0, 1 - Math.abs(z + 65) / 26) *
          (9 + med * 7 + scatter * 2 + Math.cos(x * 0.18) * 6)
      h = lerp(h, hill, mix)
    }
    return Math.floor(clamp(h, 6, 65))
  }
  biome(x, z, h = this.height(x, z)) {
    if (h >= 39) return 'Highlands'
    if (h <= 22) return 'River'
    if (Math.hypot(x, z + 7) < 40) return 'Mill Valley'
    const temp = this.noise(x / 75, z / 75, 14)
    return temp > 0.43
      ? 'Dunes'
      : temp < -0.4
        ? 'Frostwood'
        : this.noise(x / 53, z / 53, 30) > 0.08
          ? 'Pinewood'
          : 'Meadow'
  }
  // Ruins fit inside one chunk, so discovery never depends on generation order.
  ruin(cx, cz) {
    let rx = Math.floor(cx / 5),
      rz = Math.floor(cz / 5)
    let a = rx * 5 + Math.floor(this.rand(rx, rz, 234) * 5),
      b = rz * 5 + Math.floor(this.rand(rx, rz, 235) * 5)
    if (cx !== a || cz !== b) return null
    let x = a * 16 + 8,
      z = b * 16 + 8,
      h = this.height(x, z)
    if (Math.hypot(x, z) < 47 || h < 24 || h > 48) return null
    return [x, h, z]
  }
  loot(x, y, z) {
    const site = this.ruin(x >> 4, z >> 4)
    if (
      !site ||
      site[0] !== x ||
      site[1] + 1 !== y ||
      site[2] !== z ||
      this.edits[key(x >> 4, z >> 4)]?.[offset(x, y, z)] !== undefined
    )
      return {}
    let r = this.rand(x, z, 511)
    return { 15: 3, 45: 4, 58: 2, [r < 0.32 ? 47 : r < 0.65 ? 46 : 60]: r < 0.32 ? 1 : 2 }
  }
  buildMill() {
    const put = (x, y, z, i) => {
      const k = key(x >> 4, z >> 4)
      if (!this.struct.has(k)) this.struct.set(k, [])
      this.struct.get(k).push([x, y, z, i])
    }
    let m = (x, y, z, i) => put(x + 14, y + 27, z - 19, i)
    for (let y = -4; y <= 11; y++)
      for (let x = -4; x <= 4; x++)
        for (let z = -4; z <= 4; z++) {
          let a = Math.abs(x),
            b = Math.abs(z),
            r = y < 4 ? 3 : 2,
            d = Math.max(a, b)
          if (d > r || a + b > r * 2 - 1) continue
          let edge = d === r || a + b === r * 2 - 1
          let id =
            y <= 0
              ? 9
              : !edge
                ? 0
                : y <= 3
                  ? 9
                  : y === 4 || y === 10
                    ? 28
                    : a === 2 && b === 1
                      ? 28
                      : 19
          if (y > 0 && y <= 3 && x === 0 && z === 3) id = 0
          if (edge && (y === 2 || y === 7 || y === 8) && ((!x && z < 0) || !z)) id = 14
          m(x, y, z, id)
        }
    for (let y = 0; y < 5; y++) {
      let r = 4 - y
      for (let x = -r; x <= r; x++)
        for (let z = -r; z <= r; z++)
          if (Math.abs(x) + Math.abs(z) <= r * 1.6 + 0.1) m(x, 11 + y, z, y === 0 ? 28 : 20)
    }
    m(0, 16, 0, 28)
    m(0, 17, 0, 15)
    for (let a of [-1, 1]) {
      m(a * 2, 3, 3, 15)
      m(a * 2, 1, 4, 8)
      m(a * 2, 2, 4, 25)
    }
    m(-2, 1, 0, 16)
    m(2, 1, 0, 18)
    m(2, 1, -1, 17)
    m(0, 3, -3, 15)
    for (let x = -10; x <= 12; x++)
      for (let z = -12; z <= -10; z++) {
        put(x, 24, z, 8)
        if (z !== -11 && x % 4 === 0) {
          put(x, 25, z, 4)
          put(x, 26, z, 15)
          for (let y = 17; y < 24; y++) put(x, y, z, 4)
        }
        for (let y = 25; y <= 28; y++) if (z === -11 || x % 4 !== 0) put(x, y, z, 0)
      }
  }
  geology(x, z, h) {
    const cave = this.noise(x / 10, z / 10, 62),
      vein = this.noise(x / 13, z / 13, 63)
    const canyon = h > 24 && cave > 0.7 && Math.abs(vein) < 0.29 && Math.hypot(x, z) > 26
    return { cave, vein, canyon }
  }
  generate(cx, cz) {
    const k = key(cx, cz)
    if (this.data.has(k)) return this.data.get(k)
    let blocks = new Uint8Array(256 * H),
      top = new Uint8Array(256),
      lights = []
    let set = (x, y, z, i) => {
      if (y >= 0 && y < H && x >> 4 === cx && z >> 4 === cz) blocks[offset(x, y, z)] = i
    }
    const a = cx * 16,
      b = cz * 16
    for (let x = a; x < a + 16; x++)
      for (let z = b; z < b + 16; z++) {
        let h = this.height(x, z),
          bio = this.biome(x, z, h),
          sand = h <= 23 || bio === 'Dunes',
          snow = bio === 'Highlands' || bio === 'Frostwood'
        let surface = sand ? 6 : snow ? 10 : 1
        if (h > 32 && h < 39 && this.noise(x / 6, z / 6, 80) > 0.06) surface = 3
        if (Math.abs(x - 14) < 2 && z >= -16 && z <= -9) surface = 43
        const { cave, vein, canyon } = this.geology(x, z, h)
        for (let y = 0; y <= Math.max(h, SEA); y++) {
          let i = 0
          if (y > h) i = 7
          else if (y === 0) i = 35
          else if (y === h) i = surface
          else if (y > h - 4) i = sand ? 6 : 2
          else {
            let r = this.rand(x, z, y + 101)
            i = y < 5 ? 39 : r < 0.013 && y < 14 ? 13 : r < 0.042 && y < 25 ? 12 : r < 0.08 ? 11 : 3
            if (
              y > 2 &&
              y < 25 &&
              (cave + 0.33 * Math.sin(y * 0.41 + vein * 3)) ** 2 +
                (vein + 0.48 * Math.cos(y * 0.31 + x * 0.09)) ** 2 <
                0.067
            )
              i = 0
          }
          if (canyon && y >= 15 && y <= canyonTop) i = 0
          set(x, y, z, i)
        }
        if (!blocks[offset(x, h, z)]) continue
        const r = this.rand(x, z, 23)
        if (surface === 1 && r < 0.29) {
          let q = this.rand(x, z, 24)
          set(
            x,
            h + 1,
            z,
            q < 0.63 ? 24 : q < 0.74 ? 25 : q < 0.84 ? 26 : q < 0.91 ? 42 : q < 0.97 ? 27 : 36,
          )
        }
        if (surface === 6 && bio === 'Dunes' && h > 23 && r < 0.025)
          for (let j = 1; j <= 3; j++) set(x, h + j, z, 33)
      }
    for (let x = a - 3; x < a + 19; x++)
      for (let z = b - 3; z < b + 19; z++) {
        let r = this.rand(x, z, 15)
        if (r > 0.052) continue
        let h = this.height(x, z),
          bio = this.biome(x, z, h)
        if (
          (z < -31 && Math.abs(x) < 20) ||
          h < 24 ||
          h > 40 ||
          bio === 'Dunes' ||
          r > ({ Meadow: 0.009, Pinewood: 0.043, Frostwood: 0.035 }[bio] || 0.022)
        )
          continue
        if (
          Math.hypot(x - 14, z + 19) < 12 ||
          (Math.abs(x) < 16 && Math.abs(z + 11) < 4) ||
          (z > -10 && z < 22 && x > -12 && x < 16)
        )
          continue
        // A tree rooted in the next chunk can still spread leaves into this one.
        if (h <= canyonTop && this.geology(x, z, h).canyon) continue
        let t = this.rand(x, z, 8),
          pine = t < 0.6 || bio === 'Frostwood' || h > 31,
          l = pine ? 6 + ~~(this.rand(x, z, 9) * 5) : 4 + ~~(this.rand(x, z, 9) * 3)
        for (let y = 1; y <= l; y++) set(x, h + y, z, pine ? 4 : 22)
        for (let j = pine ? 2 : l - 2; j <= l + 1; j++) {
          let rad = pine ? Math.min(3, Math.floor((l + 2 - j) / 3) + (j % 2)) : j === l + 1 ? 1 : 2
          if (j === l + 1 && pine) rad = 0
          for (let u = -rad; u <= rad; u++)
            for (let v = -rad; v <= rad; v++) {
              if (
                (!u && !v && j <= l) ||
                Math.abs(u) + Math.abs(v) > rad * 1.7 + 0.4 ||
                this.rand(x + u, z + v, j) > 0.97
              )
                continue
              set(x + u, h + j, z + v, pine ? 5 : t < 0.76 ? 21 : 23)
            }
        }
      }
    const ruin = this.ruin(cx, cz)
    if (ruin) {
      let [rx, ry, rz] = ruin
      for (let i = -4; i <= 4; i++)
        for (let j = -4; j <= 4; j++) {
          let x = rx + i,
            z = rz + j,
            d = Math.max(Math.abs(i), Math.abs(j)),
            r = this.rand(x, z, 503)
          if (d === 4 && r < 0.62) continue
          for (let y = ry - 4; y <= ry + 9; y++)
            set(x, y, z, y < ry ? 3 : y === ry ? (r > 0.7 ? 38 : 9) : 0)
          if (d === 3) {
            let h = Math.abs(i) === 3 && Math.abs(j) === 3 ? 4 : Math.floor(r * 3)
            if (j === 3 && Math.abs(i) < 2) h = 0
            for (let y = 1; y <= h; y++) set(x, y + ry, z, y === h ? 38 : 9)
            if (h === 4) set(x, ry + 5, z, 15)
            if (j === -3) set(x, ry + 4, z, 9)
          }
        }
      set(rx, ry + 1, rz, 18)
      set(rx, ry + 1, rz - 2, 28)
      set(rx, ry + 2, rz - 2, 15)
    }
    for (let [x, y, z, i] of this.struct.get(k) || []) set(x, y, z, i)
    if (this.edits[k]) for (let p in this.edits[k]) blocks[p] = this.edits[k][p]
    for (let j = 0; j < 256; j++)
      for (let y = H - 1; y >= 0; y--) {
        let i = blocks[j + y * 256]
        if (i === 15 || i === 34) lights.push([a + (j & 15), y, b + (j >> 4)])
        if (!top[j] && !clear(i)) top[j] = y
      }
    let data = { blocks, top, lights }
    this.data.set(k, data)
    return data
  }
  get(x, y, z) {
    if (y < 0) return 35
    if (y >= H) return 0
    return this.generate(x >> 4, z >> 4).blocks[offset(x, y, z)]
  }
  set(x, y, z, i, facing) {
    if (y < 1 || y >= H) return
    const k = key(x >> 4, z >> 4),
      p = offset(x, y, z),
      d = this.generate(x >> 4, z >> 4),
      old = d.blocks[p]
    if (old === i) return
    ;(this.edits[k] ??= {})[p] = i
    const loc = [x, y, z].join(',')
    if (facing === undefined) delete this.facing[loc]
    else this.facing[loc] = facing
    d.blocks[p] = i
    let j = p % 256,
      t = H - 1
    while (t > 0 && clear(d.blocks[j + 256 * t])) t--
    d.top[j] = t
    let light = old === 15 || old === 34 || i === 15 || i === 34
    if (light) {
      d.lights = d.lights.filter((a) => a[0] !== x || a[1] !== y || a[2] !== z)
      if (i === 15 || i === 34) d.lights.push([x, y, z])
    }
    let r = light ? 8 : 1
    for (let a = (x - r) >> 4; a <= (x + r) >> 4; a++)
      for (let b = (z - r) >> 4; b <= (z + r) >> 4; b++) this.dirty.add(key(a, b))
  }
  mesh(cx, cz) {
    const k = key(cx, cz)
    this.remove(k)
    let group = new T.Group(),
      grid = [],
      lights = []
    for (let j = -1; j <= 1; j++)
      for (let i = -1; i <= 1; i++) {
        let d = this.generate(cx + i, cz + j)
        grid.push(d)
        lights.push(...d.lights)
      }
    const index = (x, z) => 4 + (x >> 4) + 3 * (z >> 4)
    const at = (x, y, z) => (y < 0 ? 35 : y >= H ? 0 : grid[index(x, z)].blocks[offset(x, y, z)])
    const occ = (x, y, z) => (!clear(at(x, y, z)) ? 1 : 0)
    const make = () => ({ pos: [], uv: [], norm: [], col: [], glow: [], wind: [], indices: [] })
    let dry = make(),
      wet = make()
    for (let z = 0; z < 16; z++)
      for (let x = 0; x < 16; x++) {
        const X = x + cx * 16,
          Z = z + cz * 16
        const patch = this.noise(X / 5, Z / 5, 431) * 0.7 + this.noise(X / 14, Z / 14, 427) * 0.6
        const variation = this.rand(X, Z, 100)
        for (let y = 0; y < H; y++) {
          let i = at(x, y, z)
          if (!i) continue
          let water = i === 7,
            buf = water ? wet : dry,
            herb = plant(i)
          const log = i === 4 || i === 22 || i === 28
          const station = i === 16 || i === 17 || i === 18 || i === 30
          const face = log || station ? this.facing[[X, y, Z].join(',')] : undefined
          const shade = 0.95 + variation * 0.09
          const grassy = i === 1 || herb || i === 5 || i === 23 || i === 38
          let height = i === 24 ? 0.62 + variation * 0.61 : i === 32 ? 1 : 0.79 + variation * 0.26
          if (herb && solid(at(x, y + 1, z))) height = Math.min(height, 0.99)
          for (let d = 0; d < (herb ? 4 : 6); d++) {
            let [a, b, c] = dirs[d],
              nx = x + a,
              ny = y + b,
              nz = z + c,
              j = at(nx, ny, nz)
            if (!herb && (!clear(j) || (water && j === 7) || i === j)) continue
            let sky = herb
              ? 1
              : water
                ? 1
                : Math.max(0.08, 1 - (grid[index(nx, nz)].top[offset(nx, 0, nz)] - ny) * 0.14)
            let glow = i === 15 || i === 34 ? 1 : i === 13 ? 0.44 : 0
            for (let [lx, ly, lz] of lights) {
              let ds = (X - lx) ** 2 + (y - ly) ** 2 + (Z - lz) ** 2
              if (ds < 58) glow = Math.max(glow, (1 - Math.sqrt(ds) / 8) ** 2)
            }
            let t = tile(i, d),
              rotation = 0
            const start = buf.pos.length / 3
            if (face !== undefined && log) {
              const end = d >> 1 === face >> 1
              t = end ? 81 : i
              if (!end && (face === 0 || (face === 4 && d < 2))) rotation = 1
            } else if (face !== undefined && station) {
              t = tile(i, d === face ? 4 : d === 4 ? 0 : d)
              if (i === 30 && d === 2) rotation = { 4: 0, 0: 1, 5: 2, 1: 3 }[face] || 0
            }
            for (let m = 0; m < 4; m++) {
              let [ux, uy, uz, vx, vy, vz] = sides[d][m]
              let px = X + 0.5 + (a + ux + vx) * 0.5,
                py = y + 0.5 + (b + uy + vy) * 0.5,
                pz = Z + 0.5 + (c + uz + vz) * 0.5,
                ao = 0
              if (herb) {
                let s = (m === 0 || m === 3 ? -0.41 : 0.41) * (d % 2 ? -1 : 1)
                px = X + 0.5 + s
                pz = Z + 0.5 + (d < 2 ? s : -s)
                py = y + (m > 1 ? height : 0)
                px += 0.16 * (variation - 0.5)
                pz += 0.16 * (this.rand(X, Z, 26) - 0.5)
                a = c = 0
                b = 1
              } else if (water) {
                // Only exposed corners bob. Keep vertices at water steps joined.
                const otherX = x + a + ux + vx
                const otherZ = z + c + uz + vz
                if (
                  py > y &&
                  at(x, y + 1, z) !== 7 &&
                  at(otherX, y + 1, z) !== 7 &&
                  at(x, y + 1, otherZ) !== 7 &&
                  at(otherX, y + 1, otherZ) !== 7
                )
                  py -= 0.14
              } else {
                let p = occ(nx + ux, ny + uy, nz + uz),
                  q = occ(nx + vx, ny + vy, nz + vz)
                ao = p && q ? 3 : p + q + occ(nx + ux + vx, ny + uy + vy, nz + uz + vz)
              }
              let tint = shade * sky * (1 - 0.17 * ao) * (herb && m < 2 ? 0.65 : 1)
              buf.pos.push(px, py, pz)
              buf.norm.push(a, b, c)
              if (grassy) {
                tint *= 1 + patch * 0.14
                buf.col.push(
                  tint * (0.82 + patch * 0.26),
                  tint * (0.96 + patch * 0.06),
                  tint * (1.17 - patch * 0.29),
                )
              } else if (water) {
                const depth = Math.min(1, (y - grid[4].top[offset(x, 0, z)]) / 6)
                buf.col.push(
                  tint * 0.76,
                  tint * (1.13 - 0.43 * depth),
                  tint * (0.89 + 0.23 * depth),
                )
              } else buf.col.push(tint, tint, tint)
              if (!water) buf.wind.push(herb && m > 1 ? height : 0)
              buf.glow.push(i === 34 || i === 13 ? -glow : glow)
              let corner = (m + rotation) % 4
              if (herb && d % 2) corner ^= 1
              buf.uv.push(
                ((t % 16) + (corner === 1 || corner === 2 ? 0.984 : 0.016)) / 16,
                1 - ((t >> 4) + (corner < 2 ? 0.984 : 0.016)) / 16,
              )
            }
            for (let v of corners) buf.indices.push(start + v)
          }
        }
      }
    for (let buf of [dry, wet]) {
      if (!buf.pos.length) continue
      let geo = new T.BufferGeometry()
      for (let [a, v, n] of [
        ['position', 'pos', 3],
        ['normal', 'norm', 3],
        ['uv', 'uv', 2],
        ['color', 'col', 3],
        ['glow', 'glow', 1],
      ])
        geo.setAttribute(a, new T.Float32BufferAttribute(buf[v], n))
      if (buf === dry) geo.setAttribute('wind', new T.Float32BufferAttribute(buf.wind, 1))
      geo.setIndex(buf.indices)
      let mesh = new T.Mesh(geo, buf === dry ? this.mat : this.water)
      mesh.receiveShadow = true
      mesh.castShadow = buf === dry
      group.add(mesh)
    }
    this.meshes.set(k, group)
    this.scene.add(group)
    this.dirty.delete(k)
  }
  remove(k) {
    let g = this.meshes.get(k)
    if (g) {
      for (let m of g.children) m.geometry.dispose()
      this.scene.remove(g)
      this.meshes.delete(k)
    }
  }
  stream(x, z, r, limit = 2, menu = false) {
    const cx = Math.floor(x / 16),
      cz = Math.floor(z / 16)
    for (let k of this.dirty) {
      if (this.meshes.has(k)) this.mesh(...k.split(',').map(Number))
      this.dirty.delete(k)
    }
    let queue = []
    for (let a = -r; a <= r; a++)
      for (let b = -r; b <= r; b++) {
        if (a * a + b * b > (r + 0.5) ** 2 || (menu && b > 0)) continue
        if (!this.meshes.has(key(cx + a, cz + b))) queue.push([cx + a, cz + b, a * a + b * b])
      }
    queue.sort((a, b) => a[2] - b[2])
    for (let n = 0; n < Math.min(queue.length, limit); n++) this.mesh(queue[n][0], queue[n][1])
    for (let k of this.data.keys()) {
      let [a, b] = k.split(',')
      let d = Math.hypot(a - cx, b - cz)
      if (d > r + 1.4) this.remove(k)
      if (d > r + 3) this.data.delete(k)
    }
    return queue.length
  }
  dispose() {
    for (let k of this.meshes.keys()) this.remove(k)
    this.mat.dispose()
    this.water.dispose()
  }
}
