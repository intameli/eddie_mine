import { names, solid, plant } from './art.js'
export const recipes = [
  [8, 4, { 4: 1 }],
  [8, 4, { 22: 1 }],
  [44, 4, { 8: 1 }],
  [16, 1, { 8: 4 }],
  [50, 1, { 8: 3, 44: 2 }],
  [15, 4, { 44: 1, 45: 1 }],
  [19, 2, { 60: 1 }],
  [28, 4, { 8: 4 }],
  [9, 4, { 3: 4 }],
  [38, 2, { 3: 2, 24: 1 }],
  [51, 1, { 3: 3, 44: 2 }, 16],
  [53, 1, { 3: 3, 44: 1 }, 16],
  [55, 1, { 3: 2, 44: 1 }, 16],
  [57, 1, { 3: 1, 44: 2 }, 16],
  [17, 1, { 3: 8 }, 16],
  [18, 1, { 8: 6 }, 16],
  [30, 1, { 8: 3, 60: 2 }, 16],
  [46, 1, { 12: 1, 45: 1 }, 17],
  [14, 4, { 6: 4, 45: 1 }, 17],
  [62, 1, { 63: 1, 45: 1 }, 17],
  [58, 2, { 49: 3 }, 17],
  [20, 4, { 41: 2, 45: 1 }, 17],
  [29, 4, { 6: 4, 45: 1 }, 17],
  [52, 1, { 46: 3, 44: 2 }, 16],
  [54, 1, { 46: 3, 44: 1 }, 16],
  [56, 1, { 46: 2, 44: 1 }, 16],
  [64, 1, { 46: 6, 60: 1 }, 16],
  [65, 1, { 19: 6, 44: 5, 47: 1 }, 16],
  [34, 1, { 47: 4, 46: 4, 14: 4 }, 16],
  [41, 4, { 2: 2, 6: 2 }],
  [45, 1, { 4: 2 }, 17],
  [45, 1, { 22: 2 }, 17],
]
export const durability = { 50: 55, 51: 135, 52: 375, 53: 125, 54: 350, 55: 125, 56: 350, 57: 140 }
export const food = { 48: 3, 49: 1, 58: 7, 61: 4, 62: 9, 63: 2 }
export const palette = names.map((_, i) => i).filter((i) => i && ![31, 32, 37].includes(i))
export function fresh(name, seed, mode) {
  let creative = mode === 'Creative'
  return {
    id: Date.now() + '-' + Math.round(Math.random() * 1e6),
    name,
    seed,
    mode,
    edits: {},
    facing: {},
    holdTime: false,
    chests: {},
    crops: {},
    time: 0.38,
    day: 1,
    age: 0,
    storm: 0,
    nextStorm: 170,
    player: {
      x: 0.5,
      y: 33,
      z: 18.5,
      yaw: 0,
      pitch: -0.23,
      hp: 20,
      hunger: 20,
      breath: 12,
      fly: false,
      home: null,
      slot: 0,
      bar: creative ? [1, 3, 8, 4, 14, 20, 15, 7, 25] : [50, 8, 15, 61, 0, 0, 0, 0, 0],
      inv: creative ? {} : { 50: 1, 8: 12, 15: 4, 61: 3 },
      wear: {},
      kills: 0,
      dug: 0,
    },
  }
}
export function mining(i, item, creative) {
  if (creative) return [0.13, true]
  if (i === 35) return [Infinity, false]
  if (plant(i)) return [0.1, true]
  if ([3, 9, 11, 12, 13, 17, 39, 29, 20, 43].includes(i)) {
    let tier = { 50: 1, 51: 2, 52: 3 }[item] || 0
    let need = i === 13 || i === 39 ? 3 : i === 12 ? 2 : 1
    return [(need === 3 ? 2.5 : 1.7) / (tier ? tier * 2 : 0.38), tier >= need, need]
  }
  if ([4, 8, 16, 18, 22, 28, 30].includes(i))
    return [item === 54 ? 0.23 : item === 53 ? 0.4 : 1.08, true]
  if ([1, 2, 6, 10, 38, 41].includes(i)) return [item === 57 ? 0.16 : 0.5, true]
  return [0.26, true]
}
export function drop(i) {
  if ([5, 21, 23].includes(i) && Math.random() < 0.19) return [61, 1]
  return [
    { 1: 2, 11: 45, 13: 47, 31: 59, 32: 49, 36: 48, 37: 59, 24: Math.random() < 0.52 ? 59 : 24 }[
      i
    ] || i,
    i === 32 || i === 36 ? 2 : 1,
  ]
}
export function validated(v) {
  const obj = (x) => x && Object.getPrototypeOf(x) === Object.prototype
  const num = (x, max = 1e6) => Number.isFinite(x) && Math.abs(x) <= max
  const record = (o, fn) => obj(o) && Object.entries(o).every(([k, n]) => fn(k, n))
  const stack = (o) =>
    record(o, (k, n) => /^\d{1,2}$/.test(k) && names[k] && Number.isInteger(n) && n >= 0 && n < 1e7)
  const loc = (k) => /^-?\d{1,7},\d{1,2},-?\d{1,7}$/.test(k)
  let p = v?.player
  if (
    !obj(v) ||
    !obj(p) ||
    !['Creative', 'Survival'].includes(v.mode) ||
    typeof v.name !== 'string' ||
    typeof v.seed !== 'string' ||
    v.name.length > 36 ||
    v.seed.length > 80 ||
    !['x', 'y', 'z', 'yaw', 'pitch', 'hp', 'hunger', 'slot', 'breath', 'kills', 'dug'].every((k) =>
      num(p[k]),
    ) ||
    !Number.isInteger(p.slot) ||
    p.slot < 0 ||
    p.slot > 8 ||
    !num(p.y, 160) ||
    p.y < 0 ||
    !['time', 'day', 'age', 'storm', 'nextStorm'].every((k) => num(v[k], 1e9)) ||
    v.time < 0 ||
    v.time >= 1 ||
    !Array.isArray(p.bar) ||
    p.bar.length !== 9 ||
    !p.bar.every((i) => Number.isInteger(i) && names[i]) ||
    !stack(p.inv) ||
    !stack(p.wear) ||
    !record(
      v.edits,
      (k, d) =>
        /^-?\d{1,6},-?\d{1,6}$/.test(k) &&
        record(
          d,
          (q, i) => /^\d{1,5}$/.test(q) && +q < 20480 && Number.isInteger(i) && i >= 0 && i < 44,
        ),
    ) ||
    (v.facing !== undefined &&
      !record(v.facing, (k, d) => loc(k) && [0, 1, 2, 4, 5].includes(d))) ||
    !record(v.chests, (k, d) => loc(k) && stack(d)) ||
    !record(v.crops, (k, t) => loc(k) && num(t, 1e9)) ||
    (p.home &&
      (!Array.isArray(p.home) ||
        p.home.length !== 3 ||
        !p.home.every((a) => num(a)) ||
        !num(p.home[1], 80)))
  )
    throw Error('Invalid world data')
  delete v.won // Older worlds stored a completion flag.
  v.facing ??= {}
  v.holdTime = v.holdTime === true && v.mode === 'Creative'
  p.fly = !!p.fly && v.mode === 'Creative'
  return v
}
