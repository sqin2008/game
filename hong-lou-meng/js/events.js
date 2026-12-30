/* The story: one event at the end of each season (turn 0 = spring of year 1), after episodes of the novel. The first whose
 * when() holds is told. Each choice says what it does in fx (see apply() in game.js): silver, face, harmony, scandal, merit,
 * allHealth, bond {who: n}, health {who: n}, left {who: died|married|dismissed|nun}, flag. needs: {who, bond} or {silver} or {face}. */
const here = (...ids) => (s) => ids.every((p) => s.hero === p || !s.people[p].left);
const not = (h) => (s) => s.hero !== h;
const both = (a, b) => (s) => a(s) && b(s);

export const EVENTS = [
  { turn: 0, id: 'visit', name: ['The Consort Comes Home', '元妃省亲'], who: ['yuanchun', 'jiamu'],
    title: [['Lanterns light the garden for a daughter’s one night home', 'Tears fall behind the curtain where a family may not touch'], ['天上人间诸景备', '珠帘绣幕泪痕多']],
    text: ['Consort Yuanchun is allowed one evening at home. The lanterns are ready, the boats are ready, and the bill is not small. “Next time,” she whispers to her grandmother, “do not spend so much.”', '元宵佳节，圣上恩准贵妃归省。园中灯火相映，细乐声喧，说不尽太平气象。贵妃执贾母之手，垂泪道：“倘明岁天恩仍许归省，不可如此奢华靡费了。”'],
    choices: [
      { label: ['Spare nothing', '极尽铺张'], fx: { silver: -800, face: 14, scandal: 4, bond: { jiamu: 6 } }, after: ['The whole capital talks of the lanterns for a month. So do your creditors.', '满城争说贾府灯火，债主们也记下了。'] },
      { label: ['Keep it warm and simple', '从简而情真'], fx: { silver: -350, face: 5, harmony: 3, bond: { yuanchun: 15 } }, after: ['She names the courtyards herself, and has every girl write a poem. She leaves in tears, but smiling.', '贵妃亲题园中匾额，又命姊妹各赋一诗，临去含泪而笑。'] }] },
  { turn: 1, id: 'flowers', name: ['Daiyu Buries the Flowers', '黛玉葬花'], who: ['daiyu', 'baoyu'], when: here('daiyu'),
    title: [['A silk bag gathers petals that the wind had thrown away', 'Behind the hill a listener weeps for every one'], ['埋香冢飞燕泣残红', '隔花人听曲暗伤神']],
    text: ['Someone shut a gate on Daiyu last night, and she thinks it was meant. This morning she is alone behind the hill with a hoe and a silk bag, burying fallen petals and singing: “This year I bury you; who will bury me?”', '黛玉昨夜叩门不应，错疑在宝玉身上。今日独往山坡后，荷锄携囊，掩埋落花，口内吟道：“侬今葬花人笑痴，他年葬侬知是谁？”'],
    choices: [
      { label: ['Go and explain the misunderstanding', '亲去分解误会'], fx: { bond: { daiyu: 14 }, health: { daiyu: 6 } }, after: ['It was a sleepy maid and a bolted door, nothing more. By evening she is teasing everyone again.', '原是丫鬟贪睡，不曾听真。黛玉释然，至晚间又打趣众人了。'] },
      { label: ['Send her bird’s-nest soup and a doctor', '送燕窝，延医诊脉'], fx: { silver: -200, bond: { daiyu: 5 }, health: { daiyu: 14 } }, after: ['She drinks the soup because it was sent with kindness, and sleeps through the night.', '黛玉感念盛情，日日进燕窝一盏，夜间咳嗽渐稀。'] },
      { label: ['Leave her to her verses', '由她去罢'], fx: { bond: { daiyu: -6 }, health: { daiyu: -8 } }, after: ['The song is copied out and passed from hand to hand. She coughs all night.', '一篇《葬花吟》传遍园中，她却咳了一夜。'] }] },
  { turn: 2, id: 'granny', name: ['Granny Liu Tours the Garden', '刘姥姥进大观园'], who: ['liulaolao', 'jiamu', 'xifeng'],
    title: [['An old woman from the fields sets all the ladies laughing', 'One dish of aubergine would feed her village for a year'], ['村姥姥是信口开河', '史太君两宴大观园']],
    text: ['Granny Liu has walked in from the country with a sack of new squash and beans to say thank you for last year’s silver. Grandmother is bored and wants to see her. The maids are already sticking chrysanthemums in her hair.', '刘姥姥自乡间来，背了一口袋枣子倭瓜，谢去年济助之恩。贾母正想个积古的老人家说话。丫鬟们早把菊花横三竖四插了她一头。'],
    choices: [
      { label: ['Welcome her, and send her home with silver', '盛情款待，厚赠而归'], fx: { silver: -220, harmony: 6, merit: 3, bond: { liulaolao: 30, jiamu: 5 } }, after: ['“I’m an old fool,” she says at the gate, “but I know who my friends are.”', '刘姥姥千恩万谢，出门叹道：“礼出大家，这恩情我记一辈子。”'] },
      { label: ['Let the maids have their fun with her', '由众人取笑一回'], fx: { harmony: 8, scandal: 2, bond: { liulaolao: -5, jiamu: 4 } }, after: ['The whole hall laughs until it hurts. She laughs too, a little later than the others.', '满屋笑得东倒西歪。她也跟着笑，只比众人慢了一步。'] },
      { label: ['Give her a meal and see her out', '赏饭一餐，打发回去'], fx: { merit: -1, face: 1, bond: { liulaolao: -10 } }, after: ['She leaves the squash behind on the step.', '她去了，那口袋倭瓜还留在阶下。'] }] },
  { turn: 3, id: 'snow', name: ['Roast Venison in the Snow', '芦雪庵赏雪'], who: ['xiangyun', 'baoyu', 'liwan'],
    title: [['The world is glass, and red plum burns against the white', 'Pink-cheeked girls roast venison and rhyme with greasy hands'], ['琉璃世界白雪红梅', '脂粉香娃割腥啖膻']],
    text: ['A foot of snow, and Xiangyun has got hold of a haunch of fresh venison. The young people want the reed cottage by the river, a stove, wine, and the whole day for linked verse.', '一夜大雪，积了一尺多厚。湘云得了一块鲜鹿肉，与宝玉计议，要在芦雪庵拢炉烧烤，联句作诗，闹他一日。'],
    choices: [
      { label: ['Send wine and join them', '送酒助兴，同去联句'], fx: { silver: -150, harmony: 7, bond: { xiangyun: 10, baoyu: 6, baochai: 5, daiyu: 5, tanchun: 5 }, health: { daiyu: -4 } }, after: ['“Only a true scholar,” says Xiangyun with her mouth full, “can be this natural.”', '湘云笑道：“是真名士自风流！我们这会子腥膻大吃大嚼，回来却是锦心绣口。”'] },
      { label: ['Tell them to stay by the fire', '天寒，命各自回房'], fx: { harmony: -4, bond: { xiangyun: -6, baoyu: -4 }, health: { daiyu: 6 }, allHealth: 2 }, after: ['Everyone is warm, dry and bored.', '人人暖和，只是少了一段佳话。'] }] },
  { turn: 4, id: 'curse', name: ['The Five Demons', '魇魔法叔嫂逢五鬼'], who: ['baoyu', 'xifeng'],
    title: [['A paper doll beneath the bed turns two sound minds to raving', 'A scabby monk rubs clean the jade and hands it back alive'], ['魇魔法叔嫂逢五鬼', '通灵玉蒙蔽遇双真']],
    text: ['Baoyu and Xifeng have both fallen raving mad on the same day. Doctors shake their heads. A maid has found a paper doll full of needles, and it points toward Concubine Zhao’s rooms.', '宝玉与凤姐同日发狂，寻死觅活，太医束手。有丫鬟在床下拾得纸人一个，上钉五鬼，细究起来，竟与赵姨娘房中有些干系。'],
    choices: [
      { label: ['Pay for every doctor and priest in town', '遍请名医僧道'], fx: { silver: -450, health: { baoyu: -5, xifeng: -8 }, bond: { jiamu: 8, wangfuren: 6 } }, after: ['On the thirty-third day two ragged holy men appear at the gate, and both patients ask for rice soup.', '至第三十三日，有一僧一道登门持诵，二人方渐渐醒来，索要米汤。'] },
      { label: ['Search the concubine’s rooms', '彻查赵姨娘'], fx: { silver: -200, harmony: -8, scandal: -6, health: { baoyu: -12, xifeng: -14 }, bond: { tanchun: -8, xifeng: 8 } }, after: ['The witch who sold the doll is handed to the magistrate. Tanchun does not leave her room for days.', '卖符的马道婆送官究治。探春闭门数日不出。'] },
      { label: ['Burn the doll and say nothing', '焚去纸人，秘而不宣'], fx: { silver: -200, scandal: 8, health: { baoyu: -12, xifeng: -14 }, bond: { tanchun: 6 } }, after: ['They recover. Everyone knows, and nobody says so.', '二人总算好了。人人心里明白，人人嘴上不说。'] }] },
  { turn: 5, id: 'beating', name: ['Baoyu Is Beaten', '宝玉挨打'], who: ['jiazheng', 'baoyu', 'jiamu'],
    title: [['A jealous brother’s whisper lifts the father’s heavy hand', 'Two handkerchiefs, unmarked by ink, say all that can be said'], ['不肖种种大承笞挞', '情中情因情感妹妹']],
    text: ['A prince’s steward has come asking for a runaway actor; a maid has drowned herself; and a jealous half-brother has told Jia Zheng the worst version of both. The bamboo is out, the doors are shut.', '忠顺王府遣人来索琪官，又有金钏儿投井一事，贾环在旁添油加醋。贾政气得面如金纸，喝命关门拿大板，只叫“堵起嘴来，着实打死！”'],
    choices: [
      { label: ['Run for Grandmother', '急请贾母'], fx: { health: { baoyu: -10 }, bond: { jiamu: 8, baoyu: 10, jiazheng: -10 }, harmony: -3 }, after: ['“First beat me to death,” she calls through the window, “then beat him!” Jia Zheng kneels.', '只听窗外颤巍巍声气道：“先打死我，再打死他，岂不干净了！”贾政忙跪下。'] },
      { label: ['Let the father do his duty', '父教子，不便拦阻'], fx: { health: { baoyu: -24, daiyu: -8 }, bond: { jiazheng: 12, jiamu: -12, baoyu: -8 }, face: 6 }, after: ['The prince’s house is satisfied. Daiyu’s eyes are swollen like peaches.', '王府那边气平了。黛玉两个眼睛，肿得桃儿一般。'] },
      { label: ['Compensate the dead maid’s family', '厚恤金钏儿一家'], fx: { silver: -300, scandal: -8, merit: 1, health: { baoyu: -14 }, bond: { wangfuren: 8 } }, after: ['It does not stop the bamboo, but it closes a grave that might have spoken.', '虽未拦住板子，却了结了一桩人命官司。'] }] },
  { turn: 6, id: 'yuanyang', name: ['Yuanyang’s Oath', '鸳鸯抗婚'], who: ['jiamu', 'xifeng'],
    title: [['An old man wants the maid who holds his mother’s keys', 'She takes the scissors to her hair and swears before them all'], ['尴尬人难免尴尬事', '鸳鸯女誓绝鸳鸯偶']],
    text: ['Jia She, the elder uncle, wants his mother’s own maid Yuanyang as a concubine, and has sent his wife to arrange it. Yuanyang says she would sooner die. Everyone is looking at you.', '大老爷贾赦看上了贾母跟前的鸳鸯，遣邢夫人来说合，要讨去做小。鸳鸯道：“我是横了心的，一刀子抹死了，也不能从命！”众人都看着你。'],
    choices: [
      { label: ['Stand up for Yuanyang', '替鸳鸯出头'], fx: { harmony: 7, face: -5, merit: 1, bond: { jiamu: 12, pinger: 8 } }, after: ['Grandmother shakes with rage at her son. Yuanyang keeps her place, and the servants remember who spoke.', '贾母气得浑身乱战。鸳鸯保全，下人们都记得是谁说了话。'] },
      { label: ['Stay out of it', '推说不知'], fx: { harmony: -4, bond: { jiamu: -5 } }, after: ['She cuts her own hair before the whole family. Nobody meets anybody’s eye.', '鸳鸯当众铰发立誓，满堂无人敢则声。'] },
      { label: ['Buy the old man another girl', '另买一人与大老爷'], fx: { silver: -400, face: 3, scandal: 6 }, after: ['He takes a seventeen-year-old called Yanhong for the money, and is content.', '费银买了个十七岁的嫣红，收在屋里，大老爷方罢。'] }] },
  { turn: 7, id: 'cloak', name: ['Qingwen Mends the Cloak', '晴雯补裘'], who: ['qingwen', 'baoyu'], when: here('qingwen'),
    title: [['A spark has burnt the peacock cloak that Grandmother gave', 'All night a sick girl stitches gold by one low candle flame'], ['俏平儿情掩虾须镯', '勇晴雯病补雀金裘']],
    text: ['Baoyu has burnt a hole in the peacock-gold cloak his grandmother gave him, and must wear it tomorrow. No tailor in the city dares touch it. Qingwen, feverish and in bed, says: “Give it here.”', '宝玉将贾母所赐雀金裘烧了一个洞，明日正日子还要穿。满城织补匠人都不敢揽。晴雯病在床上，听了半日，翻身道：“拿来我瞧瞧罢。”'],
    choices: [
      { label: ['Let her do it, and send the best doctor after', '由她补去，随后延名医'], fx: { silver: -200, health: { qingwen: -10 }, bond: { qingwen: 12, jiamu: 5, baoyu: 6 } }, after: ['At four in the morning it is done. You could not find the place if you looked for it.', '直到自鸣钟敲了四下，方才补完。若不留心，再看不出来的。'] },
      { label: ['Forbid it, and tell Grandmother the truth', '不许，径向贾母实说'], fx: { health: { qingwen: 12 }, bond: { qingwen: 4, jiamu: -5, baoyu: -4 } }, after: ['Grandmother sighs over the cloak. Qingwen sleeps, and the fever breaks.', '贾母叹惜了一回。晴雯安睡一夜，热便退了。'] }] },
  { turn: 7, id: 'rent', name: ['The Bailiff’s List', '乌庄头交租'], who: ['xifeng', 'pinger'],
    title: [['Deer and sturgeon, rice and coal are carted through the snow', 'The list is long, the silver short, the bailiff hangs his head'], ['黑山村乌庄头进孝', '宁国府除夕祭宗祠']],
    text: ['The bailiff of Black Mountain village has come through the snow with a long list of game and grain, and half the silver he owes. Hail, he says, from March to August.', '黑山村乌庄头踏雪而来，交了一张长长的租单，银子却只有一半。他道：“今年年成实在不好，从三月下雨，接接连连直到八月。”'],
    choices: [
      { label: ['Believe him', '体恤佃户'], fx: { silver: 200, harmony: 4, merit: 2 }, after: ['He bows until his cap touches the snow.', '乌进孝叩头不止，帽子都沾了雪。'] },
      { label: ['Make him find the rest', '勒令补足'], fx: { silver: 600, scandal: 7, harmony: -3 }, after: ['The rest comes at New Year. Nobody asks what was sold to raise it.', '年下果然补足。卖了什么凑来的，无人去问。'] }] },
  { turn: 8, id: 'reform', name: ['Tanchun Takes the Keys', '探春理家'], who: ['tanchun', 'liwan', 'baochai'], when: here('tanchun'),
    title: [['A clever girl finds profit in the bamboo and the lotus', 'The stewards came to test her and went home without a word'], ['敏探春兴利除宿弊', '贤宝钗小惠全大体']],
    text: ['Tanchun has gone through the accounts and wants to end the double allowances for hair oil and school cakes, and to let the garden’s old women keep what they grow. The stewards say it has never been done.', '探春查了旧账，要蠲去姑娘们重支的头油脂粉、学里的点心银子，又要将园中花果竹稻交与妥当的婆子料理。管事媳妇们都道：“向无此例。”'],
    choices: [
      { label: ['Back every one of her reforms', '全力行之'], fx: { silver: 500, harmony: -6, scandal: -5, bond: { tanchun: 14 } }, after: ['Her own mother storms in to complain. Tanchun weeps, wipes her face, and signs the order.', '赵姨娘来哭闹一场。探春流泪毕，匀了脸，仍旧照例批了。'] },
      { label: ['Do it, but share the gain with the servants', '兴利而分润下人'], fx: { silver: 250, harmony: 7, scandal: -3, bond: { tanchun: 8, baochai: 10 } }, after: ['“Let everyone have a little,” says Baochai, “and nobody will spoil the flowers.”', '宝钗笑道：“大家沾带些，便无人糟踏了。”众婆子欢声鼎沸。'] },
      { label: ['Keep to the old ways', '仍循旧例'], fx: { harmony: 2, scandal: 3, bond: { tanchun: -14 } }, after: ['“If I were a man,” she says, “I should have walked out long ago.”', '探春叹道：“我但凡是个男人，可以出得去，我必早走了。”'] }] },
  { turn: 9, id: 'birthday', name: ['Asleep Among the Peonies', '湘云醉卧'], who: ['xiangyun', 'baoyu', 'qingwen'],
    title: [['She lies asleep on cold stone with the peonies for a quilt', 'By candlelight the maids draw lots, and each lot tells a fate'], ['憨湘云醉眠芍药裀', '寿怡红群芳开夜宴']],
    text: ['It is Baoyu’s birthday. Xiangyun has lost every forfeit and is asleep on a stone bench with petals in her hair and bees about her fan. Tonight the maids want to bolt the gate and have a party of their own.', '宝玉生日，湘云划拳连输，醉卧山石僻处，芍药花飞了一身，蜂蝶闹嚷嚷围着。到晚间，丫头们又凑了银子，要关了院门，私下替宝玉开夜宴。'],
    choices: [
      { label: ['Let them have their one night', '许她们尽一夜之欢'], fx: { silver: -120, harmony: 9, scandal: 3, bond: { baoyu: 8, qingwen: 8, xiangyun: 8, xiren: 5, wangfuren: -5 } }, after: ['They draw flower-lots until the fourth watch. No one ever forgets it. No one is ever all there again.', '众人占花名儿，直闹到四更。此后再想聚得这样齐全，竟不能了。'] },
      { label: ['Send round at nine to check the gates', '定更查夜，早早安歇'], fx: { harmony: -5, scandal: -4, bond: { wangfuren: 6, baoyu: -4, xiangyun: -4 } }, after: ['The lamps go out on time.', '更鼓一响，灯火便熄了。'] }] },
  { turn: 10, id: 'search', name: ['The Garden Is Searched', '抄检大观园'], who: ['wangfuren', 'tanchun', 'qingwen'],
    title: [['With lanterns and with keys they come to turn the garden out', 'One slap rings in the Autumn Hall: “We raid ourselves,” she said'], ['惑奸谗抄检大观园', '矢孤介杜绝宁国府']],
    text: ['An embroidered purse with an indecent picture has been found on a rock. Lady Wang, white with anger, wants every maid’s box opened tonight. “Great families are not killed from outside,” says Tanchun. “They begin by killing themselves.”', '山石上拾得一个绣春囊。王夫人又气又急，听了王善保家的话，要连夜抄检各房丫鬟箱笼。探春流泪道：“这样大族人家，必须先从家里自杀自灭起来，才能一败涂地！”'],
    choices: [
      { label: ['Refuse, and inquire quietly', '力阻，改为暗访'], needs: { who: 'wangfuren', bond: 55 }, fx: { harmony: 8, scandal: -4, bond: { tanchun: 10, qingwen: 12, wangfuren: -4 } }, after: ['She trusts you enough to wait. The purse’s owner is found within the week, and married off without a word.', '王夫人素信你，便依了。不出几日查明，悄悄打发了事。'] },
      { label: ['Let the search go ahead', '听凭抄检'], fx: { harmony: -14, scandal: -3, bond: { wangfuren: 8, tanchun: -8, baoyu: -14, xichun: -10 }, left: { qingwen: 'dismissed' }, health: { daiyu: -6 } }, after: ['Qingwen upends her own box on the floor. Next day she is dragged from her sickbed and sent away.', '晴雯挽着头发闯进来，将箱子底朝天一掀，尽都倒出。次日便从病榻上被拖去，撵了出去。'] },
      { label: ['Take the blame: say the purse is yours', '自认其咎，揽在己身'], fx: { face: -12, harmony: 6, scandal: 5, bond: { baoyu: 8, qingwen: 10, tanchun: 8, wangfuren: -10 } }, after: ['Lady Wang does not believe you, but she cannot say so.', '王夫人未必肯信，却也无从说破，只得罢了。'] }] },
  { turn: 11, id: 'wolf', name: ['Yingchun and the Wolf', '迎春误嫁中山狼'], who: ['yingchun', 'baoyu'], when: here('yingchun'),
    title: [['He holds an old receipt and says he took her for a debt', 'The lilac island stands with no one at its window now'], ['贾迎春误嫁中山狼', '紫菱洲空余旧轩窗']],
    text: ['Her father owes Sun Shaozu five thousand taels, and has offered him Yingchun. Those who know the man lower their voices. Yingchun says nothing; she never does.', '贾赦欠了孙绍祖五千两银子，便将迎春许他。知道底细的人都压低了声音。迎春只是不言语，她向来不言语。'],
    choices: [
      { label: ['Pay the debt and break the match', '代偿债项，退了这门亲'], needs: { silver: 900 }, fx: { silver: -900, face: -4, merit: 2, harmony: 6, bond: { yingchun: 30, baoyu: 8 } }, after: ['He settles for nine hundred and an apology. Yingchun looks up, for once, straight at you.', '孙家收了九百两，方肯退帖。迎春抬起头来，头一回正眼看着你。'] },
      { label: ['Let the marriage go ahead', '由他嫁去'], fx: { silver: 300, face: 3, harmony: -8, left: { yingchun: 'married' }, bond: { baoyu: -8 } }, after: ['She comes home once, with bruises, and asks to sleep in her old room.', '归宁一次，遍体是伤，只求再在紫菱洲旧屋里住几日。'] }] },
  { turn: 12, id: 'faraway', name: ['Tanchun’s Long Voyage', '探春远嫁'], who: ['tanchun', 'jiazheng'], when: both(here('tanchun'), not('tanchun')),
    title: [['One sail of wind and rain upon three thousand miles of road', 'She bids her parents not to weep: all meetings end at last'], ['一帆风雨路三千', '骨肉家园齐抛闪']],
    text: ['A frontier commander asks for Tanchun for his son. It is an honourable match, and it is at the edge of the sea. She would not come back.', '镇海统制遣官媒来，为其公子求探春。门第倒也相当，只是远在海疆，此一去，再难相见。'],
    choices: [
      { label: ['Accept: she will do well anywhere', '允婚，以她之才必能自立'], fx: { silver: 400, face: 16, harmony: -7, left: { tanchun: 'married' } }, after: ['She stands at the bow and does not look round until the shore is gone.', '清明时节，江边涕送。她立在船头，直到望不见岸，方才回首。'] },
      { label: ['Decline: this house needs her', '婉辞，家中少她不得'], fx: { face: -8, harmony: 6, bond: { tanchun: 14 } }, after: ['“Then let us use the time,” says Tanchun, and asks for the ledgers.', '探春道：“既如此，便别虚度了。”随即要了账本来看。'] }] },
  { turn: 12, id: 'proposal', name: ['A Proposal from the Coast', '海疆求亲'], who: ['tanchun', 'jiazheng'],
    title: [['A sail is waiting at the quay to take the third girl far', 'She lays the red card down again and opens her accounts'], ['海疆客远送红鸾帖', '敏姑娘重开旧账簿']],
    text: ['A frontier commander asks for you for his son. Your father thinks well of it. You have half a house to put in order, and not much time.', '镇海统制遣官媒来，为其公子求亲于你。老爷颇以为然。只是家中百事才理了一半，时日已经不多了。'],
    choices: [
      { label: ['Beg one more year', '求宽限一年'], fx: { face: -8, harmony: 6, bond: { jiamu: 6, jiazheng: -6 } }, after: ['Grandmother takes your part, and the go-between goes home with a polite letter.', '贾母替你做主，官媒携了一封婉言书信回去。'] },
      { label: ['Send rich gifts with the refusal', '厚礼婉辞'], fx: { silver: -450, face: 2, harmony: 4 }, after: ['The commander is so well pleased with the gifts that he forgets to be insulted.', '统制见礼物丰厚，竟忘了着恼。'] }] },
  { turn: 13, id: 'consort', name: ['The Consort Dies', '元妃薨逝'], who: ['yuanchun', 'jiazheng', 'wangfuren'],
    title: [['The pomegranate flowers fall, the palace gate is shut', 'The tall tree feels the axe that no one yet has seen'], ['虎兕相逢大梦归', '荡悠悠芳魂消耗']],
    text: ['A eunuch comes at a run: the Consort is dead. The house has lost a daughter, and the only voice it had at court. Old friends have stopped calling already.', '小太监飞奔报来：贵妃薨了。合府失了骨肉，也失了宫中唯一的倚靠。往日车马盈门，如今门前竟渐渐冷落了。'],
    choices: [
      { label: ['Mourn her with full honours', '尽礼举哀'], fx: { silver: -600, face: -10, harmony: 4, left: { yuanchun: 'died' }, bond: { jiazheng: 6, wangfuren: 6 }, health: { jiamu: -8 } }, after: ['For seven weeks the drums do not stop. The chest is very light afterwards.', '七七四十九日，钟鼓不绝。事毕开箱一看，已轻了许多。'] },
      { label: ['Mourn plainly, and put the accounts in order', '哀而从俭，趁早收拾账目'], fx: { silver: -150, face: -22, scandal: -8, left: { yuanchun: 'died' }, health: { jiamu: -8 } }, after: ['People say you are cold. You burn nothing, and pay back what you can.', '外人说你薄情。你不焚片纸，只将能还的一一还了。'] }] },
  { turn: 14, id: 'match', name: ['Gold and Jade, Wood and Stone', '金玉木石'], who: ['daiyu', 'baoyu', 'baochai'], when: here('daiyu', 'baoyu', 'baochai'),
    title: [['They speak of gold matched well with jade; he thinks of wood and stone', 'Behind the curtain someone hears, and burns her poems by night'], ['都道是金玉良姻', '俺只念木石前盟']],
    text: ['Baoyu has lost his jade and half his wits, and the elders want him married at once. Lady Wang wants Baochai. There is talk of telling him the bride is Daiyu, and lifting the veil only afterwards.', '宝玉失了通灵玉，神思恍惚，长辈们急着要替他冲喜。王夫人属意宝钗，更有人献了个掉包的计策：只说娶的是林姑娘，待揭了盖头再说。'],
    choices: [
      { label: ['Speak for Daiyu before Grandmother', '在贾母前为黛玉力争'], needs: { who: 'jiamu', bond: 65 }, fx: { harmony: 6, face: -4, flag: 'woodstone', bond: { daiyu: 25, baoyu: 25, wangfuren: -15 }, health: { daiyu: 20, baoyu: 15 } }, after: ['Grandmother is silent a long time. “They have quarrelled since they were six,” she says. “Who else would have either of them?”', '贾母半晌不语，忽笑道：“两个玉儿自小一处拌嘴，不是冤家不聚头。罢，罢，除了他们自己，谁还配得上！”'] },
      { label: ['Go along with the switched bride', '依了掉包之计'], fx: { silver: 500, face: 8, harmony: -10, flag: 'goldjade', left: { daiyu: 'died' }, bond: { baoyu: -40, wangfuren: 10 }, health: { baoyu: -15, jiamu: -6 } }, after: ['Music on one side of the garden. On the other, in the bamboo, a brazier, a handful of poems, and a voice that says: “Baoyu, how could you...”', '一边是细乐悠扬，一边是竹影凄清。火盆里诗稿成灰，只听得一声：“宝玉，宝玉，你好……”'] },
      { label: ['Put the wedding off', '婚事暂缓'], fx: { harmony: -5, face: -3, health: { daiyu: -10, baoyu: -6 }, bond: { wangfuren: -6, daiyu: 4 } }, after: ['Nothing is said, and so everyone fears the worst.', '谁也不肯说破，于是人人都往坏处去想。'] }] },
  { turn: 14, id: 'jade', name: ['The Jade Is Lost', '失玉'], who: ['baoyu', 'wangfuren', 'jiamu'],
    title: [['The jade is gone, the boy just smiles at anything they say', 'A thousand taels are offered, and a hundred jades arrive'], ['失宝玉通灵知奇祸', '悬重赏假玉混真痴']],
    text: ['The jade Baoyu was born with has vanished, and his wits have gone with it. The crab-apple in his court flowered yesterday, in the wrong month.', '通灵宝玉忽然不见，宝玉便痴痴傻傻起来。怡红院的海棠，昨日竟在这个时节开了花。'],
    choices: [
      { label: ['Offer a reward for it', '悬赏寻玉'], fx: { silver: -400, face: -3, health: { baoyu: 6 }, bond: { jiamu: 8, wangfuren: 6 } }, after: ['Every forger in the city calls. On the ninth day a monk hands it in and will not take the money.', '满城造假的都来了。至第九日，一个和尚送还真玉，分文不受。'] },
      { label: ['Keep it quiet and nurse him', '不声张，静心调养'], fx: { scandal: 3, health: { baoyu: -8 }, harmony: 2 }, after: ['He sits by the bamboo and smiles at people who are not there.', '他坐在竹边，对着无人处微微地笑。'] }] },
  { turn: 15, id: 'raid', name: ['The Raid', '锦衣军查抄荣国府'], who: ['jiazheng', 'jiamu', 'xifeng'], last: true,
    title: [['The Embroidered Guard is at the gate, the banquet lamps still lit', 'Who once was kind to whom comes out when all the doors are shut'], ['锦衣军查抄荣国府', '骢马使弹劾平安州']],
    text: ['Jia Zheng is giving a dinner when a commander of the Embroidered Guard walks in with a warrant and shuts the gates. Clerks sit down to list everything you own, and everything you have done.', '贾政正设宴请酒，忽见锦衣府赵堂官带领司官直入，宣旨查抄，前后门俱已把住。书吏们坐下来，一件一件，登记你家所有之物，也登记你家所作之事。'],
    choices: [
      { label: ['Open every chest and every ledger', '开箱启账，一无所隐'], fx: { danger: -8 }, after: ['You put the keys on the table yourself.', '你亲手将钥匙放在案上。'] },
      { label: ['Send to the Prince of Beijing for help', '急求北静王周旋'], needs: { face: 50 }, fx: { danger: -14, face: -6 }, after: ['The prince arrives before the clerks reach the inner rooms, and reads the warrant aloud, slowly.', '北静王赶在书吏入内之前到了，将旨意从头缓缓宣读一遍。'] },
      { label: ['Hide what you can', '暗中转移财物'], fx: { silver: 500, danger: 12 }, after: ['Three carts leave by the back lane. Somebody counts them.', '三辆车从后街去了，有人在暗处数着。'] }] },
];
