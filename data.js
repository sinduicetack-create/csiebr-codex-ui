/* 孤島大逃殺 SOLO — 資料表（全部為本作自行撰寫） */
(function (G) {
  'use strict';
  // 地區：c=座標, a=攻擊修正, d=防禦修正, f=描述
  const AREAS = [
    { n: '北方海角', c: 'A-2', a: 1.1, d: 1, f: '浪頭拍在礁岩上，鹹鹹的風吹得人睜不開眼。' },
    { n: '北村住宅街', c: 'B-4', a: 1, d: 1.1, f: '一整排拉下鐵門的透天厝，晾衣竿上還掛著沒收的衣服。' },
    { n: '北村公所', c: 'C-3', a: 1, d: 1.1, f: '公告欄上的海報已經褪色，辦公桌上堆滿沒人處理的公文。' },
    { n: '郵局', c: 'C-4', a: 1, d: 1, f: '一排排鐵製信箱整齊地靠在牆邊，地上散落著沒寄出去的明信片。' },
    { n: '消防局', c: 'C-5', a: 1, d: 1, f: '紅色的消防車停在車庫裡，水管捲得好好的，像在等人出勤。' },
    { n: '觀音堂', c: 'C-6', a: 1, d: 1, f: '香爐早就冷了，佛像低垂著眼睛，好像什麼都看在眼裡。' },
    { n: '清水池', c: 'D-4', a: 1.1, d: 1, f: '池水清澈得看得到底，水面倒映著天空。', dig: 1 },
    { n: '分校', c: 'D-6', a: 1, d: 1, f: '大家被集合的那間教室。黑板上的字還沒擦掉。' },
    { n: '西村神社', c: 'E-2', a: 1, d: 1, f: '石燈籠長滿青苔，鳥居的朱漆一塊一塊剝落。' },
    { n: '旅館遺跡', c: 'E-4', a: 0.9, d: 1, f: '招牌只剩半邊，大廳的地毯泡過水，踩上去軟軟的。' },
    { n: '山岳地帶', c: 'E-5', a: 1, d: 1, f: '陡峭的山路兩旁都是碎石，一不小心就會滑下去。' },
    { n: '隧道', c: 'E-7', a: 1, d: 0.9, f: '黑漆漆的隧道裡只聽得到滴水聲，回音大得嚇人。' },
    { n: '西村住宅街', c: 'F-2', a: 1, d: 1.1, f: '狹窄的巷弄彎彎曲曲，很適合躲人，也很適合埋伏。' },
    { n: '寺院', c: 'F-9', a: 1, d: 1, f: '大殿的木地板嘎吱作響，後院有一口很深的古井。' },
    { n: '廢校', c: 'G-3', a: 0.9, d: 1, f: '另一間早就停用的學校。福利社的鐵捲門居然還能拉開，二樓的電腦教室好像還有電。' },
    { n: '南村神社', c: 'G-6', a: 1, d: 1, f: '參道兩旁的石狐狸瞪著你，風一吹，繪馬就喀啦喀啦響。' },
    { n: '森林地帶', c: 'H-4', a: 1, d: 1, f: '樹林密得幾乎看不到天空，腳下的落葉蓋住了所有聲音。' },
    { n: '源二郎池', c: 'H-6', a: 1, d: 1, f: '綠色的池水看不到底，岸邊插著「禁止戲水」的牌子。', dig: 1 },
    { n: '南村住宅街', c: 'I-6', a: 1.1, d: 1, f: '有幾戶的大門沒鎖，屋裡的電視還開著，只剩雜訊。' },
    { n: '診療所', c: 'I-7', a: 1, d: 1, f: '消毒水的味道很重，病床的白床單整整齊齊。這裡可以靜養。' },
    { n: '燈塔', c: 'I-10', a: 1, d: 1.1, f: '白色的燈塔孤零零地立在海邊，螺旋梯一路通到頂。' },
    { n: '南方海角', c: 'J-6', a: 1, d: 1, f: '視野很好，可以看到遠方的巡邏船。逃是逃不掉的。' }
  ];
  const SCHOOL = 7, CLINIC = 19, OLDSCHOOL = 14;

  // 物品種類：WB毆 WS劍 WG槍 WT投 WE爆 / DB體 DH頭 DA腕 DF足 DO飾 / HH回體力 HS回耐力 HB雙回 / Y道具 TR陷阱
  const KIND_LABEL = {
    WB: '武器(毆)', WS: '武器(劍)', WG: '武器(槍)', WT: '武器(投)', WE: '武器(爆)',
    DB: '防具(體)', DH: '防具(頭)', DA: '防具(腕)', DF: '防具(足)', DO: '防具(飾)',
    HH: '體力回復', HS: '耐力回復', HB: '體耐回復', Y: '道具', TR: '陷阱'
  };
  const WKIND = { WB: '毆', WS: '斬', WG: '槍', WT: '投', WE: '爆' };
  const PROF_KEYS = ['毆', '斬', '槍', '投', '爆'];  // 原版只有五系：毆/槍/劍(斬)/投/爆
  // e=效果 d=耐久/數量（-1 = 無限）
  // 原站共筆有、但物品表抓不到的：制服／水手服 5/30（起始物品，男女有別，不能用針線包補）、針線包 10/1（福利社）、捕獸夾 65/1（北角、森林）
  // 諧音食物：Joy 記得的原站梗＋本作補的三個
  const ITEMS0 = {
    '制服': { k: "DB", e: 5, d: 30, start: 1 },
    '水手服': { k: "DB", e: 5, d: 30, start: 1 },
    '針線包': { k: "Y", e: 10, d: 1 },
    '捕獸夾': { k: "TR", e: 65, d: 1 },
    '碧椰綠杏凍': { k: "HB", e: 100, d: 1, pun: 1 },
    '菇島燉飯': { k: "HS", e: 140, d: 1, pun: 1 },
    '柚聖冰茶': { k: "HH", e: 90, d: 1, pun: 1 }
  };

  // 合成表（原版 v0.9 規則頁 16 式，順序不拘）。化學社合成可得經驗。
  const RECIPES = [
    [['輕油', '肥料'], '火藥'], [['輕油', '☆肥料☆'], '☆火藥☆'], [['輕油', '★肥料★'], '★火藥★'],
    [['水', '地雷'], '水鴛鴦'], [['燈油', '釘'], '☆仙女棒☆'], [['雷達用電池', '打火機'], '☆自爆電池☆'], [['汽油', '空瓶'], '☆火炎瓶☆'],
    [['信號管', '火藥'], '★炸彈★'], [['信號管', '☆火藥☆'], '★炸彈★'], [['信號管', '★火藥★'], '■炸彈■'],
    [['火藥', '導火線'], '★炸藥★'], [['☆火藥☆', '導火線'], '★炸藥★'], [['★火藥★', '導火線'], '■炸藥■'],
    [['好叉燒', '白飯'], '叉燒飯'],
    [['叉燒飯', '洋蔥', '糖心荷包蛋'], '黯然銷魂飯'], [['棍棒', '釘'], '釘棍棒'], [['釘棍棒', '釘'], '釘棍棒'],
    [['簡易軍用雷達', '天線'], '簡易軍用雷達●改'],
    [['簡易雷達', '天線'], '簡易雷達●改'],
    ...['簡易軍用雷達', '簡易軍用雷達●改', '簡易雷達●改'].flatMap(n => ['電池', '雷達用電池'].map(battery => [[n, battery], n])),
    [['幽靈的毒藥', '大天使的氣息'], '大天兵的氣息'],
    [['噴霧罐', '打火機'], '★簡易火炎放射器★'], [['行動電話', 'PowerBook'], '行動PC'], [['酒精', '水'], '★生命之水★'],
    [['★生命之水★', '打火機'], '可燃式烏龍茶'],
    [['先人的筆記', '地圖'], 'BR地圖']
  ];

  // 基本社團：原版社團及新增社團
  const CLUBS = [
    { n: '射擊社', prof: { 槍: 20 }, hit: { 槍: 25 }, note: '槍系熟練度 20，槍系基礎命中 +25 個百分點' },
    { n: '弓道社', prof: {}, hit: { 槍: 25 }, note: '槍系基礎命中 +25 個百分點' },
    { n: '空手道社', prof: { 毆: 20 }, hit: { 毆: 25 }, note: '毆系熟練度 20，毆系與空手基礎命中 +25 個百分點' },
    { n: '格鬥社', prof: {}, hit: { 毆: 25 }, note: '毆系與空手基礎命中 +25 個百分點' },
    { n: '擊劍社', prof: { 斬: 20 }, note: '劍系熟練度 20' },
    { n: '劍道社', prof: { 斬: 20 }, note: '劍系熟練度 20' },
    { n: '化學社', prof: { 爆: 20 }, note: '爆系熟練度 20；設陷阱有加成，化學合成（火藥、炸彈類）有經驗值' },
    { n: '籃球社', prof: { 投: 20 }, note: '投系熟練度 20' },
    { n: '拳擊社', prof: { 毆: 20 }, note: '毆系熟練度 20' },
    { n: '資訊社', prof: {}, note: 'Hacking 成功率極高（共筆：約 1/4，其他社團約 1/9）；合成有經驗值' },
    { n: '田徑社', prof: {}, note: '初始耐力與上限 450，所有耐力消耗減半（可與快速遊玩模式疊加），回避／命中提升' },
    { n: '烹飪社', prof: {}, note: '可「檢查毒物」（耗耐力 30），下毒傷害兩倍，合成食物有經驗值' }
  ];

  const BR_CLUBS = [
    ...['排球社', '足球社', '棒球社'].map(n => ({ n, prof: { 投: 20 } })),
    { n: '茶道社', prof: {} }
  ];

  // ===== 原版物品表（tools/build_items.py 從原站共筆整理 → items_orig.js）=====
  const O = G.BR_ORIG || (typeof require !== 'undefined' ? (require('./items_orig.js'), G.BR_ORIG) : null);
  const ITEMS = {};
  // 地區修正：CSIEBR 共筆（玩家推估百分比，當加減值用）優先；沒有資料的地區用 BR1.19 的 @arsts 代碼
  //   CSIEBR：[攻, 防, 被探率]；BR1.19：WU/WD/DU/DD＝攻防 ±0.1（主動方）／±0.2（應戰方），SU/SD＝發見率 ±1，AU/AD 原版沒有效果
  const AREA_CS = {
    '北方海角': [0.4, -0.4, -0.2], '南方海角': [0.3, 0, 0.4], '北村住宅街': [-0.2, 0.4, 0], '西村住宅街': [0, 0.2, 0], '南村住宅街': [0, 0, 0.2],
    '北村公所': [0, 0.2, 0], '郵局': [0, 0.4, -0.2], '觀音堂': [0, 0, 0.2], '西村神社': [0, 0, -0.3], '旅館遺跡': [0, 0, 0.1], '隧道': [0.2, 0, 0.3],
    '寺院': [0, 0, -0.2], '森林地帶': [0.2, -0.2, 0], '源二郎池': [0, 0, -0.2], '燈塔': [0, 0.4, -0.3], '清水池': [0, 0, 0.2]
  };
  const BR119_CODE = { '分校': 'SU', '北方海角': 'DD', '北村住宅街': 'DU', '北村公所': 'SU', '郵局': 'SD', '消防局': 'SU', '觀音堂': 'AU', '清水池': 'SU', '西村神社': 'SD', '旅館遺跡': 'AD', '山岳地帶': 'SU',
    '隧道': 'DD', '西村住宅街': 'DU', '寺院': 'SD', '廢校': 'AD', '南村神社': 'SD', '森林地帶': 'SD', '源二郎池': 'SD', '南村住宅街': 'AU', '診療所': 'SU', '燈塔': 'DU', '南方海角': 'SU' };
  // BR1.19 event.cgi：地區事件
  const AREA_EVENT = { '北村住宅街': 'crow', '西村住宅街': 'crow', '南村住宅街': 'crow', '山岳地帶': 'rock', '森林地帶': 'dog', '源二郎池': 'pond' };
  for (const [n, t] of Object.entries(O.ITEMS)) {
    const it = { k: t.k, e: t.e, d: t.d };
    if (t.k === 'WG') { it.mag = t.cap || 6; it.d = Math.min(it.mag, t.d > 0 && t.d < 999 ? t.d : it.mag); }
    else if (it.d >= 999) it.d = t.k[0] === 'W' ? 99 : 9;
    if (t.risky) it.pz = n === '冰沙' ? 0.6 : t.risky === 2 ? 0.85 : 0.3;
    ITEMS[n] = it;
  }
  ITEMS['十字弓'] = { k: 'WG', e: 25, d: 6, mag: 6 }; // Joy 指定保留的遠距離武器（用子彈當箭）
  const KEEP = ['制服', '水手服', '針線包', '捕獸夾', '碧椰綠杏凍', '菇島燉飯', '柚聖冰茶'];
  for (const n of KEEP) ITEMS[n] = Object.assign({}, ITEMS0[n]);
  Object.assign(ITEMS, {   // 微調：素材當道具、BR1.19 開局的麵包／水（2 份）、合成中間物
    '麵包': { k: 'HS', e: 50, d: 2 }, '水': { k: 'HH', e: 50, d: 2 },
    '行動電話': { k: 'Y', e: 1, d: 1 }, 'PowerBook': { k: 'Y', e: 1, d: 1 }, '行動PC': { k: 'Y', e: 1, d: 0, hack: 1 },
    '電池': { k: 'Y', e: 5, d: 1 }, '雷達用電池': { k: 'Y', e: 5, d: 1 },
    '輕油': { k: 'HS', e: 0, d: 1 }, '肥料': { k: 'HS', e: 10, d: 1 }, '汽油': { k: 'HS', e: 0, d: 1 },
    '☆肥料☆': { k: 'Y', e: 1, d: 1 }, '★肥料★': { k: 'Y', e: 1, d: 1 }, '☆火藥☆': { k: 'Y', e: 1, d: 1 }, '★火藥★': { k: 'Y', e: 1, d: 1 },
    '地雷': { k: 'TR', e: 45, d: 1 }, '燈油': { k: 'Y', e: 1, d: 1 }, '空瓶': { k: 'Y', e: 1, d: 1 },
    '★生命之水★': { k: 'HB', e: 100, d: 1, pz: 1 }, '冰沙': { k: 'HH', e: 35, d: 1, pz: 0.6 },
    '子彈': { k: 'Y', e: 1, d: 15 }, '磨刀石': { k: 'Y', e: 5, d: 1 }, '釘': { k: 'Y', e: 5, d: 1 },
    '簡易雷達': { k: 'Y', e: 1, d: 3 }, '雷達': { k: 'Y', e: 1, d: 10 }, '解毒劑': { k: 'Y', e: 1, d: 1 }, '毒藥': { k: 'Y', e: 1, d: 1 }
  });
  Object.assign(ITEMS, {
    '■DeathNote■': { k: 'Y', e: 1, d: 1 },
    '釘棍棒': { k: 'WB', e: ITEMS['棍棒'].e + 20, d: ITEMS['棍棒'].d },
    '簡易雷達●改': { k: 'Y', e: 9, d: 3 },
    '簡易軍用雷達': { k: 'Y', e: 10, d: 1 },
    '簡易軍用雷達●改': { k: 'Y', e: 10, d: 1 },
    '■軍用雷達■': { k: 'Y', e: 1, d: -1 },
    '大天使的氣息': { k: 'HB', e: 1000, d: 2 },
    '大天兵的氣息': { k: 'HB', e: 10000, d: 2 },
    '可燃式烏龍茶': { k: 'WE', e: 150, d: 5 },
    '先人的筆記': { k: 'Y', e: 1, d: 1 },
    '地圖': { k: 'Y', e: 1, d: 1 },
    'BR地圖': { k: 'DA', e: 1, d: 30 }
  });
  ITEMS['★月影翩翩吸運符★'] = { k: 'DO', e: 1, d: 1 };
  ITEMS['毒物判定指南'] = { k: 'DA', e: 1, d: 30 };
  ITEMS['攜行用腰包'] = { k: 'DO', e: 1, d: 30 };
  ITEMS['挫冰'] = Object.assign(ITEMS['挫冰'] || {}, { k: 'HS', e: 35, d: 2 });
  for (const t of Object.values(ITEMS)) delete t.res;   // 剋制只看「防彈」（見 engine strike）
  const okName = n => ITEMS[n];
  const START_W = O.START_W.filter(n => okName(n) && ITEMS[n].k[0] === 'W');
  // 原版：開局只配一份「武器」，某些特殊物品（共筆標「分發／起始」的，如防彈背心、雷達、行動電話）也算在這一份裡
  const START_X = O.START_X.filter(okName).concat(['行動電話']).filter((v, i, a) => a.indexOf(v) === i); // 行動電話：Synthesize-12「某些人可能會在轉學時分配到」
  const RAND_LO = O.RAND.filter(n => okName(n) && ITEMS[n].e < 45);
  const RAND_HI = ['十字弓'].concat(O.RAND).filter(n => okName(n) && ITEMS[n].e >= 45 && ITEMS[n].e < 100);
  for (const a of AREAS) {
    a.cs = AREA_CS[a.n] || null; a.code = BR119_CODE[a.n] || ''; a.ev = AREA_EVENT[a.n] || null; delete a.a; delete a.d;
    a.pool = (O.POOLS[a.n] || []).filter(okName);
  }
  // 提到天空的地區敘述：依顯示時鐘的天象時段（入夜／深夜／凌晨／黎明前／黎明／早晨）換句子，見 engine.areaDesc
  AREAS.find(a => a.n === '清水池').sky = [
    '池水清澈得看得到底，水面倒映著暮色將盡的天空。',
    '池水清澈得看得到底，漆黑的水面上只映著幾點稀疏的星光。',
    '池水清澈得看得到底，水面倒映著深藍的夜空，冷得讓人發抖。',
    '池水清澈得看得到底，水面倒映著天邊一抹青灰，天快亮了。',
    '池水清澈得看得到底，水面被初升的日光染成淡金色。',
    '池水清澈得看得到底，水面倒映著清晨的天空，這一切卻一點也不平靜。'
  ];
  AREAS.find(a => a.n === '森林地帶').sky = [
    '樹林密得幾乎看不見殘留暮色的天空，腳下的落葉蓋住了所有聲音。',
    '樹林密得連夜空都看不見，四周黑得伸手不見五指，腳下的落葉蓋住了所有聲音。',
    '樹冠遮住了整片夜空，只有風在林間來回，腳下的落葉蓋住了所有聲音。',
    '樹林深處仍是一片黑，只有縫隙透出一點青灰，腳下的落葉蓋住了所有聲音。',
    '晨光從樹冠的縫隙一絲絲漏下來，腳下的落葉蓋住了所有聲音。',
    '晨光穿過樹葉灑在地上，腳下的落葉蓋住了所有聲音。'
  ];
  AREAS.find(a => a.n === '清水池').pool.push('水', '挫冰', '挫冰');
  AREAS.find(a => a.n === '廢校').pool.push('冰沙', '冰沙', '冰沙', '簡易軍用雷達');
  AREAS.find(a => a.n === '北村住宅街').pool.push('叉燒飯');
  AREAS.find(a => a.n === '旅館遺跡').pool.push('幽靈的毒藥');
  for (const area of [AREAS[CLINIC], AREAS.find(a => a.n === '消防局')]) area.pool.push('解毒劑');
  // 福利社：[名, 價格, 第 N 次禁區後上架]
  const SHOP = O.SHOP.map(c => ({ n: c.n, items: c.items.filter(x => okName(x[0])) })).filter(c => c.items.length);
  { const sp = SHOP.find(c => c.n === '特殊'), seen = new Set();   // 共筆排版把部分特殊物品寫在防具段落裡 → 移回「特殊」
    const want = c => c.n === '回復用品' ? 'H' : c.n[0] === '防' ? 'D' : c.n[0] === '武' ? 'W' : 'Y';
    for (const c of SHOP) if (c !== sp) { const keep = []; for (const x of c.items) (ITEMS[x[0]].k[0] === want(c) ? keep : sp.items).push(x); c.items = keep; }
    sp.items = sp.items.filter(x => !seen.has(x[0]) && seen.add(x[0])); }
  SHOP.find(c => c.n.startsWith('防')).items.push(['毒物判定指南', 1000, 0], ['攜行用腰包', 1000, 0]);
  SHOP.find(c => c.n === '特殊').items.push(['地圖', 1500, 0]);
  SHOP.find(c => c.n === '回復用品').items.push(['大桃沙牛奶', 900, 0], ['柚聖冰茶', 450, 0], ['★生命之水★', 2500, 2]);
  if (!ITEMS['大桃沙牛奶']) ITEMS['大桃沙牛奶'] = { k: 'HB', e: 90, d: 1 };
  ITEMS['大桃沙牛奶'].pz = 0.3;

  // ===== 以下數值移植自 BR1.19（lib2.cgi TACTGET／TACTGET2，br.cgi）=====
  // 基本方針：da/dd＝攻／防倍率加減，f＝發見率 chkpnt 加減，f2＝先制攻擊率 chkpnt2 加減
  const BASIC_POL = [
    { n: '通常', da: 0, dd: 0, f: 0, f2: 0 },
    { n: '攻擊重視', da: 0.4, dd: -0.4, f: 0, f2: 0 },
    { n: '防禦重視', da: -0.4, dd: 0.4, f: 0, f2: -2 },
    { n: '隱密行動', da: -0.4, dd: -0.4, f: -2, f2: 4 },
    { n: '探索行動', da: -0.2, dd: -0.2, f: 4, f2: 4 }
  ];
  // 應戰方針：sen＝被發見係數（越大越難被找到），ctr＝能否反擊（治療專念／逃跑姿態不反擊）
  const BATTLE_POL = [
    { n: '通常', da: 0, dd: 0, sen: 1, ctr: 1 },
    { n: '攻擊重視', da: 0.4, dd: -0.4, sen: 1, ctr: 1 },
    { n: '防禦重視', da: -0.4, dd: 0.4, sen: 0.8, ctr: 1 },
    { n: '隱密行動', da: -0.4, dd: -0.6, sen: 1.4, ctr: 1 },
    { n: '專心治療', da: 0, dd: -0.4, sen: 1, ctr: 0 },
    { n: '逃跑狀態', da: 0, dd: -0.2, sen: 1, ctr: 0 }
  ];
  // 天氣（br.cgi @weather 與 TACTGET 的加減值）
  const WEATHERS = [
    { n: '快晴', da: 0.2, dd: 0.3, f: 2, f2: 2 }, { n: '晴', da: 0.2, dd: 0.1, f: 1, f2: 1 }, { n: '變陰', da: 0, dd: 0, f: 0, f2: 0 },
    { n: '雨', da: -0.02, dd: -0.03, f: -0.2, f2: -0.3 }, { n: '豪雨', da: -0.05, dd: -0.03, f: -0.3, f2: -0.5 }, { n: '台風', da: -0.07, dd: -0.05, f: -0.7, f2: -0.5 },
    { n: '雷雨', da: -0.07, dd: -0.1, f: -1, f2: -0.7 }, { n: '雪', da: -0.1, dd: -0.15, f: -0.5, f2: 1 }, { n: '霧', da: 0, dd: -0.2, f: 1, f2: -1 }, { n: '濃霧', da: 0.5, dd: -0.3, f: 0, f2: -1 }
  ];


  // 《大逃殺》小說白岩中學三年B班，依男女座號排列。道具使用現有遊戲的對應品。
  // undefined 沿用隨機分發；空陣列表示原作未領取分發道具。
  const BR_STUDENTS = Object.entries({
    M: [
      ['赤松義生', ['十字弓']], ['飯島敬太', ['菜刀']], ['大木立道', ['斧']],
      ['織田敏憲', ['防彈背心']], ['川田章吾', ['☆霰彈槍☆']], ['桐山和雄', ['刀']],
      ['国信慶時', []], ['倉元洋二', ['兩刃小刀']], ['黒長博', ['大紙扇']],
      ['笹川竜平', ['★英格拉姆M10輕機槍★']], ['杉村弘樹', ['簡易軍用雷達']], ['瀬戸豊', ['叉子']],
      ['滝口優一郎', ['金屬棒']], ['月岡彰', ['手槍']], ['七原秋也', ['軍用小刀']],
      ['新井田和志', undefined, '足球社'], ['沼井充', ['手槍']], ['旗上忠勝', ['☆S&W M19‧357左輪槍☆'], '棒球社'],
      ['三村信史', ['★M92F手槍★'], '籃球社'], ['元渕恭一', ['手槍']], ['山本和彦', ['☆哥爾德357左輪手槍☆']]
    ],
    F: [
      ['稲田瑞穂', ['兩刃小刀']], ['内海幸枝', ['☆強力白朗寧手槍9mm☆'], '排球社'], ['江藤惠', ['小刀']],
      ['小川さくら', ['筆刀']], ['金井泉', ['炸彈']], ['北野雪子', ['飛鏢']],
      ['日下友美子', [{ n: '手榴彈', d: 2 }]], ['琴弾加代子', ['☆S&W M59自動手槍☆'], '茶道社'], ['榊祐子', ['特殊警棒', '毒藥']],
      ['清水比呂乃', ['手槍']], ['相馬光子', ['★光子的鐮刀★']], ['谷沢はるか', undefined, '排球社'],
      ['千草貴子', ['冰錐'], '田徑社'], ['天堂真弓', ['雙截棍']], ['中川典子', ['☆回力鏢☆']],
      ['中川有香', ['手槍']], ['野田聡美', ['☆烏茲衝鋒槍☆']], ['藤吉文世', []],
      ['松井知里', ['★IMI手槍★']], ['南佳織', ['★機槍 P230 9mm★']], ['矢作好美', ['★柯爾特式自動手槍45口徑★']]
    ]
  }).flatMap(([sex, students]) => students.map(([name, gear, club], index) => ({ name, sex, seat: index + 1, gear, club })));

  const FAM = ['林', '陳', '張', '黃', '吳', '劉', '蔡', '楊', '許', '鄭', '謝', '郭', '洪', '曾', '邱', '廖', '賴', '周', '葉', '蘇', '莊', '呂', '江', '何', '蕭', '羅', '高', '潘', '簡', '朱', '鍾', '游', '彭', '詹', '胡', '施', '沈', '余', '盧', '梁', '趙', '顏', '柯', '翁', '魏', '孫', '戴', '范', '方', '宋'];
  const GIV_M = ['柏翰', '冠宇', '承恩', '宇軒', '家豪', '俊傑', '品睿', '子翔', '昱廷', '彥廷', '哲瑋', '宥辰', '建宏', '志明', '維哲', '書豪', '奕辰', '思源', '允中', '立揚', '士銘', '凱文', '仲平', '博文', '冠廷', '景翔', '晉嘉', '德瑞', '紹安', '浩然'];
  const GIV_F = ['欣妤', '詠晴', '思妤', '品妍', '宜蓁', '雅婷', '佳穎', '心怡', '語彤', '芷涵', '若瑜', '采潔', '可昕', '映彤', '巧薇', '亭妤', '筱涵', '韻如', '舒婷', '佩珊', '曉雯', '靜宜', '昀臻', '湘芸', '沛恩', '宛蓉', '紫晴', '詩涵', '妍希', '嘉玲'];

  const PERS = {
    aggressive: { n: '好戰', pol: 1, bpol: 1, explore: 0.62, move: 0.3, attack: 0.95, interval: 1.6 },
    rebel: { n: '反抗', pol: 0, bpol: 0, explore: 0.5, move: 0.25, attack: 0.45, interval: 2.2 },
    cautious: { n: '謹慎', pol: 0, bpol: 2, explore: 0.45, move: 0.25, attack: 0.45, interval: 2.4 },
    looter: { n: '搜刮', pol: 4, bpol: 0, explore: 0.72, move: 0.2, attack: 0.6, interval: 2.0 },
    hider: { n: '躲藏', pol: 3, bpol: 3, explore: 0.25, move: 0.15, attack: 0.25, interval: 3.0 },
    camper: { n: '埋伏', pol: 0, bpol: 1, explore: 0.55, move: 0.04, attack: 0.85, interval: 1.8 },
    poisoner: { n: '陰險', pol: 3, bpol: 3, explore: 0.5, move: 0.2, attack: 0.5, interval: 2.2 }
  };

  const PHRASES = ['抱歉了。', '別怪我。', '這就是遊戲規則。', '我也不想這樣……', '下輩子再當同學吧。', '是你先出現在我面前的。', '活下來的會是我。', '再見了。', '……對不起。', '太慢了。', '哼，不過如此。', '我要回家。'];
  const LASTS = ['媽……', '我還不想死……', '可惡……', '原來……是你……', '好冷……', '至少……讓我再看一次海……', '幫我跟大家說聲對不起……', '我……不甘心……', '這樣……也好……', '終於……可以休息了……', '你一定要……活下去……', '騙人的吧……'];
  const MOTTOS = ['相信自己。', '先下手為強。', '能躲就躲。', '吃飽才有力氣。', '不相信任何人。', '活著就好。', '隨遇而安。', '武器就是一切。', '保持冷靜。', '走一步算一步。', '讓子彈飛一會兒。', '低調做人。', '人生就是一場賭博。', '絕不認輸。'];

  const CHAT = {
    any: ['有人在嗎……', '好餓，誰有麵包啊', '我只想回家', '剛剛那個聲音是槍聲嗎……', '不要過來喔，我有武器的', '有誰拿到雷達了？', '這天氣真讓人心煩', '大家冷靜一點好不好', '腳好痠，走不動了', '我們真的要互相殘殺嗎', '誰來告訴我這是一場夢', '頸環好緊……'],
    aggressive: ['躲起來也沒用的', '下一個是誰呢？', '來啊，誰要陪我玩', '我已經找到好東西了，哈哈', '跑快一點喔'],
    cautious: ['先觀察一下比較好', '別相信公頻上的人', '大家注意禁區時間', '我不會主動出手的'],
    looter: ['撿到好東西了，嘿嘿', '這附近的東西都被我拿光了', '有人要交換道具嗎？'],
    hider: ['……', '我什麼都沒看到', '拜託不要找到我', '安靜一點……'],
    rebel: ['一定有辦法反抗那些大人的', '誰是資訊社的？聽說行動電話跟 PowerBook 可以拼成行動PC', '我不會對同學出手的'],
    hack: ['系統被駭了！禁區全部解除了！', '大家快去分校，一起打倒老師！', '這是唯一能全員活下去的機會！'],
    spoil: ['想得美，最後活下來的只能有一個', '趁他們跟兵士打的時候……嘿嘿', '兵士的裝備是我的了'],
    camper: ['我哪裡也不去', '來的人就別想走了', '這裡視野很好呢'],
    death: ['{v}……不會吧', '又少一個人了', '{v}被幹掉了？', '誰殺了{v}……', '我不想變成下一個'],
    forb: ['禁區越來越多了……', '還在{a}的人快跑啊！', '地方越來越小了', '要去哪裡才安全……'],
    reply: ['你是誰？', '說得也是', '別相信任何人', '你在哪裡？', '……少廢話', '我們都會沒事的吧？', '哈，你還活著啊']
  };

  const FLAVOR_EXPLORE = ['四周靜悄悄的，什麼都沒找到。', '翻了半天，只找到一堆沒用的垃圾。', '好像有人來過，東西都被翻亂了。', '風吹動樹葉的聲音讓人神經緊繃。', '腳邊有一灘乾掉的血跡……', '遠處好像有人影，再看一次卻什麼都沒有。', '找到一張小紙條，上面寫著「不要相信任何人」。'];


  // 各角色的口頭禪／遺言／生存之道：直接取自 era Touhou 的口上（只用日常台詞）；pers 是好玩指定的遊戲個性
  const TH_LINES = {"alice": {"phrase": "上海今天特別聽話。好事。", "last": "線全打結了。今天什麼都不順。", "motto": "我的房子裡，每一個人偶都有名字。", "pers": null}, "eirin": {"phrase": "新藥研究成功了。", "last": "蓬萊之藥，是我的罪。", "motto": "研究是我唯一的娛樂。", "pers": "poisoner"}, "flandre": {"phrase": "月亮好圓。好想咬一口。", "last": "姊姊是不是討厭我了……", "motto": "魔理沙說我是她的好朋友！", "pers": "aggressive"}, "kaguya": {"phrase": "永琳～我無聊～", "last": "永遠，好漫長。", "motto": "今天要玩什麼呢？", "pers": "hider"}, "keine": {"phrase": "一日不學，一日退步。", "last": "哼。去反省吧。", "motto": "作業沒交的人，頭槌！", "pers": "rebel"}, "koakuma": {"phrase": "書架很高，我飛上去拿書最快了！", "last": "沒事的……只是有點累了。", "motto": "書是會說話的。只要您願意聽。", "pers": "looter"}, "letty": {"phrase": "冬天來了～我也來了～。", "last": "雪化了，就什麼都不剩了。", "motto": "我不是壞妖怪。只是冷了一點。", "pers": null}, "lunasa": {"phrase": "今天的風，是降E調。", "last": "……嘆氣。", "motto": "練習時間。請保持安靜。", "pers": null}, "lyrica": {"phrase": "哼哼，我又贏了姊姊們！", "last": "有時候，我會想蕾拉。", "motto": "我的點心被偷了！是誰！", "pers": null}, "marisa": {"phrase": "彈幕就是火力！火力就是正義！", "last": "別問啦。我只是今天不想飛。", "motto": "要比賽嗎？輸的人請喝茶！", "pers": "looter"}, "meiling": {"phrase": "天氣好，花開得好，我也好！", "last": "今天的風有點涼。心裡也涼涼的。", "motto": "功夫不是用來打架的，是用來守護的。", "pers": "camper"}, "merlin": {"phrase": "一、二、三、四！開始！", "last": "今天沒有觀眾。好寂寞。", "motto": "開心到想把小號吹爆！", "pers": null}, "mokou": {"phrase": "別怕。我不吃人。", "last": "送走的人，太多了。", "motto": "不死，不代表不痛。", "pers": "aggressive"}, "patchouli": {"phrase": "……什麼事。", "last": "別逼我念咒文。", "motto": "說話很累。看書不累。", "pers": "rebel"}, "ran": {"phrase": "誰把油豆腐偷吃了？", "last": "冬天好長。", "motto": "今天的帳一文不差！", "pers": null}, "reimu": {"phrase": "我不是懶。只是不想做多餘的事。", "last": "離賽錢箱遠一點。我是認真的。", "motto": "這附近的妖怪都知道，惹我不划算。", "pers": "rebel"}, "reisen": {"phrase": "師匠又拿我試藥了！", "last": "我是逃兵……", "motto": "我想變得更勇敢。", "pers": "cautious"}, "remilia": {"phrase": "紅茶要配月光。這是貴族的常識。", "last": "……今晚的月亮太遠了。", "motto": "哼哼，今天的命運線非常漂亮。", "pers": "aggressive"}, "sakuya": {"phrase": "這把銀刀？是切蛋糕用的。今天是。", "last": "我不太會笑。……剛才那個，不算。", "motto": "您的衣領歪了。……好了。不用道謝。", "pers": "aggressive"}, "suika": {"phrase": "三日一宴！這是鬼的規矩！", "last": "……有時候，酒也喝不醉的。", "motto": "鬼最討厭的是說謊跟炒豆子。", "pers": "aggressive"}, "iku": {"phrase": "您的氣氛很平靜。很少見。", "last": "今天的雲……有點想哭。", "motto": "您覺得，雲會寂寞嗎？", "pers": "cautious"}, "cirno": {"phrase": "最強的我，今天也很最強！", "last": "我生氣了！很生氣！", "motto": "我不怕任何人！除了紅白！", "pers": "aggressive"}, "daiyousei": {"phrase": "請不要踩到那邊的花。", "last": "妖精也會生氣的。", "motto": "我會瞬間移動。一點點的距離。", "pers": "hider"}, "rumia": {"phrase": "是這樣嗎～？", "last": "停電了！大家都看不見了！跟我一樣～", "motto": "這裡好暗吧？是我弄的～", "pers": "camper"}, "chen": {"phrase": "我是橙！藍大人的式神！", "last": "藍大人！有壞人！", "motto": "我會轉圈圈！很快的那種！", "pers": null}, "lily": {"phrase": "春天來了～！", "last": "春天來了～！……還沒？", "motto": "花開了～！花開了～！", "pers": null}, "wriggle": {"phrase": "看！螢火蟲！", "last": "我不是蟑螂！……是螢火蟲！", "motto": "螢火蟲的光，是最美的光！", "pers": null}, "mystia": {"phrase": "♪～歡迎光臨～♪", "last": "♪～今天也謝謝光臨～♪", "motto": "客人吃得開心，我就開心！", "pers": "poisoner"}, "tewi": {"phrase": "我是因幡帝！幸運的白兔！", "last": "哼～我會報仇的。", "motto": "這次是真的幸運胡蘿蔔～真的！", "pers": "poisoner"}, "koishi": {"phrase": "我剛剛去了哪裡？……不記得了！", "last": "……我是不是又變成透明的了？", "motto": "我想去哪裡就去哪裡。腳會自己走。", "pers": "hider"}, "satori": {"phrase": "我很少出門。外面的心聲太吵了。", "last": "人會說謊。但心不會。……所以我很累。", "motto": "阿燐會偷偷跑去地上。我假裝不知道。", "pers": "cautious"}, "youmu": {"phrase": "有事嗎？我在修剪庭院。", "last": "師父……您到底在哪裡。", "motto": "劍要磨，人也要磨。", "pers": "aggressive"}, "yuyuko": {"phrase": "今天的晚飯好豐盛～", "last": "今天的幽幽子休業中～", "motto": "慢慢來吧。冥界有的是時間。", "pers": "camper"}, "yukari": {"phrase": "藍，我的茶呢？", "last": "冬天，好長。", "motto": "結界很穩定。幻想鄉很和平。", "pers": "camper"}, "tenshi": {"phrase": "嘿嘿，今天的我是快晴！", "last": "……剛剛那句忘掉。", "motto": "今天要比什麼？猜拳也可以。", "pers": null}, "aya": {"phrase": "哼哼～今天的報紙，一定會大賣的。", "last": "……今天的報紙，好像沒人看。", "motto": "我的報紙發行量……這是商業機密。", "pers": "looter"}, "okina": {"phrase": "呵呵，我剛好路過……從那棵樹的背後。", "last": "一直躲在幕後，其實也會累的。今天……謝謝你。", "motto": "你啊，是不是忘了自己背後還有一扇門？", "pers": "camper"}, "toyohime": {"phrase": "配桃子剛剛好。……呵呵，什麼都配桃子剛剛好。", "last": "……月之民也會覺得寂寞的。", "motto": "依姬又說我偷懶。放假偷懶，有什麼不對？", "pers": "looter"}, "yorihime": {"phrase": "晴天。很適合練劍。", "last": "……我也會覺得寂寞。別說出去。", "motto": "兔子們不訓練就會散。人也一樣。", "pers": "aggressive"}};
  // 東方角色（頭像取自 era Touhou 專案現成素材；blink = 會眨眼的動態頭像；img:0 = 只有名字）
  const TOUHOU = [
    ['rumia', '露米婭', 'blink'], ['daiyousei', '大妖精', 'blink'], ['cirno', '琪露諾', 'blink'], ['meiling', '紅美鈴', 'blink', '空手道社'],
    ['koakuma', '小惡魔', 'blink'], ['patchouli', '帕秋莉·諾蕾姬', 'blink', '資訊社'], ['sakuya', '十六夜咲夜', 'blink', '擊劍社'], ['remilia', '蕾米莉亞·斯卡雷特', 'blink'],
    ['flandre', '芙蘭朵露·斯卡雷特', 'blink'], ['letty', '蕾蒂·懷特洛克', 'blink'], ['chen', '橙', 'blink'], ['alice', '愛麗絲·瑪嘉特洛伊德', 'blink'],
    ['lily', '莉莉·霍瓦特', 'img'], ['lunasa', '露娜薩·普莉茲姆利巴', 'img'], ['merlin', '梅露蘭·普莉茲姆利巴', 'img'], ['lyrica', '莉莉卡·普莉茲姆利巴', 'img'],
    ['youmu', '魂魄妖夢', 'blink', '劍道社'], ['yuyuko', '西行寺幽幽子', 'blink'], ['ran', '八雲藍', 'img'], ['yukari', '八雲紫', 'blink'],
    ['wriggle', '莉格露·奈特巴格', 'img'], ['mystia', '米斯蒂婭·蘿蕾拉', 'img', '烹飪社'], ['keine', '上白澤慧音', 'img'], ['tewi', '因幡帝', 'img'],
    ['reisen', '鈴仙·優曇華院·因幡', 'img', '射擊社'], ['eirin', '八意永琳', 'img', '化學社'], ['kaguya', '蓬萊山輝夜', 'img'], ['mokou', '藤原妹紅', 'img'],
    ['reimu', '博麗靈夢', 'blink'], ['marisa', '霧雨魔理沙', 'blink', '化學社'], ['suika', '伊吹萃香', 'img', '拳擊社'], ['tenshi', '比那名居天子', 'blink'],
    ['iku', '永江衣玖', 'img'], ['satori', '古明地覺', 'img'], ['koishi', '古明地戀', 'img'], ['aya', '射命丸文', 'img', '田徑社'],
    ['okina', '摩多羅隱岐奈', 'img', '資訊社'], ['toyohime', '綿月豐姬', 'blink'], ['yorihime', '綿月依姬', 'blink', '劍道社'],
    ['komachi', '小野塚小町', ''], ['eiki', '四季映姬', '']
  ].map(([id, n, img, club]) => Object.assign({ id, n, img, club: club || null }, TH_LINES[id] || {}));
  // 頭像：BR1.19 原版圖檔（br.cgi @m_icon_file／@f_icon_file，各 21 張；CSIEBR Rebirth /avatars 也是同一批）
  const ICONS = {
    M: ['i_akamatsu', 'i_keita', 'i_ooki', 'i_oda', 'i_kawada', 'i_kiriyama', 'i_kuninobu', 'i_kuramoto', 'i_kuronaga', 'i_sasagawa', 'i_sugimura', 'i_yutaka', 'i_takiguchi', 'i_duki', 'i_nanahara', 'i_niida', 'i_numai', 'i_hatagami', 'i_mimura', 'i_motobuchi', 'i_yamamoto'],
    F: ['i_inada', 'i_utsumi', 'i_eto', 'i_sakura', 'i_kanai', 'i_yukiko', 'i_yumiko', 'i_kotohiki', 'i_sakaki', 'i_hirono', 'i_souma', 'i_haruka', 'i_takako', 'i_tendo', 'i_noriko', 'i_yuka', 'i_noda', 'i_fujiyoshi', 'i_matsui', 'i_minami', 'i_yahagi']
  };
  // 政府方 NPC 頭像（br.cgi @n_icon_file；admin.cgi 依姓氏：金發→坂持、田原、近藤、野村、加藤）
  const NPC_ICONS = { 金發: 'i_sakamochi', 田原: 'i_tahara', 近藤: 'i_kondou', 野村: 'i_nomura', 加藤: 'i_kato' };
  // 地圖：2022 原站 map.cgi（Wayback 20220928083507）的格子：[底圖, 地點圖示]；禁區疊 m_danger.gif、下一波疊 m_warn.png
  const MAP_TILES = [[["o_ocean.jpg", null], ["a2.jpg", "x_n_sea.gif"], ["o_ocean.jpg", null], ["o_ocean.jpg", null], ["o_ocean.jpg", null], ["o_ocean.jpg", null], ["o_ocean.jpg", null], ["a8.jpg", null], ["a9.jpg", null], ["aa.jpg", null]], [["o_ocean.jpg", null], ["b2.jpg", null], ["b3.jpg", null], ["b4.jpg", "x_n_street.gif"], ["b5.jpg", null], ["o_ocean.jpg", null], ["b7.jpg", null], ["b8.jpg", null], ["b9.jpg", null], ["ba.jpg", null]], [["c1.jpg", null], ["c2.jpg", null], ["o_grass.jpg", "x_n_gov.gif"], ["o_grass.jpg", "x_postoffice.gif"], ["c5.jpg", "x_f_house.gif"], ["c6.jpg", "x_temple_1.gif"], ["c7.jpg", null], ["c8.jpg", null], ["c9.jpg", null], ["o_ocean.jpg", null]], [["d1.jpg", null], ["o_grass.jpg", null], ["o_grass.jpg", null], ["o_grass.jpg", "x_pool_1.gif"], ["o_grass.jpg", null], ["o_grass.jpg", "x_school_1.gif"], ["d7.jpg", null], ["d8.jpg", null], ["o_ocean.jpg", null], ["o_ocean.jpg", null]], [["e1.jpg", null], ["o_grass.jpg", "x_w_temple.gif"], ["o_grass.jpg", null], ["o_grass.jpg", "x_hotel.gif"], ["e5.jpg", "x_mountain.gif"], ["e6.jpg", null], ["e7.jpg", "x_tunnel.gif"], ["e8.jpg", null], ["e9.jpg", null], ["o_ocean.jpg", null]], [["f1.jpg", null], ["o_grass.jpg", "x_w_street.gif"], ["o_grass.jpg", null], ["o_grass.jpg", null], ["f5.jpg", null], ["f6.jpg", null], ["f7.jpg", null], ["o_grass.jpg", null], ["f9.jpg", "x_temple_2.gif"], ["o_ocean.jpg", null]], [["g1.jpg", null], ["g2.jpg", null], ["o_grass.jpg", "x_school_2.gif"], ["o_grass.jpg", null], ["g5.jpg", null], ["g6.jpg", "x_s_temple.gif"], ["g7.jpg", null], ["o_grass.jpg", null], ["g9.jpg", null], ["ga.jpg", null]], [["o_ocean.jpg", null], ["h2.jpg", null], ["h3.jpg", null], ["o_grass.jpg", "x_forest.gif"], ["o_grass.jpg", null], ["o_grass.jpg", "x_pool_2.gif"], ["o_grass.jpg", null], ["o_grass.jpg", null], ["h9.jpg", null], ["ha.jpg", null]], [["o_ocean.jpg", null], ["i2.jpg", null], ["i3.jpg", null], ["i4.jpg", null], ["i5.jpg", null], ["o_grass.jpg", "x_s_street.gif"], ["i7.jpg", "x_hospital.gif"], ["i8.jpg", null], ["i9.jpg", null], ["ia.jpg", "x_l_house.gif"]], [["o_ocean.jpg", null], ["o_ocean.jpg", null], ["o_ocean.jpg", null], ["o_ocean.jpg", null], ["j5.jpg", null], ["j6.jpg", "x_s_sea.gif"], ["j7.jpg", null], ["o_ocean.jpg", null], ["o_ocean.jpg", null], ["o_ocean.jpg", null]]];

  G.BRDATA = { START_W, START_X, RAND_LO, RAND_HI, TOUHOU, PROF_KEYS, AREAS, SCHOOL, CLINIC, OLDSCHOOL, KIND_LABEL, WKIND, ITEMS, RECIPES, CLUBS, BR_CLUBS, BASIC_POL, BATTLE_POL, WEATHERS, SHOP, BR_STUDENTS, FAM, GIV_M, GIV_F, PERS, PHRASES, LASTS, MOTTOS, CHAT, FLAVOR_EXPLORE, ICONS, NPC_ICONS, MAP_TILES };
})(typeof window !== 'undefined' ? window : globalThis);
