import * as T from 'three'
import { scene, cam, render, land, beacons, loadLand, box } from './scene.js'
import { playSound, ambience } from './sound.js'
import { canvas, icon, logo, names, solid, plant, colors } from './art.js'
import { H } from './land.js'
import { recipes, durability, food, palette, fresh, mining, drop, validated } from './rules.js'
import { mobs, ground, hitMob, clearMobs, updateMobs, pasture, animatePasture } from './mobs.js'
const $ = (id) => document.getElementById(id),
  ui = $('ui'),
  screen = $('world'),
  floor = Math.floor,
  clamp = (a, l, h) => Math.max(l, Math.min(h, a))
const img = (i) => '<img draggable="false" alt="" src="' + icon(i) + '">',
  esc = (s) =>
    String(s)
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
const isTouch = matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 0
let W = null,
  p = null,
  mode = 'title',
  creative = false,
  toastTimeout,
  clean = false,
  damageFlash = 0,
  coyote = 0,
  jumpBuffer = 0,
  dirtyHUD = true,
  titleSeed = 'Sunvale',
  tip = 0
let keys = {},
  down = false,
  use = false,
  velocity = new T.Vector3(),
  grounded = false,
  swim = false,
  under = false,
  cool = 0,
  useCool = 0,
  invuln = 0,
  progress = 0,
  target = null,
  swing = 0,
  motion = { phase: 0, stride: 0, landing: 0, sway: 0, fov: 0 },
  regen = 0,
  lastJump = -10,
  autoSave = 0,
  info = false,
  lockPending = false,
  drag = null,
  dragged = false
let targetMob = null,
  gameTime = 0,
  chest = null,
  lastInfo = 0,
  saveWarning = false
const storeKey = 'sunvale.v1.',
  memory = {}
function read(k, fallback) {
  try {
    return memory[k] ?? JSON.parse(localStorage.getItem(storeKey + k)) ?? fallback
  } catch {
    return memory[k] ?? fallback
  }
}
function write(k, v) {
  memory[k] = v
  try {
    localStorage.setItem(storeKey + k, JSON.stringify(v))
    return true
  } catch {
    saveWarning = true
    toast('Browser storage unavailable. Export your world from Pause.')
    return false
  }
}
let worlds = read('worlds', []),
  opt = {
    volume: 45,
    sensitivity: 38,
    distance: 5,
    fov: 74,
    shadows: true,
    bob: !matchMedia('(prefers-reduced-motion: reduce)').matches,
    hand: true,
    invert: false,
    touch: isTouch,
    ...read('options', {}),
  }
function sound(type, i) {
  playSound(opt.volume, type, i)
}
const pickups = new Map()
function pickup(i, n) {
  if (mode !== 'game' || clean) return
  let entry = pickups.get(i)
  if (!entry) {
    entry = { count: 0, el: document.createElement('div') }
    $('pickups').appendChild(entry.el)
  }
  entry.count += n
  entry.until = gameTime + 2.2
  entry.el.innerHTML = img(i) + '<span>+' + entry.count + ' ' + names[i] + '</span>'
  entry.el.style.opacity = 1
  pickups.delete(i)
  pickups.set(i, entry)
  if (pickups.size > 3) {
    const [first, old] = pickups.entries().next().value
    old.el.remove()
    pickups.delete(first)
  }
}
function toast(s, ms = 2200) {
  if (mode === 'game' && clean) return
  $('toast').textContent = s
  $('toast').hidden = false
  clearTimeout(toastTimeout)
  toastTimeout = setTimeout(() => ($('toast').hidden = true), ms)
}
function save() {
  if (!W) return
  W.saved = Date.now()
  let ok = write('save.' + W.id, W)
  worlds = [
    { id: W.id, name: W.name, mode: W.mode, day: W.day, saved: W.saved },
    ...worlds.filter((w) => w.id !== W.id),
  ]
  if (ok) write('worlds', worlds)
  autoSave = 20
}
function fetchWorld(id) {
  try {
    return validated(read('save.' + id, null))
  } catch {
    toast('Could not open this save. Try importing a backup.')
    return null
  }
}
function download(w) {
  if (!w) return
  let url = URL.createObjectURL(new Blob([JSON.stringify(w)], { type: 'application/json' })),
    a = document.createElement('a')
  a.href = url
  a.download = w.name.replace(/[^a-z0-9 _-]/gi, '_') + '.sunvale.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
$('import').onchange = async (e) => {
  let f = e.target.files[0]
  if (!f) return
  try {
    if (f.size > 12000000) throw Error()
    let v = validated(JSON.parse(await f.text()))
    v.id = fresh().id
    start(v, false)
  } catch {
    toast('Select a valid Sunvale JSON save under 12 MB.')
  }
  e.target.value = ''
}
function resetKeys() {
  keys = {}
  down = use = false
  progress = 0
  drag = null
  jumpBuffer = 0
}
function hideHUD() {
  for (let id of ['hud', 'wet', 'hit']) $(id).hidden = true
  outline.visible = damage.visible = false
  $('pickups').replaceChildren()
  pickups.clear()
  ambience(0, 0, false)
}
function panel(k, title, html, back = 'pause', wide = false) {
  $('toast').hidden = true
  mode = k
  resetKeys()
  hideHUD()
  lockPending = false
  if (document.pointerLockElement) document.exitPointerLock()
  ui.className = 'shade'
  ui.innerHTML =
    '<section class="frame panel' +
    (wide ? ' wide' : '') +
    '"><header><h1>' +
    title +
    '</h1>' +
    (back ? '<button aria-label="Back" data-go="' + back + '">×</button>' : '') +
    '</header>' +
    html +
    '</section>'
}
const btn = (a, s, h = '') => '<button data-go="' + a + '" class="' + h + '">' + s + '</button>'
const square = (a, i, label) =>
  '<button class="square" title="' +
  label +
  '" aria-label="' +
  label +
  '" data-go="' +
  a +
  '">' +
  img(i) +
  '</button>'
function title() {
  W = null
  p = null
  mode = 'title'
  resetKeys()
  hideHUD()
  clearMobs()
  clearParticles()
  $('tint').hidden = false
  $('toast').hidden = true
  loadLand(titleSeed, {})
  land.stream(0, 19, 7, 200, true)
  pasture()
  ui.className = ''
  ui.innerHTML =
    '<div id="menu"><div id="brand"><img id="logo" alt="Sunvale" src="' +
    logo() +
    '"></div><div class="stack">' +
    btn('play', img(1) + (worlds.length ? 'Continue' : 'Play'), 'primary') +
    btn('worlds', img('map') + 'Worlds') +
    btn('settings', img('gear') + 'Settings') +
    '</div></div><div class="version">v1.1.0</div><div class="corner">' +
    square('sound', opt.volume ? 'music' : 'mute', opt.volume ? 'Mute sound' : 'Enable sound') +
    square('full', 'full', 'Full screen') +
    '</div>'
}
function worldsPage() {
  panel(
    'worlds',
    'Worlds',
    '<div class="stack">' +
      (worlds.length
        ? worlds
            .map(
              (w, i) =>
                '<div class="world"><button data-go="load' +
                i +
                '" class="choose">' +
                esc(w.name) +
                '<small>' +
                w.mode +
                ' · Day ' +
                w.day +
                ' · ' +
                new Date(w.saved).toLocaleDateString() +
                '</small></button>' +
                square('export' + i, 'save', 'Export world') +
                square('delete' + i, 'delete', 'Delete world') +
                '</div>',
            )
            .join('')
        : '<p>Create your first world or import a Sunvale save.</p>') +
      btn('new', 'New world', 'primary') +
      btn('import', 'Import save') +
      '</div>',
    'title',
  )
}
function newPage() {
  panel(
    'new',
    'New world',
    '<div class="stack"><label>Name<input id="name" maxlength="36" type="text" value="Valley ' +
      (worlds.length + 1) +
      '"></label><label>Seed<input type="text" maxlength="80" id="seed" placeholder="Random"></label><label>Mode<select id="gm"><option>Survival</option><option>Creative</option></select></label><p class="small" id="desc">A living valley with crafting, hunger and night creatures.</p>' +
      btn('create', 'Create world', 'primary') +
      '</div>',
    'worlds',
  )
  $('gm').onchange = () =>
    ($('desc').textContent =
      $('gm').value === 'Creative'
        ? 'Unlimited materials, flight and no damage.'
        : 'A living valley with crafting, hunger and night creatures.')
}
function settings() {
  let range = (k, name, min, max) =>
    '<label>' +
    name +
    ' <span id="v' +
    k +
    '">' +
    opt[k] +
    '</span><input data-key="' +
    k +
    '" type="range" min="' +
    min +
    '" max="' +
    max +
    '" value="' +
    opt[k] +
    '"></label>'
  let check = (k, name) =>
    '<label>' +
    name +
    '<input data-key="' +
    k +
    '" type="checkbox" ' +
    (opt[k] ? 'checked' : '') +
    '></label>'
  panel(
    'settings',
    'Settings',
    '<div class="stack">' +
      range('volume', 'Sound', 0, 100) +
      range('sensitivity', 'Sensitivity', 5, 100) +
      range('distance', 'View distance', 3, 9) +
      range('fov', 'Field of view', 55, 100) +
      check('shadows', 'Sun shadows') +
      check('bob', 'View bobbing') +
      check('hand', 'Show item') +
      check('invert', 'Invert vertical look') +
      check('touch', 'Touch controls') +
      btn('guide', 'Field guide') +
      btn(W ? 'pause' : 'title', 'Done', 'primary') +
      '</div>',
    W ? 'pause' : 'title',
  )
}
ui.addEventListener('input', (e) => {
  let a = e.target,
    k = a.dataset.key
  if (!k) return
  opt[k] = a.type === 'checkbox' ? a.checked : +a.value
  if ($('v' + k)) $('v' + k).textContent = opt[k]
  write('options', opt)
})
function guide() {
  panel(
    'guide',
    'Field guide',
    '<div class="bag"><div><div class="binding">' +
      [
        ['W A S D', 'Move'],
        ['Mouse or drag', 'Look'],
        ['Space', 'Jump or swim up'],
        ['Shift / R', 'Sneak / sprint'],
        ['Left click / F', 'Mine or attack'],
        ['Right click / Q', 'Place, use or eat'],
        ['Middle click', 'Pick block'],
        ['1–9 / Wheel', 'Select slot'],
        ['E', 'Pack and crafting'],
        ['M / F3', 'Map / coordinates'],
        ['G', 'Glide with glider'],
        ['Double Space', 'Creative flight'],
        ['Shift in flight', 'Descend'],
        ['F1', 'Hide interface'],
        ['Esc / P', 'Pause'],
        ['H', 'Field guide'],
      ]
        .map(([a, b]) => '<span>' + a + '</span><span>' + b + '</span>')
        .join('') +
      '</div></div><div class="notes"><h2>' +
      img(16) +
      ' Building</h2><p>Pick a slot in your pack, then choose an item. Shift + Use places blocks against stations. Shift-click moves a full stack in a chest.</p>' +
      '<h2>' +
      img(52) +
      ' Tools</h2><p>Workbenches and kilns work within four blocks. The windmill has both. A wood pick collects slate and cinder, stone collects copper, and copper collects star crystals below Y 14.</p>' +
      '<h2>' +
      img(25) +
      ' Outdoors</h2><p>Seeds grow on turf, loam or moss. Berry bushes regrow after picking. Beds set your home and let you sleep through the night.</p>' +
      btn(W ? 'resume' : 'settings', W ? 'Back to game' : 'Settings', 'primary') +
      '</div></div>',
    W ? 'resume' : 'settings',
    true,
  )
}
function chart() {
  let x = floor(p.x),
    z = floor(p.z),
    home = p.home || [0.5, 0, 18.5]
  let dist = Math.round(Math.hypot(p.x - home[0], p.z - home[2]))
  let legend = [
    [30, 'Home'],
    [20, 'Mill'],
    [18, 'Ruins'],
    [34, 'Beacon'],
  ]
  panel(
    'map',
    'Valley map',
    '<div class="bag"><canvas id="map" width="576" height="576" style="width:100%;border:4px solid #5a3640"></canvas><div class="stack" style="align-content:start"><h2>' +
      land.biome(x, z) +
      '</h2><p>Day ' +
      W.day +
      ' · X ' +
      x +
      '  Y ' +
      floor(p.y) +
      '  Z ' +
      z +
      '</p><p>Home is ' +
      dist +
      (dist === 1 ? ' block' : ' blocks') +
      ' away<br>X ' +
      floor(home[0]) +
      '  Z ' +
      floor(home[2]) +
      '</p><div class="binding">' +
      legend
        .map(
          ([i, s]) =>
            '<div style="display:flex;align-items:center;gap:6px"><img width="32" src="' +
            icon(i) +
            '">' +
            s +
            '</div>',
        )
        .join('') +
      '</div><p class="small">North is up · 288 blocks across</p>' +
      btn('resume', 'Done', 'primary') +
      '</div></div>',
    'resume',
    true,
  )
  let g = $('map').getContext('2d'),
    height = new Int16Array(288),
    points = []
  for (let j = 0; j < 288; j++)
    for (let i = 0; i < 288; i++) {
      let a = x + i - 144,
        b = z + j - 144,
        h = land.height(a, b),
        bio = land.biome(a, b, h)
      let col =
        h < 23
          ? '3f9eb8'
          : h === 23 || bio === 'Dunes'
            ? 'efd48e'
            : h > 38 || bio === 'Frostwood'
              ? 'e6eddf'
              : bio === 'Pinewood'
                ? '538353'
                : '93b95b'
      let shade = j ? clamp((h - height[i]) * 18 + Math.floor((h - 26) / 3) * 2, -39, 32) : 0
      height[i] = h
      g.fillStyle =
        'rgb(' + [0, 2, 4].map((n) => parseInt(col.slice(n, n + 2), 16) + shade).join(',') + ')'
      g.fillRect(i * 2, j * 2, 2, 2)
      if ((a & 15) === 8 && (b & 15) === 8 && land.ruin(a >> 4, b >> 4)) points.push([a, b, 18])
    }
  for (let [k, edits] of Object.entries(W.edits))
    for (let [q, v] of Object.entries(edits))
      if (v === 34) {
        let [a, b] = k.split(',').map(Number)
        points.push([a * 16 + (q & 15), b * 16 + ((q >> 4) & 15), 34])
      }
  points.push([14, -19, 20], [home[0], home[2], 30])
  g.imageSmoothingEnabled = false
  for (let [a, b, i] of points) {
    let pic = new Image()
    pic.onload = () => {
      g.drawImage(
        pic,
        Math.round(288 + 2 * (a - x) - 18),
        Math.round(288 + 2 * (b - z) - 18),
        36,
        36,
      )
      arrow()
    }
    pic.src = icon(i)
  }
  function arrow() {
    g.save()
    g.translate(288, 288)
    g.rotate(-p.yaw)
    g.fillStyle = '#fff9dd'
    g.strokeStyle = '#512635'
    g.lineWidth = 4
    g.beginPath()
    g.moveTo(0, -16)
    g.lineTo(11, 12)
    g.lineTo(0, 6)
    g.lineTo(-11, 12)
    g.closePath()
    g.stroke()
    g.fill()
    g.restore()
  }
  arrow()
}
function pause() {
  if (!W || mode === 'dead') return
  save()
  panel(
    'pause',
    'Paused',
    '<div class="stack"><p>' +
      esc(W.name) +
      ' · ' +
      W.mode +
      ' · Day ' +
      W.day +
      '</p>' +
      btn('resume', 'Resume', 'primary') +
      '<div class="row">' +
      btn('bag', 'Pack') +
      btn('map', 'Map') +
      '</div>' +
      '<div class="row">' +
      btn('guide', 'Field guide') +
      btn('settings', 'Settings') +
      '</div><div class="row">' +
      btn('backup', 'Export save') +
      btn('full', 'Full screen') +
      '</div>' +
      btn('quit', 'Save and quit') +
      '<p class="small">' +
      (saveWarning
        ? 'Storage full or blocked. Export a backup before quitting.'
        : 'Autosaves in this browser · Seed ' + esc(W.seed)) +
      '</p></div>',
    'resume',
  )
}
function start(w, lock = true) {
  if (!w) return
  W = w
  p = W.player
  creative = W.mode === 'Creative'
  category = 0
  readyOnly = false
  clearMobs()
  clearParticles()
  // Most first visits can reuse the title scene's already meshed valley.
  if (W.seed === titleSeed && !Object.keys(W.edits).length) {
    land.edits = W.edits
    land.facing = W.facing
  } else loadLand(W.seed, W.edits, W.facing)
  land.stream(p.x, p.z, opt.distance, 54)
  if (!W.age) pasture()
  if (W.age === 0) {
    p.y = ground(p.x, p.z) + 0.02
    if (cam.aspect < 0.8) p.yaw = -0.15
  }
  velocity.set(0, 0, 0)
  grounded = false
  invuln = 1.5
  regen = cool = useCool = damageFlash = swing = coyote = 0
  motion = { phase: 0, stride: 0, landing: 0, sway: 0, fov: 0 }
  clean = swim = under = false
  lastJump = -10
  save()
  $('tint').hidden = true
  if (p.hp <= 0) {
    die()
    return
  }
  resume(lock)
  if (!W.age && !opt.touch && !saveWarning)
    toast(
      creative
        ? 'E  Pack   ·   Double Space  Fly   ·   H  Guide'
        : 'WASD  Move   ·   E  Pack   ·   H  Guide',
      3200,
    )
}
function resume(lock = true) {
  if (!W) return
  mode = 'game'
  ui.className = ''
  ui.innerHTML = ''
  if (opt.touch) clean = false
  $('hud').hidden = clean
  $('hit').hidden = false
  $('touch').hidden = !opt.touch
  $('belt').style.pointerEvents = opt.touch ? 'auto' : 'none'
  resetKeys()
  refresh()
  tip = 1.5
  target = null
  targetMob = null
  progress = 0
  if (lock && !opt.touch) requestLock()
}
function requestLock() {
  if (document.pointerLockElement || lockPending || !screen.requestPointerLock) return
  lockPending = true
  try {
    screen.requestPointerLock()?.catch(() => {
      lockPending = false
    })
  } catch {
    lockPending = false
  }
}
document.addEventListener('pointerlockchange', () => {
  lockPending = false
  if (document.pointerLockElement === screen) {
    if (mode !== 'game') document.exitPointerLock()
  } else if (mode === 'game' && !opt.touch) pause()
})
document.addEventListener('pointerlockerror', () => {
  lockPending = false
  if (mode === 'game') toast('Drag to look · Click to mine · Right click to use')
})
function refresh() {
  dirtyHUD = true
  tip = 1.4
}
function give(i, n = 1) {
  if (!i || creative) return
  if (n > 0) pickup(i, n)
  p.inv[i] = (p.inv[i] || 0) + n
  if (p.inv[i] <= 0) {
    delete p.inv[i]
    p.bar = p.bar.map((v) => (v === i ? 0 : v))
  } else if (n > 0 && !p.bar.includes(i) && p.bar.includes(0)) p.bar[p.bar.indexOf(0)] = i
  dirtyHUD = true
}
function wear(i) {
  if (!durability[i] || creative) return
  p.wear[i] = (p.wear[i] || 0) + 1
  if (p.wear[i] >= durability[i]) {
    give(i, -1)
    delete p.wear[i]
    toast(names[i] + ' broke')
    refresh()
  }
  dirtyHUD = true
}
function stations() {
  let set = new Set()
  for (let x = floor(p.x) - 4; x <= floor(p.x) + 4; x++)
    for (let y = floor(p.y) - 4; y <= floor(p.y) + 4; y++)
      for (let z = floor(p.z) - 4; z <= floor(p.z) + 4; z++) {
        let i = land.get(x, y, z)
        if (i === 16 || i === 17) set.add(i)
      }
  return set
}
function tiles(o, action, creativeList = false) {
  const ids =
    creativeList ||
    Object.keys(o)
      .filter((i) => o[i] > 0)
      .map(Number)
  const size =
    action === 'equip' ? Math.max(creativeList ? 0 : 18, 6 * Math.ceil(ids.length / 6)) : 0
  return (
    '<div class="grid">' +
    ids
      .map(
        (i) =>
          '<button title="' +
          names[i] +
          '" aria-label="' +
          names[i] +
          '" class="tile ' +
          (p.bar[p.slot] === i ? 'chosen' : '') +
          '" data-go="' +
          action +
          i +
          '">' +
          img(i) +
          (creativeList ? '' : '<b class="white">' + o[i] + '</b>') +
          '</button>',
      )
      .join('') +
    '<span class="vacant" aria-hidden="true"></span>'.repeat(Math.max(0, size - ids.length)) +
    '</div>'
  )
}
function equip(i) {
  if (!creative && !p.inv[i]) return
  let a = p.bar.indexOf(i)
  if (a >= 0) p.bar[a] = p.bar[p.slot]
  p.bar[p.slot] = i
  refresh()
}
function available(r, s) {
  return (!r[3] || s.has(r[3])) && Object.entries(r[2]).every(([i, n]) => p.inv[i] >= n)
}
let readyOnly = false,
  category = 0
const categories = ['Blocks', 'Nature', 'Gear']
function groupOf(i) {
  if (i >= 44) return 2
  return plant(i) || [1, 2, 4, 5, 6, 7, 10, 21, 22, 23, 33, 38, 40, 41, 43].includes(i) ? 1 : 0
}
function slots(interactive = false) {
  return p.bar
    .map((i, j) => {
      const wear = !creative && p.wear[i] ? 1 - p.wear[i] / durability[i] : 0
      const tag = interactive ? 'button' : 'div'
      return `<${tag} data-slot="${j}" ${interactive ? 'data-go="slot' + j + '" aria-label="Slot ' + (j + 1) + ', ' + (names[i] || 'Empty') + '"' : ''} class="slot ${p.slot === j ? 'active' : ''}">
      <i>${j + 1}</i>${i ? img(i) : ''}
      ${i && !creative && p.inv[i] > 1 ? '<b>' + p.inv[i] + '</b>' : ''}
      ${wear ? '<s style="width:' + 80 * wear + '%;background:' + (wear < 0.2 ? '#ff7054' : '#aade49') + '"></s>' : ''}
    </${tag}>`
    })
    .join('')
}
function describe(i) {
  let detail = ''
  if (i && !creative) {
    if (durability[i]) detail = durability[i] - (p.wear[i] || 0) + ' uses left'
    else if (food[i]) detail = '+' + food[i] + ' food'
    else if (i === 64) detail = 'Reduces damage'
    else if (i === 65) detail = 'Hold G in the air'
    else detail = p.inv[i] + ' in pack'
  }
  $('itemname').innerHTML = (i ? names[i] : 'Empty slot') + '<small>' + detail + '</small>'
}
function bag(scroll = 0) {
  let s = stations()
  let list = recipes.map((r, j) => [r, j]).sort(([a], [b]) => +available(b, s) - available(a, s))
  if (readyOnly) list = list.filter(([r]) => available(r, s))
  let left =
    '<div class="inventory">' +
    (creative
      ? '<div class="tabs">' +
        categories
          .map((name, j) => btn('category' + j, name, category === j ? 'primary' : ''))
          .join('') +
        '</div>'
      : '<h2>Items</h2><p class="small">Choose a slot, then an item to equip.</p>') +
    '<div class="pocket">' +
    tiles(p.inv, 'equip', creative && palette.filter((i) => groupOf(i) === category)) +
    '</div>' +
    '<p id="itemname"></p><div class="slots white" id="quickslots">' +
    slots(true) +
    '</div></div>'
  let right = creative
    ? '<div class="stack controls"><h2>World controls</h2>' +
      btn('flight', p.fly ? 'Stop flying' : 'Start flying') +
      '<div class="tabs times">' +
      btn('dawn', 'Dawn') +
      btn('noon', 'Noon') +
      btn('dusk', 'Dusk') +
      btn('night', 'Night') +
      '</div>' +
      btn('holdTime', W.holdTime ? 'Resume daylight cycle' : 'Hold time of day') +
      btn('weather', W.storm ? 'Clear skies' : 'Make it rain') +
      '<p class="small">' +
      (opt.touch
        ? 'Double-tap Jump to fly. Hold Jump to rise and the down arrow to descend.'
        : 'Double-tap Space to fly. Hold Space to rise and Shift to descend.') +
      '</p>' +
      btn('resume', 'Done', 'primary') +
      '</div>'
    : '<div><div class="craft-head"><h2>Crafting</h2><button data-go="ready" aria-pressed="' +
      readyOnly +
      '" class="' +
      (readyOnly ? 'primary' : '') +
      '">' +
      (readyOnly ? 'Show all' : 'Ready only') +
      '</button></div><p class="small">' +
      ([...s].map((i) => names[i]).join(' + ') || 'By hand') +
      '</p><div class="recipes">' +
      (list
        .map(([r, j]) => {
          let [i, n, cost, station] = r,
            can = available(r, s)
          let counts = Object.entries(cost)
            .map(([a, v]) =>
              p.inv[a] >= v
                ? v + ' ' + names[a]
                : '<em>' + (p.inv[a] || 0) + '/' + v + ' ' + names[a] + '</em>',
            )
            .join(' + ')
          return btn(
            'craft' + j,
            img(i) +
              '<div>' +
              names[i] +
              (n > 1 ? ' ×' + n : '') +
              '<small>' +
              counts +
              (station && !s.has(station) ? ' · Needs ' + names[station] : '') +
              '</small></div>',
            can ? 'primary' : '',
          )
        })
        .join('') || '<p class="small">No recipes ready here.</p>') +
      '</div>' +
      btn('resume', 'Done', 'primary') +
      '</div>'
  const oldScroll = mode === 'bag' ? ui.querySelector('.pocket')?.scrollTop : 0
  panel(
    'bag',
    creative ? 'Creative pack' : 'Pack',
    '<div class="bag">' + left + right + '</div>',
    'resume',
    true,
  )
  if (ui.querySelector('.recipes')) ui.querySelector('.recipes').scrollTop = scroll
  ui.querySelector('.pocket').scrollTop = oldScroll || 0
  describe(p.bar[p.slot])
}
function showTile(e) {
  const a = e.target.closest('.tile')
  if (a && $('itemname')) describe(+a.dataset.go.slice(5))
}
ui.addEventListener('mouseover', showTile)
ui.addEventListener('focusin', showTile)
ui.onmouseout = (e) => {
  if (e.target.closest('.tile') && $('itemname')) describe(p.bar[p.slot])
}

function chestPage(k) {
  chest = k
  let contents = (W.chests[k] ??= land.loot(...k.split(',').map(Number)))
  panel(
    'chest',
    'Chest',
    '<p>Tap an item to move one. Shift-click to move a stack.</p><div class="bag"><div><h2>Pack</h2>' +
      tiles(p.inv, 'put') +
      '</div><div><h2>Stored</h2>' +
      tiles(contents, 'get') +
      '</div></div>' +
      btn('resume', 'Done', 'primary'),
    'resume',
    true,
  )
}
function go(a, shift = false) {
  let i = +a.match(/\d+$/)?.[0],
    w = worlds[i]
  if (a.startsWith('load')) return start(fetchWorld(w.id))
  if (a.startsWith('export')) return download(fetchWorld(w.id))
  if (a.startsWith('delete'))
    return panel(
      'confirm',
      'Delete world?',
      '<div class="stack"><p>Permanently remove ' +
        esc(w.name) +
        ' from this browser?</p>' +
        btn('remove' + i, 'Delete', 'danger') +
        btn('worlds', 'Cancel') +
        '</div>',
      'worlds',
    )
  if (a.startsWith('remove')) {
    try {
      localStorage.removeItem(storeKey + 'save.' + w.id)
    } catch {}
    delete memory['save.' + w.id]
    worlds.splice(i, 1)
    write('worlds', worlds)
    return worldsPage()
  }
  if (a.startsWith('slot')) return select(i)
  if (a.startsWith('category')) {
    category = i
    ui.querySelector('.pocket').scrollTop = 0
    return bag()
  }
  if (a === 'ready') {
    readyOnly = !readyOnly
    return bag()
  }
  if (a.startsWith('equip')) {
    equip(i)
    for (let tile of ui.querySelectorAll('.tile'))
      tile.classList.toggle('chosen', tile.dataset.go === a)
    $('quickslots').innerHTML = slots(true)
    describe(i)
    return
  }
  if (a.startsWith('craft')) {
    let r = recipes[i],
      s = stations(),
      list = ui.querySelector('.recipes')
    if (!available(r, s)) {
      toast(
        r[3] && !s.has(r[3])
          ? 'Move closer to a ' + names[r[3]]
          : 'Gather the listed ingredients first',
      )
      return
    }
    for (let [id, n] of Object.entries(r[2])) give(+id, -n)
    give(r[0], r[1])
    sound('craft')
    bag(list.scrollTop)
    $('itemname').textContent = 'Made ' + names[r[0]] + (r[1] > 1 ? ' ×' + r[1] : '')
    return
  }
  if (a.startsWith('put') || a.startsWith('get')) {
    let c = W.chests[chest],
      out = a.startsWith('get'),
      n = shift ? (out ? c : p.inv)[i] : 1
    c[i] = (c[i] || 0) + (out ? -n : n)
    if (!c[i]) delete c[i]
    give(i, out ? n : -n)
    return chestPage(chest)
  }
  switch (a) {
    case 'title':
      return title()
    case 'play':
      return start(
        worlds.length ? fetchWorld(worlds[0].id) : fresh('Mill Valley', titleSeed, 'Survival'),
      )
    case 'worlds':
      return worldsPage()
    case 'new':
      return newPage()
    case 'create':
      return start(
        fresh(
          $('name').value.trim() || 'New valley',
          $('seed').value.trim() || Math.random().toString(36).slice(2, 11),
          $('gm').value,
        ),
      )
    case 'import':
      return $('import').click()
    case 'sound':
      if (opt.volume) {
        opt.lastVolume = opt.volume
        opt.volume = 0
      } else opt.volume = opt.lastVolume || 45
      write('options', opt)
      ui.querySelector('[data-go=sound]').outerHTML = square(
        'sound',
        opt.volume ? 'music' : 'mute',
        opt.volume ? 'Mute sound' : 'Enable sound',
      )
      break
    case 'full':
      ;(document.fullscreenElement
        ? document.exitFullscreen()
        : document.documentElement.requestFullscreen?.()
      )?.catch(() => toast('Full screen is unavailable'))
      break
    case 'settings':
      return settings()
    case 'guide':
      return guide()
    case 'map':
      return chart()
    case 'pause':
      return pause()
    case 'resume':
      return resume()
    case 'quit':
      save()
      return title()
    case 'backup':
      save()
      return download(W)
    case 'bag':
      return bag()
    case 'respawn':
      return respawn()
    case 'flight':
      p.fly = !p.fly
      velocity.y = 0
      return resume()
    case 'holdTime':
      W.holdTime = !W.holdTime
      return bag()
    case 'dawn':
    case 'noon':
    case 'dusk':
    case 'night':
      W.time = { dawn: 0.265, noon: 0.5, dusk: 0.742, night: 0.9 }[a]
      return resume()
    case 'weather':
      W.storm = W.storm ? 0 : 100
      return resume()
  }
}
ui.onclick = (e) => {
  let a = e.target.closest('[data-go]')
  if (!a) return
  sound('click')
  go(a.dataset.go, e.shiftKey)
}
const outline = new T.LineSegments(
  new T.EdgesGeometry(new T.BoxGeometry(1.006, 1.006, 1.006)),
  new T.LineBasicMaterial({ color: 0xfff5cd, transparent: true, opacity: 0.85 }),
)
scene.add(outline)
outline.visible = false
// Each fracture grows from the same center as the mining stroke advances.
const branches = [
  [0, 1, 1, 1, 2, 3, 3, 4],
  [0, -1, -1, -2, -3, -3, -4, -4],
  [0, 1, 1, 2, 2, 3, 4, 4],
  [0, -1, -2, -2, -3, -4, -5, -6],
  [0, 0, 1, 1, 1, 2, 2, 3],
  [0, 0, -1, -1, -1, -1, -2, -3],
]
const cracks = Array.from({ length: 6 }, (_, stage) => {
  const c = canvas(24),
    g = c.getContext('2d')
  branches.forEach((path, k) => {
    for (let i = 0; i < Math.min(path.length, stage + 3 - Math.floor(k / 2)); i++) {
      const x = 12 + (k < 2 ? i : k < 4 ? -i : path[i]),
        y = 12 + (k < 4 ? path[i] : k === 4 ? -i : i)
      g.fillStyle = '#ffebbc55'
      g.fillRect(x, y + 1, 1, 1)
      g.fillStyle = '#251929d9'
      g.fillRect(x, y, 1, 1)
      if (stage > 2 && i === 4) g.fillRect(x, y + (k % 2 ? 1 : -2), 1, 2)
    }
  })
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  map.minFilter = map.magFilter = T.NearestFilter
  return map
})
const damage = new T.Mesh(
  new T.BoxGeometry(1.004, 1.004, 1.004),
  new T.MeshBasicMaterial({
    map: cracks[0],
    transparent: true,
    depthWrite: false,
  }),
)
damage.visible = false
scene.add(damage)
let particles = []
function scatter(x, y, z, i, count = 11) {
  for (let j = 0; j < count; j++) {
    const size = (count === 3 ? 0.033 : 0.063) * (Math.random() + 0.6)
    const a = box(
      scene,
      parseInt(colors[i === 1 && j % 2 ? 2 : i] || 'cc8855', 16),
      x,
      y,
      z,
      size,
      size,
      size,
      false,
    )
    const speed = count === 3 ? 2.5 : 5
    particles.push({
      a,
      size,
      v: new T.Vector3(
        (Math.random() - 0.5) * speed,
        Math.random() * speed * 0.8,
        (Math.random() - 0.5) * speed,
      ),
      life: (count === 3 ? 0.16 : 0.32) + Math.random() * 0.13,
    })
  }
}
function clearParticles() {
  for (let f of particles) scene.remove(f.a)
  particles = []
}
const dir = new T.Vector3(),
  ray = new T.Ray(),
  hit = new T.Vector3(),
  bounds = new T.Box3()
function aim() {
  cam.getWorldDirection(dir)
  let a = cam.position,
    x = floor(a.x),
    y = floor(a.y),
    z = floor(a.z),
    sx = Math.sign(dir.x),
    sy = Math.sign(dir.y),
    sz = Math.sign(dir.z)
  let dx = Math.abs(1 / dir.x),
    dy = Math.abs(1 / dir.y),
    dz = Math.abs(1 / dir.z)
  let tx = sx ? (sx > 0 ? x + 1 - a.x : a.x - x) * dx : Infinity,
    ty = sy ? (sy > 0 ? y + 1 - a.y : a.y - y) * dy : Infinity,
    tz = sz ? (sz > 0 ? z + 1 - a.z : a.z - z) * dz : Infinity
  let nx = 0,
    ny = 0,
    nz = 0,
    d = 0,
    found = null,
    reach = creative ? 8 : 5.4
  while (d < reach) {
    let i = land.get(x, y, z)
    if (i && (i !== 7 || (creative && p.bar[p.slot] === 7)) && d > 0) {
      found = { x, y, z, i, nx, ny, nz, d, k: [x, y, z].join(',') }
      break
    }
    nx = ny = nz = 0
    if (tx < ty && tx < tz) {
      x += sx
      d = tx
      tx += dx
      nx = -sx
    } else if (ty < tz) {
      y += sy
      d = ty
      ty += dy
      ny = -sy
    } else {
      z += sz
      d = tz
      tz += dz
      nz = -sz
    }
  }
  ray.set(a, dir)
  let nearest = Math.min(3.7, found?.d ?? Infinity)
  targetMob = null
  for (let m of mobs) {
    if (m.hp <= 0) continue
    let v = m.group.position
    bounds.min.set(v.x - 0.5, v.y, v.z - 0.55)
    bounds.max.set(v.x + 0.5, v.y + (m.kind === 2 ? 2 : 1.4), v.z + 0.55)
    if (ray.intersectBox(bounds, hit) && a.distanceTo(hit) < nearest) {
      targetMob = m
      nearest = a.distanceTo(hit)
    }
  }
  if (targetMob) found = null
  if (found?.k !== target?.k) progress = 0
  target = found
  outline.visible = !!found && !clean
  if (found) outline.position.set(x + 0.5, y + 0.5, z + 0.5)
}
function mine(dt) {
  if (!down || cool > 0) {
    if (!down) progress = 0
    return
  }
  let item = p.bar[p.slot]
  if (targetMob) {
    hitMob(
      targetMob,
      creative ? 99 : item === 56 ? 9 : item === 55 ? 6 : item === 53 || item === 54 ? 5 : 2,
      p,
      give,
    )
    sound('hit', 2)
    wear(item)
    swing = 1
    cool = 0.36
    return
  }
  if (!target) return
  let { x, y, z, i, k } = target,
    [duration, harvest, need] = mining(i, item, creative)
  if (y === 0 || !isFinite(duration)) {
    toast('Unbreakable bedrock', 900)
    cool = 0.75
    return
  }
  if (swing <= 0) {
    sound('hit', i)
    if (!plant(i)) {
      const impact = ray.at(target.d, hit)
      scatter(impact.x, impact.y, impact.z, i, 3)
    }
    swing = 1
  }
  if (!harvest && progress === 0) {
    toast('Use a ' + names[need + 49].toLowerCase() + ' to collect this', 850)
  }
  progress += dt / duration
  if (progress < 1) return
  if (i === 18) {
    for (let [a, n] of Object.entries(W.chests[k] ?? land.loot(x, y, z))) give(+a, n)
    delete W.chests[k]
  }
  if (harvest) {
    give(...drop(i))
    if (i === 32) give(59, 2)
  }
  if (!plant(i)) wear(item)
  delete W.crops[k]
  land.set(x, y, z, 0)
  if (i === 34) beacons()
  if (plant(land.get(x, y + 1, z))) {
    let j = land.get(x, y + 1, z)
    give(...drop(j))
    land.set(x, y + 1, z, 0)
    delete W.crops[[x, y + 1, z].join(',')]
  }
  scatter(x + 0.5, y + 0.5, z + 0.5, i)
  sound('break', i)
  p.dug++
  progress = 0
  cool = creative ? 0.08 : 0.14
  target = null
}
function useItem() {
  if (useCool > 0) return
  useCool = 0.24
  let item = p.bar[p.slot],
    t = target
  if (t && !keys.ShiftLeft && !keys.ShiftRight) {
    let { x, y, z, i, k } = t
    if (i === 16 || i === 17) {
      use = false
      return bag()
    }
    if (i === 18 && !creative) {
      use = false
      return chestPage(k)
    }
    if (i === 30) {
      p.home = [x + 0.5, y + 1.01, z + 0.5]
      if (night()) {
        W.time = 0.28
        W.day++
        W.storm = 0
        toast('Good morning · Home set')
      } else toast('Home set · Sleep here after dark')
      use = false
      return
    }
    if (i === 36) {
      give(48, 3)
      land.set(x, y, z, 37)
      W.crops[k] = W.age + 60
      sound('break', 36)
      swing = 1
      return
    }
  }
  if (food[item] && !creative) {
    if (p.hunger >= 20) {
      toast('Already full')
      return
    }
    p.hunger = Math.min(20, p.hunger + food[item])
    give(item, -1)
    refresh()
    sound('eat', 1)
    useCool = 0.65
    swing = 1
    return
  }
  if (!t || !item || (item >= 44 && item !== 59)) return
  let { x, y, z, nx, ny, nz } = t
  if (!plant(t.i)) {
    x += nx
    y += ny
    z += nz
  }
  if (y <= 0 || y >= H || solid(land.get(x, y, z))) return
  let i = item === 59 ? 31 : item
  if (
    solid(i) &&
    x + 1 > p.x - 0.31 &&
    x < p.x + 0.31 &&
    z + 1 > p.z - 0.31 &&
    z < p.z + 0.31 &&
    y + 1 > p.y &&
    y < p.y + 1.78
  )
    return
  if (plant(i) && ![1, 2, 38].includes(land.get(x, y - 1, z))) {
    toast('Plant on turf or loam')
    return
  }
  let k = [x, y, z].join(',')
  delete W.crops[k]
  if (i === 31) W.crops[k] = W.age + 42
  // Station fronts face the builder. End grain follows the placement face.
  let facing
  if ([16, 17, 18, 30].includes(i)) {
    const dx = p.x - x - 0.5,
      dz = p.z - z - 0.5
    facing = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 0 : 1) : dz > 0 ? 4 : 5
  } else if ([4, 22, 28].includes(i) && !plant(t.i)) facing = nx ? 0 : nz ? 4 : 2
  land.set(x, y, z, i, facing)
  give(item, -1)
  if (p.bar[p.slot] !== item) refresh()
  sound('place', i)
  swing = 1
  if (i === 34) beacons()
}
function hurt(d) {
  if (creative || invuln > 0 || mode !== 'game') return
  p.hp = Math.max(0, p.hp - (p.inv[64] ? Math.ceil(d * 0.62) : d))
  invuln = 0.67
  damageFlash = 0.5
  dirtyHUD = true
  sound('hurt')
  if (!p.hp) die()
}
function die() {
  save()
  panel(
    'dead',
    'You fell',
    '<div class="stack"><p>Day ' +
      W.day +
      ' · ' +
      p.dug +
      ' blocks mined · ' +
      p.kills +
      ' creatures defeated</p><p>Your pack is safe.</p>' +
      btn('respawn', 'Respawn', 'primary') +
      btn('quit', 'Save and quit') +
      '</div>',
    null,
  )
}
function respawn() {
  let [x, y, z] = p.home || [0.5, 0, 18.5]
  if (!y || land.get(floor(x), floor(y) - 1, floor(z)) !== 30 || collides(x, y, z))
    y = ground(x, z) + 0.02
  Object.assign(p, { x, y, z, hp: 20, hunger: 20, breath: 12, pitch: -0.24 })
  velocity.set(0, 0, 0)
  invuln = 2
  damageFlash = 0
  coyote = motion.landing = 0
  resume()
}
function collides(x, y, z) {
  for (let a = floor(x - 0.31); a <= floor(x + 0.31); a++)
    for (let b = floor(z - 0.31); b <= floor(z + 0.31); b++)
      for (let h = floor(y + 0.000001); h <= floor(y + 1.77); h++)
        if (solid(land.get(a, h, b))) return true
  return false
}
function move(axis, amount, sneak = false) {
  if (!amount) return
  let initial = p[axis]
  p[axis] += amount
  if (collides(p.x, p.y, p.z)) {
    if (axis === 'y') {
      if (amount < 0) {
        if (!swim && !p.fly && velocity.y < -5) {
          motion.landing = Math.min(1.6, -velocity.y / 13)
          sound('land', land.get(floor(p.x), floor(initial + amount), floor(p.z)))
        }
        if (!swim && !p.fly && velocity.y < -14) hurt(floor((-velocity.y - 12) * 0.85))
        grounded = true
      }
    }
    let a = 0,
      b = 1
    for (let j = 0; j < 10; j++) {
      let m = (a + b) / 2
      p[axis] = initial + amount * m
      if (collides(p.x, p.y, p.z)) b = m
      else a = m
    }
    p[axis] = initial + amount * a
    if (axis === 'y' && amount < 0) p.y = Math.round(p.y)
    velocity[axis] = 0
  }
  if (sneak && !collides(p.x, p.y - 0.09, p.z)) p[axis] = initial
}
function physics(dt) {
  const at = (h) => land.get(floor(p.x), floor(p.y + h), floor(p.z))
  let wasSwimming = swim
  swim = at(0.3) === 7
  if (swim && !wasSwimming && velocity.y < -2) {
    sound('splash', 7)
    scatter(p.x, p.y + 0.45, p.z, 7)
  }
  coyote = grounded && !swim && !p.fly ? 0.095 : Math.max(0, coyote - dt)
  jumpBuffer = Math.max(0, jumpBuffer - dt)
  under = at(1.54) === 7
  let shift = keys.ShiftLeft || keys.ShiftRight,
    sprint = keys.ControlLeft || keys.ControlRight || keys.KeyR
  let walk = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0),
    side = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0)
  let glide = !p.fly && p.inv[65] && keys.KeyG && velocity.y < 0 && !swim
  let speed = glide
    ? 10
    : p.fly
      ? sprint
        ? 17
        : 10
      : swim
        ? 3.5
        : shift
          ? 1.8
          : sprint && p.hunger > 3
            ? 7.7
            : 4.65
  let mult = speed / Math.max(1, Math.hypot(walk, side)),
    c = Math.cos(p.yaw),
    s = Math.sin(p.yaw),
    friction = 1 - Math.exp(-dt * (grounded || p.fly ? 19 : 7))
  velocity.x += ((side * c - walk * s) * mult - velocity.x) * friction
  velocity.z += ((-walk * c - side * s) * mult - velocity.z) * friction
  let sneak = shift && grounded && !p.fly
  if (p.fly) velocity.y = (keys.Space ? 8 : 0) - (shift ? 8 : 0)
  else if (swim) velocity.y = keys.Space ? 5 : shift ? -4 : -1.6
  else if (coyote && (keys.Space || jumpBuffer)) {
    coyote = jumpBuffer = 0
    velocity.y = 8.25
    grounded = false
  } else velocity.y = Math.max(glide ? -2.3 : -37, velocity.y - 24 * dt)
  move('x', velocity.x * dt, sneak)
  move('z', velocity.z * dt, sneak)
  grounded = false
  move('y', velocity.y * dt)
  p.y = clamp(p.y, 0.001, H + 48)
  const travel = Math.hypot(velocity.x, velocity.z)
  const walking = (grounded || swim) && !p.fly && travel > 0.35
  motion.stride +=
    ((walking ? Math.min(travel / 4.6, 1.1) : 0) - motion.stride) * (1 - Math.exp(-dt * 13))
  motion.fov += ((travel > 6 && (sprint || glide) ? 4 : 0) - motion.fov) * (1 - Math.exp(-dt * 7))
  if (walking) {
    const step = floor(motion.phase / Math.PI)
    motion.phase += dt * travel * (swim ? 1.5 : 2.1)
    if (step !== floor(motion.phase / Math.PI) && (!shift || swim))
      sound('step', swim ? 7 : at(-0.05))
  }
  if (creative) return
  let old = p.breath
  p.breath = under ? Math.max(0, p.breath - dt) : Math.min(12, p.breath + dt * 4)
  if (!p.breath) hurt(2)
  if (Math.ceil(old) !== Math.ceil(p.breath)) dirtyHUD = true
  let prev = p.hunger
  p.hunger = Math.max(0, p.hunger - dt * (walk || side ? (sprint ? 0.056 : 0.024) : 0.009))
  if (Math.ceil(prev) !== Math.ceil(p.hunger)) dirtyHUD = true
  regen += dt
  if (regen > 4) {
    regen = 0
    if (p.hp < 20 && p.hunger > 14) {
      p.hp++
      p.hunger -= 0.46
      dirtyHUD = true
    } else if (p.hunger <= 0) hurt(1)
  }
  if (at(0.3) === 33 || at(-0.03) === 33) hurt(1)
}
function night() {
  return W.time > 0.755 || W.time < 0.245
}
function updateHUD(dt) {
  if (dirtyHUD) {
    $('slots').innerHTML = slots()
    const status = (v, a, b) =>
      '<div class="meter">' +
      Array.from({ length: 10 }, (_, j) => {
        const amount = Math.ceil(v) - j * 2
        return amount === 1 ? '<span>' + img(b) + img(a) + '</span>' : img(amount >= 2 ? a : b)
      }).join('') +
      '</div>'
    $('vitals').innerHTML = creative
      ? '<div>' + (p.fly ? 'Flying' : 'Creative') + '</div>'
      : status(p.hp, 'heart', 'empty') +
        '<div>' +
        (p.breath < 12 ? 'Air ' + Math.ceil(p.breath) : p.inv[64] ? '◆' : '') +
        '</div>' +
        status(p.hunger, 'food', 'hungry')
    dirtyHUD = false
  }
  tip -= dt
  let id = p.bar[p.slot]
  const label = tip > 0 && id ? names[id] : ''
  if ($('label').textContent !== label) $('label').textContent = label
  $('label').style.opacity = clamp(tip * 4, 0, 1)
  for (const [i, entry] of pickups) {
    if (entry.until < gameTime) {
      entry.el.remove()
      pickups.delete(i)
    } else entry.el.style.opacity = Math.min(1, (entry.until - gameTime) * 3.5)
  }
  const useKey = opt.touch ? 'Use' : 'Q'
  const actions = {
    16: 'Craft',
    17: 'Smelt',
    18: creative ? '' : 'Open',
    30: night() ? 'Sleep' : 'Set home',
    36: 'Pick berries',
  }
  let prompt = ''
  if (!down && target && actions[target.i] && !(keys.ShiftLeft || keys.ShiftRight))
    prompt = '<kbd>' + useKey + '</kbd> ' + actions[target.i]
  if (targetMob && !down) prompt = '<kbd>' + (opt.touch ? 'Mine' : 'F') + '</kbd> Attack'
  if ($('prompt').innerHTML !== prompt) $('prompt').innerHTML = prompt
  damage.visible = !clean && !!target && progress > 0.08 && !plant(target.i)
  if (damage.visible) {
    damage.position.copy(outline.position)
    damage.material.map = cracks[Math.min(5, floor(progress * 6))]
  }
  $('cross').classList.toggle('targeted', !!target || !!targetMob)
  $('dig').hidden = progress <= 0
  $('dig').firstChild.style.width = progress * 100 + '%'
  $('wet').hidden = !under
  $('hit').style.opacity = damageFlash
  if (lastInfo < gameTime) {
    let hour = Math.floor(W.time * 24)
    $('info').innerText = info
      ? land.biome(floor(p.x), floor(p.z)) +
        ' · Day ' +
        W.day +
        ' · ' +
        String(hour).padStart(2, '0') +
        ':' +
        String(floor(W.time * 1440) % 60).padStart(2, '0') +
        '\nXYZ  ' +
        [p.x, p.y, p.z].map(floor).join('  ') +
        '\n' +
        (target ? names[target.i] : '')
      : ''
    const roof = land.generate(floor(p.x) >> 4, floor(p.z) >> 4).top[
      (floor(p.x) & 15) + 16 * (floor(p.z) & 15)
    ]
    ambience(opt.volume, under ? 0.06 : roof > cam.position.y ? 0.24 : 1, W.storm > 0)
    lastInfo = gameTime + 0.15
  }
}
let tick = 0
function update(dt) {
  W.age += dt
  if (!W.holdTime) W.time += dt / 960
  if (W.time >= 1) {
    W.day++
    W.time--
  }
  if (W.age >= W.nextStorm) {
    W.storm = 45 + Math.random() * 55
    W.nextStorm = W.age + 260 + Math.random() * 310
  }
  W.storm = Math.max(0, W.storm - dt)
  if ((tick -= dt) < 0) {
    tick = 1
    for (let [k, v] of Object.entries(W.crops))
      if (W.age >= v) {
        let [x, y, z] = k.split(',').map(Number),
          i = land.get(x, y, z)
        if (i === 31 || i === 37) land.set(x, y, z, i === 31 ? 32 : 36)
        delete W.crops[k]
      }
  }
  damageFlash = Math.max(0, damageFlash - 1.45 * dt)
  motion.landing *= Math.exp(-dt * 11)
  motion.sway *= Math.exp(-dt * 10)
  invuln -= dt
  cool -= dt
  useCool -= dt
  swing = Math.max(0, swing - 4.8 * dt)
  for (let n = Math.ceil(dt * 90), j = 0; j < n && mode === 'game'; j++) physics(dt / n)
  if (mode !== 'game') return
  const offset = opt.bob
    ? Math.sin(motion.phase * 2) * 0.023 * motion.stride - motion.landing * 0.12
    : 0
  cam.position.set(p.x, p.y + 1.59 + offset, p.z)
  cam.rotation.set(p.pitch, p.yaw, 0, 'YXZ')
  const fov = opt.fov + (opt.bob ? motion.fov : 0)
  if (Math.abs(cam.fov - fov) > 0.01) {
    cam.fov = fov
    cam.updateProjectionMatrix()
  }
  aim()
  mine(dt)
  if (use) useItem()
  if (mode !== 'game') return
  updateMobs(dt, p, night(), hurt, creative, gameTime)
  if (mode !== 'game') return
  for (let f of [...particles]) {
    f.v.y -= 12 * dt
    f.a.position.addScaledVector(f.v, dt)
    f.a.rotation.x += dt * 5
    f.a.rotation.z += dt * 7
    f.a.scale.setScalar(f.size * Math.min(1, f.life * 6))
    f.life -= dt
    if (f.life < 0) {
      scene.remove(f.a)
      particles.splice(particles.indexOf(f), 1)
    }
  }
  land.stream(p.x, p.z, opt.distance, 2)
  updateHUD(dt)
  if ((autoSave -= dt) < 0) save()
}
function select(j) {
  if (p.slot !== (j + 9) % 9 && mode === 'game') sound('switch')
  p.slot = (j + 9) % 9
  progress = 0
  refresh()
  if (mode === 'bag') bag(ui.querySelector('.recipes')?.scrollTop)
}
function flyTap() {
  jumpBuffer = 0.13
  if (creative && gameTime - lastJump < 0.33) {
    p.fly = !p.fly
    velocity.y = 0
    lastJump = -10
    jumpBuffer = coyote = 0
    dirtyHUD = true
  } else lastJump = gameTime
}
addEventListener('keydown', (e) => {
  let k = e.code
  if (e.metaKey || e.altKey) return
  if (k === 'Escape' && !e.repeat) {
    if (mode === 'game') pause()
    else ui.querySelector('header button')?.click()
    return
  }
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return
  if ((mode === 'game' || mode === 'bag') && /^Digit[1-9]$/.test(k)) return select(+k[5] - 1)
  if (e.repeat) return
  if (
    ((mode === 'bag' || mode === 'chest') && k === 'KeyE') ||
    (mode === 'guide' && k === 'KeyH' && W) ||
    (mode === 'pause' && k === 'KeyP') ||
    (mode === 'map' && k === 'KeyM')
  ) {
    resume()
    return
  }
  if (mode !== 'game') return
  if (k === 'KeyF') down = true
  if (k === 'KeyQ') {
    use = true
    useItem()
    return
  }
  if (k === 'KeyM') return chart()
  if (['Space', 'F3', 'ControlLeft', 'ControlRight'].includes(k)) e.preventDefault()
  if (k === 'KeyE') return bag()
  if (k === 'KeyH') return guide()
  if (k === 'KeyP') return pause()
  if (k === 'F1') {
    e.preventDefault()
    if (!opt.touch) {
      clean = !clean
      $('hud').hidden = clean
      $('toast').hidden = true
    }
  }
  if (k === 'F3') {
    info = !info
    lastInfo = 0
  }
  if (k === 'Space') flyTap()
  keys[k] = true
})
addEventListener('keyup', (e) => {
  keys[e.code] = false
  if (e.code === 'KeyF') down = false
  if (e.code === 'KeyQ') use = false
})
addEventListener('blur', () => {
  resetKeys()
  if (mode === 'game') pause()
})
addEventListener('pagehide', save)
document.addEventListener('visibilitychange', () => {
  if (document.hidden && mode === 'game') pause()
})
screen.oncontextmenu = (e) => e.preventDefault()
screen.addEventListener(
  'wheel',
  (e) => {
    if (mode === 'game') {
      e.preventDefault()
      select(p.slot + Math.sign(e.deltaY))
    }
  },
  { passive: false },
)
function look(x, y) {
  motion.sway = clamp(motion.sway - x * 0.00022, -0.032, 0.032)
  p.yaw -= x * opt.sensitivity * 0.000062
  p.pitch = clamp(p.pitch - y * opt.sensitivity * 0.000062 * (opt.invert ? -1 : 1), -1.565, 1.565)
}
document.addEventListener('mousemove', (e) => {
  if (mode === 'game' && document.pointerLockElement === screen) look(e.movementX, e.movementY)
})
screen.addEventListener('pointerdown', (e) => {
  if (mode !== 'game') return
  e.preventDefault()
  if (e.button === 1) {
    if (target && (creative || p.inv[target.i])) {
      const slot = p.bar.indexOf(target.i)
      if (slot < 0) equip(target.i)
      else select(slot)
    }
    return
  }
  if (e.button === 2) {
    use = true
    aim()
    useItem()
    return
  }
  if (!document.pointerLockElement) {
    drag = { x: e.clientX, y: e.clientY, id: e.pointerId }
    dragged = false
    screen.setPointerCapture(e.pointerId)
    if (!opt.touch) {
      requestLock()
      const startDrag = drag
      setTimeout(() => {
        if (drag === startDrag && !dragged && mode === 'game' && !document.pointerLockElement)
          down = true
      }, 140)
    }
    return
  }
  down = true
  aim()
  mine(0.015)
})
screen.addEventListener('pointermove', (e) => {
  if (mode !== 'game' || !drag || drag.id !== e.pointerId || document.pointerLockElement) return
  let x = e.clientX - drag.x,
    y = e.clientY - drag.y
  if (x || y) {
    down = false
    dragged = true
    look(x * 1.6, y * 1.6)
    drag.x = e.clientX
    drag.y = e.clientY
  }
})
addEventListener('pointerup', (e) => {
  if (drag && drag.id === e.pointerId) {
    if (!dragged && mode === 'game' && !opt.touch && !document.pointerLockElement) {
      down = true
      aim()
      mine(0.3)
    }
    drag = null
  }
  if (e.button === 0) down = false
  if (e.button === 2) use = false
})
$('slots').onpointerdown = (e) => {
  let tile = e.target.closest('[data-slot]')
  if (tile && mode === 'game') select(+tile.dataset.slot)
}
const touchBtn = (k, s) => '<button data-control="' + k + '">' + s + '</button>'
$('touch').innerHTML =
  '<div id="pad"><span></span>' +
  touchBtn('KeyW', '▲') +
  '<span></span>' +
  touchBtn('KeyA', '◀') +
  touchBtn('KeyS', '▼') +
  touchBtn('KeyD', '▶') +
  '</div><div id="actions">' +
  touchBtn('ShiftLeft', '↓') +
  touchBtn('Space', 'Jump') +
  touchBtn('mine', 'Mine') +
  touchBtn('use', 'Use') +
  '</div><div class="row" style="position:absolute;right:14px;top:14px">' +
  touchBtn('map', 'Map') +
  touchBtn('bag', 'Pack') +
  touchBtn('pause', 'II') +
  '</div>'
for (let b of $('touch').querySelectorAll('button')) {
  let a = b.dataset.control
  b.onpointerdown = (e) => {
    e.preventDefault()
    e.stopPropagation()
    b.setPointerCapture(e.pointerId)
    if (['bag', 'pause', 'map'].includes(a)) go(a)
    else if (a === 'mine') down = true
    else if (a === 'use') {
      use = true
      useItem()
    } else {
      keys[a] = true
      if (a === 'Space') flyTap()
    }
  }
  b.onpointerup =
    b.onpointercancel =
    b.onlostpointercapture =
      (e) => {
        e.stopPropagation()
        if (a === 'mine') down = false
        else if (a === 'use') use = false
        else keys[a] = false
      }
}
let prev = 0
function frame(ms) {
  let dt = Math.min(0.08, (ms - prev) * 0.001)
  prev = ms
  if (!W || mode === 'game') gameTime += dt
  if (mode === 'game') update(dt)
  if (!W) animatePasture(gameTime)
  if (!W || mode === 'game' || resized) {
    render(
      gameTime,
      !W,
      opt,
      W?.time,
      !!W?.storm,
      under && !!W,
      Math.sin(swing * Math.PI),
      motion,
      p?.bar[p.slot],
      dt,
      clean,
    )
    resized = false
  }
  requestAnimationFrame(frame)
}
let resized = true
addEventListener('resize', () => (resized = true))
title()
$('loading').hidden = true
requestAnimationFrame(frame)
