'use strict'
// 运行 node tools/levels.cjs 复算每关的随机滑动及只看当前盘面的模拟过关率。
// 传入 --search 会重跑选关过程，输出候选配置，不覆盖游戏文件。
const E = require('../../挪挪果汁铺/js/engine')
let seed = 123
function rand(n) {
  seed = (Math.imul(seed, 22695477) + 1) >>> 0
  return Math.floor((seed / 4294967296) * n)
}
function startGrid() {
  let a
  do {
    a = []
    for (let i = 0; i < 25; i++) {
      let v
      do {
        v = rand(4)
      } while (
        (i % 5 >= 2 && a[i - 1] === v && a[i - 2] === v) ||
        (i >= 10 && a[i - 5] === v && a[i - 10] === v)
      )
      a.push(v)
    }
  } while (!E.hasMove(a))
  return a.join('').match(/.{5}/g)
}
function choices(s) {
  const a = []
  for (let m = 0; m < 20; m++) {
    const grid = E.shift(s.grid, m)
    if (!E.hasMatch(grid)) continue
    const batch = E.scan(grid)
    let score = batch.hits.length
    const temp = s.need.slice()
    for (const i of batch.hits) if (temp[grid[i]]-- > 0) score += 6
    a.push({ m, score })
  }
  return a.sort((a, b) => b.score - a.score)
}
function measure(level, count, mode) {
  let passed = 0,
    moves = 0,
    gain = 0,
    near = 0
  for (let k = 0; k < count; k++) {
    let s = E.begin(level)
    while (s.steps && E.remaining(s)) {
      const ops = choices(s)
      const i =
        mode === 'random'
          ? rand(ops.length)
          : rand(100) < 75
            ? rand(ops.filter((o) => o.score === ops[0].score).length)
            : rand(Math.min(3, ops.length))
      const t = E.play(s, ops[i].m, true)
      gain += t.chain
      moves++
      s = t.next
    }
    if (!E.remaining(s)) passed++
    else if (E.remaining(s) <= 6) near++
  }
  return {
    pass: Math.round((100 * passed) / count),
    avgMoves: +(moves / count).toFixed(1),
    combo: +(gain / moves).toFixed(2),
    near: Math.round((100 * near) / count)
  }
}
function solve(level, width) {
  let wave = [E.begin(level)]
  for (let n = 1; n <= level.limit; n++) {
    const part = []
    for (const s of wave) {
      for (let m = 0; m < 20; m++) {
        const t = E.play(s, m, true)
        if (!t) continue
        if (!E.remaining(t.next)) return t.next
        part.push(t.next)
      }
    }
    const seen = new Set()
    wave = []
    for (const s of part.sort(
      (a, b) => E.remaining(a) - E.remaining(b) || Math.max(...a.need) - Math.max(...b.need)
    )) {
      const id = s.grid.join('') + '-' + s.seed + '-' + s.need.join()
      if (seen.has(id)) continue
      seen.add(id)
      wave.push(s)
      if (wave.length >= width) break
    }
  }
  return null
}
const defs = [
  ['莓橙搭档', [6, 6, 0, 0], 6, 3, 99, ['21303', '30210', '03102', '20212', '02120'], 765826, 'FEG'],
  ['青梨葡萄', [0, 0, 8, 7], 8, 4, 95, ['21001', '32022', '33210', '01212', '22033'], 676902, 'OCOA'],
  ['莓梨清露', [9, 0, 9, 0], 8, 4, 90],
  ['橙香葡萄', [0, 11, 0, 10], 8, 4, 87],
  ['双果气泡', [0, 12, 12, 0], 10, 5, 83],
  ['紫莓苏打', [13, 0, 0, 12], 10, 5, 80],
  ['香梨甜橙', [0, 13, 14, 0], 9, 5, 77],
  ['莓果特调', [12, 0, 0, 12], 9, 5, 72, ['23312', '32010', '12230', '13202', '21122'], 773818, 'HPOFI'],
  ['葡萄冰梨', [0, 0, 15, 15], 11, 6, 72],
  ['莓橙冰露', [17, 16, 0, 0], 11, 6, 68],
  ['紫霞橙光', [0, 17, 0, 18], 11, 6, 63],
  ['青梨红莓', [18, 0, 19, 0], 12, 6, 59],
  ['落日甜橙', [0, 19, 21, 0], 12, 7, 53],
  ['紫玉冰沙', [0, 0, 23, 22], 13, 7, 48],
  ['招牌莓橙', [26, 26, 0, 0], 14, 8, 42]
]
function choose(def, index) {
  let [name, goals, limit, par, rate, rows, fixed, route] = def
  if (fixed) return { name, goals, limit, par, rows, seed: fixed, route }
  seed = 54620 + index
  let chosen,
    loss = 1e6
  for (let t = 0; t < 240; t++) {
    const l = { name, goals, limit, par, rows: startGrid(), seed: rand(990000) + 1 }
    if (choices(E.begin(l)).length < 5) continue
    const guess = measure(l, 40, 'visible')
    if (Math.abs(guess.pass - rate) > 15) continue
    const sol = solve(l, 28)
    if (!sol || sol.path.length < par - 2) continue
    const estimate = measure(l, 220, 'visible')
    const error =
      Math.abs(estimate.pass - rate) +
      4 * Math.abs(sol.path.length - par) +
      Math.max(0, estimate.combo - 1.7) * 5
    if (error < loss) {
      loss = error
      chosen = { ...l, route: sol.path, par: Math.max(par, sol.path.length) }
    }
    if (loss <= 1) break
  }
  if (!chosen) throw Error(name + ' 没有合适的初始盘')
  return chosen
}
if (process.argv.includes('--search')) {
  const results = []
  for (let i = 0; i < defs.length; i++) {
    const l = choose(defs[i], i)
    results.push(l)
    console.error(i + 1, l.name, measure(l, 250, 'visible'), l.route)
  }
  console.log(JSON.stringify(results))
} else {
  const levels = require('../../挪挪果汁铺/js/levels').levels
  levels.forEach((l, i) => {
    console.log(i + 1, l.name, measure(l, 300, 'random'), measure(l, 300, 'visible'), solve(l, 160).path)
  })
}
