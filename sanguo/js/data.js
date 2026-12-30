/* The world in AD 200: lords, cities, roads, officers. Only data. */
export const SEASONS = ['Spring 春', 'Summer 夏', 'Autumn 秋', 'Winter 冬'];

export const LORDS = {
  liubei:   { name: 'Liu Bei', zh: '刘备', flag: '备', color: '#2f7d46', gold: 900, food: 9000, play: 'Hard', about: 'Two small cities between giants, but Guan Yu, Zhang Fei and Zhao Yun ride with him, and a sleeping dragon lives nearby.' },
  caocao:   { name: 'Cao Cao', zh: '曹操', flag: '曹', color: '#2f58a8', gold: 1500, food: 16000, play: 'Easy', about: 'Holds the emperor and the central plain. The most officers and soldiers, and enemies on every side.' },
  sunquan:  { name: 'Sun Quan', zh: '孙权', flag: '孙', color: '#b8322a', gold: 1200, food: 12000, play: 'Medium', about: 'Safe behind the Yangtze with Zhou Yu at his side. Few neighbours, a long way to the north.' },
  yuanshao: { name: 'Yuan Shao', zh: '袁绍', flag: '袁', color: '#a87410', gold: 1300, food: 15000 },
  liubiao:  { name: 'Liu Biao', zh: '刘表', flag: '表', color: '#76489a', gold: 1000, food: 12000 },
  liuzhang: { name: 'Liu Zhang', zh: '刘璋', flag: '璋', color: '#1f7f83', gold: 1000, food: 12000 },
  mateng:   { name: 'Ma Teng', zh: '马腾', flag: '马', color: '#96502a', gold: 800, food: 9000 },
};

// x, y on a 1000 × 640 map; river: the battlefield there is crossed by a river
export const CITIES = {
  beiping:   { name: 'Beiping', zh: '北平', x: 735, y: 70, owner: 'yuanshao', farms: 35, trade: 35, walls: 40, soldiers: 5000 },
  ye:        { name: 'Ye', zh: '邺', x: 630, y: 165, owner: 'yuanshao', farms: 60, trade: 55, walls: 60, soldiers: 9000, river: true },
  changan:   { name: "Chang'an", zh: '长安', x: 350, y: 265, owner: 'mateng', farms: 45, trade: 45, walls: 65, soldiers: 8500 },
  luoyang:   { name: 'Luoyang', zh: '洛阳', x: 505, y: 265, owner: 'caocao', farms: 40, trade: 50, walls: 60, soldiers: 6000, river: true },
  xuchang:   { name: 'Xuchang', zh: '许昌', x: 615, y: 290, owner: 'caocao', farms: 60, trade: 55, walls: 50, soldiers: 8500 },
  xiapi:     { name: 'Xiapi', zh: '下邳', x: 785, y: 285, owner: 'caocao', farms: 45, trade: 45, walls: 45, soldiers: 5000, river: true },
  xinye:     { name: 'Xinye', zh: '新野', x: 515, y: 362, owner: 'liubei', farms: 40, trade: 40, walls: 40, soldiers: 5500 },
  runan:     { name: 'Runan', zh: '汝南', x: 660, y: 390, owner: 'liubei', farms: 45, trade: 35, walls: 35, soldiers: 4500 },
  hanzhong:  { name: 'Hanzhong', zh: '汉中', x: 300, y: 372, owner: 'liuzhang', farms: 40, trade: 30, walls: 60, soldiers: 5000 },
  xiangyang: { name: 'Xiangyang', zh: '襄阳', x: 465, y: 446, owner: 'liubiao', farms: 55, trade: 55, walls: 65, soldiers: 7000, river: true },
  jiangling: { name: 'Jiangling', zh: '江陵', x: 440, y: 535, owner: 'liubiao', farms: 50, trade: 45, walls: 45, soldiers: 5000, river: true },
  chengdu:   { name: 'Chengdu', zh: '成都', x: 170, y: 490, owner: 'liuzhang', farms: 70, trade: 55, walls: 55, soldiers: 6500 },
  chaisang:  { name: 'Chaisang', zh: '柴桑', x: 690, y: 530, owner: 'sunquan', farms: 45, trade: 45, walls: 45, soldiers: 5500, river: true },
  jianye:    { name: 'Jianye', zh: '建业', x: 830, y: 438, owner: 'sunquan', farms: 60, trade: 60, walls: 55, soldiers: 7500, river: true },
};

export const ROADS = [['beiping', 'ye'], ['beiping', 'xiapi'], ['ye', 'luoyang'], ['ye', 'xuchang'], ['xiapi', 'xuchang'], ['xiapi', 'jianye'], ['luoyang', 'xuchang'],
  ['luoyang', 'changan'], ['luoyang', 'xinye'], ['xuchang', 'runan'], ['xuchang', 'xinye'], ['xinye', 'runan'], ['xinye', 'xiangyang'], ['runan', 'jianye'], ['runan', 'chaisang'],
  ['xiangyang', 'jiangling'], ['xiangyang', 'hanzhong'], ['jiangling', 'chaisang'], ['jiangling', 'chengdu'], ['chaisang', 'jianye'], ['hanzhong', 'changan'], ['hanzhong', 'chengdu']];
export const NEAR = {};
for (const [a, b] of ROADS) { (NEAR[a] ||= []).push(b); (NEAR[b] ||= []).push(a); }

export const TYPES = {
  cavalry: { name: 'Cavalry', zh: '骑', move: 6, range: 1, beats: 'archer' },
  spear:   { name: 'Spearmen', zh: '枪', move: 4, range: 1, beats: 'cavalry' },
  archer:  { name: 'Archers', zh: '弓', move: 4, range: 2, beats: 'spear' },
};

// id, name, 中文, war, intellect, leadership, unit, lord ('' = nobody yet), city, loyalty
const rows = `
liubei|Liu Bei|刘备|73|75|80|spear|liubei|xinye|100
guanyu|Guan Yu|关羽|97|75|95|cavalry|liubei|xinye|100
zhangfei|Zhang Fei|张飞|98|35|86|spear|liubei|runan|100
zhaoyun|Zhao Yun|赵云|96|76|91|cavalry|liubei|xinye|98
mizhu|Mi Zhu|糜竺|32|70|35|archer|liubei|runan|95
jianyong|Jian Yong|简雍|34|72|40|archer|liubei|runan|92
caocao|Cao Cao|曹操|72|91|96|cavalry|caocao|xuchang|100
xiahoudun|Xiahou Dun|夏侯惇|90|58|88|spear|caocao|luoyang|98
xiahouyuan|Xiahou Yuan|夏侯渊|91|55|86|archer|caocao|luoyang|97
zhangliao|Zhang Liao|张辽|92|78|93|cavalry|caocao|xiapi|90
xuchu|Xu Chu|许褚|96|36|65|spear|caocao|xuchang|97
caoren|Cao Ren|曹仁|86|62|89|spear|caocao|xiapi|97
guojia|Guo Jia|郭嘉|15|98|46|archer|caocao|xuchang|95
xunyu|Xun Yu|荀彧|14|95|52|archer|caocao|xuchang|88
xuhuang|Xu Huang|徐晃|90|74|88|spear|caocao|luoyang|90
lidian|Li Dian|李典|77|80|78|archer|caocao|xiapi|90
sunquan|Sun Quan|孙权|67|80|76|cavalry|sunquan|jianye|100
zhouyu|Zhou Yu|周瑜|71|96|97|archer|sunquan|chaisang|98
taishici|Taishi Ci|太史慈|93|66|82|archer|sunquan|chaisang|93
huanggai|Huang Gai|黄盖|83|69|79|spear|sunquan|jianye|96
chengpu|Cheng Pu|程普|79|74|84|spear|sunquan|chaisang|94
lusu|Lu Su|鲁肃|56|92|80|archer|sunquan|jianye|94
zhoutai|Zhou Tai|周泰|91|48|76|spear|sunquan|jianye|96
zhangzhao|Zhang Zhao|张昭|10|86|30|archer|sunquan|jianye|88
yuanshao|Yuan Shao|袁绍|69|68|80|cavalry|yuanshao|ye|100
yanliang|Yan Liang|颜良|93|42|79|cavalry|yuanshao|ye|88
wenchou|Wen Chou|文丑|94|25|78|cavalry|yuanshao|ye|88
zhanghe|Zhang He|张郃|89|72|89|spear|yuanshao|beiping|72
jushou|Ju Shou|沮授|33|90|78|archer|yuanshao|beiping|82
tianfeng|Tian Feng|田丰|28|93|66|archer|yuanshao|ye|74
liubiao|Liu Biao|刘表|50|71|62|archer|liubiao|xiangyang|100
huangzhong|Huang Zhong|黄忠|93|60|85|archer|liubiao|jiangling|72
weiyan|Wei Yan|魏延|92|67|80|spear|liubiao|jiangling|62
wenpin|Wen Pin|文聘|82|58|79|spear|liubiao|xiangyang|84
caimao|Cai Mao|蔡瑁|68|71|76|archer|liubiao|xiangyang|82
liuzhang|Liu Zhang|刘璋|32|44|38|spear|liuzhang|chengdu|100
yanyan|Yan Yan|严颜|83|68|79|archer|liuzhang|chengdu|84
zhangren|Zhang Ren|张任|85|75|84|archer|liuzhang|hanzhong|90
fazheng|Fa Zheng|法正|47|94|76|archer|liuzhang|chengdu|58
liyan|Li Yan|李严|81|80|78|spear|liuzhang|hanzhong|70
mateng|Ma Teng|马腾|82|51|82|cavalry|mateng|changan|100
machao|Ma Chao|马超|97|44|87|cavalry|mateng|changan|96
pangde|Pang De|庞德|94|64|81|cavalry|mateng|changan|84
hansui|Han Sui|韩遂|70|75|78|cavalry|mateng|changan|68
zhugeliang|Zhuge Liang|诸葛亮|38|100|95|archer||xinye|90
xushu|Xu Shu|徐庶|64|93|84|spear||xinye|80
zhoucang|Zhou Cang|周仓|85|38|58|spear||runan|85
pangtong|Pang Tong|庞统|34|97|79|archer||xiangyang|75
huangyueying|Huang Yueying|黄月英|30|91|68|archer||xiangyang|80
simayi|Sima Yi|司马懿|63|96|97|cavalry||luoyang|65
jiaxu|Jia Xu|贾诩|48|97|80|archer||changan|68
ganning|Gan Ning|甘宁|94|66|84|cavalry||jiangling|75
lumeng|Lu Meng|吕蒙|81|89|90|spear||jianye|80
luxun|Lu Xun|陆逊|69|95|95|archer||chaisang|80
chendeng|Chen Deng|陈登|62|85|76|archer||xiapi|72
tianyu|Tian Yu|田豫|76|79|82|cavalry||beiping|74`.trim().split('\n');
export const OFFICERS = {};
for (const r of rows) {
  const [id, name, zh, war, int, lead, unit, lord, city, loyalty] = r.split('|');
  OFFICERS[id] = { id, name, zh, war: +war, int: +int, lead: +lead, unit, lord, city, loyalty: +loyalty };
}
