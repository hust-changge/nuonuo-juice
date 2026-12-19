'use strict'

const C = {
  ink: '#164d43',
  dark: '#103c36',
  muted: '#617969',
  paper: '#fffdf1',
  cream: '#fff4d6',
  clay: '#99512d',
  gold: '#ffb32b',
  red: '#e6583a',
  green: '#0f8861',
  aqua: '#53cca2'
}
const palettes = {
  green: ['#168258', '#08573f', '#32bd7e', '#11935f', '#74d996', '#fffef4'],
  orange: ['#c84e26', '#983a29', '#ff9b43', '#f06635', '#ffbb68', '#fffdf1'],
  cream: ['#daad65', '#b98445', '#fffef4', '#fff2d0', '#ffffff', C.ink],
  teal: ['#237968', '#125847', '#49bca6', '#249780', '#75d3ba', '#fffef4'],
  quiet: ['#ceddba', '#96b991', '#fbfdeb', '#eff6d9', '#ffffff', C.ink]
}
const PI = Math.PI
function clamp(n, lo, hi) {
  return Math.max(lo, Math.min(hi, n))
}
function lerp(a, b, t) {
  return a + (b - a) * t
}
function out(t) {
  return 1 - (1 - t) * (1 - t) * (1 - t)
}
function back(t) {
  const x = t - 1
  return 1 + 2.3 * x * x * x + 1.3 * x * x
}
function rect(x, y, w, h) {
  return { x, y, w, h }
}
function inside(r, x, y) {
  return x >= r.x && y >= r.y && x <= r.x + r.w && y <= r.y + r.h
}

// 统一使用 390 宽的设计坐标。主交互区在系统胶囊下方、底部手势区上方。
function viewport(wx) {
  let info = {}
  let menu
  try {
    if (wx.getWindowInfo) info = wx.getWindowInfo()
  } catch (_) {}
  if (!info.windowWidth || !info.windowHeight) {
    try {
      info = wx.getSystemInfoSync()
    } catch (_) {}
  }
  try {
    if (wx.getMenuButtonBoundingClientRect) menu = wx.getMenuButtonBoundingClientRect()
  } catch (_) {}
  const w = info.windowWidth || info.screenWidth || 375
  const h = info.windowHeight || info.screenHeight || 667
  const safe = info.safeArea || {}
  const safeTop = Math.max(safe.top || 0, info.statusBarHeight || 0)
  const capsule = menu && menu.bottom > 10 && menu.bottom < h * 0.4 ? menu.bottom : safeTop + 38
  const top = clamp(Math.max(safeTop + 4, capsule + 5), 0, h * 0.32)
  const bottom = (safe.bottom > top && safe.bottom <= h ? safe.bottom : h) - 8
  const left = clamp(safe.left || 0, 0, w * 0.2)
  const right = safe.right > w * 0.7 && safe.right <= w ? safe.right : w
  const inner = Math.max(h * 0.48, bottom - top)
  const scale = Math.min((right - left) / 390, inner / 638)
  const height = Math.min(850, inner / scale)
  const x = (left + right - 390 * scale) / 2
  const y = top + (inner - height * scale) / 2
  const dpr = Math.min(3, Math.max(1, info.pixelRatio || 1), Math.sqrt(3200000 / (w * h)))
  return {
    w,
    h,
    dpr,
    scale,
    x,
    y,
    height,
    left: -x / scale,
    top: -y / scale,
    width: w / scale,
    fullHeight: h / scale,
    point: (px, py) => ({ x: (px - x) / scale, y: (py - y) / scale })
  }
}

function playLayout(h) {
  const flex = h - 638
  const size = 344
  const panelY = 54 + flex * 0.12
  const panelH = 91 + Math.min(17, flex * 0.22)
  const y = 168 + flex * 0.47
  const buttons = h - 64 - flex * 0.08
  const bar = (buttons + y + size + 10) / 2
  return {
    board: rect((390 - size) / 2, y, size, size),
    step: size / 5,
    panelY,
    panelH,
    buttons,
    bar,
    target: [
      { x: 54, y: panelY + panelH * 0.5 },
      { x: 176, y: panelY + panelH * 0.5 }
    ]
  }
}

class Paint {
  constructor(ctx, assets) {
    this.c = ctx
    this.images = assets
    this.buttons = []
    this.pressed = ''
  }
  start(view, pressed) {
    this.v = view
    this.pressed = pressed
    this.buttons.length = 0
    const c = this.c
    c.save()
    c.scale(view.dpr, view.dpr)
    c.translate(view.x, view.y)
    c.scale(view.scale, view.scale)
    c.lineJoin = 'round'
    c.lineCap = 'round'
  }
  end() {
    this.c.restore()
  }
  gradient(y, h, a, b) {
    const g = this.c.createLinearGradient(0, y, 0, y + h)
    g.addColorStop(0, a)
    g.addColorStop(1, b)
    return g
  }
  path(x, y, w, h, r) {
    const c = this.c
    r = Math.min(w / 2, h / 2, r)
    c.beginPath()
    c.moveTo(x + r, y)
    c.lineTo(x + w - r, y)
    c.quadraticCurveTo(x + w, y, x + w, y + r)
    c.lineTo(x + w, y + h - r)
    c.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
    c.lineTo(x + r, y + h)
    c.quadraticCurveTo(x, y + h, x, y + h - r)
    c.lineTo(x, y + r)
    c.quadraticCurveTo(x, y, x + r, y)
    c.closePath()
  }
  box(x, y, w, h, r, color, edge, thickness) {
    if (w <= 0 || h <= 0) return
    const c = this.c
    this.path(x, y, w, h, r)
    if (color) {
      c.fillStyle = color
      c.fill()
    }
    if (edge) {
      c.lineWidth = thickness || 1
      c.strokeStyle = edge
      c.stroke()
    }
  }
  fill(x, y, w, h, color) {
    this.c.fillStyle = color
    this.c.fillRect(x, y, w, h)
  }
  circle(x, y, r, color, stroke, thickness) {
    if (r <= 0) return
    const c = this.c
    c.beginPath()
    c.arc(x, y, r, 0, 2 * PI)
    if (color) {
      c.fillStyle = color
      c.fill()
    }
    if (stroke) {
      c.strokeStyle = stroke
      c.lineWidth = thickness || 1
      c.stroke()
    }
  }
  line(points, color, w) {
    const c = this.c
    c.beginPath()
    c.moveTo(points[0], points[1])
    for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1])
    c.strokeStyle = color
    c.lineWidth = w
    c.stroke()
  }
  txt(label, x, y, size, color, align, width, weight) {
    const c = this.c
    const text = String(label)
    const style = weight === false ? '' : 'bold '
    c.textAlign = align || 'center'
    c.textBaseline = 'middle'
    c.font = style + Math.round(size) + 'px sans-serif'
    if (width) {
      const used = c.measureText(text).width
      if (used > width) c.font = style + Math.max(8, Math.floor((size * width) / used)) + 'px sans-serif'
    }
    c.fillStyle = color || C.ink
    c.fillText(text, x, y + 0.6)
  }
  image(name, x, y, w, h, rotation) {
    if (w <= 0 || h <= 0) return
    const im = this.images[name]
    const c = this.c
    if (im) {
      if (rotation) {
        c.save()
        c.translate(x, y)
        c.rotate(rotation)
        c.drawImage(im, -w / 2, -h / 2, w, h)
        c.restore()
      } else c.drawImage(im, x - w / 2, y - h / 2, w, h)
    } else {
      // 个别资源损坏时仍可辨认水果和目标。
      const id = /^f[0-3]$/.test(name) ? Number(name[1]) : -1
      if (id >= 0) {
        this.circle(x, y, w * 0.39, ['#f15862', '#ff922c', '#9ac340', '#9464cb'][id])
        this.txt('莓橙梨葡'[id], x, y, w * 0.36, C.paper)
      } else if (name === 'title') {
        this.txt('挪挪果汁铺', x, y, w * 0.16, C.ink)
      } else if (name === 'star') this.spark(x, y, w * 0.45, C.gold)
    }
  }
  fruit(f, x, y, size, angle) {
    this.image('f' + f, x, y, size, size, angle)
  }
  spark(x, y, s, color) {
    const c = this.c
    c.beginPath()
    c.moveTo(x, y - s)
    c.quadraticCurveTo(x + s * 0.1, y - s * 0.1, x + s * 0.82, y)
    c.quadraticCurveTo(x + s * 0.1, y + s * 0.1, x, y + s)
    c.quadraticCurveTo(x - s * 0.1, y + s * 0.1, x - s * 0.82, y)
    c.quadraticCurveTo(x - s * 0.1, y - s * 0.1, x, y - s)
    c.fillStyle = color
    c.fill()
  }
  track(x, y, w, h, value, color, bg) {
    this.box(x, y, w, h, h / 2, bg || '#ebe6ca')
    if (value > 0) this.box(x, y, Math.max(h, w * Math.min(1, value)), h, h / 2, color)
  }
  hit(id, x, y, w, h) {
    this.buttons.push({ id, x, y, w, h })
  }
  pick(x, y) {
    for (let i = this.buttons.length - 1; i >= 0; i--)
      if (inside(this.buttons[i], x, y)) return this.buttons[i].id
    return ''
  }
  icon(name, x, y, size, color) {
    const c = this.c
    c.save()
    c.translate(x, y)
    c.scale(size / 24, size / 24)
    const l = (pts, w) => this.line(pts, color, w || 2.6)
    const o = (u, v, r) => this.circle(u, v, r, null, color, 2.3)
    const dot = (u, v, r) => this.circle(u, v, r, color)
    if (name === 'back') l([4, -8, -4, 0, 4, 8], 3.5)
    if (name === 'next') l([-3, -7, 4, 0, -3, 7], 3.3)
    if (name === 'close') {
      l([-6, -6, 6, 6], 3.1)
      l([-6, 6, 6, -6], 3.1)
    }
    if (name === 'check') l([-8, 0, -2, 6, 8, -6], 3.1)
    if (name === 'play') {
      c.fillStyle = color
      c.beginPath()
      c.moveTo(-6, -9)
      c.lineTo(9, 0)
      c.lineTo(-6, 9)
      c.fill()
    }
    if (name === 'home') {
      l([-10, -1, 0, -10, 10, -1])
      l([-7, -2, -7, 9, -2, 9, -2, 3, 2, 3, 2, 9, 7, 9, 7, -2])
    }
    if (name === 'help') {
      o(0, 0, 10)
      c.beginPath()
      c.moveTo(-3, -3)
      c.bezierCurveTo(-3, -8, 5, -7, 3, -2)
      c.bezierCurveTo(2, 0, 0, -1, 0, 2)
      c.lineWidth = 2.4
      c.strokeStyle = color
      c.stroke()
      dot(0, 5.6, 1.25)
    }
    if (name === 'gear') {
      for (let i = 0; i < 8; i++) {
        l([0, -7, 0, -10], 3.7)
        c.rotate(PI / 4)
      }
      o(0, 0, 7.7)
      o(0, 0, 2.2)
    }
    if (name === 'hint') {
      c.beginPath()
      c.arc(0, -3, 7.5, PI * 0.75, PI * 2.25)
      c.lineTo(4, 5)
      c.lineTo(-4, 5)
      c.closePath()
      c.lineWidth = 2.3
      c.strokeStyle = color
      c.stroke()
      l([-2.5, 9, 2.5, 9], 2.5)
      l([-2, -2, 0, 0, 2, -2], 1.8)
    }
    if (name === 'reset') {
      c.beginPath()
      c.arc(0, 0, 8.5, -2.95, 2.28)
      c.lineWidth = 2.6
      c.strokeStyle = color
      c.stroke()
      l([-9, -9, -9, -1, -2, -2])
    }
    if (name === 'lock') {
      c.beginPath()
      c.arc(0, -3.5, 5, PI, 2 * PI)
      c.lineTo(5, 0)
      c.lineTo(-5, 0)
      c.closePath()
      c.lineWidth = 2.5
      c.strokeStyle = color
      c.stroke()
      this.box(-8, -2, 16, 12, 3, color)
      this.circle(0, 3, 1.6, '#fff3d9')
      this.line([0, 3, 0, 6], '#fff3d9', 1.5)
    }
    if (name === 'orders') {
      this.box(-8, -9, 16, 19, 3, null, color, 2)
      this.box(-4, -11, 8, 5, 1.6, color)
      l([-4, -1, -1, 2, 5, -3], 2.2)
      l([-4, 6, 4, 6], 2)
    }
    if (name === 'calendar') {
      this.box(-10, -8, 20, 18, 4, null, color, 2.3)
      l([-5, -11, -5, -6])
      l([5, -11, 5, -6])
      l([-9, -3, 9, -3], 2)
      l([-4, 3, -1, 6, 5, 0], 2.4)
    }
    if (name === 'cup') {
      l([-8, -4, -6, 10, 6, 10, 8, -4, -8, -4], 2)
      l([-10, -4, 10, -4])
      l([-1, -5, 3, -11, 8, -11], 2.4)
      l([-6, 1, 5, 1], 1.8)
    }
    c.restore()
  }
  panel(x, y, w, h, r) {
    this.box(x, y + 6, w, h, r, 'rgba(95,49,20,.14)')
    this.box(x, y + 3, w, h, r, '#edbd70', '#bf8749', 1.6)
    this.box(x, y, w, h, r, C.paper, '#e4b872', 1.8)
  }
  base(id, x, y, w, h, palette, radius) {
    const a = palettes[palette || 'cream']
    const press = id && this.pressed === id ? 3 : 0
    const r = radius || h * 0.47
    if (id) this.hit(id, x, y - 1, w, h + 5)
    this.box(x, y + 4, w, h, r, a[1], a[1], 2)
    this.box(x, y + press, w, h, r, this.gradient(y, h, a[2], a[3]), a[0], 2)
    this.box(x + 3, y + press + 2.5, w - 6, h - 6, r - 2, null, a[4], 1.6)
    return y + h / 2 + press
  }
  button(id, x, y, w, h, label, palette, icon, font, radius) {
    const cy = this.base(id, x, y, w, h, palette, radius)
    const a = palettes[palette || 'cream']
    const fs = font || 17
    const s = icon ? fs * 1.18 : 0
    const cx = x + w / 2
    const span = Math.min(label.length * fs, w - s - 19)
    if (icon) this.icon(icon, cx - (span + 6) / 2, cy, s, a[5])
    this.txt(label, cx + (icon ? (s + 6) / 2 : 0), cy, fs, a[5], 'center', w - s - 14)
  }
  round(id, x, y, icon) {
    const cy = this.base(id, x - 21, y - 21, 42, 42, 'cream', 21)
    this.icon(icon, x, cy, 24, C.ink)
  }
}
module.exports = { Paint, viewport, playLayout, C, PI, inside, clamp, lerp, out, back }
