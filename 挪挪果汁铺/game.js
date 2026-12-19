'use strict'

// 微信小游戏主入口。第一个 wx.createCanvas() 是游戏主屏。
const { Game } = require('./js/main')
const game = new Game(wx)
game.boot()
