'use strict'

function createAudio(wx, prefs) {
  const pool = {}
  let enabled = false
  let hidden = false
  let video = false
  let interrupted = false
  let playing = false

  function get(id) {
    if (pool[id]) return pool[id]
    if (typeof wx.createInnerAudioContext !== 'function') return null
    try {
      const a = wx.createInnerAudioContext({ useWebAudioImplement: id !== 'music' })
      a.loop = id === 'music'
      a.volume = a.loop ? 0.32 : 0.72
      if (a.onError)
        a.onError(() => {
          if (id === 'music') playing = false
        })
      a.src = 'audio/' + id + '.wav'
      pool[id] = a
      return a
    } catch (_) {
      return null
    }
  }
  function allowed() {
    return enabled && !hidden && !video && !interrupted
  }
  function sync() {
    const play = allowed() && prefs.music
    if (play !== playing) {
      const bg = play ? get('music') : pool.music
      if (bg) {
        try {
          if (play) bg.play()
          else bg.pause()
          playing = play
        } catch (_) {
          playing = false
        }
      }
    }
    if (!allowed() || !prefs.sound) {
      Object.keys(pool).forEach((k) => {
        if (k !== 'music') {
          try {
            pool[k].stop()
          } catch (_) {}
        }
      })
    }
  }
  function effect(id) {
    if (!allowed() || !prefs.sound) return
    const a = get(id)
    if (a) {
      try {
        if (!a.paused) a.stop()
        a.play()
      } catch (_) {
        /* 静音设备仍可正常玩 */
      }
    }
  }
  function buzz(type) {
    if (!allowed() || !prefs.vibration || typeof wx.vibrateShort !== 'function') return
    try {
      wx.vibrateShort({ type: type || 'light', fail: function () {} })
    } catch (_) {}
  }
  if (wx.onAudioInterruptionBegin)
    wx.onAudioInterruptionBegin(() => {
      interrupted = true
      sync()
    })
  if (wx.onAudioInterruptionEnd)
    wx.onAudioInterruptionEnd(() => {
      interrupted = false
      sync()
    })
  return {
    unlock: () => {
      if (!enabled) {
        enabled = true
        sync()
      }
    },
    setHidden: (value) => {
      hidden = value
      sync()
    },
    setVideo: (value) => {
      video = value
      sync()
    },
    sync,
    effect,
    buzz
  }
}
module.exports = { createAudio }
