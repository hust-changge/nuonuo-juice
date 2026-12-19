'use strict'

// goals 数组顺序为草莓、橙子、梨、葡萄。par 是三星的步数上限。
// route 是逐关验证的可行路径。只用于主动请求的提示和自动化回放。
const levels = [
  {
    name: '莓橙搭档',
    goals: [6, 6, 0, 0],
    limit: 6,
    par: 3,
    rows: ['21303', '30210', '03102', '20212', '02120'],
    seed: 765826,
    route: 'FEG'
  },
  {
    name: '青梨葡萄',
    goals: [0, 0, 8, 7],
    limit: 8,
    par: 4,
    rows: ['21001', '32022', '33210', '01212', '22033'],
    seed: 676902,
    route: 'OCOA'
  },
  {
    name: '莓梨清露',
    goals: [9, 0, 9, 0],
    limit: 8,
    par: 4,
    rows: ['03230', '31201', '32112', '22130', '03312'],
    seed: 543063,
    route: 'HKO'
  },
  {
    name: '橙香葡萄',
    goals: [0, 11, 0, 10],
    limit: 8,
    par: 4,
    rows: ['22030', '12332', '00213', '13101', '23013'],
    seed: 744347,
    route: 'RMFP'
  },
  {
    name: '双果气泡',
    goals: [0, 12, 12, 0],
    limit: 10,
    par: 5,
    rows: ['02310', '30021', '03323', '11313', '03121'],
    seed: 42703,
    route: 'OSENH'
  },
  {
    name: '紫莓苏打',
    goals: [13, 0, 0, 12],
    limit: 10,
    par: 5,
    rows: ['20331', '31321', '01013', '12312', '13321'],
    seed: 203049,
    route: 'OCGO'
  },
  {
    name: '香梨甜橙',
    goals: [0, 13, 14, 0],
    limit: 9,
    par: 5,
    rows: ['03003', '30031', '10202', '02322', '13113'],
    seed: 979253,
    route: 'PROB'
  },
  {
    name: '莓果特调',
    goals: [12, 0, 0, 12],
    limit: 9,
    par: 5,
    rows: ['23312', '32010', '12230', '13202', '21122'],
    seed: 773818,
    route: 'HPOFI'
  },
  {
    name: '葡萄冰梨',
    goals: [0, 0, 15, 15],
    limit: 11,
    par: 6,
    rows: ['10321', '22033', '33221', '12103', '21130'],
    seed: 659802,
    route: 'LMQOD'
  },
  {
    name: '莓橙冰露',
    goals: [17, 16, 0, 0],
    limit: 11,
    par: 6,
    rows: ['13310', '23031', '10332', '21012', '02201'],
    seed: 364368,
    route: 'LNGFF'
  },
  {
    name: '紫霞橙光',
    goals: [0, 17, 0, 18],
    limit: 11,
    par: 6,
    rows: ['23323', '32031', '01102', '33020', '23311'],
    seed: 738631,
    route: 'QLHKK'
  },
  {
    name: '青梨红莓',
    goals: [18, 0, 19, 0],
    limit: 12,
    par: 6,
    rows: ['03032', '12130', '01011', '30322', '30123'],
    seed: 625388,
    route: 'EGCLJ'
  },
  {
    name: '落日甜橙',
    goals: [0, 19, 21, 0],
    limit: 12,
    par: 7,
    rows: ['30030', '32201', '12312', '33003', '30101'],
    seed: 344321,
    route: 'QPKGKB'
  },
  {
    name: '紫玉冰沙',
    goals: [0, 0, 23, 22],
    limit: 13,
    par: 7,
    rows: ['33200', '01002', '10133', '11020', '23312'],
    seed: 106312,
    route: 'OOSHEQ'
  },
  {
    name: '招牌莓橙',
    goals: [26, 26, 0, 0],
    limit: 14,
    par: 8,
    rows: ['00302', '22133', '23311', '30231', '10322'],
    seed: 452950,
    route: 'PDQPFFO'
  }
]
const fruits = [
  { name: '草莓', color: '#ef5061', ink: '#bc3442' },
  { name: '橙子', color: '#ffab23', ink: '#b0580e' },
  { name: '梨', color: '#95c23c', ink: '#477825' },
  { name: '葡萄', color: '#9970e3', ink: '#6944a0' }
]
// 每做完三张新订单收录一杯。对应图鉴中的五款手绘杯子。
const recipes = [
  { name: '莓梨清露', text: '草莓配青梨，第一口微甜。', colors: ['#a6d765', '#ff7879'], topping: 0 },
  { name: '紫莓苏打', text: '小气泡托起一整颗草莓。', colors: ['#8d69d2', '#fa859b'], topping: 3 },
  { name: '葡萄冰梨', text: '一半冰梨，一半紫葡萄。', colors: ['#9ad9ac', '#9578dd'], topping: 2 },
  { name: '青梨红莓', text: '红莓沙冰，盖上一朵奶泡。', colors: ['#f25277', '#fbc0b0'], topping: 0 },
  { name: '招牌莓橙', text: '一杯装下果园里的落日。', colors: ['#ffc43e', '#fb6356'], topping: 1 }
]
module.exports = { levels, fruits, recipes }
