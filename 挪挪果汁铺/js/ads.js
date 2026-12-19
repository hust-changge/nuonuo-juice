'use strict'

// 一个游戏进程只创建一份激励视频，回调只注册一次。失败和跳过一律不发奖励。
function createVideo(wx, unit, refresh) {
  let ad = null
  let ready = false
  let loading = false
  let pending = null
  let retryAfter = 0
  let timer = null

  function finish(status) {
    clearTimeout(timer)
    timer = null
    const handler = pending
    pending = null
    if (handler) handler(status)
    refresh()
  }
  function fail() {
    loading = false
    ready = false
    retryAfter = Date.now() + 15000
    finish('error')
  }
  function loaded(result) {
    loading = false
    ready = !(result && result.useFallbackSharePage)
    refresh()
  }
  function closed(result) {
    if (!pending) return
    // 仅接受微信明确报告的完整播放。重复 close 事件直接忽略。
    ready = false
    finish(result && result.isEnded === true ? 'reward' : 'skip')
  }
  function preload() {
    if (!unit || !/^adunit-[\w-]+$/.test(unit) || typeof wx.createRewardedVideoAd !== 'function') return
    if (pending || loading || ready || Date.now() < retryAfter) return
    try {
      if (!ad) {
        ad = wx.createRewardedVideoAd({ adUnitId: unit, disableFallbackSharePage: true })
        ad.onLoad(loaded)
        ad.onError(fail)
        ad.onClose(closed)
      }
      loading = true
      const task = ad.load()
      if (task && task.catch) task.catch(fail)
    } catch (_) {
      fail()
    }
  }
  function show(handler) {
    if (!ad || !ready || pending) return false
    pending = handler
    ready = false
    // 原生组件失去回调时，允许用户返回免费重玩，不凭超时授予奖励。
    timer = setTimeout(() => {
      if (pending) fail()
    }, 150000)
    try {
      const task = ad.show()
      if (task && task.catch)
        task.catch(() => {
          if (pending) fail()
        })
    } catch (_) {
      fail()
    }
    return true
  }
  return { preload, show, available: () => ready && !pending, busy: () => !!pending }
}
module.exports = { createVideo }
