import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
import path from 'node:path'
import fs from 'node:fs/promises'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({ viewport: { width: 1080, height: 800 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text())
  })
  page.setDefaultTimeout(16000)
  const wait = (ms) => page.waitForTimeout(ms),
    click = (a) =>
      page
        .locator('[data-go="' + a + '"]')
        .first()
        .click(),
    key = (k) => page.keyboard.press(k)
  const state = () =>
    page.evaluate(() =>
      JSON.parse(
        localStorage.getItem(
          'sunvale.v1.save.' + JSON.parse(localStorage.getItem('sunvale.v1.worlds'))[0].id,
        ),
      ),
    )
  await page.goto(pathToFileURL(path.resolve('dist/index.html')).href)
  await click('play')
  await wait(400)
  await key('p')
  let download = page.waitForEvent('download')
  await click('backup')
  const backup = JSON.parse(await fs.readFile(await (await download).path(), 'utf8'))
  assert.deepEqual(backup, await state())
  assert.equal('won' in backup, false)
  console.log('Exported a full save')
  await click('quit')
  await click('worlds')
  // Fixture starts inside the mill within reach of its workbench and kiln.
  let p = backup.player
  Object.assign(p, { x: 14.5, y: 28, z: -18.5, yaw: 0, pitch: -0.69 })
  Object.assign(p.inv, { 3: 12, 44: 8, 45: 10, 12: 7, 47: 4, 6: 4 })
  backup.name = 'Mill workshop'
  delete backup.facing
  delete backup.holdTime
  backup.won = true // Legacy worlds must retain items and edits without carrying forward the old objective.
  await page.setInputFiles('#import', {
    name: 'world.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(backup)),
  })
  await page.waitForSelector('#hud')
  await wait(450)
  await key('e')
  assert.equal('won' in (await state()), false)
  assert.doesNotMatch(await page.innerText('#ui'), /light the beacon|beacon lit/i)
  await page.screenshot({ path: '/tmp/station.png' })
  for (let i of [10, 17, 17, 17, 23, 17, 17, 17, 17, 18, 28]) {
    await click('craft' + i)
    let text = await page.textContent('#itemname')
    assert.ok(text.startsWith('Made'), text)
    console.log(text)
  }
  await click('equip34')
  await key('e')
  await wait(450)
  await key('q')
  await wait(480)
  await page.screenshot({ path: '/tmp/beacon.png' })
  await key('p')
  let w = await state()
  assert.equal('won' in w, false)
  assert.equal(w.player.inv[34], undefined)
  assert.ok(Object.values(w.edits).some((chunk) => Object.values(chunk).includes(34)))
  assert.equal(w.name, 'Mill workshop')
  assert.equal(w.player.inv[52], 1)
  assert.equal(w.player.inv[51], 1)
  assert.equal(w.player.inv[46], undefined)
  await click('guide')
  assert.doesNotMatch(await page.innerText('#ui'), /light the beacon|beacon lit/i)
  await click('resume')
  await key('e')
  await click('craft2')
  await key('e')
  await wait(350)
  await key('p')
  const after = await state()
  assert.equal(after.player.inv[44], (w.player.inv[44] || 0) + 4)
  assert.ok(after.age > w.age)
  assert.deepEqual(after.edits, w.edits)
  assert.equal('won' in after, false)
  console.log('Placed a beacon and continued crafting in a legacy world')
  // Build westward across the mill floor. The latch and end grain should face east.
  await click('quit')
  await click('worlds')
  Object.assign(after.player, { x: 15.5, yaw: Math.PI / 2, pitch: -0.61, slot: 0 })
  Object.assign(after.player.inv, { 18: 1, 4: 1 })
  after.player.bar.splice(0, 2, 18, 4)
  await page.setInputFiles('#import', {
    name: 'building.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(after)),
  })
  await page.waitForSelector('#hud')
  await wait(500)
  await key('q')
  await wait(500)
  await page.screenshot({ path: '/tmp/chest-front.png' })
  await key('2')
  await key('Shift+q')
  await wait(430)
  await key('p')
  const built = await state()
  assert.equal(built.facing['13,28,-19'], 0)
  assert.equal(built.facing['14,28,-19'], 0)
  await click('quit')
  await page.reload()
  await click('play')
  await wait(500)
  await page.screenshot({ path: '/tmp/log-end.png' })
  await key('p')
  const loaded = await state()
  assert.deepEqual(loaded.facing, built.facing)
  assert.deepEqual(loaded.edits, built.edits)
  console.log('Reloaded an oriented chest and horizontal beam')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
