'use strict'

const { C, PI, clamp, back, out } = require('./paint')
const { levels, fruits, recipes } = require('./levels')
const E = require('./engine')
const { stars } = require('./screens')

function frame(p, u, height, title, close) {
  const y = Math.round((p.v.height - height) / 2)
  p.panel(23, y, 344, height, 28)
  p.box(34, y + 10, 322, 63, 20, '#f8efc9')
  p.txt(title, 195, y + 42, 24, C.ink)
  if (close) p.round(close, 329, y + 40, 'close')
  return y
}
function prefs(p, u) {
  const y = frame(p, u, 432, '设置', 'close')
  const options = [
    ['sound', '游戏音效', '滑动、连消和出杯提示'],
    ['music', '背景音乐', '果汁铺的轻音乐'],
    ['vibration', '轻震反馈', '四连或连消时轻震'],
    ['autoHint', '自动提示', '停留 8 秒后提示方向']
  ]
  options.forEach(([key, title, sub], i) => {
    const cy = y + 112 + i * 67
    const on = u.profile.data.prefs[key]
    p.hit('pref-' + key, 46, cy - 28, 298, 60)
    p.txt(title, 57, cy - 8, 18, C.ink, 'left')
    p.txt(sub, 57, cy + 14, 13, '#766044', 'left', 212, false)
    p.box(276, cy - 16, 59, 32, 16, on ? '#24a56b' : '#a6ae9f')
    p.circle(on ? 319 : 292, cy, 12.5, '#fffdf0')
    p.txt(on ? '开' : '关', on ? 291 : 320, cy, 12, '#fffdf4')
    if (i < 3) p.line([55, cy + 34, 335, cy + 34], '#f0e5c2', 1.2)
  })
  p.button('close', 55, y + 354, 280, 51, u.page === 'round' ? '继续游戏' : '完成', 'green', null, 20)
}
function help(p, u) {
  const y = frame(p, u, 520, '怎么玩', 'close')
  const items = [
    ['滑动一排', '横滑移整行，竖滑移整列。', '每次一格，滑出边界会绕回来。'],
    ['三个就能消', '横向或竖向连成三个相同水果。', '没有消除不扣步，连消不多扣步。'],
    ['四连和五连', '四连清整行或整列。', '五连收走全部同种水果。'],
    ['完成果汁订单', '步数用完前，集齐上方两种水果。', '用的步数越少，星星越多。']
  ]
  items.forEach((item, i) => {
    const cy = y + 122 + i * 88
    p.circle(68, cy, 27, ['#ffe5da', '#ffebba', '#e3efc4', '#f1dffe'][i])
    p.fruit(i, 68, cy, 48)
    p.txt(item[0], 107, cy - 22, 18, C.ink, 'left')
    p.txt(item[1], 107, cy + 2, 14, '#68543d', 'left', 239, false)
    p.txt(item[2], 107, cy + 23, 14, '#68543d', 'left', 239, false)
    if (i < 3) p.line([50, cy + 44, 340, cy + 44], '#eee2bb', 1.1)
  })
  p.button('close', 55, y + 442, 280, 52, '知道了', 'green', 'check', 20)
}
function restart(p, u) {
  const y = frame(p, u, 310, '重新做这一单？', 'close')
  p.txt('本局进度会清空，已获得的星星会保留。', 195, y + 111, 15, '#714b2d', 'center', 303)
  p.button('again', 55, y + 150, 280, 50, '重新开始', 'orange', 'reset', 19)
  p.button('close', 55, y + 219, 280, 50, '继续游戏', 'cream', null, 18)
}
function recipe(p, u) {
  const n = u.recipe
  const y = frame(p, u, 451, recipes[n].name, 'close')
  p.circle(195, y + 194, 93, '#fff1c9')
  p.image('drink' + n, 195, y + 190 + Math.sin(u.now / 370) * 3, 158, 179)
  p.spark(105, y + 150, 13, '#ffd75e')
  p.spark(272, y + 246, 10, '#fbbb33')
  p.txt(recipes[n].text, 195, y + 314, 17, C.ink)
  p.button('close', 55, y + 367, 280, 51, '收好', 'green', 'check', 19)
}
function confetti(p, t) {
  if (t > 2100) return
  const c = p.c,
    h = p.v.height
  c.save()
  c.globalAlpha *= clamp((2100 - t) / 500, 0, 1)
  for (let i = 0; i < 44; i++) {
    const dir = i % 2 ? -1 : 1
    const k = (t - (i % 8) * 25) / 1000
    if (k < 0) continue
    const x = 195 + dir * (100 + k * (50 + ((i * 23) % 132))) + Math.sin(i * 81 + k * 5) * 70
    const y = h * 0.33 - k * (310 + ((i * 67) % 290)) + k * k * 500
    const color = ['#ff865a', '#ffe15a', '#f6f4c7', '#84eab0', '#be93ff'][i % 5]
    c.save()
    c.translate(x, y)
    c.rotate(k * 6 + i)
    p.box(-4, -2, 8, 5, 1, color)
    c.restore()
  }
  c.restore()
}
function win(p, u) {
  const last = !u.daily && u.index === levels.length - 1
  const unlock = !u.daily && u.result.first && (u.index + 1) % 3 === 0
  const y = frame(p, u, 508, last ? '全部订单完成！' : u.daily ? '今日特调完成！' : '果汁做好啦！')
  const used = u.state.path.length
  const l = levels[u.index],
    best = u.daily ? u.profile.data.daily.best : u.profile.data.best[u.index]
  const rank = E.rating(l, used)
  const intro = clamp(u.modalAge / 440, 0, 1)
  const recipeIndex = Math.floor(u.index / 3)
  const drink = unlock
    ? recipeIndex
    : { '01': 4, '02': 0, '03': 1, 12: 5, 13: 6, 23: 2 }[u.targets.join('')]
  const h = 121 * back(intro)
  p.circle(195, y + 181, 63, '#fff1c4')
  // 从杯底向上出杯，随后飘起气泡。
  const c = p.c
  if (h > 0) {
    c.save()
    p.path(115, y + 248 - 141 * out(intro), 160, 147, 4)
    c.clip()
    p.image('drink' + drink, 195, y + 182, h * 0.88, h, 0.065 * Math.sin(u.modalAge / 280))
    c.restore()
  }
  for (let i = 0; i < 6; i++) {
    const k = ((u.modalAge + i * 143) % 1500) / 1500
    const x = 195 + (i % 2 ? 1 : -1) * (73 + Math.sin(k * 3 + i) * 8)
    p.spark(x, y + 232 - k * 111, (6 + (i % 4)) * Math.sin(PI * k), '#fbbc40')
  }
  stars(p, 195, y + 102, 48, rank, u.modalAge)
  p.txt(
    unlock ? '新配方  ·  ' + recipes[recipeIndex].name : l.name,
    195,
    y + 266,
    21,
    unlock ? C.red : C.ink
  )
  const stats = '用了 ' + used + ' 步   ·   最多 ' + u.state.combo + ' 连消'
  p.txt(stats, 195, y + 297, 16, '#745332')
  p.box(87, y + 319, 216, 33, 16, '#f6efcf')
  const text =
    u.result.newBest && u.result.prevBest
      ? '新纪录！比上次少 ' + (u.result.prevBest - used) + ' 步'
      : last
        ? '共获得 ' + u.profile.summary().stars + ' / 45 星'
        : '最佳 ' + best + ' 步   ·   三星目标 ' + l.par + ' 步'
  p.txt(text, 195, y + 335, 14, C.ink)
  p.button(
    'next',
    49,
    y + 371,
    292,
    54,
    u.daily ? '回到店铺' : last ? '查看果汁图鉴' : '接下一单',
    'green',
    'next',
    21
  )
  p.button('again', 49, y + 441, 139, 43, '再玩一次', 'cream', 'reset', 16)
  p.button('levels', 201, y + 441, 140, 43, u.daily ? '普通闯关' : '回到选关', 'cream', 'orders', 16)
  confetti(p, u.modalAge)
}
function lose(p, u) {
  const available = u.canReward()
  const busy = u.video.busy()
  const y = frame(p, u, 418, E.remaining(u.state) <= 6 ? '还差一点点' : '步数用完啦')
  p.image('cat', 195, y + 135, 113, 100)
  p.fill(99, y + 171, 192, 18, C.paper)
  p.line([124, y + 170, 266, y + 170], '#e2be79', 3)
  const missing = []
  u.state.need.forEach((amount, i) => {
    if (amount > 0) missing.push(amount + ' 个' + fruits[i].name)
  })
  p.txt('还差 ' + missing.join('、'), 195, y + 201, 18, C.ink, 'center', 304)
  if (available || busy) {
    p.button('reward', 48, y + 239, 294, 51, busy ? '正在播放…' : '看完视频 +3 步', 'orange', 'play', 19)
    p.button('again', 48, y + 307, 294, 48, '免费重玩', 'green', 'reset', 19)
  } else {
    const note = u.state.bonus ? '本局已经续过一次了' : '换个方向，试试一次消掉两组'
    p.txt(note, 195, y + 245, 15, '#80643d')
    p.button('again', 48, y + 292, 294, 54, '免费重玩', 'green', 'reset', 20)
  }
  p.hit('home', 102, y + 362, 186, 47)
  p.txt('回到店铺', 195, y + 384, 16, '#805636')
}

const renderers = { prefs, help, restart, recipe, win, lose }
function modal(p, u) {
  p.buttons.length = 0
  const c = p.c,
    v = p.v
  p.fill(v.left - 1, v.top - 1, v.width + 2, v.fullHeight + 2, 'rgba(14,51,45,.61)')
  const factor = 0.96 + 0.04 * back(clamp(u.modalAge / 190, 0, 1))
  c.save()
  c.translate(195, v.height / 2)
  c.scale(factor, factor)
  c.translate(-195, -v.height / 2)
  renderers[u.modal](p, u)
  c.restore()
}
function toast(p, u) {
  const a = u.toastUntil - u.now
  if (a <= 0) return
  const w = clamp(u.toastText.length * 16 + 38, 142, 365)
  const y = u.modal ? Math.max(12, (p.v.height - 542) / 2 - 25) : p.v.height - 111
  p.c.save()
  p.c.globalAlpha *= Math.min(1, a / 170)
  p.box(195 - w / 2, y, w, 43, 22, 'rgba(20,61,48,.96)')
  p.txt(u.toastText, 195, y + 21, 15, '#fffeeb', 'center', w - 17)
  p.c.restore()
}
module.exports = { modal, toast }
