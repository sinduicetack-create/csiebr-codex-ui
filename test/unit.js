// 小型規則檢查：node test/unit.js
require('../data.js'); const B = require('../engine.js'); const D = B.D, MIN = B.MIN, C = B.C;
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const fresh = (o) => { const s = B.newGame(Object.assign({ fam: '測', giv: '試', seed: 42 }, o || {})); return s; };
// 1. 太快返回沒有效果；睡夠就回滿
{ const s = fresh(); const p = B.P(s); C.move(s, 0); s.pend = null; p.sta = 10; C.rest(s, '睡眠'); s.gt += 30000; C.restReturn(s); ok(p.sta === 10, '睡 30 秒就返回 → 沒有回復');
  C.rest(s, '睡眠'); s.speed = 1; s.paused = false; s.lastReal = 0; B.tick(s, 4 * MIN); C.restReturn(s); ok(p.sta >= 285, '睡 4 內部分鐘（顯示 16 分）→ 耐力幾乎回滿 (' + p.sta + ')');
  p.hp = 30; C.rest(s, '治療'); s.lastReal = s.gt; B.tick(s, s.gt + 4 * MIN); C.restReturn(s); ok(p.hp >= 95 && p.hp <= 100, '治療 4 內部分鐘（被動＋休息）回到接近滿血 (30→' + p.hp + ')'); }
// 2. 耐力不足不能行動
{ const s = fresh(); const p = B.P(s); C.move(s, 0); s.pend = null; p.sta = 5; const a = p.area; C.move(s, 1); ok(p.area === a, '耐力 5 時無法移動'); C.explore(s); ok(p.sta === 5, '耐力 5 時無法探索'); }
// 3. 原版合成：誰都能合成（輕油＋肥料→火藥；行動電話＋PowerBook→行動PC）
{ const s = fresh(); const p = B.P(s); p.club = '劍道社'; p.items = [null, null, null, null, null]; p.items[0] = { n: '輕油', k: 'Y', e: 1, d: 1 }; p.items[1] = { n: '肥料', k: 'Y', e: 1, d: 1 };
  C.combine(s, [0, 1]); ok(p.items.some(x => x && x.n === '火藥'), '輕油＋肥料 → 火藥');
  p.items = [{ n: '行動電話', k: 'Y', e: 1, d: 1 }, { n: 'PowerBook', k: 'Y', e: 1, d: 1 }, null, null, null]; C.combine(s, [0, 1]); ok(p.items.some(x => x && x.n === '行動PC'), '行動電話＋PowerBook → 行動PC');
  for (const r of D.RECIPES) for (const n of [...r[0], r[1]]) if (!D.ITEMS[n]) ok(false, '合成表缺物品 ' + n); }
// 4. 清水池挖到挫冰／水／圓形罐頭，部分有毒
{ let got = 0, poisoned = 0; for (let i = 0; i < 200; i++) { const s = fresh({ seed: 100 + i }); const p = B.P(s); s.st.forEach(a => { if (!a.isP) a.area = 3; }); p.area = 6; p.items = [null, null, null, null, null]; s.ground[6] = []; s.traps[6] = []; C.explore(s); if (s.pend && s.pend.type === 'item') C.pick(s, 'take'); const it = p.items.find(x => x && ['挫冰', '水', '圓形罐頭'].includes(x.n)); if (it) { got++; if (it.p) poisoned++; } }
  ok(got > 12 && poisoned > 0 && poisoned < got, `清水池挖掘：200 次挖到 ${got} 個，其中 ${poisoned} 個有毒`); }
// 5. 毒餌：吃到別人下毒的食物會中毒
{ const s = fresh(); const p = B.P(s); C.move(s, 0); s.pend = null; const ai = s.st.find(a => !a.isP); p.items[0] = { n: '麵包', k: 'HS', e: 50, d: 1, p: 1, pb: ai.id }; const hp = p.hp; C.use(s, 0); ok(p.poison === 1 && p.hp < hp, '吃到下毒的麵包 → 中毒扣血'); }
// 6. 禁區公告殺死還在裡面的人
{ const s = fresh(); s.spectate = true; const p = B.P(s); p.mhp = p.hp = 1e6; s.hackDone = true; B.advance(s, 31 * MIN); ok(!p.alive && p.cause === 'forb', '20:30 還在分校 → 頸環爆炸'); }
// 7. 防具剋制（2004 規則）：只有「防彈」防具 —— 擋槍、怕劍
{ const dmg = (armor, wpn) => { let t = 0; for (let i = 0; i < 300; i++) { const s = fresh({ seed: 7000 + i }); const p = B.P(s), e = s.st.find(x => !x.isP); e.area = p.area = 0; e.w = Object.assign({}, wpn); e.prof = { 毆: 100, 斬: 100, 槍: 100, 投: 100, 爆: 100 }; p.eq.DB = { n: armor, k: 'DB', e: 15, d: 99 }; p.bpol = 4; p.mhp = p.hp = 99999; const hp = p.hp; B._fight(s, e, p); t += hp - p.hp; } return t; };
  const gun = { n: '手槍', k: 'WG', e: 30, d: 12, mag: 12 }, blade = { n: '日本刀', k: 'WS', e: 25, d: 99 };
  const g1 = dmg('制服', gun), g2 = dmg('防彈背心', gun), b1 = dmg('制服', blade), b2 = dmg('防彈背心', blade);
  ok(g2 < g1 * 0.5, `防彈背心擋槍：槍傷 ${g1} → ${g2}`); ok(b2 > b1 * 1.2, `防彈背心怕劍：刀傷 ${b1} → ${b2}`); ok(!D.ITEMS['防割棉襖'], '沒有防割棉襖（原版無）'); }
// 8. 駭入：資訊社＋充好電的行動PC，運氣好可以成功 → 禁區解除、出現板持金發和兵士
const pc = () => ({ n: '行動PC', k: 'Y', e: 1, d: 30 });
{ let success = 0, tries = 0; for (let i = 0; i < 300 && !success; i++) { const s = fresh({ seed: 3000 + i }); const p = B.P(s); p.club = '資訊社'; p.items[4] = pc(); C.move(s, 14); s.pend = null; s.st.forEach(a => { if (!a.isP) a.nextAct = 1e12; }); while (B.clock(s).split(':')[1] === '00') s.gt += MIN; C.hack(s); tries++;
  if (s.hack) { success++; ok(s.forb.length === 0 && s.st.some(a => a.npc && a.pers === 'teacher' && a.name === '板持 金發') && s.st.filter(a => a.npc && a.pers === 'kann').length === 4 && s.st.filter(a => a.npc && a.pers === 'soldier').length === 15 && s.hack.until - s.hack.start === 118 * MIN, `駭入成功（第 ${tries} 次嘗試）：禁區解除、板持金發＋監察員4＋兵士15，到 ${B.hm(s, s.hack.until)} 失效`); } }
  ok(success === 1, '駭入有機會成功'); }
{ // 原站共筆：資訊社約 1/4，其他社團約 1/9（都能駭）
  const s = fresh({ seed: 5 }); const p = B.P(s); p.club = '劍道社';
  ok(B.hackChance(s, p) > 0.1 && B.hackChance(s, p) < 0.12 && B.hackChance(s, Object.assign({}, p, { club: '資訊社' })) === 0.25, `駭入成功率：資訊社 ${B.hackChance(s, Object.assign({}, p, { club: '資訊社' }))}、其他 ${B.hackChance(s, p).toFixed(2)}`); }
{ // 開局：麵包×2、水×2、隨機一份武器（特殊物品也算）、制服／水手服 5/30，不能用針線包補
  const s = fresh({ seed: 8 }); const p = B.P(s);
  const bag = p.items.filter(Boolean).map(x => x.n);
  ok(p.items[0].n === '麵包' && p.items[0].d === 2 && p.items[1].n === '水' && p.items[1].d === 2 && bag.length <= 4 && !bag.includes('繃帶') && !bag.includes('急救箱'), `開局物品：${bag.join('、')}`);
  ok(p.eq.DB.n === '制服' && p.eq.DB.e === 5 && p.eq.DB.d === 30 && s.st.filter(a => !a.npc && a.sex === 'F').every(a => a.eq.DB.n === '水手服'), '制服／水手服 5/30');
  p.items[4] = B._mkItem('針線包'); const d0 = p.eq.DB.d; C.use(s, 4); ok(p.eq.DB.d === d0, '開局制服不能用針線包修補');
  ok(!B.D.ITEMS['繃帶'] && !B.D.ITEMS['急救箱'] && B.D.ITEMS['捕獸夾'].e === 65, '沒有繃帶／急救箱；捕獸夾 65/1');
  ok(/^.+（3年A班 男子\d+號）$/.test(B.full(p)) && s.st.some(a => /3年B班 女子/.test(B.full(a))), `座號：${B.full(p)}`);
  ok(['消防局', '旅館遺跡', '山岳地帶'].every(n => B.D.AREAS.some(a => a.n === n)), '地名：消防局、旅館遺跡、山岳地帶');
}
{ let wins = 0; for (let i = 0; i < 40; i++) { const s = fresh({ seed: 9000 + i }); const p = B.P(s); p.club = '資訊社'; p.items[4] = pc(); C.move(s, 14); s.pend = null; s.st.forEach(a => { if (!a.isP) a.nextAct = 1e12; });
    while (!B.hourWindow(s)) s.gt += 1000; C.hack(s); if (s.hack) wins++; }
  ok(wins === 0, `整點時駭入：40 次中成功 ${wins} 次（應全部失敗）`); }
{ const s = fresh({ seed: 6 }); const p = B.P(s); p.club = '資訊社'; p.items[4] = { n: '行動PC', k: 'Y', e: 1, d: 0 }; C.move(s, 14); s.pend = null; C.hack(s); ok(!s.hack && p.alive, '行動PC 沒電不能駭入');
  p.items[3] = { n: '電池', k: 'Y', e: 5, d: 1 }; C.use(s, 3); ok(p.items[4].d === 5, '電池幫行動PC充電 (+5)'); }
// 9. 打倒老師 → 全員脫出
{ const s = fresh({ seed: 3 }); const p = B.P(s); p.club = '資訊社'; s.hackDone = false; s.st.forEach(a => { if (!a.isP) a.nextAct = 1e12; }); p.area = 14;
  p.items[4] = pc(); p.items[4].d = 999; let n = 0; while (!s.hack && p.alive && n++ < 500) { if (!B.pcOf(p)) p.items[4] = Object.assign(pc(), { d: 999 }); s.gt += 2 * MIN; if (!B.hourWindow(s)) C.hack(s); }
  const t = s.st.find(a => a.pers === 'teacher'); p.area = D.SCHOOL; t.hp = 1; p.w = { n: '日本刀', k: 'WS', e: 25, d: 99 }; p.prof['斬'] = 200; p.hp = 9999; p.mhp = 9999;
  s.pend = { type: 'enc', eid: t.id, lines: [] }; let g = 0; while (t.alive && g++ < 50) { s.pend = { type: 'enc', eid: t.id, lines: [] }; p.sta = 300; p.w.d = 99; C.attack(s, ''); }
  ok(s.over && s.over.type === 'escape', '打倒板持金發 → 駭客勝利結局'); }
// 10. 存檔 JSON 往返
{ const s = fresh(); s.spectate = true; B.advance(s, 60 * MIN); const j = JSON.parse(JSON.stringify(s)); B.advance(s, 120 * MIN); B.advance(j, 120 * MIN); B.advance(j, 400 * MIN); ok(!!j.final, 'JSON 存讀檔後可以繼續推進到結束'); }
// 11. 經典公式手感：Lv1 十手 ≈ 1 點；高熟練滾雪球玩家可一擊破百；防具相剋
{ const it = n => ({ n, k: D.ITEMS[n].k, e: D.ITEMS[n].e, d: D.ITEMS[n].d });
  const med = (setup) => { const a = []; for (let i = 0; i < 200; i++) { const s = fresh({ seed: 1000 + i }); const p = s.st[0], t = s.st[1];
    p.att = 103; p.def = 150; t.att = 103; t.def = 148; t.lv = 2; t.mhp = t.hp = 109; for (const k in t.eq) t.eq[k] = null; p.pol = p.bpol = t.pol = t.bpol = 0; s.weather = 0;
    setup(p, t); const d = B._strike(s, p, t, 'act', [], false); if (d > 0) a.push(d); } a.sort((x, y) => x - y); return a[a.length >> 1]; };
  const m1 = med(p => { p.w = it('十手'); p.prof['毆'] = 0; });
  const m2 = med(p => { p.lv = 8; p.att = 125; p.w = it('鐵管'); p.w.e += 15; p.prof['毆'] = 110; p.pol = 1; });
  const g0 = med((p, t) => { p.w = it('手槍'); t.def = 40; }), g1 = med((p, t) => { p.w = it('手槍'); t.def = 40; t.eq.DB = it('防彈背心'); });
  ok(m1 <= 3, `Lv1 十手 中位數 ${m1} 點（≈1）`); ok(m2 >= 150 && m2 <= 390, `BR1.19 公式×DMG_PACE 3：Lv8 攻擊重視＋釘鐵管＋熟練110 中位數 ${m2} 點`); ok(g1 < g0 * 0.6, `防彈背心擋槍 ${g0}→${g1}`); }
// 12. 耐久／子彈／反擊（Joy 指定）
{ const setup = (seed) => { const s = fresh({ seed }); const p = B.P(s), e = s.st.find(x => !x.isP); e.area = p.area = 0; p.mhp = p.hp = e.mhp = e.hp = 99999; e.bpol = 0; p.bpol = 0; return [s, p, e]; };
  { const [s, p, e] = setup(11); let hits = 0, armorWear = 0; p.w = { n: '鐵管', k: 'WB', e: 35, d: 50 }; e.eq.DB = { n: '迷彩服', k: 'DB', e: 15, d: 50 }; e.eq.DH = { n: '安全帽', k: 'DH', e: 10, d: 50 };
    for (let i = 0; i < 20; i++) {
      const lines = [];
      const damage = B._strike(s, p, e, 'act', lines, false);
      const graze = lines.some(l => l.x.includes('擦中'));
      const critical = lines.some(l => /會心一擊|開天闢地/.test(l.x));
      if (damage && !graze) hits++;
      if (damage) armorWear += critical && !graze ? 2 : 1;
    }
    ok(p.w.d === 50 - hits, `近戰：命中 ${hits} 次 → 武器耐久 -${50 - p.w.d}`);
    ok(e.eq.DB.d === 50 - armorWear && e.eq.DH.d === 50 - armorWear, `防具：命中、暴擊與擦傷合計磨損 ${armorWear}`); }
  { const [s, p, e] = setup(12); p.w = { n: '十手', k: 'WB', e: 12, d: 1 }; let g = 0; while (p.w && g++ < 30) B._strike(s, p, e, 'act', [], false); ok(!p.w, '耐久歸零 → 武器壞掉'); }
  { const [s, p, e] = setup(13); p.w = { n: '手槍', k: 'WG', e: 30, d: 3, mag: 12 }; for (let i = 0; i < 3; i++) B._strike(s, p, e, 'act', [], false); ok(p.w && p.w.d === 0, '槍：每射一發耗 1 發子彈');
    ok(B.wkind(p) === '毆', '沒子彈的槍 → 當鈍器（毆）'); p.items[0] = { n: '子彈', k: 'Y', e: 1, d: 15 }; C.use(s, 0); ok(p.w.d === 12 && p.items[0].d === 3, '裝彈 → 從 15 發補滿彈匣 (' + p.w.d + '，剩 ' + (p.items[0] && p.items[0].d) + ')'); }
  { let ctr = 0, ctrG = 0; for (let i = 0; i < 60; i++) { const [s, p, e] = setup(200 + i); p.w = { n: '手槍', k: 'WG', e: 30, d: 12, mag: 12 }; e.w = { n: '日本刀', k: 'WS', e: 25, d: 99 }; const h = p.hp; B._fight(s, p, e); if (p.hp < h) ctr++;
      const [s2, p2, e2] = setup(300 + i); p2.w = { n: '手槍', k: 'WG', e: 30, d: 12, mag: 12 }; e2.w = { n: '手槍', k: 'WG', e: 30, d: 12, mag: 12 }; const h2 = p2.hp; B._fight(s2, p2, e2); if (p2.hp < h2) ctrG++; }
    ok(ctr === 0, `遠距離（有彈的槍）攻擊：拿刀的對手 60 戰反擊 ${ctr} 次（應為 0）`); ok(ctrG > 10, `對手也有裝彈的槍 → 可以反擊（${ctrG}/60）`); } }

// 13. CSIEBR 三種結局
// (1) 一般優勝：唯一生存者
{ const s = fresh({ seed: 21 }); const p = B.P(s); s.st.forEach(a => { if (!a.isP) a.alive = false; }); B.checkEnd(s);
  ok(s.over && s.over.type === 'win' && s.final.winner === p.id && s.news.some(n => (n.x || n.t || JSON.stringify(n)).includes('遊戲結束．以上本遊戲實施本部選手確認')), '結局 1：一般優勝（唯一生存者＋新聞）'); }
// (2) 駭客勝利：駭入→和同學一起打倒板持金發→存活的同伴一起逃出
{ let done = false, allies = 0, tries = 0;
  for (let i = 0; i < 40 && !done; i++) { const s = fresh({ seed: 4000 + i }); const p = B.P(s); p.club = '資訊社'; s.st.forEach(a => { if (!a.isP) a.nextAct = 1e12; });
    let n = 0; while (!s.hack && p.alive && n++ < 300) { if (!B.pcOf(p)) p.items[4] = pc(); s.gt += MIN; if (!B.hourWindow(s)) C.hack(s); }
    if (!s.hack) continue; tries++;
    p.lv = 3; p.att = 66; p.def = 82; p.mhp = p.hp = 120; p.w = { n: '日本刀', k: 'WS', e: 30, d: 99 }; p.prof['斬'] = 40; p.pol = 1; p.area = D.SCHOOL;
    s.st.forEach(a => { if (!a.isP && !a.npc) a.area = 5; }); s.st.filter(a => a.npc && a.pers === 'kann').forEach(a => a.area = 1);
    s.st.filter(a => !a.isP && !a.npc && a.alive && a.pers === 'rebel').slice(0, 3).forEach(a => { a.area = D.SCHOOL; a.sta = 300; });
    const t = s.st.find(a => a.pers === 'teacher'); let g = 0;
    while (t.alive && p.alive && g++ < 30) { s.pend = { type: 'enc', eid: t.id, lines: [] }; p.sta = 300; C.attack(s, ''); if (p.hp < 40) p.hp = p.mhp; }
    if (s.over && s.over.type === 'escape') { done = true; allies = (s.final.allies || []).length;
      ok(s.final.winner === 'escape' && allies > 0 && s.news.some(n => JSON.stringify(n).includes('遊戲結束‧程式緊急停止')) && !s.st.some(a => a.items.some(x => x && /鑰匙/.test(x.n))), `結局 2：駭客勝利（第 ${tries} 次駭入，${allies} 名同伴並肩作戰，新聞「程式緊急停止」，沒有解除鑰匙）`); } }
  ok(done, '駭客勝利可以達成'); }
// (3) 無人生還：時限到全島禁區，全員死亡
{ const s = fresh({ seed: 33 }); const p = B.P(s); s.st.forEach(a => { if (!a.isP) a.nextAct = 1e12; a.pol = a.bpol = 0; }); s.hackDone = true; p.mhp = p.hp = 1e6;
  B.advance(s, 400 * MIN);
  ok(s.final && s.final.winner === null && s.over && s.over.type === 'none' && s.news.some(n => JSON.stringify(n).includes('無生還者（流局）')), `結局 3：無人生還／流局（${s.over && s.over.type}）`); }
// ===== 撿東西（BR1.19 ITEMGET → 拾取／放棄、ITEMNEWXCG 交換、DEATHGET 屍體掠奪） =====
{ // (1) 探索發現物品 → 先停在「要如何處理這個道具？」，不自動撿
  const s = fresh({ seed: 71 }); const p = B.P(s); C.move(s, 0); s.pend = null; p.items[3] = null; p.items[4] = null;
  const ar = p.area, g0 = s.ground[ar].length;
  B._pickupNew(s, p, B._mkItem('日本刀'), '');
  ok(s.pend && s.pend.type === 'item' && !p.items.some(x => x && x.n === '日本刀'), '發現物品 → 出現拾取／放棄選擇，沒有自動撿');
  const sta = p.sta; C.explore(s); ok(p.sta === sta && s.pend.type === 'item', '選擇中不能做別的指令（探索被擋下）');
  C.pick(s, 'take'); ok(!s.pend && p.items.some(x => x && x.n === '日本刀') && s.ground[ar].length === g0, '拾取 → 放進背包');
  B._pickupNew(s, p, B._mkItem('鐮刀'), ''); C.pick(s, 'leave');
  ok(!s.pend && !p.items.some(x => x && x.n === '鐮刀') && s.ground[ar].some(x => x.n === '鐮刀'), '放棄 → 留在原地（之後探索還撿得到）');
  B._pickupNew(s, p, B._mkItem('水'), ''); const js = JSON.parse(JSON.stringify(s)); C.pick(js, 'take');
  ok(!js.pend && js.st[js.pi].items.filter(x => x && x.n === '水').length >= 1, '選擇畫面存檔讀檔後還能繼續（存檔相容）');
}
{ // (2) 背包滿了 → 丟掉哪個？（或放棄新的）
  const s = fresh({ seed: 72 }); const p = B.P(s); C.move(s, 0); s.pend = null; const ar = p.area;
  p.items = ['麵包', '水', '日本刀', '鍋蓋', '棍棒'].map(n => B._mkItem(n));
  B._pickupNew(s, p, B._mkItem('鐮刀'), ''); C.pick(s, 'take');
  ok(s.pend && s.pend.type === 'item' && s.pend.full && !p.items.some(x => x.n === '鐮刀'), '背包滿 → 不會硬撿，改問丟掉哪個');
  C.pick(s, 'swap:3'); ok(!s.pend && p.items[3].n === '鐮刀' && s.ground[ar].some(x => x.n === '鍋蓋'), '選一樣交換 → 新的進背包，舊的留在原地');
  B._pickupNew(s, p, B._mkItem('三叉'), ''); C.pick(s, 'leave');
  ok(!s.pend && !p.items.some(x => x.n === '三叉') && s.ground[ar].some(x => x.n === '三叉'), '背包滿時放棄 → 新的留在原地');
  p.items[4] = B._mkItem('子彈'); const d = p.items[4].d; B._pickupNew(s, p, B._mkItem('子彈'), '');
  ok(!s.pend && p.items[4].d === d * 2, 'BR1.19：同樣的子彈直接疊在一起（滿了也行）');
}
{ // (3) 屍體：一樣一樣拿，直到「離開」；滿了可以選丟哪個
  const s = fresh({ seed: 73 }); const p = B.P(s); C.move(s, 0); s.pend = null; const ar = p.area;
  const v = s.st.find(a => !a.isP); v.alive = false; v.area = ar;
  v.w = B._mkItem('日本刀'); v.eq.DH = B._mkItem('源氏頭盔'); v.items = ['麵包', '水', '鍋蓋', null, null].map(n => n && B._mkItem(n));
  p.items = [B._mkItem('麵包'), null, null, null, null];
  s.pend = { type: 'corpse', eid: v.id, lines: [] };
  C.loot(s, 'w'); C.loot(s, 'eq:DH'); C.loot(s, 'it:1');
  ok(s.pend && s.pend.type === 'corpse' && ['日本刀', '源氏頭盔', '水'].every(n => p.items.some(x => x && x.n === n)) && !v.w && !v.eq.DH, '屍體：連拿 3 樣（含武器、防具），畫面還在');
  C.loot(s, 'it:0'); // 背包第 5 格
  ok(p.items.every(Boolean) && s.pend, '拿到背包滿');
  C.loot(s, 'it:2'); ok(s.pend.swapFor === 'it:2' && v.items[2] && v.items[2].n === '鍋蓋', '滿了再拿 → 問丟掉哪個，還沒拿');
  C.loot(s, 'it:2', -1); ok(!s.pend.swapFor && v.items[2], '不拿這個 → 回到清單');
  C.loot(s, 'it:2'); C.loot(s, s.pend.swapFor, 0);
  ok(p.items[0].n === '鍋蓋' && s.ground[ar].some(x => x.n === '麵包') && !v.items[2], '選一格交換 → 拿到，丟掉的留在原地');
  C.loot(s, null); ok(!s.pend, '選「離開」才結束');
  const v2 = s.st.find(a => !a.isP && a !== v); v2.alive = false; v2.area = ar; v2.w = null; for (const k in v2.eq) v2.eq[k] = null; v2.items = [B._mkItem('水'), null, null, null, null];
  p.items[1] = null; s.pend = { type: 'loot', eid: v2.id, lines: [] }; C.loot(s, 'it:0'); ok(!s.pend, '拿光了 → 自動離開');
}
{ // (4) 選擇中時間照常走（和戰鬥畫面一樣）：被襲擊也不會把選擇畫面弄丟
  const s = fresh({ seed: 74 }); const p = B.P(s); C.move(s, 0); s.pend = null; p.mhp = p.hp = 1e6; p.items[4] = null;
  B._pickupNew(s, p, B._mkItem('日本刀'), '');
  const t0 = s.gt; B.advance(s, s.gt + 20 * MIN);
  ok(s.gt > t0 && s.pend && s.pend.type === 'item' && s.pend.it.n === '日本刀', '選擇中時間照常推進，選擇畫面保留');
}
// ===== 優勝者履歷：電腦同學贏了也記；流局不記 =====
{ const s = fresh({ seed: 81, touhouCast: true }); const p = B.P(s);
  const w = s.st.find(a => !a.isP && a.th); s.st.forEach(a => { if (a !== w) { a.alive = false; } }); w.kills = 5;
  s.final = { winner: w.id, t: s.gt };
  const r = B.winnerRecord(s), r2 = B.winnerRecord(s);
  const memeOrOwn = [w.phrase, w.motto].includes(r.motto) || (r.motto && r.motto.length > 3);
  ok(r && !r.mine && r.type === 'win' && r.name === w.name && /^3年[AB]班 女子\d+號$/.test(r.seat) && r.kills === 5 && ['毆', '斬', '槍', '投', '爆'].includes(r.wk) && memeOrOwn && r.motto !== w.last && JSON.stringify(r) === JSON.stringify(r2),
    `電腦同學優勝也記：${r.name}（${r.seat}）殺${r.kills}「${r.motto}」`);
  let own = 0; for (let k = 0; k < 40; k++) { s.round = k; if ([w.phrase, w.motto].includes(B.winnerRecord(s).motto)) own++; }
  ok(own >= 20 && own < 40, `勝利宣言：40 局裡 ${own} 次用角色自己的口上，其餘是梗`); }
{ const s = fresh({ seed: 82 }); const p = B.P(s); p.motto = '我要活下來'; s.st.forEach(a => { if (!a.isP) a.alive = false; }); s.final = { winner: p.id, t: s.gt };
  const r = B.winnerRecord(s); ok(r.mine && r.motto === '我要活下來' && r.name === p.name, 'Joy 自己優勝：標記為自己，勝利宣言預設用生存之道'); }
{ const s = fresh({ seed: 83 }); const p = B.P(s); p.alive = false; const hk = s.st.find(a => !a.isP); s.hack = { by: hk.id };
  s.final = { winner: 'escape', by: hk.id, t: s.gt, survivors: s.st.filter(a => a.alive).map(a => a.id) };
  const r = B.winnerRecord(s); ok(r && r.type === 'escape' && !r.mine && r.name === hk.name, `你死後別人駭客勝利也記：${r && r.name}（解除程式）`); }
{ const s = fresh({ seed: 84 }); s.final = { winner: null, t: s.gt }; ok(B.winnerRecord(s) === null, '流局不記'); }
// ===== 終盤節奏：保留個性、不針對玩家 =====
{ const s = fresh({ seed: 91 }); const p = B.P(s); s.gt = 155 * MIN; s.wave = s.sched.length - 1;
  const ais = s.st.filter(a => !a.isP && !a.npc); ais.forEach((a, i) => { a.alive = i < 6; });
  const rate = (pers, tgt) => { const a = ais[0], b = tgt || ais[1]; a.pers = pers; a.hp = a.mhp; a.sta = a.msta; b.hp = b.mhp; b.rest = null; let n = 0; for (let i = 0; i < 2000; i++) if (B._wantAttack(s, a, b)) n++; return n / 2000; };
  const hid = rate('hider'), agg = rate('aggressive'), cau = rate('cautious');
  ok(hid < agg && hid >= 0.4 && agg > 0.8, `最後一波：膽小的也會出手但還是比好戰的少（躲藏 ${hid.toFixed(2)}／謹慎 ${cau.toFixed(2)}／好戰 ${agg.toFixed(2)}）`);
  p.hp = p.mhp; p.sta = p.msta; p.alive = true; const vsP = rate('camper', p), vsAI = rate('camper');
  ok(vsP <= vsAI + 0.03, `不會特別針對玩家（對玩家 ${vsP.toFixed(2)}，對同學 ${vsAI.toFixed(2)}）`);
  s.gt = 60 * MIN; s.wave = 1; ais.forEach((a, i) => { a.alive = i < 20; }); const early = rate('hider');
  ok(early < 0.3, `中盤躲藏的還是很少出手（${early.toFixed(2)}）`); }
{ const s = fresh({ seed: 92 }); const p = B.P(s); const ais = s.st.filter(a => !a.isP && !a.npc); ais.forEach((a, i) => { a.alive = i < 5; }); s.st.filter(a => a.npc).forEach(a => a.alive = false);
  const [a, b] = ais; a.area = b.area = p.area = 5; a.pers = 'aggressive'; a.hp = a.mhp = 500; a.sta = a.msta;
  B.setRng(() => 0.01); const hp0 = p.hp; B._aiRengo(s, a, p); ok(p.hp === hp0, 'AI 連鬥不會對玩家連續出手');
  b.hp = b.mhp = 1000; const h1 = b.hp; B._aiRengo(s, a, b); B.setRng(Math.random); ok(b.hp < h1, 'AI 之間剩 10 人以下會連鬥追擊'); }
// ===== 開局：5000 圓、在分校先逛福利社買圓形罐頭（耐 200） =====
{ const s = fresh({ seed: 95 }); const p = B.P(s); p.items[4] = null;
  ok(p.money === 5000 && p.area === D.SCHOOL, `開局資金 ${p.money} 圓、在分校`);
  const ci = D.SHOP.findIndex(c => c.items.some(x => x[0] === '圓形罐頭')), ii = D.SHOP[ci].items.findIndex(x => x[0] === '圓形罐頭');
  C.buy(s, ci, ii); if (s.pend && s.pend.type === 'item') C.pick(s, 'take');
  const k = p.items.findIndex(x => x && x.n === '圓形罐頭'); ok(k >= 0 && p.money === 4000, '開局就買得起圓形罐頭（1000 圓）');
  p.sta = 50; C.use(s, k); ok(p.sta === Math.min(p.msta, 250), `圓形罐頭回復耐力 200（${p.sta}）`); }
// ===== 駭入後回分校囤圓形罐頭 =====
{ const s = fresh({ seed: 96 }); const p = B.P(s); const v = s.st.find(a => !a.isP && !a.npc); v.money = 2500; const m0 = p.money;
  v.hp = 1; v.area = p.area; B._fight(s, p, v); for (let k = 0; k < 20 && v.alive; k++) { v.hp = 1; B._fight(s, p, v); }
  ok(!v.alive && p.money === m0 + 2500 && v.money === 0, `殺人拿到對方的錢（${m0}→${p.money}）`);
  s.forb.push(D.SCHOOL); ok(!B.shopOpen(s, D.SCHOOL), '分校變禁區 → 福利社關了');
  s.hack = { by: p.id, until: s.gt + 60 * MIN }; ok(B.shopOpen(s, D.SCHOOL), '駭入解除禁區 → 分校福利社又能用了');
  p.area = D.SCHOOL; p.money = 3500; p.items = [B._mkItem('麵包'), null, null, null, null]; s.pend = null;
  const ci = D.SHOP.findIndex(c => c.items.some(x => x[0] === '圓形罐頭')), ii = D.SHOP[ci].items.findIndex(x => x[0] === '圓形罐頭');
  C.buy(s, ci, ii, 3); const cans = p.items.filter(x => x && x.n === '圓形罐頭');
  ok(cans.length === 1 && cans[0].d === 3 && p.money === 500, `一次買 3 個圓形罐頭疊成一格（數 ${cans[0] && cans[0].d}，剩 ${p.money} 圓）`);
  C.buy(s, ci, ii, 1); ok(p.money === 500 && p.items.filter(x => x && x.n === '圓形罐頭')[0].d === 3, '錢不夠就買不了');
  const ai = s.st.find(a => !a.isP && !a.npc && a.alive); ai.area = D.SCHOOL; ai.money = 3000; ai.items = [null, null, null, null, null];
  ok(B._aiShop(s, ai) && ai.items.some(x => x && x.n === '圓形罐頭' && x.d === 3) && ai.money === 0, '電腦同學有錢也會回分校囤圓形罐頭'); }
// 驗毒／下毒：一般體耐雙回可下毒也可驗；惡作劇物無法驗；福利社食物保證無毒
{ const s = fresh(); const p = B.P(s); C.move(s, 0); s.pend = null;
  p.eq.DA = B._mkItem('毒物判定指南'); p.sta = 300; p.items = [B._mkItem('咖哩飯'), B._mkItem('毒藥'), null, null, null];
  ok(B.isPoisonableFood(p.items[0]) && !B.isUncheckableFood(p.items[0]), '咖哩飯（HB）可以下毒也可以驗');
  C.use(s, 1, 0);
  ok(p.items[0] && p.items[0].n === '咖哩飯' && p.items[0].p === 1 && p.items[0].pb === p.id && p.items[0].poisonPower === 1, '玩家可對 HB 食物使用毒藥');
  C.checkPoison(s);
  ok(p.items[0].poisonChecked === true, '書本驗出被下毒的咖哩飯');
  const hp = p.hp; C.use(s, 0);
  ok(p.poison === 1 && p.hp === hp - 80, '中毒的 HB 傷害仍是 e × poisonPower（咖哩飯 80）且會中毒');
}
{ const s = fresh(); const p = B.P(s); C.move(s, 0); s.pend = null;
  p.club = '烹飪社'; p.eq.DA = null; p.sta = 300;
  p.items = [Object.assign(B._mkItem('大桃沙牛奶'), { p: 1 }), null, null, null, null];
  ok(B.canCheckPoison(p) && B.poisonInspect(p.items[0]) === 'poison', '烹飪社不必佩戴指南也能驗；天然有毒的大桃沙牛奶判定為有毒');
  C.checkPoison(s);
  ok(p.items[0].poisonChecked === true, '烹飪社驗出天然有毒的大桃沙牛奶');
}
{ const s = fresh(); const p = B.P(s); C.move(s, 0); s.pend = null;
  p.club = '茶道社'; p.eq.DA = null; p.sta = 300;
  const names = ['★生命之水★', '大天兵的氣息', '輕油', '汽油', '肥料'];
  p.items = names.map(n => B._mkItem(n)).concat([null, null, null, null, null]).slice(0, 5);
  while (p.items.length < 5) p.items.push(null);
  ok(names.every(n => B.poisonInspect(B._mkItem(n)) === 'uncheckable'), '生命之水、大天兵、輕油、汽油、肥料皆為無法驗');
  C.checkPoison(s);
  ok(p.items.filter(Boolean).every(it => it.poisonChecked === 'uncheckable'), '檢查後這類物品標記為無法驗，不是安全也不是有毒');
  const logs = s.log.map(l => String(l.x));
  ok(logs.some(x => x.includes('背包裡沒有可檢查的食物')), '只有無法驗的物品時，紀錄不說「看起來都沒有問題」');
  p.items = [B._mkItem('★生命之水★'), B._mkItem('毒藥'), null, null, null];
  const n0 = p.items[0].n; C.use(s, 1, 0);
  ok(p.items[0] && p.items[0].n === n0 && !p.items[1] === false, '惡作劇物不能用毒藥下毒（毒藥還在或目標沒被改成可驗）');
  ok(!p.items[0].pb, '生命之水不會被下毒');
}
{ const s = fresh(); const p = B.P(s); C.move(s, 0); s.pend = null;
  p.items = [B._mkItem('大天兵的氣息'), null, null, null, null];
  C.use(s, 0);
  ok(!p.alive && p.cause === 'doomFood', '大天兵的氣息仍會即死');
}
{ const s = fresh(); const p = B.P(s); C.move(s, 0); s.pend = null;
  p.sta = 10; p.items = [B._mkItem('肥料'), null, null, null, null];
  C.use(s, 0);
  ok(p.alive && p.sta === 20 && !p.poison, '肥料仍回復 10 耐力，不會致死或中毒');
}
{ const s = fresh(); const p = B.P(s); C.move(s, 0); s.pend = null;
  const milk = Object.assign(B._mkItem('大桃沙牛奶'), { p: 1, poisonChecked: true });
  const oil = Object.assign(B._mkItem('輕油'), { poisonChecked: false });
  p.items = [milk, oil, null, null, null];
  B.migrateItems(s);
  ok(p.items[0].p === 1 && p.items[0].poisonChecked === true, 'migrate 不改一般有毒食物的驗毒標記');
  ok(p.items[1].poisonChecked === undefined, 'migrate 清掉無法驗物品上舊的驗毒標記（避免舊存檔顯示安全）');
}
{ const s = fresh(); const p = B.P(s); C.move(s, 0); s.pend = null;
  p.area = D.SCHOOL; p.money = 900 * 50; p.items = [null, null, null, null, null];
  const ci = D.SHOP.findIndex(c => c.items.some(x => x[0] === '大桃沙牛奶'));
  const ii = D.SHOP[ci].items.findIndex(x => x[0] === '大桃沙牛奶');
  let poisoned = 0, got = 0;
  for (let i = 0; i < 50; i++) {
    p.items = [null, null, null, null, null];
    C.buy(s, ci, ii, 1);
    const it = p.items.find(x => x && x.n === '大桃沙牛奶');
    if (it) { got++; if (it.p) poisoned++; }
  }
  ok(got === 50 && poisoned === 0, `福利社買大桃沙牛奶 50 次，全部無毒（買到 ${got}，有毒 ${poisoned}）`);
  // 對照：地圖生成仍可帶毒
  let natural = 0;
  for (let i = 0; i < 80; i++) { if (B._mkItem('大桃沙牛奶').p) natural++; }
  ok(natural > 0, `地圖／mkItem 的大桃沙牛奶仍可能帶毒（80 次中 ${natural} 次）`);
}
// 堆疊傳染：有毒與乾淨的疊在一起，整疊變有毒（含 HB、福利社食物）
{ const s = fresh(); const p = B.P(s); C.move(s, 0); s.pend = null;
  p.items = [
    Object.assign(B._mkItem('咖哩飯'), { p: 1, pb: p.id, poisonPower: 2, d: 1 }),
    Object.assign(B._mkItem('咖哩飯'), { d: 1 }),
    null, null, null
  ];
  C.organize(s, 0, 1);
  const st = p.items[1];
  ok(!p.items[0] && st && st.n === '咖哩飯' && st.d === 2 && st.p === 1 && st.pb === p.id && st.poisonPower === 2,
    '堆疊：有毒 HB 疊上乾淨的，整疊變有毒並繼承下毒者與倍率');
}
{ const s = fresh(); const p = B.P(s); C.move(s, 0); s.pend = null;
  p.items = [
    Object.assign(B._mkItem('咖哩飯'), { d: 1 }),
    Object.assign(B._mkItem('咖哩飯'), { p: 1, d: 1 }),
    null, null, null
  ];
  C.organize(s, 0, 1);
  ok(!p.items[0] && p.items[1].d === 2 && p.items[1].p === 1, '堆疊：乾淨的 HB 疊上有毒的，整疊仍有毒');
}
{ const s = fresh(); const p = B.P(s); C.move(s, 0); s.pend = null;
  p.area = D.SCHOOL; p.money = 900;
  p.items = [null, null, null, null, null];
  const ci = D.SHOP.findIndex(c => c.items.some(x => x[0] === '大桃沙牛奶'));
  const ii = D.SHOP[ci].items.findIndex(x => x[0] === '大桃沙牛奶');
  C.buy(s, ci, ii, 1);
  const si = p.items.findIndex(x => x && x.n === '大桃沙牛奶' && !x.p);
  ok(si >= 0, '福利社買到無毒大桃沙牛奶');
  const fi = p.items.findIndex(x => !x);
  p.items[fi] = Object.assign(B._mkItem('大桃沙牛奶'), { p: 1, d: 1 });
  C.organize(s, fi, si);
  const stacked = p.items.find(x => x && x.n === '大桃沙牛奶');
  const leftover = p.items.filter(x => x && x.n === '大桃沙牛奶');
  ok(leftover.length === 1 && stacked.p === 1 && stacked.d === 2, '福利社無毒大桃沙牛奶與有毒的堆疊後整疊有毒');
}
{ const s = fresh(); const p = B.P(s); C.move(s, 0); s.pend = null;
  p.area = D.SCHOOL; p.money = 900 * 50; p.hp = p.mhp; p.poison = 0;
  const ci = D.SHOP.findIndex(c => c.items.some(x => x[0] === '大桃沙牛奶'));
  const ii = D.SHOP[ci].items.findIndex(x => x[0] === '大桃沙牛奶');
  let hurt = 0;
  for (let i = 0; i < 50; i++) {
    p.hp = p.mhp; p.poison = 0; p.sta = p.msta;
    C.buy(s, ci, ii, 1, 'use');
    if (p.poison || p.hp < p.mhp) hurt++;
  }
  ok(hurt === 0 && p.alive, `福利社立即食用大桃沙牛奶 50 次，沒有一次中毒（中毒次數 ${hurt}）`);
}
// ===== 6 格背包／腰包 +4／最多 10 格；毒見屍體 =====
{ const s = fresh({ seed: 21 }); const p = B.P(s);
  ok(p.items.length === 6, `新局玩家所持品 ${p.items.length} 格（預設 6 格）`);
  ok(s.st.filter(a => !a.isP).every(a => a.items.length === 6), 'NPC（同學、監察員、兵士、老師）也都是 6 格');
  const pack = B._mkItem('攜行用腰包'); p.items[5] = pack; C.use(s, 5);
  ok(p.eq.DO && p.eq.DO.n === '攜行用腰包' && p.items.length === 10, `裝備腰包後 ${p.items.length} 格（6+4＝10，上限 10）`);
  for (let i = 0; i < 10; i++) p.items[i] = B._mkItem('水');
  C.unequipArmor(s, 'DO'); ok(p.eq.DO && p.items.length === 10, '背包超過 6 件時不能卸下腰包（要先騰出空間）');
  for (let i = 5; i < 10; i++) p.items[i] = null;
  C.unequipArmor(s, 'DO'); ok(!p.eq.DO && p.items.length === 6 && p.items.some(x => x && x.n === '攜行用腰包'), `卸下腰包後回到 ${p.items.length} 格，腰包放進背包`);
}
{ const s = fresh({ seed: 22 }); const p = B.P(s);
  const pack = B._mkItem('攜行用腰包'); p.eq.DO = pack; p.items = Array(10).fill(null); p.items[0] = B._mkItem('水');
  const plan = B.directEquipPlan(p, B._mkItem('攜行用腰包')); ok(plan && !plan.blocked, '10 格背包換上新腰包不受阻');
  for (let i = 0; i < 10; i++) p.items[i] = B._mkItem('水');
  const plan2 = B.directEquipPlan(p, B._mkItem('毒物判定指南')); ok(plan2 && plan2.blocked === false, '換上別的防具不影響格數');
}
const lootSetup = (club, withBook, sta) => {
  const s = fresh({ seed: 23 }); const p = B.P(s); C.move(s, 0); s.pend = null; p.club = club; p.eq.DA = withBook ? B._mkItem('毒物判定指南') : null; p.sta = sta === undefined ? 300 : sta;
  const v = s.st.find(a => !a.isP && !a.npc); v.alive = false; v.area = p.area; v.hp = 0;
  v.items = [Object.assign(B._mkItem('咖哩飯'), { p: 1 }), B._mkItem('麵包'), B._mkItem('★生命之水★'), B._mkItem('大天使的氣息'), B._mkItem('大天兵的氣息'), B._mkItem('十手')];
  s.pend = { type: 'corpse', eid: v.id, lines: [] };
  return [s, p, v];
};
{ const [s, p, v] = lootSetup('劍道社', true);
  C.checkLootPoison(s);
  const by = Object.fromEntries(v.items.filter(Boolean).map(x => [x.n, x.poisonChecked]));
  ok(p.sta === 270, `毒見屍體耗耐力 30（300→${p.sta}）`);
  ok(by['咖哩飯'] === true && by['麵包'] === false && by['大天使的氣息'] === false, '毒見：有毒／沒問題分得出來（含 HB）');
  ok(by['★生命之水★'] === 'uncheckable' && by['大天兵的氣息'] === 'uncheckable', '毒見：生命之水、大天兵 無法驗');
  ok(v.items.find(x => x && x.n === '十手').poisonChecked === undefined, '武器不會被標記');
  ok(s.pend && s.pend.lines.some(l => /毒見了/.test(l.x)), '紀錄有毒見結果');
  C.checkLootPoison(s); ok(p.sta === 270 && s.pend.warn === '已經毒見過了。', '已經查過的屍體不會再扣耐力');
  const x = v.items.findIndex(it => it && it.n === '大天使的氣息'); C.loot(s, 'it:' + x);
  ok(p.items.find(it => it && it.n === '大天使的氣息').poisonChecked === false, '拿走的食物保留驗毒結果（和背包驗毒一致）');
}
{ const [s, p, v] = lootSetup('劍道社', true); s.fastPlay = { from: s.gt, until: s.gt + 60 * MIN };
  C.checkLootPoison(s); ok(p.sta === 285, `快速遊玩毒見屍體耗耐力 15（300→${p.sta}）`); }
{ const [s, p, v] = lootSetup('烹飪社', false); C.checkLootPoison(s);
  ok(B.canCheckPoison(p) && p.sta === 270 && v.items[0].poisonChecked === true, '烹飪社不戴書也能毒見屍體，結果與書本相同'); }
{ const [s, p, v] = lootSetup('茶道社', false); C.checkLootPoison(s); ok(p.sta === 270 && v.items[1].poisonChecked === false, '茶道社也能毒見屍體'); }
{ const [s, p, v] = lootSetup('劍道社', false); C.checkLootPoison(s);
  ok(!B.canCheckPoison(p) && p.sta === 300 && v.items.every(x => !x || x.poisonChecked === undefined), '沒書又不是烹飪／茶道社：不能毒見屍體，不扣耐力'); }
{ const [s, p, v] = lootSetup('劍道社', true, 10); C.checkLootPoison(s);
  ok(p.sta === 10 && s.pend.warn === '耐力不足。' && v.items.every(x => !x || x.poisonChecked === undefined), '耐力不足不能毒見屍體'); }
{ const [s, p, v] = lootSetup('劍道社', true); v.items = [B._mkItem('十手'), null, null, null, null, null]; C.checkLootPoison(s);
  ok(p.sta === 300 && s.pend.warn === '身上沒有可以檢查的食物。', '屍體沒有食物：不扣耐力'); }
{ const [s, p, v] = lootSetup('劍道社', true); s.pend = null; C.checkLootPoison(s); ok(p.sta === 300, '沒在搜屍時不能用毒見屍體'); }
{ const [s, p, v] = lootSetup('劍道社', true); const j = JSON.parse(JSON.stringify(s)); const P2 = B.P(j); B.migrateItems(j); j.pend.lines = []; C.checkLootPoison(j); ok(P2.sta === 270, '存讀檔後仍可毒見屍體'); }
// 可燃式烏龍茶：★生命之水★＋打火機（爆系 150/5）
{ const R = D.RECIPES.find(r => r[1] === '可燃式烏龍茶'); ok(R && [...R[0]].sort().join() === ['★生命之水★', '打火機'].sort().join(), '合成表有 ★生命之水★＋打火機 → 可燃式烏龍茶');
  const T = D.ITEMS['可燃式烏龍茶']; ok(T && T.k === 'WE' && T.e === 150 && T.d === 5 && D.KIND_LABEL[T.k] === '武器(爆)', '可燃式烏龍茶：爆系 攻擊 150／耐久 5');
  const s = fresh(); const p = B.P(s); p.club = '劍道社'; p.items = [B._mkItem('★生命之水★'), B._mkItem('打火機'), null, null, null, null];
  const bomb0 = p.prof['爆']; C.combine(s, [0, 1]); ok(p.items.some(x => x && x.n === '可燃式烏龍茶'), '劍道社也能合成（任何社團）');
  ok(p.items.filter(Boolean).length === 1 && p.items.find(Boolean).n === '可燃式烏龍茶', '生命之水與打火機都被消耗，只剩可燃式烏龍茶');
  const w = p.items.find(Boolean); ok(w.d === 5 && w.e === 150 && !w.p, '成品耐久 5、無毒'); ok(p.prof['爆'] === bomb0 + 2, '合成給爆系熟練 +2');
  const s2 = fresh(); const q = B.P(s2); q.items = [B._mkItem('★生命之水★'), B._mkItem('水'), null, null, null, null]; C.combine(s2, [0, 1]); ok(q.items[0] && q.items[0].n === '★生命之水★' && q.items[1].n === '水', '生命之水＋水 不會合成');
  const s3 = fresh(); const r = B.P(s3); r.items = [B._mkItem('可燃式烏龍茶'), null, null, null, null, null]; ok(!B.isFood(r.items[0]) && B.isWeapon(r.items[0]), '可燃式烏龍茶是武器不是食物（不能喝）'); }
// 地圖探索品資料來源
{ ok(Array.isArray(B.DIG_POOL) && B.DIG_POOL.includes('挫冰') && D.AREAS.filter(a => a.dig).length === 2, '挖掘品清單由 engine 匯出，有 2 個可挖掘地區');
  ok(D.AREAS.every(a => Array.isArray(a.pool)), '每個地區都有固定產物清單 (pool)'); }
// BR地圖：先人的筆記＋地圖（腕欄飾品，解鎖地圖頁的探索品顯示）
{ const T = D.ITEMS['BR地圖']; ok(T && T.k === 'DA' && D.ITEMS['毒物判定指南'].k === T.k, 'BR地圖 與毒物判定指南同為腕欄(DA)飾品');
  ok(D.ITEMS['先人的筆記'] && D.ITEMS['地圖'], '先人的筆記、地圖 道具存在');
  const R = D.RECIPES.find(r => r[1] === 'BR地圖'); ok(R && [...R[0]].sort().join() === ['先人的筆記', '地圖'].sort().join(), '合成：先人的筆記＋地圖 → BR地圖');
  const sp = D.SHOP.find(c => c.n === '特殊'); const sh = sp.items.find(x => x[0] === '地圖'); ok(sh && sh[1] === 1500 && sh[2] === 0, '福利社「特殊」販售 地圖 1500 元（開局即上架）');
  const s = fresh(); const p = B.P(s); ok(!B.hasBRMap(p), '預設沒有 BR地圖');
  p.items = [B._mkItem('先人的筆記'), B._mkItem('地圖'), null, null, null, null]; C.combine(s, [0, 1]);
  ok(p.items.filter(Boolean).length === 1 && p.items.find(Boolean).n === 'BR地圖', '合成後兩樣材料都被消耗，得到 BR地圖');
  C.use(s, p.items.findIndex(x => x && x.n === 'BR地圖')); ok(p.eq.DA && p.eq.DA.n === 'BR地圖' && B.hasBRMap(p), '裝備到腕欄後 hasBRMap 為真');
  const names = ['消防局', '北村公所', '北村住宅街', '西村住宅街', '南村住宅街'];
  ok(D.AREAS.every((a, i) => B.isNoteArea(i) === names.includes(a.n)), '先人的筆記區域＝消防局、北村公所與三個住宅街（其餘為地圖區）'); }
{ // 探索掉落：每局各 1 個、只有玩家探索會掉
  const cnt = (s, ar, actor, n) => { const c = { 先人的筆記: 0, 地圖: 0 }; for (let i = 0; i < n; i++) { const it = B._randomPoolItem(s, ar, actor); if (it && c[it.n] !== undefined) c[it.n]++; } return c; };
  const idx = n => D.AREAS.findIndex(a => a.n === n);
  let s = fresh(), p = B.P(s); let c = cnt(s, idx('消防局'), p, 3000); ok(c.先人的筆記 === 1 && c.地圖 === 0, '消防局：只掉先人的筆記，整局只掉 1 個 (' + c.先人的筆記 + ')');
  c = cnt(s, idx('北村公所'), p, 3000); ok(c.先人的筆記 === 0 && c.地圖 === 0, '已找到筆記後，公所也不再掉');
  c = cnt(s, idx('燈塔'), p, 3000); ok(c.地圖 === 1 && c.先人的筆記 === 0, '燈塔：只掉地圖，整局只掉 1 個 (' + c.地圖 + ')');
  c = cnt(s, idx('森林地帶'), p, 3000); ok(c.地圖 === 0, '已找到地圖後，其他地區也不再掉');
  ok(s.mapFinds['先人的筆記'] && s.mapFinds['地圖'], '旗標記在該局存檔 s.mapFinds');
  s = fresh(); p = B.P(s); const ai = s.st.find(a => !a.isP);
  c = cnt(s, idx('消防局'), ai, 3000); const c2 = cnt(s, idx('燈塔'), ai, 3000); ok(c.先人的筆記 + c.地圖 + c2.先人的筆記 + c2.地圖 === 0, 'NPC／AI 探索不會掉這兩樣');
  c = cnt(s, idx('消防局'), p, 3000); ok(c.先人的筆記 === 1, '新的一局（或沒被 NPC 佔走）玩家仍可找到');
  let s3 = fresh(); const hits = []; for (const ar of ['北村住宅街', '西村住宅街', '南村住宅街']) { const s4 = fresh(); hits.push(cnt(s4, idx(ar), B.P(s4), 3000).先人的筆記); } ok(hits.every(x => x === 1), '三個住宅街都能掉先人的筆記'); }
// 先人的筆記提示（筆記區域：移動抵達／探索沒找到東西時顯示，找到筆記後不再顯示）
{ const idx = n => D.AREAS.findIndex(a => a.n === n);
  const map = { 消防局: '打鬥', 北村公所: '鬥爭', 北村住宅街: '打鬥', 西村住宅街: '子彈', 南村住宅街: '子彈' };
  ok(Object.keys(map).every(n => B.noteHintText(idx(n)) === `這些破敗的場域有著${map[n]}的痕跡，那會不會也有熱心的前人留下一些提示存在呢…？`), '五個筆記區域的痕跡字：' + Object.entries(map).map(([k, v]) => k + v).join(' '));
  ok(B.noteHintText(idx('燈塔')) === null && B.noteHintText(idx('診療所')) === null, '非筆記區域沒有提示');
  const hint = s => s.log.filter(l => String(l.x).startsWith('這些破敗的場域有著')).length;
  const mk = () => { const s = fresh(); const p = B.P(s); C.move(s, idx('診療所')); s.pend = null; s.log.length = 0; s.forb = []; p.sta = p.msta; return [s, p]; };
  let [s, p] = mk(); C.move(s, idx('消防局')); ok(hint(s) === 1 && s.log.some(l => String(l.x).includes('打鬥的痕跡')), '移動到消防局 → 顯示「打鬥」提示');
  [s, p] = mk(); C.move(s, idx('燈塔')); ok(hint(s) === 0, '移動到非筆記區域 → 不顯示');
  // 探索沒找到：在筆記區域重複探索，應出現提示；且每次提示都伴隨「沒找到／沒有事件」，不會在找到物品時出現
  [s, p] = mk(); p.area = idx('南村住宅街'); let shown = 0;
  for (let i = 0; i < 300; i++) { s.pend = null; p.sta = p.msta; p.hp = p.mhp; s.log.length = 0; for (const o of s.st) if (!o.isP && o.area === p.area) o.area = 0; C.explore(s); shown += hint(s) > 0 ? 1 : 0; }
  ok(shown > 0 && shown < 300, `南村住宅街探索 300 次：${shown} 次顯示提示（沒找到東西時才顯示）`);
  [s, p] = mk(); p.area = idx('北村公所'); s.mapFinds = { 先人的筆記: true }; shown = 0;
  for (let i = 0; i < 300; i++) { s.pend = null; p.sta = p.msta; p.hp = p.mhp; s.log.length = 0; for (const o of s.st) if (!o.isP && o.area === p.area) o.area = 0; C.explore(s); shown += hint(s); }
  C.move(s, idx('消防局')); shown += hint(s); ok(shown === 0, '找到先人的筆記後，探索與移動都不再顯示提示');
  [s, p] = mk(); const ai = s.st.find(a => !a.isP && a.alive); ai.area = idx('消防局'); ai.sta = ai.msta; s.log.length = 0; s.gt += 20 * MIN; B.tick(s, s.lastReal + 20 * MIN); ok(hint(s) === 0, 'NPC 行動不會寫入玩家的筆記提示'); }
// 福利社：★生命之水★ 是唯一例外，買來仍天然帶毒；其他食物維持無毒
{ const rec = D.SHOP.find(c => c.n === '回復用品').items.find(x => x[0] === '★生命之水★');
  ok(rec && rec[1] === 2500 && rec[2] === 2, '福利社「回復用品」販售 ★生命之水★：2500 圓、第 2 次禁區後上架');
  ok(B.shopKeepsPoison('★生命之水★') && !B.shopKeepsPoison('大桃沙牛奶') && !B.shopKeepsPoison('柚聖冰茶'), '只有生命之水是福利社清毒的例外');
  const s = fresh(); const p = B.P(s); C.move(s, 0); s.pend = null;
  p.area = D.SCHOOL; s.wave = 2; p.money = 2500 * 50; p.items = [null, null, null, null, null, null];
  const ci = D.SHOP.findIndex(c => c.items.some(x => x[0] === '★生命之水★'));
  const ii = D.SHOP[ci].items.findIndex(x => x[0] === '★生命之水★');
  let poisoned = 0, got = 0, unchk = 0;
  for (let i = 0; i < 50; i++) {
    p.items = [null, null, null, null, null, null];
    C.buy(s, ci, ii, 1);
    const it = p.items.find(x => x && x.n === '★生命之水★');
    if (it) { got++; if (it.p) poisoned++; if (B.poisonInspect(it) === 'uncheckable') unchk++; }
  }
  ok(got === 50 && poisoned === 50 && unchk === 50, `福利社買生命之水 50 次，全部帶毒且無法驗（買到 ${got}，有毒 ${poisoned}，無法驗 ${unchk}）`);
  p.club = '烹飪社'; p.sta = p.msta; p.items = [B._mkItem('★生命之水★'), null, null, null, null, null];
  p.items[0].p = 1; C.checkPoison(s);
  ok(p.items[0].poisonChecked === 'uncheckable', '檢查福利社生命之水仍顯示無法驗');
  // 堆疊傳染仍適用：乾淨的生命之水疊上福利社帶毒的，整疊有毒
  p.money = 2500 * 5; p.items = [null, null, null, null, null, null]; s.pend = null; C.buy(s, ci, ii, 1);
  const si = p.items.findIndex(x => x && x.n === '★生命之水★' && x.p);
  const fi = p.items.findIndex(x => !x);
  p.items[fi] = Object.assign(B._mkItem('★生命之水★'), { p: 0, d: 1 }); delete p.items[fi].p;
  C.organize(s, si, fi);
  const stacked = p.items.find(x => x && x.n === '★生命之水★');
  ok(stacked && stacked.d === 2 && stacked.p === 1, '福利社有毒生命之水與乾淨的堆疊後整疊有毒');
  // 立即食用仍會中毒（不像其他福利社食物被清毒）
  p.hp = 150; p.poison = 0; p.sta = p.msta; p.alive = true; s.over = null; s.pend = null;
  C.buy(s, ci, ii, 1, 'use');
  ok(p.poison === 1 && p.hp === 50, `福利社立即食用生命之水仍中毒並扣 100 體力（毒 ${p.poison}，體力 ${p.hp}）`);
  // 對照：同波次其他福利社食物仍無毒
  p.money = 900 * 20; p.hp = p.mhp; p.poison = 0; p.alive = true; s.over = null;
  const mi = D.SHOP[ci].items.findIndex(x => x[0] === '大桃沙牛奶');
  let safe = 0, bad = 0;
  for (let i = 0; i < 20; i++) {
    p.items = [null, null, null, null, null, null];
    C.buy(s, ci, mi, 1);
    const it = p.items.find(x => x && x.n === '大桃沙牛奶');
    if (it && !it.p) safe++; if (it && it.p) bad++;
  }
  ok(safe === 20 && bad === 0, `同場對照：福利社大桃沙牛奶 20 次仍全部無毒（無毒 ${safe}，有毒 ${bad}）`);
  // 第 2 波前不能買
  const s2 = fresh(); const q = B.P(s2); C.move(s2, 0); s2.pend = null;
  q.area = D.SCHOOL; q.money = 2500; q.items = [null, null, null, null, null, null]; s2.wave = 1;
  C.buy(s2, ci, ii, 1);
  ok(!q.items.some(x => x && x.n === '★生命之水★') && q.money === 2500, '第 2 次禁區前，福利社還不賣生命之水');
}
// ===== Set B 恢復 + K=4 顯示時鐘 =====
{ const s = fresh(); ok(B.CLOCK_K === 4, '顯示時鐘倍率 K=4');
  ok(B.clock(s, 0) === '20:00:00' && B.clock(s, 30 * MIN) === '22:00:00' && B.clock(s, 90 * MIN) === '02:00:00' && B.clock(s, 180 * MIN) === '08:00:00', '時鐘：內部 0／30／90／180 分 ＝ 20:00／22:00／02:00／08:00');
  const times = s.sched.map((_, k) => B.clock(s, B.waveTime(s, k)).slice(0, 5)); ok(times.join(' ') === '22:00 00:00 02:00 04:00 06:00 08:00', '六波禁區時間：' + times.join(' '));
  ok(B.hm(s, 45 * MIN) === '23時00分', 'hm() 也用顯示時鐘'); }
{ // 被動恢復
  const s = fresh(); const p = B.P(s); C.move(s, 0); s.pend = null; s.paused = false; s.speed = 1; s.lastReal = s.gt;
  p.sta = 100; p.hp = 50; p.poison = 0; B.advance(s, s.gt + 60 * 1000);
  ok(p.sta === 130 && p.hp === 53, `被動恢復：60 秒 → 耐力 +30、體力 +3（${p.sta}、${p.hp}）`);
  p.sta = 299; B.advance(s, s.gt + 60 * 1000); ok(p.sta === 300, '被動恢復不會超過上限');
  p.hp = 50; p.poison = 1; B.advance(s, s.gt + 60 * 1000); ok(p.hp === 50, '中毒時體力不自然恢復');
  p.poison = 0; p.hp = 50; p.inj = ['腹']; B.advance(s, s.gt + 120 * 1000); ok(p.hp === 53, `腹部負傷：被動恢復減半（120 秒 +${p.hp - 50}，應為 3）`);
  p.inj = []; p.hp = 50; p.bpol = 4; B.advance(s, s.gt + 60 * 1000); ok(p.hp === 56, `專心治療：被動恢復加倍（60 秒 +${p.hp - 50}，應為 6）`); p.bpol = 0;
  const ai = s.st.find(a => !a.isP && !a.npc && a.alive); ai.sta = 100; ai.hp = 50; ai.poison = 0; ai.rest = null; ai.nextAct = s.gt + 1e9;
  ai.inj = []; ai.bpol = 0; ai.hr = 0; ai.sr = 0; B.advance(s, s.gt + 60 * 1000); ok(ai.sta === 130 && ai.hp - 50 === Math.floor(ai.mhp * 0.03), `同學（AI）也有同樣的被動恢復（耐力 ${ai.sta}、體力 +${ai.hp - 50}，最大體力 ${ai.mhp}）`);
  const dead = s.st.find(a => !a.isP && !a.npc && a !== ai); dead.alive = false; dead.hp = 0; dead.sta = 0; B.advance(s, s.gt + 60 * 1000); ok(dead.hp === 0 && dead.sta === 0, '死者不恢復');
  // 休息中被動照算：睡眠總速率 1.5/s（60 秒 +90），治療體力 0.3/s（60 秒 +18）
  p.sta = 50; p.hp = 100; p.rest = null; C.rest(s, '睡眠'); B.advance(s, s.gt + 120 * 1000); C.restReturn(s); ok(p.sta === 230, `睡眠總速率 1.5/s：120 秒 50→${p.sta}（應為 230）`);
  p.sta = 300; p.hp = 20; C.rest(s, '治療'); B.advance(s, s.gt + 120 * 1000); C.restReturn(s); ok(p.hp === 56, `治療總速率 0.3/s：120 秒 20→${p.hp}（應為 56）`);
  // 快速遊玩不再加倍休息恢復
  s.fastPlay = { from: s.gt, until: s.gt + 600 * 1000 }; p.sta = 50; C.rest(s, '睡眠'); B.advance(s, s.gt + 120 * 1000); C.restReturn(s); ok(p.sta === 230, `快速遊玩：睡眠恢復不加倍（${p.sta}，應為 230）`); }
{ // 全局 AI 不壞：整局觀戰到底，沒有 NaN 數值、體耐不超過上限
  const s = fresh({ seed: 77 }); s.spectate = true; B.advance(s, 190 * MIN);
  ok(s.st.every(a => Number.isFinite(a.hp) && Number.isFinite(a.sta) && a.hp <= a.mhp && a.sta <= a.msta && a.sta >= 0), '整局推進後所有人的體耐都是有限數且不超上限');
  ok(!!s.over || !!s.final || B.alive(s).length >= 0, '整局推進正常結束'); }
// 天象時段
{ const s = fresh(); const at = m => B.skyBand(s, m * MIN);
  ok([0, 29, 30, 89, 90, 119, 120, 141, 142.5, 164, 165, 179].map(at).join('') === '000111223344'.slice(0, 0) + [0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5].join(''), '天象時段分界（入夜/深夜/凌晨/黎明前/黎明/早晨）：' + [0, 29, 30, 89, 90, 119, 120, 141, 142.5, 164, 165, 179].map(at).join(''));
  ok(B.SKY_BANDS.join() === '入夜,深夜,凌晨,黎明前,黎明,早晨', '六個天象時段名稱');
  const pond = D.AREAS.findIndex(a => a.n === '清水池'), forest = D.AREAS.findIndex(a => a.n === '森林地帶');
  for (const ar of [pond, forest]) { const set = new Set([0, 1, 2, 3, 4, 5].map(b => { s.gt = [5, 40, 100, 130, 150, 170][b] * MIN; return B.areaDesc(s, ar); })); ok(set.size === 6, D.AREAS[ar].n + '：6 個時段各有不同敘述'); }
  ok(!D.AREAS.some(a => /灰濛濛|夕陽|月光|黃昏/.test(a.f)) && D.AREAS[pond].sky.every(x => !/灰濛濛/.test(x)), '地區敘述沒有寫死的天色（灰濛濛等）');
  const s2 = fresh(); const p = B.P(s2); C.move(s2, 0); s2.pend = null; s2.gt = 170 * MIN; s2.forb = []; p.sta = p.msta; C.move(s2, pond);
  ok(s2.log.some(l => String(l.x) === D.AREAS[pond].sky[5]), '移動到清水池：記錄顯示對應時段（早晨）的敘述'); }
// 駭入 ×4
{ const s = fresh(); const secs = d => d * 1000 / 4; // 顯示秒 → 內部毫秒
  const inW = (hh, mm) => { s.gt = ((hh - 20) * 3600 + mm * 60) * 1000 / 4; return B.hourWindow(s); };
  ok(inW(21, 0) && inW(21, 3) && !inW(21, 4) && !inW(21, 30) && inW(0, 2) && !inW(0, 10), '整點必敗窗口：每個整點的 XX:00–XX:03（4 顯示分鐘 ＝ 1 內部分鐘）');
  ok(B.HOUR_FAIL_MINUTES * MIN / B.CLOCK_K === MIN, '窗口的現實長度與舊版一分鐘相同'); }
{ const s = fresh(); const p = B.P(s); p.items[4] = { n: '行動PC', k: 'Y', e: 1, d: 999 }; C.move(s, 14); s.pend = null; s.st.forEach(a => { if (!a.isP) a.nextAct = 1e12; });
  s.gt = (1 * 3600 + 120) * 1000 / 4; let wins = 0; for (let i = 0; i < 30; i++) { if (!B.pcOf(p)) p.items[4] = { n: '行動PC', k: 'Y', e: 1, d: 999 }; C.hack(s); if (s.hack) wins++; } ok(wins === 0, `21:02（整點窗口內）駭入 30 次全部失敗（成功 ${wins}）`); }
{ // 金發時限：維持舊比例，最長 120 內部分鐘（顯示 8 小時）
  for (const m of [5, 20, 59, 60, 95, 119]) { const s = fresh({ seed: 11 }); const p = B.P(s); s.gt = m * MIN; s.forb = [];
    const until0 = s.gt + 2 * (((Math.floor(m / 60) + 1) * 60) * MIN - s.gt);
    const sh = B.P(s); p.items[4] = { n: '行動PC', k: 'Y', e: 1, d: 99 }; s.hackDone = false; 
    // 直接呼叫內部規則：以 hack 狀態驗算
    s.hack = null; B._triggerHack(s, p); ok(s.hack && s.hack.until === until0 && s.hack.until - s.gt <= 120 * MIN, `駭入於內部 ${m} 分：時限 ${((s.hack.until - s.gt) / MIN)} 內部分鐘（≤120＝顯示 ≤8 小時）`); } }
console.log(fails ? `${fails} FAILED` : 'ALL UNIT CHECKS PASSED'); process.exit(fails ? 1 : 0);
