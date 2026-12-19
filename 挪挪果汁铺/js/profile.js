'use strict'

const E = require('./engine')
const config = require('./config')
const { levels } = require('./levels')

function dayKey(date) {
  return date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate()
}
function dailyIndex(day) {
  const days = Math.floor(
    Date.UTC(Math.floor(day / 10000), (Math.floor(day / 100) % 100) - 1, day % 100) / 86400000
  )
  return 3 + ((days * 5) % (levels.length - 3))
}
function validBest(n, index) {
  if (!Number.isInteger(n) || n < 1 || n > levels[index].limit + 3) return 0
  return n
}
function record(s) {
  return { path: s.path, bonus: s.bonus }
}

function createProfile(wx) {
  let raw
  let writable = true
  try {
    raw = wx.getStorageSync(config.storageKey)
    if (typeof raw === 'string' && raw) raw = JSON.parse(raw)
  } catch (_) {
    raw = null
  }
  if (!raw || raw.version !== 1) raw = {}
  const data = {
    version: 1,
    best: [],
    pending: {},
    last: 0,
    prefs: { sound: true, music: false, vibration: true, autoHint: true },
    daily: { day: 0, best: 0, run: null }
  }
  Object.keys(data.prefs).forEach((key) => {
    if (raw.prefs && typeof raw.prefs[key] === 'boolean') data.prefs[key] = raw.prefs[key]
  })
  function unlocked() {
    const next = data.best.indexOf(0)
    return next < 0 ? levels.length - 1 : next
  }
  for (let i = 0; i < levels.length; i++) {
    const ok = i === 0 || data.best[i - 1] > 0
    data.best.push(ok && raw.best ? validBest(raw.best[i], i) : 0)
    if (ok && raw.pending && raw.pending[i]) {
      const s = E.replay(levels[i], i, false, raw.pending[i])
      if (s && s.path.length && s.steps && E.remaining(s)) data.pending[i] = record(s)
    }
  }
  if (Number.isInteger(raw.last) && raw.last >= 0 && raw.last <= unlocked()) data.last = raw.last

  function resetDaily(day) {
    data.daily = { day, best: 0, run: null }
  }
  const today = dayKey(new Date())
  resetDaily(today)
  if (raw.daily && raw.daily.day === today) {
    const i = dailyIndex(today)
    data.daily.best = validBest(raw.daily.best, i)
    const s = E.replay(levels[i], i, true, raw.daily.run)
    if (s && s.path.length && E.remaining(s) && s.steps) data.daily.run = record(s)
  }

  function save() {
    try {
      wx.setStorageSync(config.storageKey, data)
      writable = true
    } catch (_) {
      writable = false
    }
    return writable
  }
  function getDaily() {
    const now = dayKey(new Date())
    if (data.daily.day !== now) resetDaily(now)
    return dailyIndex(now)
  }
  function summary() {
    let done = 0
    let stars = 0
    data.best.forEach((n, i) => {
      if (n) done++
      stars += E.rating(levels[i], n)
    })
    return { done, stars }
  }
  function resume(index, daily) {
    const entry = daily ? data.daily.run : data.pending[index]
    return E.replay(levels[index], index, daily, entry)
  }
  function mainIndex() {
    if (data.pending[data.last]) return data.last
    return unlocked()
  }

  // 状态在落子时提交，不等动画播放完。切入后台、杀进程均不会重复扣步。
  function commit(index, daily, state) {
    const won = !E.remaining(state)
    const prevBest = daily ? data.daily.best : data.best[index]
    const newBest = won && (!prevBest || state.path.length < prevBest)
    const slot = !won && state.path.length ? record(state) : null
    if (daily) {
      data.daily.run = state.steps ? slot : null
      if (newBest) data.daily.best = state.path.length
    } else {
      data.last = index
      if (newBest) data.best[index] = state.path.length
      if (slot && state.steps) data.pending[index] = slot
      else delete data.pending[index]
    }
    save()
    return { prevBest, newBest, first: won && !prevBest }
  }
  function clearRun(index, daily) {
    if (daily) data.daily.run = null
    else delete data.pending[index]
    save()
  }
  return {
    data,
    unlocked,
    mainIndex,
    summary,
    commit,
    clearRun,
    resume,
    getDaily,
    save,
    isWritable: () => writable
  }
}

module.exports = { createProfile, dayKey, dailyIndex }
