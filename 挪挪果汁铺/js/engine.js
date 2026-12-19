'use strict'

// 棋盘为从左到右、从上到下的 25 格数组。动作 0..9 是每行的左、右，
// 10..19 是每列的上、下。用 A..T 记录动作，存档可确定性重放。
const LINES = []
for (let n = 0; n < 10; n++) {
  const ids = []
  for (let i = 0; i < 5; i++) ids.push(n < 5 ? n * 5 + i : n - 5 + i * 5)
  LINES.push(ids)
}

function code(move) {
  return String.fromCharCode(65 + move)
}
function decode(char) {
  return char.charCodeAt(0) - 65
}
function line(move) {
  return LINES[move >> 1]
}
function sign(move) {
  return move & 1 ? 1 : -1
}
function describe(move) {
  const arrow = (move < 10 ? '左右' : '上下')[move & 1]
  return '第 ' + (((move >> 1) % 5) + 1) + (move < 10 ? ' 行' : ' 列') + '向' + arrow + '滑'
}
function shift(grid, move) {
  const next = grid.slice()
  const cells = line(move)
  const d = sign(move)
  for (let i = 0; i < 5; i++) next[cells[(i + d + 5) % 5]] = grid[cells[i]]
  return next
}

// 同一轮先识别所有组，再统一扩展四消/五消的影响范围。交叉格只记一次。
function scan(grid) {
  let mask = 0
  let groups = 0
  let longest = 0
  const stripes = []
  for (let l = 0; l < 10; l++) {
    const ids = LINES[l]
    for (let from = 0; from < 3; ) {
      const kind = grid[ids[from]]
      let end = from + 1
      while (end < 5 && grid[ids[end]] === kind) end++
      const size = end - from
      if (size >= 3) {
        groups++
        longest = Math.max(longest, size)
        if (size === 5) {
          for (let j = 0; j < 25; j++) if (grid[j] === kind) mask |= 1 << j
        } else if (size === 4) {
          stripes.push(l)
          for (let j = 0; j < 5; j++) mask |= 1 << ids[j]
        } else {
          for (let j = from; j < end; j++) mask |= 1 << ids[j]
        }
      }
      from = end
    }
  }
  const hits = []
  if (mask) for (let i = 0; i < 25; i++) if ((mask >> i) & 1) hits.push(i)
  return { hits, mask, groups, longest, stripes }
}

function hasMatch(grid) {
  for (let l = 0; l < 10; l++) {
    const cells = LINES[l]
    for (let i = 0; i < 3; i++) {
      const f = grid[cells[i]]
      if (f === grid[cells[i + 1]] && f === grid[cells[i + 2]]) return true
    }
  }
  return false
}
function hasMove(grid) {
  for (let m = 0; m < 20; m++) if (hasMatch(shift(grid, m))) return true
  return false
}
function random(state) {
  state.seed = (Math.imul(state.seed, 1664525) + 1013904223) >>> 0
  return state.seed
}
function refill(state, mask, distance) {
  const grid = state.grid
  // 列从左至右，同列由底向上补，重玩同一关同一走法会得到相同结果。
  for (let c = 0; c < 5; c++) {
    let dest = 20 + c
    for (let i = dest; i >= 0; i -= 5) {
      if ((mask >> i) & 1) continue
      grid[dest] = grid[i]
      if (distance) distance[dest] = (dest - i) / 5
      dest -= 5
    }
    const missing = Math.floor(dest / 5) + 1
    for (; dest >= 0; dest -= 5) {
      grid[dest] = random(state) >>> 30
      if (distance) distance[dest] = missing
    }
  }
}

function shuffle(state) {
  const a = state.grid
  for (let t = 0; t < 72; t++) {
    for (let i = 24; i > 0; i--) {
      const j = Math.floor((random(state) / 4294967296) * (i + 1))
      const temp = a[j]
      a[j] = a[i]
      a[i] = temp
    }
    if (!hasMatch(a) && hasMove(a)) return
  }
  // 极端情况下还有一张已验证的稳定棋盘兜底。
  state.grid = '2130330210031022021202120'.split('').map(Number)
}
function remaining(state) {
  return state.need[0] + state.need[1] + state.need[2] + state.need[3]
}
function begin(level) {
  return {
    grid: level.rows.join('').split('').map(Number),
    need: level.goals.slice(),
    seed: level.seed,
    steps: level.limit,
    path: '',
    bonus: false,
    combo: 0
  }
}

// 一次移动整体结算。返回动画用的快照，逻辑从不依赖帧率或定时器。
// quick 模式用于提示、恢复和离线关卡测试，不产生动画快照。
function play(prev, move, quick) {
  if (!Number.isInteger(move) || move < 0 || move >= 20 || prev.steps <= 0 || !remaining(prev)) return null
  const grid = shift(prev.grid, move)
  if (!hasMatch(grid)) return null
  const next = {
    grid,
    need: prev.need.slice(),
    seed: prev.seed,
    steps: prev.steps - 1,
    path: prev.path + code(move),
    bonus: prev.bonus,
    combo: prev.combo
  }
  let count = 0
  let chain = 0
  let batch = scan(grid)
  const frames = []
  while (batch.mask && chain < 32) {
    chain++
    count += batch.hits.length
    const before = quick ? null : grid.slice()
    const initial = quick ? null : next.need.slice()
    const distance = quick ? null : []
    for (let j = 0; j < batch.hits.length; j++) {
      const kind = grid[batch.hits[j]]
      if (next.need[kind] > 0) next.need[kind]--
    }
    refill(next, batch.mask, distance)
    if (!quick)
      frames.push({
        before,
        initial,
        batch,
        distance,
        after: grid.slice(),
        need: next.need.slice()
      })
    batch = scan(grid)
  }
  const mixed = !!batch.mask || !hasMove(grid)
  if (mixed) shuffle(next)
  next.combo = Math.max(prev.combo, chain)
  return { next, frames, count, chain, mixed }
}

function allowBonus(state, index, daily) {
  const left = remaining(state)
  return !daily && index >= 3 && state.steps === 0 && !state.bonus && left > 0 && left <= 6
}
function addBonus(state) {
  return Object.assign({}, state, { steps: 3, bonus: true })
}

// 从有限的动作记录恢复，不信任本地传来的棋盘、步数或奖励金额。
function replay(level, index, daily, record) {
  if (!record || typeof record.path !== 'string' || record.path.length > level.limit + 3) return null
  let s = begin(level)
  for (let i = 0; i <= record.path.length; i++) {
    if (record.bonus && i === level.limit) {
      if (!allowBonus(s, index, daily)) return null
      s = addBonus(s)
    }
    if (i === record.path.length) break
    const result = play(s, decode(record.path[i]), true)
    if (!result) return null
    s = result.next
  }
  if (!!record.bonus !== s.bonus) return null
  return s
}

// 开局沿设计好的通关路径给提示。偏离后比较所有合法走法，包括连消结果。
// 看两步可以发现需要先挪开其他水果的局面。
function hint(state, level) {
  if (state.steps <= 0 || !remaining(state)) return -1
  if (
    !state.bonus &&
    level.route &&
    level.route.indexOf(state.path) === 0 &&
    state.path.length < level.route.length
  ) {
    return decode(level.route[state.path.length])
  }
  let pick = -1
  let top = -1
  for (let m = 0; m < 20; m++) {
    const t = play(state, m, true)
    if (!t) continue
    const left = remaining(t.next)
    if (!left) return m
    let bestFuture = 0
    if (t.next.steps > 0) {
      for (let n = 0; n < 20; n++) {
        const follow = play(t.next, n, true)
        if (!follow) continue
        const after = remaining(follow.next)
        bestFuture = Math.max(bestFuture, after ? left - after : 100)
      }
    }
    const score = remaining(state) - left + bestFuture * 0.76 + Math.min(30, t.count) * 0.012
    if (score > top) {
      top = score
      pick = m
    }
  }
  return pick
}
function rating(level, used) {
  if (!used) return 0
  if (used <= level.par) return 3
  return used <= Math.floor((level.limit + level.par + 1) / 2) ? 2 : 1
}

module.exports = {
  LINES,
  code,
  decode,
  line,
  sign,
  describe,
  shift,
  scan,
  hasMatch,
  hasMove,
  shuffle,
  remaining,
  begin,
  play,
  allowBonus,
  addBonus,
  replay,
  hint,
  rating
}
