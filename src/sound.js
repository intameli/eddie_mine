// A shared noise buffer and short, material-specific resonances in Web Audio.
const surfaces = {
  earth: [680, 114],
  leaf: [3400, 185],
  wood: [1150, 243],
  rock: [2480, 453],
  glass: [4600, 1180],
  water: [1700, 320],
}
function surface(i) {
  if (i === 7) return 'water'
  if ([1, 5, 10, 21, 23, 24, 25, 26, 27, 31, 32, 36, 37, 38, 42].includes(i)) return 'leaf'
  if ([4, 8, 16, 18, 22, 28, 30, 33].includes(i)) return 'wood'
  if ([13, 14, 15, 34, 40].includes(i)) return 'glass'
  if ([3, 9, 11, 12, 17, 20, 29, 35, 39, 43].includes(i)) return 'rock'
  return 'earth'
}
let ctx, master, noise, wind, rain
function filteredNoise(freq, loop = false) {
  const filter = ctx.createBiquadFilter(),
    source = ctx.createBufferSource()
  source.buffer = noise
  source.loop = loop
  filter.frequency.value = freq
  filter.Q.value = -0.7
  source.connect(filter)
  return { source, filter }
}
function layer(freq) {
  const { source, filter } = filteredNoise(freq, true),
    volume = ctx.createGain()
  volume.gain.value = 0
  filter.connect(volume).connect(master)
  source.start()
  return volume.gain
}
function init() {
  ctx = new AudioContext()
  master = ctx.createGain()
  master.connect(ctx.destination)
  noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate)
  const data = noise.getChannelData(0)
  for (let j = 0; j < data.length; j++) data[j] = Math.random() * 2 - 1
  wind = layer(380)
  rain = layer(3100)
}
export function ambience(level, exposed, storm) {
  if (!ctx || !wind) return
  const t = ctx.currentTime
  wind.setTargetAtTime(
    level * 0.00065 * exposed * (1 + 0.22 * Math.sin(t * 0.68) + 0.17 * Math.cos(t * 1.2)),
    t,
    0.28,
  )
  rain.setTargetAtTime(storm ? level * 0.00058 * (0.15 + 0.85 * exposed) : 0, t, 0.24)
}
export function playSound(level, type, i) {
  if (!level) return
  try {
    if (!ctx) init()
    if (ctx.state === 'suspended') ctx.resume().catch(() => {})
    const t = ctx.currentTime,
      pitch = 0.91 + Math.random() * 0.18
    const envelope = (node, gain, length) => {
      const amp = ctx.createGain()
      amp.gain.setValueAtTime(0.0001, t)
      amp.gain.linearRampToValueAtTime(gain * level * 0.01, t + 0.004)
      amp.gain.exponentialRampToValueAtTime(0.0001, t + length)
      node.connect(amp).connect(master)
    }
    const tone = (from, to, length, volume) => {
      const s = ctx.createOscillator()
      s.type = 'triangle'
      s.frequency.setValueAtTime(from, t)
      s.frequency.exponentialRampToValueAtTime(to, t + length)
      envelope(s, volume, length)
      s.start(t)
      s.stop(t + length)
    }
    if (type === 'click') return tone(470, 240, 0.065, 0.16)
    if (type === 'switch') return tone(320, 210, 0.052, 0.085)
    if (type === 'craft') return tone(570, 1070, 0.17, 0.21)
    const material = surface(i)
    const [cut, freq] = surfaces[material]
    const [len, gain] = {
      step: [0.115, 0.15],
      land: [0.18, 0.28],
      hurt: [0.28, 0.43],
      hit: [0.105, 0.23],
      break: [0.23, 0.34],
      place: [0.135, 0.29],
      splash: [0.39, 0.31],
      eat: [0.22, 0.23],
    }[type] || [0.12, 0.2]
    const { source, filter } = filteredNoise(cut * pitch)
    const quiet = type === 'step' || type === 'land'
    filter.frequency.exponentialRampToValueAtTime(cut * 0.31, t + len)
    envelope(filter, gain * (material === 'earth' ? 1.4 : 1), len)
    source.start(t, Math.random() * 2, len)
    const f = type === 'hurt' ? 115 : freq * pitch * (quiet ? 0.48 : 1)
    if (material === 'water') tone(f * 0.66, f * 1.2, len, 0.053)
    else if (material === 'glass' && !quiet) tone(f, f * 0.98, 0.18, 0.061)
    else tone(f, f * 0.46, len * 0.76, gain * (material === 'leaf' ? 0.18 : 0.43))
  } catch {
    // The sandbox remains playable when the browser blocks audio.
  }
}
