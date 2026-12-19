'use strict'

const E = require('./engine')
const { levels, recipes } = require('./levels')
const { C, PI, clamp, back } = require('./paint')

function cloud(p, x, y, s) {
  const ink = 'rgba(255,255,238,.84)'
  const c = p.c
  c.save()
  c.translate(x, y)
  c.scale(s, s)
  c.beginPath()
  c.moveTo(-65, 5)
  c.bezierCurveTo(-65, -7, -55, -16, -40, -14)
  c.bezierCurveTo(-39, -37, 0, -47, 12, -20)
  c.bezierCurveTo(29, -25, 45, -18, 43, -6)
  c.bezierCurveTo(66, -10, 69, 4, 64, 6)
  c.quadraticCurveTo(5, 11, -65, 5)
  c.fillStyle = ink
  c.fill()
  c.restore()
}

function background(p, home, t) {
  const v = p.v,
    h = v.height,
    c = p.c
  const split = home ? h * 0.615 : 135 + (h - 638) * 0.13
  const L = v.left - 2,
    T = v.top - 2,
    W = v.width + 4
  p.fill(L, T, W, v.fullHeight + 4, p.gradient(T, split - T, '#82dddb', '#e4f9d5'))
  // 不在刘海和胶囊附近放文字。宽屏两侧自动延伸天空和格子桌布。
  if (home) {
    c.save()
    c.translate(195, h * 0.37)
    c.fillStyle = 'rgba(255,255,226,.17)'
    for (let i = 0; i < 16; i++) {
      c.rotate(PI / 8)
      c.beginPath()
      c.moveTo(0, 0)
      c.lineTo(-42, -590)
      c.lineTo(42, -590)
      c.fill()
    }
    c.restore()
  }
  const sy = home ? 110 : 40
  cloud(p, 14 + 8 * Math.sin(t / 4700), sy, 1.16)
  cloud(p, 349 + 6 * Math.cos(t / 4900), sy - 27, 0.81)
  cloud(p, 273 + 7 * Math.sin(t / 4500), sy - 86, 0.55)
  if (home) {
    cloud(p, 34, sy + 128, 0.94)
    cloud(p, 365, sy + 103, 1.04)
  }
  const gw = Math.max(440, Math.min(580, W))
  for (let x = 195; x + gw / 2 > L; x -= gw) p.image('garden', x, split - gw * 0.227, gw, (gw * 225) / 440)
  for (let x = 195 + gw; x - gw / 2 < L + W; x += gw)
    p.image('garden', x, split - gw * 0.227, gw, (gw * 225) / 440)
  const H = T + v.fullHeight + 5 - split
  p.fill(L, split, W, H, '#fff1c8')
  // 以 390 宽舞台为中心对齐方格，平板上也不会被挤扁。
  const unit = home ? 21 : 18
  for (let x = 195 - Math.ceil(W / 4 / unit) * unit * 2; x < L + W; x += 2 * unit)
    p.fill(x, split, unit, H, 'rgba(244,154,62,.095)')
  for (let y = split; y < split + H; y += 2 * unit) p.fill(L, y, W, unit, 'rgba(244,154,62,.095)')
  p.fill(L, split - 8, W, 13, '#c2713c')
  p.fill(L, split - 10, W, 11, '#f3ab55')
  p.fill(L, split - 10, W, 3, '#ffda85')
  p.fill(L, split + 5, W, 5, 'rgba(152,82,27,.09)')
}

function stars(p, x, y, size, count, t) {
  for (let i = 0; i < 3; i++) {
    const cx = x + (i - 1) * size * 1.06
    const cy = y + (i === 1 ? -size * 0.11 : 0)
    const scale = t == null ? 1 : back(clamp((t - i * 100) / 245, 0, 1))
    if (i >= count) {
      p.c.save()
      p.c.globalAlpha *= 0.26
      p.image('star', cx, cy, size * 0.86, size * 0.86)
      p.c.restore()
    } else if (scale > 0) p.image('star', cx, cy, size * scale, size * scale, (i - 1) * 0.14)
  }
}
function heading(p, title, subtitle, right) {
  p.round('home', 38, 25, 'back')
  p.txt(title, 195, 25, 26, C.ink)
  if (right) p.round(right, 352, 25, right === 'help' ? 'help' : 'gear')
  if (subtitle) {
    p.box(66, 60, 258, 33, 17, '#fff9dc', '#d69d56', 1.6)
    p.txt(subtitle, 195, 76, 15, '#79502d')
  }
}
function home(p, u) {
  const h = p.v.height,
    stats = u.profile.summary(),
    flex = h - 638
  const t = u.now
  const idx = u.profile.mainIndex()
  const saved = u.profile.data.pending[idx]
  const complete = stats.done === levels.length
  const by = h * 0.69
  p.round('prefs', 38, 24, 'gear')
  p.round('help', 352, 24, 'help')
  p.box(88, 6, 214, 36, 18, 'rgba(255,255,234,.88)', '#56b59b', 1.6)
  p.icon('orders', 111, 24, 19, C.green)
  p.txt(stats.done + ' / 15', 151, 24, 17, C.ink)
  p.line([195, 15, 195, 33], '#d0d9ac', 1.4)
  p.image('star', 218, 24, 24, 24)
  p.txt(stats.stars + ' / 45', 260, 24, 17, C.ink)
  const ty = 103 + flex * 0.16
  const bounce = 2.2 * Math.sin(t / 600)
  const intro = back(clamp(u.age / 460, 0, 1))
  const zoom = 0.93 + 0.07 * intro
  p.image('title', 195, ty + bounce, 355 * zoom, 110.54 * zoom)
  const shTop = ty + 53
  const shBottom = by - 14
  const sh = Math.min(312, shBottom - shTop)
  p.image('shop', 195, (shBottom + shTop) / 2, (sh * 432) / 340, sh)
  for (let i = 0; i < 6; i++) {
    const pos = [
      [24, ty + 65],
      [348, ty - 45],
      [50, ty - 44],
      [373, ty + 175],
      [332, ty + 93],
      [100, ty + 76]
    ][i]
    p.spark(
      pos[0],
      pos[1],
      ((i % 3) + 6) * (1 + 0.3 * Math.sin(t / 230 + i * 1.9)),
      i % 3 ? '#fffad7' : '#ffe36a'
    )
  }
  const label = saved
    ? '继续第 ' + (idx + 1) + ' 单'
    : complete
      ? '挑选订单'
      : stats.done
        ? '接第 ' + (idx + 1) + ' 单'
        : '开始营业'
  const cy = p.base('start', 49, by, 292, 62, 'green', 31)
  p.txt(label, 187, cy, 27, '#fffdf0')
  p.icon('next', 294, cy, 21, '#fff7cd')
  p.line([73, cy - 16, 83, cy - 20, 95, cy - 20], 'rgba(255,255,230,.65)', 3.6)
  const y = by + 79 + flex * 0.16
  const buttons = [
    ['levels', '选关', 'orders', '#289872'],
    ['daily', '今日特调', 'calendar', '#f36d39'],
    ['collection', '图鉴', 'cup', '#9059b8']
  ]
  for (let i = 0; i < 3; i++) {
    const [id, text, icon, color] = buttons[i]
    const cx = 80 + 115 * i
    const yy = p.base(id, cx - 50, y, 100, 83, 'cream', 21)
    if (i === 2) p.image('drink4', cx, yy - 12, 34, 39, -0.14)
    else {
      p.circle(cx, yy - 12, 18.5, color)
      p.icon(icon, cx, yy - 12, 23, C.paper)
    }
    p.txt(text, cx, yy + 19, 16, C.ink)
    if (i === 1 && u.profile.data.daily.best) {
      p.circle(cx + 22, yy - 26, 10, C.green, C.paper, 2)
      p.icon('check', cx + 22, yy - 26, 12, C.paper)
    }
    if (i === 2 && stats.done >= 3) {
      p.box(cx + 16, yy - 33, 30, 17, 9, '#ffe281')
      p.txt(Math.floor(stats.done / 3) + '/5', cx + 31, yy - 24, 11, '#7e4923')
    }
  }
}

function orders(p, u) {
  const h = p.v.height,
    current = u.profile.unlocked(),
    summary = u.profile.summary()
  heading(
    p,
    '订单簿',
    '已完成 ' + summary.done + ' / 15 单     ·     ' + summary.stars + ' / 45 星',
    'help'
  )
  const area = h - 155,
    row = area / 5,
    bh = Math.min(row - 12, 114)
  for (let i = 0; i < levels.length; i++) {
    const x = 28 + (i % 3) * 115,
      cy = 109 + (Math.floor(i / 3) + 0.5) * row
    const prev = u.profile.data.best[i],
      fresh = !prev && i === current
    const y = cy - bh / 2
    const locked = i > current
    const id = 'order' + i
    const press = p.pressed === id ? 3 : 0
    const yc = cy + press
    if (locked) {
      p.hit(id, x, y, 104, bh + 4)
      p.box(x, y + 3, 104, bh, 18, '#d3b580')
      p.box(x, y + press, 104, bh, 18, '#f5e7c2', '#d9b974', 1.5)
      p.icon('lock', x + 52, yc - 11, 24, '#aa8556')
      p.txt('第 ' + (i + 1) + ' 单', x + 52, yc + 15, 15, '#886641')
    } else {
      p.base(id, x, y, 104, bh, fresh ? 'green' : 'cream', 18)
      const n = levels[i]
      const saved = u.profile.data.pending[i]
      p.txt('第 ' + (i + 1) + ' 单', x + 52, yc - bh * 0.26, 17, fresh ? C.paper : C.ink)
      p.txt(n.name, x + 52, yc, 13, fresh ? '#e0ffbd' : '#876235')
      if (saved || fresh)
        p.txt(saved ? '继续' : '接单', x + 52, yc + bh * 0.263, 14, fresh ? '#fff5b1' : C.green)
      else stars(p, x + 52, yc + bh * 0.275, Math.min(21, bh * 0.23), E.rating(n, prev))
    }
  }
  p.txt(
    summary.done === 15 ? '全部出杯！重玩可以刷新最少步数' : '每完成 3 单，收录一杯新果汁',
    195,
    h - 20,
    15,
    '#845028'
  )
}

function collection(p, u) {
  const h = p.v.height,
    count = Math.floor(u.profile.summary().done / 3)
  heading(p, '果汁图鉴', '已收录 ' + count + ' / 5 款特调')
  const row = (h - 147) / 3
  for (let i = 0; i < 5; i++) {
    const x = i === 4 ? 195 : i % 2 ? 281 : 109
    const y = 111 + (Math.floor(i / 2) + 0.5) * row
    const w = i === 4 ? 330 : 158
    const height = row - 15
    const open = i < count
    const id = 'drink' + i
    const press = p.pressed === id ? 3 : 0
    const cy = y + press
    p.hit(id, x - w / 2, y - height / 2, w, height + 5)
    p.panel(x - w / 2, cy - height / 2, w, height, 22)
    const size = Math.min(126, height * 0.62)
    const cx = i === 4 ? x - 82 : x
    const top = i === 4 ? cy : cy - height * 0.12
    p.circle(
      cx,
      top,
      size * 0.47,
      open ? ['#ffe1d3', '#ede1fb', '#e0f5d1', '#ffe4e5', '#ffedb7'][i] : '#efeada'
    )
    if (!open) {
      p.c.save()
      p.c.globalAlpha *= 0.22
    }
    p.image(id, cx, top, size * 0.9, size, open ? 0.055 * Math.sin(u.now / 510 + i) : 0)
    if (!open) {
      p.c.restore()
      p.icon('lock', cx, top, 32, '#866b4b')
    } else {
      p.spark(cx - size * 0.39, top + 5, 10, '#fff')
      p.spark(cx + size * 0.42, top - 22, 9, '#ffc850')
    }
    const tx = i === 4 ? x + 61 : x,
      ty = i === 4 ? cy - 17 : cy + height * 0.255
    p.txt(recipes[i].name, tx, ty, 18, open ? C.ink : '#91744e')
    p.txt(
      open ? '查看果汁' : '完成第 ' + (i + 1) * 3 + ' 单解锁',
      tx,
      ty + 22,
      13,
      open ? C.green : '#966136'
    )
  }
  p.txt(count === 5 ? '五款果汁都收齐了！' : '每三单解锁一款新配方', 195, h - 17, 15, '#845028')
}
module.exports = { background, home, orders, collection, stars }
