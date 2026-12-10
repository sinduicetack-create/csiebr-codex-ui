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

  // 物品種類：WB毆 WS劍 WG槍 WA弓 WT投 WE爆 / DB體 DH頭 DA腕 DF足 DO飾 / HH回體力 HS回耐力 HB雙回 / Y道具 TR陷阱
  const KIND_LABEL = {
    WB: '武器(毆)', WS: '武器(劍)', WG: '武器(槍)', WA: '武器(弓)', WT: '武器(投)', WE: '武器(爆)',
    DB: '防具(體)', DH: '防具(頭)', DA: '防具(腕)', DF: '防具(足)', DO: '防具(飾)',
    HH: '體力回復', HS: '耐力回復', HB: '體耐回復', Y: '道具', TR: '陷阱'
  };
  const WKIND = { WB: '毆', WS: '斬', WG: '槍', WA: '弓', WT: '投', WE: '爆' };
  const PROF_KEYS = ['毆', '斬', '槍', '投', '爆'];  // 原版只有五系：毆/槍/劍(斬)/投/爆
  // e=效果 d=耐久/數量（-1 = 無限）
  // 原站共筆有、但物品表抓不到的：制服／水手服 5/30（起始物品，男女有別，不能用針線包補）、針線包 10/1（福利社）、捕獸夾 65/1（北角、森林）
  // 諧音食物：Joy 記得的原站梗＋本作補的三個
  // 夜神月頭像（2026-12-09 已製作）：圖片完整路徑，ui.js 的 por() 直接使用；null 時顯示文字頭像。
  const LIGHT_PORTRAIT = 'img/orig/face/i_yagami.jpg';
  // 彩蛋角色頭像（姓名完全吻合才生效；只給玩家本人，見 ui.js eggPortrait）。夜神月另用上面的 LIGHT_PORTRAIT。
  const EGG_PORTRAITS = {
    '七夜志貴': 'img/orig/face/i_nanaya.jpg',
    '遠野志貴': 'img/orig/face/i_tohno.jpg',
    '兩儀式': 'img/orig/face/i_ryougi_shiki.jpg',
    '兩儀織': 'img/orig/face/i_ryougi_ori.jpg',
    '新都先生': 'img/orig/face/i_shinto.jpg'
  };
  // 死亡時以原檔名加 _dead 的獨立黑白圖替換；動畫原圖的死亡版使用靜態畫面。
  // 新增人物頭像也要補死亡版；test/unit.js 會檢查所有現行來源均已登錄。
  const DEAD_PORTRAITS = {
    'assets/th/alice.webp': 'assets/th/alice_dead.webp',
    'assets/th/aya.webp': 'assets/th/aya_dead.webp',
    'assets/th/chen.webp': 'assets/th/chen_dead.webp',
    'assets/th/cirno.webp': 'assets/th/cirno_dead.webp',
    'assets/th/daiyousei.webp': 'assets/th/daiyousei_dead.webp',
    'assets/th/eiki.webp': 'assets/th/eiki_dead.webp',
    'assets/th/eirin.webp': 'assets/th/eirin_dead.webp',
    'assets/th/flandre.webp': 'assets/th/flandre_dead.webp',
    'assets/th/iku.webp': 'assets/th/iku_dead.webp',
    'assets/th/kaguya.webp': 'assets/th/kaguya_dead.webp',
    'assets/th/keine.webp': 'assets/th/keine_dead.webp',
    'assets/th/koakuma.webp': 'assets/th/koakuma_dead.webp',
    'assets/th/koishi.webp': 'assets/th/koishi_dead.webp',
    'assets/th/komachi.webp': 'assets/th/komachi_dead.webp',
    'assets/th/letty.webp': 'assets/th/letty_dead.webp',
    'assets/th/lily.webp': 'assets/th/lily_dead.webp',
    'assets/th/lunasa.webp': 'assets/th/lunasa_dead.webp',
    'assets/th/lyrica.webp': 'assets/th/lyrica_dead.webp',
    'assets/th/marisa.webp': 'assets/th/marisa_dead.webp',
    'assets/th/meiling.webp': 'assets/th/meiling_dead.webp',
    'assets/th/merlin.webp': 'assets/th/merlin_dead.webp',
    'assets/th/mokou.webp': 'assets/th/mokou_dead.webp',
    'assets/th/mystia.webp': 'assets/th/mystia_dead.webp',
    'assets/th/okina.webp': 'assets/th/okina_dead.webp',
    'assets/th/patchouli.webp': 'assets/th/patchouli_dead.webp',
    'assets/th/ran.webp': 'assets/th/ran_dead.webp',
    'assets/th/reimu.webp': 'assets/th/reimu_dead.webp',
    'assets/th/reisen.webp': 'assets/th/reisen_dead.webp',
    'assets/th/remilia.webp': 'assets/th/remilia_dead.webp',
    'assets/th/rumia.webp': 'assets/th/rumia_dead.webp',
    'assets/th/sakuya.webp': 'assets/th/sakuya_dead.webp',
    'assets/th/satori.webp': 'assets/th/satori_dead.webp',
    'assets/th/suika.webp': 'assets/th/suika_dead.webp',
    'assets/th/tenshi.webp': 'assets/th/tenshi_dead.webp',
    'assets/th/tewi.webp': 'assets/th/tewi_dead.webp',
    'assets/th/toyohime.webp': 'assets/th/toyohime_dead.webp',
    'assets/th/wriggle.webp': 'assets/th/wriggle_dead.webp',
    'assets/th/yorihime.webp': 'assets/th/yorihime_dead.webp',
    'assets/th/youmu.webp': 'assets/th/youmu_dead.webp',
    'assets/th/yukari.webp': 'assets/th/yukari_dead.webp',
    'assets/th/yuyuko.webp': 'assets/th/yuyuko_dead.webp',
    'img/orig/face/i_akamatsu.jpg': 'img/orig/face/i_akamatsu_dead.jpg',
    'img/orig/face/i_duki.jpg': 'img/orig/face/i_duki_dead.jpg',
    'img/orig/face/i_eto.jpg': 'img/orig/face/i_eto_dead.jpg',
    'img/orig/face/i_fujiyoshi.jpg': 'img/orig/face/i_fujiyoshi_dead.jpg',
    'img/orig/face/i_haruka.jpg': 'img/orig/face/i_haruka_dead.jpg',
    'img/orig/face/i_hatagami.jpg': 'img/orig/face/i_hatagami_dead.jpg',
    'img/orig/face/i_hayashida.jpg': 'img/orig/face/i_hayashida_dead.jpg',
    'img/orig/face/i_hirono.jpg': 'img/orig/face/i_hirono_dead.jpg',
    'img/orig/face/i_inada.jpg': 'img/orig/face/i_inada_dead.jpg',
    'img/orig/face/i_kanai.jpg': 'img/orig/face/i_kanai_dead.jpg',
    'img/orig/face/i_kato.jpg': 'img/orig/face/i_kato_dead.jpg',
    'img/orig/face/i_kawada.jpg': 'img/orig/face/i_kawada_dead.jpg',
    'img/orig/face/i_keita.jpg': 'img/orig/face/i_keita_dead.jpg',
    'img/orig/face/i_kiriyama.jpg': 'img/orig/face/i_kiriyama_dead.jpg',
    'img/orig/face/i_kondou.jpg': 'img/orig/face/i_kondou_dead.jpg',
    'img/orig/face/i_kotohiki.jpg': 'img/orig/face/i_kotohiki_dead.jpg',
    'img/orig/face/i_kuninobu.jpg': 'img/orig/face/i_kuninobu_dead.jpg',
    'img/orig/face/i_kuramoto.jpg': 'img/orig/face/i_kuramoto_dead.jpg',
    'img/orig/face/i_kuronaga.jpg': 'img/orig/face/i_kuronaga_dead.jpg',
    'img/orig/face/i_matsui.jpg': 'img/orig/face/i_matsui_dead.jpg',
    'img/orig/face/i_mimura.jpg': 'img/orig/face/i_mimura_dead.jpg',
    'img/orig/face/i_minami.jpg': 'img/orig/face/i_minami_dead.jpg',
    'img/orig/face/i_motobuchi.jpg': 'img/orig/face/i_motobuchi_dead.jpg',
    'img/orig/face/i_nanahara.jpg': 'img/orig/face/i_nanahara_dead.jpg',
    'img/orig/face/i_nanaya.jpg': 'img/orig/face/i_nanaya_dead.jpg',
    'img/orig/face/i_niida.jpg': 'img/orig/face/i_niida_dead.jpg',
    'img/orig/face/i_noda.jpg': 'img/orig/face/i_noda_dead.jpg',
    'img/orig/face/i_nomura.jpg': 'img/orig/face/i_nomura_dead.jpg',
    'img/orig/face/i_noriko.jpg': 'img/orig/face/i_noriko_dead.jpg',
    'img/orig/face/i_numai.jpg': 'img/orig/face/i_numai_dead.jpg',
    'img/orig/face/i_oda.jpg': 'img/orig/face/i_oda_dead.jpg',
    'img/orig/face/i_ooki.jpg': 'img/orig/face/i_ooki_dead.jpg',
    'img/orig/face/i_ryougi_ori.jpg': 'img/orig/face/i_ryougi_ori_dead.jpg',
    'img/orig/face/i_ryougi_shiki.jpg': 'img/orig/face/i_ryougi_shiki_dead.jpg',
    'img/orig/face/i_sakaki.jpg': 'img/orig/face/i_sakaki_dead.jpg',
    'img/orig/face/i_sakamochi.jpg': 'img/orig/face/i_sakamochi_dead.jpg',
    'img/orig/face/i_sakura.jpg': 'img/orig/face/i_sakura_dead.jpg',
    'img/orig/face/i_sasagawa.jpg': 'img/orig/face/i_sasagawa_dead.jpg',
    'img/orig/face/i_shinto.jpg': 'img/orig/face/i_shinto_dead.jpg',
    'img/orig/face/i_souma.jpg': 'img/orig/face/i_souma_dead.jpg',
    'img/orig/face/i_sugimura.jpg': 'img/orig/face/i_sugimura_dead.jpg',
    'img/orig/face/i_tahara.jpg': 'img/orig/face/i_tahara_dead.jpg',
    'img/orig/face/i_takako.jpg': 'img/orig/face/i_takako_dead.jpg',
    'img/orig/face/i_takiguchi.jpg': 'img/orig/face/i_takiguchi_dead.jpg',
    'img/orig/face/i_tendo.jpg': 'img/orig/face/i_tendo_dead.jpg',
    'img/orig/face/i_tohno.jpg': 'img/orig/face/i_tohno_dead.jpg',
    'img/orig/face/i_utsumi.jpg': 'img/orig/face/i_utsumi_dead.jpg',
    'img/orig/face/i_yagami.jpg': 'img/orig/face/i_yagami_dead.jpg',
    'img/orig/face/i_yahagi.jpg': 'img/orig/face/i_yahagi_dead.jpg',
    'img/orig/face/i_yamamoto.jpg': 'img/orig/face/i_yamamoto_dead.jpg',
    'img/orig/face/i_yuka.jpg': 'img/orig/face/i_yuka_dead.jpg',
    'img/orig/face/i_yukiko.jpg': 'img/orig/face/i_yukiko_dead.jpg',
    'img/orig/face/i_yumiko.jpg': 'img/orig/face/i_yumiko_dead.jpg',
    'img/orig/face/i_yutaka.jpg': 'img/orig/face/i_yutaka_dead.jpg'
  };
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
    [['先人的筆記', '地圖'], 'BR地圖'],
    [['蘋果', '■DeathNote■'], '★DeathNote★']
  ];

  // 基本社團：原版社團及新增社團
  const CLUBS = [
    { n: '射擊社', sport: '槍', prof: { 槍: 20 }, hit: { 槍: 25 }, note: '槍系熟練度 20，槍系基礎命中 +25 個百分點' },
    { n: '弓道社', sport: '槍', prof: { 投: 10, 槍: 10 }, hit: { 槍: 25 }, note: '投系、槍系熟練度各 10（弓系武器攻擊同時提升兩系）；槍系基礎命中 +25 個百分點' },
    { n: '空手道社', sport: '毆', prof: { 毆: 20 }, hit: { 毆: 25 }, note: '毆系熟練度 20，毆系與空手基礎命中 +25 個百分點' },
    { n: '格鬥社', sport: '毆', prof: {}, hit: { 毆: 25 }, note: '毆系與空手基礎命中 +25 個百分點，初始耐力與上限 300' },
    { n: '擊劍社', sport: '斬', prof: { 斬: 20 }, note: '劍系熟練度 20' },
    { n: '劍道社', sport: '斬', prof: { 斬: 20 }, note: '劍系熟練度 20' },
    { n: '化學社', staticClub: true, specialty: '爆', prof: { 爆: 20 }, note: '爆系熟練度 20；爆系命中時熟練與命中經驗 ×2；設陷阱或合成成功時爆系熟練、經驗各 +10' },
    { n: '籃球社', sport: '投', prof: { 投: 20 }, note: '投系熟練度 20' },
    { n: '拳擊社', sport: '毆', prof: { 毆: 20 }, note: '毆系熟練度 20' },
    { n: '資訊社', staticClub: true, prof: {}, note: '行動PC 有電即可駭入，成功率 100%（不受整點限制、不會弄壞行動PC）；合成成功經驗 +10' },
    { n: '田徑社', sport: '', prof: {}, note: '初始耐力與上限 450，回避／命中提升；無指定武器專精' },
    { n: '烹飪社', staticClub: true, prof: {}, note: '直接看出食物有無毒素；下毒不耗道具或耐力，毒傷 ×2，合成食物或成功下毒經驗 +10；一份無毒的水可製成解毒劑' }
  ];

  const BR_CLUBS = [
    ...['排球社', '足球社', '棒球社'].map(n => ({ n, sport: '投', prof: { 投: 20 }, note: '投系熟練度 20' })),
    { n: '茶道社', staticClub: true, prof: {}, note: '直接看出食物有無毒素；下毒不耗道具或耐力，毒傷 ×2，合成食物或成功下毒經驗 +10；一份無毒的水可製成解毒劑' }
  ];

  const CLUB_BY_NAME = Object.fromEntries([...CLUBS, ...BR_CLUBS].map(c => [c.n, c]));
  const SPORT_STAMINA_PAY = 67; // 體育系支付原消耗的 67%，取整留給引擎。
  const STATIC_FIND_BONUS = 0.33;
  const clubNote = c => c ? c.note + (c.staticClub ? '；原地探索的新道具發現率相對提高 33%' : '') + (c.sport === undefined ? '' :
    `；耐力消耗減免 ${100 - SPORT_STAMINA_PAY}%（可與省耐模式疊加）${c.sport ? '；' + (c.sport === '斬' ? '劍' : c.sport) + '系命中時熟練與命中經驗 ×2' : ''}`) : '';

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
  // 弓系（t564u，Joy 指定）：k='WA'。裝了彈藥（彈珠／箭矢）才算弓系：命中比照投系（必中）、對防彈衣沒有特別加成，每次攻擊投、槍熟練各 +1；
  // 沒彈藥就當毆系鈍器（效果 e/10），揮一次有 75% 機率壞掉（見 engine BOW_BREAK）。d＝目前裝填數，mag＝裝填上限，ammo＝彈藥名。
  Object.assign(ITEMS, {
    '彈弓': { k: 'WA', e: 10, d: 15, mag: 15, ammo: '彈珠' },
    '十字弓': { k: 'WA', e: 25, d: 7, mag: 7, ammo: '箭矢' },   // 舊版是 WG 25/6（用子彈）；本次改成弓系
    '長弓': { k: 'WA', e: 35, d: 3, mag: 3, ammo: '箭矢' },
    '練習用弓': { k: 'WA', e: 15, d: 3, mag: 3, ammo: '箭矢' },
    '複合弓': { k: 'WA', e: 40, d: 7, mag: 7, ammo: '箭矢' },
    '箭矢': { k: 'Y', e: 1, d: 15 }                              // 與子彈同堆疊量 15
  });
  ITEMS['彈珠'] = { k: 'WT', e: 1, d: 15 };                     // 原表 1/24；改成與子彈同堆疊量 15，同時是投系武器（ATK 1）與彈弓的彈藥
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
    '★DeathNote★': { k: 'Y', e: 1, d: 1 }, // 蘋果＋■DeathNote■ 合成
    '𝙳Ǝ⊲⊢𝙷 𝙽𝟎⊢𝙴♾️': { k: 'DA', e: 1, d: -1 }, // 夜神月專屬腕部飾品
    '蘋果': { k: 'HB', e: 10, d: 1 }, // 死神的最愛：體力、耐力各回復 10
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
  // 程式解除碼：只由板持金發（及假金發）持有，不在探索池／福利社。fake 旗標只在內部使用，UI 不顯示。
  ITEMS['程式解除碼'] = { k: 'Y', e: 1, d: 1 };
  ITEMS['挫冰'] = Object.assign(ITEMS['挫冰'] || {}, { k: 'HS', e: 35, d: 2 });
  for (const t of Object.values(ITEMS)) delete t.res;   // 剋制只看「防彈」（見 engine strike）
  const okName = n => ITEMS[n];
  const START_W = O.START_W.filter(n => okName(n) && ITEMS[n].k[0] === 'W');
  // 原版：開局只配一份「武器」，某些特殊物品（共筆標「分發／起始」的，如防彈背心、雷達、行動電話）也算在這一份裡
  const START_X = O.START_X.filter(okName).concat(['行動電話']).filter((v, i, a) => a.indexOf(v) === i); // 行動電話：Synthesize-12「某些人可能會在轉學時分配到」
  const RAND_LO = O.RAND.filter(n => okName(n) && ITEMS[n].e < 45 && n !== '彈珠').concat(['彈弓', '練習用弓', '十字弓', '長弓', '複合弓']); // 彈珠改成跟子彈同地點（見下）；弓系五把（攻擊 10～40，t571u 下修）都放一般隨機池＝跟槍類同樣的位置，每把的機率與同池的一把槍相同
  const RAND_HI = O.RAND.filter(n => okName(n) && ITEMS[n].e >= 45 && ITEMS[n].e < 100); // （t571u：弓系攻擊都 < 45，全部移到 RAND_LO）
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
  for (const a of AREAS) if (a.pool.includes('子彈')) a.pool.push('彈珠', '箭矢'); // 彈珠、箭矢：跟子彈同地點（各 1 格）
  AREAS.find(a => a.n === '清水池').pool.push('水', '挫冰', '挫冰');
  AREAS.find(a => a.n === '廢校').pool.push('冰沙', '冰沙', '冰沙', '簡易軍用雷達');
  AREAS.find(a => a.n === '北村住宅街').pool.push('叉燒飯');
  AREAS.find(a => a.n === '旅館遺跡').pool.push('幽靈的毒藥', '蘋果');
  for (const area of [AREAS[CLINIC], AREAS.find(a => a.n === '消防局')]) area.pool.push('解毒劑');
  // 福利社：[名, 價格, 第 N 次禁區後上架]
  const SHOP = O.SHOP.map(c => ({ n: c.n, items: c.items.filter(x => okName(x[0])) })).filter(c => c.items.length);
  { const sp = SHOP.find(c => c.n === '特殊'), seen = new Set();   // 共筆排版把部分特殊物品寫在防具段落裡 → 移回「特殊」
    const want = c => c.n === '回復用品' ? 'H' : c.n[0] === '防' ? 'D' : c.n[0] === '武' ? 'W' : 'Y';
    for (const c of SHOP) if (c !== sp) { const keep = []; for (const x of c.items) (ITEMS[x[0]].k[0] === want(c) ? keep : sp.items).push(x); c.items = keep; }
    sp.items = sp.items.filter(x => !seen.has(x[0]) && seen.add(x[0])); }
  SHOP.find(c => c.n.startsWith('防')).items.push(['毒物判定指南', 1000, 0], ['攜行用腰包', 1000, 0]);
  SHOP.find(c => c.n === '特殊').items.push(['地圖', 1500, 0], ['箭矢', 300, 0], ['彈珠', 300, 0]); // 箭矢、彈珠：價格、堆疊量同子彈（300／15）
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
    ['komachi', '小野塚小町', 'img'], ['eiki', '四季映姬', 'img']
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


  // ===== 結局流程文本（程式解除碼／假金發）=====
  // 之後要讓 Joy 改寫的文字集中在這裡；XML 填空表 劇情填空.xml 的 entry id ＝ 這裡的 key。
  // 狀態：暫定稿＝程式先放的草稿（2026-12-10 起已全數定稿，不再有 TODO 標記）。{NAME} 等大括號由程式代入。
  const STORY = {
    'unlock.down.news': '板持金發倒下了。監督者已死，全島的禁止區域全部解除，之後不會再有新的禁區，也不會再有全島封鎖。',
    'unlock.timer.start': '監督的定時回報中斷了。若在顯示時間六小時內沒有人使用程式解除碼，政府將視為監督者無定期安全回報，後續將啟動緊急清場程序，視目前島上全部學生為叛國者，全員肅清。',
    'unlock.timer.1h': '監督的定時回報仍然中斷。距離政府的清場程序啟動，只剩一小時。',
    'unlock.pickup.player': '你拿到了「程式解除碼」。使用它，讓現在還活著的所有人都能離開這座島——但你也可以選擇不用。目前在島上殺人無罪。你心中閃過一絲可怕的念頭。',
    'unlock.pickup.npc': '{NAME} 從板持金發身上拿走了「程式解除碼」，隨即躲了起來。',
    'unlock.drop.ground': '「程式解除碼」掉在了金發老師常使用的桌上 {AREA}。',
    'unlock.use.news': '「程式解除碼」被啟動了。頸環的控制系統停止運作，所有人的項圈自動解鎖掉落。存活的 {N} 名學生逃離了這座島。',
    'fake.death.news': '{KILLER} 打倒了板持金發……不，那只是替身。真正的板持金發並不在這裡。好像氣氛不太對勁……',
    'fake.use.news': '你啟動了「程式解除碼」——沒有任何反應。這是假的！但它仍發出了一個訊號，一個告知監察員你們學生根本沒把BR法當作一回事的危險訊號！',
    'fake.use.reveal': '真正的板持金發一個人獨自待在分校的監控室，收到了眼前銀幕傳來最差勁的消息，臉色鐵青。\n\n「這些王八蛋學生，連毛都還沒長齊，居然不聽大人的話、沒把 BR 當一回事啊啊啊啊啊。」\n\n肉眼可見的青筋外露，金發握住政府配發給監督的高殺傷性的氫粒子水槍，彈藥上膛。隨手抄起桌上的對講機直接廣播；「{BROADCAST}」\n\n語畢，將對講機往地下一砸。火星四散，零件暴散一地的機器殘骸是第一個犧牲品。\n板持金發今天要替大東亞共和國清洗蠹蟲。',
    'sweep.start': '板持 金發 親自率領島上全部的政府部隊開始清場。禁止區域全部解除——他們不再等待禁區，而是親自搜捕還活著的學生。',
    'sweep.rage': '板持 金發 藉由無比的憤怒，踏入了絕對力量領域100%！（滿血）',
    'unlock.use.early': '程式解除碼沒有解除項圈，只發出令人緊張的短促電子音。真正的板持金發還活著。',
    'dark.news': '政府追認了這份暴力的成果，任命其為下一任監督——金發二代目。',
    'alarm.news': '金發監督被殺後沒有人向共和國政府定時回報，同時程式解除碼也沒有人去啟動。共和國政府驚覺本次BR失敗了，啟動安管程序。此時全島警報響起，大量高級配備的武裝士兵即將空降。',
    'alarm.end.news': '遊戲結束‧共和國安全警報（流局）',
    'fake.encounter': '你看見了板持金發。雖然印象跟平常不太一樣，但他就站在那裡，一動也不動，像是在等什麼人。金發老師笑瞇瞇的、你看得到他手放置的地方，那可是一把槍。',
    'item.code.note': '本次BR項目，監督者板持金發老師一人持有的程式解除碼。使用之後能將BR遊戲項圈炸彈定位控制條目與本島全禁區解除。',
    'battle.jinfa.burn': '板持 金發 燃燒了自己的生命（體力減半），超越了絕對領域，提升至究極力量領域！',
    'battle.jinfa.duel.open': '板持 金發：「回來了啊。你們這些王八蛋，一個一個回來送死吧，老師也懶得去找了！」',
    'battle.jinfa.duel.allies': '板持 金發：「你們這些國家的蠹蟲，好好照著大人說的話做有那麼難嗎？！」',
    // 既有結局裡疑似暫定的句子（原本寫在 endings_br119.js，移到這裡統一管理）
    'ending.win.reporter': '「……你好……我是大東亞共和國電視台的記者，能獲得本次勝利，你有什麼感想呢？」',
    'ending.none.time': '{TIME}。',
    'fake.oldschool.chat': '板持：「來了啊。遊戲進行得如何？大家乖乖照規則走的話，很快就結束了呦。老師也來這個福利社逛逛殺殺時間，順便來看看你們的。」',
    'dn.item.note': '用了會發生什麼事？你不太相信這種黑色玩笑般的筆記。要寫下某個同學的名字嗎？還是撿到沒人的東西先寫上自己的名字呢？……上面寫降臨死神只有三位，可能只有出現三本吧。',
    'dn.line.aggressive': '{NAME}：「班上那個總是礙事的人，往死筆上寫看看好了……」',
    'dn.line.rebel': '{NAME}：「如果這本筆記是真的，也許能改變現況。」',
    'dn.line.cautious': '{NAME}：「寫上名字就會死？就當是個玩笑，試試看也無妨……」',
    'dn.line.looter': '{NAME}：「拿到這種東西，不試白不試。」',
    'dn.line.hider': '{NAME}：「什麼惡劣玩笑？死亡筆記本？太中二了吧……隨便寫上一個討厭的人的名字看看好了。」',
    'dn.line.camper': '{NAME}：「在這裡蹲夠久了。寫個名字看看會發生什麼吧。」',
    'dn.line.poisoner': '{NAME}：「光靠寫名字就能讓人倒下？比起下毒，倒是方便多了。」',
    'dn.line.default': '{NAME}：「這本筆記說寫上名字就會死……拿其他人試試看吧。」',
    'dn.write.name': '{NAME} 在 ■DeathNote■ 上寫下了「{TARGET}」的名字。',
    'dn.nobody': '已經沒有其他活著的同學可以寫了。筆記本什麼也沒有發生。',
    'dn.self.line': '{NAME}：「咦，這是……沒人的作業本？運氣真不錯，總之先在封面寫上自己的名字吧。」',
    'dn.self.news': '{NAME} 在死亡筆記本上寫了自己的名字，真是個天兵。',
    'dn.jinfa.line': '你在 ■DeathNote■ 上寫下了「板持 金發」的名字。',
    'dn.jinfa.news': '{NAME} 毫無預兆地倒下了。沒有人知道原因，監督階層陷入了混亂。',
    'dn.jinfa.gov': '指揮系統失靈了，但島上的兵士仍然沒有撤離，還在各處巡邏。',
    'dn.jinfa.none': '那個名字的主人已經不在這座島上了。筆記本什麼也沒有發生。',
    'dn.president.line': '你在 ■DeathNote■ 上寫下了大東亞共和國總統的本名。那可是從你小時候到大電視上最常出現的人的名字，不可能會忘記、不可能會寫錯的。\n……過了一會兒，什麼也沒有發生。',
    'dn.eerie.1': '不知道為什麼，這座島今天特別安靜。',
    'dn.eerie.2': '禁止區域的廣播聲音，聽起來有點不一樣。像是事先錄好的。',
    'dn.eerie.3': '明明沒有任何人在監視，卻有種「被什麼注視著」的感覺。',
    'dn.eerie.4': '頸環的燈照常閃著，卻好像再也沒有人在意它。',
    'dn.eerie.5': '這座島，似乎有什麼地方，已經悄悄地改變了。',
    'dn.chat.1': '有沒有人覺得……今天的廣播，聽起來怪怪的？',
    'dn.chat.2': '你們有沒有發現？除了廣播以外，我們已經很久沒看到任何大人了。',
    'dn.chat.3': '我有種感覺，現在好像沒有人在看著我們。',
    'dn.empty.oldschool': '廢校的福利社櫃台後面，空無一人。卻有人把貨架整理得乾乾淨淨。',
    'dn.empty.hack': '……沒有人出來阻止。分校、島上的各處，都沒有看見任何一名大人的身影。',
    'dn.chat.empty': '……怎麼沒有人來？士兵呢？監察員呢？老師呢？',
    'dn.empty.found': '空無一人的分校。在講台的抽屜深處，',
    'dn.coup.news': '「程式解除碼」被啟動了。它沒有更上層的命令，隨著啟動每個同學脖子上的頸環的控制系統停止運作，自動解開。存活的 {N} 名學生各自想辦法離開了這座島嶼。',
    'dn.coup.end.news': '遊戲結束‧政策改變（高層內部政變）',
    'dn.void.news': '島上沒有任何人來宣布結果。遊戲結束‧蠅之王',
    'apple.note': '死神的最愛。',
    'apple.eat': '……喀嚓。這個蘋果，不知為何讓人覺得，好像有什麼東西在遠處流著口水看著我吃。',
    'star.note.desc': '在虛空中消失的蘋果，好像讓筆記本獲得了祝福。',
    'star.merge': '蘋果和死亡筆記本，在手裡一同發出了不祥的光。……就算這本開頭的死亡規則是玩笑，再怎樣我也不會把自己的名字寫上去吧。',
    'star.line': '{NAME}：「蘋果殘留的酸甜味……這本筆記，好像變得不一樣了。」',
    'light.start': '「什麼……我還活著？」看向原本被松田打到中彈的肢體，跟沒事一樣。但體力與身高變低了，夜神月在這間小小的教室悠悠轉醒，四處吵雜。\n\n憑藉夜神月與生俱來超高的觀察力立刻釐清現狀：BR法，大東亞共和國，一個與原本生活的日本類似的國家，為了強化人民基礎向心力而新增的法案，無視人權讓政府可以假為了強盛國家之名，隨機讓某個班級送到荒島上，進行一場全國直播的生死戰，只會有一個人活下來成為英雄、成為標竿的淘汰賽。\n\n路克不在，那死前將夜神月名字寫在祂自己的筆記本上的痛與被背叛感，讓你覺得略感不快。但現在又是怎樣？使用死亡筆記本一生後的代價不是成為死神、也不是虛空，而是現在這場異國還是異世界的殘酷生存鬥爭……\n\n沒關係，活下來就好了，夜神月到哪裡都有辦法突破難關，成為最後的一人。\n\n「𝙳Ǝ⊲⊢𝙷 𝙽𝟎⊢𝙴♾️……？」藏夾在皮帶與外衣間的硬物，是事先被塞在貼身處漆黑的死亡筆記本。這正是最初路克丟在路上讓青年夜神月撿到的那本。\n你忍不住地嘴角上揚。旁邊是弱小同學的啜泣聲、看起來強壯的男同學憤怒地槌著桌子。雖然不知道他們的名字是什麼，但隨著這場「遊戲」的進行，持有死亡筆記本的你，理所當然會成為遊戲最後的勝利者吧。再接著用目前的身分，再一次、成為新世界的神吧。',
    'light.note.desc': '專屬於夜神月的轉生特典。無限次使用、活殺自在的死亡筆記本。由於不熟，且夜神月不願意用剩餘壽命的一半換取死神之眼，目前只能靠探索時的隨機應變，套出遇到對手的名字來使用。',
    'light.unknown': '班上同學的名字……？夜神月是突然轉世過來，根本不熟呢。就算聽同學們彼此叫喚對方名字，也不知道正確的寫法；那些監督不是帶著防毒面具就是帽沿低低的，死筆不看清楚全貌寫下名字也不會有任何作用。看來得在之後探索遇到時仔細觀察衣服上的名牌了。',
    'light.btn': '寫下對手的姓名（𝙳Ǝ⊲⊢𝙷 𝙽𝟎⊢𝙴♾️）',
    'light.encounter': '就是這個人了。{TARGET}……繡在{CLOTH}上的名字，看得一清二楚。',
    'light.write.line': '{NAME} 在 𝙳Ǝ⊲⊢𝙷 𝙽𝟎⊢𝙴♾️ 上寫下了「{TARGET}」的名字。',
    'light.write.result': '四十秒後。{TARGET} 捂著胸口，無聲地倒下了。',
    'light.write.news': '{NAME} 突然心臟麻痺而亡。',
    'light.refuse': '「{TARGET}」……這個名字不完整，筆記本不接受。什麼也沒有發生。看來得用別的手段了。',
    'light.tired': '耐力不足，連筆都握不穩了……溫存耐力再來吧。',
    'light.chat.1': '有人心臟麻痺了……這已經是第幾個了？',
    'light.chat.2': '沒有外傷、沒有槍聲。那個人是怎麼死的？',
    'light.chat.3': '是死神在看著我們嗎……而且是我們看不見怎麼應付……',
    'light.ambush': '{ATTACKER} 從背後偷襲了夜神月！ 騰不出手寫下對方的名字……',
    'pres.rumor.1': '欸，聽說總統最近好像身體不好……',
    'pres.rumor.2': '剛剛廣播裡提到總統，語調怪怪的。是不是發生了什麼？',
    'pres.rumor.3': '總統最近好像身體不好，好多人在傳。不過，跟我們有什麼關係呢。',
    'pres.rumor.aggressive': '總統身體不好？那種推行BR法的惡人早點死了對世界比較好。',
    'pres.rumor.rebel': '聽說總統最近好像身體不好。如果是真的，那些大人會不會亂成一團？',
    'pres.rumor.cautious': '總統最近好像身體不好……這種事，還是少說為妙吧。',
    'pres.rumor.looter': '總統最近好像身體不好？干我屁事，我只想找點吃的。',
    'pres.rumor.hider': '……總統最近好像身體不好。他死掉的話，進行到一半的BR就會終止嗎？\n唉……夢裡什麼都有。',
    'fake.use.broadcast': '你們這些不把大人認真立的法當一回事的小屁孩，我、金發，現在宣布這屆BR流局！你們這些王八蛋不該活下來的，連我都想殺掉嗎？連我這麼為國家著想的人都想要反抗嗎？好呀那就來吧，一個都不剩，我要把你們全部都殺光，為了國家的未來，肅清你們這些藏在大東亞共和國裡的蠹蟲蟑螂們！！有種的來分校找我，省得我還要走過去殺你！',
    'pres.fall.news': '廣播的聲音被換成事先錄好的錄音。島上的政府人員全數撤離，只剩下按照時程自動執行的禁止區域廣播。',
    'pres.fall.log': '禁止區域的廣播念完後，遠處港邊傳來船隻的引擎轟隆聲、直升機啟動的巨大聲響也緊接著傳過來。這是監督者們離開的聲音。接著，再也沒有任何監管者的動靜了。',
    'light.write.badge': '「正面看清楚掛在{CLOTH}上的名牌了！只要知道名字的話，就算是神也殺給你看！」',
    'light.fake': '名牌上的名字……是假的？筆記本毫無反應。看來是替身呀。',
    'direct.btn': '直死之眼',
    'direct.shiki.use': '{NAME}用{WEAPON}砍向{TARGET}的死線。',
    'direct.shiki.line': '{TARGET}被17分割了',
    'direct.ryougi.use': '{NAME}用{WEAPON}刺向{TARGET}的死點。',
    'direct.ryougi.line': '{TARGET}被刺中死點，存在被抹除了',
    'coup.cause.note': '是因為你在筆記本上寫下總統的名字的關係嗎？',
    'coup.cause.sick': '是因為總統身體不好，死掉之後就被政變了嗎？',
    // t572u：Joy 待處理檔導入的新 key（出現位置見 README／GROK-HANDOFF 的 t572u 一節）
    'coup.joke.note': '原本以為總統死掉只是個無聊的搞笑，卻是真的……？不、只是巧合吧。',
    'coup.joke.sick': '原本以為總統只是生病了，沒想到那麼嚴重……死訊是真的……？不、只是巧合吧。',
    'lightwin.praise.kill': '「幹得不錯嘛、雖然這場很多人不知道為什麼都是心臟麻痺的……但運氣也是實力之一喔！」',
    'lightwin.praise.nokill': '「幹得不錯嘛、看你文質彬彬，卻能活到最後。不論如何，能在BR活下去，智力運都缺一不可！」',
    'light.react.kill.1': '……名字寫對了。下一個。',
    'light.react.kill.2': '沒有聲音、沒有血。這才是新世界需要的「清理」方式。',
    'light.react.kill.3': '……還不能笑。只要這些傻蛋還把名字掛在名牌上，誰都逃不掉。',
    'light.fake.again': '同樣的名字、同樣的無反應。這不是本人……真正的金發在別的地方。寫錯超過三次就無效了，死神路克自始寫的規則，再怎樣我都忘不了的。',
    'light.refuse.reuse': '名牌被髒污蓋住了，看不清楚……不完整的名字，死筆可不接受。不用著急、不用向死神換眼睛。我的壽命，是新世界的保證，可不能亂花。',
    'direct.ryougi.meet': '……啊，找到了。那個「點」。',
    'direct.ryougi.after': '……什麼都沒剩下。曾存在的「一切」都消失了。',
    'item.arrow.desc': '【彈】要有弓才射得出去的箭。一支一支都很輕，用起來非常準確。',
    'item.marble.desc': '【彈】小孩子的玩具彈珠。除了拿來丟之外，也能裝在彈弓上。',
    'direct.shiki.meet': '……看得見。這個人很虛弱嗎？全身上下，到處都是線。',
    'direct.shiki.after': '……真是的，又看得太清楚了。開始頭痛了。',
    'direct.tired': '眼前的視線開始模糊，頭好痛……先別再看了。',
    'bow.club.start': '弓弦音，彈而清脆。握弓，心則靜。\n就算眼前是肅殺之道也一如既往。',
    'bow.swing.empty': '沒有箭的弓，只是一根彎曲的棍子……',
    'bow.swing.empty.sling': '沒有彈珠的彈弓，只是一根短棍',
    'bow.swing.empty.bow': '沒有箭的複合弓/長弓/練習用弓/十字弓，只是一根奇怪的棍子……',
    'bow.break.2': '弓身承受不住這樣的揮擊，「啪」地一聲斷成兩截。',
    'pres.rumor.dead.1': '你知道嗎，好像有資訊社的人竊聽到圈外的廣播，說總統已經死了？',
    'pres.rumor.dead.2': '剛剛一大群士兵都搭著悍馬車往碼頭那邊移動，連分校的直升機都飛走了。本島那邊該不會真出事了吧？',
    'pres.rumor.dead.3': '我聽到有人在講……總統已經死了？這種事，怎麼可能……這場BR要結束了嗎？可能嗎？',
    endings: {
      dark: {
        title: '金發二代目',
        src: 'Joy 定稿',
        lines: [
          '島上的鬥爭停了。',
          '還站著的，只剩你一個人。',
          '',
          '板持金發已經死了。',
          '「程式解除碼」，你沒有使用。',
          '',
          '你繼續走下去，',
          '把剩下的同學，一個一個解決掉。',
          '殺紅了眼。',
          '',
          '廣播終於響起。',
          '不是恭喜，也不是哀悼。',
          '',
          '「……確認。島上只剩一名學生。」',
          '「監督死亡。程式未解除。」',
          '',
          '沉默許久。',
          '但你認得出來，那是你來島上之前常聽到，大東亞共和國總統的聲音。',
          '',
          '「既然監督者都死了，沒人管理的狀態下還能繼續殺人，表示你也是BR法的認可者。',
          '金發死掉就是代表他自身的無能、你活下來就表示你的能力更高',
          '大東亞共和國軍政府承認且讚揚這份暴力的成果。」',
          '',
          '本屆勝利者，就是你。',
          '',
          '',
          '依照程序，外面的人來接滿身血腥的你。',
          '你坐上離島的直升機。眼睛直視前方，但沒有對焦任何東西。',
          '',
          '',
          '這時的總統府，穿著軍裝軍政府的總統看著監控器的畫面',
          '「培養該名學生，接任未來 BR 法計畫的執行監督。」',
          '',
          '由於你出色的暴力表現，深信實力即一切的軍政府，',
          '決定由你來續任下一任BR法的總監。',
          '要繼續延續BR的核心精神嗎？肯定的。',
          '',
          '你知道BR乃是必要之惡，但不想讓家族蒙羞。',
          '你選擇繼承「金發」的名號，以二代目金發自稱',
          '',
          '在未來幾年的數十次BR中，其餘學子仍能聽到「金發老師」的名諱',
          '要是有學生不從、不服從國家管教，',
          '作為共和國觸手的延伸，抹除不需要的雜草，「金發」從不心軟',
          '「我就是BR。」「我即為——二代目金發。」',
          '@@RIGHT@@',
          'Now, "1 student remaining".',
          'The game is over.',
          'And the next game has found its supervisor.'
        ]
      },
      darklight: {
        title: '金發二代目',
        src: 'Joy 定稿（t572u，標題與右下英文暫用 dark 的）',
        lines: [
          '島上的鬥爭停了。',
          '還站著的，只剩夜神月一人。',
          '',
          '雖然監督已死了，但「程式解除碼」你並沒有使用。',
          '',
          '「……確認。島上只剩一名學生。」',
          '「監督死亡。程式未解除。」',
          '',
          '你笑了。不需要什麼解除碼，從一開始就不需要誰的認可——',
          '這個國家、不，是這個世界，缺的是神，而死亡筆記還在你手上。',
          '',
          '夜神月憑藉前世的記憶與技能，輕鬆地走上分校頂樓，開走備用的直升機。',
          '他不禁想起與L一起狩獵火口的那晚。',
          '',
          '總之，離開島後先去弄張世界地圖、看看電視吧。',
          '既然語言相通、人世間問題不可能不一樣。',
          '信奉愚蠢的BR法的大人，還有如羊般聽從BR法的學生',
          '',
          '這個世界的L會是誰呢？',
          '天知道？但這一次，不可能重蹈覆轍的月將會成為——',
          '',
          '新世界的神。',
          '@@RIGHT@@',
          'Now, "1 student remaining".',
          'The game is over.',
          'And the next game has found its supervisor.'
        ]
      },
      lightwin: {
        title: '新世界的神',
        src: 'Joy 定稿',
        lines: [
          '{NAME}，只剩你一個人還站著。',
          '',
          '果然，只要順序正確，那你就是正義。',
          '這場BR法更是證明了月的觀點。世界需要被清理。',
          '',
          '月活下來就是證據，月能夠使用死亡筆記本就是正義。',
          '剩下的監察員、政府的爪牙，都是月未來的踏腳石。',
          '',
          '{LIGHT_PRAISE}',
          '',
          '自稱是本次BR監督的人自來熟地拍著月的肩膀，上位者般口頭誇獎著。',
          '接下來、就是接受表揚，然後回國作為英雄般、人生順遂吧。',
          '',
          '「老師也帶過很多班級，但像你這樣的眼神……還是第一個呢。」',
          '監督敏銳地察覺眼前學生的異樣。',
          '「不過只要能活下來，就算是怪物……不、大東亞共和國缺的正是怪物。」',
          '',
          '監督雙手抓住夜神月的肩膀，毫無懼色地直視月的雙眼。',
          '',
          '「這個國家需要怪物。世界需要改變。就算只是運氣好、或是真有死神在幫助你……只要有辦法改變現狀，從體制內往上爬、未來像老師這樣雙手沾滿鮮血也無所謂，你就可以帶領大東亞共和國成為世界生存戰（大BR）的最後勝利者。」',
          '',
          '月搭上離開這裡飛向本島的直升機。在吵雜的翼槳撲擊聲中，你感受到人民缺了什麼。在這個國家，憑藉著夜神月的才識與這本筆記本，必定大有可為吧。',
          '@@RIGHT@@',
          'I am justice.'
        ]
      },
      lightdead: {
        title: '夜神月之死',
        src: 'Joy 定稿',
        lines: [
          '{NAME}，筆記本還在手上，人卻再也站不起來了。',
          '',
          '哼……或許、還能有下一次……',
          '@@RIGHT@@',
          'It is over.'
        ]
      },
      coup: {
        title: '政策改變',
        src: 'Joy 定稿',
        lines: [
          '{NAME}，你用分校抽屜裡的「程式解除碼」停止了炸彈頸環。再也沒有學生間彼此鬥爭的理由了。',
          '但這一天，島上一個監察員都不在。',
          '',
          '{COUP_CAUSE}',
          '{COUP_JOKE}',
          '就像BR法本身就是個笑話，現在的獨裁總統死後，下面不滿的人馬上遞補上。',
          '',
          '總算還有良心，或許也只是想拉攏人民，總之BR法也被凍結了。',
          '那些監察員失去工作了嗎？還是他們是站在原本總統那一側的人？',
          '你們再也沒看過老師了。',
          '',
          '可能是離去的監察員來不及全開走，還有些停靠在港口剩餘的救生艇與停泊船隻存在。剩下的學生憑藉基礎的地理知識，有驚無險地回到靠近本島的岸邊，然後被緊張的家長們與救援隊接走。縱然有些人再也看不到自己的孩子，但活下來的大家等於再次獲得了生命，能說BR不好嗎？或許只是斯德哥爾摩症候群，總之你們更珍惜彼此、與這個國家。',
          '',
          '能在總統暴斃後隨即廢除BR本來就是這個國家的高層還有良心存在的展現吧。在一輪動盪後，這個國家又會變得怎樣呢？作為一個國民，你想你更有理由去了解未來會如何發展了。',
          '',
          '至少，要避免未來BR法的再次發生。',
          '@@RIGHT@@',
          'The policy has changed.'
        ]
      },
      void: {
        title: '蠅之王',
        src: 'Joy 定稿',
        lines: [
          '瘋了嗎？還是瘋的是這個世界？',
          '總統死後趕著回去處理的總統派系，剛好都是這群BR法的執行者。',
          '大人們緊握手中的槍械，如同要握緊原本自己持有的權力般，急著要回去捍衛他們既有的位置。',
          '',
          '但卻忘了剩下的學生。',
          '',
          '理由很簡單，因為大人只想到自己，學生只是體現他們掌控的法律的棋子而已。',
          '',
          '眼下有更重要的事情，他們一股腦地全部回去本島，連一聲廣播都忘了放送、連一聲提醒都沒有。大人們一開始下達指令、要學生互相殘殺到最後的可笑命令，然後丟著這些被下了愚蠢指示的學生們在這裡放任不管。然後居然也有個傻傻的學生聽從命令，殺光島上同學直到他最後一人。',
          '',
          '過了多久？一周？或是一個月？本島上忙完政變的大人們姍姍來遲，一船家長與政變成功派系的高層過了許久，才抵達這個只有三十分鐘船程的小島。',
          '',
          '家長們心急，但沒有大人運作基礎設施的小島是沒有聯外的手段。他們上岸後，看到分校外的標準操場立著十餘根木樁。上面插著的不是旗幟，而是血肉模糊、蚊蟲橫生的青年學子的人頭。只看頭髮長度的話，有男有女。',
          '',
          '是怎樣的暴戾之氣讓這一幕發生？是怎樣愚蠢的大人創設了BR法，讓最暴力的人變成國家的英雄？',
          '',
          '政變成功後第一道命令就是宣布BR法凍結。諷刺的是，眼前如原始人般但目光透露著喜悅的你，正向眼前的大人述說你是如何奪得最後勝利的、你開心地講述自己殺人的手段、如何避開同學的攻擊、如何虐殺之前在班上跟自己有嫌隙的學生、如何支解死亡學生殘餘的肢體、並在分校排出醒目天空可見的血腥SOS。',
          '',
          '你覺得自己該被當成英雄了、大人終於來迎接勝利者了。',
          '但你不知道，政策已經改變了，在一眾家長面前全身沾滿同學鮮血的你，目前只是一個單純的瘋狂殺人犯罷了。',
          '',
          '最後迎接你的不是英雄式的歡呼，而是手銬與無止盡的出庭與牢獄。',
          '但沒人告訴你的是為什麼。為什麼當初依照大人指令而做，為什麼現在卻是錯的？',
          '',
          '直到上了刑台你還是不懂。眼前對你憤恨的家長、你一眼望去在人群中找不到自己的父母。本應該被驕傲的殺人獲勝，現在卻變成落水狗。隨著執行死刑的時間一到，腳底的木板機關一開，掛在脖子上的粗繩開始與地球重力拔河。你耳聞刑官原本應該在你腳上綁沙包，好讓你馬上解脫。但他們大人看到那座島嶼的慘況後，將所有一切殺戮都算在你頭上。大人們希望要看的是你痛苦的死，而不是瞬間的離世。',
          '',
          '雖然有點痛苦，脖子被拉扯、氣管幾乎一絲氣都感受不到。但在那短短的幾分鐘內，身體掙扎你的嘴角卻是狂笑般無聲地上揚。活著的人活得累又痛苦、即將死掉的人卻要無限放鬆了。你最後的走馬燈不是回憶，而是你殺掉的最後一人。',
          '',
          '走馬燈中他的臉變成自己的臉，那張臉在笑。',
          '懂了，因為終於能夠輕鬆了，所以才笑。',
          '',
          '活著啊、太累了吧。',
          '@@RIGHT@@',
          'No one is left.'
        ]
      },
      alarm: {
        title: '安全警報',
        src: 'Joy 定稿',
        lines: [
          '監督的定時回報，一直沒有回來。',
          '六個小時過去了。',
          '「程式解除碼」，始終沒有被啟動。',
          '',
          '是沒有找到關鍵道具、還是太過膽小？',
          '想要違反規則殺掉監督卻沒有任何反抗作為？',
          '逃離國家也是一種選擇，但沒有一個剩下的學生做。',
          '',
          '沒有人做出選擇。',
          '就只是像羊群一樣，作為牧羊人的金發被絆倒了，其他羊就待在原地一動也不動。',
          '',
          '看來大東亞共和國不喜歡不聽話會反抗的羊。',
          '',
          '安全警報響徹整島嶼。',
          '天空中出現了數十台軍用運輸機。',
          '',
          '高級配備的武裝空降兵一一如蘑菇雲朵般從天而降。',
          '他們不是來宣布優勝者的。',
          '',
          '「清除。」',
          '',
          '沒有人逃出去。不聽話的羊就只是待宰的牲畜。',
          '這一回，全員肅清流局。',
          '',
          '「報告CP，已清點人數確認無人生還。」',
          '「CP收到。」',
          '',
          '對講機另一側的軍裝人員，嘆了口氣。',
          '果然還是需要BR法的，不管是清除隱性叛國者還是找出真正有血氣的國民。',
          '至少這一梯次，確認全都是些廢物。',
          '而大東亞共和國最不需要的就是廢物。',
          '@@RIGHT@@',
          'Security alert.',
          'No one escaped.'
        ]
      },
    }
  };

  G.BRDATA = { LIGHT_PORTRAIT, EGG_PORTRAITS, DEAD_PORTRAITS, STORY, START_W, START_X, RAND_LO, RAND_HI, TOUHOU, PROF_KEYS, AREAS, SCHOOL, CLINIC, OLDSCHOOL, KIND_LABEL, WKIND, ITEMS, RECIPES, CLUBS, BR_CLUBS, CLUB_BY_NAME, SPORT_STAMINA_PAY, STATIC_FIND_BONUS, clubNote, BASIC_POL, BATTLE_POL, WEATHERS, SHOP, BR_STUDENTS, FAM, GIV_M, GIV_F, PERS, PHRASES, LASTS, MOTTOS, CHAT, FLAVOR_EXPLORE, ICONS, NPC_ICONS, MAP_TILES };
})(typeof window !== 'undefined' ? window : globalThis);
