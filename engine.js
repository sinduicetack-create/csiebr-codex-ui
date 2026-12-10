/* 孤島大逃殺 SOLO — 遊戲引擎（純邏輯，瀏覽器與 node 共用；全部自行撰寫） */
(function (G) {
  'use strict';
  const D = G.BRDATA;
  const MIN = 60000, WAVE = 30, START_CLOCK = 20 * 60;
// 顯示時鐘倍率 K=4：內部時間（AI 間隔、休息、駭入時限…）完全不變，只是畫面上的遊戲時鐘走 4 倍快。
// 內部每 30 分鐘一波 → 顯示每 2 小時一波：20:00 開局、22:00／00:00／02:00／04:00／06:00 公告、08:00 全島封鎖。現實時間不變。
const CLOCK_K = 4;
// 速度列的標籤（t585u）：標籤 ＝ 顯示時鐘相對現實的倍率。內部倍率 s.speed ＝ 標籤 ÷ 4，所以新的 1x ＝ 內部 0.25 ＝ 顯示時鐘與現實同步；新的 4x ＝ 舊的 1x；新的 240x ＝ 舊的 60x。
const SPEED_LABELS = [1, 4, 20, 80, 240], SPECTATE_SPEED_LABELS = [40, 120, 240], SPECTATE_START_LABEL = 120;
const BASE_SPEED = 1 / CLOCK_K; // 新的 1x（內部倍率）
const speedLabel = speed => speed * CLOCK_K, speedFromLabel = label => label / CLOCK_K;
// 程式解除碼：金發死後，顯示時間 6 小時內沒人使用 → 政府安全警報（流局）。顯示 6 小時 ＝ 360 顯示分鐘 ÷ K ＝ 90 內部分鐘；剩最後 1 小時（顯示）時再提醒一次。
const CODE_NAME = '程式解除碼';
const CODE_ALARM_DISPLAY_HOURS = 6;
const CODE_ALARM_MIN = CODE_ALARM_DISPLAY_HOURS * 60 / CLOCK_K;
const CODE_WARN_MIN = CODE_ALARM_MIN - 60 / CLOCK_K; // 倒數剩最後 1 小時（顯示）＝ 已過 5 小時
// 恢復（Set B）：速率單位＝每遊戲秒（內部時間；以 msta=300、mhp=100 為基準，依最大值等比）
const REGEN_STA = 0.5, REGEN_HP = 0.05;   // 被動恢復：隨遊戲時間一直在走，休息中也算
const REST_STA = 1.5, REST_HP = 0.3;      // 休息中的總速率（含被動）：睡眠耐力、治療體力
const FAST_REST_MULT = 1;                 // 快速遊玩的休息加倍已取消（被動＋休息速率已大幅提高；快速遊玩只剩耐力消耗減半）
  const COST = { move: 10, explore: 20, attack: 0, aid: 50, poisonCheck: 30 }; // BR1.19：攻擊不耗耐力、應急措施 50（okyu_sta）、毒見 30（dokumi_sta）
  const MINREST = 1; // 不到 1 遊戲分鐘就返回 → 沒有回復
  const DIFF = {
    // npc＝政府方 NPC（BR1.19 admin.cgi 數值）的縮放：困難＝原版原值；簡單／普通調低，單人才打得贏（本作設定）
    easy: { npc: 0.12, st: 0.55, hp: 50, agg: 0.65, dumb: 0.08, int: 1.25, hunt: 0.45, pdmg: 0.18, n: '簡單' },
    normal: { npc: 0.16, st: 0.65, hp: 60, agg: 0.85, dumb: 0.04, int: 1, hunt: 0.6, pdmg: 0.25, n: '普通' },
    hard: { npc: 0.3, st: 0.8, hp: 75, agg: 1.25, dumb: 0.01, int: 0.85, hunt: 1, pdmg: 0.4, n: '困難' }
  };
  let R = Math.random;
  const ri = (a, b) => a + Math.floor(R() * (b - a + 1));
  const pick = arr => arr[Math.floor(R() * arr.length)];
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  function mulberry(seed) { let t = seed >>> 0; return function () { t += 0x6D2B79F5; let r = Math.imul(t ^ (t >>> 15), 1 | t); r ^= r + Math.imul(r ^ (r >>> 7), 61 | r); return ((r ^ (r >>> 14)) >>> 0) / 4294967296; }; }

  function mkItem(name, extra) {
    const t = D.ITEMS[name]; if (!t) return null;
    const it = { n: name, k: t.k, e: t.e, d: t.d };
    if (t.mag) it.mag = t.mag;
    if (t.ammo) it.ammo = t.ammo;
    if (t.start) it.start = 1; // 開局制服／水手服：不能用針線包補
    if (t.poison || (t.pz && R() < t.pz)) it.p = 1; // 天然帶毒（冰沙、大桃沙牛奶、生命之水…）
    return Object.assign(it, extra || {});
  }
  const isFood = it => it && (it.k === 'HH' || it.k === 'HS' || it.k === 'HB');
  const hasPoisonClubBonus = club => club === '烹飪社' || club === '茶道社';
  const poisonTools = new Set(['毒藥', '幽靈的毒藥']);
  const isPoisonTool = it => !!it && poisonTools.has(it.n);
  const LIGHT_NOTE = '𝙳Ǝ⊲⊢𝙷 𝙽𝟎⊢𝙴♾️'; // 夜神月專屬：無限次使用的死亡筆記本（只能寫探索時遇到的對手）
const lethalFoods = new Set(['輕油', '汽油', '大天兵的氣息']);
  const isLethalFood = it => !!it && lethalFoods.has(it.n);
  // 惡作劇／陷阱物：吃的效果不變，但不能當食物來驗毒或下毒
  const uncheckableFoods = new Set(['★生命之水★', '大天兵的氣息', '輕油', '汽油', '肥料']);
  // 福利社食物一律清毒；唯獨 ★生命之水★ 是高酒精製品，買來仍天然帶毒（pz 1），作為可燃式烏龍茶的原料
  const shopKeepsPoison = n => n === '★生命之水★';
  const isUncheckableFood = it => !!(it && uncheckableFoods.has(it.n));
  const isPoisonableFood = it => isFood(it) && !isUncheckableFood(it);
  // null＝非食物、'uncheckable'＝無法驗、'poison'＝有毒、'safe'＝沒問題
  const poisonInspect = it => {
    if (!isFood(it)) return null;
    if (isUncheckableFood(it)) return 'uncheckable';
    return it.p ? 'poison' : 'safe';
  };
  const militaryRadars = new Set(['簡易軍用雷達', '簡易軍用雷達●改', '■軍用雷達■', '簡易雷達●改']);
  const batteryNames = new Set(['電池', '雷達用電池']);
  const isWeapon = it => it && it.k[0] === 'W';
  const isArmor = it => it && it.k[0] === 'D';
  // 槍（WG）與弓（WA，t564u）共用裝彈機制：d＝目前裝填數、mag＝上限、ammo＝彈藥名（槍預設子彈；弓是彈珠／箭矢）
  const isGun = w => !!w && (w.k === 'WG' || w.k === 'WA');
  const isBow = w => !!w && w.k === 'WA';
  const isAmmo = it => !!it && (it.n === '子彈' || it.n === '箭矢' || it.n === '彈珠');
  const ammoOf = w => (w && w.ammo) || '子彈';
  const wkind = a => (a.w ? (isGun(a.w) && a.w.d <= 0 ? '毆' : isBow(a.w) ? '弓' : D.WKIND[a.w.k]) : '毆'); // 沒子彈的槍／弓＝鈍器
  const isRanged = a => !!(a.w && isGun(a.w) && a.w.d > 0); // 裝了彈的槍／弓＝遠距離
  // 弓系熟練度＝投、槍兩系的平均（攻擊時兩系各 +1）；其他系照舊
  const profOf = (a, kind) => kind === '弓' ? Math.floor((a.prof['投'] + a.prof['槍']) / 2) : a.prof[kind];
  let BOW_ATT = 0.5;     // 弓系（裝了彈藥）的攻擊力只加「攻」的這個比例（投系是 0.5、槍／近戰是 1）
  const BOW_BREAK = 0.75; // 沒彈藥的弓當鈍器揮一次，有 75% 機率壞掉
  const wname = a => (a.w ? a.w.n : '空手');
  const VERB = { 毆: '痛毆', 斬: '砍向', 槍: '射擊', 弓: '射向', 投: '投向', 爆: '炸向' };
  const KILLV = { 毆: '毆殺', 斬: '斬殺', 槍: '射殺', 弓: '射殺', 投: '擊殺', 爆: '炸死' };
  const ATKNAME = { 毆: '毆打', 斬: '斬擊', 槍: '射擊', 弓: '射箭', 投: '投擲', 爆: '引爆' };
  const BASEEXP = 9, BASE = 20; // BR1.19 br.cgi
  const nextExp = lv => lv * BASEEXP + (lv - 1) * BASEEXP; // attack.cgi LVUPCHK
  // 原站：每班男子／女子各 21 號，人多就分到下一班（2022 首頁「本局限 7 班（共 294 人）」；進行狀況「3年A班 男子3號」）
  const SEAT = { M: '男子', F: '女子' };
  const seatCls = a => `3年${'ABCDEFG'[Math.floor((a.no - 1) / 21)] || 'G'}班`;
  const seatNo = a => `${SEAT[a.sex]}${(a.no - 1) % 21 + 1}號`;
  const full = a => (a.npc ? a.name : `${a.name}（${seatCls(a)} ${seatNo(a)}）`);
  // 本作節奏調整（非 BR1.19）：原版一局跑好幾天，這裡 3 小時；AI 行動間隔 ×PACE，讓每個人在 3 小時內有原版好幾天的行動量
  let PACE = 0.8, DMG_PACE = 3;
  // 終盤調整（本作，非 BR1.19）：攻擊意願倍率、探索率倍率、行動間隔倍率、發見率加成
  let LATE_AGG = 1.25, END_AGG = 1.4, LATE_EX = 1.25, LATE_INT = 0.5, FIND_LATE = 1.3, FIND_END = 1.6;
  const HACK_WINDOW = 60, HACK_TIME = 0;
  // 原版：行動電話＋PowerBook 合成「行動PC」，用電池充電後駭入（整點時一定失敗）。共筆：資訊社約 1/4，其他社團約 1/9
  const pcOf = a => a.items.find(x => x && x.n === '行動PC') || null;
  const hasLaptop = a => !!pcOf(a);
  function hackChance(s, a) {
    return a.club === '資訊社' ? 1 : 0.11;
  }


  function clock(s, gt) {
    const tot = START_CLOCK * 60 + Math.floor((gt === undefined ? s.gt : gt) * CLOCK_K / 1000);
    const h = Math.floor(tot / 3600) % 24, m = Math.floor(tot / 60) % 60, sec = tot % 60;
    return [h, m, sec].map(x => String(x).padStart(2, '0')).join(':');
  }
  // 結局流程文本：集中在 data.js 的 STORY（XML 填空表的 id 與 key 對應）
  function story(key, vars) { let x = (D.STORY && D.STORY[key]) || ''; for (const k in (vars || {})) x = x.split('{' + k + '}').join(vars[k]); return x; }
  function hm(s, gt) { const c = clock(s, gt).split(':'); return `${c[0]}時${c[1]}分`; }
  // 整點駭入必敗：每個顯示整點的前 4 分鐘（XX:00–XX:03）。4 個顯示分鐘 ＝ 1 個內部分鐘，現實長度與舊版的「整點那一分鐘」相同
  const HOUR_FAIL_MINUTES = CLOCK_K;
  function hourWindow(s, gt) { return Number(clock(s, gt).slice(3, 5)) < HOUR_FAIL_MINUTES; }
  // 天象時段（顯示時鐘，自 20:00 起算的分鐘）：入夜 <22:00、深夜 <02:00、凌晨 <04:00、黎明前 <05:30、黎明（日出）<07:00、早晨
  const SKY_BANDS = ['入夜', '深夜', '凌晨', '黎明前', '黎明', '早晨'], SKY_CUT = [120, 360, 480, 570, 660];
  function skyBand(s, gt) { const m = Math.floor((gt === undefined ? s.gt : gt) * CLOCK_K / MIN); let b = 0; while (b < SKY_CUT.length && m >= SKY_CUT[b]) b++; return b; }
  function areaDesc(s, i) { const a = D.AREAS[i]; return a.sky ? a.sky[skyBand(s)] : a.f; } // 提到天空／天色的地區敘述依時段變化
  const P = s => s.st[s.pi];

  // ---------- 記錄 ----------
  function plog(s, x, c) { s.log.push({ t: s.gt, g: s.lg, x, c: c || '' }); if (s.log.length > 160) s.log.splice(0, s.log.length - 160); s.rev++; }
  function group(s) { s.lg = (s.lg || 0) + 1; }
  function news(s, x, c) { s.news.push({ t: s.gt, x, c: c || '' }); s.rev++; }
  function chat(s, name, m, me) { s.chat.push({ t: s.gt, n: name, m, me: !!me }); if (s.chat.length > 80) s.chat.shift(); s.rev++; }

  // ---------- 建立 ----------

  function mkStudent(s, id, sex, no, o) {
    const df = DIFF[s.diff];
    const ai = !o.isP;
    const k = ai ? df.st : 1;
    const club = D.CLUBS.find(c => c.n === o.club)
      || D.BR_CLUBS.find(c => c.n === o.originalClub)
      || pick(D.CLUBS);
    const a = {
      id, sex, no, isP: !!o.isP, name: o.name, por: o.por, th: o.th || null, pers: o.pers || null,
      phrase: o.phrase || pick(D.PHRASES), last: o.last || pick(D.LASTS), motto: o.motto || pick(D.MOTTOS),
      lv: 1, exp: 0, luck: 5, mhp: ai ? df.hp : 100, msta: club.n === '田徑社' ? 450 : 300, att: 0, def: 0, // regist.cgi：攻 50+r、防 100-r（r=0～24）、體 100、耐 300
      // 原站共筆：制服／水手服 5/30（男女有別）；說明書：麵包×2、水×2、隨機一份武器（防彈背心、雷達等特殊物品也算這一份）
      w: null, eq: { DB: mkItem(sex === 'F' ? '水手服' : '制服'), DH: null, DA: null, DF: null, DO: null },
      items: (() => {
        const gear = o.gear
          ? o.gear.map(item => typeof item === 'string' ? mkItem(item) : mkItem(item.n, { d: item.d }))
          : [mkItem(R() < D.START_W.length / (D.START_W.length + D.START_X.length) ? pick(D.START_W) : pick(D.START_X))];
        { const gun0 = gear.find(item => isGun(item)); if (gun0) gear.push(mkItem(ammoOf(gun0))); }
        return [mkItem('麵包'), mkItem('水'), gear[0] || null, gear[1] || null, gear[2] || null, null];
      })(),
      prof: { 毆: 0, 斬: 0, 槍: 0, 投: 0, 爆: 0 }, money: o.isP ? 5000 : ri(200, 1500), club: club.n,
      pol: 0, bpol: 0, inj: [], poison: 0, poisonBy: null, area: D.SCHOOL, alive: true, kills: 0,
      rest: null, nextAct: 0, dealt: 0, team: null, ignore: {}, campPhase: 0
    };
    { const r = ri(0, 24); a.att = Math.round((50 + r) * k); a.def = Math.round((100 - r) * k); }
    a.hp = a.mhp; a.sta = a.msta;
    for (const kk in club.prof) a.prof[kk] += club.prof[kk];
    if (ai) {
      const pp = D.PERS[a.pers]; a.pol = pp.pol; a.bpol = pp.bpol;
      if (a.pers === 'poisoner') a.items[4] = mkItem('毒藥');
      if (a.pers === 'camper') a.items[4] = mkItem(pick(['捕獸夾', '地雷', '飛鏢']));
      a.margin = ri(5, 16);
    }
    return a;
  }

  function firstActionTime(a) {
    return (a.pers === 'camper' ? ri(10, 120) : ri(20, 1200)) * 1000;
  }

  function addTouhouClassmates(s, nums, pers, used) {
    const cast = shuffle(D.TOUHOU.filter(c => !used.has(c.n)));
    const persFor = new Map(); for (const c of cast) { if (c.pers) { const i = pers.indexOf(c.pers); if (i >= 0) { pers.splice(i, 1); persFor.set(c.id, c.pers); } } }
    for (const sx of ['M', 'F']) {
      while (nums[sx].length) {
        const no = nums[sx].pop();
        const c = cast.pop();
        let nm = c ? c.n : null; if (!nm) { do { nm = pick(D.FAM) + pick(sx === 'M' ? D.GIV_M : D.GIV_F); } while (used.has(nm)); } used.add(nm);
        const a = mkStudent(s, s.st.length, sx, no, { name: nm, por: ri(0, 20), th: c ? c.id : null, club: c && c.club, pers: (c && persFor.get(c.id)) || pers.pop(), phrase: c && c.phrase, last: c && c.last, motto: c && c.motto });
        a.nextAct = firstActionTime(a);
        s.st.push(a);
      }
    }
  }

  function newGame(reg) {
    reg = reg || {};
    if (reg.seed !== undefined) R = mulberry(reg.seed);
    const s = {
      v: 2, diff: reg.diff || 'normal', speed: BASE_SPEED, paused: false, autoPause: true, /* 新局預設新的 1x（現實時間，t585u） */ gt: 0, lastReal: Date.now(),
      st: [], pi: 0, ground: D.AREAS.map(() => []), traps: D.AREAS.map(() => []), forb: [], sched: [], wave: 0,
      weather: ri(0, 5), news: [], chat: [], log: [], lg: 0, pend: null, over: null, final: null, spectate: false,
      nextChat: ri(1, 3) * MIN, replyAt: 0, rev: 1, recruits: [], radar: null, round: reg.round || 1,
      deathNotesFound: 0,
      ps: { explores: 0, moves: 0, found: 0, taken: 0 }
    };
    const profile = reg.quickStart ? pick(D.BR_STUDENTS) : null;
    const sex = (profile ? profile.sex : reg.sex) === 'F' ? 'F' : 'M';
    const nums = { M: [], F: shuffle([...Array(42)].map((_, i) => i + 1)) };
    const pno = profile ? 21 + profile.seat : sex === 'M' || !reg.touhouCast ? ri(1, 21) : nums.F[nums.F.length - 1];
    if (profile && sex === 'F') nums.F.splice(nums.F.indexOf(pno), 1);
    else nums.F.pop();
    const pers = []; const dist = { aggressive: 7, rebel: 4, cautious: 6, looter: 6, hider: 6, camper: 7, poisoner: 5 };
    for (const k in dist) for (let i = 0; i < dist[k]; i++) pers.push(k);
    shuffle(pers);
    const name = profile ? profile.name : (reg.fam || '無名') + (reg.giv || '氏');
    const used = new Set([name]);
    let id = 0;
    const player = mkStudent(s, id++, sex, pno, {
      isP: true, name, por: profile ? profile.seat - 1 : reg.por || 0,
      club: profile ? profile.club : reg.club, originalClub: profile?.club, gear: profile?.gear,
      phrase: reg.phrase, last: reg.last, motto: reg.motto
    });
    if (!profile && reg.fam === '新都' && reg.giv === '先生') {
      player.testProfile = true;
      player.hp = player.mhp = player.sta = player.msta = player.money = 65535;
      for (const kind of D.PROF_KEYS) player.prof[kind] = 100;
    }
    if (!profile && reg.fam === '夜神' && reg.giv === '月') { // 彩蛋：開局自創角色「夜神 月」→ 玩家就是夜神月（轉生特典：無限死亡筆記本）
      player.light = true;
      const slot = player.items.findIndex(x => !x);
      player.items[slot >= 0 ? slot : player.items.length - 1] = mkItem(LIGHT_NOTE);
    }
    { // 彩蛋：開局自創「七夜／遠野 志貴」「兩儀 式／織」→ 玩家是直死角色：劍系熟練 100、起始多一把小刀、戰鬥畫面有「直死」即死選項（沒有額外劇情文字）
      const dc = !profile && DIRECT_CHARS.find(([f, g]) => reg.fam === f && reg.giv === g);
      if (dc) {
        player.direct = dc[2]; player.prof['斬'] = 100;
        const slot = player.items.findIndex(x => !x);
        player.items[slot >= 0 ? slot : player.items.length - 1] = mkItem(DIRECT_KNIFE);
      }
    }
    s.st.push(player);
    if (!reg.touhouCast || profile) {
      const replaced = profile || D.BR_STUDENTS.find(c => c.name === name)
        || D.BR_STUDENTS.find(c => c.sex === sex && c.seat === (pno - 1) % 21 + 1);
      for (const c of D.BR_STUDENTS) {
        if (c === replaced) continue;
        const a = mkStudent(s, id++, c.sex, 21 + c.seat, {
          name: c.name, por: c.seat - 1, club: c.club, originalClub: c.club, gear: c.gear, pers: pers.pop()
        });
        a.nextAct = firstActionTime(a);
        s.st.push(a);
      }
    } else {
      addTouhouClassmates(s, nums, pers, used);
    }

    // 依學號排序（玩家保持 id 0，pi 指向）
    s.st.sort((x, y) => (x.sex === y.sex ? x.no - y.no : x.sex === 'M' ? -1 : 1));
    s.st.forEach((a, i) => { a.id = i; if (a.isP) s.pi = i; });
    // 禁區排程
    const rest = shuffle(D.AREAS.map((_, i) => i).filter(i => i !== D.SCHOOL && i !== D.OLDSCHOOL));
    // 廢校固定在最後一波（第 6 波）才成為禁區；分校維持第一波
    s.sched = [[D.SCHOOL, ...rest.splice(0, 4)], rest.splice(0, 4), rest.splice(0, 4), rest.splice(0, 4), rest.splice(0, 4), [...rest.splice(0), D.OLDSCHOOL]];
    if (R() < PRESIDENT_START_CHANCE) s.presidentDeadStart = true; // 開局 25%：這局總統會在第一次禁區公告時病逝（隱藏；見 presidentFalls）
    for (const a of s.st) news(s, `${full(a)} 轉入本校。`, 'join'); // 原站進行狀況：每個人都有一行「轉入本校」
    news(s, `新一輪大逃殺開始。 【天氣:${D.WEATHERS[s.weather || 0].n}】`, 'sys');
    group(s);
    plog(s, '你在分校的教室裡醒來。走廊上傳來同學們一個一個離開的腳步聲。', 'y');
    plog(s, '出發前可到「特殊 → 福利社」使用開局資金。分校和廢校都有福利社，變成禁區後會停止營業。', 'g');
    if (player.light) plog(s, story('light.start'), 'y');
    if (player.club === '弓道社') for (const ln of story('bow.club.start').split('\n')) plog(s, ln, 'y'); // 弓道社開場口上（t573u）
    plog(s, '那麼，要做什麼呢？');
    return s;
  }

  // ---------- 查詢 ----------
  // 顯示時間（中文）：二十三時四十二分／二十時整。用在流局結局的 {TIME}
  const CN_DIGIT = '零一二三四五六七八九';
  const cnNum = n => n < 10 ? CN_DIGIT[n] : n < 20 ? '十' + (n % 10 ? CN_DIGIT[n % 10] : '') : CN_DIGIT[Math.floor(n / 10)] + '十' + (n % 10 ? CN_DIGIT[n % 10] : '');
  function clockCn(s, gt) { const [h, m] = clock(s, gt).split(':').map(Number); return cnNum(h) + '時' + (m ? (m < 10 ? '零' : '') + cnNum(m) + '分' : '整'); }
  const alive = s => s.st.filter(a => a.alive && !a.npc);
  const inArea = (s, ar) => s.st.filter(a => a.alive && a.area === ar);
  const mates = (s, a, b) => !!(a.team && b.team && a.team === b.team);
  const waveTime = (s, k) => (s.noZones || (s.hack && !s.hack.done) ? Infinity : (k + 1) * WAVE * MIN + (s.shift || 0));
  function nextWaveAreas(s) { return s.wave < s.sched.length ? s.sched[s.wave] : []; }
  function safeAreas(s, avoidNext) {
    const nx = nextWaveAreas(s);
    let ok = D.AREAS.map((_, i) => i).filter(i => i !== D.SCHOOL && !s.forb.includes(i) && !(s.hack && !s.hack.done && s.hack.saved.includes(i) && (s.relockAt || s.hack.until - s.gt < 12 * MIN)));
    if (!ok.length) ok = D.AREAS.map((_, i) => i).filter(i => i !== D.SCHOOL && !s.forb.includes(i));
    if (avoidNext) { const b = ok.filter(i => !nx.includes(i)); if (b.length) ok = b; }
    return ok;
  }
  function weather(s) { return D.WEATHERS[s.weather]; }
  // 經典 BR 的熟練倍率：每 20 點一級 0.9 / 0.95 / 1.0 / 1.05 / 1.1 / 1.15
  function profMult(p) { return [0.9, 0.95, 1, 1.05, 1.1][Math.floor(p / 20)] || 1.15; }
  function bareAtk(a) { return 0; } // BR1.19：空手 watt=0
  function weaponAtk(a, w) { if (!w) return 0; if (isBow(w) && w.d <= 0) return 0; if (isGun(w) && w.d <= 0) return w.e / 10; return w.e; } // 沒子彈的槍：watt/10；沒彈藥的弓（t571u）：武器攻擊 0＝空手的基礎毆系攻擊（只剩角色本身的攻擊力）
  const attackBase = (a, w) => weaponAtk(a, w) + (w?.k === 'WE' ? 0 : w?.k === 'WT' ? a.att / 2 : isBow(w) && w.d > 0 ? a.att * BOW_ATT : a.att);
  function power(a) {
    const kind = wkind(a), p = profOf(a, kind);
    return attackBase(a, a.w) * profMult(p);
  }
  function armorSum(a) { let t = 0; for (const k in a.eq) if (a.eq[k]) t += a.eq[k].e; return t; }
  // 攻防倍率（BR1.19 TACTGET／TACTGET2，加算式）：主動方用基本方針、應戰方用應戰方針；天氣；地區；腕傷
  function areaMod(a, role) {
    const ar = D.AREAS[a.area]; if (!ar) return { da: 0, dd: 0 };
    if (ar.cs) return { da: ar.cs[0], dd: ar.cs[1] };                 // CSIEBR 共筆數值優先
    const v = role === 'act' ? 0.1 : 0.2;                               // BR1.19：主動 ±0.1、應戰 ±0.2
    return { da: ar.code === 'WU' ? v : ar.code === 'WD' ? -v : 0, dd: ar.code === 'DU' ? v : ar.code === 'DD' ? -v : 0 };
  }
  function atp(s, a, role) {
    const pol = role === 'act' ? D.BASIC_POL[a.pol] : D.BATTLE_POL[a.bpol];
    return 1 + pol.da + weather(s).da + areaMod(a, role).da - (a.inj.includes('腕') ? (role === 'act' ? 0.2 : 0.1) : 0);
  }
  function dfp(s, a, role) {
    const pol = role === 'act' ? D.BASIC_POL[a.pol] : D.BATTLE_POL[a.bpol];
    return 1 + pol.dd + weather(s).dd + areaMod(a, role).dd;
  }
  function estPower(s, a) { return Math.max(5, power(a) - (a.def + armorSum(a)) * 0.5) * (a.hp / a.mhp + 0.3); } // AI 估算用
  const FAST_PLAY_MINUTES = 60;
  const fastPlayOn = s => !!(s.fastPlay && s.gt < s.fastPlay.until);
  const sportOf = a => D.CLUB_BY_NAME[a?.club]?.sport;
  const staminaCost = (s, cost, a) => Math.ceil(cost * (sportOf(a) !== undefined ? D.SPORT_STAMINA_PAY : 100) / (fastPlayOn(s) ? 200 : 100));

  function moveCostRange(a) {
    return a.inj.includes('足') ? [13, 17] : [8, 12];
  }
  function moveCost(s, a) {
    return staminaCost(s, ri(...moveCostRange(a)), a);
  }
  function exploreCost(s, a) {
    const cost = a.inj.includes('足') ? ri(20, 24) : ri(15, 19);
    return staminaCost(s, cost, a);
  }

  function fastRestOverlap(s, rest) {
    return s.fastPlay ? Math.max(0, Math.min(s.gt, s.fastPlay.until) - Math.max(rest.since, s.fastPlay.from)) : 0;
  }

  function setFastPlay(s, on) {
    if (on === fastPlayOn(s)) return;
    for (const a of s.st) {
      if (a.rest) a.rest.fastMs = (a.rest.fastMs || 0) + fastRestOverlap(s, a.rest);
    }
    s.fastPlay = on ? { from: s.gt, until: s.gt + FAST_PLAY_MINUTES * MIN } : null;
    news(s, on ? '省耐模式啟用。耐力消耗減半（不改變時間速度）。' : '省耐模式已關閉。', 'sys');
  }
  // ---------- 連鬥 ----------
  const RENGO_AT = 10; // 剩下 10 人以下進入連鬥：可以連續攻擊同一個對手
  function rengo(s) { return alive(s).length <= RENGO_AT; }
  // 腹傷恢復減半、專心治療（bpol 4）恢復加倍：被動與休息都套用
  const regenK = a => { let k = 1; if (a.inj?.includes('腹')) k *= 0.5; if (a.bpol === 4) k *= 2; return k; };
  function restRate(a) { // 休息中「額外」速率（每遊戲分鐘）；總速率＝被動＋額外（睡眠 1.5/s、治療 0.3/s）
    const k = regenK(a);
    return { hp: a.mhp / 100 * (REST_HP - REGEN_HP) * 60 * k, sta: a.msta / 300 * (REST_STA - REGEN_STA) * 60 * k };
  }
  function restGain(s, a) {
    if (!a.rest) return { hp: 0, sta: 0, el: 0 };
    const el = (s.gt - a.rest.since) / MIN;
    if (el < MINREST) return { hp: 0, sta: 0, el };
    const r = restRate(a), t = a.rest.type;
    const bonus = ((a.rest.fastMs || 0) + fastRestOverlap(s, a.rest)) / MIN * (FAST_REST_MULT - 1);
    return {
      hp: (t === '治療' || t === '靜養') ? Math.min(a.mhp - a.hp, Math.floor(r.hp * el)) : 0,
      sta: (t === '睡眠' || t === '靜養') ? Math.min(a.msta - a.sta, Math.floor(r.sta * (el + bonus))) : 0, el
    };
  }
  // 被動恢復：每次遊戲時鐘前進時，替所有活著的人（玩家、同學、政府方 NPC）補上 dt 秒的恢復；不整數的部分留在 a.sr／a.hr
  function passiveRegen(s, sec) {
    for (const a of s.st) {
      if (!a.alive) continue;
      const k = regenK(a);
      if (a.msta && a.sta < a.msta) { a.sr = (a.sr || 0) + REGEN_STA * a.msta / 300 * k * sec; const n = Math.floor(a.sr); if (n > 0) { a.sta = Math.min(a.msta, a.sta + n); a.sr -= n; } } else a.sr = 0;
      if (a.mhp && a.hp < a.mhp && !a.poison) { a.hr = (a.hr || 0) + REGEN_HP * a.mhp / 100 * k * sec; const n = Math.floor(a.hr); if (n > 0) { a.hp = Math.min(a.mhp, a.hp + n); a.hr -= n; } } else a.hr = 0;
    }
  }
  function setClock(s, to) { if (to > s.gt) passiveRegen(s, (to - s.gt) / 1000); s.gt = to; }
  function applyRest(s, a, end) {
    const g = restGain(s, a);
    a.hp += g.hp; a.sta += g.sta;
    if (end) a.rest = null;
    else if (a.rest && g.el >= MINREST) { a.rest.since = s.gt; delete a.rest.fastMs; }
    return g;
  }

  // ---------- 死亡 / 結束 ----------
  function die(s, v, k, cause, kind, weapon) {
    if (!v.alive) return;
    v.alive = false; v.hp = 0; v.rest = null; v.deathT = s.gt; v.cause = cause; v.killer = k ? k.id : null; v.killKind = kind || null;
    if (weapon) v.killWeapon = weapon;
    if (cause === 'fight' && v.shattered) {
      const drops = lootOptions(v);
      for (const { src } of drops) s.ground[v.area].push(takeFrom(v, src));
      news(s, `${v.name} 的屍體四散，無法搜屍。${drops.length ? '遺留物品散落在 ' + D.AREAS[v.area].n + '。' : ''}`, 'crit-gold');
    }
    if (!v.npc) s.lastStudentDeath = v.id;
    const last = `<span class="last">(${v.last})</span>`; // 原站：「… 炸死 …（3年A班 男子6號） 。 (遺言)」
    if (k && k !== v && k.alive !== undefined) {
      if (v.npc) k.npcKills = (k.npcKills || 0) + 1; else k.kills++;
      k.money += v.money; v.money = 0;
      if (cause !== 'fight') { k.exp += Math.max(1, Math.floor((v.lv - k.lv) / 5)) + 1; levelCheck(s, k, null); } // 毒死／陷阱：POISONDEAD 同樣給經驗
    }
    if (v.npc) {
      if (cause === 'deathnote') news(s, story('dn.jinfa.news', { NAME: v.name }), 'win'); // 死亡筆記本寫下金發的名字：沒有擊殺者
      else if (cause === 'lightnote') news(s, story('light.write.news', { NAME: v.name }), 'win');
      else if (cause === 'shiki' || cause === 'ryougi') news(s, story('direct.' + cause + '.line', { TARGET: v.name }), 'win');
      else news(s, `<b>${full(k)}</b> 用 ${wname(k)} 打倒了 <b>${v.name}</b>！`, 'win');
      if (k && !k.isP && k.alive && !k.npc) aiLoot(s, k, v);
      if (v.fakeJinfa) onFakeDown(s, v, k);
      else if (v.pers === 'teacher') onTeacherDown(s, v, k);
      return;
    }
    if (cause === 'fight') news(s, `<b>${full(k)}</b> ${KILLV[kind] || '殺死'} <b>${full(v)}</b> 。 ${last}`, 'kill');
    else if (cause === 'forb') news(s, `<b>${full(v)}</b> 還待在 ${D.AREAS[v.area].n}，頸環爆炸而死。 ${last}`, 'forb');
    else if (cause === 'poison') news(s, `<b>${full(v)}</b> 毒發身亡了。${k && k !== v ? `（下毒者：${k.name}）` : ''} ${last}`, 'kill');
    else if (cause === 'trap') news(s, `<b>${full(v)}</b> 誤中陷阱而死。 ${last}`, 'kill');
    else if (cause === 'accident') news(s, `<b>${full(v)}</b> 在 ${D.AREAS[v.area].n} 遭遇意外而死。 ${last}`, 'kill');
    else if (cause === 'exec') news(s, `<b>${full(v)}</b> 駭入時機材損壞，頸環爆炸——政府的處刑。 ${last}`, 'forb');
    else if (cause === 'fortune') news(s, `<b>${full(v)}</b> 抽到凶籤，體力耗盡倒下了。 ${last}`, 'kill');
    else if (cause === 'deathnote') news(s, `<b>${full(v)}</b> 因為死亡筆記本而死。 ${last}`, 'kill');
    else if (cause === 'lightnote') news(s, story('light.write.news', { NAME: v.name }), 'kill');
    else if (cause === 'shiki' || cause === 'ryougi') news(s, story('direct.' + cause + '.line', { TARGET: v.name }), 'kill');
    else if (cause === 'dnself') { news(s, story('dn.self.news', { NAME: v.name }), 'kill'); chat(s, '本部', story('dn.self.news', { NAME: v.name })); }
    else if (cause === 'doomFood') news(s, `${v.name} 使用了大天兵的氣息，真是個天兵。`, 'kill');
    else if (cause === 'lethalFood') news(s, `<b>${full(v)}</b> 吃下了致命道具，倒下了。 ${last}`, 'kill');
    else if (cause === 'tired') news(s, `<b>${full(v)}</b> 力氣用盡，倒下了。 ${last}`, 'kill');
    if (v.isP) {
      s.over = { type: 'dead', t: s.gt, cause, killer: k && k !== v ? k.id : null, kind };
      group(s); plog(s, `你死了……${k && k !== v ? `（${full(k)}）` : ''}`, 'r');
    }
    if (!v.isP && k && !k.isP && !k.npc && k.alive && cause === 'fight') aiLoot(s, k, v);
    if (R() < 0.35) s.pendChatDeath = v.name;
    checkEnd(s);
  }
  function checkEnd(s) {
    if (s.batch || s.final) return;
    const al = alive(s);
    const p = P(s);
    if (p.team && p.alive) {
      const mt = al.filter(a => a.team === p.team);
      if (mt.length === al.length && al.length > 1) {
        for (const a of mt) a.team = null;
        news(s, `只剩下隊伍「${p.team}」的成員了……信任瓦解，隊伍自動解散。`, 'sys');
        group(s); plog(s, '只剩下隊友了。隊伍解散，接下來只能靠自己。', 'r');
      }
    }
    if (al.length <= 1 && !s.final) {
      if (al.length === 1 && al[0].isP && s.teacherDead && !s.codeUsed) { darkEnding(s, al[0]); return; }
      if (al.length === 1 && s.dnPresident) { voidEnding(s, al[0]); return; }
      s.final = { winner: al.length ? al[0].id : null, t: s.gt, lastStudentDeath: s.lastStudentDeath ?? null };
      if (al.length) { news(s, `<b>${full(al[0])}</b> 是最後的生存者。`, 'win'); news(s, '遊戲結束．以上本遊戲實施本部選手確認', 'win'); } // news.cgi WINEND
      else { news(s, '沒有任何人活下來。', 'sys'); news(s, '遊戲結束‧時限內無人達成條件，無生還者（流局）', 'forb'); }
      if (al.length && al[0].isP) s.over = { type: 'win', t: s.gt };
      else if (!al.length && P(s).deathT >= s.gt - MIN) s.over = { type: 'none', t: s.gt, cause: P(s).cause }; // 玩家和大家一起倒下 → 流局結局
    }
  }

  // 黑暗結局：真金發已死、程式解除碼沒被使用、主角是唯一存活的學生 → 主角成為下一任「金發」
  function darkEnding(s, p) {
    s.final = { winner: p.id, t: s.gt, ending: 'dark', lastStudentDeath: s.lastStudentDeath ?? null };
    news(s, `<b>${full(p)}</b> 是最後的生存者。`, 'win');
    news(s, story('dark.news'), 'win');
    s.over = { type: 'win', t: s.gt, ending: 'dark' };
  }
  // 空無一人的空虛結局：死亡筆記本寫過「大東亞共和國總統」，之後照 BR 法殺到只剩最後一人（沒有用政變解除碼結束）
  function voidEnding(s, w) {
    s.final = { winner: w.id, t: s.gt, ending: 'void', lastStudentDeath: s.lastStudentDeath ?? null };
    news(s, `<b>${full(w)}</b> 是最後的生存者。`, 'win');
    news(s, story('dn.void.news'), 'win');
    if (w.isP) s.over = { type: 'win', t: s.gt, ending: 'void' };
  }
  // 優勝者履歷（原站 winner.cgi）：每局有勝者就記一筆，電腦同學贏了也記；流局不記
  // 電腦同學的勝利宣言：多半用角色自己的口上（口頭禪／生存之道），偶爾來句梗
  const DECL_MEME = ['修學旅行？我還以為是遠足。', '挖了一整局罐頭，回過神來就贏了。', '我只是路過的。', '先躲先贏，躲到最後就是我的。',
    '別問，問就是運氣。', '頸環摸起來還是冷冷的。', '老師，我可以回家了嗎？', '這不是結束，只是放學而已。', '下一局換你們贏吧，大概。'];
  function winnerDecl(s, a) {
    const h = ((s.round || 0) * 131 + a.id * 17 + (a.kills || 0)) % 10;
    const own = [a.phrase, a.motto].filter(Boolean);
    if (h < 7 && own.length) return own[h % own.length];
    return DECL_MEME[h % DECL_MEME.length];
  }
  function winnerRecord(s) {
    const f = s.final; if (!f || f.winner === null || f.winner === undefined) return null;
    let w, type;
    if (f.winner === 'escape') {
      type = 'escape';
      const p = P(s), alive = (f.survivors || []).map(i => s.st[i]).filter(a => a && a.alive && !a.npc);
      if (p.alive) w = p;
      else { const hk = s.hack && s.st[s.hack.by]; w = (hk && hk.alive) ? hk : (f.by !== null && f.by !== undefined && s.st[f.by] && s.st[f.by].alive && !s.st[f.by].npc) ? s.st[f.by] : alive[0]; }
    } else { type = 'win'; w = s.st[f.winner]; }
    if (!w) return null;
    const tag = { dark: '黑暗結局', void: '蠅之王' }[f.ending];
    return { round: s.round, type, mine: !!w.isP, wk: wkind(w), name: w.name, seat: `${seatCls(w)} ${seatNo(w)}`, club: w.club, kills: w.kills, lv: w.lv,
      time: clock(s, f.t), motto: tag ? tag + (w.isP && w.motto ? '：' + w.motto : '') : (w.isP ? (w.motto || '') : winnerDecl(s, w)), ending: f.ending || (w.light ? 'light' : null) };
  }
  function levelCheck(s, a, lines) {
    while (a.exp >= nextExp(a.lv)) {
      a.luck = savedLuck(a) + 1;
      a.lv++;
      const hpRoll = ri(9, 10), at = ri(3, 5), df = ri(2, 4);
      const h = a.testProfile ? Math.min(hpRoll, Math.max(0, 65535 - a.mhp)) : hpRoll; // attack.cgi lvuprand
      a.mhp += h; a.hp += h; a.att += at; a.def += df; a.sta = Math.min(a.msta, a.sta + 50);
      if (lines) lines.push({ x: `${a.name} 升級了！ [體]+${h} [攻]+${at} [防]+${df}`, c: 'b' });
      else if (a.isP) plog(s, `${a.name} 升級了！ [體]+${h} [攻]+${at} [防]+${df}`, 'b');
    }
  }

  // ---------- 毒 / 陷阱 ----------
  function poisonTick(s, a) {
    if (!a.poison || !a.alive) return;
    const d = ri(0, 7); a.hp -= d; // lib2：int(rand(8))
    if (a.isP) plog(s, `毒性發作了……體力減少 ${d}。`, 'r');
    if (a.hp <= 0) die(s, a, s.st[a.poisonBy] || null, 'poison');
  }
  function eat(s, a, idx, lines, it = a.items[idx]) {
    if (!it) return;
    const say = x => (lines ? lines.push({ x }) : a.isP && plog(s, x));
    if (lethalFoods.has(it.n)) {
      it.d--;
      if (idx !== null && it.d <= 0) a.items[idx] = null;
      if (a.isP) plog(s, it.n === '大天兵的氣息' ? `${a.name} 使用了大天兵的氣息，真是個天兵。` : `吃下了 ${it.n}……`, 'r');
      die(s, a, null, it.n === '大天兵的氣息' ? 'doomFood' : 'lethalFood');
      return;
    }
    if (it.p) {
      const by = it.pb !== undefined ? s.st[it.pb] : null;
      let dmg = Math.round(it.e * (it.poisonPower ?? (hasPoisonClubBonus(by?.club) ? 2 : 1))); // item1：受到「效果值」傷害，料理部特製 ×2
      a.hp -= dmg; a.poison = 1; a.poisonBy = by ? by.id : null;
      if (a.isP) plog(s, `吃下了 ${it.n}……嗚！味道不對，好像被下毒了！ 受到 ${dmg} 點傷害，中毒了！`, 'r');
    } else {
      let msg = '';
      const angel = it.n === '大天使的氣息';
      const hp = angel ? D.ITEMS[it.n].e : (it.hpRecovery ?? (it.k === 'HS' ? 0 : it.e));
      const sta = angel ? D.ITEMS[it.n].e : (it.staRecovery ?? (it.k === 'HH' ? 0 : it.e));
      if (hp) { const g = Math.min(Math.round(hp), a.mhp - a.hp); a.hp += g; msg += `回復了 ${g} 點體力。`; }
      if (sta) { const g = Math.min(Math.round(sta), a.msta - a.sta); a.sta += g; msg += `回復了 ${g} 點耐力。`; }
      if (angel && a.inj.length) { a.inj = []; msg += '所有部位的負傷都痊癒了。'; }
      if (angel) {
        if (a.poison) {
          a.poison = 0;
          a.poisonBy = null;
          msg += '中毒解除了。';
        }
        const announcement = `${a.name} 使用了大天使的氣息。`;
        news(s, announcement, 'sys');
        plog(s, announcement + msg, 'g');
      } else if (a.isP) plog(s, `使用了 ${it.n}。${msg}`);
      if (a.isP && it.n === '蘋果') plog(s, story('apple.eat'), 'm');
    }
    it.d--; if (idx !== null && it.d <= 0) a.items[idx] = null;
    if (a.hp <= 0) die(s, a, it.pb !== undefined ? s.st[it.pb] : null, 'poison');
  }
  function triggerTrap(s, a, ti) {
    const tr = s.traps[a.area][ti]; s.traps[a.area].splice(ti, 1);
    let dmg = Math.floor(R() * (tr.e / 2) + tr.e / 2); // item1：rand(eff/2)+eff/2
    a.hp -= dmg;
    if (a.isP) plog(s, `喀嚓！踩到了某人設的 ${tr.n}！ 受到 ${dmg} 點傷害！`, 'r');
    if (a.hp <= 0) die(s, a, s.st[tr.owner], 'trap');
  }

  // ---------- 戰鬥 ----------
  function evasion(s, b, role) { return b.club === '田徑社' ? 0.05 : 0; } // CSIEBR：田徑社 回避 UP（幅度原站未公布，取 5%）
  // BR1.19 attack.cgi WEPTREAT 的受傷率與部位
  const INJ = { 毆: [15, '頭腕'], 投: [15, '頭腕'], 爆: [15, '頭腕腕足'], 槍: [25, '頭腕腹足'], 弓: [25, '頭腕腹足'], 斬: [25, '頭腕腹足'] };
  // 距離（lib2 TACTGET weps）：S 近、M 中（槍・投）、L 遠（爆）
  const reach = a => { const w = a.w; if (!w || (isGun(w) && w.d <= 0)) return 'S'; return isGun(w) || w.k === 'WT' ? 'M' : w.k === 'WE' ? 'L' : 'S'; };
  const gearLuckByMark = { '☆': 5, '★': 10, '■': 15 };
  function gearLuck(item) {
    if (!isWeapon(item) && !isArmor(item)) return 0;
    const name = item.n.trim();
    return Math.max(gearLuckByMark[name[0]] || 0, gearLuckByMark[name[name.length - 1]] || 0);
  }
  const savedLuck = a => a.luck ?? (5 + (a.npc ? 0 : Math.max(0, a.lv - 1)));
  function rollsCritical(a, weapon) {
    const bonus = [weapon, ...Object.values(a.eq)].reduce((total, item) => total + gearLuck(item), 0);
    return R() * 100 < clamp(savedLuck(a) + bonus, 0, 100);
  }

  const criticalVerbs = { 毆: ['敲', '打'], 斬: ['劈', '斬'], 槍: ['射', '貫'], 弓: ['射', '貫'], 投: ['丟', '投'], 爆: ['炸', '爆'] };
  const injuryParts = ['頭', '腕', '腹', '足'];

  function criticalInjury(target) {
    const healthy = injuryParts.filter(part => !target.inj.includes(part));
    const part = pick(healthy.length ? healthy : injuryParts);
    if (healthy.length) target.inj.push(part);
    return part;
  }

  const clubHitBonus = (a, kind) => D.CLUB_BY_NAME[a.club]?.hit?.[kind] || 0;

  function strike(s, A, B, roleA, lines, counter, duel) {
    const kind = wkind(A), wn = wname(A);
    lines.push({ x: `${A.name} 的${counter ? '反擊' : '攻擊'}！` });
    const w0 = A.w, hadAmmo = !!(isGun(w0) && w0.d > 0);
    // 命中（TACTGET）：基礎命中 + int(熟練/20)，頭傷 -20
    const base = !w0 ? 70 : isGun(w0) ? (hadAmmo ? 50 : 80) : w0.k === 'WS' ? 80 : w0.k === 'WT' ? 70 : w0.k === 'WE' ? 50 : 70;
    const hit = base + clubHitBonus(A, kind) + Math.floor(profOf(A, kind) / BASE) - (A.inj.includes('頭') ? 20 : 0) + (A.club === '田徑社' ? 5 : 0)
      - Math.round(evasion(s, B, roleA === 'act' ? 'bat' : 'act') * 100);
    const distraction = duel && A.npc ? duel.support * 3 : 0;
    const ok = kind === '投' || kind === '弓' || Math.floor(R() * 100) < hit - distraction; // 弓系比照投系：絕對命中
    const specialty = kind === (D.CLUB_BY_NAME[A.club]?.specialty || sportOf(A));
    // 保留每次出手的基礎熟練。專精只在傷到對手時追加 1；有彈的弓固定走投／槍各 +1。
    if (kind === '弓') { A.prof['投'] += 1; A.prof['槍'] += 1; }
    else A.prof[kind] += ok && specialty ? 2 : 1;
    const wk = profMult(profOf(A, kind));
    // 消耗：槍每射一發耗 1 發；投／爆每次用掉 1 個；近戰武器每「命中」一次耐久 -1（Joy 指定），歸零就壞
    const w = A.w; let broke = null; const broke0 = false;
    if (w) {
      if (w.k === 'WT' || w.k === 'WE') { w.d--; if (w.d <= 0) { broke = `${w.n} 用完了。`; A.w = null; } }
      else if (isGun(w)) { if (w.d > 0) w.d--; else if (isBow(w) && R() < BOW_BREAK) { broke = `${w.n} 壞掉了！${story('bow.break.2')}`; A.w = null; } } // 沒彈藥的弓當鈍器揮：75% 壞掉
      else if (ok && (w.d < 99 || w.finiteDurability)) { w.d--; if (w.d <= 0) { broke = `${w.n} 壞掉了！`; A.w = null; } }
    }
    if (A.isP && w && isBow(w) && w.d <= 0 && !broke0) lines.push({ x: story(w.n === '彈弓' ? 'bow.swing.empty.sling' : D.ITEMS[w.n] ? 'bow.swing.empty.bow' : 'bow.swing.empty'), c: 'y' }); // 沒彈藥的弓：彈弓／其他弓各一句（t573u）
    lines.push({ x: `用 ${wn} ${VERB[kind]} ${B.name}！` });
    if (!ok) {
      lines.push({ x: counter ? '可是，千鈞一髮之際避開了！' : '可是，被避開了！' });
      if (broke) lines.push({ x: broke, c: 'y' });
      if (!rollsCritical(A, w0)) return 0;
      const part = criticalInjury(B);
      lines.push({ x: `${A.name} 用 ${wn} ${criticalVerbs[kind][0]}出了會心一擊！擦中 ${B.name} 的${part}部，造成 1 點傷害。`, c: 'y' });
      B.hp--; A.dealt++;
      wearArmor(s, B, lines, duel, 1);
      if (specialty) A.prof[kind] += 1;
      strikeExperience(s, A, B, lines, specialty);
      return 1;
    }
    // 傷害（ATTACK1）：att_p＝(武器效＋攻)×攻倍率；def_n＝(防＋全部防具)×防倍率；result＝(att_p×熟練倍率 − def_n)÷2，再加 rand(result)
    let burn = !!(A.sweepRage && A.pers === 'teacher'); // 清場：真金發從一開始就處於燃燒生命的狀態
    if (!burn && kind !== '爆' && A.pers === 'teacher' && !A.burned && A.hp > 1 && R() < 0.1) { A.burned = true; burn = true; A.hp = Math.ceil(A.hp / 2); lines.push({ x: story('battle.jinfa.burn').replace('板持 金發', A.name), c: 'y' }); }
    const attP = attackBase(A, w0) * (kind === '爆' ? 1 : atp(s, A, roleA) * (burn ? (s.diff === 'hard' ? 4 : 2) : 1));
    const defense = B.def + (kind === '投' ? 0 : armorSum(B));
    const defP = kind === '爆' ? armorSum(B) : defense * dfp(s, B, roleA === 'act' ? 'bat' : 'act');
    const damageBase = (attP * wk - defP) / 2;
    const damageRoll = R();
    let dmg = damageBase + damageRoll * damageBase;
    // 防具剋制（CSIEBR 2004 官方規則，取代 BR1.19 DEFTREAT）：名稱含「防彈」—— 對槍 70% 傷害降為 1/10；對劍 70% 傷害 +50%
    let res = 1, resBy = null, resWeak = null;
    const vest = Object.values(B.eq).find(x => x && x.n.includes('防彈'));
    if (vest && kind === '槍' && R() < 0.7) { res = 0.1; resBy = vest.n; }
    else if (vest && kind === '斬' && R() < 0.7) { res = 1.5; resWeak = vest.n; }
    dmg = Math.floor(dmg * res);
    if (B.isP && !A.npc) dmg = Math.floor(dmg * DIFF[s.diff].pdmg); // 難度：電腦對你的傷害（本作設定）
    if (dmg <= 0) dmg = 1;
    const duelDamage = !duel ? 1 : A.isP ? 1 + duel.support * 0.04 : duel.guard ? 0.5 : 1;
    dmg = Math.max(1, Math.round(dmg * DMG_PACE * duelDamage)); // 本作時間壓縮（非 BR1.19）：3 小時一局 ≒ 原版好幾天，等同把所有人的體力池縮小
    if (resBy) lines.push({ x: `${B.name} 的 ${resBy} 擋下了子彈！`, c: 'g' });
    if (resWeak) lines.push({ x: `${B.name} 的 ${resWeak} 被刀刃劃開了！`, c: 'y' });
    const critical = rollsCritical(A, w0);
    const exceptional = critical && damageBase > 0 && damageRoll >= 0.8;
    if (critical) {
      dmg = Math.round(dmg * 1.3);
      const verb = criticalVerbs[kind][exceptional ? 1 : 0];
      const x = `${A.name} 用 ${wn} ${verb}出了${exceptional ? '開天闢地的一擊' : '會心一擊'}！`;
      const color = exceptional ? 'crit-gold' : 'y';
      lines.push({ x, c: color });
      news(s, x, color);
    }
    B.hp -= dmg; A.dealt += dmg;
    // 受傷（WEPTREAT）：機率與部位依武器；該部位有防具就擋下
    const inj = w0 ? INJ[kind] : null; let injTxt = '';
    if (critical) injTxt = `${criticalInjury(B)}部分負傷`;
    else if (inj && B.hp > 0 && Math.floor(R() * 100) < inj[0]) {
      const part = pick(injuryParts);
      if (inj[1].includes(part)) {
        const slot = { 頭: 'DH', 腕: 'DA', 腹: 'DB', 足: 'DF' }[part];
        if (B.eq[slot] || (part === '腹' && B.eq.DO)) lines.push({ x: `${(B.eq[slot] || B.eq.DO).n} 擋住了攻擊！`, c: 'g' });
        else if (!B.inj.includes(part)) { B.inj.push(part); injTxt = `${part}部分負傷`; }
      }
    }
    lines.push({ x: `${dmg}點傷害！${injTxt ? ` ${B.name} ${injTxt}！` : ''}`, c: 'r' });
    wearArmor(s, B, lines, duel, critical ? 2 : 1);
    if (exceptional && B.hp <= 0) {
      B.shattered = true;
      lines.push({ x: `${B.name} 的屍體四散，無法搜屍。遺留物品散落在這個地區。`, c: 'crit-gold' });
    }
    if (broke) lines.push({ x: broke, c: 'y' });
    strikeExperience(s, A, B, lines, specialty);
    return dmg;
  }

  function wearArmor(s, B, lines, duel, amount) {
    // 只磨損有一般耐久的防具，耐久 99 以上沿用既有規則。
    for (const sl of ['DB', 'DH', 'DA', 'DF', 'DO']) {
      const ar = B.eq[sl];
      if (!ar || ar.d < 0 || ar.d >= 99) continue;
      ar.d -= amount;
      if (ar.d > 0) continue;
      lines.push({ x: `${B.name} 的 ${ar.n} 壞掉了！`, c: 'y' });
      if (duel && B.pers === 'teacher' && !B.duelArmorLine) {
        B.duelArmorLine = true;
        lines.push({ x: '板持：「我記得你們上課的時候，從來沒有這麼齊心。」', c: 'm' });
      }
      B.eq[sl] = null;
      if (isCarryPack(ar)) {
        const dropped = resizeBag(s, B);
        if (dropped.length) lines.push({ x: `${B.name} 掉落了 ${dropped.join('、')}。`, c: 'y' });
      }
    }
  }

  function strikeExperience(s, A, B, lines, specialty) {
    const hitExp = Math.max(1, Math.floor((B.lv - A.lv) / 5));
    A.exp += hitExp * (specialty ? 2 : 1) + (B.hp <= 0 ? 1 : 0);
    levelCheck(s, A, lines);
  }
  function powerWith(A, w) { const save = A.w; A.w = w; const p = power(A); A.w = save; return p; }
  function counterChance(b) { return D.BATTLE_POL[b.bpol].ctr ? 0.5 : 0; } // attack.cgi：rand(10)<5
  function canReach(A, B, amb) { // 反擊距離（attack.cgi）：同距離；玩家主動時對方拿 M（槍・投）也可以
    const ra = reach(A), rb = reach(B);
    if (isRanged(A) && !isRanged(B)) return false; // Joy 指定：被有彈的槍打，只有也拿著有彈的槍才能反擊
    return ra === rb || (!amb && rb === 'M');
  }
  function flee(s, a, lines, txt) {
    const ok = safeAreas(s, true); if (!ok.length) return false;
    const d = pick(ok); a.sta = Math.max(0, a.sta - moveCost(s, a)); a.area = d;
    if (a.rest) applyRest(s, a, true);
    lines && lines.push({ x: txt || `${a.name} 逃走了！`, c: 'g' });
    return true;
  }
  // A 主動攻擊 B
  // 和玩家有關的戰鬥：記進「最近的戰鬥」
  // 駭客勝利：玩家和政府方交戰時，同一區志同道合的同學（隊友／幫忙派）會一起出手；攪局派可能趁亂背刺
  function allyAssist(s, p, npc) {
    if (!hackActive(s) || !p.alive || !npc.alive) return;
    const L = []; s.hackAllies = s.hackAllies || [];
    for (const o of shuffle(inArea(s, p.area).filter(x => !x.isP && !x.npc && x.alive && x.sta >= 10))) {
      if (!npc.alive || !p.alive) break;
      const role = mates(s, o, p) ? 'help' : hackRole(o);
      const hit = (A, B) => { const kind = wkind(A), weapon = wname(A); strike(s, A, B, 'act', L, false); if (B.hp <= 0 && B.alive) { L.push({ x: `${B.name} 倒下了……`, c: 'r' }); die(s, B, A, 'fight', kind, weapon); } };
      if (role === 'help' && R() < 0.6) { if (!s.hackAllies.includes(o.id)) s.hackAllies.push(o.id); L.push({ x: `${o.name} 衝了上來：「一起打倒他們！」`, c: 'g' }); hit(o, npc); npc.tagP = false; } // 別人出手後，玩家又能再打（BR1.19 bid 規則）
      else if (role === 'spoil' && R() < 0.2) { L.push({ x: `${o.name} 趁亂從背後偷襲你！`, c: 'r' }); hit(o, p); }
    }
    if (!L.length) return;
    if (s.pend && s.pend.lines) s.pend.lines.push(...L); else { group(s); for (const l of L) plog(s, l.x, l.c); }
  }
  function fight(s, A, B, opt) {
    opt = opt || {};
    const r = fight0(s, A, B, opt), h = opt._hdr;
    if (!opt.duel) {
      if (A.isP && B.npc) allyAssist(s, A, B);
      else if (B.isP && A.npc) allyAssist(s, B, A);
    }
    if (h) {
      const a = h.me.dealt - h.md, b = h.foe.dealt - h.fd;
      s.pfights = s.pfights || []; s.pfights.push({ t: h.t, k: h.me.alive ? '戰鬥' : '死亡', foe: full(h.foe), a, b });
      if (s.pfights.length > 6) s.pfights.shift();
    }
    return r;
  }
  function fight0(s, A, B, opt) {
    const lines = [];
    const p = P(s);
    if (B.rest) applyRest(s, B, false);
    const bRested = !!B.rest;
    const foe = B.isP ? A : B;
    if (A.isP) B.tagP = true; else if (!B.isP) B.tagP = false; // 被玩家打過：對方行動或被別人打之前，玩家不能再打（連鬥除外）
    const hdr = { x: `[${clock(s)}] ${full(foe)}`, c: 'hd' }; lines.push(hdr);
    if (A.isP || B.isP) { const me = A.isP ? A : B; opt._hdr = { hdr, me, foe, md: me.dealt, fd: foe.dealt, t: clock(s) }; }
    if (opt.amb && B.isP) lines.push({ x: `${A.name} 突然襲擊而來！`, c: 'r' });
    else lines.push({ x: `開始與 ${B.name} 戰鬥！` });
    if (opt.msg) lines.push({ x: `${A.name}：「${opt.msg}」`, c: 'm' });
    else if (!A.isP && R() < 0.25) lines.push({ x: `${A.name}：「${A.phrase}」`, c: 'm' });
    A.sta = Math.max(0, A.sta - staminaCost(s, COST.attack, A));
    const reachOK = canReach(A, B, !!opt.amb); // 攻擊前的武器距離決定能不能反擊
    const kindA = wkind(A), weaponA = wname(A);
    const kindB = wkind(B), weaponB = wname(B);
    if (opt.duel?.guard) lines.push({ x: `${A.name} 採取防禦，這回合承受傷害減半。`, c: 'g' });
    else if (opt.duel?.item !== undefined) {
      const item = A.items[opt.duel.item];
      lines.push({ x: `${A.name} 使用了 ${item.n}。`, c: 'g' });
      if (item.n === '子彈') reloadGun(s, A, opt.duel.item, A.w);
      else if (isFood(item)) eat(s, A, opt.duel.item, lines);
      else useItem(s, A, opt.duel.item);
    } else strike(s, A, B, 'act', lines, false, opt.duel);
    let bFled = false;
    if (A.hp > 0 && B.hp > 0) {
      if (!B.npc && B.bpol === 5 && B.sta >= staminaCost(s, 10, B) && !(B.rest && B.rest.type === '靜養')) bFled = flee(s, B, lines);
      else if (B.fakeJinfa || opt.duel?.guard || opt.duel?.item !== undefined || R() < counterChance(B)) {
        if (reachOK || opt.duel?.guard || opt.duel?.item !== undefined) strike(s, B, A, 'bat', lines, true, opt.duel);
        else lines.push({ x: `${B.name} 不能反擊！` });
      }
    }
    const killedB = B.hp <= 0, killedA = A.hp <= 0;
    if (killedB) { lines.push({ x: `${B.name} 倒下了……`, c: 'r' }); die(s, B, A, 'fight', kindA, weaponA); }
    if (killedA) { lines.push({ x: `${A.name} 倒下了……`, c: 'r' }); die(s, A, B, 'fight', kindB, weaponB); }
    if (!killedB && !killedA && !bFled) {
      if (!B.isP && !B.npc && B.hp < B.mhp * 0.3 && R() < 0.6) flee(s, B, lines, `${B.name} 哭著逃走了……`);
      else if (!A.isP && !A.npc && A.hp < A.mhp * 0.25 && R() < 0.5) flee(s, A, lines, `${A.name} 狼狽地逃走了……`);
    }
    if (A.isP || B.isP) {
      // 聲音傳到別處 → 不必
      const lootable = (A.isP && killedB && !B.shattered) || (B.isP && killedA && !bRested && !A.shattered);
      const victim = A.isP ? B : A;
      const np = lootable && lootOptions(victim).length ? { type: 'loot', eid: victim.id, lines } : { type: B.isP ? 'amb' : 'res', eid: (A.isP ? B : A).id, lines };
      if (lootable) lines.push({ x: `獲得了 ${victim.name} 身上的資金。要奪走什麼？（可以一樣一樣拿，選「離開」結束）`, c: 'g' });
      if (B.isP && s.pend && (s.pend.type === 'loot' || s.pend.type === 'corpse' || s.pend.type === 'enc' || s.pend.type === 'item')) {
        group(s); for (const l of lines) plog(s, l.x, l.c || 'r');
        if (p.alive && s.pend.type === 'enc') s.pend = np;
      } else s.pend = np;
      if (!p.alive) { if (s.pend && s.pend.type === 'item') s.ground[p.area].push(s.pend.it); s.pend = { type: 'res', eid: (A.isP ? B : A).id, lines }; }
      group(s); plog(s, A.isP ? `與 ${B.name} 交戰。` : `遭到 ${A.name} 襲擊！`, A.isP ? '' : 'r');
    } else if (R() < 0.5 && (A.w && (A.w.k === 'WG' || A.w.k === 'WE')) && p.alive && p.area !== A.area && s.gt - (s.lastSound || -1e9) > 4 * MIN) {
      s.lastSound = s.gt;
      group(s); plog(s, `從 ${D.AREAS[A.area].n} 的方向傳來好大的聲音……是槍聲還是爆炸聲呢？`, 'y');
    }
    return lines;
  }

  // ---------- 掠奪 ----------
  function lootOptions(v) {
    const o = [];
    if (v.w) o.push({ src: 'w', it: v.w });
    for (const k in v.eq) if (v.eq[k]) o.push({ src: 'eq:' + k, it: v.eq[k] });
    v.items.forEach((it, i) => { if (it) o.push({ src: 'it:' + i, it }); });
    return o;
  }
  function takeFrom(v, src) {
    if (src === 'w') { const it = v.w; v.w = null; return it; }
    if (src.startsWith('eq:')) { const k = src.slice(3); const it = v.eq[k]; v.eq[k] = null; return it; }
    const i = +src.slice(3); const it = v.items[i]; v.items[i] = null; return it;
  }
  const freeSlot = a => a.items.findIndex(x => !x);
  const autoPoison = a => hasPoisonClubBonus(a?.club);
  const canCheckPoison = a => !autoPoison(a) && a.eq.DA?.n === '毒物判定指南';
  function visiblePoison(a, it) {
    if (!it) return null;
    if (autoPoison(a)) return poisonInspect(it);
    if (!a || !canCheckPoison(a) || !isFood(it)) return null;
    return it.poisonChecked === 'uncheckable' ? 'uncheckable' :
      it.poisonChecked === true ? 'poison' : it.poisonChecked === false ? 'safe' : null;
  }
  const isCarryPack = item => item?.n === '攜行用腰包' && item.k === 'DO';
  const BASE_BAG = 6, BAG_BONUS = 4, MAX_BAG = 10; // 預設 6 格；攜行用腰包 +4；最多 10 格
  const bagCapacity = a => Math.min(MAX_BAG, BASE_BAG + (isCarryPack(a.eq.DO) ? BAG_BONUS : 0));

  function resizeBag(s, a) {
    const capacity = bagCapacity(a);
    while (a.items.length < capacity) a.items.push(null);
    const dropped = [];
    for (const item of a.items.splice(capacity)) {
      if (!item) continue;
      const slot = freeSlot(a);
      if (slot >= 0) a.items[slot] = item;
      else { s.ground[a.area].push(item); dropped.push(item.n); }
    }
    return dropped;
  }
  function directEquipPlan(a, item) {
    if (!isWeapon(item) && !isArmor(item)) return null;
    const weapon = isWeapon(item);
    const old = weapon ? a.w : a.eq[item.k];
    const capacity = item.k === 'DO' ? Math.min(MAX_BAG, BASE_BAG + (isCarryPack(item) ? BAG_BONUS : 0)) : bagCapacity(a);
    const count = a.items.filter(Boolean).length;
    return { old, blocked: count > capacity, dropsOld: !!old && count >= capacity };
  }

  function equipFound(s, a, item, plan) {
    if (isWeapon(item)) a.w = item;
    else a.eq[item.k] = item;
    if (item.k === 'DO') resizeBag(s, a);
    if (plan.old) dropOrStore(s, a, plan.old);
    return `直接裝備了 ${item.n}。${plan.old ? `${plan.old.n}${plan.dropsOld ? '留在原地' : '放入背包'}。` : ''}`;
  }
  function weaponScore(a, w) { const k = !w ? '毆' : isBow(w) ? (w.d > 0 ? '弓' : '毆') : D.WKIND[w.k]; const hit = !w ? 70 : (w.k === 'WE' || (isGun(w) && w.d > 0)) ? 50 : 75; return attackBase(a, w) * profMult(profOf(a, k)) * ((k === '投' || k === '弓') ? 1 : (Math.min(100, hit + clubHitBonus(a, isGun(w) && w.d <= 0 ? '毆' : k) + Math.floor(a.prof[k] / 20))) / 100) * (w && (w.k === 'WT' || w.k === 'WE') ? 0.9 : 1); }
  const hackSupplies = ['行動PC', '行動電話', 'PowerBook', '電池', '雷達用電池'];
  const isHackBattery = name => name === '電池' || name === '雷達用電池';
  const plansHack = (s, a) => a.club === '資訊社' && !s.hackDone;

  function wantsHackSupply(a, name) {
    if (name === '行動PC') return !hasLaptop(a);
    if (isHackBattery(name)) {
      return !(pcOf(a)?.d > 0) && !a.items.some(item => item && isHackBattery(item.n));
    }
    return (name === '行動電話' || name === 'PowerBook') && !hasLaptop(a) && !a.items.some(item => item?.n === name);
  }

  function hackSupplySlot(a) {
    const free = freeSlot(a);
    if (free >= 0) return free;
    const junk = a.items.findIndex(item => item.k === 'Y' && !isCode(item) && !hackSupplies.includes(item.n) &&
      !['解毒劑', '子彈', '毒藥'].includes(item.n));
    if (junk >= 0) return junk;
    return a.items.findIndex((item, i) => isFood(item) &&
      a.items.some((other, j) => j !== i && isFood(other) && other.k === item.k && !other.p));
  }

  function makeHackSupplyRoom(s, a, slot) {
    if (a.items[slot]) {
      s.ground[a.area].push(a.items[slot]);
      a.items[slot] = null;
    }
  }

  function aiLoot(s, k, v) {
    const opts = lootOptions(v); if (!opts.length) return;
    let best = null, bs = 0;
    for (const o of opts) {
      let sc = 0;
      if (plansHack(s, k) && wantsHackSupply(k, o.it.n) && hackSupplySlot(k) >= 0) sc = 30;
      else if (isWeapon(o.it)) sc = weaponScore(k, o.it) - weaponScore(k, k.w) - 2;
      else if (isFood(o.it)) sc = (freeSlot(k) >= 0 ? 6 + o.it.e / 20 : 0);
      else if (isArmor(o.it)) {
        const old = k.eq[o.it.k];
        if (isCarryPack(old) && !isCarryPack(o.it) && k.items.filter(Boolean).length >= BASE_BAG) continue;
        sc = o.it.e - (old?.e || 0);
      }
      else if (o.it.n === '解毒劑' || o.it.n === '子彈' || o.it.n === '毒藥') sc = freeSlot(k) >= 0 ? 4 : 0;
      if (sc > bs) { bs = sc; best = o; }
    }
    if (!best) return;
    const it = takeFrom(v, best.src);
    if (isWeapon(it)) { const old = k.w; k.w = it; if (old) dropOrStore(s, k, old); }
    else if (isArmor(it)) {
      const old = k.eq[it.k];
      k.eq[it.k] = it;
      if (isCarryPack(old) || isCarryPack(it)) resizeBag(s, k);
      if (old) dropOrStore(s, k, old);
    }
    else {
      if (plansHack(s, k) && wantsHackSupply(k, it.n)) makeHackSupplyRoom(s, k, hackSupplySlot(k));
      dropOrStore(s, k, it);
    }
  }
  function dropOrStore(s, a, it) { const f = freeSlot(a); if (f >= 0) a.items[f] = it; else s.ground[a.area].push(it); }

  // ---------- 探索 / 移動（共用） ----------
  // ---- BR1.19 lib2 SEARCH2：發見判定 ----
  // chkpnt＝5＋基本方針＋天氣＋地區(SU/SD ±1)；對每個人擲 int(rand(10)×sen) < chkpnt（sen＝對方應戰方針）
  function chkpnt(s, a) { const ar = D.AREAS[a.area]; return 5 + D.BASIC_POL[a.pol].f + weather(s).f + (ar && !ar.cs ? (ar.code === 'SU' ? 1 : ar.code === 'SD' ? -1 : 0) : 0); }
  function chkpnt2(s, a) { return 5 + D.BASIC_POL[a.pol].f2 + weather(s).f2; }
  function seenMod(s, b) { const ar = D.AREAS[b.area]; return 1 + (ar && ar.cs ? ar.cs[2] : 0); } // CSIEBR 被探率
  function findChance(s, a, b) {
    const sen = D.BATTLE_POL[b.bpol].sen, c = chkpnt(s, a); let n = 0;
    for (let d = 0; d < 10; d++) if (Math.floor(d * sen) < c) n++;
    let p = n / 10 * seenMod(s, b);
    // 本作調整（非 BR1.19）：原版一局打好幾天，這裡壓在 3 小時內，終盤要讓大家碰得到面
    if (alive(s).length <= 15) p *= FIND_LATE;
    if (s.wave >= s.sched.length - 1) p *= FIND_END;
    return clamp(p, 0, 0.95);
  }
  function wantAttack(s, a, b) {
    if (a.fakeJinfa) return false; // 假金發不主動攻擊，只在被攻擊時反擊
    if (b.fakeJinfa) return false; // 電腦同學不主動攻擊廢校的假金發
    if (a.npc) return !b.npc;
    if (a.isP || mates(s, a, b)) return false;
    if (hasCode(a) && !b.npc) return false; // 拿到程式解除碼的電腦同學躲起來，不主動出手
    if (a.sta < staminaCost(s, COST.attack, a)) return false;
    const role = hackActive(s) ? hackRole(a) : null;
    if (b.npc) return R() < (role === 'help' ? 0.95 : role === 'spoil' ? (b.hp < b.mhp * 0.25 ? 0.7 : 0.08) : 0.3);
    if (role === 'spoil' && b.area === D.SCHOOL) return R() < 0.9;
    if (role === 'help' && R() < 0.7) return false;
    const pp = D.PERS[a.pers], df = DIFF[s.diff];
    let base = pp.attack * df.agg; if (b.isP) base *= Math.min(1, df.hunt); // 不會特別針對玩家（簡單模式反而少一點）
    const ratio = estPower(s, a) / Math.max(1, estPower(s, b));
    if (a.pers === 'cautious') base *= ratio > 1.1 ? 1.5 : 0.3;
    if (a.pers === 'looter') base *= ratio > 1 ? 1.3 : 0.6;
    if (a.pers === 'hider') base *= b.hp < b.mhp * 0.4 ? 2 : 0.4;
    if (a.pers === 'camper' && (b.lv <= a.lv || b.rest)) base *= 1.2;
    if (a.hp < a.mhp * 0.3 && a.pers !== 'aggressive') base *= 0.3;
    // 終盤：大家都更想動手，但保留個性差距（躲藏的還是少出手、謹慎的還是看實力）
    const n = alive(s).length;
    if (n <= 15 || s.wave >= 3) base *= LATE_AGG;
    if (n <= 4 || s.wave >= s.sched.length - 1) base *= END_AGG;
    if (b.rest || b.hp < b.mhp * 0.3) base = Math.max(base, a.pers === 'hider' || a.pers === 'cautious' ? 0.45 : 0.6);
    // 最後一波禁區後只剩一區、時間到還有兩人以上就全滅：再膽小也得動手（仍保留個性高低）
    if (s.wave >= s.sched.length - 1) base = Math.max(base, (a.pers === 'hider' ? 0.5 : a.pers === 'cautious' ? 0.6 : 0.7) * Math.min(1, END_AGG / 1.3));
    base = Math.min(base, 0.95);
    return R() < base;
  }
  function encounter(s, a, b, viaMove) {
    if (a.isP && hackActive(s) && a.area === D.SCHOOL && b.npc &&
        (b.pers === 'kann' || b.pers === 'teacher')) {
      startHackDuel(s, a, b);
      return;
    }
    if (((a.isP && b.fakeJinfa) || (b.isP && a.fakeJinfa)) && !s.fakeSeen) { s.fakeSeen = true; group(s); plog(s, story('fake.encounter'), 'y'); } // 假金發登場（只提示一次）
    const aFirst = Math.floor(R() * 10) <= chkpnt2(s, a); // SEARCH2：dice3 <= chkpnt2 → 先制，否則被奇襲（ATTACK2）
    if (aFirst) {
      if (a.isP) {
        s.pend = { type: 'enc', eid: b.id, viaMove: !!viaMove, lines: [{ x: `[${clock(s)}] ${full(b)}`, c: 'hd' }, { x: `${a.name} 四處張望……` }, { x: `${b.name} 好像沒注意到你……`, c: 'y' }, { x: '那麼，要做什麼呢……' }] };
        if (a.light && canWriteName(s, a)) s.pend.lines.splice(3, 0, { x: story('light.encounter', { TARGET: b.name, CLOTH: clothOf(b) }), c: 'y' });
        else if (a.direct === 'ryougi') s.pend.lines.splice(3, 0, { x: story('direct.ryougi.meet'), c: 'y' });
        else if (a.direct === 'shiki') s.pend.lines.splice(3, 0, { x: story('direct.shiki.meet'), c: 'y' });
        group(s); plog(s, `發現了 ${b.name}！`, 'y');
      } else if (b.isP && mates(s, a, b)) {
        group(s); plog(s, `隊友 ${a.name} 過來打了招呼。`, 'g');
      } else if (wantAttack(s, a, b)) { if (b.light && b.isP) { group(s); plog(s, story('light.ambush', { ATTACKER: a.name }), 'r'); } fight(s, a, b, { amb: true }); aiRengo(s, a, b); }
      return;
    }
    // b 先察覺
    if (b.isP) { // 玩家沒有在操作 → 只是有人經過
      if (R() < 0.3) { group(s); plog(s, '總覺得有人在附近走動……', 'y'); }
      return;
    }
    if (a.isP) {
      if (mates(s, a, b)) { group(s); plog(s, `遇到了隊友 ${b.name}。`, 'g'); return; }
      if (wantAttack(s, b, a)) { if (a.light) { group(s); plog(s, story('light.ambush', { ATTACKER: b.name }), 'r'); } fight(s, b, a, { amb: true }); }
      else { group(s); plog(s, '有個人影一閃而過，消失在視線之外……', 'y'); }
      return;
    }
    if (wantAttack(s, b, a)) { fight(s, b, a, { amb: true }); aiRengo(s, b, a); }
  }
  // 連鬥（剩 10 人以下）：玩家可以連續攻擊同一個對手，AI 之間也會趁勢追擊（不對玩家連續出手）
  const RENGO_PRESS = { aggressive: 0.85, camper: 0.75, looter: 0.6, poisoner: 0.55, rebel: 0.5, cautious: 0.45, hider: 0.35 };
  function aiRengo(s, A, B) {
    if (!rengo(s) || A.isP || B.isP || A.npc || B.npc) return;
    for (let k = 0; k < 3; k++) {
      if (!A.alive || !B.alive || A.area !== B.area || A.sta < staminaCost(s, COST.attack, A) || A.hp < A.mhp * 0.3) return;
      if (R() >= (RENGO_PRESS[A.pers] || 0.5) * (B.hp < B.mhp * 0.4 ? 1.3 : 1)) return;
      fight(s, A, B, {});
    }
  }
  // BR1.19 item1 ITEMGET 的評語與種類
  function itemNote(it) {
    const k = it.k;
    if (k === 'HH') return ['【體力回復】', '吃下可以回復體力。'];
    if (k === 'HS') return ['【耐力回復】', '吃下可以回復耐力。'];
    if (k === 'HB') return ['【體耐回復】', '吃下可以回復體力和耐力。'];
    if (k === 'TR') return ['【陷阱】', '這個東西能佈置陷阱。'];
    if (it.n === '彈珠') return ['【彈】', story('item.marble.desc').replace(/^【彈】/, '')];
    if (it.n === '箭矢') return ['【彈】', story('item.arrow.desc').replace(/^【彈】/, '')];
    if (k[0] === 'W') return [`【${D.KIND_LABEL[k]}】`, '這個東西可以作為武器。'];
    if (k === 'DO') return ['【裝飾品】', '這個東西可以裝備。'];
    if (k[0] === 'D') return [`【${D.KIND_LABEL[k]}】`, '這個東西可以作為防具。'];
    if (it.n === '子彈' || it.n === '箭矢') return ['【彈】', '一定可以在什麼裡能使用吧。'];
    return ['【道具】', '一定可以在什麼裡能使用吧。'];
  }
  // BR1.19：同一道具（子彈、磨刀石、解毒劑、縫紉工具、電池、陷阱…）撿到時直接疊在一起
  const STACK = ['子彈', '箭矢', '彈珠', '磨刀石', '賢者的磨刀石', '解毒劑', '針線包',
    '電池', '雷達用電池', '釘', '鋼釘', '不鏽鋼釘', '超合金釘', '毒藥', '幽靈的毒藥'];
  function stackSlot(a, it) { return a.items.findIndex(x => x && x.n === it.n && x.k === it.k && x.e === it.e && x.d > 0 && it.d > 0 && !x.p && !it.p && (STACK.includes(it.n) || it.k === 'TR')); }
  // 玩家把一樣東西放進背包：可疊就疊，有空位就放，否則 -1
  function stow(a, it) {
    const k = stackSlot(a, it); if (k >= 0) { a.items[k].d += it.d; return k; }
    const f = freeSlot(a); if (f >= 0) { a.items[f] = it; return f; }
    return -1;
  }
  function pickupNew(s, a, it, how) {
    if (a.isP) {
      s.ps.found++;
      const [tp, note] = itemNote(it);
      plog(s, `${how}${it.n} (效：${it.e} 數：${it.d < 0 ? '∞' : it.d}) <span class="c">${tp}</span> 發現。`, 'y');
      const k = stackSlot(a, it);
      if (k >= 0) { a.items[k].d += it.d; plog(s, `和手上的 ${it.n} 疊在一起了。（數 ${a.items[k].d}）`, 'g'); return; }
      // 交給玩家決定：拾取／放棄；背包滿了就選一樣換（BR1.19 ITEMGETNEW／ITEMDELNEW／ITEMNEWXCG）
      s.pend = { type: 'item', it, note, tp, lines: [] };
      return;
    }
    if (stow(a, it) >= 0) return;
    if (plansHack(s, a) && wantsHackSupply(a, it.n)) {
      const slot = hackSupplySlot(a);
      if (slot >= 0) { makeHackSupplyRoom(s, a, slot); a.items[slot] = it; return; }
    }
    // AI：換掉沒用的
    const junk = a.items.findIndex(x => x && x.k === 'Y' && !isCode(x) && !['解毒劑', '子彈', '毒藥'].includes(x.n) &&
      !(plansHack(s, a) && hackSupplies.includes(x.n)));
    if (junk >= 0 && (isFood(it) || isWeapon(it))) { s.ground[a.area].push(a.items[junk]); a.items[junk] = it; } else s.ground[a.area].push(it);
  }
  const DIG_POOL = ['挫冰', '水', '水', '圓形罐頭'];
  function digItem(s) { const it = mkItem(pick(DIG_POOL)); if (R() < 0.2) it.p = 1; return it; }
  const PUNS = ['碧椰綠杏凍', '菇島燉飯', '柚聖冰茶'];
  // BR地圖 材料：先人的筆記（消防局／公所／住宅街）與 地圖（其餘地區），只有玩家探索會掉，每局各最多 1 個（NPC 不會掉、買地圖不算）
  const NOTE_RATE = 0.08, MAP_RATE = 0.04; // 每次「探索找到物品」時的機率；換算約每次探索 ≈3%／≈1.5%
  const isNoteArea = ar => { const n = D.AREAS[ar].n; return n === '消防局' || n.includes('公所') || n.includes('住宅街'); };
  const hasBRMap = a => a.eq.DA?.n === 'BR地圖';
  // 先人的筆記提示：在筆記區域移動抵達、或探索沒找到東西時顯示，玩家找到筆記後不再出現
  const NOTE_TRACE = { 消防局: '打鬥', 北村公所: '鬥爭', 北村住宅街: '打鬥', 西村住宅街: '子彈', 南村住宅街: '子彈' };
  const noteHintText = ar => NOTE_TRACE[D.AREAS[ar].n] ? `這些破敗的場域有著${NOTE_TRACE[D.AREAS[ar].n]}的痕跡，那會不會也有熱心的前人留下一些提示存在呢…？` : null;
  function noteHint(s, a) {
    if (!a.isP || !isNoteArea(a.area) || s.mapFinds?.['先人的筆記']) return;
    const t = noteHintText(a.area); if (t) plog(s, t, 'y');
  }
  const DN_FIND_RATE = 0.02;
  function randomPoolItem(s, ar, actor) {
    if (actor && actor.isP) {
      const key = isNoteArea(ar) ? '先人的筆記' : '地圖';
      s.mapFinds = s.mapFinds || {};
      if (!s.mapFinds[key] && R() < (key === '先人的筆記' ? NOTE_RATE : MAP_RATE)) { s.mapFinds[key] = true; return mkItem(key); }
    }
    const pool = D.AREAS[ar].pool, r = R();
    if ((s.wave || 0) >= 1 && !s.st.some(a => a.light) && (s.deathNotesFound || 0) < 3 && R() < DN_FIND_RATE) { // 第一次禁區公告之後才找得到；每次撿到東西 2%，每局最多 3 本
      s.deathNotesFound = (s.deathNotesFound || 0) + 1;
      return mkItem('■DeathNote■');
    }
    if (r >= 0.992 && r < 0.995) return mkItem('大天使的氣息');
    if (r >= 0.970 && r < 0.982) return mkItem('蘋果'); // 死神的最愛：全島各區都有一點機會（旅館遺跡另有固定產物）
    if (r >= 0.982 && r < 0.992 && pool.includes('御神籤')) return mkItem('★月影翩翩吸運符★');
    // 原版：各區有固定產物，其餘「到處都有」的隨機出現；強力物品較少
    const n = r < 0.03 ? pick(PUNS) : (pool.length && r < 0.6) ? pick(pool) : r < 0.93 ? pick(D.RAND_LO) : pick(D.RAND_HI);
    const it = mkItem(n); if (D.ITEMS[it.n].pun && R() < 0.25) it.p = 1; return it;
  }
  function explore(s, a) {
    const c = exploreCost(s, a);
    if (a.sta < c) { if (a.isP) plog(s, '耐力不足，連探索的力氣都沒有了……先休息或吃點東西吧。', 'r'); return false; }
    a.sta -= c;
    if (a.isP) { s.ps.explores++; plog(s, `在 ${D.AREAS[a.area].n} 四處探索……`); fakeOldschoolTalk(s); }
    poisonTick(s, a); if (!a.alive) return true;
    if (a.isP && s.dnEmpty && s.dnCodePending && a.area === D.SCHOOL) { // 事件 4 後駭入：空無一人的分校，第一次探索必定找到解除碼
      s.dnCodePending = false;
      const c = mkItem('程式解除碼'); c.coup = true;
      pickupNew(s, a, c, story('dn.empty.found'));
      return true;
    }
    return search2(s, a, 'search');
  }
  function explorationExperience(s, a) {
    a.exp++;
    if (a.isP) plog(s, '探索經驗 +1。', 'b');
    if (a.alive) levelCheck(s, a, null);
  }
  // BR1.19 event.cgi：烏鴉（住宅街）／落石（山嶽）／野狗（森林）／滑落池中（源二郎池）
  function areaEvent(s, a) {
    const ev = D.AREAS[a.area].ev; const dice = Math.floor(R() * 5), d2 = ri(5, 9);
    if (!ev || dice < 2) { if (a.isP) plog(s, pick(D.FLAVOR_EXPLORE)); return false; }
    const T = { crow: ['突然，天空出現烏鴉群！', '被烏鴉襲擊，頭部受了傷！', '頭', '被烏鴉襲擊', '呼，總算擊退了……'],
      rock: ['哇！土砂崩塌！', '已經盡量閃避，不過還是被滑落的石頭打傷了腳！', '足', '石頭滑落', '呼……總算是避開了……'],
      dog: ['突然，野狗襲擊過來了！', '手臂被咬傷了！', '腕', '被野狗襲擊', '呼……總算擊退了……'],
      pond: ['糟糕，失足滑下去了！', null, null, null, '呼……幸好沒掉下水池……'] }[ev];
    const say = (x, c) => a.isP && plog(s, x, c);
    say(T[0], 'y');
    if (ev === 'pond') {
      if (dice === 3) { const loss = staminaCost(s, d2, a); a.sta = Math.max(0, a.sta - loss); say(`掉下池中了，不過已努力爬回上來！ 耐力減去 ${loss}。`, 'r'); }
      else say(T[4]);
    } else if (dice === 2) { if (!a.inj.includes(T[2])) a.inj.push(T[2]); say(T[1], 'r'); }
    else if (dice === 3) { a.hp -= d2; say(`${T[3]}，受到 ${d2} 傷害！`, 'r'); if (a.hp <= 0) die(s, a, null, 'accident'); }
    else say(T[4]);
    return true;
  }
  // BR1.19 item1 ITEMGET：從該區物品裡隨機拿一個（設好的陷阱也混在裡面）
  function itemGet(s, a) {
    const tr = s.traps[a.area], gr = s.ground[a.area];
    const n = tr.length + gr.length + 10; const r = Math.floor(R() * n);
    if (r < tr.length) { triggerTrap(s, a, r); explorationExperience(s, a); return; }
    if (r < tr.length + gr.length) { const it = gr.splice(r - tr.length, 1)[0]; pickupNew(s, a, it, '在地上'); return; }
    findNewItem(s, a);
  }
  function findNewItem(s, a) {
    const dug = D.AREAS[a.area].dig && R() < 0.5;
    const it = dug ? digItem(s) : randomPoolItem(s, a.area, a);
    if (!it) return;
    pickupNew(s, a, it, dug ? '在岸邊的泥土裡挖到東西了…… ' : '');
    explorationExperience(s, a);
  }
  // 不提高撿別人掉落物或踩陷阱機率。只用原本沒找到物品的一段擲骰空間，增加新道具結果。
  function exploreItem(s, a, baseChance) {
    const roll = R();
    const base = Math.min(1, Math.max(0, baseChance));
    if (roll < base) { itemGet(s, a); return true; }
    if (D.CLUB_BY_NAME[a.club]?.staticClub) {
      const newShare = 10 / (10 + s.traps[a.area].length + s.ground[a.area].length);
      if (roll < Math.min(1, base * (1 + D.STATIC_FIND_BONUS * newShare))) {
        findNewItem(s, a); return true;
      }
    }
    return false;
  }
  function search2(s, a, mode) {
    if (mode === 'search' && a.radarReady) {
      a.radarReady = false;
      const contact = inArea(s, a.area).filter(other => other !== a);
      const target = pick(contact.filter(other => !mates(s, a, other))) || contact[0];
      if (target) {
        if (mates(s, a, target)) {
          if (a.isP) plog(s, `雷達找到了隊友 ${target.name}。`, 'g');
        } else encounter(s, a, target, false);
        return true;
      }
      if (a.isP) plog(s, '雷達沒有追蹤到同區活人。');
    }
    if (R() * 10 < 6) { // dice1 <= 5：找人
      const others = shuffle(inArea(s, a.area).filter(o => o !== a)).concat(shuffle(s.st.filter(o => !o.alive && o.area === a.area && lootOptions(o).length)));
      if (!a.isP && hackActive(s)) {
        const role = hackRole(a);
        if (role === 'help') others.sort((x, y) => (y.npc ? 1 : 0) - (x.npc ? 1 : 0));
        else if (role === 'spoil') others.sort((x, y) => ((x.npc ? 1 : 0) - (y.npc ? 1 : 0)) || (x.hp / x.mhp - y.hp / y.mhp));
      }
      let missed = false;
      for (const o of others) {
        if (R() < findChance(s, a, o)) {
          if (!o.alive) { // 屍體發見（dice4 > 6）
            if (R() < 0.3) { if (a.isP) { s.pend = { type: 'corpse', eid: o.id, lines: [{ x: `${full(o)} 的屍體發現。`, c: 'y' }, { x: '要奪走什麼？（可以一樣一樣拿，選「離開」結束）' }] }; plog(s, `發現了 ${o.name} 的屍體。`, 'y'); } else aiLoot(s, a, o); return true; }
            continue;
          }
          if (mates(s, a, o)) { if (a.isP) plog(s, `遇到了隊友 ${o.name}。`, 'g'); return true; }
          encounter(s, a, o, mode === 'move'); return true;
        } else missed = true;
      }
      if (missed) { if (!(mode === 'search' && exploreItem(s, a, 0.6)) && a.isP) plog(s, '好像有什麼人潛藏著……', 'y'); }
      else if (a.isP && mode === 'search') { plog(s, '可是，沒找到什麼。'); noteHint(s, a); }
      return true;
    }
    if (!(mode === 'search' && exploreItem(s, a, chkpnt(s, a) / 8))) { const evd = areaEvent(s, a); if (evd && mode === 'search') explorationExperience(s, a); else if (!evd && mode === 'search') noteHint(s, a); }
    return true;
  }

  // 玩家在廢校、假金發在場且沒被攻擊過：和平的關心進度台詞（每次來到廢校只說一次）
  function fakeOldschoolTalk(s) {
    const p = P(s);
    if (!p.alive || p.area !== D.OLDSCHOOL || s.forb.includes(D.OLDSCHOOL)) return;
    if (s.dnPresident) { if (!s.dnOldVisit) { s.dnOldVisit = true; group(s); plog(s, story('dn.empty.oldschool'), 'm'); } return; }
    const f = s.st.find(a => a.fakeJinfa && a.alive && a.area === D.OLDSCHOOL);
    if (!f || f.hostile) { s.fakeTalkVisit = false; return; }
    if (s.fakeTalkVisit) return;
    s.fakeTalkVisit = true;
    group(s); plog(s, story('fake.oldschool.chat'), 'm');
  }
  function moveTo(s, a, dest, searchOnArrival = true) {
    const c = moveCost(s, a);
    if (a.sta < c) { if (a.isP) plog(s, '耐力不足，腳已經抬不起來了……', 'r'); return false; }
    if (s.forb.includes(dest) || dest === a.area) return false;
    a.sta -= c; a.area = dest;
    if (a.isP && dest !== D.OLDSCHOOL) s.fakeTalkVisit = false;
    if (a.isP) { s.ps.moves++; plog(s, `移動到 ${D.AREAS[dest].n}。`); plog(s, areaDesc(s, dest), 'y'); noteHint(s, a); fakeOldschoolTalk(s); }
    poisonTick(s, a); if (!a.alive) return true;
    if (searchOnArrival) search2(s, a, 'move');
    if (a.isP && !s.pend) plog(s, '那麼，要做什麼呢？');
    return true;
  }

  // ---------- 物品使用（共用） ----------
  const instantTools = new Set([
    '解毒劑', '磨刀石', '賢者的磨刀石', '釘', '鋼釘', '不鏽鋼釘', '超合金釘',
    '針線包', '子彈', '箭矢', '簡易雷達', '雷達', '電池', '雷達用電池', '■DeathNote■', '阿茲卡班通緝令', '御神籤'
  ]);
  const canUseFound = it => !!it && (it.n === '■軍用雷達■' || (it.d > 0 && (isFood(it) || instantTools.has(it.n) || militaryRadars.has(it.n))));

  function reloadGun(s, a, idx, gun, ammo = a.items[idx]) {
    const say = text => { if (a.isP) plog(s, text); };
    if (!isAmmo(ammo)) return;
    if (!isGun(gun)) return say('沒有裝備槍或弓。');
    if (ammo.n !== ammoOf(gun)) return say(`${gun.n} 要用${ammoOf(gun)}，不能裝${ammo.n}。`);
    const cap = gun.mag || 6;
    const add = Math.min(cap - gun.d, ammo.d);
    if (add <= 0) return say(`${ammo.n}已經滿了。`);
    gun.d += add;
    ammo.d -= add;
    if (idx !== null && ammo.d <= 0) a.items[idx] = null;
    const u = ammoOf(gun) === '箭矢' ? '矢' : '彈'; say(`${gun.n} 裝${u} ${add} 發。（${u} ${gun.d}/${cap}，剩 ${Math.max(0, ammo.d)} 發）`); // 箭矢＝「裝矢」，其餘（子彈、彈珠）＝「裝彈」
  }
  // ---------- 死亡筆記本（事件判定）----------
  // 70% 寫同學名字（只挑活著的其他同學）／15% 當成作業本寫自己名字／10% 寫金發 → 監督階層混亂／5% 寫大東亞共和國總統 → 隱藏事件。
  // 金發／總統事件每局最多發生一次（兩者共用）；之後再抽到就改成事件 1。
  const DN_EERIE = ['dn.eerie.1', 'dn.eerie.2', 'dn.eerie.3', 'dn.eerie.4', 'dn.eerie.5'];
  // star=true：★DeathNote★（蘋果＋死亡筆記本合成）→ 事件 2 失效，機率併入事件 4 → 70/0/10/20
  const PRESIDENT_START_CHANCE = 0.25; // 開局就讓總統死亡的機率（隱藏）
  function dnRoll(s, star) {
    const r = R();
    let ev = star ? (r < 0.70 ? 1 : r < 0.80 ? 3 : 4) : (r < 0.70 ? 1 : r < 0.85 ? 2 : r < 0.95 ? 3 : 4);
    if (ev >= 3 && s.dnSpecial) ev = 1;
    if (ev >= 3 && s.presidentDeadStart) ev = 1; // 這局總統病逝（金發與大人都撤離）：事件 3（寫金發）、事件 4（寫總統）都只當事件 1
    return ev;
  }
  function useDeathNote(s, a, forced, star) {
    let ev = forced || dnRoll(s, star);
    if (star && ev === 2) ev = 1; // ★DeathNote★ 不會寫到自己
    if (ev >= 3 && s.presidentDeadStart) ev = 1; // 指定事件 3、4 也一樣
    if (star && a.isP) plog(s, story('star.line', { NAME: a.name }), 'm');
    const personality = a.pers ?? (a.pol === 1 ? 'aggressive' : a.pol === 3 ? 'hider' : null);
    const say = (x, c) => { if (a.isP) plog(s, x, c); };
    const quote = () => { const k = story('dn.line.' + personality, { NAME: a.name }) || story('dn.line.default', { NAME: a.name }); plog(s, k, 'm'); };
    if (ev === 1) {
      quote();
      const target = pick(s.st.filter(o => o !== a && o.alive && !o.gone && !o.npc)); // 已死的、政府方都不會被寫到
      if (!target) { plog(s, story('dn.nobody'), 'm'); return; }
      plog(s, story('dn.write.name', { NAME: a.name, TARGET: target.name }), 'y');
      die(s, target, a, 'deathnote');
      return;
    }
    if (ev === 2) { // 沒看清楚是死亡筆記本，當成作業本先寫上自己的名字
      plog(s, story('dn.self.line', { NAME: a.name }), 'm');
      die(s, a, null, 'dnself');
      return;
    }
    if (a.isP) quote();
    if (ev === 3) dnJinfa(s, a, say); else dnPresident(s, a, say);
  }
  // ---------- 即死系彩蛋 ----------
  // 夜神月（死亡筆記本）、七夜／遠野 志貴（劈向 死線）、兩儀 式／織（刺向 死點）與測試角色「新都 先生」：戰鬥畫面（玩家先發現／偷襲對手，即 pend.type==='enc'）可直接令對手死亡。
  // 耗一次探索的耐力（20，攻擊本作不耗耐力）。筆記：只有假金發無效（替身，看不到真名，不耗耐力、不會轉為敵對）；直死：無一例外（政府人員、金發、假金發都會死）。
  // 死亡走原本的 die()：政府人員照常掉落、真金發 → onTeacherDown（解禁＋解除碼＋倒數）、假金發 → onFakeDown（假碼給擊殺者）。
  const DIRECT_CHARS = [['七夜', '志貴', 'shiki'], ['遠野', '志貴', 'shiki'], ['兩儀', '式', 'ryougi'], ['兩儀', '織', 'ryougi']];
  const DIRECT_KNIFE = '軍用小刀'; // 起始多一把：原物品表的基本小刀（20/4，開局武器池本來就有）
  // 夜神月的名牌用詞（t571u）：學生＝制服、監察員／兵士（非學生的政府人員）＝軍服、金發（含假金發）＝衣服
  const clothOf = x => (x.pers === 'teacher' || x.fakeJinfa) ? '衣服' : x.npc ? '軍服' : '制服';
  function canWriteName(s, p) {
    const pd = s.pend;
    return !!(p.alive && !s.over && pd?.type === 'enc' && !pd.duel && pd.eid !== p.id &&
      (p.testProfile || (p.light && !pd.viaMove && p.eq.DA?.n === LIGHT_NOTE)));
  }
  function canDirectKill(s, p) {
    const pd = s.pend;
    return !!(p.alive && !s.over && pd?.type === 'enc' && !pd.duel && pd.eid !== p.id &&
      (p.testProfile || (p.direct && p.w && D.WKIND[p.w.k] === '斬')));
  }
  function instaKill(s, p, type) {
    const pd = s.pend;
    if (!p.alive || !pd || pd.type !== 'enc') return;
    if (!(type === 'light' ? canWriteName(s, p) : canDirectKill(s, p))) return;
    // 直死之眼（t571u）：四個直死角色與新都共用同一顆按鈕；志貴＝砍（死線）、兩儀＝刺（死點）；新都先生沒有固定角色，依序輪流（砍、刺、砍…）
    const style = type === 'light' ? null : (p.direct || ((p.directKills || 0) % 2 ? 'ryougi' : 'shiki'));
    const e = s.st[pd.eid];
    const res = (x, c) => { s.pend = { type: 'res', eid: e.id, lines: [{ x, c: c || 'y' }] }; };
    if (!e) return;
    if (!e.alive || e.area !== p.area) return res('對方已經不在這裡了……');
    if (type === 'light' && e.fakeJinfa) { e.lightFakeTries = (e.lightFakeTries || 0) + 1; return res(story(e.lightFakeTries > 1 ? 'light.fake.again' : 'light.fake', { TARGET: e.name })); } // 假金發：筆記無效，沒有消耗
    const cost = staminaCost(s, COST.explore, p); // 攻擊本作不耗耐力，比照一次探索（20）
    if (p.sta < cost) { if (type === 'light') return res(story('light.tired'), 'r'); s.pend = { type: 'res', eid: e.id, lines: [{ x: story('direct.tired'), c: 'y' }, { x: '耐力不足，舉不起武器……只好默默離開。', c: 'r' }] }; return; }
    p.sta -= cost;
    const lines = [];
    if (type === 'light') {
      lines.push({ x: story('light.write.badge', { CLOTH: clothOf(e) }), c: 'y' });
      lines.push({ x: story('light.write.line', { NAME: p.name, TARGET: e.name }), c: 'y' });
    } else {
      const blade = p.w && D.WKIND[p.w.k] === '斬' ? p.w.n : DIRECT_KNIFE; // 四名角色必用現裝劍系武器；只有新都先生可沿用測試用小刀
      lines.push({ x: story('direct.' + style + '.use', { NAME: p.name, WEAPON: blade, TARGET: e.name }), c: 'y' });
      lines.push({ x: story('direct.' + style + '.line', { TARGET: e.name }), c: 'r' });
      if (style === 'ryougi') lines.push({ x: story('direct.ryougi.after'), c: 'y' });
      else lines.push({ x: story('direct.shiki.after'), c: 'y' });
    }
    s.pend = null;
    die(s, e, p, type === 'light' ? 'lightnote' : style);
    if (type === 'light') { p.lightKills = (p.lightKills || 0) + 1; lines.push({ x: story('light.write.result', { TARGET: e.name }), c: 'g' }); lines.push({ x: story('light.react.kill.' + ri(1, 3)), c: 'y' }); }
    else { p.directKills = (p.directKills || 0) + 1; chat(s, '本部', story('direct.' + style + '.line', { TARGET: e.name })); }
    group(s); for (const l of lines) plog(s, l.x, l.c);
    if (type === 'light' && R() < 0.5) { const ais = alive(s).filter(x => !x.isP); if (ais.length) chat(s, pick(ais).name, story('light.chat.' + ri(1, 3))); }
    if (s.over || !p.alive) return;
    if (lootOptions(e).length && !e.shattered) { lines.push({ x: `獲得了 ${e.name} 身上的資金。要奪走什麼？（可以一樣一樣拿，選「離開」結束）`, c: 'g' }); s.pend = { type: 'loot', eid: e.id, lines }; }
    else s.pend = { type: 'res', eid: e.id, lines };
  }
  const lightWrite = (s, p) => instaKill(s, p, 'light');
  // 政變結局第一段：依總統怎麼死的顯示（玩家自己用死筆寫的 → note；開局抽中病逝或別人寫的 → sick）
  const coupByPlayer = s => s.dnSpecial === 'president' && s.dnPresidentBy === s.pi; // 政變原因：只有玩家自己用死筆寫下總統名字才是 note 版，其餘一律 sick 版（Joy t571u）
  const coupCause = s => story(coupByPlayer(s) ? 'coup.cause.note' : 'coup.cause.sick');
  const coupJoke = s => story(coupByPlayer(s) ? 'coup.joke.note' : 'coup.joke.sick'); // 政變結局第 5 行「原本以為…只是個笑話」依原因換版（t572u）
  const lightPraise = p => story(p && p.lightKills ? 'lightwin.praise.kill' : 'lightwin.praise.nokill'); // 夜神月優勝：金發的誇獎依這局有沒有用筆記殺過人（t572u）
  // 事件 3：寫下板持金發 → 禁區全解除、金發死亡（屍體可搜、解除碼在屍體上）、兵士仍在島上巡邏
  function dnJinfa(s, a, say) {
    let t = realTeacher(s);
    say(story('dn.jinfa.line'), 'y');
    if (t && !t.alive) { say(story('dn.jinfa.none'), 'y'); return; } // 真金發已死／已退場
    if (!t) { spawnGovernment(s); t = realTeacher(s); }
    s.dnSpecial = 'jinfa';
    s.hackDone = true; // 禁區已全解除，之後不必再駭入（避免重複生成政府人員）
    for (const f of s.st) if (f.fakeJinfa && f.alive) { f.alive = false; f.gone = true; } // 假金發退場
    t.area = D.SCHOOL;
    die(s, t, null, 'deathnote'); // → onTeacherDown：全域解禁、解除碼留在屍體、開始 6 小時（顯示）警報倒數
    news(s, story('dn.jinfa.gov'), 'sys');
    if (P(s).alive) { group(s); plog(s, story('dn.jinfa.gov'), 'y'); }
  }
  // 事件 4：寫下大東亞共和國總統 → 沒有任何報導，只留下隱藏旗標與越來越詭異的氣氛
  function dnPresident(s, a, say) {
    s.dnSpecial = 'president'; s.dnPresident = true; s.dnPresidentBy = a.id;
    s.eerie = { i: 0, at: s.gt + 5 * MIN };
    for (const f of s.st) if (f.fakeJinfa && f.alive) { f.alive = false; f.gone = true; } // 假金發悄悄消失
    say(story('dn.president.line'), 'y');
  }
  // 開局 25%（種子亂數）：這局的總統會病逝（s.presidentDeadStart）。第一次禁區公告時才真的發生（presidentFalls）：
  // 所有大人（金發、監察員、兵士、假金發）撤離，之後只剩禁區廣播自動執行。接著與死亡筆記本事件 4 同一個隱藏狀態
  // （詭異氣氛、駭入後沒有大人、分校碼→政變結局、最後一人→空虛結局）。不設 dnSpecial。
  function presidentFalls(s) {
    s.dnPresident = true;
    s.eerie = { i: 0, at: s.gt + 5 * MIN };
    for (const o of s.st) if (o.npc && o.alive) { o.alive = false; o.gone = true; } // 已經出現的政府人員（駭入在先的局）全部撤離
    news(s, story('pres.fall.news'), 'sys');
    if (P(s).alive) { group(s); plog(s, story('pres.fall.log'), 'y'); }
  }
  // 公頻：總統傳聞（所有局都會出現，總統已死的局稍微常一點；不寫進新聞，避免變成明顯提示）
  const PRESIDENT_RUMOR = {
    all: ['pres.rumor.1', 'pres.rumor.2', 'pres.rumor.3'],
    aggressive: 'pres.rumor.aggressive', rebel: 'pres.rumor.rebel', cautious: 'pres.rumor.cautious', looter: 'pres.rumor.looter', hider: 'pres.rumor.hider'
  };
  function presidentRumor(s, a) {
    if (s.presidentRumorCount === undefined) { s.presidentRumorCount = 0; s.presidentRumorNext = s.gt + ri(3, 8) * MIN; }
    if (s.presidentRumorCount >= 3 || s.gt < s.presidentRumorNext) return false; // 每局最多 3 次，且間隔約顯示 20～40 分鐘
    if (R() >= (s.presidentDeadStart || s.dnPresident ? 0.16 : 0.10)) return false;
    const pool = s.dnPresident ? ['pres.rumor.dead.1', 'pres.rumor.dead.2', 'pres.rumor.dead.3'] : PRESIDENT_RUMOR.all.concat(PRESIDENT_RUMOR[a.pers] ? [PRESIDENT_RUMOR[a.pers]] : []); // 總統確定死亡之後改傳「已經死了」的版本（t572u）
    chat(s, a.name, story(pick(pool)));
    s.presidentRumorCount++; s.presidentRumorNext = s.gt + ri(5, 10) * MIN;
    return true;
  }
  function dnEerie(s) {
    const e = s.eerie, i = e.i++;
    e.at = s.gt + ri(8, 12) * MIN;
    if (P(s).alive) { group(s); plog(s, story(DN_EERIE[i]), 'm'); }
    if (i < 3) { const ais = alive(s).filter(x => !x.isP); if (ais.length) chat(s, pick(ais).name, story('dn.chat.' + (i + 1))); }
  }
  // 事件 4 之後駭入成功：政府人員一個也沒有出現，解除碼放在分校等人探索
  function dnEmptyHack(s, a) {
    s.hackDone = true; s.dnEmpty = true; s.dnCodePending = true;
    for (const f of s.st) if (f.fakeJinfa && f.alive) { f.alive = false; f.gone = true; }
    liftAllZones(s);
    news(s, `<b>${full(a)}</b> 駭入了政府的系統！ 所有禁區解除，頸環停止運作。`, 'win');
    news(s, story('dn.empty.hack'), 'sys');
    if (P(s).alive) { group(s); plog(s, `【緊急】${a.isP ? '你' : a.name} 駭入了系統！ 禁區全部解除了。`, 'g'); plog(s, story('dn.empty.hack'), 'y'); }
    const ais = alive(s).filter(x => !x.isP); if (ais.length) chat(s, pick(ais).name, story('dn.chat.empty'));
  }
  // 政變解除碼：沒有大人了，直接結束
  function useCoupCode(s, p) {
    if (s.final) return;
    s.codeUsed = true;
    const al = alive(s);
    s.final = { winner: 'escape', ending: 'coup', by: p.id, t: s.gt, survivors: al.map(a => a.id), allies: [] };
    news(s, story('dn.coup.news', { N: al.length }), 'win');
    news(s, story('dn.coup.end.news'), 'win');
    s.over = { type: 'escape', ending: 'coup', t: s.gt };
  }

  function clearCorpses(s) {
    for (const corpse of s.st) {
      if (corpse.alive) continue;
      corpse.w = null;
      for (const slot of Object.keys(corpse.eq)) corpse.eq[slot] = null;
      corpse.items.fill(null);
      corpse.bodyCleared = true;
    }
    if (s.pend?.type === 'corpse' || s.pend?.type === 'loot') s.pend = null;
  }

  function scanMilitaryRadar(s, a, it) {
    a.radarReady = true;
    if (!a.isP) return;
    const basic = it.n === '簡易軍用雷達' || it.n === '簡易雷達●改';
    if (basic) {
      const occupied = inArea(s, a.area).some(other => other !== a);
      plog(s, `${it.n}：${D.AREAS[a.area].n}${occupied ? '有其他活人' : '沒有其他活人'}。`, 'g');
      if (occupied) return;
    }
    const position = area => [area.c.charCodeAt(0), Number(area.c.slice(2))];
    const [row, col] = position(D.AREAS[a.area]);
    const counts = D.AREAS.map((area, i) => {
      const [r, c] = position(area);
      return Math.abs(r - row) <= 1 && Math.abs(c - col) <= 1 ? inArea(s, i).filter(other => other !== a).length : null;
    });
    if (basic) {
      const neighbors = D.AREAS.flatMap((area, i) => i !== a.area && counts[i] !== null
        ? [`${area.n}（${area.c}）${counts[i] ? '有活人' : '無活人'}`]
        : []);
      plog(s, neighbors.length ? `周圍九宮格：${neighbors.join('、')}。` : '周圍九宮格沒有其他可探索的地區。', 'g');
      return;
    }
    s.radar = { t: s.gt, counts, nearby: true };
    const contacts = D.AREAS.filter((_, i) => counts[i] > 0).map(area => `${area.n}（${area.c}）`);
    plog(s, contacts.length ? `九宮格內有活人的地區：${contacts.join('、')}。` : '附近九宮格沒有偵測到其他活人。', 'g');
  }

  const fortunes = [
    { name: '大凶', values: [-3, -2, -1] },
    { name: '凶', values: [-2, -1, 0] },
    { name: '小吉', values: [0, 1] },
    { name: '中吉', values: [0, 1, 2], minTotal: 3 },
    { name: '大吉', values: [1, 2, 3], minTotal: 4 }
  ];

  function drawFortune(s, a) {
    const lucky = a.eq.DO?.n === '★月影翩翩吸運符★';
    const fortune = lucky ? fortunes[fortunes.length - 1] : pick(fortunes);
    const { name, values, minTotal = -Infinity } = fortune;
    const valid = values.flatMap(att => values.flatMap(def => values
      .filter(hp => att + def + hp >= minTotal).map(hp => [att, def, hp])));
    const [att, def, hp] = pick(valid);
    const before = [a.att, a.def, a.hp];
    a.att = Math.max(0, a.att + att);
    a.def = Math.max(0, a.def + def);
    a.hp = Math.max(0, Math.min(a.mhp, a.hp + hp));
    if (a.isP) {
      const changes = [a.att, a.def, a.hp].map((v, i) => {
        const delta = v - before[i];
        return delta > 0 ? `+${delta}` : String(delta);
      });
      plog(s, `${lucky ? '吸運符生效。' : ''}御神籤抽到「${name}」！攻擊 ${changes[0]}、防禦 ${changes[1]}、體力 ${changes[2]}。`, att < 0 ? 'r' : 'g');
    }
    if (a.hp === 0) die(s, a, null, 'fortune');
  }

  const antidoteWater = it => it?.n === '水' && it.d > 0 && !it.p;
  function brewAntidote(a, i) {
    const water = a.items[i];
    if (!autoPoison(a) || !antidoteWater(water)) return -1;
    const dose = mkItem('解毒劑');
    const stack = stackSlot(a, dose);
    const target = stack >= 0 ? stack : water.d === 1 ? i : freeSlot(a);
    if (target < 0) return -1;
    water.d--;
    if (water.d === 0) a.items[i] = null;
    if (stack >= 0) a.items[stack].d += dose.d;
    else a.items[target] = dose;
    return target;
  }
  const canClubPoison = (a, item) => autoPoison(a) && isPoisonableFood(item) && !item.p;
  function applyFoodPoison(s, a, f, tool) {
    f.p = 1;
    f.pb = a.id;
    f.poisonPower = tool?.n === '幽靈的毒藥' || autoPoison(a) ? 2 : a.eq.DO?.n === '毒物說明書' ? 1.5 : 1;
    delete f.poisonChecked;
    if (autoPoison(a)) { a.exp += 10; levelCheck(s, a, null); }
    if (a.isP) plog(s, `在 ${f.n} 裡下了毒……可以丟在地上當誘餌，或帶在身上。`, 'y');
  }
  function useItem(s, a, idx, target, it = a.items[idx]) {
    if (!it) return;
    if (isCode(it)) {
      if (!a.isP) return; // NPC 拿到解除碼也不會使用（躲起來）
      if (it.fake) return useFakeCode(s, a, idx);
      if (it.coup) { if (idx !== null && idx !== undefined) a.items[idx] = null; return useCoupCode(s, a); }
      if (!s.teacherDead) return plog(s, story('unlock.use.early'), 'r');
      if (idx !== null && idx !== undefined) a.items[idx] = null;
      return useUnlockCode(s, a);
    }
    const say = (x, c) => a.isP && plog(s, x, c);
    if (it.n === '彈珠' && isGun(a.w) && ammoOf(a.w) === '彈珠') return reloadGun(s, a, idx, a.w, it); // 手上是彈弓：彈珠用來裝填（要當投擲武器請先卸下彈弓）
    if (isWeapon(it)) { a.items[idx] = a.w; a.w = it; say(`裝備了 ${it.n}。`); return; }
    if (isArmor(it)) {
      const old = a.eq[it.k];
      if (isCarryPack(old) && !isCarryPack(it) && a.items.filter(Boolean).length > BASE_BAG) {
        return say(`換下腰包後只剩 ${BASE_BAG} 格，請先騰出空間。`, 'r');
      }
      a.items[idx] = old;
      a.eq[it.k] = it;
      if (isCarryPack(old) || isCarryPack(it)) resizeBag(s, a);
      say(`穿上了 ${it.n}。`);
      return;
    }
    if (isFood(it)) { eat(s, a, idx, undefined, it); return; }
    const used = () => { it.d--; if (idx !== null && it.d <= 0) a.items[idx] = null; };
    if (militaryRadars.has(it.n)) {
      if (it.n !== '■軍用雷達■') {
        if (it.d <= 0) return say('軍用雷達沒電了。與電池合成可補充使用次數。');
        it.d--;
      }
      scanMilitaryRadar(s, a, it);
      return;
    }
    switch (it.n) {
      case '御神籤': a.luck = savedLuck(a) + 1; used(); return drawFortune(s, a);
      case '■DeathNote■': used(); return useDeathNote(s, a);
      case '★DeathNote★': used(); return useDeathNote(s, a, undefined, true);
      case '阿茲卡班通緝令': {
        used();
        clearCorpses(s);
        news(s, `${a.name} 呼喚了催狂魔，全島的屍體與其所持物都消失了。`, 'sys');
        return say('催狂魔帶走了全島的屍體與戰利品。', 'g');
      }
      case '解毒劑': if (!a.poison) return say('沒有中毒，不需要解毒劑。'); a.poison = 0; a.poisonBy = null; used(); return say('喝下解毒劑，毒解了！', 'g');
      case '磨刀石': {
        const sword = a.w;
        if (sword?.k !== 'WS') return say('沒有裝備劍類武器，磨刀石派不上用場。');
        sword.e += 5;
        const repairable = sword.d >= 0 && (sword.d < 99 || sword.finiteDurability);
        if (repairable) {
          sword.d += 5;
          if (sword.d >= 99) sword.finiteDurability = true;
        }
        used();
        a.exp++;
        say(`把 ${sword.n} 磨利了！ 攻擊力 +5${repairable ? '、耐久 +5' : ''}、經驗 +1。`, 'g');
        levelCheck(s, a, null);
        return;
      }
      case '賢者的磨刀石': if (!a.w || a.w.k !== 'WS') return say('沒有裝備劍類武器，磨刀石派不上用場。'); { const up = it.e + ri(0, 1); a.w.e += up; used(); return say(`把 ${a.w.n} 磨利了！ 攻擊力 +${up}（${a.w.e}）`, 'g'); }
      case '釘': case '鋼釘': case '不鏽鋼釘': case '超合金釘': if (!a.w || a.w.k !== 'WB') return say('釘子要釘在毆類武器上才有用。'); { const up = it.e + ri(0, 1); a.w.e += up; used(); return say(`把釘子釘進 ${a.w.n}！ 攻擊力 +${up}（${a.w.e}）`, 'g'); }
      case '針線包': if (!a.eq.DB) return say('身上沒有穿防具。'); if (a.eq.DB.start) return say(`${a.eq.DB.n}不能用針線包修補。`); { const up = it.e + ri(0, 1); a.eq.DB.d += up; used(); return say(`修補了 ${a.eq.DB.n}。 耐久 +${up}（${a.eq.DB.d}）`, 'g'); } // item1 縫紉工具
      case '子彈': case '箭矢': return reloadGun(s, a, idx, a.w, it);
      case '簡易雷達': case '雷達': {
        if (it.d <= 0) return say('沒有電了……');
        it.d--;
        if (it.n === '雷達') { const counts = D.AREAS.map((_, i) => inArea(s, i).filter(o => o !== a).length); if (a.isP) s.radar = { t: s.gt, counts }; return say('雷達顯示了各區域的人數。（請看地圖頁）', 'g'); }
        const n = inArea(s, a.area).filter(o => o !== a).length; return say(`這個區域裡，除了你還有 ${n} 個人。`, 'g');
      }
      case '電池': case '雷達用電池': {
        const pc = pcOf(a), r = a.items.find(x => x && (x.n === '雷達' || x.n === '簡易雷達'));
        if (pc && (it.n === '電池' || !r || pc.d <= 0)) { pc.d += it.e; used(); return say(`幫行動PC充電。 電量 ${pc.d}`, 'g'); }
        if (!r) return say(it.n === '電池' ? '沒有行動PC可以充電。' : '沒有雷達可以裝電池。'); r.d += it.e; used(); return say(`幫 ${r.n} 換上電池。`, 'g'); }
      case '毒藥': case '幽靈的毒藥': {
        let ti = target;
        if (ti === undefined || ti === null) ti = a.items.findIndex(x => isPoisonableFood(x) && !x.p);
        const f = a.items[ti];
        if (!f || !isPoisonableFood(f)) return say('沒有可以下毒的食物。');
        used();
        applyFoodPoison(s, a, f, it);
        return;
      }
    }
    if (it.k === 'TR') {
      s.traps[a.area].push({ n: it.n, e: it.e, owner: a.id });
      a.prof['爆'] += a.club === '化學社' ? 10 : 3; a.exp += a.club === '化學社' ? 10 : 1; levelCheck(s, a, null);
      used(); return say(`在 ${D.AREAS[a.area].n} 設下了 ${it.n}。小心別自己踩到。`, 'y');
    }
    say(`${it.n}……好像不能直接使用。也許可以拿來合成？`);
  }
  function combine(s, a, idxs) {
    idxs = [...new Set(idxs.filter(i => i !== null && i !== undefined && i >= 0 && a.items[i]))];
    if (idxs.length < 2) { if (a.isP) plog(s, '請選擇兩個以上的物品。'); return false; }
    const names = idxs.map(i => a.items[i].n).sort();
    const rec = D.RECIPES.find(r => r[0].length === names.length && [...r[0]].sort().join() === names.join());
    if (!rec) { if (a.isP) plog(s, '試著組合了一下……什麼都沒發生。'); return false; }
    if (rec[2] && a.club !== rec[2]) { if (a.isP) plog(s, `好像需要${rec[2]}的知識才知道怎麼調配……`); return false; }
    const ingredients = idxs.map(i => a.items[i]);
    const res = mkItem(rec[1]);
    let replaceSlot = -1;
    if (res.n === '黯然銷魂飯') {
      res.hpRecovery = 2 * ingredients.reduce((sum, it) => sum + (it.k === 'HS' ? 0 : it.e), 0);
      res.staRecovery = 2 * ingredients.reduce((sum, it) => sum + (it.k === 'HH' ? 0 : it.e), 0);
      res.k = res.staRecovery ? (res.hpRecovery ? 'HB' : 'HS') : 'HH';
      res.e = Math.max(res.hpRecovery, res.staRecovery);
      res.d = 1;
    } else if (res.n === '釘棍棒') {
      const club = ingredients.find(it => it.n !== '釘');
      res.e = club.e + (club.n === '棍棒' ? 20 : 0);
      res.maxDurability = Math.max(club.maxDurability || D.ITEMS['棍棒'].d, club.d);
      res.d = res.maxDurability;
      replaceSlot = a.items.indexOf(club);
    } else if (militaryRadars.has(res.n)) {
      const radar = ingredients.find(it => militaryRadars.has(it.n) || it.n === '簡易雷達');
      const battery = ingredients.find(it => batteryNames.has(it.n));
      if (battery && radar.d >= res.e) {
        if (a.isP) plog(s, `${radar.n} 的電量已滿。`, 'g');
        return false;
      }
      res.d = battery ? Math.min(res.e, radar.d + battery.e) : Math.min(res.e, radar.d);
      replaceSlot = a.items.indexOf(radar);
    }
    const smallIngredient = it => isFood(it) || (res.n === '大天兵的氣息' && isPoisonTool(it)) ||
      (replaceSlot >= 0 && (batteryNames.has(it.n) || it.n === '釘'));
    const output = replaceSlot >= 0 ? replaceSlot : a.items.findIndex((it, i) => !it || (idxs.includes(i) && (!smallIngredient(it) || it.d <= 1)));
    if (output < 0) {
      if (a.isP) plog(s, '先空出一格，才能放入合成品。', 'r');
      return false;
    }
    for (const i of idxs) {
      const it = a.items[i];
      if (smallIngredient(it) && it.d > 1) it.d--;
      else a.items[i] = null;
    }
    a.items[output] = res;
    a.prof['爆'] += a.club === '化學社' ? 10 : 2;
    const ex = a.club === '資訊社' || a.club === '化學社' || (autoPoison(a) && isFood(res)) ? 10 : 1;
    a.exp += ex; levelCheck(s, a, null);
    if (a.isP) plog(s, `合成成功！ 得到了 ${res.n}！`, 'g');
    if (a.isP && res.n === '★DeathNote★') plog(s, story('star.merge'), 'y');
    return true;
  }

  // ---------- AI ----------
  // ---- 福利社 ----
  // 分校：開局還沒變禁區時、駭入解除禁區時可以買；廢校：沒變禁區時
  function shopOpen(s, ar) { return (ar === D.SCHOOL || ar === D.OLDSCHOOL) && (!s.forb.includes(ar) || hackActive(s)); }
  function shopSlot(a, it) {
    const stack = it.d > 0 && !it.p && (isFood(it) || STACK.includes(it.n) || it.k === 'TR')
      ? a.items.findIndex(x => x && !x.p && x.d > 0 && x.n === it.n && x.k === it.k && x.e === it.e &&
          x.hpRecovery === it.hpRecovery && x.staRecovery === it.staRecovery)
      : -1;
    return stack >= 0 ? stack : freeSlot(a);
  }
  function storePurchase(a, it, i) {
    if (a.items[i]) {
      a.items[i].d += it.d;
      delete a.items[i].poisonChecked;
    } else a.items[i] = it;
  }

  function shopUseCount(a, it) {
    if (isFood(it) || it.k === 'TR' || ['阿茲卡班通緝令', '雷達'].includes(it.n)) return 1;
    if (it.n === '解毒劑') return a.poison ? 1 : 0;
    if (['磨刀石', '賢者的磨刀石'].includes(it.n)) return a.w?.k === 'WS' ? 1 : 0;
    if (STACK.includes(it.n) && it.n.endsWith('釘')) return a.w?.k === 'WB' ? 1 : 0;
    if (it.n === '針線包') return a.eq.DB && !a.eq.DB.start ? 1 : 0;
    if (it.n === '電池' || it.n === '雷達用電池') {
      return pcOf(a) || a.items.some(x => x && ['雷達', '簡易雷達'].includes(x.n)) ? 1 : 0;
    }
    if (isAmmo(it) && isGun(a.w) && it.n === ammoOf(a.w)) return Math.max(0, Math.min(it.d, (a.w.mag || 6) - a.w.d));
    return 0;
  }

  // 回傳實際買到的份數。武器與防具各自保留耐久。
  function shopBuy(a, n, price, qty) {
    let got = 0;
    for (let k = 0; k < qty && a.money >= price; k++) {
      const it = mkItem(n);
      if (!it) break;
      if (isFood(it) && !shopKeepsPoison(it.n)) { delete it.p; delete it.pb; delete it.poisonPower; delete it.poisonChecked; }
      const slot = shopSlot(a, it);
      if (slot < 0) break;
      storePurchase(a, it, slot);
      a.money -= price; got++;
    }
    return got;
  }
  // 電腦同學：在開著的福利社，有錢就囤吃的（圓形罐頭優先：耐力最重要）
  function aiShop(s, a) {
    if (!shopOpen(s, a.area) || a.money < 400) return false;
    const foods = [];
    D.SHOP.forEach(c => c.items.forEach(([n, pr, wv]) => { const d = D.ITEMS[n]; if (d && /^H/.test(d.k) && !lethalFoods.has(n) && !shopKeepsPoison(n) && (wv || 0) <= s.wave && pr <= a.money) foods.push([n, pr, d]); }));
    if (!foods.length) return false;
    const can = foods.find(f => f[0] === '圓形罐頭'), pickF = can || foods.sort((x, y) => y[2].e * y[2].d / y[1] - x[2].e * x[2].d / x[1])[0];
    const r = shopBuy(a, pickF[0], pickF[1], Math.min(5, Math.floor(a.money / pickF[1])));
    if (r) a.shopped = s.gt;
    return r > 0;
  }
  function bestFood(a, want, snack = false) {
    const hp = want === 'hp';
    const deficit = hp ? a.mhp - a.hp : a.msta - a.sta;
    let bi = -1, bv = 0, waste = Infinity;
    a.items.forEach((it, i) => {
      if (!isFood(it) || isUncheckableFood(it) || (it.p && it.pb === a.id) || visiblePoison(a, it) === 'poison') return;
      const amount = hp ? (it.hpRecovery ?? (it.k === 'HS' ? 0 : it.e))
        : (it.staRecovery ?? (it.k === 'HH' ? 0 : it.e));
      const v = Math.min(deficit, amount), extra = amount - v;
      // 小補給趁探索後使用；高回復品留到能發揮更多效用時。
      if (snack && v < Math.min(60, Math.max(12, Math.ceil(amount / 3)))) return;
      if (v > bv || (v > 0 && v === bv && extra < waste)) { bv = v; bi = i; waste = extra; }
    });
    return bi;
  }
  function aiExplore(s, a) {
    if (!explore(s, a) || !a.alive || a.rest || a.sta >= a.msta || s.final) return;
    if (s.gt - (a.lastExploreSnack ?? -Infinity) < 2 * MIN) return;
    const i = bestFood(a, 'sta', true);
    if (i >= 0) { a.lastExploreSnack = s.gt; eat(s, a, i); }
  }
  // 原本的移動與探索不降，只撥一部分空等機率給原地探索。
  const proactiveExplore = (mv, ex, keen) => ex + Math.max(0, 1 - mv - ex) * (keen ? 0.65 : 0.35);
  function aiGear(s, a) {
    // 武器
    let bi = -1, bs = weaponScore(a, a.w);
    a.items.forEach((it, i) => { if (isWeapon(it)) { const sc = weaponScore(a, it); if (sc > bs + 0.5) { bs = sc; bi = i; } } });
    if (bi >= 0) useItem(s, a, bi);
    a.items.forEach((it, i) => { if (isArmor(it) && (!a.eq[it.k] || a.eq[it.k].e < it.e)) useItem(s, a, i); });
    a.items.forEach((it, i) => {
      if (!it) return;
      if (isAmmo(it) && isGun(a.w) && it.n === ammoOf(a.w) && a.w.d < (a.w.mag || 6) / 2) useItem(s, a, i);
      else if (it.n === '磨刀石' && a.w && a.w.k === 'WS') useItem(s, a, i);
      else if (it.n === '釘' && a.w && a.w.k === 'WB') useItem(s, a, i);
      else if ((it.n === '電池' || it.n === '雷達用電池') && pcOf(a) && pcOf(a).d <= 0) useItem(s, a, i);
      else if (it.n === '針線包' && a.eq.DB && !a.eq.DB.start && a.eq.DB.d < 10) useItem(s, a, i);
    });
    // 優先組好行動PC，這次行動就能充電。
    if (plansHack(s, a) && !hasLaptop(a)) {
      const parts = ['行動電話', 'PowerBook'].map(name => a.items.findIndex(item => item?.n === name));
      if (parts.every(i => i >= 0)) {
        combine(s, a, parts);
        const battery = a.items.findIndex(item => item && isHackBattery(item.n));
        if (battery >= 0) useItem(s, a, battery);
        return;
      }
    }
    // 合成
    for (const r of D.RECIPES) {
      if (r[0].includes(r[1]) || lethalFoods.has(r[1]) || r[1] === '★DeathNote★') continue; // 星號死筆只有玩家會合成
      const idx = []; const used = new Set();
      for (const n of r[0]) { const i = a.items.findIndex((x, j) => x && x.n === n && !used.has(j)); if (i < 0) break; idx.push(i); used.add(i); }
      if (idx.length === r[0].length && !(r[1] === '★生命之水★' && a.pers !== 'poisoner')) { combine(s, a, idx); break; }
    }
    // 下毒
    if (a.pers === 'poisoner' || (autoPoison(a) && R() < 0.3)) {
      const ti = a.items.findIndex(x => isPoisonableFood(x) && !x.p);
      if (ti >= 0) {
        if (canClubPoison(a, a.items[ti])) applyFoodPoison(s, a, a.items[ti]);
        else { const pi = a.items.findIndex(isPoisonTool); if (pi >= 0) useItem(s, a, pi, ti); }
      }
    }
    // 丟掉壞掉的雷達以外的廢物
  }
  function pursueHack(s, a, danger) {
    if (!plansHack(s, a) || danger || s.forb.includes(a.area)) return false;
    if (pcOf(a)?.d > 0) {
      if (s.gt - (a.lastHack ?? -Infinity) < 4 * MIN) return false;
      a.lastHack = s.gt;
      doHack(s, a);
      return true;
    }
    const slot = hackSupplySlot(a);
    if (slot < 0) return false;
    const wanted = new Set(hackSupplies.filter(name => wantsHackSupply(a, name)));
    const stock = D.SHOP.flatMap(category => category.items)
      .find(([n, price, wave]) => wanted.has(n) && a.money >= price && s.wave >= (wave || 0));
    if (stock && shopOpen(s, a.area)) {
      makeHackSupplyRoom(s, a, slot);
      shopBuy(a, stock[0], stock[1], 1);
      return true;
    }

    const safe = safeAreas(s, waveTime(s, s.wave) - s.gt < 12 * MIN);
    const supplyOnGround = i => s.ground[i].some(it => wanted.has(it.n));
    const supplyOnCorpse = i => s.st.some(v => !v.alive && v.area === i && v.items.some(it => it && wanted.has(it.n)));
    const pools = safe.filter(i => D.AREAS[i].pool.some(n => wanted.has(n)));
    const target = safe.find(i => stock && shopOpen(s, i)) ??
      safe.find(i => supplyOnGround(i) || supplyOnCorpse(i)) ?? (pools.includes(a.area) ? a.area : pools[0]);
    if (target === undefined || R() >= 0.65) return false;
    return target === a.area ? explore(s, a) : moveTo(s, a, target);
  }
  function aiMoveTarget(s, a) {
    const ok = safeAreas(s, waveTime(s, s.wave) - s.gt < 18 * MIN);
    if (!ok.length) return null;
    const pp = a.pers;
    const cnt = i => inArea(s, i).filter(o => o !== a).length;
    const p = P(s);
    // 好戰的往人多的地方去（看的是所有人，不是特別找玩家）
    if (pp === 'aggressive' || (pp === 'looter' && alive(s).length <= 8)) return ok.reduce((b, i) => (cnt(i) + R() * 2 > cnt(b) + R() * 2 ? i : b), ok[0]);
    if (pp === 'hider') return ok.reduce((b, i) => (cnt(i) + R() < cnt(b) + R() ? i : b), ok[0]);
    if (pp === 'camper') { const digs = ok.filter(i => D.AREAS[i].dig); if (digs.length) return pick(digs); }
    if (pp === 'looter') { const g = ok.filter(i => s.ground[i].length || D.AREAS[i].dig); if (g.length && R() < 0.5) return pick(g); }
    return pick(ok.filter(i => i !== a.area).length ? ok.filter(i => i !== a.area) : ok);
  }
  // 清場：政府方主動搜捕。優先追玩家（六成），否則隨機一名學生；同區就直接開戰，不同區就移動過去（不進禁區）
  function huntAct(s, a) {
    const studs = alive(s).filter(o => !o.npc);
    if (!studs.length) return;
    const p = P(s);
    const prey = (p.alive && R() < 0.6) ? p : pick(studs);
    if (prey.area === a.area) { fight(s, a, prey, {}); return; }
    if (!s.forb.includes(prey.area)) a.area = prey.area;
  }
  function npcAct(s, a) {
    a.nextAct = s.gt + ri(70, 140) * 1000;
    if (isGun(a.w) && a.w.d <= 2) { const i = a.items.findIndex(x => x && x.n === ammoOf(a.w)); if (i >= 0) useItem(s, a, i); }
    if (a.hunter && s.sweep && !s.teacherDead) { a.nextAct = s.gt + ri(40, 90) * 1000; huntAct(s, a); return; }
    if (a.fakeJinfa) return; // 假金發：固定在廢校，不移動、不主動找人
    if (a.patrol && R() < 0.5) { a.area = pick(D.AREAS.map((_, j) => j).filter(j => j !== a.area)); }
    return; // BR1.19：政府方 NPC 不主動找人，只在被發見時應戰／奇襲
    const tg = shuffle(inArea(s, a.area).filter(o => !o.npc));
    for (const o of tg) if (R() < findChance(s, a, o) * 0.6) { fight(s, a, o, { amb: true }); return; } // NPC 也照 SEARCH2 找人
  }
  function aiAct(s, a) {
    a.tagP = false;
    if (a.npc) return npcAct(s, a);
    const pp = D.PERS[a.pers], df = DIFF[s.diff];
    a.nextAct = s.gt + pp.interval * df.int * PACE * (0.6 + R() * 0.8) * MIN;
    if (hackActive(s) && joinsHackRally(a)) { hackRallyAct(s, a); return; }
    const tToW = s.wave < s.sched.length ? waveTime(s, s.wave) - s.gt : Infinity;
    const danger = (nextWaveAreas(s).includes(a.area) && tToW < a.margin * MIN) ||
      (s.hack && !s.hack.done && (s.relockAt || s.hack.until - s.gt < a.margin * MIN) && (s.hack.saved.includes(a.area) || a.area === D.SCHOOL));
    if (a.ignore[s.wave] === undefined) a.ignore[s.wave] = R() < df.dumb;
    if (a.rest) {
      if (s.gt < a.rest.until && !(danger && !a.ignore[s.wave])) { a.nextAct = Math.min(a.rest.until, s.gt + 2 * MIN); return; }
      applyRest(s, a, true);
    }
    // 駭入結局進行中：幫忙或攪局
    if (hackActive(s)) {
      const role = hackRole(a);
      if (role && a.hp > a.mhp * 0.35 && a.sta >= 30) {
        if (a.area !== D.SCHOOL) { aiGear(s, a); moveTo(s, a, D.SCHOOL); return; }
        if (role === 'help') { s.hackAllies = s.hackAllies || []; if (!s.hackAllies.includes(a.id)) s.hackAllies.push(a.id); }
        aiGear(s, a); explore(s, a); a.nextAct = s.gt + ri(40, 90) * 1000; return;
      }
    }
    // 起點：還在分校
    if (a.area === D.SCHOOL && !hackActive(s)) {
      if (a.pers === 'camper' && s.gt < (20 + a.margin / 3) * MIN) { aiGear(s, a); if (a.sta > 40) explore(s, a); a.nextAct = s.gt + ri(40, 90) * 1000; return; }
      if (a.ignore[0] && s.gt < 30 * MIN && s.gt > 20 * MIN) return; // 沒注意時間的人
      aiGear(s, a);
      if (!plansHack(s, a) && !a.shopped && R() < 0.5 && aiShop(s, a)) return; // 出發前先逛福利社
      const d = aiMoveTarget(s, a); if (d !== null) moveTo(s, a, d); return;
    }
    if (danger && !a.ignore[s.wave]) { const d = aiMoveTarget(s, a); if (d !== null && moveTo(s, a, d)) return; }
    if (a.poison) {
      let i = a.items.findIndex(x => x?.n === '解毒劑' && x.d > 0);
      if (i < 0 && autoPoison(a)) {
        const single = a.items.findIndex(x => antidoteWater(x) && x.d === 1);
        i = brewAntidote(a, single >= 0 ? single : a.items.findIndex(antidoteWater));
      }
      if (i >= 0) { useItem(s, a, i); return; }
    }
    if (a.hp < a.mhp * 0.5) {
      const i = bestFood(a, 'hp'); if (i >= 0) { eat(s, a, i); return; }
      if (a.hp < a.mhp * (s.gt > 150 * MIN ? 0.15 : 0.38) && R() < 0.75) { a.rest = { type: s.forb.includes(D.CLINIC) || a.area !== D.CLINIC ? '治療' : '靜養', since: s.gt, until: s.gt + ri(3, 8) * MIN }; return; }
    }
    if (a.sta <= a.msta * 0.45) {
      const i = bestFood(a, 'sta'); if (i >= 0) { eat(s, a, i); return; }
      // 沒有補給不提前睡，保留原本的低耐力睡眠門檻。
      if (a.sta < (s.wave >= s.sched.length - 1 ? 22 : 45)) {
        a.rest = { type: '睡眠', since: s.gt, until: s.gt + (s.wave >= s.sched.length - 1 ? ri(1, 2) : ri(2, 5)) * MIN }; return;
      }
    }
    if (a.inj.length && a.sta > 130 && R() < 0.5) { a.sta -= staminaCost(s, COST.aid, a); a.inj.shift(); return; }
    const notebook = a.items.findIndex(it => it?.n === '■DeathNote■');
    if (notebook >= 0) { useItem(s, a, notebook); return; }
    aiGear(s, a);
    if (pursueHack(s, a, danger)) return;
    // 其他社團的反抗／躲藏型同學保留原本的駭入行為。
    if (a.club !== '資訊社' && ['rebel', 'hider'].includes(a.pers) && hasLaptop(a) && pcOf(a).d > 0 && !s.hackDone && s.gt - (a.lastHack || -1e9) > 16 * MIN) {
      const goOld = !s.forb.includes(D.OLDSCHOOL) && a.area !== D.OLDSCHOOL && !(nextWaveAreas(s).includes(D.OLDSCHOOL) && waveTime(s, s.wave) - s.gt < 16 * MIN);
      if (goOld && R() < 0.3) { moveTo(s, a, D.OLDSCHOOL); return; }
      a.lastHack = s.gt; doHack(s, a); return;
    }
    // 福利社：在開著的福利社就補貨；駭入解除禁區後，身上有錢的會回分校囤圓形罐頭
    if ((!plansHack(s, a) || a.sta < 100 || a.hp < a.mhp * 0.65) && shopOpen(s, a.area) && s.gt - (a.shopped || -1e9) > 10 * MIN && aiShop(s, a)) return;
    if (hackActive(s) && a.money >= 1000 && a.area !== D.SCHOOL && s.gt - (a.shopped || -1e9) > 10 * MIN && a.items.filter(isFood).length < 3 && R() < 0.25) { if (moveTo(s, a, D.SCHOOL)) return; }
    const tr = a.items.findIndex(x => x && x.k === 'TR');
    if (tr >= 0 && (a.pers === 'camper' || a.pers === 'poisoner' || a.club === '化學社') && R() < 0.5) { useItem(s, a, tr); return; }
    const bait = a.items.findIndex(x => x && x.p && x.pb === a.id);
    if (bait >= 0 && R() < 0.3) { s.ground[a.area].push(a.items[bait]); a.items[bait] = null; return; }
    // 終盤：探索率依個性放大（躲藏、謹慎的還是很少出來），不再全員 95% 探索
    const late = alive(s).length <= 15 || s.wave >= 3, lastStand = s.wave >= s.sched.length - 1;
    const keen = !['hider', 'cautious'].includes(a.pers);
    let ex = pp.explore, mv = pp.move;
    if (late) { ex = Math.min(0.9, ex * (keen ? LATE_EX : 1.1)); a.nextAct = s.gt + (a.nextAct - s.gt) * LATE_INT; }
    if (lastStand) { ex = Math.min(0.92, ex * (keen ? 1.2 : 1.1)); mv *= 0.5; a.nextAct = s.gt + (a.nextAct - s.gt) * LATE_INT; }
    if (a.pers === 'camper' && !D.AREAS[a.area].dig && R() < 0.5) mv = 0.8;
    const r = R();
    if (r < mv) { const d = aiMoveTarget(s, a); if (d !== null && d !== a.area) { moveTo(s, a, d); return; } }
    if (r < mv + proactiveExplore(mv, ex, keen)) aiExplore(s, a);
  }
  function aiChat(s) {
    s.nextChat = s.gt + ri(2, 6) * MIN;
    const ais = alive(s).filter(a => !a.isP); if (!ais.length) return;
    const a = pick(ais);
    let m;
    if (s.pendChatDeath && R() < 0.7) { m = pick(D.CHAT.death).replace('{v}', s.pendChatDeath); s.pendChatDeath = null; }
    else if ((a.pers === 'hider' || a.pers === 'cautious') && R() < 0.15 && s.recruits.length < 3) {
      const tn = pick(['小島同盟', '回家隊', '和平組', '生存者', '夜行', '燈塔組']) + ri(1, 9); const pw = String(ri(100, 999));
      s.recruits.push({ id: a.id, name: tn, pw }); a.team = tn; m = `想組隊的人，隊名/密碼是「${tn}/${pw}」，一起活下去吧`;
    }
    else if (presidentRumor(s, a)) return;
    else m = R() < 0.55 ? pick(D.CHAT.any) : pick(D.CHAT[a.pers] || D.CHAT.any);
    chat(s, a.name, m);
  }

  // ---------- 程式解除碼 / 假金發 ----------
  const isCode = it => !!it && it.n === CODE_NAME;
  const hasCode = a => !!(a && a.items && a.items.some(isCode));
  const realTeacher = s => s.st.find(a => a.npc && a.pers === 'teacher' && !a.fakeJinfa);
  function schoolOpen(s) { return hackActive(s) || !!s.noZones; }
  function liftAllZones(s) { s.noZones = true; s.forb = []; s.relockAt = 0; if (s.hack) { s.hack.over = true; s.hack.done = true; } }

  // 從屍體（含武器／裝備）或該區地上找出解除碼並取下
  function detachCode(s, body) {
    const o = lootOptions(body).find(o => isCode(o.it));
    if (o) return takeFrom(body, o.src);
    const g = s.ground[body.area] || [];
    const i = g.findIndex(isCode);
    if (i >= 0) return g.splice(i, 1)[0];
    return null;
  }
  function putOnCorpse(s, body, it) {
    const f = freeSlot(body);
    if (f >= 0 && !body.shattered) body.items[f] = it; else s.ground[body.area].push(it);
  }
  // 解除碼交給擊殺者；擊殺者背包滿、或擊殺者是政府方／不存在 → 留在屍體（或地上）
  function handCode(s, body, killer, fake) {
    const it = detachCode(s, body);
    if (!it) return null;
    if (fake) it.fake = true; else delete it.fake;
    if (killer && killer !== body && killer.alive && !killer.npc) {
      const f = freeSlot(killer);
      if (f >= 0) {
        killer.items[f] = it;
        if (killer.isP) { group(s); plog(s, story('unlock.pickup.player'), 'g'); }
        else if (!fake) news(s, story('unlock.pickup.npc', { NAME: killer.name }), 'sys');
        return it;
      }
    }
    putOnCorpse(s, body, it);
    if (P(s).alive && killer && killer.isP) { group(s); plog(s, story('unlock.drop.ground', { AREA: D.AREAS[body.area].n }), 'y'); }
    return it;
  }

  // 真．板持金發死亡：不再自動逃脫；全域解除禁區，解除碼交給擊殺者，開始 6 小時（顯示）倒數
  function onTeacherDown(s, v, k) {
    if (s.teacherDead) return;
    s.teacherDead = true;
    liftAllZones(s);
    handCode(s, v, k, false);
    s.codeClock = { deathAt: s.gt, warnAt: s.gt + CODE_WARN_MIN * MIN, alarmAt: s.gt + CODE_ALARM_MIN * MIN, warned: false, used: false };
    news(s, story('unlock.down.news'), 'win');
    news(s, story('unlock.timer.start'), 'y');
    if (P(s).alive) { group(s); plog(s, story('unlock.down.news'), 'g'); plog(s, story('unlock.timer.start'), 'y'); }
    chat(s, '本部', story('unlock.timer.start'));
    checkEnd(s);
  }

  // 玩家使用真解除碼 → 原本的駭客勝利（所有存活者逃出）
  function useUnlockCode(s, p) {
    if (!s.teacherDead) { plog(s, story('unlock.use.early'), 'r'); return; }
    if (s.final) return;
    s.codeUsed = true; if (s.codeClock) s.codeClock.used = true;
    const al = alive(s);
    s.final = { winner: 'escape', by: p.id, t: s.gt, survivors: al.map(a => a.id) };
    const allies = al.filter(a => !a.isP && (s.hackAllies || []).includes(a.id));
    s.final.allies = allies.map(a => a.id);
    news(s, story('unlock.use.news', { N: al.length }), 'win');
    news(s, '遊戲結束‧程式緊急停止', 'win');
    s.over = { type: 'escape', t: s.gt };
  }

  function codeWarn(s) {
    if (!s.codeClock || s.codeClock.warned) return;
    s.codeClock.warned = true;
    if (s.codeUsed || s.final) return;
    news(s, story('unlock.timer.1h'), 'y');
    chat(s, '本部', story('unlock.timer.1h'));
    if (P(s).alive) { group(s); plog(s, story('unlock.timer.1h'), 'y'); }
  }
  function codeAlarm(s) {
    if (!s.codeClock || s.codeUsed || s.final) return;
    const al = alive(s);
    s.final = { winner: null, t: s.gt, ending: 'alarm', lastStudentDeath: s.lastStudentDeath ?? null };
    news(s, story('alarm.news'), 'forb');
    news(s, story('alarm.end.news'), 'forb');
    if (P(s).alive) s.over = { type: 'none', t: s.gt, cause: 'alarm', ending: 'alarm' };
  }

  // ---------- 假金發 ----------
  // 出現規則（預設）：第 2 波禁區公告後（顯示 00:00 起）、且本局尚未駭入、且真金發未死 → 出現一名假金發，只出現一次。
  function maybeSpawnFake(s) {
    if (s.fakeSpawned || s.hackDone || s.teacherDead || s.dnPresident || s.wave < 2 || s.final) return;
    const f = mkNPC(s, '板持 金發', 'teacher');
    f.fakeJinfa = true;
    const ci = f.items.findIndex(isCode);
    if (ci >= 0) f.items[ci].fake = true;
    f.area = D.OLDSCHOOL; // 固定在廢校，不遊蕩、不帶保鑣
    f.patrol = false;
    s.fakeSpawned = true;
  }
  function onFakeDown(s, v, k) {
    handCode(s, v, k, true);
    news(s, story('fake.death.news', { KILLER: k ? full(k) : '某人' }), 'sys');
  }
  // 使用假解除碼：不逃脫；真金發＋島上政府部隊開始清場，禁區全部解除，真金發一開始就處於燃燒生命狀態
  function useFakeCode(s, p, idx) {
    if (idx !== null && idx !== undefined) p.items[idx] = null;
    news(s, story('fake.use.news'), 'r');
    news(s, story('fake.use.reveal', { BROADCAST: story('fake.use.broadcast') }), 'y');
    if (p.alive) { group(s); plog(s, story('fake.use.news'), 'r'); plog(s, story('fake.use.reveal', { BROADCAST: story('fake.use.broadcast') }), 'y'); }
    chat(s, '板持 金發', story('fake.use.broadcast')); // 公頻只放金發自己說的話（旁白在進行狀況裡）
    if (s.sweep || s.teacherDead) return;
    s.sweep = true;
    liftAllZones(s);
    let real = realTeacher(s);
    if (!real || !real.alive) {
      real = mkNPC(s, '板持 金發', 'teacher');
      for (const n of ['田原', '近藤', '野村', '加藤']) mkNPC(s, `監察員 ${n}`, 'kann');
      const others = D.AREAS.map((_, j) => j).filter(j => j !== D.SCHOOL); const n = 15;
      for (let i = 0; i < n; i++) { const sd = mkNPC(s, `兵士 ${['田原', '近藤', '野村', '加藤'][i % 4]}${i >= 4 ? Math.floor(i / 4) + 1 : ''}`, 'soldier'); sd.area = others[i % others.length]; }
    }
    for (const a of s.st) if (a.npc && a.alive && !a.fakeJinfa) { a.hunter = true; a.nextAct = Math.min(a.nextAct, s.gt + ri(20, 60) * 1000); }
    if (!real.sweepRage) { real.sweepRage = true; real.burned = true; real.hp = Math.max(1, Math.ceil(real.hp / 2)); }
    news(s, story('sweep.start'), 'forb');
    news(s, story('sweep.rage'), 'y');
    if (p.alive) { group(s); plog(s, story('sweep.start'), 'r'); plog(s, story('sweep.rage'), 'y'); }
  }

  // ---------- 駭入結局 ----------
  function hackActive(s) { return !!(s.hack && !s.hack.over); }
  const HACK_RALLY_LINES = new Map([
    ['七原秋也', '既然頸環停了，就趁現在把大家帶出去。'],
    ['川田章吾', '整點之前還有機會。我去分校。'],
    ['三村信史', '系統的空檔不會太久。分校集合，一起動手。'],
    ['杉村弘樹', '我會去分校。還能走的人，彼此照應。'],
    ['中川典子', '大家一起回去吧，我也會去幫忙。'],
    ['内海幸枝', '大家別走散，能行動的人到分校會合。'],
    ['千草貴子', '既然能反擊，我就先往分校去。'],
    ['日下友美子', '趁廣播還能傳出去，告訴大家去分校！']
  ]);

  function joinsHackRally(a) {
    return !a.isP && !a.npc && !a.th && HACK_RALLY_LINES.has(a.name);
  }

  function hackRallyAct(s, a) {
    a.nextAct = s.gt + ri(45, 90) * 1000;
    if (a.rest) applyRest(s, a, true);
    if (a.hp < a.mhp / 2) {
      const food = bestFood(a, 'hp');
      if (food >= 0) { eat(s, a, food); return; }
    }
    aiGear(s, a);
    if (a.area !== D.SCHOOL) {
      if (moveTo(s, a, D.SCHOOL, false)) return;
      const food = bestFood(a, 'sta');
      if (food >= 0) eat(s, a, food);
      else {
        a.nextAct = s.gt + 2 * MIN;
        a.rest = { type: '睡眠', since: s.gt, until: a.nextAct };
      }
      return;
    }
    const guards = inArea(s, D.SCHOOL).filter(o => o.npc);
    const target = guards.find(o => o.pers !== 'teacher') || guards[0];
    if (!target) return;
    if (!a.hackRallied) {
      a.hackRallied = true;
      news(s, `【駭入・分校集結】${a.name} 加入討伐，向 ${target.name} 發動攻擊。`, 'sys');
    }
    s.hackAllies = s.hackAllies || [];
    if (!s.hackAllies.includes(a.id)) s.hackAllies.push(a.id);
    fight(s, a, target, {});
  }

  function startHackDuel(s, p, enemy) {
    const allies = inArea(s, p.area).filter(a => a !== p && !a.npc &&
      (joinsHackRally(a) || mates(s, a, p) || s.hackAllies?.includes(a.id)));
    const lines = [{ x: `${enemy.name} 攔在你面前。分校決鬥開始。`, c: 'y' }];
    if (enemy.pers === 'teacher' && !s.hack.duelOpening) {
      s.hack.duelOpening = true;
      lines.push({ x: story('battle.jinfa.duel.open'), c: 'm' });
      if (allies.length) lines.push({ x: story('battle.jinfa.duel.allies'), c: 'm' });
    }
    if (allies.length) lines.push({ x: `${allies[0].name}：「我們在這裡。你不用一個人打。」`, c: 'm' });
    s.pend = { type: 'enc', eid: enemy.id, duel: { turn: 1, count: allies.length, support: Math.min(5, allies.length) }, lines };
    news(s, `【駭入・分校決鬥】${p.name} 與 ${enemy.name} 對峙，${allies.length} 名同學在場聲援。`, 'sys');
  }

  function duelItems(p) {
    return p.items.flatMap((item, i) => {
      if (!item || item.d <= 0) return [];
      if ((isFood(item) && !isLethalFood(item) && p.hp < p.mhp && item.k !== 'HS') ||
          (item.n === '解毒劑' && p.poison) ||
          (isAmmo(item) && isGun(p.w) && item.n === ammoOf(p.w) && p.w.d < (p.w.mag || 6))) return [i];
      return [];
    });
  }

  function duelTurn(s, action, index) {
    const pd = s.pend, duel = pd?.duel, p = P(s), enemy = s.st[pd?.eid];
    if (!duel || !p.alive || !enemy?.alive || enemy.area !== p.area) return;
    if (action === 'item' && !duelItems(p).includes(index)) return;
    if (!['attack', 'guard', 'item'].includes(action)) return;
    s.pend = null;
    const lines = fight(s, p, enemy, { duel: { support: duel.support,
      guard: action === 'guard', item: action === 'item' ? index : undefined } });
    if (p.alive && enemy.alive && !s.final) {
      s.pend = { type: 'enc', eid: enemy.id, duel: { ...duel, turn: duel.turn + 1 }, lines };
    }
    s.lastReal = Date.now();
  }

  function hackRole(a) {
    if (a.isP || a.npc) return null;
    if (joinsHackRally(a)) return 'help';
    if (a.pers === 'rebel') return 'help';
    if (a.pers === 'cautious') return 'help';
    if (a.pers === 'looter') return a.id % 2 ? 'help' : null;
    if (a.pers === 'hider') return a.id % 3 === 0 ? 'help' : null;
    if (a.pers === 'aggressive' || a.pers === 'poisoner') return 'spoil';
    if (a.pers === 'camper') return a.id % 2 ? 'spoil' : null;
    return null;
  }
  // 政府方 NPC：人數、能力值依 BR1.19 base.dat／admin.cgi；身上的武器防具依原站共筆「分校裡的寶藏」（Campustreasure、Weaponnotes、Defensenotes）
  // 數值（能力值與裝備效果）依難度縮放（DIFF.npc）
  const NPC_SPEC = {
    teacher: { armorDurability: 25, lv: 40, att: 200, def: 400, hp: 1000, w: ['氫粒子水槍', 80, 200], eq: { DB: ['青山西裝', 150], DH: ['源氏頭盔', 20], DF: ['Nike Air Force1', 20], DA: ['米老鼠手提包', 20] }, cert: '教師證明書',
      phrase: '呀？看見了啊～', last: '記著這個嘛，『人生是遊戲。』' },
    kann: { armorDurability: 15, lv: 30, att: 175, def: 300, hp: 750, w: ['A式突擊步槍', 60, 100], eq: { DB: ['高級軍服', 100], DH: ['高級軍帽', 15], DF: ['高級軍靴', 15], DA: ['高級軍護腕', 15] }, cert: '教師證明書', phrase: '……', last: '……' },
    soldier: { armorDurability: 10, lv: 20, att: 0, def: 200, hp: 500, w: ['B式突擊步槍', 30, 100], eq: { DB: ['軍服', 30], DF: ['軍靴', 10] }, cert: '士兵識別牌', phrase: '目標確認。', last: '……任務……失敗……' }
  };
  function mkNPC(s, name, role) {
    const sp = NPC_SPEC[role], k = DIFF[s.diff].npc, sc = x => Math.max(1, Math.round(x * k));
    const durability = sp.armorDurability;
    const eq = { DB: null, DH: null, DA: null, DF: null, DO: { n: sp.cert, k: 'DO', e: 1, d: durability } };
    for (const sl in sp.eq) eq[sl] = { n: sp.eq[sl][0], k: sl, e: sc(sp.eq[sl][1]), d: durability };
    const a = {
      id: s.st.length, npc: true, pers: role, sex: 'M', no: 0, isP: false, name, por: role === 'teacher' ? 99 : 98,
      phrase: sp.phrase, last: sp.last, motto: '',
      lv: sp.lv, exp: 0, luck: 5, mhp: sc(sp.hp), msta: 300, att: sc(sp.att), def: sc(sp.def),
      w: { n: sp.w[0], k: 'WG', e: sc(sp.w[1]), d: sp.w[2], mag: sp.w[2] }, eq,
      items: [null, null, null, null, null, null],
      prof: { 毆: 100, 斬: 100, 槍: 100, 投: 100, 爆: 100 }, money: role === 'teacher' ? 3000 : 600, club: '—',
      pol: 0, bpol: 0, inj: [], poison: 0, poisonBy: null, area: D.SCHOOL, alive: true, kills: 0, rest: null,
      nextAct: s.gt + ri(60, 150) * 1000, dealt: 0, team: null, ignore: {}
    };
    if (role === 'teacher') { a.items[0] = mkItem('■軍用雷達■'); a.items[1] = mkItem(CODE_NAME); }
    a.hp = a.mhp; a.sta = a.msta; s.st.push(a); return a;
  }
  // 玩家版規則：資訊社保證成功；其他社團保留原時間窗與風險。
  function doHack(s, a) {
    const pc = pcOf(a); if (!pc || pc.d <= 0 || s.hackDone) return 'none';
    const say = (x, c) => a.isP && plog(s, x, c);
    say('嘗試了 Hacking……', 'b');
    const d1 = Math.floor(R() * 99), d2 = Math.floor(R() * 10);
    let r;
    if (a.club === '資訊社') { r = 'ok'; }
    else if (hourWindow(s)) { r = 'hour'; say('剛好是整點前後……系統無法駭入，這次白費了。', 'r'); }
    else if (d1 < Math.round(hackChance(s, a) * 99)) { r = 'ok'; }
    else { r = 'fail'; say('可是，Hacking 失敗了……', 'r'); }
    if (a.club !== '資訊社' && d1 >= 95) { // 機材破壞；其中 1/10 頸環爆炸（政府的處刑）
      a.items[a.items.indexOf(pc)] = null; say('什麼啦！機械材料壞了。', 'r');
      if (d2 >= 9) { say('是……什麼？頸環發出警告的聲響……!?', 'r'); a.cause2 = '政府的處刑'; die(s, a, null, 'exec'); return 'exec'; }
    } else { pc.d--; if (pc.d === 0) say('用盡了行動PC 電池的電力。', 'y'); }
    if (r === 'ok') { say('Hacking 成功！全部的禁止區域被解除了！！', 'g'); triggerHack(s, a); }
    return r;
  }
  // 金發時限：維持舊比例（內部「下一個整小時」的兩倍，最長 120 內部分鐘＝顯示 8 小時；現實時間與舊版相同）。
  // 內部整小時在顯示時鐘上是 20:00／00:00／04:00／08:00 這幾個 4 小時節點。
  function nextHour(s) { const U = 60 * MIN; return (Math.floor(s.gt / U) + 1) * U; }
  // 政府人員：板持 金發＋監察員 4 名在分校；兵士 15 名（巡邏）散在其他地區
  function spawnGovernment(s) {
    mkNPC(s, '板持 金發', 'teacher');
    for (const n of ['田原', '近藤', '野村', '加藤']) mkNPC(s, `監察員 ${n}`, 'kann');
    const others = D.AREAS.map((_, j) => j).filter(j => j !== D.SCHOOL); const n = 15;
    for (let i = 0; i < n; i++) { const sd = mkNPC(s, `兵士 ${['田原', '近藤', '野村', '加藤'][i % 4]}${i >= 4 ? Math.floor(i / 4) + 1 : ''}`, 'soldier'); sd.patrol = true; sd.area = others[i % others.length]; }
    return n;
  }
  function triggerHack(s, a) {
    if (s.dnPresident) return dnEmptyHack(s, a);
    s.hackDone = true;
    s.hack = { by: a.id, start: s.gt, until: s.gt + 2 * (nextHour(s) - s.gt), saved: [...s.forb], over: false, done: false };
    for (const f of s.st) if (f.fakeJinfa && f.alive) { f.alive = false; f.gone = true; } // 駭入後真金發登場，假金發退場
    s.forb = [];
    // BR1.19 base.dat：板持 金發（擔任）＋監察員 4 名在分校；兵士 15 名依序分配到其他地區（原站共筆寫作「監察員」）
    const n = spawnGovernment(s);
    news(s, `<b>${full(a)}</b> 駭入了政府的系統！ 所有禁區解除，頸環暫時停止運作。`, 'win');
    news(s, `板持金發帶著 4 名監察員守在分校，${n} 名兵士散在島上各區。${hm(s, s.hack.until)} 駭入效果就會失效——在那之前打倒板持金發，取得「程式解除碼」。`, 'sys');
    const p = P(s);
    if (p.alive) { group(s); plog(s, `【緊急】${a.isP ? '你' : a.name} 駭入了系統！ 禁區全部解除了。${hm(s, s.hack.until)} 前到分校打倒板持金發，拿到「程式解除碼」，大家就能一起逃出去！`, 'g'); }
    const al = alive(s).filter(x => !x.isP);
    const rally = al.filter(joinsHackRally);
    if (rally.length) {
      news(s, `【駭入・分校集結】${rally.map(o => o.name).join('、')} 響應廣播，正趕往分校支援。`, 'sys');
      for (const o of rally) {
        chat(s, o.name, HACK_RALLY_LINES.get(o.name));
        o.nextAct = Math.min(o.nextAct, s.gt + ri(15, 45) * 1000);
      }
    }
    const h = al.filter(x => !joinsHackRally(x) && hackRole(x) === 'help'), sp = al.filter(x => hackRole(x) === 'spoil');
    if (h.length) chat(s, pick(h).name, pick(D.CHAT.hack)); if (sp.length) chat(s, pick(sp).name, pick(D.CHAT.spoil));
  }
  function hackVictory(s, k) {
    s.hack.over = true; s.hack.done = true;
    const al = alive(s);
    s.final = { winner: 'escape', by: k ? k.id : null, t: s.gt, survivors: al.map(a => a.id) };
    const allies = al.filter(a => !a.isP && (s.hackAllies || []).includes(a.id));
    s.final.allies = allies.map(a => a.id);
    news(s, `板持金發倒下了！ 執行 BR 法的大人們被打倒，頸環的控制系統停止運作。存活的 ${al.length} 名學生逃離了這座島，成為政府追緝的反動份子。`, 'win');
    news(s, '遊戲結束‧程式緊急停止', 'win'); // CSIEBR 駭客勝利
    if (P(s).alive) s.over = { type: 'escape', t: s.gt };
  }
  function hackExpire(s) {
    if (s.noZones) { s.hack.over = true; return; }
    s.hack.over = true;
    const safe = shuffle(D.AREAS.map((_, i) => i).filter(i => !s.hack.saved.includes(i)));
    let drops = 0;
    for (const a of s.st) {
      if (!a.npc || !a.alive) continue;
      if (safe.length) {
        for (const { src, it } of lootOptions(a)) {
          if (!isWeapon(it) && !isArmor(it) && it.n !== '■軍用雷達■') continue;
          s.ground[safe[drops % safe.length]].push(takeFrom(a, src));
          drops++;
        }
      }
      a.alive = false;
      a.gone = true;
      a.area = -1;
    }
    if (drops) {
      news(s, '政府部隊撤退時遺落了裝備，現存安全地區可探索取得。', 'sys');
      if (P(s).alive) plog(s, '政府部隊的裝備散落在島上，可原地探索尋找。', 'y');
    }
    s.relockAt = s.gt;
    news(s, '駭入時限到了。駭入的效果失效，政府奪回了系統，所有禁區立刻恢復！', 'forb');
    if (P(s).alive) { group(s); plog(s, '【廣播】駭入時限到了，駭入效果失效。原本的禁區全部恢復！', 'r'); }
  }
  function relock(s) {
    if (s.noZones) { s.relockAt = 0; return; }
    s.relockAt = 0; s.forb = s.hack.saved; s.shift = (s.shift || 0) + (s.gt - s.hack.start); s.hack.done = true;
    news(s, `禁區恢復了：${s.forb.map(i => D.AREAS[i].n).join(' ')}`, 'forb');
    enforceForb(s, s.forb);
    checkEnd(s);
  }
  function enforceForb(s, areas) {
    for (const a of alive(s)) {
      if (!s.forb.includes(a.area)) continue;
      if (a.bpol === 5 && a.sta >= staminaCost(s, 10, a) && !(a.rest && a.rest.type === '靜養') && safeAreas(s, false).length) {
        flee(s, a, null);
        if (a.isP) { group(s); plog(s, `所在地成為禁區！ 因為是逃跑狀態，你自動逃到了 ${D.AREAS[a.area].n}。`, 'g'); }
      } else { s.batch = true; die(s, a, null, 'forb'); s.batch = false; }
    }
  }
  function announce(s) {
    const k = s.wave, areas = s.sched[k];
    s.forb.push(...areas); s.wave++;
    s.weather = ri(0, D.WEATHERS.length - 1);
    for (const ar of areas) news(s, `${D.AREAS[ar].n} 已成為禁止區域。【天氣:${weather(s).n}】`, 'forb');
    const p = P(s);
    enforceForb(s, areas);
    if (p.alive) { group(s); plog(s, `【廣播】${hm(s)}，${areas.map(i => D.AREAS[i].n).join('、')} 成為禁止區域。天氣變成${weather(s).n}。`, 'y'); }
    if (R() < 0.6) { const ais = alive(s).filter(a => !a.isP); if (ais.length) chat(s, pick(ais).name, pick(D.CHAT.forb).replace('{a}', D.AREAS[pick(areas)].n)); }
    if (s.presidentDeadStart && !s.dnPresident) presidentFalls(s); // 第一次禁區公告：總統病逝、大人全數撤離
    maybeSpawnFake(s);
    checkEnd(s);
  }

  // ---------- 時間推進 ----------
  function stopped(s) { return !!(s.final || (s.over && (s.over.type !== 'dead' || !s.spectate))); }
  function advance(s, target, stopAfterEvent) {
    let guard = 0;
    while (guard++ < 200000) {
      if (stopped(s) || s.pend?.duel) return;
      let t = Infinity, who = null;
      if (s.wave < s.sched.length) { t = waveTime(s, s.wave); who = 'w'; }
      if (s.nextChat < t) { t = s.nextChat; who = 'c'; }
      if (s.replyAt && s.replyAt < t) { t = s.replyAt; who = 'r'; }
      if (s.hack && !s.hack.over && s.hack.until < t) { t = s.hack.until; who = 'hx'; }
      if (s.relockAt && s.relockAt < t) { t = s.relockAt; who = 'rl'; }
      if (s.eerie && s.eerie.i < DN_EERIE.length && s.eerie.at < t) { t = s.eerie.at; who = 'ee'; }
      if (s.codeClock && !s.codeClock.used && !s.final) {
        if (!s.codeClock.warned && s.codeClock.warnAt < t) { t = s.codeClock.warnAt; who = 'cw'; }
        if (s.codeClock.alarmAt < t) { t = s.codeClock.alarmAt; who = 'ca'; }
      }
      for (const a of s.st) if (a.alive && !a.isP && a.nextAct < t) { t = a.nextAct; who = a; }
      if (t > target || who === null) break;
      setClock(s, Math.max(s.gt, t));
      if (who === 'w') announce(s);
      else if (who === 'hx') hackExpire(s);
      else if (who === 'rl') relock(s);
      else if (who === 'ee') dnEerie(s);
      else if (who === 'cw') codeWarn(s);
      else if (who === 'ca') codeAlarm(s);
      else if (who === 'c') aiChat(s);
      else if (who === 'r') { s.replyAt = 0; const ais = alive(s).filter(a => !a.isP); if (ais.length) chat(s, pick(ais).name, pick(D.CHAT.reply)); }
      else aiAct(s, who);
      if (stopAfterEvent?.()) return;
    }
    if (!stopped(s)) setClock(s, Math.max(s.gt, target));
  }
  function battleWaitingOpponent(s) {
    const pd = s.pend;
    if (s.over || pd?.type !== 'enc' || pd.duel) return null;
    const opponent = s.st[pd.eid];
    return opponent?.alive && opponent.area === P(s).area && opponent.tagP && !rengo(s) ? opponent : null;
  }

  function tick(s, now) {
    now = now || Date.now();
    if (s.paused) { s.lastReal = now; return; }
    const dt = Math.max(0, now - s.lastReal); s.lastReal = now;
    const speed = s.speed, start = s.gt;
    const waiting = speed > BASE_SPEED ? battleWaitingOpponent(s) : null;
    const waitFinished = () => battleWaitingOpponent(s) !== waiting;
    advance(s, start + dt * speed, waiting ? waitFinished : undefined);
    if (waiting && waitFinished()) {
      s.speed = BASE_SPEED; // 切回新的 1x（t585u）
      if (!s.over) {
        plog(s, '戰鬥等待結束，時間速度切回 1×。', 'g');
        const remaining = Math.max(0, dt - (s.gt - start) / speed);
        if (remaining) advance(s, s.gt + remaining);
      }
      return;
    }
    const p = P(s), rest = p.rest;
    if (s.over || s.speed <= BASE_SPEED || !rest || rest.speedReset ||
        !['治療', '睡眠', '靜養'].includes(rest.type)) return;
    const gain = restGain(s, p);
    if (gain.el < MINREST) return;
    if (rest.type !== '睡眠' && p.hp + gain.hp < p.mhp) return;
    if (rest.type !== '治療' && p.sta + gain.sta < p.msta) return;
    rest.speedReset = true;
    s.speed = BASE_SPEED; // 切回新的 1x（t585u）
    plog(s, `${rest.type}已達可回復的上限，時間速度切回 1×。`, 'g');
  }

  // ---------- 玩家指令 ----------
  function ready(s) { const p = P(s); return p.alive && !s.over && !s.pend; }
  function begin(s) { group(s); }
  function endRestIfAny(s) { const p = P(s); if (p.rest) cmdRestReturn(s); }
  function bagOperation(a, b) {
    if (isAmmo(a) && isGun(b)) return '裝彈';
    if (b && a.n === b.n && a.k === b.k && a.e === b.e && ((!isWeapon(a) && !isArmor(a)) || a.n === '彈珠')) return '堆疊';
    return b ? '交換' : '移到';
  }

  const C = {
    move(s, dest) {
      if (!ready(s)) return; endRestIfAny(s); begin(s);
      const p = P(s); if (dest === p.area) return plog(s, '你已經在這裡了。');
      if (s.forb.includes(dest) || (dest === D.SCHOOL && !schoolOpen(s))) return plog(s, '那裡是禁止區域，不能進去！', 'r');
      moveTo(s, p, dest);
    },
    explore(s) { if (!ready(s)) return; endRestIfAny(s); begin(s); explore(s, P(s)); },
    use(s, idx, target) { if (!ready(s)) return; begin(s); useItem(s, P(s), idx, target); },
    brewAntidote(s, i) {
      if (!ready(s)) return;
      const p = P(s);
      if (!autoPoison(p)) return;
      begin(s);
      if (!antidoteWater(p.items[i])) return plog(s, '需要一份未受污染的水。', 'r');
      if (brewAntidote(p, i) < 0) return plog(s, '先空出一格，才能放入解毒劑。', 'r');
      plog(s, '使用一份水，製成了解毒劑。', 'g');
    },
    clubPoison(s, target) {
      if (!ready(s)) return;
      const p = P(s), item = p.items[target];
      if (!canClubPoison(p, item)) return;
      begin(s); applyFoodPoison(s, p, item);
    },
    combine(s, idxs) { if (!ready(s)) return; begin(s); combine(s, P(s), idxs); },
    organize(s, i, j) {
      if (!ready(s)) return;
      const p = P(s), a = p.items[i], b = p.items[j];
      begin(s);
      if (i === j || !a || (j !== 'weapon' && (!Number.isInteger(j) || j < 0 || j >= p.items.length))) {
        return plog(s, '請選兩個不同的欄位。');
      }
      if (j === 'weapon') {
        if (isAmmo(a)) reloadGun(s, p, i, p.w);
        return;
      }
      const operation = bagOperation(a, b);
      if (operation === '裝彈') return reloadGun(s, p, i, b);
      if (operation === '堆疊') {
        if (a.p && !b.p) {
          b.p = a.p;
          if (a.pb === undefined) delete b.pb;
          else b.pb = a.pb;
          if (a.poisonPower === undefined) delete b.poisonPower;
          else b.poisonPower = a.poisonPower;
        }
        b.d += a.d;
        delete b.poisonChecked;
        p.items[i] = null;
        return plog(s, `把 ${a.n} 整理在一起了。`);
      }
      p.items[i] = b;
      p.items[j] = a;
      plog(s, '整理好了物品的順序。');
    },
    drop(s, idx) { if (!ready(s)) return; begin(s); const p = P(s); const it = p.items[idx]; if (!it) return; p.items[idx] = null; s.ground[p.area].push(it); plog(s, `把 ${it.n} 丟在了 ${D.AREAS[p.area].n}。`); },
    unequipWeapon(s) { if (!ready(s)) return; begin(s); const p = P(s); if (!p.w) return; const f = freeSlot(p); if (f < 0) return plog(s, '物品欄滿了，無法卸下。'); p.items[f] = p.w; p.w = null; plog(s, '卸下了武器。'); },
    unequipArmor(s, slot = 'DB') {
      if (!ready(s)) return;
      begin(s);
      const p = P(s), item = p.eq[slot];
      if (!item) return;
      if (isCarryPack(item) && p.items.filter(Boolean).length >= BASE_BAG) {
        return plog(s, '卸下腰包後要留一格放腰包，請先騰出空間。', 'r');
      }
      const free = freeSlot(p);
      if (free < 0) return plog(s, '物品欄滿了，無法脫下。');
      p.items[free] = item;
      p.eq[slot] = null;
      if (isCarryPack(item)) resizeBag(s, p);
      plog(s, `卸下了 ${item.n}。`);
    },
    rest(s, type) {
      if (!ready(s)) return; begin(s); const p = P(s);
      if (type === '靜養' && p.area !== D.CLINIC) return plog(s, '只有在診療所才能靜養。');
      p.rest = { type, since: s.gt };
      plog(s, { 治療: '開始治療傷口……', 睡眠: '找了個角落躺下，開始睡覺……', 靜養: '在病床上躺下靜養……' }[type]);
    },
    hack(s) {
      if (!ready(s)) return; begin(s); const p = P(s);
      if (s.hackDone) return;
      if (!hasLaptop(p)) return plog(s, '沒有行動PC。（行動電話＋PowerBook 合成）', 'r');
      if (pcOf(p).d <= 0) return plog(s, '行動PC 沒電了。用「電池」或「雷達用電池」充電吧。', 'r');
      group(s); doHack(s, p);
    },
    restCheck(s) { const p = P(s); return restGain(s, p); },
    firstAid(s, part) {
      if (!ready(s)) return; endRestIfAny(s); begin(s); const p = P(s);
      if (!p.inj.includes(part)) return; if (p.sta < staminaCost(s, COST.aid, p)) return plog(s, `耐力不足（需要 ${staminaCost(s, COST.aid, p)}）。`, 'r');
      p.sta -= staminaCost(s, COST.aid, p); p.inj = p.inj.filter(x => x !== part); plog(s, `對${part}部做了應急措施。`, 'g');
    },
    policy(s, pol, bpol) { if (!ready(s)) return; begin(s); const p = P(s); p.pol = pol; p.bpol = bpol; plog(s, '行動方針已更新。'); },
    team(s, name, pw) {
      if (!ready(s)) return; begin(s); const p = P(s);
      if (!name || !pw) return plog(s, '隊伍名稱或密碼不能為空。', 'r');
      const rc = s.recruits.find(r => r.name === name && r.pw === pw && s.st[r.id].alive);
      p.team = name;
      if (rc) { plog(s, `加入了隊伍「${name}」！ 隊友：${s.st[rc.id].name}。隊友之間不會互相攻擊。`, 'g'); chat(s, s.st[rc.id].name, `歡迎加入「${name}」！`); }
      else plog(s, `建立了隊伍「${name}」。（目前只有你一個人）`);
    },
    leaveTeam(s) { if (!ready(s)) return; begin(s); P(s).team = null; plog(s, '離開了隊伍。'); },
    profile(s, phrase, motto, last) { begin(s); const p = P(s); if (phrase) p.phrase = phrase; if (motto) p.motto = motto; if (last) p.last = last; plog(s, '個人資料已更新。'); },
    buy(s, cat, i, qty, mode = 'bag') {
      if (!ready(s)) return; begin(s); const p = P(s);
      if (!shopOpen(s, p.area)) return plog(s, '這裡沒有福利社。');
      const stock = D.SHOP[cat]?.items[i];
      if (!stock) return;
      const [n, price, wv] = stock; if ((wv || 0) > s.wave) return plog(s, `${n} 要第 ${wv} 次禁區公告後才上架。`, 'r');
      qty = Math.max(1, Math.floor(qty || 1));
      if (p.money < price) return plog(s, '錢不夠……', 'r');
      if (mode === 'equip' || mode === 'use') {
        const it = mkItem(n);
        if (!it) return plog(s, '這件商品只能先收入所持品。', 'r');
        if (isFood(it) && !shopKeepsPoison(it.n)) { delete it.p; delete it.pb; delete it.poisonPower; delete it.poisonChecked; }
        if (mode === 'equip') {
          const plan = directEquipPlan(p, it);
          if (!plan || plan.blocked) return plog(s, '現在無法直接裝備這件商品。', 'r');
          p.money -= price;
          return plog(s, `花了 ${price} 圓。${equipFound(s, p, it, plan)}`, 'g');
        }
        const spent = shopUseCount(p, it);
        if (!spent) return plog(s, '目前沒有可使用這件商品的對象。', 'r');
        const slot = it.d > spent ? shopSlot(p, it) : -1;
        if (it.d > spent && slot < 0) return plog(s, '所持品沒有空間放剩餘的用量。', 'r');
        p.money -= price;
        plog(s, `花了 ${price} 圓，立即使用 ${it.n}。`, 'g');
        useItem(s, p, null, undefined, it);
        if (it.d > 0) storePurchase(p, it, slot);
        return;
      }
      if (n === '扭蛋') { const f = freeSlot(p); if (f < 0) return plog(s, '物品欄已經滿了。', 'r'); const it = mkItem(pick(D.RAND_LO)); p.money -= price; p.items[f] = it; return plog(s, `花了 ${price} 圓，買到 ${it.n}。`, 'g'); }
      const r = shopBuy(p, n, price, qty);
      if (!r) return plog(s, '物品欄已經滿了。', 'r');
      plog(s, `花了 ${price * r} 圓，買到 ${n}${r > 1 ? ` ×${r}` : ''}。${r < qty ? '（錢或物品欄不夠，只買到這些）' : ''}`, 'g');
    },
    checkPoison(s) {
      if (!ready(s)) return; begin(s); const p = P(s);
      if (!canCheckPoison(p)) return; if (p.sta < staminaCost(s, COST.poisonCheck, p)) return plog(s, '耐力不足。', 'r');
      p.sta -= staminaCost(s, COST.poisonCheck, p);
      const bad = [];
      let checked = 0;
      p.items.forEach((item, index) => {
        const result = poisonInspect(item);
        if (!result) return;
        if (result === 'uncheckable') {
          item.poisonChecked = 'uncheckable';
          return;
        }
        item.poisonChecked = result === 'poison';
        checked++;
        if (item.poisonChecked) bad.push(`第 ${index + 1} 格：${item.n}`);
      });
      plog(s, bad.length ? `聞起來不對勁的：${bad.join('、')}。` :
        checked ? '這次檢查的食物看起來都沒有問題。' : '背包裡沒有可檢查的食物。', bad.length ? 'r' : 'g');
    },
    chat(s, text) { if (!text) return; chat(s, P(s).name, text.slice(0, 60), true); if (R() < 0.5) s.replyAt = s.gt + ri(20, 120) * 1000; },
    duelTurn,
    attack(s, msg) {
      if (s.pend?.duel) return duelTurn(s, 'attack');
      const p = P(s); if (!p.alive || !s.pend || s.pend.type !== 'enc') return;
      const e = s.st[s.pend.eid];
      if (!e.alive || e.area !== p.area) { s.pend = { type: 'res', eid: e.id, lines: [{ x: '對方已經不在這裡了……' }] }; return; }
      if (p.sta < staminaCost(s, COST.attack, p)) { s.pend = { type: 'res', eid: e.id, lines: [{ x: '耐力不足，舉不起武器……只好悄悄離開。', c: 'r' }] }; return; }
      if (e.tagP && !rengo(s)) { s.pend = { type: 'res', eid: e.id, lines: [{ x: `剛剛才跟 ${e.name} 交手過。對方下一步行動之前，無法再攻擊。（連鬥模式除外）`, c: 'y' }] }; return; }
      if (e.fakeJinfa) e.hostile = true;
      s.pend = null; fight(s, p, e, { msg });
    },
    writeName(s) { lightWrite(s, P(s)); }, // 夜神月（與測試角色）：在戰鬥畫面寫下對手的名字
    directKill(s) { instaKill(s, P(s), 'direct'); }, // 直死之眼（志貴＝砍、兩儀＝刺；測試角色新都先生輪流）
    flee(s) { if (!s.pend) return; s.pend = null; begin(s); plog(s, '悄悄地離開了。'); },
    // 發現物品：'take' 拾取／'leave' 放棄／'swap:i' 丟掉背包第 i 格換這個（丟掉的留在原地）
    pick(s, choice) {
      const p = P(s), pd = s.pend; if (!p.alive || !pd || pd.type !== 'item') return;
      const it = pd.it, gr = s.ground[p.area]; begin(s);
      if (choice === 'equip') {
        const plan = directEquipPlan(p, it);
        if (!plan) return;
        if (plan.blocked) return plog(s, `換下腰包後只剩 ${BASE_BAG} 格，請先騰出空間。`, 'r');
        s.pend = null;
        return plog(s, equipFound(s, p, it, plan), 'g');
      }
      if (choice === 'use') {
        if (!canUseFound(it)) return;
        useItem(s, p, null, undefined, it);
        if (it.d === 0 || !p.alive) {
          if (it.d > 0) gr.push(it);
          s.pend = null;
        }
        return;
      }
      if (choice === 'take') {
        if (stow(p, it) < 0) { pd.full = true; return; } // 背包滿了 → 換成「丟掉哪個？」
        s.pend = null; plog(s, `獲得了 ${it.n}。${pd.note || ''}`, 'g'); if (isCode(it)) plog(s, story('unlock.pickup.player'), 'g'); return;
      }
      if (typeof choice === 'string' && choice.startsWith('swap:')) {
        const i = +choice.slice(5), old = p.items[i]; if (!old) return;
        p.items[i] = it; gr.push(old); s.pend = null; plog(s, `${it.n} 撿拾，${old.n} 棄置。`, 'g'); return;
      }
      gr.push(it); s.pend = null; plog(s, `放棄撿拾 ${it.n}。（留在原地）`);
    },
    eatLoot(s, src) {
      const p = P(s), pd = s.pend;
      if (!p.alive || !['loot', 'corpse'].includes(pd?.type)) return;
      const corpse = s.st[pd.eid];
      if (!corpse || corpse.alive || corpse.area !== p.area) return;
      const found = lootOptions(corpse).find(o => o.src === src);
      if (!found || !isFood(found.it) || !canUseFound(found.it)) return;
      delete pd.swapFor;
      delete pd.warn;
      begin(s);
      const line = `直接食用了 ${corpse.name} 身上的 ${found.it.n}。`;
      plog(s, line);
      pd.lines.push({ x: line });
      const hpBefore = p.hp, staBefore = p.sta;
      eat(s, p, null, undefined, found.it);
      if (found.it.d <= 0) takeFrom(corpse, src);
      if (p.alive) {
        pd.lastMeal = { name: found.it.n, hp: p.hp - hpBefore, sta: p.sta - staBefore };
      } else s.pend = null;
    },
    // 毒見屍體：花一次驗毒的耐力，一口氣查完屍體身上所有食物（只有能驗毒的人才行）
    checkLootPoison(s) {
      const p = P(s), pd = s.pend;
      if (!p.alive || !['loot', 'corpse'].includes(pd?.type)) return;
      const v = s.st[pd.eid];
      if (!v || v.alive || v.area !== p.area || !canCheckPoison(p)) return;
      delete pd.swapFor; delete pd.warn;
      const foods = v.items.filter(isFood);
      if (!foods.length) { pd.warn = '身上沒有可以檢查的食物。'; return; }
      if (foods.every(it => it.poisonChecked !== undefined)) { pd.warn = '已經毒見過了。'; return; }
      const cost = staminaCost(s, COST.poisonCheck, p);
      if (p.sta < cost) { pd.warn = '耐力不足。'; return; }
      begin(s); p.sta -= cost;
      const bad = [], safe = [], unknown = [];
      for (const it of foods) {
        const r = poisonInspect(it);
        if (r === 'uncheckable') { it.poisonChecked = 'uncheckable'; unknown.push(it.n); continue; }
        it.poisonChecked = r === 'poison';
        (it.poisonChecked ? bad : safe).push(it.n);
      }
      const parts = [];
      if (bad.length) parts.push(`聞起來不對勁的：${bad.join('、')}。`);
      if (safe.length) parts.push(`看起來沒有問題的：${safe.join('、')}。`);
      if (unknown.length) parts.push(`無法驗：${unknown.join('、')}。`);
      const line = `毒見了 ${v.name} 身上的食物。${parts.join('')}`;
      plog(s, line, bad.length ? 'r' : 'g'); pd.lines.push({ x: line, c: bad.length ? 'r' : 'g' });
    },
    // 屍體：一次拿一樣，可以一直拿到選「離開」（src＝null）；背包滿了先選要丟哪一格（swapIdx），或放棄這一樣（swapIdx＝-1）
    loot(s, src, swapIdx, equip = false) {
      const p = P(s); const pd = s.pend; if (!p.alive || !pd || (pd.type !== 'loot' && pd.type !== 'corpse')) return;
      const v = s.st[pd.eid];
      const say = (x, c) => { pd.lines.push({ x, c }); begin(s); plog(s, x, c); };
      if (src === null || src === undefined) { s.pend = null; begin(s); plog(s, `離開了 ${v.name} 的屍體。`); return; }
      delete pd.warn;
      if (swapIdx === -1) { delete pd.swapFor; return; }
      const o = lootOptions(v).find(x => x.src === src); if (!o) { delete pd.swapFor; pd.warn = '那樣東西已經不在了。'; return; }
      if (equip) {
        const plan = directEquipPlan(p, o.it);
        if (!plan) return;
        if (plan.blocked) return say(`換下腰包後只剩 ${BASE_BAG} 格，請先騰出空間。`, 'r');
        const item = takeFrom(v, src);
        delete pd.swapFor;
        say(equipFound(s, p, item, plan), 'g');
        if (!lootOptions(v).length) s.pend = null;
        return;
      }
      if (swapIdx === undefined && stackSlot(p, o.it) < 0 && freeSlot(p) < 0) { pd.swapFor = src; return; } // 背包滿 → 丟掉哪個？
      let dropped = null;
      if (swapIdx !== undefined && swapIdx >= 0) { dropped = p.items[swapIdx]; if (!dropped) return; p.items[swapIdx] = null; s.ground[p.area].push(dropped); }
      const it = takeFrom(v, src); stow(p, it); delete pd.swapFor;
      say(dropped ? `從 ${v.name} 身上奪走了 ${it.n}，${dropped.n} 棄置。` : `從 ${v.name} 身上奪走了 ${it.n}。`, 'g');
      if (isCode(it)) say(story('unlock.pickup.player'), 'g');
      if (!lootOptions(v).length) { s.pend = null; plog(s, `${v.name} 身上已經沒有東西了。`); }
    },
    closePend(s) { if (s.pend && s.pend.type === 'item') return C.pick(s, 'leave'); s.pend = null; }
  };
  function cmdRestReturn(s) {
    const p = P(s); if (!p.rest) return;
    const type = p.rest.type; const g = applyRest(s, p, true); begin(s);
    if (g.el < MINREST) plog(s, `${type}中……太快起來了，完全沒有效果。（至少要 ${MINREST * CLOCK_K} 分鐘）`, 'r');
    else plog(s, `${type}中……${type !== '睡眠' ? `已回復 ${g.hp} 點體力。` : ''}${type !== '治療' ? `已回復 ${g.sta} 點耐力。` : ''}`, 'g');
  }
  C.restReturn = cmdRestReturn;

  function migrateItems(s) {
    if (s.fest) {
      if (s.fest.until > s.gt && !s.fastPlay) s.fastPlay = { from: s.gt, until: s.fest.until };
      delete s.fest;
    }
    if (s.deathNotesFound === undefined) {
      s.deathNotesFound = 0;
      const teacher = s.hack && !s.hack.over && s.st.find(a => a.npc && a.alive && a.pers === 'teacher');
      if (teacher && !teacher.items.some(it => it?.n === '■軍用雷達■')) {
        const slot = freeSlot(teacher);
        if (slot >= 0) teacher.items[slot] = mkItem('■軍用雷達■');
      }
    }
    const migrate = it => {
      if (!it) return;
      if (it.k === 'Y' && ['輕油', '汽油', '肥料'].includes(it.n)) Object.assign(it, { k: D.ITEMS[it.n].k, e: D.ITEMS[it.n].e });
      if (it.n === '■軍用雷達■') it.d = -1;
      if (it.n === '大天使的氣息') it.e = D.ITEMS[it.n].e;
      if (isUncheckableFood(it)) delete it.poisonChecked;
    };
    for (const a of s.st) {
      a.items.forEach(migrate);
      a.luck = savedLuck(a);
      if (!a.npc || !NPC_SPEC[a.pers]) continue;
      const spec = NPC_SPEC[a.pers];
      for (const [slot, item] of Object.entries(a.eq)) {
        const name = slot === 'DO' ? spec.cert : spec.eq[slot]?.[0];
        if (item?.n === name && item?.d === 100) item.d = spec.armorDurability;
      }
    }
    for (const items of s.ground) items.forEach(migrate);
    migrate(s.pend?.it);
  }
  G.BR = {
    migrateItems,
    setPace: (v, d) => { PACE = v; if (d) DMG_PACE = d; },
    setTune: o => { if (o.PACE) PACE = o.PACE; if (o.BOW_ATT !== undefined) BOW_ATT = o.BOW_ATT; if (o.DMG_PACE) DMG_PACE = o.DMG_PACE; if (o.LATE_AGG) LATE_AGG = o.LATE_AGG; if (o.END_AGG) END_AGG = o.END_AGG; if (o.LATE_EX) LATE_EX = o.LATE_EX; if (o.LATE_INT) LATE_INT = o.LATE_INT; if (o.FIND_LATE) FIND_LATE = o.FIND_LATE; if (o.FIND_END) FIND_END = o.FIND_END; }, checkEnd, HACK_WINDOW, HACK_TIME, doHack, findChance, chkpnt, chkpnt2, NPC_SPEC, hackChance, hasLaptop, hackActive, D, MIN, WAVE, COST, MINREST, DIFF, newGame, advance, tick, C, clock, hm, full, alive, inArea, nextExp, safeAreas, nextWaveAreas,
    waveTime, lootOptions, wname, wkind, ATKNAME, KILLV, restGain, restRate, P, isFood, isPoisonTool, isLethalFood, isUncheckableFood, shopKeepsPoison, _triggerHack: triggerHack, _useDeathNote: useDeathNote, _lightWrite: lightWrite, _instaKill: instaKill, _encounter: encounter, coupCause, coupJoke, lightPraise, _presidentRumor: presidentRumor, itemNote, DIRECT_CHARS, DIRECT_KNIFE, isGun, isBow, isAmmo, ammoOf, profOf, BOW_BREAK, LIGHT_NOTE, canWriteName, canDirectKill, _dnRoll: dnRoll, CLOCK_K, HOUR_FAIL_MINUTES, hourWindow, skyBand, areaDesc, SKY_BANDS, passiveRegen, REGEN_STA, REGEN_HP, REST_STA, REST_HP, FAST_REST_MULT, isPoisonableFood, poisonInspect, DIG_POOL, hasBRMap, isNoteArea, noteHintText, _randomPoolItem: randomPoolItem, isWeapon, isArmor, directEquipPlan, canUseFound, power, freeSlot,
    schoolOpen, story, CODE_NAME, CODE_ALARM_MIN, CODE_WARN_MIN, clockCn, _presidentFalls: presidentFalls, _onTeacherDown: onTeacherDown, maybeSpawnFake, _die: die, _useItem: useItem, isCode,
    SPEED_LABELS, SPECTATE_SPEED_LABELS, SPECTATE_START_LABEL, BASE_SPEED, speedLabel, speedFromLabel, setRng: f => { R = f; }, winnerRecord, _mkItem: mkItem, _pickupNew: pickupNew, SEAT, seatCls, seatNo, fastPlayOn, setFastPlay, FAST_PLAY_MINUTES, staminaCost, moveCostRange, bagOperation, duelItems, shopUseCount, battleWaitingOpponent, rengo, RENGO_AT, mulberry, _fight: fight, _strike: strike, _wantAttack: wantAttack, _aiRengo: aiRengo, _aiShop: aiShop, _aiExplore: aiExplore, _proactiveExplore: proactiveExplore, shopOpen, canCheckPoison, autoPoison, visiblePoison, canClubPoison, antidoteWater, wkind, isRanged, pcOf
  };
  if (typeof module !== 'undefined') module.exports = G.BR;
})(typeof window !== 'undefined' ? window : globalThis);
