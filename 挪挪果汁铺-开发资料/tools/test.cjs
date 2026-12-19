'use strict'
// 只需 node tools/test.cjs，无第三方依赖。
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')
const root = path.resolve(__dirname, '../../挪挪果汁铺')
const E = require(root + '/js/engine')
const { levels } = require(root + '/js/levels')
const { createProfile, dailyIndex, dayKey } = require(root + '/js/profile')
const { createVideo } = require(root + '/js/ads')
const { viewport, playLayout } = require(root + '/js/paint')
const { Game } = require(root + '/js/main')
const config = require(root + '/js/config')
const chars = (s) => s.split('').map(Number)
const remaining = E.remaining
let seed = 541
function rand(n) {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return Math.floor((seed / 4294967296) * n)
}
function storage() {
  const wx = {
    value: '',
    getStorageSync() {
      return wx.value
    },
    setStorageSync(key, value) {
      wx.value = JSON.stringify(value)
    }
  }
  return wx
}

function base() {
  const ids = Array.from({ length: 25 }, (_, i) => i)
  for (let m = 0; m < 20; m++) {
    assert.deepEqual(E.shift(E.shift(ids, m), m ^ 1), ids)
    assert.deepEqual(
      E.shift(ids, m)
        .slice()
        .sort((a, b) => a - b),
      ids
    )
  }
  assert.deepEqual(E.shift(ids, 1).slice(0, 5), [4, 0, 1, 2, 3])
  assert.deepEqual(E.shift(ids, 0).slice(0, 5), [1, 2, 3, 4, 0])
  assert.equal(E.shift(ids, 10)[20], 0)
  assert.equal(E.shift(ids, 11)[0], 20)
  const line = ids.slice()
  line[0] = line[1] = line[4] = 0
  assert.equal(E.hasMatch(line), false, '不能跨边缘消除')
  line[2] = 0
  assert.deepEqual(E.scan(line).hits, [0, 1, 2])
  line[3] = 0
  line[20] = 0
  assert.deepEqual(E.scan(line).hits, [0, 1, 2, 3, 4, 20])
  const four = ids.slice()
  for (const i of [6, 11, 16, 21]) four[i] = 6
  assert.deepEqual(E.scan(four).hits, [1, 6, 11, 16, 21])
  const cross = ids.slice()
  for (const i of [7, 11, 12, 13, 17]) cross[i] = 12
  assert.equal(E.scan(cross).hits.length, 5)
  assert.equal(E.scan(cross).groups, 2)
  const test = { grid: Array(25).fill(1), seed: 2 }
  E.shuffle(test)
  assert(E.hasMove(test.grid))
  assert(!E.hasMatch(test.grid))
  const fresh = E.begin(levels[0])
  assert(!E.play(fresh, 10))
  assert(!E.play(fresh, 20))
  assert(!E.play(fresh, -1))
  assert.equal(fresh.steps, 6)
  const start = E.play(fresh, 5)
  assert.equal(start.chain, 2)
  assert.equal(start.count, 9)
  assert.deepEqual(start.next.need, [3, 3, 0, 0])
  assert.deepEqual(start.frames[0].batch.hits, [6, 8, 11, 13, 16, 18])
  assert.equal(start.next.steps, 5)
  assert.deepEqual(fresh, E.begin(levels[0]))
  const last = Object.assign({}, fresh, { steps: 1, need: [0, 0, 3, 0] })
  const final = E.play(last, 5).next
  assert(!remaining(final) && !final.steps, '最后一轮连消应优先判胜')
  assert(!E.play(final, 4))
  console.log('移动、边界、交叉去重、四消、五消、补位、末步及无路重排通过')
}

function levelsTest() {
  assert.equal(levels.length, 15)
  let moves = 0
  for (const [index, l] of levels.entries()) {
    assert.equal(l.goals.filter(Boolean).length, 2)
    let s = E.begin(l)
    assert(E.hasMove(s.grid) && !E.hasMatch(s.grid))
    assert.deepEqual(s.grid.length, 25)
    assert(s.grid.every((v) => v >= 0 && v < 4))
    for (const ch of l.route) {
      const m = E.decode(ch)
      assert.equal(E.hint(s, l), m)
      const t = E.play(s, m)
      assert(t, l.name)
      assert.deepEqual(t.next, E.play(s, m, true).next)
      assert.equal(s.steps - t.next.steps, 1)
      assert.deepEqual(t.next, E.replay(l, index, false, { path: t.next.path }))
      assert(t.chain === t.frames.length && t.count >= 3)
      for (const f of t.frames) {
        assert.equal(f.distance.length, 25)
        for (let i = 0; i < 25; i++) {
          const source = i - 5 * f.distance[i]
          if (source >= 0) assert.equal(f.before[source], f.after[i])
        }
      }
      s = t.next
      moves++
    }
    assert.equal(remaining(s), 0)
    assert.equal(E.rating(l, s.path.length), 3)
    assert.equal(s.bonus, false)
    assert(!E.play(s, 4))
  }
  console.log('15/15 关均能按提示三星通关，累计', moves, '步，无广告、逐步重放一致')
}

function stress() {
  let count = 0,
    bad = 0,
    legal = 0,
    extra = 0,
    max = 0
  const tries = Number(process.env.TRIALS || 160)
  for (let i = 0; i < levels.length; i++) {
    const l = levels[i]
    for (let trial = 0; trial < tries; trial++) {
      let s = E.begin(l)
      while (remaining(s) && s.steps > 0) {
        let m = rand(20),
          t
        if (trial % 20 === 0) m = E.hint(s, l)
        const guard = m
        do {
          t = E.play(s, m)
          if (t) break
          bad++
          m = (m + 1) % 20
        } while (m !== guard)
        assert(t)
        const n = t.next
        assert.deepEqual(E.play(s, m, true).next, n)
        assert.equal(n.steps, s.steps - 1)
        assert.equal(n.path.length, s.path.length + 1)
        assert(n.need.every((v, k) => Number.isInteger(v) && v >= 0 && v <= s.need[k]))
        assert(!E.hasMatch(n.grid) && E.hasMove(n.grid))
        assert(n.grid.length === 25 && n.grid.every((v) => Number.isInteger(v) && v >= 0 && v < 4))
        max = Math.max(max, t.chain)
        legal++
        s = n
        if (E.allowBonus(s, i, false)) {
          assert(!E.allowBonus(s, i, true))
          assert(i >= 3)
          const b = E.addBonus(s)
          assert.strictEqual(b.grid, s.grid)
          assert.equal(b.steps, 3)
          assert(!E.allowBonus(b, i, false))
          extra++
          s = b
        }
      }
      if (trial % 20 === 0) assert(!remaining(s))
      assert.deepEqual(E.replay(l, i, false, { path: s.path, bonus: s.bonus }), s)
      count++
    }
  }
  console.log('压力测试', JSON.stringify({ count, legal, bad, extra, max }))
}
function persist() {
  const wx = storage()
  const p = createProfile(wx)
  const s = E.play(E.begin(levels[0]), 5).next
  p.commit(0, false, s)
  assert.deepEqual(createProfile(wx).resume(0, false), s)
  assert(!E.replay(levels[0], 0, false, { path: 'FFFFFZ' }))
  assert(!E.replay(levels[0], 0, false, { path: 'F', bonus: true }))
  assert(!E.replay(levels[0], 0, false, { path: 'F'.repeat(500) }))
  assert(!E.replay(levels[0], 0, false, { path: 'Q中' }))
  for (let i = 0; i < levels.length; i++) {
    const solved = E.replay(levels[i], i, false, { path: levels[i].route })
    assert(p.commit(i, false, solved).first)
    assert(!p.commit(i, false, solved).first)
    assert.equal(p.unlocked(), Math.min(i + 1, 14))
    assert(!p.resume(i, false))
  }
  p.data.prefs.music = true
  p.save()
  const restored = createProfile(wx)
  assert.deepEqual(restored.summary(), { done: 15, stars: 45 })
  assert(restored.data.prefs.music)
  const d = restored.getDaily()
  const daily = E.play(E.begin(levels[d]), E.decode(levels[d].route[0])).next
  restored.commit(d, true, daily)
  assert.deepEqual(createProfile(wx).resume(d, true), daily)
  restored.data.daily.day -= 1
  restored.save()
  assert(!createProfile(wx).resume(d, true))
  assert.equal(
    new Set(Array.from({ length: 12 }, (_, i) => dailyIndex(dayKey(new Date(2026, 11, 27 + i))))).size,
    12
  )
  const malformed = [
    null,
    'bad json',
    '{}',
    '{"version":1,"best":[-3,"99",1000],"pending":{"1":{"path":"4"}}}'
  ]
  for (const item of malformed) {
    wx.value = item
    assert.equal(createProfile(wx).unlocked(), 0)
  }
  const broken = createProfile({
    getStorageSync() {
      throw Error('readonly')
    },
    setStorageSync() {
      throw Error('readonly')
    }
  })
  assert(!broken.save())
  assert(!broken.isWritable())
  console.log('存档、恢复、最少步数、跨日重置、损坏数据和只读环境通过')
}
function layoutTest() {
  const screens = [
    [320, 568, 60, 0],
    [350, 700, 92, 36],
    [375, 667, 65, 0],
    [390, 844, 95, 34],
    [393, 852, 94, 34],
    [430, 932, 96, 34],
    [412, 915, 80, 32],
    [768, 1024, 65, 26],
    [1080, 1920, 112, 44],
    [1920, 1080, 44, 0],
    [280, 526, 63, 9],
    [360, 640, 88, 34]
  ]
  for (const [w, h, top, bottom] of screens) {
    const v = viewport({
      getWindowInfo: () => ({
        windowWidth: w,
        windowHeight: h,
        pixelRatio: 3,
        safeArea: { bottom: h - bottom }
      }),
      getMenuButtonBoundingClientRect: () => ({ bottom: top })
    })
    const r = playLayout(v.height)
    assert(v.y >= top)
    assert((r.buttons + 55) * v.scale + v.y <= h - bottom)
    assert(v.x + 13 * v.scale >= 0)
    assert(v.x + 377 * v.scale <= w)
    assert(r.panelY + r.panelH + 5 < r.board.y - 10)
    assert(r.board.y + r.board.h + 14 < r.bar - 17)
    assert(r.bar + 18 < r.buttons)
    assert(Math.abs(v.point(v.x + 30 * v.scale, v.y + 50 * v.scale).y - 50) < 1e-6)
  }
  console.log('安全区、胶囊及触点换算', screens.length, '组布局通过')
}
function setupAd() {
  const callbacks = { count: 0, loads: 0, shows: 0 }
  const wx = storage()
  wx.createCanvas = () => ({ getContext: () => ({}) })
  wx.getWindowInfo = () => ({ windowWidth: 390, windowHeight: 844 })
  wx.createRewardedVideoAd = (opts) => {
    callbacks.count++
    assert(opts.disableFallbackSharePage)
    return {
      onClose: (f) => (callbacks.close = f),
      onLoad: (f) => (callbacks.load = f),
      onError: (f) => (callbacks.err = f),
      show: () => {
        callbacks.shows++
        return callbacks.reject ? Promise.reject(Error('no ad')) : Promise.resolve()
      },
      load: () => {
        callbacks.loads++
        return Promise.resolve()
      }
    }
  }
  return { wx, callbacks }
}
async function adTest() {
  const { wx, callbacks: a } = setupAd()
  const ad = createVideo(wx, '', () => {})
  ad.preload()
  assert(!ad.available())
  assert(!a.count)
  const test = createVideo(wx, 'adunit-test', () => {})
  test.preload()
  test.preload()
  assert.equal(a.count, 1)
  assert.equal(a.loads, 1)
  a.load({ useFallbackSharePage: true })
  assert(!test.available())
  a.load()
  assert(test.available())
  const outcomes = []
  const on = (x) => outcomes.push(x)
  assert(test.show(on))
  assert(!test.show(on))
  a.close({ isEnded: false })
  a.close({ isEnded: true })
  a.load()
  test.show(on)
  a.close(undefined)
  a.load()
  test.show(on)
  a.close({ isEnded: true })
  a.close({ isEnded: true })
  a.load()
  test.show(on)
  a.err()
  a.load()
  a.reject = true
  test.show(on)
  await new Promise((resolve) => setImmediate(resolve))
  assert.deepEqual(outcomes, ['skip', 'skip', 'reward', 'error', 'error'])
  assert(!test.busy())
  const gameAd = setupAd()
  config.rewardedAdUnitId = 'adunit-test'
  const u = new Game(gameAd.wx)
  config.rewardedAdUnitId = ''
  u.profile.data.best[0] = 3
  u.profile.data.best[1] = 4
  u.profile.data.best[2] = 3
  u.start(3, false, false)
  let lost
  for (let k = 0; k < 500 && !lost; k++) {
    let s = E.begin(levels[3])
    while (remaining(s) && s.steps) {
      let t = null
      while (!t) t = E.play(s, rand(20), true)
      s = t.next
    }
    if (E.allowBonus(s, 3, false)) lost = s
  }
  assert(lost)
  u.state = lost
  u.dialog('lose')
  const cap = gameAd.callbacks
  cap.load()
  assert(u.canReward())
  u.act('reward')
  u.act('reward')
  u.act('again')
  assert.equal(cap.shows, 1)
  let queue = []
  const oldRequest = global.requestAnimationFrame
  const oldCancel = global.cancelAnimationFrame
  global.requestAnimationFrame = (fn) => queue.push(fn)
  global.cancelAnimationFrame = () => {}
  try {
    u.requestFrame()
    assert.equal(queue.length, 1)
    u.hide()
    u.show()
    u.show()
    assert.equal(queue.length, 2, '应恢复一次帧循环')
    queue[0]()
    assert(u.framePending && queue.length === 2, '后台旧回调不能启动第二条帧循环')
    let ticks = 0
    u.render = () => {
      ticks++
    }
    queue[1]()
    assert.equal(ticks, 1)
    assert.equal(queue.length, 3)
  } finally {
    global.requestAnimationFrame = oldRequest
    global.cancelAnimationFrame = oldCancel
  }
  cap.close({ isEnded: false })
  assert.equal(u.modal, 'lose')
  assert.equal(u.state.steps, 0)
  cap.load()
  u.act('reward')
  cap.close({ isEnded: true })
  cap.close({ isEnded: true })
  assert.equal(u.state.steps, 3)
  assert(u.state.bonus)
  assert.equal(u.modal, '')
  assert.deepEqual(u.state.grid, lost.grid)
  assert.deepEqual(createProfile(gameAd.wx).resume(3, false), u.state)
  assert(!u.canReward())
  console.log('广告空配置、无填充、用户跳过、重复点击、完整观看、异常回调及奖励存档通过')
}
function dependencies() {
  const read = (name) => fs.readFileSync(path.join(root, name), 'utf8')
  assert.equal(JSON.parse(read('project.config.json')).compileType, 'game')
  assert.equal(JSON.parse(read('game.json')).deviceOrientation, 'portrait')
  const files = fs.readdirSync(root, { recursive: true })
  const loaded = new Set()
  function visit(f) {
    if (loaded.has(f)) return
    loaded.add(f)
    const code = read(f)
    assert(!/\b(document|window|localStorage)\s*\./.test(code), f)
    for (const m of code.matchAll(/require\(['"](.+?)['"]\)/g)) {
      const dep = path.resolve(path.dirname(path.join(root, f)), m[1] + '.js')
      assert(dep.startsWith(root + path.sep))
      visit(path.relative(root, dep))
    }
  }
  visit('game.js')
  assert.equal(loaded.size, files.filter((f) => f.endsWith('.js')).length)
  for (const name of files.filter((n) => n.endsWith('.png') || n.endsWith('.wav'))) {
    const buf = fs.readFileSync(path.join(root, name))
    if (name.endsWith('.png')) assert.equal(buf.toString('ascii', 1, 4), 'PNG')
    else assert.equal(buf.toString('ascii', 0, 4), 'RIFF')
  }
  console.log('工程配置、依赖闭包、媒体文件头通过')
}
async function main() {
  dependencies()
  base()
  levelsTest()
  persist()
  layoutTest()
  await adTest()
  stress()
}
main().catch((err) => {
  console.error(err)
  process.exitCode = 1
})
