'use strict'
// 从微信小游戏源目录生成无服务器的离线预览，不维护第二份游戏逻辑。
// 调试桩只在自动测试的内存页面中装配，发行文件不包含测试入口。
const fs = require('fs')
const path = require('path')
const root = path.resolve(__dirname, '../../挪挪果汁铺')
const file = path.resolve(__dirname, '../电脑版试玩.html')
function collect(folder) {
  return fs.readdirSync(path.join(root, folder)).map((name) => folder + '/' + name)
}
function adapter(media) {
  const canvas = document.querySelector('canvas')
  const listeners = {}
  function send(key, value) {
    if (listeners[key]) listeners[key](value)
  }
  const surface = () => {
    const b = canvas.getBoundingClientRect()
    return {
      windowWidth: b.width,
      windowHeight: b.height,
      pixelRatio: window.devicePixelRatio || 1,
      safeArea: { top: 0, left: 0, right: b.width, bottom: b.height }
    }
  }
  function point(e) {
    const r = canvas.getBoundingClientRect()
    return { clientX: e.clientX - r.left, clientY: e.clientY - r.top, identifier: e.pointerId }
  }
  let active = null
  function dispatch(key, e, ended) {
    const touch = point(e)
    send(key, { changedTouches: [touch], touches: ended ? [] : [touch] })
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (active !== null || e.button !== 0) return
    e.preventDefault()
    canvas.setPointerCapture(e.pointerId)
    active = e.pointerId
    dispatch('TouchStart', e, false)
  })
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId === active) dispatch('TouchMove', e, false)
  })
  canvas.addEventListener('pointerup', (e) => {
    if (e.pointerId === active) {
      active = null
      dispatch('TouchEnd', e, true)
    }
  })
  for (const key of ['pointercancel', 'lostpointercapture'])
    canvas.addEventListener(key, (e) => {
      if (e.pointerId === active) {
        active = null
        dispatch('TouchCancel', e, true)
      }
    })
  canvas.addEventListener('contextmenu', (e) => e.preventDefault())
  window.addEventListener('resize', () => send('WindowResize'))
  document.addEventListener('visibilitychange', () => {
    active = null
    send(document.hidden ? 'Hide' : 'Show')
  })
  window.addEventListener('pagehide', () => send('Hide'))
  window.addEventListener('pageshow', () => send('Show'))
  function createImage() {
    const img = new Image()
    const src = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src')
    Object.defineProperty(img, 'src', {
      set(v) {
        src.set.call(img, media[v])
      },
      get() {
        return src.get.call(img)
      }
    })
    return img
  }
  function stream() {
    const audio = new Audio()
    return {
      set src(v) {
        audio.src = media[v]
      },
      set loop(b) {
        audio.loop = b
      },
      set volume(v) {
        audio.volume = v
      },
      get paused() {
        return audio.paused
      },
      play() {
        audio.play().catch(() => {})
      },
      pause() {
        audio.pause()
      },
      stop() {
        audio.pause()
        audio.currentTime = 0
      },
      onError(fn) {
        audio.addEventListener('error', fn)
      }
    }
  }
  const wx = {
    createCanvas: () => canvas,
    createImage,
    createInnerAudioContext: stream,
    getWindowInfo: surface,
    getMenuButtonBoundingClientRect: () => ({ bottom: 16 }),
    getStorageSync: (key) => localStorage.getItem(key),
    setStorageSync: (key, value) => localStorage.setItem(key, JSON.stringify(value))
  }
  for (const key of [
    'TouchStart',
    'TouchMove',
    'TouchEnd',
    'TouchCancel',
    'WindowResize',
    'Show',
    'Hide'
  ]) {
    wx['on' + key] = (fn) => {
      listeners[key] = fn
    }
  }
  return wx
}
function build(test = false, pack) {
  const files = pack
    ? Object.keys(pack)
    : ['game.js', ...collect('js'), ...collect('images'), ...collect('audio')]
  const buffer = (name) => (pack ? pack[name] : fs.readFileSync(path.join(root, name)))
  const media = {}
  for (const name of files.filter((name) => /\.(wav|png)$/.test(name))) {
    const mime = name.endsWith('.wav') ? 'audio/wav' : 'image/png'
    media[name] = 'data:' + mime + ';base64,' + buffer(name).toString('base64')
  }
  const scripts = files
    .filter((name) => name.endsWith('.js'))
    .map((name) => {
      const js = buffer(name).toString('utf8')
      return JSON.stringify(name) + ':function(require,module,exports){\n' + js + '\n}'
    })
    .join(',\n')
  const markup = `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<title>挪挪果汁铺 · 完整版</title><style>
*{box-sizing:border-box}body{margin:0;height:100vh;height:100dvh;display:grid;place-items:center;overflow:hidden;background-color:#d7f1de;background-image:radial-gradient(#9fc9b5 1px,transparent 1.5px);background-size:20px 20px}
canvas{display:block;width:min(100vw,52vh);width:min(100vw,52dvh);height:100vh;height:100dvh;touch-action:none;user-select:none;-webkit-user-select:none;cursor:grab;box-shadow:0 0 46px #235d432b}
canvas:active{cursor:grabbing}@media(max-width:640px){canvas{width:100vw;height:100dvh}}
</style><body><canvas aria-label="挪挪果汁铺，用手指或鼠标滑动水果"></canvas><script>
(()=>{
const wx=(${adapter.toString()})(${JSON.stringify(media)});
const scripts={${scripts}}
const cache={}
function load(filename){
  if(cache[filename])return cache[filename].exports
  const module={exports:{}}
  cache[filename]=module
  const dir=filename.slice(0,filename.lastIndexOf('/')+1)
  function require(rel){
    const parts=[]
    for(const part of (dir+rel).split('/')){
      if(part==='..')parts.pop()
      else if(part!=='.'&&part!=='')parts.push(part)
    }
    return load(parts.join('/')+(rel.endsWith('.js')?'':'.js'))
  }
  scripts[filename](require,module,module.exports)
  return module.exports
}
${test ? "const proto=load('js/main.js').Game.prototype, boot=proto.boot;proto.boot=function(){window.gameForTest=this;window.wxTest=wx;return boot.call(this)};" : ''}
load('game.js')
})()
</script></body></html>`
  return markup
}
if (require.main === module) {
  fs.writeFileSync(file, build())
  console.log(file)
}
module.exports = { file, build }
