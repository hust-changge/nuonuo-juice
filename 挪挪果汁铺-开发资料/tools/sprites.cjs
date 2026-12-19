'use strict'
// 原创矢量游戏美术源。只在修改素材时用 Node + sharp 离线导出。
// 所有 png 已随工程提供，微信开发者工具无需运行这段代码。
const path = require('path')
const fs = require('fs')
const sharp = require('sharp')
const glyphs = require('./glyphs.json')
const out = path.resolve(__dirname, '../../挪挪果汁铺/images')
const press = path.resolve(__dirname, '../发布素材')
fs.mkdirSync(out, { recursive: true })
fs.mkdirSync(press, { recursive: true })
const outline = '#255849'
const face = '#492838'
const sunny = '#fff5d4'
function tag(type, a, b = '') {
  return '<' + type + ' ' + a + '>' + b + '</' + type + '>'
}
function g(t, s) {
  return tag('g', 'transform="' + t + '"', s)
}
function place(x, y, z, s, r = 0) {
  return g(`translate(${x} ${y}) rotate(${r}) scale(${z})`, s)
}
function paint(fill, stroke = 'none', w = 0) {
  return `fill="${fill}" stroke="${stroke}" stroke-width="${w}"`
}
function p(d, ...args) {
  return `<path d="${d}" ${paint(...args)}/>`
}
function line(d, color, w) {
  return p(d, 'none', color, w)
}
function c(x, y, r, ...args) {
  return `<circle cx="${x}" cy="${y}" r="${r}" ${paint(...args)}/>`
}
function e(x, y, w, h, ...args) {
  return `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" ${paint(...args)}/>`
}
function rect(x, y, w, h, r, ...args) {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" ${paint(...args)}/>`
}
function mix(list) {
  return list.map((s, i) => `<stop offset="${i / (list.length - 1)}" stop-color="${s}"/>`).join('')
}
function grad(id, ...colors) {
  return `<linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1">${mix(colors)}</linearGradient>`
}
function shine(id, ...colors) {
  return `<radialGradient id="${id}" cx=".35" cy=".2" r=".85">${mix(colors)}</radialGradient>`
}
const ref = (id) => 'url(#' + id + ')'
const defs = [
  grad('leaf', '#b0e753', '#55b448', '#168453'),
  grad('hat', '#9ee86b', '#53c46d', '#198861'),
  shine('red', '#ff9691', '#ff5262', '#f63246', '#d52643'),
  shine('orange', '#ffdd57', '#ffac21', '#ff7715'),
  shine('green', '#f3ff94', '#c6eb4a', '#96d338', '#6fb638'),
  shine('purple', '#d1adff', '#ab78ed', '#7644bc'),
  grad('cream', '#fffefa', '#fff5d8', '#ffdca8'),
  grad('ginger', '#ffc25b', '#f48d31'),
  grad('canopy', '#ffb064', '#ff6a42', '#ed4841'),
  grad('vanilla', '#fffefa', '#fff3b9', '#ffd58a'),
  grad('wood', '#ffc475', '#e99343'),
  grad('teal', '#41c191', '#108368'),
  grad('logoPine', '#22895f', '#0f674f'),
  grad('logoRed', '#ff7431', '#e74230'),
  grad('gold', '#fff477', '#ffbc28', '#ff9222'),
  grad('hill', '#cdf587', '#80d992'),
  grad('hill2', '#98dd80', '#54ba8c'),
  grad('glass', '#eafffe', '#fffdf8', '#95e2d9')
].join('')
function svg(w, h, s, z = 2) {
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.round(w * z)}" height="${Math.round(h * z)}" viewBox="0 0 ${w} ${h}" stroke-linecap="round" stroke-linejoin="round"><defs>${defs}</defs>${s}</svg>`
  )
}
const tasks = []
function asset(file, w, h, s, z = 2, folder = out) {
  tasks.push(
    sharp(svg(w, h, s, z))
      .png({ palette: true, colours: 240, effort: 8, dither: 0.18 })
      .toFile(path.join(folder, file + '.png'))
  )
}
const starlet = p('M0-11 Q2-2 9 0 Q2 2 0 11 Q-2 2-9 0 Q-2-2 0-11', '#fffadb')
const leaf =
  p('M0 0Q4-20 30-17Q25 5 0 0', ref('leaf'), '#25683f', 2.8) + line('M4-2Q11-6 20-12', '#caf368', 2.1)
const stem = line('M48 25Q50 11 41 6', '#425a32', 4.2) + place(48, 21, 1, leaf, 1)
function cute(open = false) {
  let a = ''
  for (const x of [34, 66]) {
    a += e(x, 56, 4.2, 6.1, face) + c(x - 1.2, 53.7, 1.35, '#fffdf7')
    a += e(x < 50 ? 24 : 76, 63, 5.6, 3.3, open ? '#ff8d7a' : '#fb7981')
  }
  return (
    a +
    (open
      ? p('M43 60Q50 62 57 60Q55 74 46 67Q43 64 43 60', face) +
        p('M46 65Q49 62 54 65Q50 70 46 65', '#ff9992')
      : line('M44 60Q49 67 56 60', face, 3.1))
  )
}
const fruit = []
fruit.push(
  p(
    'M50 92C35 92 6 61 7.5 39C8.5 19 27 14 50 21C72 15 91 21 92 39C94 61 65 92 50 92Z',
    ref('red'),
    '#ac2635',
    3.5
  ) +
    p('M15 48Q21 72 47 85Q68 86 85 50Q68 95 48 90Q27 82 15 48', '#ed2c42') +
    p(
      'M46 20Q37 10 26 10L32 18Q22 17 16 26Q34 31 42 26Q40 33 48 39Q57 35 58 26Q67 32 83 26Q78 17 65 17L72 8Q58 7 50 18L48 7Q46 4 42 7Z',
      ref('leaf'),
      '#28603b',
      3.3
    ) +
    line('M29 22l11-1M49 30l1-6M60 20l7 1', '#ccea55', 2.5) +
    line('M17 44Q18 37 25 34', '#ffd1bc', 5) +
    line(
      'M36 38l1 3M64 37l-1 3M79 41l-1 3M30 71l2 1M43 77l1 2M58 76l1-2M68 71l1-1M50 47v1',
      '#ffde86',
      3.1
    ) +
    cute()
)
fruit.push(
  p(
    'M49 20C74 14 92 30 92 54C92 80 72 93 49 93C23 93 8 76 8 54C8 32 25 16 49 20Z',
    ref('orange'),
    '#bc531d',
    3.5
  ) +
    line('M36 26Q43 33 56 26', '#e7791e', 3) +
    stem +
    line('M18 44Q20 36 29 32', '#ffeda2', 6) +
    c(35, 30, 2.3, '#fff2a8') +
    line('M69 79h.8M79 70h.8M62 84h.8M78 77h.8M30 81h.8', '#ec6d07', 3.7) +
    cute(true)
)
fruit.push(
  p(
    'M50 16C65 16 65 29 71 37C80 49 91 54 90 69C88 89 65 95 49 93C26 94 8 84 10 66C10 52 24 46 30 36C36 25 35 16 50 16Z',
    ref('green'),
    '#427b2c',
    3.7
  ) +
    place(6, -1, 0.9, stem) +
    line('M30 44Q35 40 39 31', '#ffffcc', 6) +
    c(26, 48, 2.5, '#f8ffcb') +
    line('M32 81h.5M40 84h.2M70 78l1-1M63 35l1 2', '#83b21b', 3.6) +
    place(0, 4, 1, cute())
)
const grapeFruit = [
  [50, 78, 15],
  [32, 63, 16],
  [67, 62, 16],
  [27, 38, 17],
  [73, 38, 17],
  [50, 34, 18],
  [49, 58, 19]
]
let grapes = stem
for (const [x, y, r] of grapeFruit) grapes += c(x, y, r, ref('purple'), '#5d3592', 3.2)
for (const [x, y] of [
  [19, 34],
  [43, 29],
  [72, 31],
  [43, 82]
])
  grapes += line(`M${x} ${y}q1-4 6-5`, '#f2d8ff', 3.7)
fruit.push(grapes + e(48, 57, 26, 11, '#ac75ec') + cute(true))
fruit.forEach((s, i) => asset('f' + i, 100, 100, s, 2.2))

// 金星和轮廓之间留一圈奶油色高光。
const star =
  p(
    'M25 5Q28 0 31 6L36 15L46 17Q52 18 48 23L40 31L42 42Q43 48 37 46L25 40L14 46Q8 49 9 42L11 31L3 23Q-1 17 5 17L15 15Z',
    ref('gold'),
    '#c07520',
    2.5
  ) +
  line('M13 20L19 19L24 10', '#fff9b4', 3) +
  p('M13 39L23 34Q25 33 28 34L38 39L37 43L25 37L13 43Z', '#ffad22')
asset('star', 50, 50, star, 3)

// 双层轮廓的手工排版店招
function lettering() {
  const transforms = [
    [54, 70, -9, 1],
    [138, 59, -3, 1.01],
    [225, 58, 2, 0.97],
    [304, 61, 4, 0.93],
    [382, 69, 8, 0.93]
  ]
  let s = ''
  for (const [dy, color, w] of [
    [9, '#184f45', 240],
    [4, '#184f45', 235],
    [3, '#ffe2a0', 205],
    [0, '#fffbea', 192]
  ]) {
    Array.from('挪挪果汁铺').forEach((char, i) => {
      const [x, y, r, k] = transforms[i]
      s += g(
        `translate(${x} ${y + dy}) rotate(${r}) scale(${0.079 * k} ${-0.083 * k}) translate(-500 -395)`,
        p(glyphs[char], color, color, w)
      )
    })
  }
  Array.from('挪挪果汁铺').forEach((char, i) => {
    const [x, y, r, k] = transforms[i]
    s += g(
      `translate(${x} ${y}) rotate(${r}) scale(${0.079 * k} ${-0.083 * k}) translate(-500 -395)`,
      p(glyphs[char], i < 2 ? '#117556' : '#ef512e', i < 2 ? '#117556' : '#ef512e', 15)
    )
  })
  return s
}
asset('title', 440, 137, lettering(), 2.6)

// 头戴树叶的奶油色小掌柜、木推车果汁铺。
function mascot() {
  const ink = '#6c3924'
  let s = p('M-56 56Q-55 12 0 10Q55 12 56 56V76H-56Z', ref('cream'), ink, 4)
  s += p('M-39 23L-26 24L-23 45H23L27 24H39L44 73H-45Z', ref('teal'), outline, 3)
  s += p(
    'M-66 -16Q-74 -56 -61 -60Q-53 -64 -25 -44Q0 -54 26 -45Q50 -65 62 -61Q73 -50 66 -17C92 35 43 47 0 46C-51 46 -92 29 -66 -16Z',
    ref('cream'),
    ink,
    4
  )
  s += p('M-64-20Q-67-55-60-58Q-55-60-29-43Q-34-12-66-6Z', ref('ginger'))
  s += p('M25-43Q49-61 60-59Q68-51 64-24L69-8Q39-7 25-43Z', ref('ginger'))
  s += p('M-60-32Q-62-50-57-50L-43-40Z M60-32Q62-50 57-50L43-40Z', '#ff9174')
  s += p(
    'M-24-43Q0-51 18-44Q21-23 13-18Q7-16 6-29Q3-14-6-15Q-9-15-11-30Q-16-17-21-21Q-26-25-24-43',
    '#ffbe6a'
  )
  s += place(3, -45, 1.25, leaf, -4) + g('translate(3 -46) scale(-1.15 1.15) rotate(-15)', leaf)
  for (const k of [-1, 1]) {
    s += g(
      `scale(${k} 1)`,
      e(29, -1, 6, 8.8, face) +
        c(27, -4, 2, '#fff') +
        e(47, 11, 10, 5.4, '#ff9c84') +
        line('M55 0L72-5M54 8L72 10', ink, 3.1)
    )
  }
  s += p('M-13 10Q0 4 13 10Q13 25 0 25Q-9 25-13 10Z', face) + e(1, 19, 7.5, 4.8, '#f48279')
  s +=
    p('M-15 6L0-1L15 6Q10 16 0 8Q-10 16-15 6Z', '#fff4d8') +
    line('M-15 7Q-11 14 0 8Q11 14 15 7', face, 2.8) +
    p('M-5 3Q0 0 5 3Q4 7 0 7Q-4 7-5 3', face)
  return s
}
const paw = e(0, 0, 14, 9, ref('cream'), '#72402d', 3.5) + line('M-6 1l1 6M2 2l1 5', '#d79963', 2)
const cat = mascot()
asset('cat', 162, 143, place(81, 68, 1, cat), 2.2)
const colors = [
  ['#99d955', '#ff726d'],
  ['#8251c9', '#ff8db4'],
  ['#5ad9bd', '#9d70da'],
  ['#fe5276', '#ffcca3'],
  ['#ffbe20', '#ff674b'],
  ['#93d567', '#ffb634'],
  ['#ffa638', '#9466d1']
]
function cup(n) {
  const edge = '#245646'
  const [bottom, top] = colors[n]
  const straw =
    line('M65 50L83 8', edge, 11) +
    line('M65 50L83 8', '#fff9ea', 6) +
    line('M72 35l3-7M79 19l2-5', '#f6654f', 6)
  let s =
    `<defs>${grad('drink' + n, top, bottom)}</defs>` +
    straw +
    p('M17 47L26 121Q28 129 60 130Q92 129 94 121L103 47Z', ref('glass'), edge, 3.6) +
    p('M22 57Q35 52 61 56Q86 59 98 54L89 119Q83 124 60 124Q35 123 31 119Z', ref('drink' + n)) +
    p('M28 91Q48 112 94 91L89 119Q58 127 31 119Z', bottom)
  for (let i = 0; i < 6; i++) s += c(36 + ((17 * i) % 49), 100 + ((i * 11) % 16), 2 + (i % 2), '#fff4c1')
  if (n === 1 || n === 3) {
    s += p('M17 49Q7 25 32 24Q42 1 56 15Q77 3 82 25Q103 26 102 49Z', ref('cream'), edge, 3.8)
    s += line('M27 39Q37 29 51 36M63 24Q75 20 80 33', '#ffd492', 3)
  } else {
    s +=
      p('M20 48C26 2 95 2 100 48Z', ref('glass'), edge, 3.5) +
      p('M26 44Q35 27 52 34Q76 22 93 43L95 46H26Z', top)
    s += line('M42 26Q49 21 59 21', '#fff', 5)
  }
  s +=
    rect(12, 44, 96, 11, 5.5, '#fff9db', edge, 3.6) +
    line('M29 63l4 29', '#fff5df', 4.4) +
    place(8, 23, 1.03, cute(n % 2 === 0)) +
    place(0, 11, 0.47, fruit[[0, 3, 2, 0, 1, 2, 3][n]], -8)
  return s
}
colors.forEach((_, i) => asset('drink' + i, 120, 136, cup(i), 2.5))
function store() {
  const wood = '#94542c'
  let s = e(210, 317, 174, 14, '#97c678')
  for (const x of [58, 335])
    s += rect(x, 55, 27, 220, 10, ref('wood'), wood, 4) + rect(x + 5, 64, 6, 165, 3, '#ffe196')
  s +=
    rect(82, 123, 250, 116, 15, '#ffedbc', wood, 3.5) +
    rect(84, 142, 247, 48, 3, '#f8cb79') +
    rect(85, 166, 247, 8, 3, '#bb7035')
  for (const x of [99, 123, 260, 284, 308]) {
    s +=
      rect(x, 141, 17, 23, 4, x % 3 === 0 ? '#9dde95' : '#ff9873', '#b26c38', 2) +
      rect(x + 2, 137, 13, 5, 1, '#fffbcd')
  }
  s += place(197, 176, 1.08, cat)
  for (const x of [80, 304]) s += rect(x, 275, 33, 45, 10, '#a35d38', wood, 4)
  s +=
    rect(49, 232, 320, 70, 18, ref('wood'), wood, 4) +
    rect(55, 248, 308, 6, 3, '#bd723d') +
    rect(57, 274, 303, 4, 2, '#bd723d') +
    rect(39, 222, 340, 23, 9, '#ffb55f', wood, 4) +
    line('M48 228H370', '#ffe797', 5)
  for (const x of [81, 108, 136, 282, 310, 338])
    s += c(x, 262, 3.5, '#be7735') + c(x + 3, 285, 3, '#be7735')
  s += p(
    'M32 77L54 25Q58 15 73 15H347Q363 15 366 25L389 77V93Q375 117 347 97Q318 118 285 98Q252 115 218 97Q188 113 153 97Q119 114 86 98Q51 119 32 94Z',
    '#aa4b30',
    wood,
    4
  )
  for (let i = 0; i < 9; i++) {
    const x = 59 + i * 33.6,
      y = 32 + i * 39.55
    s += p(`M${x} 20h33.6L${y + 39.55} 77H${y}Z`, i % 2 ? '#fff3cd' : ref('canopy'))
    s += p(`M${y} 76h39.55v10c0 25-39.55 25-39.55 0Z`, i % 2 ? ref('vanilla') : ref('canopy'), '#a45335', 2)
    s += line(`M${y + 6} 82h27`, i % 2 ? '#fffded' : '#ffae72', 3.8)
  }
  s += rect(53, 12, 313, 16, 8, '#ed6838', wood, 4) + line('M66 17H354', '#ffb263', 4)
  s += place(257, 111, 0.91, cup(4), 6) + place(153, 226, 1, paw, -3) + place(230, 226, 1, paw, 3)
  s += rect(144, 253, 132, 40, 19, '#fff3be', '#ac6830', 3) + line('M173 272H247', '#d6b368', 3)
  s += place(189, 248, 0.93, star)
  for (const d of [
    [15, 186, 0.95, 2, -11],
    [12, 220, 1, 1, 2],
    [87, 219, 0.8, 0, 10],
    [322, 208, 0.96, 3, -8],
    [301, 253, 0.81, 2, 4]
  ]) {
    s += place(d[0], d[1], d[2], fruit[d[3]], d[4])
  }
  for (const [x, y, z] of [
    [23, 146, 1.45],
    [397, 160, 1.15],
    [268, 121, 0.86],
    [118, 195, 0.68]
  ])
    s += place(x, y, z, starlet)
  return s
}
asset('shop', 432, 340, store(), 2.15)
function bush(x, y, r, col) {
  return (
    c(x - r * 0.52, y - r * 0.52, r * 0.43, col) +
    c(x + r * 0.32, y - r * 0.61, r * 0.69, col) +
    c(x - r * 0.4, y, r * 0.72, col) +
    c(x + r * 0.5, y, r * 0.55, col)
  )
}
function tree(x, y, s) {
  let a = rect(-8, -86, 16, 105, 7, '#b97b43') + line('M0-32L-30-55M0-44L31-74', '#b97b43', 8)
  a +=
    bush(-3, -77, 60, '#4db17a') +
    bush(-3, -89, 56, '#70cc73') +
    p('M-60-102Q-62-145-30-136Q-9-169 19-152Q-10-147-13-125Q-49-130-60-102', '#b6ec68')
  for (const [u, v] of [
    [-20, -128],
    [29, -112],
    [-43, -92],
    [9, -81],
    [50, -79],
    [-21, -64]
  ]) {
    a +=
      c(u, v, 9, '#f99a39') +
      c(u - 1, v - 3, 7, '#ffc352') +
      c(u - 3, v - 5, 2, '#ffef95') +
      place(u + 1, v - 7, 0.35, leaf)
  }
  return place(x, y, s, a)
}
function garden() {
  let a =
    p('M0 114Q88 5 256 96Q348 110 440 47V233H0Z', ref('hill')) +
    p('M0 119Q127 19 238 129Q357 70 440 109V233H0Z', ref('hill2'))
  for (let i = 0; i < 21; i++) {
    const x = 12 + i * 21
    a += rect(x - 6, 127 + 8 * Math.sin(i), 13, 60, 6, '#fff4d4')
  }
  a += rect(0, 145, 440, 10, 3, '#fff8d4')
  a +=
    tree(4, 161, 0.96) +
    tree(85, 152, 0.56) +
    tree(410, 162, 0.89) +
    tree(345, 169, 0.63) +
    p('M0 166Q205 148 440 165V246H0Z', '#a2d371')
  for (const x of [0, 30, 80, 373, 423, 441]) {
    a += bush(x, 182, 29 + (x % 3) * 5, '#61b775') + bush(x, 187, 25, '#86cf68')
  }
  for (const [x, y] of [
    [31, 169],
    [68, 176],
    [15, 198],
    [393, 159],
    [410, 185],
    [380, 197],
    [117, 195],
    [315, 187]
  ]) {
    for (let i = 0; i < 5; i++)
      a += c(x + 5 * Math.cos(i * 1.257), y + 5 * Math.sin(i * 1.257), 4, '#ffffef')
    a += c(x, y, 3.6, '#ffbd33')
  }
  return a
}
asset('garden', 440, 225, garden(), 2)
const appIcon =
  rect(0, 0, 192, 192, 0, ref('teal')) +
  c(96, 94, 82, '#fff1bd') +
  place(94, 88, 1.04, cat) +
  rect(0, 142, 192, 60, 2, ref('wood')) +
  place(33, 102, 0.91, fruit[0], -8) +
  place(105, 119, 0.68, fruit[1], 9)
asset('果汁铺头像', 192, 192, appIcon, 4, press)
Promise.all(tasks)
  .then(() => console.log('完成', tasks.length, '张贴图'))
  .catch((e) => {
    console.error(e)
    process.exitCode = 1
  })
