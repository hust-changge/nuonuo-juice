'use strict'
// 仅检查本地编译。从不上传、不读取密钥、不请求预览二维码。
// 另行安装微信 miniprogram-ci 后使用。本脚本和依赖均不进入小游戏目录。
const path = require('path')
const fs = require('fs')
const os = require('os')
const ci = require('miniprogram-ci')
const root = process.argv[2] ? path.resolve(process.argv[2]) : path.resolve(__dirname, '../../挪挪果汁铺')
const conf = JSON.parse(fs.readFileSync(path.join(root, 'project.config.json'), 'utf8'))
if (conf.compileType !== 'game') throw Error('需要微信小游戏项目')
// WebProject 只使用本地项目属性。指定小游戏类型，避免构造上传用的 CIProject。
const project = new ci.WebProject({
  projectPath: root,
  ignores: ['node_modules/**/*']
})
project.type = 'miniGame'
project.appid = conf.appid
ci.getCompiledResult(
  {
    project,
    version: '1.0.0',
    desc: '本地编译验证',
    setting: { es6: conf.setting.es6, es7: conf.setting.enhance, minifyJS: conf.setting.minified },
    onProgressUpdate: () => {}
  },
  path.join(os.tmpdir(), 'nuonuo-local-compiled.zip')
)
  .then((result) => {
    const files = Object.keys(result)
    if (!files.some((f) => f.endsWith('game.js')) || !files.includes('game.json'))
      throw Error('缺少小游戏入口')
    const game = JSON.parse(result['game.json'].toString())
    if (game.__warning__) throw Error(game.__warning__)
    if (game.deviceOrientation !== 'portrait') throw Error('方向配置异常')
    console.log(
      '本地编译完成',
      files.length,
      '个文件',
      files.reduce((n, f) => n + Buffer.byteLength(result[f]), 0),
      '字节'
    )
    console.log(files)
    process.exit(0)
  })
  .catch((error) => {
    console.error(error)
    process.exit(1)
  })
