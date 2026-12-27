import * as T from 'three'
export const names = [
  'Air',
  'Turf',
  'Loam',
  'Slate',
  'Pine log',
  'Pine needles',
  'Sand',
  'Water',
  'Pine boards',
  'Fieldstone',
  'Snow',
  'Cinder ore',
  'Copper ore',
  'Star crystal',
  'Glass',
  'Lantern',
  'Workbench',
  'Kiln',
  'Chest',
  'Linen',
  'Red tile',
  'Sun leaves',
  'Birch',
  'Birch leaves',
  'Meadow grass',
  'Poppy',
  'Daisy',
  'Bluebell',
  'Timber',
  'Sunbrick',
  'Bed',
  'Seedling',
  'Wheat',
  'Cactus',
  'Beacon',
  'Bedrock',
  'Berry bush',
  'Bare bush',
  'Moss',
  'Obsidian',
  'Frost',
  'Clay',
  'Marigold',
  'Gravel',
]
export const colors = [
  '000000',
  '83bf43',
  '966344',
  '81828a',
  '78412a',
  '34723d',
  'f6d58d',
  '2faaca',
  'c8874b',
  '7a7675',
  'f1faff',
  '444354',
  'd57749',
  '64e9e1',
  'a6e8ec',
  'ffbf43',
  '96532f',
  '595265',
  '985533',
  'fff0ca',
  'bc4c31',
  'e89d23',
  'f5e1bf',
  '69a83f',
  '77b33c',
  'e84933',
  'ffffff',
  '6481f5',
  '562e26',
  'e8a865',
  'b94548',
  '8ac33d',
  'f4bd3f',
  '53994c',
  '59faff',
  '343346',
  'bc3545',
  '4c983b',
  '5a9946',
  '413253',
  'a3dbf6',
  'be7152',
  'ffbc22',
  'ae9683',
]
export const plant = (i) => [24, 25, 26, 27, 31, 32, 36, 37, 42].includes(i)
export const solid = (i) => i && i !== 7 && !plant(i)
export const clear = (i) => !solid(i) || i === 14
export const items = {
  44: 'Stick',
  45: 'Cinder',
  46: 'Copper bar',
  47: 'Star shard',
  48: 'Berries',
  49: 'Grain',
  50: 'Wood pick',
  51: 'Stone pick',
  52: 'Copper pick',
  53: 'Stone axe',
  54: 'Copper axe',
  55: 'Stone sword',
  56: 'Copper sword',
  57: 'Shovel',
  58: 'Bread',
  59: 'Seeds',
  60: 'Fleece',
  61: 'Apple',
  62: 'Roast',
  63: 'Raw meat',
  64: 'Copper coat',
  65: 'Glider',
}
Object.assign(names, items)
export function canvas(w, h = w) {
  let c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}
function random(a) {
  return () => {
    a = (Math.imul(a, 1664525) + 1013904223) | 0
    return (a >>> 0) / 4294967296
  }
}
const atlas = canvas(256),
  ctx = atlas.getContext('2d'),
  rng = random(952)
function fill(c, col, x, y, w = 1, h = 1) {
  c.fillStyle = col
  c.fillRect(x, y, w, h)
}
function tint(hex, v) {
  let n = parseInt(hex, 16)
  return (
    'rgb(' +
    [n >> 16, (n >> 8) & 255, n & 255].map((a) => Math.max(0, Math.min(255, a + v))).join(',') +
    ')'
  )
}
export function tile(i, d) {
  if (i === 1) return d === 2 ? 1 : d === 3 ? 2 : 80
  if (i === 4 || i === 22 || i === 28) return d === 2 || d === 3 ? 81 : i
  if (i === 16 || i === 17 || i === 18 || i === 30)
    return d === 4 ? i : d === 2 ? i + 70 : i === 17 ? 9 : 8
  return i
}
for (let i of [...colors.keys(), 80, 81, 86, 87, 88, 100]) {
  if (!i) continue
  ctx.save()
  ctx.translate((i % 16) * 16, Math.floor(i / 16) * 16)
  ctx.beginPath()
  ctx.rect(0, 0, 16, 16)
  ctx.clip()
  const f = (x, y, w, h, col) => fill(ctx, '#' + col, x, y, w, h)
  const base = [11, 12, 13].includes(i) ? colors[3] : i === 80 ? colors[2] : colors[i] || 'ad6942'
  let noise = Array.from({ length: 16 }, () => rng() * 27 - 14)
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      let v = (rng() - 0.5) * ([19, 10, 6].includes(i) ? 14 : 32)
      if ([4, 22, 28, 33].includes(i)) v += noise[x] + (x % 5 === 1 ? -19 : 0)
      if ([8, 18, 88, 86, 16, 20, 29].includes(i))
        v += y % 4 === 3 ? -45 : y % 4 === 0 ? 19 : noise[y] * 0.5
      if (i === 20 && (x + Math.floor(y / 4) * 4) % 8 === 0) v -= 45
      if ([5, 21, 23, 38].includes(i)) v += (rng() - 0.5) * 29
      if (i === 9 || i === 29)
        v += x === ((y >> 2) * 5) % 8 || x === (((y >> 2) * 5) % 8) + 8 || y % 4 === 3 ? -34 : 8
      if (i === 81) v = Math.max(Math.abs(7.5 - x), Math.abs(7.5 - y)) % 3 < 1 ? -36 : 5
      fill(ctx, tint(i === 81 ? 'd3995f' : base, v), x, y)
    }
  if (i === 80)
    for (let x = 0; x < 16; x++) {
      let n = 3 + Math.floor(rng() * 4)
      for (let y = 0; y <= n; y++) fill(ctx, tint('82b93c', y === n ? -43 : rng() * 26 - 10), x, y)
    }
  if ([1, 2, 3, 5, 6, 9, 10, 21, 22, 23, 38, 43, 7, 39].includes(i))
    for (let k = 0; k < 20; k++) {
      let a = (rng() * 15) | 0,
        b = (rng() * 16) | 0
      fill(
        ctx,
        i === 22 ? '#56444b' : i === 7 ? '#44b8d2' : tint(base, rng() * 48 - 24),
        a,
        b,
        1 + ((rng() * 3) | 0),
        i === 7 ? 1 : 1 + ((rng() * 2) | 0),
      )
    }
  if ([1, 5, 21, 23, 38].includes(i)) {
    const r = random(i * 392)
    for (let j = 0; j < 15; j++) {
      let a = Math.floor(r() * 16),
        b = Math.floor(r() * 16),
        value = Math.floor(36 * r()) - 16
      fill(ctx, tint(base, value - 18), a, b + 1, 2, 1)
      fill(ctx, tint(base, value + 12), a, b, 1, 1)
      if (i !== 1) fill(ctx, tint(base, value), a + 1, b - 1, 2, 2)
    }
  }
  if ([11, 12, 13].includes(i))
    for (let k = 0; k < 6; k++) {
      let x = (rng() * 14) | 0,
        y = (rng() * 14) | 0
      fill(ctx, tint(colors[i], -45), x, y, 3, 3)
      f(x, y, 3, 2, colors[i])
      fill(ctx, tint(colors[i], 30), x, y, 2, 1)
    }
  if (i === 14) {
    ctx.clearRect(1, 1, 14, 14)
    f(2, 2, 4, 1, 'edffff')
    f(2, 3, 1, 3, 'edffff')
    f(12, 11, 1, 2, 'edffff')
  }
  if (i === 15 || i === 34) {
    f(0, 0, 16, 16, '683c32')
    f(1, 2, 14, 12, i === 15 ? 'ffa22d' : '42c6d9')
    f(3, 3, 10, 10, i === 15 ? 'ffec81' : '9ffdfa')
    f(6, 5, 4, 6, 'ffffe2')
    for (let x of [2, 12]) f(x, 0, 2, 16, 'ab5834')
  }
  if (i === 18 || i === 88 || i === 16 || i === 86) {
    for (let x of [0, 14]) {
      f(0, x, 16, 2, '5d322a')
      f(x, 0, 2, 16, '5d322a')
    }
    if (i === 18) {
      f(0, 6, 16, 2, '5d322a')
      f(6, 5, 4, 5, 'f9bd44')
      f(7, 7, 2, 2, '654535')
    } else if (i !== 88) {
      for (let x of [5, 10]) {
        f(x, 0, 1, 16, '653a2c')
        f(0, x, 16, 1, '653a2c')
      }
    }
  }
  if (i === 17 || i === 87) {
    f(1, 1, 14, 14, '827977')
    f(3, 3, 10, 10, '302c37')
    if (i === 17) {
      f(4, 9, 8, 3, 'eb5b1c')
      f(6, 8, 4, 4, 'ffcb50')
    }
  }
  if (i === 100 || i === 30) {
    f(0, 0, 16, 16, 'cb4943')
    f(1, 1, 14, 5, 'fff3cd')
    if (i === 30) f(0, 12, 16, 4, '814429')
  }
  if (plant(i)) {
    ctx.clearRect(0, 0, 16, 16)
    if ([36, 37].includes(i)) {
      for (let k = 0; k < 50; k++)
        f(1 + ((rng() * 12) | 0), 5 + ((rng() * 9) | 0), 3, 3, rng() < 0.5 ? '408535' : '76ae3b')
      if (i === 36)
        for (let k = 0; k < 9; k++) f(2 + ((rng() * 11) | 0), 5 + ((rng() * 9) | 0), 2, 2, 'ed2647')
    } else if ([24, 31, 32].includes(i)) {
      for (let k = 0; k < 9; k++) {
        let x = (rng() * 14) | 0,
          h = 2 + ((rng() * (i === 31 ? 5 : i === 32 ? 14 : 9)) | 0)
        f(x, 16 - h, 1, h, i === 32 ? 'dfa030' : rng() > 0.5 ? '79b636' : '579c33')
        f(x + (x < 8 ? -1 : 1), 15 - h, 1, 3, i === 32 ? 'ffe268' : '95c542')
      }
    } else {
      const petals = (x, y, r, col) => {
        f(x - r - 1, y - 1, r * 2 + 3, 3, col)
        f(x - 1, y - r - 1, 3, r * 2 + 3, col)
        f(x - 2, y - 2, 5, 5, col)
      }
      f(7, 5, 1, 11, '366d36')
      f(8, 7, 1, 9, '739831')
      f(4, 10, 3, 2, '5a992e')
      f(3, 9, 2, 2, '8bc746')
      f(9, 13, 3, 1, '427431')
      f(9, 12, 3, 1, '78bd3f')
      f(11, 11, 2, 2, '8fc846')
      if (i === 27) {
        f(6, 3, 2, 7, '416c37')
        for (const [x, y] of [
          [6, 4],
          [9, 7],
          [5, 9],
        ]) {
          f(x - 1, y - 1, 3, 3, '475ac5')
          f(x - 2, y, 5, 2, '708bff')
          f(x - 2, y + 1, 2, 1, 'aec6ff')
        }
      } else {
        petals(7, 6, 2, i === 25 ? 'ae2e3c' : i === 42 ? 'e17227' : 'cdddec')
        petals(7, 5, 2, colors[i])
        f(5, 3, 2, 1, i === 25 ? 'ff9560' : i === 42 ? 'ffed85' : 'fffcec')
        f(6, 5, 3, 3, i === 25 ? '632837' : 'ed952c')
        f(6, 5, 3, 2, i === 25 ? 'ffae32' : 'ffdc3c')
      }
    }
  }
  ctx.restore()
}
export const texture = new T.CanvasTexture(atlas)
texture.colorSpace = T.SRGBColorSpace
texture.magFilter = T.NearestFilter
texture.minFilter = T.NearestMipmapLinearFilter
// Stop at one pixel per tile. Smaller mip levels mix unrelated blocks and holes.
texture.generateMipmaps = false
texture.mipmaps.push(atlas)
for (let size = 128; size >= 16; size /= 2) {
  const level = canvas(size)
  level.getContext('2d').drawImage(texture.mipmaps.at(-1), 0, 0, size, size)
  texture.mipmaps.push(level)
}
// For antialiased edges, interpolate inside the visible part of the face.
// Extrapolating past a thin face can sample a neighboring tile or break the fog.
export function sampleFaceEdges(shader) {
  for (const stage of ['vertex', 'fragment']) {
    for (const attr of ['uv', 'color', 'fog']) {
      const chunk = attr + '_pars_' + stage
      shader[stage + 'Shader'] = shader[stage + 'Shader'].replace(
        '#include <' + chunk + '>',
        T.ShaderChunk[chunk].replace(/\bvarying\b/g, 'centroid varying'),
      )
    }
  }
}
const cache = {}
export function icon(i) {
  if (cache[i]) return cache[i]
  const c = canvas(32),
    g = c.getContext('2d')
  g.imageSmoothingEnabled = false
  function face(d, ...m) {
    let a = tile(i, d)
    g.setTransform(...m)
    g.drawImage(atlas, (a % 16) * 16, (a >> 4) * 16, 16, 16, 0, 0, 16, 16)
    if (d !== 2) fill(g, d === 0 ? '#150f284c' : '#36162b1b', 0, 0, 16, 16)
  }
  if (i < 44 && !plant(i)) {
    face(4, 0.88, 0.42, 0, 1, 2, 8)
    face(0, 0.88, -0.42, 0, 1, 16, 14.7)
    face(2, 0.88, 0.42, -0.88, 0.42, 16, 1.3)
  } else if (i < 44) face(2, 1.8, 0, 0, 1.8, 2, 1)
  else {
    const p = (x, y, w, h, col) => fill(g, '#' + col, x * 2, y * 2, w * 2, h * 2)
    const dark = '342436',
      white = 'fff4d4',
      gold = 'ffbb36',
      lime = '73bd43',
      red = 'f04037',
      brown = '9d5a36',
      gray = '8d95a3'
    const rect = (x, y, w, h, col) => {
      p(x - 1, y - 1, w + 2, h + 2, dark)
      p(x, y, w, h, col)
    }
    if (i === 'map') {
      rect(2, 3, 12, 10, 'efb661')
      p(1, 4, 14, 8, 'ffe5a0')
      p(5, 3, 1, 10, 'cf8f53')
      p(10, 3, 1, 10, 'cf8f53')
      p(2, 6, 2, 4, lime)
      p(4, 8, 4, 2, lime)
      p(7, 7, 2, 2, lime)
      for (let j = 0; j < 4; j++) {
        p(10 + j, 5 + j, 1, 1, red)
        p(13 - j, 5 + j, 1, 1, red)
      }
    } else if (i === 'gear') {
      for (let y = 0; y < 16; y++)
        for (let x = 0; x < 16; x++) {
          let dx = Math.abs(x - 7.5),
            dy = Math.abs(y - 7.5),
            d = Math.hypot(dx, dy),
            r = dx < 2 || dy < 2 || Math.abs(dx - dy) < 2 ? 7.5 : 5.8
          if (d < r && d > 1.7)
            p(
              x,
              y,
              1,
              1,
              d > r - 1.3 || d < 3 ? dark : y < 6 ? 'f0f5fa' : y < 10 ? 'a7bfd2' : '7387a0',
            )
        }
    } else if (i === 'music' || i === 'mute') {
      p(1, 6, 4, 5, dark)
      for (let x = 3; x < 9; x++) p(x, 8 - x + 2, 1, 2 * x - 3, dark)
      if (i === 'mute') {
        for (let x = 0; x < 5; x++) {
          p(10 + x, 6 + x, 1, 1, dark)
          p(14 - x, 6 + x, 1, 1, dark)
        }
      } else {
        p(10, 6, 1, 5, dark)
        p(12, 4, 1, 2, dark)
        p(13, 6, 1, 5, dark)
        p(12, 11, 1, 2, dark)
      }
    } else if (i === 'full') {
      for (let x of [1, 10])
        for (let y of [1, 10]) {
          p(x, y === 1 ? y : 13, 5, 2, dark)
          p(x === 1 ? x : 13, y, 2, 5, dark)
        }
    } else if (i === 'delete') {
      rect(4, 5, 8, 9, gray)
      p(2, 3, 12, 2, dark)
      p(6, 1, 4, 2, dark)
      p(6, 7, 1, 5, dark)
      p(9, 7, 1, 5, dark)
    } else if (i === 'save') {
      p(7, 1, 2, 10, dark)
      for (let j = 0; j < 5; j++) p(3 + j, 6 + j, 10 - j * 2, 1, dark)
      p(2, 12, 12, 2, dark)
    } else if (i === 'food' || i === 'hungry') {
      const empty = i === 'hungry'
      rect(3, 10, 3, 3, empty ? '74505b' : white)
      rect(5, 8, 3, 3, empty ? '74505b' : white)
      rect(6, 4, 7, 6, empty ? '74505b' : 'a7492b')
      rect(8, 2, 5, 6, empty ? '74505b' : 'ec8432')
      p(6, 4, 7, 4, empty ? '74505b' : 'ee8f34')
      if (!empty) {
        p(8, 3, 3, 2, 'ffda6e')
        p(6, 6, 2, 1, 'ffbf49')
      }
    } else if (i === 'heart' || i === 'empty') {
      let rows = [
        '011110011110',
        '122221122221',
        '123222222221',
        '122222222221',
        '122222222221',
        '012222222210',
        '001222222100',
        '000122221000',
        '000012210000',
        '000001100000',
      ]
      rows.forEach((s, y) =>
        [...s].forEach(
          (v, x) =>
            v != '0' &&
            p(
              x + 2,
              y + 3,
              1,
              1,
              v == '1'
                ? dark
                : i === 'empty'
                  ? '74505b'
                  : v == '3'
                    ? white
                    : y > 6
                      ? 'bc232e'
                      : red,
            ),
        ),
      )
    } else if (i === 44 || (i >= 50 && i <= 57)) {
      let metal = i === 50 ? 'd9984d' : [52, 54, 56].includes(i) ? 'f38146' : gray
      // Paint silhouettes first to keep the handle continuous at pixel scale.
      let parts = []
      const mark = (x, y, w, h, col) => parts.push([x, y, w, h, col])
      for (let j = 0; j < 11; j++) mark(1 + j, 13 - j, 2, 1, brown)
      if (i >= 50 && i <= 52) {
        for (let j = 0; j < 10; j++) mark(4 + j, 1 + Math.round((j * j) / 14), 2, 2, metal)
        mark(13, 8, 1, 2, metal)
        mark(5, 1, 3, 1, white)
      }
      if (i === 53 || i === 54) {
        mark(6, 1, 6, 6, metal)
        mark(5, 2, 2, 4, white)
        mark(12, 3, 2, 2, metal)
      }
      if (i === 55 || i === 56) {
        for (let j = 0; j < 8; j++) {
          mark(j + 6, 8 - j, 2, 2, metal)
          mark(j + 6, 8 - j, 1, 1, white)
        }
        for (let j = 0; j < 6; j++) mark(3 + j, 7 + j, 1, 1, gold)
      }
      if (i === 57) {
        mark(9, 2, 5, 5, metal)
        mark(10, 2, 3, 1, white)
      }
      for (let [x, y, w, h] of parts) p(x - 1, y - 1, w + 2, h + 2, dark)
      for (let v of parts) p(...v)
    } else if (i === 'hand') {
      for (let j = 0; j < 8; j++) rect(j + 1, 12 - j, 5, 5, 'd29362')
      for (let j = 0; j < 8; j++) p(j + 1, 12 - j, 5, 5, j > 3 ? 'f3b379' : '438195')
      p(9, 5, 3, 1, 'ffce8c')
      p(11, 7, 2, 1, 'ca8555')
    } else if (i === 61) {
      rect(4, 5, 8, 8, 'bc3034')
      rect(3, 6, 10, 5, 'cf3835')
      p(4, 5, 8, 5, 'f04637')
      p(5, 6, 2, 2, 'ffbc77')
      p(7, 2, 2, 4, dark)
      p(9, 2, 4, 2, '488434')
      p(10, 1, 4, 2, '9dd74d')
    } else if (i === 47) {
      for (let y = 1; y < 15; y++) {
        const r = Math.min(5, y, 15 - y)
        p(8 - r, y, 2 * r, 1, dark)
        p(9 - r, y, 2 * r - 2, 1, '24a5c2')
        p(9 - r, y, r - 1, 1, '72fff6')
      }
      p(6, 5, 2, 3, 'ffffff')
    } else if (i === 64 || i === 65) {
      rect(4, 4, 8, 10, i === 64 ? 'd9774b' : '91bded')
      p(2, 3, 4, 5, gold)
      p(10, 3, 4, 5, gold)
    } else if (i === 59 || i === 49 || i === 48) {
      for (let [x, y] of [
        [3, 9],
        [7, 5],
        [10, 10],
      ])
        rect(x, y, 3, 3, i === 48 ? red : i === 49 ? gold : lime)
      p(5, 3, 3, 2, lime)
    } else {
      let col =
        {
          45: '4c4553',
          46: 'ed8444',
          47: '53eadd',
          58: 'e9a842',
          60: white,
          61: red,
          62: brown,
          63: 'ed8081',
          food: 'f6b536',
          hungry: '725059',
        }[i] || gold
      let wide = i === 58 || i === 46
      rect(wide ? 2 : 4, 6, wide ? 12 : 8, 6, col)
      p(wide ? 4 : 5, 4, wide ? 8 : 6, 2, dark)
      p(wide ? 4 : 5, 5, wide ? 8 : 6, 2, col)
      p(5, 6, 3, 1, white)
      if (i === 61) p(8, 2, 4, 2, lime)
    }
  }
  return (cache[i] = c.toDataURL())
}
const alphabet = {
  S: [
    '0111110',
    '1111111',
    '1100011',
    '1100000',
    '1111110',
    '0111111',
    '0000011',
    '1100011',
    '1111111',
    '0111110',
  ],
  U: [
    '1100011',
    '1100011',
    '1100011',
    '1100011',
    '1100011',
    '1100011',
    '1100011',
    '1100011',
    '1111111',
    '0111110',
  ],
  N: [
    '1100011',
    '1110011',
    '1110011',
    '1111011',
    '1111011',
    '1101111',
    '1101111',
    '1100111',
    '1100111',
    '1100011',
  ],
  V: [
    '1100011',
    '1100011',
    '1100011',
    '1100011',
    '1100011',
    '1100011',
    '1100011',
    '0110110',
    '0111110',
    '0011100',
  ],
  A: [
    '0011100',
    '0111110',
    '1110111',
    '1100011',
    '1100011',
    '1111111',
    '1111111',
    '1100011',
    '1100011',
    '1100011',
  ],
  L: [
    '110000',
    '110000',
    '110000',
    '110000',
    '110000',
    '110000',
    '110000',
    '110000',
    '111111',
    '111111',
  ],
  E: [
    '111111',
    '111111',
    '110000',
    '110000',
    '111110',
    '111110',
    '110000',
    '110000',
    '111111',
    '111111',
  ],
}
export function logo() {
  let c = canvas(244, 86),
    g = c.getContext('2d'),
    rand = random(31),
    ink = '#352337'
  const f = (x, y, w, h, k) => fill(g, k, x, y, w, h)
  const sun = (x, y) => {
    for (let a = 0; a < 16; a++) {
      let r = (a * Math.PI) / 8
      for (let j = 23; j < (a % 2 ? 26 : 30); j++)
        f(x + Math.round(Math.cos(r) * j) - 1, y + Math.round(Math.sin(r) * j) - 1, 3, 3, '#fff7a3')
    }
    for (let v = -20; v <= 20; v++) {
      let w = Math.round(Math.sqrt(400 - v * v))
      f(
        x - w,
        y + v,
        2 * w,
        1,
        v < -16 ? '#fffee8' : v < -10 ? '#fffbb0' : v < 0 ? '#ffdf63' : '#ffbb41',
      )
    }
  }
  sun(122, 31)
  let cells = [],
    x = 16
  for (let ch of 'SUNVALE') {
    let glyph = alphabet[ch]
    glyph.forEach((row, b) =>
      [...row].forEach((v, a) => {
        if (v === '1') cells.push([x + a * 4, 25 + b * 4, b])
      }),
    )
    x += glyph[0].length * 4 + 5
  }
  for (let [a, b] of cells) f(a - 3, b - 3, 10, 18, ink)
  for (let [a, b] of cells) f(a, b, 4, 11, '#994637')
  for (let [a, b] of cells) f(a, b, 4, 8, '#db7434')
  for (let [a, b] of cells) f(a - 1, b - 1, 6, 7, ink)
  for (let [a, b, j] of cells) {
    let col = [
      '#ffffdf',
      '#fffdd4',
      '#fff7bd',
      '#fff4ac',
      '#ffec94',
      '#ffe582',
      '#ffda6a',
      '#ffd05a',
      '#ffbd45',
      '#ffa932',
    ][j]
    f(a, b, 4, 4, col)
    if (rand() < 0.19) f(a + ((rand() * 3) | 0), b + 1, 2, 2, '#fffce948')
    if (!cells.some(([p, q]) => p === a && q === b - 4)) f(a, b, 4, 2, '#fffdeb')
    if (!cells.some(([p, q]) => p === a && q === b + 4)) f(a, b + 3, 4, 1, '#eb822b')
  }
  const spark = (x, y, s) => {
    f(x - s, y - 1, 2 * s + 1, 3, '#fff8a4')
    f(x - 1, y - s, 3, s * 2 + 1, '#fff8a4')
    f(x - 2, y - 2, 5, 5, '#fffef2')
  }
  spark(21, 20, 5)
  spark(55, 12, 3)
  spark(224, 60, 6)
  spark(201, 16, 4)
  spark(91, 75, 3)
  return c.toDataURL()
}
