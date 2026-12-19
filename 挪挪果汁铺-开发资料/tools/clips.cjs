'use strict'
// 用实际的游戏绘制器逐帧录制，给原始触控动作加指示，再同步游戏音效。
// 运行需要 playwright、Chrome 和 ffmpeg，传入 FFMPEG 环境变量可选择编码器。
const fs = require('fs')
const os = require('os')
const path = require('path')
const { pathToFileURL } = require('url')
const { spawn, spawnSync } = require('child_process')
const { once } = require('events')
const { chromium } = require('playwright')
const { build } = require('./build-preview.cjs')
const { levels } = require('../../挪挪果汁铺/js/levels')
const E = require('../../挪挪果汁铺/js/engine')
const output = path.join(__dirname, '..', '发布素材', '玩法短片')
const ff = process.env.FFMPEG || 'ffmpeg'
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'nuo-films-'))
const fps = 30
const sampleRate = 44100
const ideas = [
  {
    index: 0,
    name: '01-一步双消',
    title: '哪一排能一次消两组？',
    end: '三步完成，你能再少一步吗？',
    start: 2.3,
    speed: 1,
    swipe: 0.78,
    wait: 0.64,
    outro: 2.35,
    tips: ['两组同时消，再接一组梨', '草莓够了，还差三个橙子', '最后一滑，等水果落下来']
  },
  {
    index: 1,
    name: '02-四连清排',
    title: '四个梨，怎么排成一行？',
    end: '最后一滑，连消了九次！',
    start: 2.1,
    speed: 1.05,
    swipe: 0.66,
    wait: 0.4,
    outro: 2.15,
    tips: ['四连！这一排都收走', '再来三次连消', '葡萄收齐了', '数一数，能连消几次？']
  },
  {
    index: 7,
    name: '03-五步特调',
    title: '两种水果各十二个，几步够？',
    end: '五步做好这杯莓果特调',
    start: 1.9,
    speed: 1.27,
    swipe: 0.56,
    wait: 0.24,
    outro: 2.1,
    tips: [
      '先收下三个草莓',
      '让中间这一列掉下来',
      '还差四个草莓',
      '再滑一次，能收齐吗？',
      '连锁收尾，准备出杯'
    ]
  }
]
function mix(events, secs) {
  const data = new Float32Array(Math.round(sampleRate * secs))
  function add(name, at, gain, loop = false) {
    const wav = fs.readFileSync(path.resolve(__dirname, '../../挪挪果汁铺/audio', name + '.wav'))
    const sr = wav.readUInt32LE(24),
      count = (wav.length - 44) / 2
    const base = Math.round(at * sampleRate)
    for (let i = 0; i < data.length - base; i++) {
      const pos = (i * sr) / sampleRate
      if (!loop && pos >= count - 1) break
      const j = Math.floor(pos) % count,
        m = pos % 1
      const sample = wav.readInt16LE(44 + 2 * j) * (1 - m) + wav.readInt16LE(44 + 2 * ((j + 1) % count)) * m
      data[i + base] += (sample / 32768) * gain
    }
  }
  add('music', 0, 0.47, true)
  for (const event of events) add(event[1], event[0], 0.76)
  const pcm = Buffer.alloc(data.length * 2)
  for (let j = 0; j < data.length; j++) {
    const fade = Math.min(1, (data.length - j) / (sampleRate * 0.38), j / (sampleRate * 0.03))
    pcm.writeInt16LE(Math.round(Math.tanh(data[j] * 1.4) * fade * 32200), j * 2)
  }
  return pcm
}
async function clip(p, idea) {
  const file = path.join(output, idea.name + '.mp4')
  const raw = path.join(temp, idea.name + '-raw.mp4')
  await p.evaluate(
    ({ idea, fps, moves, routes }) => {
      const u = gameForTest
      while (u.profile.unlocked() < idea.index) {
        const n = u.profile.unlocked()
        u.start(n, false, true)
        for (const m of routes[n]) {
          u.makeMove(m, 0)
          while (u.fx) u.advance(550)
        }
        if (u.modal !== 'win') throw Error('演示关卡准备失败')
      }
      u.start(idea.index, false, true)
      u.profile.data.prefs.autoHint = false
      u.guide = -1
      u.advance(800)
      const video = document.createElement('canvas')
      video.width = 1080
      video.height = 1920
      const ctx = video.getContext('2d', { alpha: false })
      const W = 390,
        H = (390 * 16) / 9
      ctx.scale(1080 / W, 1080 / W)
      const center = W / 2
      const actions = []
      let time = 0,
        index = 0,
        phase = 'open',
        stepStart = 0
      u.audio.effect = (id) => actions.push([time, id])
      function set(state) {
        phase = state
        stepStart = time
      }
      function finger(m, q) {
        const board = u.layout.board
        const h = m < 10,
          n = (m >> 1) % 5,
          d = m % 2 ? 1 : -1
        const x = board.x + u.layout.step * (h ? 2.5 + q * 0.86 * d : n + 0.5)
        const y = board.y + u.layout.step * (h ? n + 0.5 : 2.5 + q * 0.86 * d)
        return { clientX: x + u.v.x, clientY: y + u.v.y, identifier: 1 }
      }
      function txt(text, x, y, size, color, max) {
        ctx.font = '900 ' + size + 'px "Microsoft YaHei",sans-serif'
        ctx.textBaseline = 'middle'
        ctx.textAlign = 'center'
        ctx.fillStyle = color
        ctx.fillText(text, x, y, max || 354)
      }
      function circle(x, y, r, fill, edge, line = 2) {
        ctx.beginPath()
        ctx.arc(x, y, r, 0, Math.PI * 2)
        ctx.fillStyle = fill
        ctx.fill()
        if (edge) {
          ctx.strokeStyle = edge
          ctx.lineWidth = line
          ctx.stroke()
        }
      }
      function block(x, y, w, h, r, color) {
        ctx.beginPath()
        ctx.roundRect(x, y, w, h, r)
        ctx.fillStyle = color
        ctx.fill()
      }
      function show(i) {
        time = i / fps
        let elapsed = time - stepStart
        let marker = null
        if (phase === 'open' && elapsed >= idea.start) {
          set('start')
          u.guide = moves[index].id
        } else if (phase === 'start') {
          const m = moves[index].id
          const a = Math.min(1, elapsed / idea.swipe)
          const k = Math.max(0, Math.min(1, (a - 0.2) / 0.72))
          const q = k * k * (3 - 2 * k)
          const t = finger(m, q)
          marker = { x: t.clientX, y: t.clientY + 33, q }
          if (!u.touch) u.touchStart({ changedTouches: [finger(m, 0)] })
          if (q > 0) u.touchMove({ changedTouches: [t] })
          if (a >= 1) {
            u.touchEnd({ changedTouches: [t], touches: [] })
            set('moving')
          }
        } else if (phase === 'moving' && !u.fx) {
          if (u.modal === 'win') set('over')
          else set('between')
        } else if (phase === 'between' && elapsed >= idea.wait) {
          index++
          u.guide = moves[index].id
          set('start')
        }
        u.advance((1000 / fps) * (phase === 'moving' ? idea.speed : 1))
        u.render()
        const ended = u.modal === 'win'
        const gY = 33
        ctx.fillStyle = '#fff2cf'
        ctx.fillRect(0, 0, W, H)
        ctx.drawImage(u.canvas, 0, gY, W, 667)
        const gy = ctx.createLinearGradient(0, 0, 0, 106)
        gy.addColorStop(0, '#a4e8d4')
        gy.addColorStop(1, '#fff7d5')
        block(-5, -4, W + 10, 105, 0, gy)
        block(-5, 99, W + 10, 4, 2, '#efaa52')
        ctx.drawImage(u.images.title, center - 71, 5 + 1.4 * Math.sin(time * 4), 142, 44)
        for (const [x, f] of [
          [22, idea.index === 1 ? 2 : 0],
          [366, idea.index === 0 ? 1 : 3]
        ]) {
          ctx.drawImage(u.images['f' + f], x - 17, 12 + Math.sin(time * 3 + x) * 2, 35, 35)
        }
        txt(idea.title, center, 71, 25, '#124e40', 364)
        const bottom = ended ? 642 : 583
        block(-2, bottom, 395, H - bottom + 4, 0, '#104f43')
        block(0, bottom, 390, 3, 0, '#41896c')
        if (ended) {
          txt(idea.end, center, bottom + 22, 18, '#fff5c5')
        } else {
          let words =
            phase === 'open'
              ? '先想一想，你会怎么滑？'
              : phase === 'start'
                ? moves[index].desc
                : idea.tips[index]
          const indicator = phase === 'open' ? '找一找' : '第 ' + (index + 1) + ' 步'
          block(22, bottom + 20, 75, 34, 17, '#ffe584')
          txt(indicator, 59, bottom + 37, 15, '#79421b', 66)
          txt(words, 237, bottom + 37, 18, '#fffdf0', 255)
          const part = phase === 'open' ? Math.max(0, 1 - time / idea.start) : (index + 1) / moves.length
          block(27, bottom + 68, 336, 6, 3, '#387a69')
          block(27, bottom + 68, Math.max(6, 336 * part), 6, 3, phase === 'open' ? '#ffca54' : '#9ee28e')
        }
        if (marker) {
          const x = marker.x,
            y = marker.y
          circle(x, y, 20, 'rgba(255,249,207,.35)', '#fff9d2', 3)
          circle(x, y, 12, '#ffe557', '#c76723', 2.5)
          circle(x - 3, y - 4, 4, '#fffce4')
        }
        return {
          end: phase === 'over' && time - stepStart >= idea.outro,
          image: video.toDataURL('image/jpeg', 0.942).split(',')[1]
        }
      }
      window.movie = { show, actions }
    },
    {
      idea,
      fps,
      routes: levels.map((l) => Array.from(l.route, E.decode)),
      moves: Array.from(levels[idea.index].route, (ch) => ({
        id: E.decode(ch),
        desc: E.describe(E.decode(ch))
      }))
    }
  )
  const encode = spawn(
    ff,
    [
      '-v',
      'error',
      '-y',
      '-f',
      'image2pipe',
      '-framerate',
      String(fps),
      '-vcodec',
      'mjpeg',
      '-i',
      'pipe:0',
      '-an',
      '-vf',
      'scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p',
      '-color_range',
      'tv',
      '-colorspace',
      'bt709',
      '-color_trc',
      'bt709',
      '-color_primaries',
      'bt709',
      '-c:v',
      'libx264',
      '-crf',
      '16',
      '-preset',
      'veryfast',
      '-threads',
      '4',
      '-pix_fmt',
      'yuv420p',
      raw
    ],
    { windowsHide: true, stdio: ['pipe', 'ignore', 'inherit'] }
  )
  const exit = once(encode, 'exit')
  let frames = 0
  try {
    for (let i = 0; i < fps * 19; i++) {
      const frame = await p.evaluate((i) => movie.show(i), i)
      if (!encode.stdin.write(Buffer.from(frame.image, 'base64'))) await once(encode.stdin, 'drain')
      frames++
      if (frame.end) break
    }
  } finally {
    encode.stdin.end()
  }
  if ((await exit)[0] !== 0 || frames >= fps * 19) throw Error('无法录制 ' + idea.name)
  const actions = await p.evaluate(() => movie.actions)
  if (!actions.some((v) => v[1] === 'done')) throw Error('未通关')
  const pcm = mix(actions, frames / fps)
  const a = spawnSync(
    ff,
    [
      '-v',
      'error',
      '-y',
      '-i',
      raw,
      '-f',
      's16le',
      '-ar',
      String(sampleRate),
      '-ac',
      '1',
      '-i',
      'pipe:0',
      '-c:v',
      'copy',
      '-c:a',
      'aac',
      '-b:a',
      '128k',
      '-movflags',
      '+faststart',
      file
    ],
    { input: pcm, windowsHide: true }
  )
  if (a.status !== 0) throw Error(a.stderr?.toString() || '音频合并失败')
  console.log(idea.name, '帧数', frames, '时长', (frames / fps).toFixed(2), '秒，音效数', actions.length)
  fs.unlinkSync(raw)
}
async function main() {
  fs.mkdirSync(output, { recursive: true })
  const file = path.join(temp, 'movie.html')
  fs.writeFileSync(file, build(true))
  const b = await chromium.launch({ channel: 'chrome', headless: true })
  try {
    const p = await b.newPage({ viewport: { width: 390, height: 667 }, deviceScaleFactor: 3 })
    await p.addInitScript(() => {
      window.requestAnimationFrame = () => 1
    })
    await p.goto(pathToFileURL(file).href)
    await p.waitForFunction(
      () => window.gameForTest && gameForTest.page === 'home',
      {},
      { polling: 50, timeout: 8000 }
    )
    for (const idea of ideas) await clip(p, idea)
  } finally {
    await b.close()
    fs.unlinkSync(file)
  }
  fs.rmdirSync(temp)
}
main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
