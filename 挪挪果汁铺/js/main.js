'use strict'

const config = require('./config')
const E = require('./engine')
const { levels } = require('./levels')
const { createProfile } = require('./profile')
const { createAudio } = require('./audio')
const { createVideo } = require('./ads')
const { Paint, viewport, playLayout, inside, clamp, C } = require('./paint')
const screens = require('./screens')
const board = require('./board')
const dialogs = require('./dialogs')

const assets = [
  'title',
  'garden',
  'shop',
  'star',
  'cat',
  'f0',
  'f1',
  'f2',
  'f3',
  'drink0',
  'drink1',
  'drink2',
  'drink3',
  'drink4',
  'drink5',
  'drink6'
]

function findTouch(list, id) {
  if (!list) return null
  for (let i = 0; i < list.length; i++) {
    if (id === undefined || list[i].identifier === id) return list[i]
  }
  return null
}
function schedule(callback) {
  if (typeof requestAnimationFrame === 'function') return requestAnimationFrame(callback)
  return setTimeout(callback, 17)
}

class Game {
  constructor(wx) {
    this.wx = wx
    this.canvas = wx.createCanvas()
    this.images = {}
    this.paint = new Paint(this.canvas.getContext('2d'), this.images)
    this.profile = createProfile(wx)
    this.audio = createAudio(wx, this.profile.data.prefs)
    this.video = createVideo(wx, config.rewardedAdUnitId, () => this.invalidate())
    this.page = 'loading'
    this.modal = ''
    this.fx = null
    this.now = 0
    this.age = 0
    this.modalAge = 0
    this.lastFrame = 0
    this.lastDraw = -100
    this.lastInput = 0
    this.noteUntil = 0
    this.toastUntil = 0
    this.loaded = 0
    this.hidden = false
    this.framePending = false
    this.frameId = null
    this.generation = 0
    this.dirty = true
    this.guide = -1
    this.touch = null
    this.drag = null
    this.press = ''
    this.failures = 0
    this.frame = this.frameCallback()
    this.resize()
  }
  boot() {
    const wx = this.wx
    wx.onTouchStart((e) => this.touchStart(e))
    wx.onTouchMove((e) => this.touchMove(e))
    wx.onTouchEnd((e) => this.touchEnd(e))
    if (wx.onTouchCancel) wx.onTouchCancel(() => this.cancelTouch())
    if (wx.onWindowResize) wx.onWindowResize(() => this.resize())
    if (wx.onHide) wx.onHide(() => this.hide())
    if (wx.onShow) wx.onShow(() => this.show())
    this.requestFrame()
    this.load()
  }
  load() {
    const done = () => {
      if (this.page !== 'loading') return
      this.go('home')
      if (this.failures) this.notify('部分图片未加载，请重新打开游戏')
    }
    const timeout = setTimeout(done, 5500)
    assets.forEach((name) => {
      let settled = false
      const finish = (im) => {
        if (settled) return
        settled = true
        if (im) this.images[name] = im
        else this.failures++
        this.loaded++
        if (this.loaded === assets.length) {
          clearTimeout(timeout)
          done()
        }
        this.invalidate()
      }
      try {
        const img = this.wx.createImage()
        img.onload = () => finish(img)
        img.onerror = () => finish(null)
        img.src = 'images/' + name + '.png'
      } catch (_) {
        finish(null)
      }
    })
  }
  resize() {
    this.v = viewport(this.wx)
    const w = Math.round(this.v.w * this.v.dpr),
      h = Math.round(this.v.h * this.v.dpr)
    if (this.canvas.width !== w) this.canvas.width = w
    if (this.canvas.height !== h) this.canvas.height = h
    this.layout = playLayout(this.v.height)
    this.cancelTouch()
    this.dirty = true
  }
  hide() {
    this.hidden = true
    // 部分设备退到后台会丢弃已预约的帧。回来时必须能重新启动且只启动一条循环。
    this.generation++
    if (this.framePending && this.frameId != null) {
      if (typeof requestAnimationFrame !== 'function') clearTimeout(this.frameId)
      else if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(this.frameId)
    }
    this.framePending = false
    this.frameId = null
    this.frame = this.frameCallback()
    this.cancelTouch()
    this.audio.setHidden(true)
    this.profile.save()
  }
  frameCallback() {
    const current = this.generation
    return () => {
      if (this.generation === current) this.tick()
    }
  }
  show() {
    this.hidden = false
    this.lastFrame = 0
    if (this.page === 'home') this.profile.getDaily()
    this.audio.setHidden(false)
    this.resize()
    this.requestFrame()
  }
  requestFrame() {
    if (!this.framePending && !this.hidden) {
      this.framePending = true
      this.frameId = schedule(this.frame)
    }
  }
  invalidate() {
    this.dirty = true
  }
  tick() {
    this.framePending = false
    this.frameId = null
    if (this.hidden) return
    const clock = Date.now()
    const delta = this.lastFrame ? clamp(clock - this.lastFrame, 0, 72) : 0
    this.lastFrame = clock
    this.advance(delta)
    if (this.shouldDraw()) this.render()
    this.requestFrame()
  }
  shouldDraw() {
    if (this.dirty || this.fx || this.drag || this.toastUntil > this.now) return true
    if (this.modal) {
      if (this.modalAge < 240) return true
      if (this.modal === 'win') return this.modalAge < 2150 || this.now - this.lastDraw > 50
      if (this.modal === 'recipe') return this.now - this.lastDraw > 55
      return false
    }
    if (this.page === 'home' || this.page === 'collection') return this.now - this.lastDraw > 40
    if (this.guide >= 0 && this.page === 'round') return this.now - this.lastDraw > 42
    return false
  }
  advance(dt) {
    this.age += dt
    this.now += dt
    if (this.modal) this.modalAge += dt
    if (this.toastUntil && this.now >= this.toastUntil) {
      this.toastUntil = 0
      this.invalidate()
    }
    if (this.noteUntil && this.now >= this.noteUntil) {
      this.noteUntil = 0
      this.invalidate()
    }
    if (this.page !== 'round' || this.modal) return
    if (this.fx) {
      if (this.now - this.fx.start >= this.fx.duration) this.nextPhase()
    } else if (
      !this.touch &&
      this.guide < 0 &&
      this.profile.data.prefs.autoHint &&
      this.now - this.lastInput >= 8000
    ) {
      this.guide = E.hint(this.state, levels[this.index])
      this.lastInput = this.now
      this.invalidate()
    }
  }
  render() {
    this.dirty = false
    this.lastDraw = this.now
    const p = this.paint
    p.start(this.v, this.press)
    if (this.page === 'loading') {
      p.fill(this.v.left - 1, this.v.top - 1, this.v.width + 2, this.v.fullHeight + 2, '#fff6db')
      p.txt('果汁铺准备中', 195, this.v.height / 2 - 25, 23, C.green)
      p.track(85, this.v.height / 2 + 10, 220, 11, this.loaded / assets.length, C.green)
    } else {
      screens.background(p, this.page === 'home', this.now)
      if (this.page === 'home') screens.home(p, this)
      else if (this.page === 'levels') screens.orders(p, this)
      else if (this.page === 'collection') screens.collection(p, this)
      else if (this.page === 'round') board.round(p, this)
      if (this.modal) dialogs.modal(p, this)
      if (this.toastUntil > this.now) dialogs.toast(p, this)
    }
    p.end()
  }
  go(page) {
    this.cancelTouch()
    this.page = page
    this.modal = ''
    this.age = 0
    this.fx = null
    this.guide = -1
    this.noteUntil = this.toastUntil = 0
    this.lastInput = this.now
    if (page === 'home') this.profile.getDaily()
    this.invalidate()
  }
  dialog(name) {
    this.modal = name
    this.modalAge = 0
    this.toastUntil = 0
    this.lastInput = this.now
    this.cancelTouch()
    this.invalidate()
  }
  notify(text) {
    this.toastText = text
    this.toastUntil = this.now + 1950
    this.invalidate()
  }
  noteFor(text, ms) {
    this.note = text
    this.noteUntil = this.now + (ms || 2300)
    this.invalidate()
  }
  start(index, daily, reset) {
    if (!daily && index > this.profile.unlocked()) return this.notify('先完成第 ' + index + ' 单')
    this.index = index
    this.daily = !!daily
    const level = levels[index]
    if (reset) this.profile.clearRun(index, daily)
    const restored = reset ? null : this.profile.resume(index, daily)
    this.state = restored || E.begin(level)
    this.targets = []
    level.goals.forEach((n, i) => {
      if (n) this.targets.push(i)
    })
    this.result = null
    this.go('round')
    if (this.index < 3 && !daily && !restored) this.guide = E.hint(this.state, level)
    if (restored) this.noteFor('已恢复上次进度')
    if (!daily && index >= 3) this.video.preload()
  }
  canReward() {
    return E.allowBonus(this.state, this.index, this.daily) && this.video.available()
  }
  reward() {
    if (!this.canReward() || this.modal !== 'lose') return
    const round = this.state
    this.audio.setVideo(true)
    const started = this.video.show((status) => {
      this.audio.setVideo(false)
      if (round !== this.state || this.modal !== 'lose') return
      if (status === 'reward' && E.allowBonus(round, this.index, this.daily)) {
        this.state = E.addBonus(round)
        this.profile.commit(this.index, this.daily, this.state)
        this.dialog('')
        this.audio.effect('bonus')
        this.noteFor('奖励到账，增加 3 步')
      } else {
        this.notify(status === 'skip' ? '未完整观看，本次未加步' : '视频暂不可用，可以免费重玩')
        if (status === 'skip') this.video.preload()
      }
    })
    if (!started) this.audio.setVideo(false)
  }
  act(id) {
    if (!id || this.video.busy() || this.fx) return
    if (id !== 'pref-sound') this.audio.effect('tap')
    if (id === 'home' || id === 'levels' || id === 'collection') {
      this.go(id)
      return
    }
    if (id === 'prefs' || id === 'help') {
      this.dialog(id)
      return
    }
    if (id === 'close') {
      this.dialog('')
      return
    }
    if (id === 'reset') {
      if (!this.state.path.length) this.start(this.index, this.daily, true)
      else this.dialog('restart')
      return
    }
    if (id === 'again') {
      const index = this.daily ? this.profile.getDaily() : this.index
      this.start(index, this.daily, true)
      return
    }
    if (id === 'start') {
      const index = this.profile.mainIndex()
      if (!this.profile.data.pending[index] && this.profile.summary().done === levels.length)
        this.go('levels')
      else this.start(index, false, false)
      return
    }
    if (id === 'daily') {
      this.start(this.profile.getDaily(), true, false)
      return
    }
    if (id === 'next') {
      if (this.daily) this.go('home')
      else if (this.index === levels.length - 1) this.go('collection')
      else this.start(this.index + 1, false, false)
      return
    }
    if (id === 'reward') {
      this.reward()
      return
    }
    if (id === 'tip') {
      this.guide = E.hint(this.state, levels[this.index])
      this.lastInput = this.now
      this.invalidate()
      return
    }
    if (id.indexOf('pref-') === 0) {
      const key = id.slice(5),
        prefs = this.profile.data.prefs
      prefs[key] = !prefs[key]
      this.audio.sync()
      if (key === 'sound') this.audio.effect('pop0')
      if (key === 'vibration') this.audio.buzz('medium')
      if (key === 'autoHint' && !prefs.autoHint) this.guide = -1
      if (!this.profile.save()) this.notify('暂时无法保存设置')
      this.invalidate()
      return
    }
    if (id.indexOf('order') === 0) {
      this.start(Number(id.slice(5)), false, false)
      return
    }
    if (id.indexOf('drink') === 0) {
      const n = Number(id.slice(5))
      if (this.profile.summary().done < 3 * (n + 1)) this.notify('完成第 ' + 3 * (n + 1) + ' 单解锁')
      else {
        this.recipe = n
        this.dialog('recipe')
      }
    }
  }
  touchPoint(t) {
    return this.v.point(
      typeof t.clientX === 'number' ? t.clientX : t.pageX,
      typeof t.clientY === 'number' ? t.clientY : t.pageY
    )
  }
  touchStart(e) {
    if (this.hidden || this.touch || this.fx || this.video.busy() || this.page === 'loading') return
    const t = findTouch(e.changedTouches) || findTouch(e.touches)
    if (!t) return
    this.audio.unlock()
    if (this.dirty) this.render()
    const pt = this.touchPoint(t)
    const hit = this.paint.pick(pt.x, pt.y)
    const target = Object.assign({ id: t.identifier, hit }, pt)
    if (hit) this.press = hit
    else if (!this.modal && this.page === 'round' && inside(this.layout.board, pt.x, pt.y)) {
      const b = this.layout.board,
        s = this.layout.step
      target.col = clamp(Math.floor((pt.x - b.x) / s), 0, 4)
      target.row = clamp(Math.floor((pt.y - b.y) / s), 0, 4)
      target.board = true
    } else return
    this.touch = target
    this.lastInput = this.now
    this.invalidate()
  }
  track(t) {
    const press = this.touch
    const point = this.touchPoint(t)
    const dx = point.x - press.x,
      dy = point.y - press.y
    if (press.board) {
      const horizontal = Math.abs(dx) >= Math.abs(dy)
      const delta = horizontal ? dx : dy
      if (Math.abs(delta) > 4) this.guide = -1
      const l = horizontal ? press.row : press.col + 5
      const m = 2 * l + (delta > 0 ? 1 : 0)
      this.drag = { move: m, offset: clamp(delta / this.layout.step, -1, 1) }
    } else {
      if (Math.abs(dx) > 26 || Math.abs(dy) > 26) press.cancelled = true
      this.press = !press.cancelled && this.paint.pick(point.x, point.y) === press.hit ? press.hit : ''
    }
    this.invalidate()
  }
  touchMove(e) {
    if (!this.touch) return
    const t = findTouch(e.changedTouches, this.touch.id) || findTouch(e.touches, this.touch.id)
    if (t) this.track(t)
  }
  touchEnd(e) {
    if (!this.touch) return
    const t = findTouch(e.changedTouches, this.touch.id)
    if (!t && findTouch(e.touches, this.touch.id)) return
    if (t) this.track(t)
    const target = this.touch,
      drag = this.drag,
      pressed = this.press
    this.cancelTouch()
    this.lastInput = this.now
    if (target.board) {
      if (drag && Math.abs(drag.offset) >= 0.23) this.makeMove(drag.move, drag.offset)
      else {
        this.noteFor('按住水果，横着或竖着滑动')
        if (!this.state.path && this.index < 3 && !this.daily)
          this.guide = E.hint(this.state, levels[this.index])
      }
    } else if (pressed && target.hit === pressed) this.act(pressed)
  }
  cancelTouch() {
    this.touch = null
    this.drag = null
    this.press = ''
    this.invalidate()
  }
  makeMove(move, offset) {
    const prev = this.state,
      result = E.play(prev, move)
    this.guide = -1
    this.noteUntil = 0
    this.fx = {
      phase: 'push',
      move,
      initial: offset,
      start: this.now,
      duration: Math.round(52 + (1 - Math.abs(offset)) * 111),
      prev,
      result,
      index: 0
    }
    if (result) {
      this.audio.effect('slide')
      this.state = result.next
      this.result = this.profile.commit(this.index, this.daily, this.state)
      if (!this.profile.isWritable()) this.notify('存档空间不足，本次进度可能无法保留')
    }
    this.invalidate()
  }
  pop(fx) {
    const j = fx.index
    fx.phase = 'pop'
    fx.duration = Math.max(125, 245 - j * 23)
    this.audio.effect('pop' + Math.min(j, 4))
    if ((j === 0 && fx.result.frames[j].batch.longest >= 4) || j === 1) this.audio.buzz('light')
  }
  nextPhase() {
    const f = this.fx
    f.start = this.now
    this.invalidate()
    if (f.phase === 'push') {
      if (!f.result) {
        f.phase = 'bounce'
        f.initial = E.sign(f.move)
        f.duration = 164
        this.audio.effect('return')
        return
      }
      this.pop(f)
      return
    }
    if (f.phase === 'bounce') {
      this.fx = null
      this.lastInput = this.now
      this.noteFor('没连成三个，步数保留')
      return
    }
    if (f.phase === 'pop') {
      f.phase = 'fall'
      const far = Math.max.apply(null, f.result.frames[f.index].distance)
      f.duration = Math.max(145, 234 + far * 18 - f.index * 26)
      return
    }
    if (f.phase === 'fall') {
      f.index++
      if (f.index < f.result.frames.length) {
        this.pop(f)
        return
      }
      if (f.result.mixed) {
        f.phase = 'mix'
        f.duration = 335
        return
      }
    }
    this.fx = null
    this.lastInput = this.now
    if (E.remaining(this.state) === 0) {
      this.audio.effect('done')
      this.audio.buzz('medium')
      this.dialog('win')
    } else if (this.state.steps === 0) {
      this.audio.effect('over')
      this.dialog('lose')
    } else {
      const desc = f.result.chain > 1 ? f.result.chain + ' 连消！' : '本步'
      this.noteFor(f.result.mixed ? '已免费重排，继续滑动' : desc + '收集 ' + f.result.count + ' 个水果')
    }
  }
}
module.exports = { Game }
