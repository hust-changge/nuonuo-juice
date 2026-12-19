'use strict'
// 构建可独立部署的手机试玩页。只处理下列游戏模块和素材，不从原生工程带入广告配置。
const fs = require('fs')
const path = require('path')
const { build } = require('./build-preview.cjs')
const terser = require('terser')
const root = path.resolve(__dirname, '../../挪挪果汁铺')
const out = path.resolve(process.argv[2] || path.join(__dirname, '../跨网络试玩/网页版'))
const pack = {}
function include(name) {
  pack[name] = fs.readFileSync(path.join(root, name))
}
include('game.js')
for (const mod of ['audio','board','dialogs','engine','levels','main','paint','profile','screens']) {
  include('js/' + mod + '.js')
}
pack['js/config.js'] = Buffer.from("module.exports={storageKey:'nuonuo.juice.progress.v1'}")
pack['js/ads.js'] = Buffer.from('module.exports={createVideo:()=>({available:()=>false,busy:()=>false,preload(){},show:()=>false})}')
for (const name of ['cat','garden','shop','star','title','f0','f1','f2','f3','drink0','drink1','drink2','drink3','drink4','drink5','drink6']) {
  include('images/' + name + '.png')
}
for (const name of ['bonus','done','music','over','pop0','pop1','pop2','pop3','pop4','return','slide','tap']) {
  include('audio/' + name + '.wav')
}
async function publishable() {
  const music = pack['audio/music.wav']
  const data = 'data:audio/wav;base64,' + music.toString('base64')
  const base = build(false,pack)
  if(!base.includes(data)) throw Error('音乐资源未完整生成')
  // 背景音乐默认关闭，开启时才请求。设备支持轻震时保留反馈。
  const js = base.split('<script>')[1].split('</script>')[0].replace(data,'./music.wav')
    .replace('createCanvas: () => canvas,', "createCanvas: () => canvas,vibrateShort: ({type})=>{if(navigator.vibrate)navigator.vibrate(type==='medium'?18:9)},")
    .replace('canvas.setPointerCapture(e.pointerId)', 'if(canvas.setPointerCapture) { try{canvas.setPointerCapture(e.pointerId)}catch(e){} }')
  const result = await terser.minify(js, {ecma:2017, compress:{passes:2}, mangle:true, output:{comments:false,inline_script:true}})
  if (result.error) throw result.error
  if (!result.code || /gameForTest|wxTest|adunit-|touristappid|createRewardedVideoAd|sourceMappingURL|[a-z]:\\\\Users\\\\/i.test(result.code)) {
    throw Error('生成文件检查失败')
  }
  const html = `<!doctype html>
<html lang="zh-CN"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<meta name="theme-color" content="#85dcd2">
<meta name="referrer" content="no-referrer">
<meta name="robots" content="noindex,nofollow,noarchive">
<meta name="description" content="滑动一整行或一整列水果，连成三个就能消除。来挪挪果汁铺完成 15 份果汁订单！">
<title>挪挪果汁铺 · 水果消除</title>
<link rel="icon" href="./icon.png" type="image/png">
<link rel="apple-touch-icon" href="./icon.png">
<style>
*{box-sizing:border-box}html,body{margin:0;overflow:hidden;overscroll-behavior:none}
body{height:100vh;height:100dvh;display:grid;place-items:center;background:#d7f1de radial-gradient(#9fc9b5 1px,transparent 1.5px) 0 0/20px 20px;color:#164d43;font-family:system-ui,"Microsoft YaHei",sans-serif}
canvas{display:block;width:min(100vw,52vh);width:min(100vw,52dvh);height:100vh;height:100dvh;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;cursor:grab;box-shadow:0 0 46px #235d432b}
canvas:active{cursor:grabbing}@media(max-width:640px){canvas{width:100vw;height:100dvh}}
#opening{position:fixed;text-align:center;max-width:90vw;font-size:16px;line-height:1.75}#opening strong{display:block;font-size:26px;letter-spacing:2px}#opening img{width:84px;height:84px;border-radius:22px}#opening a{color:inherit}
</style></head><body>
<div id="opening" role="status"><img src="./icon.png" alt=""><strong>挪挪果汁铺</strong><span id="tip">正在摆好水果…</span><noscript>请使用支持 JavaScript 的手机浏览器打开。</noscript></div>
<canvas aria-label="挪挪果汁铺，滑动一行或一列，三个同色水果连在一起就能消除"></canvas>
<script>window.setTimeout(function(){var a=document.getElementById('tip');if(a)a.innerHTML='加载有点慢，试试<a href="./">重新打开</a>'},15000)</script>
<script>${result.code}
;document.getElementById('opening').remove()</script>
</body></html>`
  fs.mkdirSync(out,{recursive:true})
  fs.writeFileSync(path.join(out,'index.html'),html)
  fs.writeFileSync(path.join(out,'music.wav'),music)
  fs.copyFileSync(path.join(__dirname,'../发布素材/果汁铺头像.png'),path.join(out,'icon.png'))
  fs.writeFileSync(path.join(out,'robots.txt'),'User-agent: *\nDisallow: /\n')
  console.log('Web build',Buffer.byteLength(html),'bytes',out)
}
publishable().catch(err=>{console.error(err.message);process.exitCode=1})
