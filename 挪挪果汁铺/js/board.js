'use strict'

const E = require('./engine')
const { levels, fruits } = require('./levels')
const { C, PI, clamp, lerp, out } = require('./paint')

function boardXY(layout, i) {
  const r = layout.board,
    s = layout.step
  return { x: r.x + ((i % 5) + 0.5) * s, y: r.y + (Math.floor(i / 5) + 0.5) * s }
}

function visible(u) {
  const fx = u.fx
  const state = u.state
  const view = { grid: state.grid, need: state.need, steps: state.steps, slide: u.drag, phase: '', t: 0 }
  if (!fx) return view
  view.phase = fx.phase
  view.t = clamp((u.now - fx.start) / fx.duration, 0, 1)
  view.chain = fx.index + 1
  if (fx.phase === 'push' || fx.phase === 'bounce') {
    view.grid = fx.prev.grid
    view.need = fx.prev.need
    view.steps = fx.prev.steps
    const to = fx.phase === 'push' ? E.sign(fx.move) : 0
    view.slide = { move: fx.move, offset: lerp(fx.initial, to, out(view.t)) }
  } else if (fx.phase === 'pop' || fx.phase === 'fall') {
    const frame = fx.result.frames[fx.index]
    const rising = fx.phase === 'pop'
    view.frame = frame
    view.grid = rising ? frame.before : frame.after
    view.need = rising ? frame.initial : frame.need
  }
  return view
}
function goalPanel(p, u, v) {
  const r = u.layout
  const l = levels[u.index],
    h = r.panelH,
    y = r.panelY
  const prev = u.daily ? u.profile.data.daily.best : u.profile.data.best[u.index]
  p.round('home', 37, 24, 'home')
  p.round('prefs', 353, 24, 'gear')
  p.txt(
    u.daily ? '今日特调  ·  ' + l.name : '第 ' + (u.index + 1) + ' 单  ·  ' + l.name,
    195,
    13,
    21,
    C.dark,
    'center',
    250
  )
  p.txt((prev ? '最佳 ' + prev + ' 步   ·   ' : '') + l.par + ' 步内得三星', 195, 38, 13, '#376456')
  p.panel(15, y, 360, h, 21)
  const cy = y + h / 2
  const list = u.targets
  for (let k = 0; k < 2; k++) {
    const i = list[k],
      kind = fruits[i],
      needed = l.goals[i],
      left = v.need[i]
    const cx = r.target[k].x,
      x = cx + 24
    const changed = v.phase === 'fall' && v.frame.initial[i] !== left
    const size = 51 + (changed ? Math.sin(PI * v.t) * 8 : 0)
    p.circle(cx, cy, 26, ['#ffe5df', '#ffedbc', '#ecf2c6', '#efe4ff'][i])
    p.fruit(i, cx, cy, size, changed ? 0.1 * Math.sin(PI * v.t) : 0)
    p.txt(kind.name, x + 31, cy - 24, 13, kind.ink)
    if (!left) {
      p.icon('check', x + 13, cy - 1, 18, C.green)
      p.txt('完成', x + 41, cy, 15, C.green)
    } else p.txt(needed - left + '/' + needed, x + 31, cy - 1, 21, C.ink, 'center', 60)
    let filled = needed - left
    if (changed) filled = lerp(needed - v.frame.initial[i], filled, out(v.t))
    p.track(x + 3, cy + 15, 56, 8, filled / needed, left ? kind.color : '#28aa6d')
  }
  for (let k = 0; k < h - 26; k += 8) p.line([266, y + 14 + k, 266, y + 17 + k], '#ebdcae', 1.7)
  const low = v.steps < 3
  p.box(277, y + 9, 87, h - 18, 17, low ? '#ffdfcf' : '#e3f5d3')
  p.txt('剩余步数', 320, cy - 17, 14, low ? '#ae4830' : '#3c7350')
  p.txt(v.steps, 320, cy + 12, 35, low ? '#da452b' : '#107452')
}
function message(u, v) {
  if (v.frame) {
    const b = v.frame.batch
    let m =
      b.longest === 5
        ? '五连！同色全收'
        : b.longest === 4
          ? '四连！清掉一整排'
          : b.groups > 1
            ? '一次消掉 ' + b.groups + ' 组'
            : '收集了 ' + b.hits.length + ' 个水果'
    if (v.chain > 1) m = v.chain + ' 连消  ·  ' + m
    return m
  }
  if (u.drag && u.drag.move >= 0) return E.describe(u.drag.move) + '一格'
  if (v.phase === 'mix') return '没有可走的方向，免费重排中'
  if (v.phase === 'bounce') return '三个相同水果连成一排就能消除'
  if (u.guide >= 0) {
    if (!u.state.path && !u.daily) {
      if (u.index === 0) return '第 3 行向右滑，一次消掉两组'
      if (u.index === 1) return '第 3 列向上滑，四连清整行'
      if (u.index === 2) return '第 4 行向右滑，试试连消'
    }
    return '试试把' + E.describe(u.guide)
  }
  if (u.note && u.noteUntil > u.now) return u.note
  if (u.daily) return '每日一杯，挑战最少步数'
  if (u.index === 0) return '横滑整行，竖滑整列，连成三个就消除'
  if (u.state.steps === 1) return '最后一步，先看看订单还缺什么'
  if (u.state.bonus) return '已加 3 步，继续完成订单'
  return ['滑出的一颗会从另一边回来', '四连清整排，五连清同色', '连消不会多扣步数'][u.index % 3]
}
function controls(p, u, v) {
  const { bar, buttons } = u.layout
  const emph = !!v.frame || u.guide >= 0
  const text = message(u, v)
  const c = p.c
  let width = Math.min(360, Math.max(162, text.length * 15.5 + 60))
  const height = 36
  const x = 195 - width / 2
  p.box(
    x,
    bar - height / 2,
    width,
    height,
    18,
    emph ? '#fffbe8' : 'rgba(255,252,232,.93)',
    emph ? '#e6b44e' : '#ecd197',
    1.5
  )
  if (v.frame) p.image('star', x + 21, bar, 22, 22)
  else p.icon('hint', x + 21, bar, 19, '#cd771c')
  p.txt(text, 207, bar, 15, emph ? '#994a19' : '#80522a', 'center', width - 51)
  p.button('reset', 17, buttons, 107, 48, '重玩', 'cream', 'reset', 17)
  p.button('tip', 135, buttons, 120, 48, '提示', 'green', 'hint', 18)
  p.button('help', 266, buttons, 107, 48, '玩法', 'cream', 'help', 17)
  if (u.state.steps <= 0 || u.fx) {
    c.save()
    c.globalAlpha *= 0.14
    p.box(135, buttons, 120, 49, 23, '#407555')
    c.restore()
  }
}
function guideArrow(p, u, move) {
  const r = u.layout.board,
    s = u.layout.step
  const horizontal = move < 10,
    n = (move >> 1) % 5
  const c = p.c
  c.save()
  c.translate(r.x + (horizontal ? 2.5 : n + 0.5) * s, r.y + (horizontal ? n + 0.5 : 2.5) * s)
  if (!horizontal) c.rotate(PI / 2)
  if (E.sign(move) < 0) c.rotate(PI)
  const pulse = (Math.sin(u.now / 207) + 1) * 0.5
  c.translate(s * 0.13 * pulse, 0)
  // 双箭头压在两格接缝上，水果和目标位置仍可看清。
  for (let i = 0; i < 2; i++) {
    const x = s * 1.36 + i * 12
    const pts = [x, -11, x + 10, 0, x, 11]
    p.line(pts, '#893e1d', 10)
    p.line(pts, '#fffce2', 6.5)
    p.line(pts, '#ff9523', 3.2)
  }
  c.restore()
}
function tiles(p, u, v) {
  const r = u.layout.board,
    s = u.layout.step,
    c = p.c
  const phase = v.phase,
    t = v.t
  const move = v.slide && v.slide.move >= 0 ? v.slide.move : -1
  const guide = !u.fx && !u.drag ? u.guide : -1
  const mark = move >= 0 ? move : guide
  const frame = v.frame,
    mask = frame ? frame.batch.mask : 0
  const cleared = phase === 'pop'
  const x = r.x - 10,
    y = r.y - 10,
    w = r.w + 20
  p.box(x, y + 9, w, w, 28, 'rgba(155,90,38,.22)')
  p.box(x, y + 5, w, w, 28, '#104f43', '#104f43', 2)
  p.box(x, y, w, w, 28, p.gradient(y, w, '#53ab79', '#277358'), '#164f42', 2.5)
  p.box(x + 3, y + 3, w - 6, w - 7, 25, null, '#7dc183', 1.8)
  p.box(x + 7, y + 7, w - 14, w - 14, 20, '#31745a')
  c.save()
  p.path(r.x, r.y, r.w, r.w, 17)
  c.clip()
  for (let i = 0; i < 25; i++) {
    const px = r.x + (i % 5) * s + 1.6,
      py = r.y + Math.floor(i / 5) * s + 1.6
    const on = mark !== -1 && E.line(mark).indexOf(i) >= 0
    const light = cleared && (mask >> i) & 1
    const color = light ? '#fff9a7' : on ? '#ffe37a' : i % 2 ? '#ddf0c6' : '#eef7d9'
    p.box(px, py, s - 3.2, s - 3.2, 13, on ? '#f4a832' : i % 2 ? '#b4cf97' : '#bcd69f')
    p.box(px, py, s - 3.2, s - 6, 13, color)
    if (on) p.box(px + 1.5, py + 1.5, s - 6.2, s - 8.3, 11, null, '#fff3af', 2.5)
  }
  for (let i = 0; i < 25; i++) {
    const pos = boardXY(u.layout, i)
    let cx = pos.x,
      cy = pos.y,
      size = 0.9 * s,
      angle = 0
    if (cleared && (mask >> i) & 1) {
      const f = clamp((t - 0.23) / 0.68, 0, 1)
      size *= (1 + 0.19 * Math.sin(Math.min(1, t * 1.9) * PI)) * (1 - f * f)
      angle = f * (i % 2 ? 0.32 : -0.32)
    }
    if (phase === 'fall' && frame.distance[i]) {
      const k = frame.distance[i]
      const a = clamp(t / 0.84, 0, 1)
      cy -= k * s * (1 - a * a)
      if (t > 0.84) cy += s * 0.052 * Math.sin(((t - 0.84) / 0.16) * PI)
    }
    if (phase === 'mix') size *= 0.63 + 0.37 * Math.cos(PI * 2 * t)
    const moving = move >= 0 && E.line(move).indexOf(i) >= 0
    if (moving) {
      if (move < 10) cx += v.slide.offset * s
      else cy += v.slide.offset * s
    }
    if (size > 0.5) {
      p.fruit(v.grid[i], cx, cy, size, angle)
      if (moving) {
        if (cx < r.x + s / 2) p.fruit(v.grid[i], cx + r.w, cy, size)
        if (cx > r.x + r.w - s / 2) p.fruit(v.grid[i], cx - r.w, cy, size)
        if (cy < r.y + s / 2) p.fruit(v.grid[i], cx, cy + r.h, size)
        if (cy > r.y + r.h - s / 2) p.fruit(v.grid[i], cx, cy - r.h, size)
      }
    }
  }
  if (guide >= 0) guideArrow(p, u, guide)
  if (cleared && frame.batch.stripes.length) {
    c.save()
    c.globalAlpha *= 0.7 * Math.sin(t * PI)
    frame.batch.stripes.forEach((l) => {
      const k = ((l % 5) + 0.5) * s
      if (l < 5) p.fill(r.x, r.y + k - 6, r.w, 12, '#fffce6')
      else p.fill(r.x + k - 6, r.y, 12, r.h, '#fffce6')
    })
    c.restore()
  }
  c.restore()
}

// 每个命中格独立喷出果汁和星光。订单里的水果沿弧线飞进对应收集槽。
function effects(p, u, v) {
  if (!v.frame) return
  const b = v.frame.batch
  const c = p.c,
    pop = v.phase === 'pop',
    t = v.t
  const progress = pop ? t * 0.57 : 0.57 + t * 0.43
  for (let j = 0; j < b.hits.length; j++) {
    const i = b.hits[j],
      pos = boardXY(u.layout, i)
    const kind = v.frame.before[i]
    const k = clamp((progress - 0.21) / 0.71, 0, 1)
    if (k > 0 && k < 1) {
      c.save()
      c.globalAlpha *= 1 - k * k
      for (let q = 0; q < 5; q++) {
        const a = q * 1.2566 + i * 1.45
        const d = 12 + out(k) * (21 + ((i + q * 3) % 18))
        const x = pos.x + d * Math.cos(a),
          y = pos.y + d * Math.sin(a) + 16 * k * k
        if (q % 2) p.spark(x, y, 8 * (1 - k * 0.65), '#fffddd')
        else p.circle(x, y, 5 * (1 - k * 0.68), fruits[kind].color, '#fff6cf', 1.1)
      }
      c.restore()
    }
    if (!pop && v.frame.initial[kind] > 0 && j < 12) {
      const target = u.layout.target[u.targets.indexOf(kind)]
      if (!target) continue
      const k = clamp(t * 1.05, 0, 1)
      const cx = lerp(pos.x, target.x, k) + Math.sin(k * PI) * (i % 2 ? -17 : 17)
      const cy = lerp(pos.y, target.y, k) - 38 * Math.sin(k * PI)
      const size = (21 + 7 * Math.sin(k * PI)) * Math.min(1, (1 - k) * 5)
      p.fruit(kind, cx, cy, size, 0.5 * k)
    }
  }
  if (v.chain > 1 || b.groups > 1 || b.longest >= 4) {
    const strength = clamp(Math.min(progress * 4, (1 - progress) * 4), 0, 1)
    const text =
      v.chain > 1
        ? v.chain + ' 连消！'
        : b.longest === 5
          ? '同色全消！'
          : b.longest === 4
            ? '四连！'
            : '双消！'
    const w = Math.max(100, text.length * 21 + 30)
    c.save()
    c.globalAlpha *= strength
    c.translate(195, u.layout.board.y + 146 - 20 * progress)
    c.rotate(-0.06)
    p.box(-w / 2, -22, w, 44, 22, '#136148', '#fff6be', 3)
    p.txt(text, 0, 0, 22, '#fffac5')
    p.spark(w / 2 + 5, -16, 12, '#ffd34f')
    p.spark(-w / 2 - 4, 12, 9, '#fff6ad')
    c.restore()
  }
}
function round(p, u) {
  const v = visible(u)
  goalPanel(p, u, v)
  tiles(p, u, v)
  controls(p, u, v)
  effects(p, u, v)
}
module.exports = { round, visible }
