'use strict'
// 需要 playwright 和本地 Chrome。带 --compiled 参数时，先运行 compile-check.cjs，
// 再用 jszip 读取同一份本地编译结果并执行。离线预览不加载这些测试依赖。
const { chromium } = require('playwright')
const fs = require('fs')
const path = require('path')
const url = require('url')
const os = require('os')
const assert = require('node:assert/strict')
const { build } = require('./build-preview.cjs')
const E = require('../../挪挪果汁铺/js/engine')
const { levels } = require('../../挪挪果汁铺/js/levels')
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'fruit-swipe-'))
const shots = path.join(__dirname, '..', '发布素材', '画面预览')
const compiled = process.argv.includes('--compiled')
async function readPack() {
  const zip = await require('jszip').loadAsync(
    fs.readFileSync(path.join(os.tmpdir(), 'nuonuo-local-compiled.zip'))
  )
  const pack = {}
  for (const item of Object.values(zip.files)) {
    if (!item.dir) pack[item.name.replace(/^\.\//, '')] = await item.async('nodebuffer')
  }
  return pack
}
async function run() {
  const file = path.join(temp, 'test.html')
  fs.writeFileSync(file, build(true, compiled ? await readPack() : null))
  const b = await chromium.launch({ channel: 'chrome', headless: true })
  try {
    const p = await b.newPage({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      hasTouch: true
    })
    const errors = []
    p.on('pageerror', (e) => errors.push('JS ' + e.message))
    p.on('console', (e) => {
      if (e.type() === 'error') errors.push(e.text())
    })
    p.on('request', (r) => {
      if (/^https?:/.test(r.url())) errors.push('意外网络请求')
    })
    p.setDefaultTimeout(4800)
    const open = async () => {
      await p.goto(url.pathToFileURL(file).href)
      await p.waitForFunction(
        () => window.gameForTest && gameForTest.page === 'home' && gameForTest.loaded === 16
      )
      assert.equal(await p.evaluate(() => gameForTest.failures), 0)
    }
    await open()
    const snap = async (name) => {
      if (process.argv.includes('--screens')) {
        fs.mkdirSync(shots, { recursive: true })
        await p.waitForTimeout(600)
        await p.screenshot({ path: path.join(shots, name + '.png') })
      }
    }
    const info = () =>
      p.evaluate(() => {
        const a = gameForTest
        return {
          screen: a.page,
          modal: a.modal,
          idx: a.index,
          path: a.state?.path,
          steps: a.state?.steps,
          need: a.state?.need,
          best: a.profile.data.best,
          summary: a.profile.summary(),
          pref: a.profile.data.prefs,
          guide: a.guide,
          bonus: a.state?.bonus,
          hasReward: a.paint.buttons.some((b) => b.id === 'reward'),
          daily: a.daily
        }
      })
    const tap = async (id) => {
      const xy = await p.evaluate((id) => {
        const u = gameForTest
        u.render()
        const r = u.paint.buttons.find((b) => b.id === id)
        if (!r) throw Error(id + ' 不可点击，当前界面 ' + u.page + ' ' + u.modal)
        return [u.v.x + (r.x + r.w / 2) * u.v.scale, u.v.y + (r.y + r.h / 2) * u.v.scale]
      }, id)
      await p.touchscreen.tap(...xy)
    }
    const mouse = async (m) => {
      const a = await p.evaluate(() => {
        const u = gameForTest
        return { x: u.v.x, y: u.v.y, k: u.v.scale, b: u.layout.board, s: u.layout.step }
      })
      const r = m < 10,
        f = (m >> 1) % 5,
        dir = m % 2 ? 1 : -1
      const x = a.x + a.k * (a.b.x + a.s * (r ? 2.5 : f + 0.5)),
        y = a.y + a.k * (a.b.y + a.s * (r ? f + 0.5 : 2.5))
      await p.mouse.move(x, y)
      await p.mouse.down()
      await p.mouse.move(x + (r ? dir * a.k * a.s * 0.8 : 0), y + (r ? 0 : dir * a.k * a.s * 0.8), {
        steps: 3
      })
      await p.mouse.up()
    }
    const settle = () =>
      p.evaluate(() => {
        const u = gameForTest
        let i = 0
        while (u.fx && i++ < 140) u.advance(450)
        if (i >= 140) throw Error('动画未结束')
        u.advance(620)
        u.render()
      })
    await snap('01-首页')
    await tap('levels')
    await tap('order2')
    assert.equal((await info()).screen, 'levels', '跳关应受限')
    await tap('home')
    await tap('prefs')
    await tap('pref-music')
    await tap('pref-vibration')
    assert.equal((await info()).pref.music, true)
    await tap('close')
    await tap('help')
    await tap('close')
    await tap('start')
    await snap('02-滑动棋盘')
    assert.equal((await info()).guide, 5)
    // 取消触摸、第二根手指和短距离拖动不应误扣步数。
    await p.evaluate(() => {
      const u = gameForTest,
        v = u.v,
        b = u.layout.board
      const a = {
        clientX: v.x + v.scale * (b.x + 120),
        clientY: v.y + v.scale * (b.y + 165),
        identifier: 7
      }
      u.touchStart({ changedTouches: [a] })
      u.touchMove({ changedTouches: [{ ...a, clientX: a.clientX + 44 }] })
      u.touchEnd({ changedTouches: [{ ...a, identifier: 4 }], touches: [a] })
      if (!u.touch) throw Error('第二根手指取消了第一次触摸')
      u.hide()
      u.show()
      if (u.drag || u.touch) throw Error('触摸未取消')
    })
    assert.equal((await info()).path, '')
    await mouse(10)
    await settle()
    assert.equal((await info()).steps, 6)
    await mouse(5)
    await p.waitForFunction(() => !gameForTest.fx)
    assert.deepEqual((await info()).need, [3, 3, 0, 0])
    assert.equal((await info()).steps, 5)
    await tap('reset')
    await tap('close')
    assert.equal((await info()).steps, 5)
    await open()
    await tap('start')
    assert.equal((await info()).steps, 5)
    assert.equal((await info()).pref.vibration, false)
    await tap('reset')
    await tap('again')
    assert.equal((await info()).steps, 6)
    for (let i = 0; i < levels.length; i++) {
      const l = levels[i]
      assert.equal((await info()).idx, i)
      for (const char of l.route) {
        const m = E.decode(char)
        await tap('tip')
        assert.equal((await info()).guide, m)
        await mouse(m)
        await settle()
      }
      const current = await info()
      assert.equal(current.modal, 'win', l.name)
      assert.equal(current.summary.stars, (i + 1) * 3)
      if (i === 0) await snap('03-果汁出杯')
      if (i === 1) {
        await tap('again')
        await mouse(E.decode(l.route[0]))
        await p.evaluate(() => {
          gameForTest.hide()
          gameForTest.show()
        })
        await settle()
        await tap('home')
        await tap('levels')
        await tap('order2')
      } else await tap('next')
    }
    assert.equal((await info()).screen, 'collection')
    await snap('04-果汁图鉴')
    for (let n = 0; n < 5; n++) {
      await tap('drink' + n)
      assert.equal((await info()).modal, 'recipe')
      await tap('close')
    }
    await tap('home')
    await tap('daily')
    const selected = (await info()).idx
    assert((await info()).daily)
    for (const ch of levels[selected].route) {
      await mouse(E.decode(ch))
      await settle()
    }
    assert.equal((await info()).modal, 'win')
    await tap('next')
    assert.equal((await info()).screen, 'home')
    await tap('levels')
    await tap('order14')
    // 在最后一关选一条确实失败的合法路径，不改局内步数。
    let s = E.begin(levels[14])
    while (E.remaining(s) && s.steps) {
      const choices = []
      for (let k = 0; k < 20; k++) {
        const r = E.play(s, k, true)
        if (r) choices.push(r.next)
      }
      choices.sort((a, b) => E.remaining(b) - E.remaining(a))
      s = choices[0]
    }
    assert(E.remaining(s) > 0)
    for (const ch of s.path) {
      await mouse(E.decode(ch))
      await settle()
    }
    const lost = await info()
    assert.equal(lost.modal, 'lose')
    assert(!lost.hasReward)
    await tap('again')
    assert.equal((await info()).steps, 14)
    await tap('home')
    await open()
    assert.equal((await info()).summary.stars, 45)
    assert.deepEqual(errors, [])
    console.log(
      compiled ? '编译产物' : '源码',
      '所有触控测试通过，已完成 15 单、45 星、今日特调及失败重开。'
    )
    console.log('图片加载、刷新恢复、多点触控、中断、按钮锁、设置保存、入册、退出重进通过。')
  } finally {
    await b.close()
    fs.unlinkSync(file)
    fs.rmdirSync(temp)
  }
}
run().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
