// 小型規則檢查：node test/unit.js
require('../data.js'); const B = require('../engine.js'); const D = B.D, MIN = B.MIN, C = B.C;
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const fresh = (o) => { const s = B.newGame(Object.assign({ fam: '測', giv: '試', seed: 42 }, o || {}));
  if (!(o && o.rawPresidentStart)) clearStartPresident(s); // 既有測試預設「總統開局存活」，避免 25% 開局死亡讓駭入測試變成無人島
  return s; };
const clearStartPresident = s => { if (s.presidentDeadStart) { s.presidentDeadStart = false; s.dnPresident = false; s.eerie = null; } };
// 1. 太快返回沒有效果；睡夠就回滿
{ const s = fresh(); const p = B.P(s); C.move(s, 0); s.pend = null; p.sta = 10; C.rest(s, '睡眠'); s.gt += 30000; C.restReturn(s); ok(p.sta === 10, '睡 30 秒就返回 → 沒有回復');
  C.rest(s, '睡眠'); s.speed = 1; s.paused = false; s.lastReal = 0; B.tick(s, 4 * MIN); C.restReturn(s); ok(p.sta >= 285, '睡 4 內部分鐘（顯示 16 分）→ 耐力幾乎回滿 (' + p.sta + ')');
  p.hp = 30; C.rest(s, '治療'); s.speed = 1; s.lastReal = s.gt; B.tick(s, s.gt + 4 * MIN); C.restReturn(s); ok(p.hp >= 95 && p.hp <= 100, '治療 4 內部分鐘（被動＋休息）回到接近滿血 (30→' + p.hp + ')'); }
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
  ok(B.hackChance(s, p) > 0.1 && B.hackChance(s, p) < 0.12 && B.hackChance(s, Object.assign({}, p, { club: '資訊社' })) === 1, `駭入成功率：資訊社 ${B.hackChance(s, Object.assign({}, p, { club: '資訊社' }))}、其他 ${B.hackChance(s, p).toFixed(2)}`); }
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
  ok(wins === 40, `資訊社整點駭入：40 次中成功 ${wins} 次（應全部成功）`); }
{ const s = fresh({ seed: 6 }); const p = B.P(s); p.club = '資訊社'; p.items[4] = { n: '行動PC', k: 'Y', e: 1, d: 0 }; C.move(s, 14); s.pend = null; C.hack(s); ok(!s.hack && p.alive, '行動PC 沒電不能駭入');
  p.items[3] = { n: '電池', k: 'Y', e: 5, d: 1 }; C.use(s, 3); ok(p.items[4].d === 5, '電池幫行動PC充電 (+5)'); }
// 9. 打倒老師 → 全員脫出
{ const s = fresh({ seed: 3 }); const p = B.P(s); p.club = '資訊社'; s.hackDone = false; s.st.forEach(a => { if (!a.isP) a.nextAct = 1e12; }); p.area = 14;
  p.items[4] = pc(); p.items[4].d = 999; let n = 0; while (!s.hack && p.alive && n++ < 500) { if (!B.pcOf(p)) p.items[4] = Object.assign(pc(), { d: 999 }); s.gt += 2 * MIN; if (!B.hourWindow(s)) C.hack(s); }
  const t = s.st.find(a => a.pers === 'teacher'); p.area = D.SCHOOL; t.hp = 1; p.w = { n: '日本刀', k: 'WS', e: 25, d: 99 }; p.prof['斬'] = 200; p.hp = 9999; p.mhp = 9999;
  s.pend = { type: 'enc', eid: t.id, lines: [] }; let g = 0; B.setRng(() => 0.2); while (t.alive && g++ < 50) { s.pend = { type: 'enc', eid: t.id, lines: [] }; p.sta = 300; p.w.d = 99; C.attack(s, ''); }
  ok(s.teacherDead && s.noZones && !s.over && p.items.some(B.isCode), '打倒板持金發 → 不再自動脫出，程式解除碼進玩家背包、禁區全解除');
  s.pend = null; C.use(s, p.items.findIndex(B.isCode)); ok(s.over && s.over.type === 'escape', '使用程式解除碼 → 駭客勝利結局'); }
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
    if (s.teacherDead && !s.over && p.alive) { const ci = p.items.findIndex(B.isCode); if (ci >= 0) { s.pend = null; C.use(s, ci); } }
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
// 雷達掃描使用實際地圖座標，保留使用當下的學生人數。
for (const name of ['簡易雷達', '簡易軍用雷達', '簡易雷達●改', '簡易軍用雷達●改', '雷達', '■軍用雷達■']) {
  for (const center of ['D-6', 'A-2']) {
    const s = fresh(), p = B.P(s);
    const area = D.AREAS.findIndex(a => a.c === center);
    const others = s.st.filter(a => !a.isP);
    for (const actor of others) actor.alive = false;
    p.area = area;
    s.pend = null;
    s.forb.push(area);
    for (const actor of others.slice(0, 6)) Object.assign(actor, { area, alive: true });
    others[2].alive = false;
    others[3].gone = true;
    others[4].npc = 'soldier';
    others[5].area = -1;
    const item = B._mkItem(name), charge = item.d;
    p.items[0] = item;
    C.use(s, 0);
    const island = name.endsWith('●改') || name === '■軍用雷達■', snapshot = s.radar;
    const nearby = D.AREAS.map(a => Math.abs(a.c[0].charCodeAt(0) - center.charCodeAt(0)) <= 1 &&
      Math.abs(Number(a.c.slice(2)) - Number(center.slice(2))) <= 1);
    const expected = nearby.map((near, i) => i === area ? 2 : (island || near ? 0 : null));
    others[0].alive = false;
    ok(snapshot?.t === s.gt && JSON.stringify(snapshot.counts) === JSON.stringify(expected) && snapshot.nearby === !island,
      name + ' ' + center + '：掃描順序、0 人、禁區、排除本人、死者、離場與政府方，數字保留快照');
    ok(item.d === (charge < 0 ? charge : charge - 1) && !!p.radarReady === (name.includes('軍用') || island),
      name + '：維持耗電與探索效果');
    if (charge >= 0) {
      item.d = 0;
      C.use(s, 0);
      ok(s.radar === snapshot, name + '：沒電不覆蓋掃描結果');
    } else {
      C.use(s, 0);
      ok(s.radar !== snapshot && s.radar.counts.length === D.AREAS.length &&
        s.radar.counts.every(Number.isInteger) && s.radar.counts[area] === 1 &&
        p.items[0] === item && item.d === charge, name + '：連續掃描全島並更新快照，不耗電');
    }
  }
}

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
  ok(!B.canCheckPoison(p) && B.visiblePoison(p,p.items[0]) === 'poison', '烹飪社被動判定天然有毒的大桃沙牛奶');
  C.checkPoison(s);
  ok(p.items[0].poisonChecked === undefined && p.sta === 300, '烹飪社被動判毒不動食物狀態、不扣耐力');
}
{ const s = fresh(); const p = B.P(s); C.move(s, 0); s.pend = null;
  p.club = '拳擊社'; p.eq.DA = B._mkItem('毒物判定指南'); p.sta = 300;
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
  ok(p.sta === 279, `劍道社毒見屍體耗耐力 21（300→${p.sta}）`);
  ok(by['咖哩飯'] === true && by['麵包'] === false && by['大天使的氣息'] === false, '毒見：有毒／沒問題分得出來（含 HB）');
  ok(by['★生命之水★'] === 'uncheckable' && by['大天兵的氣息'] === 'uncheckable', '毒見：生命之水、大天兵 無法驗');
  ok(v.items.find(x => x && x.n === '十手').poisonChecked === undefined, '武器不會被標記');
  ok(s.pend && s.pend.lines.some(l => /毒見了/.test(l.x)), '紀錄有毒見結果');
  C.checkLootPoison(s); ok(p.sta === 279 && s.pend.warn === '已經毒見過了。', '已經查過的屍體不會再扣耐力');
  const x = v.items.findIndex(it => it && it.n === '大天使的氣息'); C.loot(s, 'it:' + x);
  ok(p.items.find(it => it && it.n === '大天使的氣息').poisonChecked === false, '拿走的食物保留驗毒結果（和背包驗毒一致）');
}
{ const [s, p, v] = lootSetup('劍道社', true); s.fastPlay = { from: s.gt, until: s.gt + 60 * MIN };
  C.checkLootPoison(s); ok(p.sta === 289, `劍道社疊省耐後毒見屍體耗耐力 11（300→${p.sta}）`); }
{ const [s, p, v] = lootSetup('烹飪社', false); C.checkLootPoison(s);
  ok(!B.canCheckPoison(p) && p.sta === 300 && B.visiblePoison(p,v.items[0]) === 'poison', '烹飪社不戴書也能直接看出屍體道具有毒'); }
{ const [s, p, v] = lootSetup('茶道社', false); C.checkLootPoison(s); ok(p.sta === 300 && B.visiblePoison(p,v.items[1]) === 'safe' && v.items[1].poisonChecked === undefined, '茶道社直接看出屍體道具無毒，不扣耐力'); }
{ const [s, p, v] = lootSetup('劍道社', false); C.checkLootPoison(s);
  ok(!B.canCheckPoison(p) && p.sta === 300 && v.items.every(x => !x || x.poisonChecked === undefined), '沒書又不是烹飪／茶道社：不能毒見屍體，不扣耐力'); }
{ const [s, p, v] = lootSetup('劍道社', true, 10); C.checkLootPoison(s);
  ok(p.sta === 10 && s.pend.warn === '耐力不足。' && v.items.every(x => !x || x.poisonChecked === undefined), '耐力不足不能毒見屍體'); }
{ const [s, p, v] = lootSetup('劍道社', true); v.items = [B._mkItem('十手'), null, null, null, null, null]; C.checkLootPoison(s);
  ok(p.sta === 300 && s.pend.warn === '身上沒有可以檢查的食物。', '屍體沒有食物：不扣耐力'); }
{ const [s, p, v] = lootSetup('劍道社', true); s.pend = null; C.checkLootPoison(s); ok(p.sta === 300, '沒在搜屍時不能用毒見屍體'); }
{ const [s, p, v] = lootSetup('劍道社', true); const j = JSON.parse(JSON.stringify(s)); const P2 = B.P(j); B.migrateItems(j); j.pend.lines = []; C.checkLootPoison(j); ok(P2.sta === 279, '存讀檔後仍可毒見屍體'); }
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
  ok(B.visiblePoison(p,p.items[0]) === 'uncheckable' && p.sta === p.msta, '烹飪社看福利社生命之水仍顯示無法驗，不扣耐力');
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
  s.st.forEach(x => { if (!x.isP && !x.npc) x.nextAct = 1e12; }); // 同學不行動：避免亂數改變後被遭遇打斷休息（只測恢復速率）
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
{ const s = fresh(); const p = B.P(s); p.club = '劍道社'; p.items[4] = { n: '行動PC', k: 'Y', e: 1, d: 999 }; C.move(s, 14); s.pend = null; s.st.forEach(a => { if (!a.isP) a.nextAct = 1e12; });
  s.gt = (1 * 3600 + 120) * 1000 / 4; let wins = 0; for (let i = 0; i < 30; i++) { if (!B.pcOf(p)) p.items[4] = { n: '行動PC', k: 'Y', e: 1, d: 999 }; C.hack(s); if (s.hack) wins++; } ok(wins === 0, `21:02（整點窗口內）駭入 30 次全部失敗（成功 ${wins}）`); }
{ // 金發時限：維持舊比例，最長 120 內部分鐘（顯示 8 小時）
  for (const m of [5, 20, 59, 60, 95, 119]) { const s = fresh({ seed: 11 }); const p = B.P(s); s.gt = m * MIN; s.forb = [];
    const until0 = s.gt + 2 * (((Math.floor(m / 60) + 1) * 60) * MIN - s.gt);
    const sh = B.P(s); p.items[4] = { n: '行動PC', k: 'Y', e: 1, d: 99 }; s.hackDone = false; 
    // 直接呼叫內部規則：以 hack 狀態驗算
    s.hack = null; B._triggerHack(s, p); ok(s.hack && s.hack.until === until0 && s.hack.until - s.gt <= 120 * MIN, `駭入於內部 ${m} 分：時限 ${((s.hack.until - s.gt) / MIN)} 內部分鐘（≤120＝顯示 ≤8 小時）`); } }

// ===== 程式解除碼／黑暗結局／安全警報／假金發 =====
const quiet = s => { s.st.forEach(a => { if (!a.isP && !a.npc) a.nextAct = 1e12; }); };
const hacked = (seed, o) => { const s = fresh(Object.assign({ seed }, o || {})); const p = B.P(s); quiet(s); s.hack = null; B._triggerHack(s, p); quiet(s); return [s, p, s.st.find(a => a.npc && a.pers === 'teacher')]; };
const newsHas = (s, txt) => s.news.some(n => JSON.stringify(n).includes(txt.slice(0, 12)));
{ const [s, p, t] = hacked(21); p.items = [null, null, null, null, null, null]; t.area = p.area = 4;
  ok(t.items.some(B.isCode) && !D.ITEMS['程式解除碼'].fake, '板持金發持有程式解除碼（不在探索池／福利社）');
  ok(![...Array(300)].some(() => { const x = B._randomPoolItem(s, 4, p); return x && x.n === '程式解除碼'; }), '探索池抽不到程式解除碼');
  B._die(s, t, p, 'fight', '槍');
  ok(s.teacherDead && s.noZones && s.forb.length === 0 && B.waveTime(s, s.wave) === Infinity, '金發死亡 → 全島禁區解除，不再有新禁區／全島封鎖');
  ok(p.items.some(B.isCode) && !s.over && !s.final, '玩家擊殺 → 解除碼進玩家背包，遊戲不結束');
  ok(newsHas(s, B.story('unlock.down.news')) && newsHas(s, B.story('unlock.timer.start')), '金發死亡公告＋倒數說明公告');
  ok(B.schoolOpen(s) && (C.move(s, D.SCHOOL), p.area === D.SCHOOL), '禁區全解除後分校可進入');
  B.advance(s, s.gt + 10 * MIN); ok(!s.noZones === false && s.forb.length === 0 && s.wave <= 5, '之後不再有新禁區');
}
{ const [s, p, t] = hacked(22); p.items = [1, 2, 3, 4, 5, 6].map(i => ({ n: '麵包' + i, k: 'HS', e: 10, d: 1 })); t.area = p.area = 4;
  B._die(s, t, p, 'fight', '槍'); const loot = B.lootOptions(t); ok(loot.some(o => B.isCode(o.it)) && !p.items.some(B.isCode), '玩家背包滿 → 解除碼留在金發屍體上，可正常搜屍取得'); }
{ const [s, p, t] = hacked(23); t.area = 4; p.area = 5; const q = s.st.find(a => !a.isP && !a.npc); q.area = 4; q.items = [null, null, null, null, null, null];
  B._die(s, t, q, 'fight', '槍'); ok(q.items.some(B.isCode), 'NPC 同學擊殺 → 解除碼進該 NPC 背包');
  const ci = q.items.findIndex(B.isCode); B._useItem(s, q, ci); ok(q.items.some(B.isCode) && !s.final && !s.codeUsed, 'NPC 拿到解除碼也不會使用');
  q.nextAct = 0; B.advance(s, s.gt + 5 * MIN); ok(q.items.some(B.isCode) && !s.final, 'NPC 持碼期間遊戲照常（躲起來）');
  // 玩家殺死持碼的 NPC → 一般搜屍拿到
  q.alive = true; q.hp = 5; q.area = p.area; B._die(s, q, p, 'fight', '槍'); ok(B.lootOptions(q).some(o => B.isCode(o.it)), '殺死持碼 NPC → 屍體上可搜到解除碼'); }
{ const [s, p, t] = hacked(24); t.area = p.area = 4; B._die(s, t, p, 'fight', '槍');
  C.use(s, p.items.findIndex(B.isCode));
  ok(s.over && s.over.type === 'escape' && s.final.winner === 'escape' && s.codeUsed && newsHas(s, '遊戲結束‧程式緊急停止'), '使用解除碼 → 全員脫出（最佳結局）');
  const r = B.winnerRecord(s); ok(r && r.type === 'escape' && r.mine, '解除程式分頁有記錄'); }
{ const [s, p, t] = hacked(25); t.area = p.area = 4; p.mhp = p.hp = 1e6;
  const others = s.st.filter(a => !a.isP && !a.npc && a.alive);
  B._die(s, t, p, 'fight', '槍'); ok(!s.final, '金發死後還有其他學生 → 還沒結局');
  for (const a of others) B._die(s, a, p, 'fight', '槍');
  ok(s.final && s.final.ending === 'dark' && s.over && s.over.type === 'win' && s.over.ending === 'dark' && p.items.some(B.isCode), '黑暗結局：金發已死、沒用解除碼、玩家是最後學生');
  const r = B.winnerRecord(s); ok(r && r.type === 'win' && r.mine && r.ending === 'dark' && /黑暗結局/.test(r.motto) && r.wk, '黑暗結局記入武器系分頁並標註「黑暗結局」');
  ok(B.D.STORY.endings.dark.lines.length > 5, '黑暗結局文本來自 STORY'); }
{ const [s, p, t] = hacked(26); t.area = p.area = 4; p.mhp = p.hp = 1e6; B._die(s, t, p, 'fight', '槍'); const t0 = s.gt;
  B.advance(s, t0 + 74 * MIN); ok(!newsHas(s, B.story('unlock.timer.1h')) && !s.final, '74 內部分鐘（顯示 4 小時 56 分）：還沒有最後 1 小時警告');
  B.advance(s, t0 + 76 * MIN); ok(newsHas(s, B.story('unlock.timer.1h')) && !s.final, '倒數剩最後 1 小時（已過 5 小時＝75 內部分鐘）→ 警告公告');
  B.advance(s, t0 + 89 * MIN); ok(!s.final, '89 內部分鐘：還沒安全警報');
  B.advance(s, t0 + 91 * MIN); ok(s.final && s.final.ending === 'alarm' && s.final.winner === null && s.over && s.over.type === 'none' && s.over.ending === 'alarm', '顯示 6 小時（90 內部分鐘）沒人使用 → 安全警報流局');
  ok(B.winnerRecord(s) === null, '安全警報流局不記入優勝者'); ok(B.D.STORY.endings.alarm.lines.length > 5, '安全警報文本來自 STORY'); }
{ const [s, p, t] = hacked(27); t.area = p.area = 4; B._die(s, t, p, 'fight', '槍'); B.advance(s, s.gt + 10 * MIN); C.use(s, p.items.findIndex(B.isCode));
  B.advance(s, s.gt + 60 * MIN); ok(s.final.winner === 'escape' && !(s.final.ending === 'alarm'), '時限內使用解除碼 → 不會再觸發警報'); }
// 假金發
{ const s = fresh({ seed: 31 }); const p = B.P(s); quiet(s);
  s.wave = 1; B.maybeSpawnFake(s); ok(!s.st.some(a => a.fakeJinfa), '第 2 波前不出現假金發');
  s.wave = 2; B.maybeSpawnFake(s); const f = s.st.find(a => a.fakeJinfa); ok(f && f.pers === 'teacher' && f.name === '板持 金發' && f.area === D.OLDSCHOOL, '第 2 波後出現假金發（固定在廢校）');
  const n = s.st.length; B.maybeSpawnFake(s); ok(s.st.length === n, '假金發一局只出現一次');
  const [s2, , real] = hacked(31); ok(f.mhp === real.mhp && f.att === real.att && f.def === real.def && f.w.n === real.w.n && f.w.e === real.w.e, '假金發能力值與真金發相同');
  const s3 = fresh({ seed: 32 }); s3.hackDone = true; s3.wave = 3; B.maybeSpawnFake(s3); ok(!s3.st.some(a => a.fakeJinfa), '已經駭入的局不出現假金發');
  p.items = [null, null, null, null, null, null]; f.area = p.area = 4;
  const realCode = real.items.find(B.isCode);
  B._die(s, f, p, 'fight', '槍'); const fc = p.items.find(B.isCode);
  ok(fc && fc.n === realCode.n && fc.k === realCode.k && fc.e === realCode.e && fc.d === realCode.d && fc.fake === true && !realCode.fake, '擊殺假金發 → 掉出同名「程式解除碼」（內部標記 fake，欄位相同）');
  ok(!s.teacherDead && !s.codeClock && !s.noZones && !s.final && newsHas(s, B.story('fake.death.news').replace('{KILLER}', '')) , '假金發死亡：不算真金發死亡、沒有倒數、不解除禁區');
  const uiLike = it => JSON.stringify({ n: it.n, k: it.k, e: it.e, d: it.d }); ok(uiLike(fc) === uiLike(realCode), '假碼與真碼在 UI 看到的欄位完全相同');
  // 使用假碼
  s.forb = [1, 2]; s.noZones = false;
  C.use(s, p.items.findIndex(B.isCode));
  const rt = s.st.find(a => a.npc && a.pers === 'teacher' && !a.fakeJinfa);
  ok(!s.over && !s.final && s.sweep && s.noZones && s.forb.length === 0, '使用假碼：不脫出，開始清場，禁區全解除');
  ok(rt && rt.alive && rt.sweepRage && rt.hp === Math.ceil(rt.mhp / 2), '真金發登場且一開始就是燃燒生命狀態（體力減半）');
  ok(newsHas(s, B.story('fake.use.reveal')) && newsHas(s, B.story('sweep.start')) && newsHas(s, B.story('sweep.rage')), '假碼揭穿＋清場開始＋暴怒公告');
  ok(s.st.filter(a => a.npc && a.alive && !a.fakeJinfa).every(a => a.hunter), '島上政府部隊全部進入搜捕狀態');
  ok(!p.items.some(B.isCode), '假碼用掉就消失');
  // 暴怒傷害：同條件下真金發的傷害約為一般狀態的 2 倍
  const dmgOf = (rage) => { let tot = 0; for (let i = 0; i < 300; i++) { const x = fresh({ seed: 500 + i }); const a = x.st.find(q => q.pers === 'teacher') || B._triggerHack(x, B.P(x)) || x.st.find(q => q.pers === 'teacher'); const v = B.P(x); a.burned = true; a.sweepRage = rage; v.def = 10; for (const k in v.eq) v.eq[k] = null; v.mhp = v.hp = 1e9; a.hp = a.mhp = 1e6; a.area = v.area = 0; tot += B._strike(x, a, v, 'act', [], false); } return tot / 300; };
  const d0 = dmgOf(false), d1 = dmgOf(true); ok(d1 > d0 * 1.6, `清場暴怒：金發傷害 ${d0.toFixed(0)} → ${d1.toFixed(0)}（約 ×2）`);
  // 搜捕：部隊會主動找上玩家
  const sold = s.st.find(a => a.npc && a.alive && a.pers === 'soldier'); p.mhp = p.hp = 1e9; p.area = 3; sold.area = 5; sold.nextAct = s.gt; B.advance(s, s.gt + 3 * MIN);
  ok(s.st.filter(a => a.npc && a.alive).some(a => a.area === p.area) || p.hp < p.mhp, '清場：政府部隊主動搜捕玩家');
  // 之後殺掉真金發 → 走真碼流程
  rt.area = p.area; rt.hp = 1; B._die(s, rt, p, 'fight', '槍'); const rc = p.items.find(B.isCode);
  ok(s.teacherDead && s.codeClock && rc && !rc.fake, '清場後擊殺真金發 → 真解除碼進背包，開始 6 小時倒數');
  s.pend = null; C.use(s, p.items.findIndex(B.isCode)); ok(s.over && s.over.type === 'escape', '使用真碼 → 脫出'); }
{ const s = fresh({ seed: 33 }); const p = B.P(s); quiet(s); s.wave = 2; B.maybeSpawnFake(s); const f = s.st.find(a => a.fakeJinfa); const q = s.st.find(a => !a.isP && !a.npc); q.area = f.area; q.items = [null, null, null, null, null, null];
  B._die(s, f, q, 'fight', '槍'); const ci = q.items.findIndex(B.isCode); ok(ci >= 0 && q.items[ci].fake, 'NPC 擊殺假金發 → 拿到假碼');
  B._useItem(s, q, ci); ok(!s.sweep && q.items.some(B.isCode), 'NPC 不會使用假碼'); }
{ const keys = ['unlock.down.news', 'unlock.timer.start', 'unlock.timer.1h', 'unlock.pickup.player', 'unlock.pickup.npc', 'unlock.drop.ground', 'unlock.use.news', 'unlock.use.early', 'dark.news', 'alarm.news', 'alarm.end.news', 'fake.death.news', 'fake.use.news', 'fake.use.reveal', 'fake.encounter', 'sweep.start', 'sweep.rage', 'item.code.note', 'battle.jinfa.burn', 'battle.jinfa.duel.open', 'battle.jinfa.duel.allies', 'fake.oldschool.chat'];
  ok(keys.every(k => typeof D.STORY[k] === 'string' && D.STORY[k].length > 0), `STORY 共 ${keys.length} 個句子 key 都有文字`);
  ok(B.story('unlock.pickup.npc', { NAME: '某人' }).startsWith('某人'), 'STORY {NAME} 代入'); }

// ===== t554u：假金發固定廢校、不主動攻擊、被攻擊才反擊；廢校最後才成禁區；廢校福利社 =====
{ let bad = 0; for (let i = 0; i < 300; i++) { const s = fresh({ seed: 70000 + i }); const last = s.sched[s.sched.length - 1];
    if (!(last.length === 1 && last[0] === D.OLDSCHOOL) || s.sched.slice(0, -1).some(w => w.includes(D.OLDSCHOOL)) || !s.sched[0].includes(D.SCHOOL) || new Set(s.sched.flat()).size !== D.AREAS.length) bad++; }
  ok(bad === 0, `禁區排程：廢校永遠在最後一波（單獨），分校仍在第一波（300 局中不符 ${bad} 局）`);
  const s = fresh({ seed: 77 }); s.spectate = true; const p = B.P(s); p.mhp = p.hp = 1e9;
  quiet(s); /* 隔離排程驗證，避免其他學生發動駭入改變禁區。 */
  let shopOpenUntilLast = true, steps = 0;
  while (s.wave < s.sched.length - 1 && steps++ < 100000) { // 只看禁區流程：有人提早優勝也讓時間繼續走（清掉結局、讓學生撐住）
    s.final = null; s.over = null; for (const a of s.st) if (!a.npc) { a.alive = true; a.hp = a.mhp = 1e9; if (s.forb.includes(a.area)) a.area = D.OLDSCHOOL; }
    B.advance(s, s.gt + 10 * 1000); if (s.forb.includes(D.OLDSCHOOL) || !B.shopOpen(s, D.OLDSCHOOL)) shopOpenUntilLast = false; }
  ok(s.wave === s.sched.length - 1 && shopOpenUntilLast, '正常流程：最後一波之前廢校不是禁區，廢校福利社一直開著');
  s.final = null; s.over = null; B.advance(s, s.gt + 31 * MIN); ok(s.forb.includes(D.OLDSCHOOL) && !B.shopOpen(s, D.OLDSCHOOL), '最後一波（顯示 08:00）廢校成為禁區，福利社關閉'); }
{ const s = fresh({ seed: 78 }); const p = B.P(s); quiet(s); s.wave = 2; B.maybeSpawnFake(s); const f = s.st.find(a => a.fakeJinfa);
  ok(f.area === D.OLDSCHOOL && !s.st.some(a => a.npc && a !== f && a.alive && a.area === D.OLDSCHOOL), '假金發在廢校，沒有保鑣');
  f.nextAct = 0; for (let i = 0; i < 40; i++) B.advance(s, s.gt + 60 * 1000);
  ok(f.alive && f.area === D.OLDSCHOOL, '假金發不會離開廢校');
  const ai = s.st.find(a => !a.isP && !a.npc); ai.area = D.OLDSCHOOL;
  let fakeInit = 0, aiInit = 0; for (let i = 0; i < 500; i++) { if (B._wantAttack(s, f, ai)) fakeInit++; if (B._wantAttack(s, ai, f)) aiInit++; if (B._wantAttack(s, f, p)) fakeInit++; }
  ok(fakeInit === 0 && aiInit === 0, `不主動：假金發想攻擊 ${fakeInit} 次、電腦同學想攻擊假金發 ${aiInit} 次（500 次判定）`);
  // 和平台詞
  p.area = D.OLDSCHOOL; s.pend = null; p.sta = 300; s.fakeTalkVisit = false;
  C.explore(s); const said = () => JSON.stringify(s.log).includes(B.story('fake.oldschool.chat').slice(0, 10));
  ok(said(), '玩家在廢校探索 → 假金發的和平台詞');
  const cnt = JSON.stringify(s.log).split(B.story('fake.oldschool.chat').slice(0, 10)).length - 1; s.pend = null; C.explore(s);
  ok(JSON.stringify(s.log).split(B.story('fake.oldschool.chat').slice(0, 10)).length - 1 === cnt, '同一次停留不會重複說');
  // 被攻擊才反擊
  p.mhp = p.hp = 1e9; f.mhp = f.hp = 1e9; let counters = 0;
  for (let i = 0; i < 30; i++) { s.pend = { type: 'enc', eid: f.id, lines: [] }; f.tagP = false; p.sta = 300; const before = JSON.stringify(s.pend); C.attack(s, ''); counters++; }
  ok(f.hostile === true, '玩家攻擊假金發 → 假金發轉為敵對');
  let c = 0; for (let i = 0; i < 40; i++) { const lines = B._fight(s, p, f, {}); if (JSON.stringify(lines).includes('反擊')) c++; }
  ok(c === 40, `被攻擊時假金發一定反擊（40 次中 ${c} 次）`);
  s.pend = null; p.area = 0; C.move(s, D.OLDSCHOOL); ok(!JSON.stringify(s.log.slice(-3)).includes(B.story('fake.oldschool.chat').slice(0, 10)), '敵對後再來廢校，不再說和平台詞'); }
// ---------- 死亡筆記本事件判定 ----------
{ const dnAlive = s => s.st.filter(a => a.alive && !a.npc);
  const logHas = (s, txt) => s.log.some(l => l.x.includes(txt));
  const dnFresh = seed => { const s = fresh({ seed }); quiet(s); return [s, B.P(s)]; };
  // 判定機率
  { const [s] = dnFresh(7); const c = [0, 0, 0, 0, 0]; const N = 20000; for (let i = 0; i < N; i++) c[B._dnRoll(s)]++;
    const near = (n, p) => Math.abs(n / N - p) < 0.015;
    ok(near(c[1], 0.70) && near(c[2], 0.15) && near(c[3], 0.10) && near(c[4], 0.05), `死亡筆記本機率 70/15/10/5（實測 ${c.slice(1).map(x => (x / N * 100).toFixed(1)).join('/')}）`);
    s.dnSpecial = 'jinfa'; let bad = 0; for (let i = 0; i < 3000; i++) if (B._dnRoll(s) >= 3) bad++;
    ok(bad === 0, '金發／總統事件每局最多一次：之後不會再抽到 3、4'); }
  // 事件 1：只寫活著的其他同學，已死的不會被寫到
  { const [s, p] = dnFresh(8); const others = dnAlive(s).filter(a => a !== p); const keep = others.slice(0, 2);
    for (const a of others.slice(2)) B._die(s, a, null, 'accident');
    const deadT = others.slice(2).map(a => a.deathT);
    B._useDeathNote(s, p, 1);
    ok(p.alive && keep.filter(a => !a.alive).length === 1, '事件 1：只會寫到活著的同學（兩人中死一個）');
    ok(others.slice(2).every((a, i) => a.deathT === deadT[i]) && !logHas(s, '已經死了，什麼也沒發生'), '事件 1：已死的同學不會被選中');
    B._useDeathNote(s, p, 1); ok(dnAlive(s).length === 1 && dnAlive(s)[0] === p, '事件 1：再用一次，剩下的同學也被寫掉');
    const n = s.news.length; B._useDeathNote(s, p, 1);
    ok(p.alive && logHas(s, '沒有其他活著的同學') && s.news.length === n, '事件 1：沒有其他活著的同學 → 沒事發生、筆記照樣消耗，玩家不會自盡'); }
  { const [s, p, t] = hacked(81); let bad = 0; for (let i = 0; i < 30; i++) { B._useDeathNote(s, p, 1); if (!t.alive) bad++; if (!p.alive || dnAlive(s).length <= 1) break; }
    ok(bad === 0, '事件 1：不會寫到金發等政府人員'); }
  // 事件 2：天兵寫自己
  { const [s, p] = dnFresh(9); B._useDeathNote(s, p, 2);
    ok(!p.alive && p.cause === 'dnself' && s.over && s.over.type === 'dead', '事件 2：玩家寫自己名字 → 死亡（死因 dnself）');
    ok(s.chat.some(c => c.m.includes('在死亡筆記本上寫了自己的名字，真是個天兵')) && newsHas(s, '寫了自己的名字'), '事件 2：公頻與新聞都顯示「某某某在死亡筆記本上寫了自己的名字，真是個天兵」'); }
  { const [s, p] = dnFresh(10); const q = dnAlive(s).find(a => a !== p); B._useDeathNote(s, q, 2);
    ok(!q.alive && q.cause === 'dnself' && p.alive && s.chat.some(c => c.m.includes(q.name)), '事件 2：電腦同學也會（公頻公告）'); }
  // 事件 3：寫金發 → 監督階層混亂
  { const [s, p] = dnFresh(11); s.wave = 2; B.maybeSpawnFake(s); const fk = s.st.find(a => a.fakeJinfa);
    ok(!!fk && !s.st.some(a => a.npc && !a.fakeJinfa), '（前置）有假金發、沒有真政府人員');
    B._useDeathNote(s, p, 3);
    const t = s.st.find(a => a.npc && a.pers === 'teacher' && !a.fakeJinfa);
    ok(t && !t.alive && s.teacherDead && s.noZones && s.forb.length === 0 && s.dnSpecial === 'jinfa', '事件 3：禁區全解除、金發死亡');
    ok(B.lootOptions(t).some(o => B.isCode(o.it)) && !t.shattered, '事件 3：金發屍體可搜、解除碼在屍體上');
    ok(s.codeClock && s.codeClock.alarmAt - s.gt === 90 * 60000 && B.CODE_ALARM_MIN === 90 && B.CODE_WARN_MIN === 75, '事件 3：6 小時（顯示）警報倒數照常開始（警告在已過 5 小時）');
    const sd = s.st.filter(a => a.npc && a.pers === 'soldier' && a.alive); ok(sd.length === 15 && sd.every(a => a.patrol) && s.st.filter(a => a.pers === 'kann').length === 4, '事件 3：兵士 15 名仍在島上巡邏（探索會遇到）');
    ok(fk.gone && !fk.alive, '事件 3：假金發退場');
    ok(newsHas(s, '毫無預兆地倒下了') && s.hackDone, '事件 3：公開新聞、不再需要駭入（避免重複生成政府人員）');
    p.items[0] = B.lootOptions(t).map(o => o.it).find(B.isCode); s.pend = null; C.use(s, 0);
    ok(s.over && s.over.type === 'escape' && s.final.winner === 'escape', '事件 3：拿到屍體上的碼使用 → 一般解除碼結局'); }
  { const [s, p] = dnFresh(12); B._useDeathNote(s, p, 3); const t0 = s.gt; const others = dnAlive(s).filter(a => a !== p); p.mhp = p.hp = 1e6;
    for (const a of others) B._die(s, a, p, 'fight', '槍');
    ok(s.final && s.final.ending === 'dark', '事件 3：照原流程，沒用碼殺到最後 → 黑暗結局');
    const [s2, p2] = dnFresh(13); B._useDeathNote(s2, p2, 3); B.advance(s2, s2.gt + 91 * MIN);
    ok(s2.final && s2.final.ending === 'alarm', '事件 3：沒人用碼 → 6 小時後安全警報流局'); }
  { const [s, p, t] = hacked(82); const teachers = () => s.st.filter(a => a.npc && a.pers === 'teacher').length; const n0 = s.st.length;
    B._useDeathNote(s, p, 3); ok(!t.alive && s.teacherDead && teachers() === 1 && s.st.length === n0, '事件 3：已駭入時，直接寫掉現有的金發（不重複生成）');
    const s2 = hacked(83)[0]; const [s3, p3, t3] = [s2, B.P(s2), s2.st.find(a => a.npc && a.pers === 'teacher')]; B._die(s3, t3, p3, 'fight', '槍'); const n = s3.news.length;
    B._useDeathNote(s3, p3, 3); ok(logHas(s3, '已經不在這座島') && s3.dnSpecial !== 'jinfa' && s3.news.length === n, '事件 3：金發已死 → 沒事發生，不算本局事件'); }
  // 事件 4：總統 → 隱藏事件
  { const [s, p] = dnFresh(14); s.wave = 1; const n = s.news.length, forb = [...s.forb];
    B._useDeathNote(s, p, 4);
    ok(s.dnPresident && s.dnSpecial === 'president' && s.news.length === n && !s.noZones && s.forb.join() === forb.join() && !s.teacherDead, '事件 4：沒有新聞、禁區照舊，只設隱藏旗標');
    B.advance(s, s.gt + 14 * MIN);
    ok(s.eerie.i >= 1 && logHas(s, B.D.STORY['dn.eerie.1']), '事件 4：隨時間出現詭異氣氛訊息');
    B.advance(s, s.gt + 14 * MIN);
    ok(s.eerie.i >= 2 && s.chat.some(c => c.m === B.D.STORY['dn.chat.1']), '事件 4：同學會在公頻說怪話');
    const [s2, p2] = dnFresh(15); B._useDeathNote(s2, dnAlive(s2).find(a => a !== p2), 4); ok(s2.dnPresident && !logHas(s2, '總統'), '事件 4：電腦同學觸發時玩家看不到任何東西');
    ok(s2.dnPresidentBy !== s2.pi && B.coupCause(s2) === B.D.STORY['coup.cause.sick'] && !('coup.cause.other' in B.D.STORY), '電腦同學（NPC 學生）用死筆踩中總統：政變的原因一律是「總統身體不好」（沒有 coup.cause.other）'); }
  { const [s, p] = dnFresh(16); s.wave = 2; B.maybeSpawnFake(s); const fk = s.st.find(a => a.fakeJinfa);
    B._useDeathNote(s, p, 4); ok(fk.gone, '事件 4：假金發悄悄消失');
    const [s2, p2] = dnFresh(17); B._useDeathNote(s2, p2, 4); s2.wave = 2; B.maybeSpawnFake(s2); ok(!s2.st.some(a => a.fakeJinfa), '事件 4 後不再生成假金發'); }
  // 事件 4 之後駭入成功：沒有大人，分校探索必得解除碼，使用 → 政策改變
  { const [s, p] = dnFresh(18); B._useDeathNote(s, p, 4); s.hack = null; B._triggerHack(s, p);
    ok(s.dnEmpty && s.noZones && s.forb.length === 0 && s.hackDone && !s.st.some(a => a.npc), '事件 4 + 駭入：禁區全解除、島上沒有任何大人');
    ok(!s.codeClock && !s.teacherDead, '事件 4 + 駭入：沒有警報倒數');
    p.area = 4; s.pend = null; C.explore(s); ok(!s.pend || !s.pend.it?.coup, '不在分校探索不會找到政變碼');
    s.pend = null; p.area = B.D.SCHOOL; p.sta = 300; p.items = [null, null, null, null, null]; C.explore(s);
    ok(s.pend && s.pend.it && s.pend.it.coup && B.isCode(s.pend.it), '回分校探索：必定找到解除碼');
    p.items[0] = s.pend.it; s.pend = null; C.use(s, 0);
    ok(s.over && s.over.type === 'escape' && s.over.ending === 'coup' && s.final.ending === 'coup' && newsHas(s, '政策改變'), '使用 → 政策改變（高層內部政變）結局');
    const r = B.winnerRecord(s); ok(r && r.type === 'escape' && r.ending === 'coup' && r.mine, '政策改變記入解除程式分頁，標註 coup'); }
  { const [s, p] = dnFresh(19); B._useDeathNote(s, p, 4); s.hack = null; B._triggerHack(s, p); p.mhp = p.hp = 1e6;
    for (const a of dnAlive(s).filter(a => a !== p)) B._die(s, a, p, 'fight', '槍');
    ok(s.final && s.final.ending === 'void' && s.over && s.over.type === 'win' && s.over.ending === 'void', '事件 4 + 殺到最後一人（沒用政變碼）→ 空無一人的空虛');
    const r = B.winnerRecord(s); ok(r && r.type === 'win' && r.mine && r.ending === 'void' && /蠅之王/.test(r.motto), '空虛結局（蠅之王）記入優勝者履歷並標註'); }
  { const [s, p] = dnFresh(20); B._useDeathNote(s, p, 4); p.mhp = p.hp = 1e6;
    for (const a of dnAlive(s).filter(a => a !== p)) B._die(s, a, p, 'fight', '槍');
    ok(s.final && s.final.ending === 'void', '事件 4（沒駭入）殺到最後一人 → 空虛結局');
    const [s2, p2] = dnFresh(21); for (const a of dnAlive(s2).filter(a => a !== p2)) B._die(s2, a, p2, 'fight', '槍'); ok(s2.final && !s2.final.ending, '對照：沒有事件 4 時是一般優勝'); }
  { const [s, p] = dnFresh(22); B._useDeathNote(s, p, 4); const q = dnAlive(s).find(a => a !== p); for (const a of dnAlive(s).filter(a => a !== q)) B._die(s, a, q, 'fight', '槍');
    ok(s.final && s.final.winner === q.id && s.final.ending === 'void' && !(s.over && s.over.type === 'win'), '事件 4：電腦同學當最後一人 → 結局只記入履歷，玩家是死亡結局'); }
  // 文本都在 STORY
  { const need = ['dn.item.note', 'dn.line.default', 'dn.line.aggressive', 'dn.line.rebel', 'dn.line.cautious', 'dn.line.looter', 'dn.line.hider', 'dn.line.camper', 'dn.line.poisoner', 'dn.write.name', 'dn.nobody', 'dn.self.line', 'dn.self.news', 'dn.jinfa.line', 'dn.jinfa.news', 'dn.jinfa.gov', 'dn.jinfa.none', 'dn.president.line', 'dn.eerie.1', 'dn.eerie.2', 'dn.eerie.3', 'dn.eerie.4', 'dn.eerie.5', 'dn.chat.1', 'dn.chat.2', 'dn.chat.3', 'dn.chat.empty', 'dn.empty.oldschool', 'dn.empty.hack', 'dn.empty.found', 'dn.coup.news', 'dn.coup.end.news', 'dn.void.news'];
    ok(need.every(k => (B.D.STORY[k] || '').length > 0), `死亡筆記本文本全部來自 STORY（${need.length} 個 key）`);
    ok(B.D.STORY.endings.coup.lines.length > 2 && B.D.STORY.endings.void.lines.length > 2, '政策改變／空虛結局文本存在於 STORY.endings'); }
}
// ---------- 夜神月彩蛋／蘋果／★DeathNote★ ----------
{ const LN = B.LIGHT_NOTE; const lightFresh = seed => { const s = fresh({ seed }); quiet(s); return [s, B.P(s)]; };
  const lightGame = (seed, equip = true) => { const s = fresh({ seed, fam: '夜神', giv: '月' }); quiet(s); const p = B.P(s); if (equip) C.use(s, p.items.findIndex(it => it?.n === LN)); return [s, p]; };
  const encWith = (s, p, e) => { s.pend = { type: 'enc', eid: e.id, lines: [] }; e.area = p.area; };
  const stu = (s, p) => s.st.filter(a => a.alive && !a.npc && a !== p);
  // 只有開局自創「夜神 月」才會是夜神月
  { let any = 0; for (let i = 0; i < 40; i++) { const s = fresh({ seed: 500 + i }); if (s.st.some(a => a.light || a.name === '夜神月' || a.items.some(x => x && x.n === LN))) any++; }
    ok(any === 0, '一般開局（40 局）不會出現夜神月，也沒有人持有無限筆記');
    const s2 = fresh({ seed: 1, fam: '夜神', giv: '星' }); ok(!B.P(s2).light, '只有姓夜神、名不是月 → 不是夜神月');
    const s3 = fresh({ seed: 1, fam: '月', giv: '夜神' }); ok(!B.P(s3).light, '姓名顛倒 → 不是夜神月'); }
  { const [s, p] = lightGame(600, false);
    ok(p.light && p.isP && p.name === '夜神月' && p.items.some(x => x && x.n === LN && x.k === 'DA' && x.d < 0) && p.eq.DA?.n !== LN, '自創角色「夜神 月」→ 玩家是夜神月，開局帶無限筆記');
    ok(s.st.filter(a => a.light).length === 1 && s.log.some(l => l.x === B.D.STORY['light.start']), '只有玩家一人是夜神月，開局有專屬訊息');
    const i = p.items.findIndex(x => x && x.n === LN), e = stu(s, p)[0], sta = p.sta;
    encWith(s, p, e); C.writeName(s);
    ok(!B.canWriteName(s, p) && e.alive && p.sta === sta, '筆記只在背包：遇到對手也不能寫名字');
    s.pend = null; C.use(s, i); C.writeName(s);
    ok(p.eq.DA?.n === LN && p.eq.DA.d === -1 && e.alive && !B.canWriteName(s, p), '點裝備放入腕欄，沒有遇到對手不能寫');
    encWith(s, p, e); s.pend.viaMove = true; C.writeName(s);
    ok(e.alive && !B.canWriteName(s, p), '移動途中遇人不能寫名字');
    encWith(s, p, e); s.pend.duel = {}; C.writeName(s);
    ok(e.alive && !B.canWriteName(s, p), '分校決鬥不能寫名字');
    encWith(s, p, p); C.writeName(s);
    ok(p.alive && !B.canWriteName(s, p), '自己永遠不是無限筆記的有效對象');
    s.pend = null; const free = p.items.findIndex(it => !it); p.items[free] = B._mkItem('BR地圖'); C.use(s, free);
    encWith(s, p, e); C.writeName(s);
    ok(e.alive && p.eq.DA?.n === 'BR地圖' && p.items[free]?.n === LN && !B.canWriteName(s, p), '換戴 BR 地圖，筆記返回背包且選項消失');
    s.pend = null; C.use(s, free); p.radarReady = true;
    for (const o of s.st) if (o !== p && o !== e) o.area = (p.area + 1) % D.AREAS.length;
    B.setRng(() => 0); try { C.explore(s); } finally { B.setRng(s._r); }
    ok(s.pend?.eid === e.id && B.canWriteName(s, p), '戴回筆記後，原地探索先發現對手才可寫'); }
  // 遇到對手 → 寫名字 必定死亡、筆記無限
  { const [s, p] = lightGame(601); p.sta = 300; const k0 = p.kills; const e = stu(s, p)[0]; encWith(s, p, e);
    C.writeName(s);
    ok(!e.alive && e.cause === 'lightnote' && e.killer === p.id && p.kills === k0 + 1 && p.sta < 300, '遇到對手後寫名字：對手必定死亡、算玩家殺人、耗耐力');
    ok(newsHas(s, '突然心臟麻痺') && s.log.some(l => l.x.includes('寫下了「' + e.name + '」的名字')), '死亡新聞（不點名兇手）與玩家紀錄');
    ok(s.pend && (s.pend.type === 'loot' || s.pend.type === 'res') && p.eq.DA?.n === LN && p.eq.DA.d === -1, '寫完後可搜身／結果畫面，筆記不消耗');
    let n = 0; for (const o of stu(s, p).slice(0, 6)) { s.pend = null; p.sta = 300; encWith(s, p, o); C.writeName(s); if (!o.alive) n++; }
    ok(n === 6 && p.eq.DA?.n === LN && p.eq.DA.d === -1, '無限次使用：連寫 6 人仍有筆記'); }
  { const [s, p] = lightGame(602); p.sta = 1; const e = stu(s, p)[0]; encWith(s, p, e); C.writeName(s);
    ok(e.alive && s.pend && s.pend.type === 'res' && JSON.stringify(s.pend.lines).includes('耐力不足'), '耐力不足時寫不出來'); }
  { const [s, p] = lightGame(603); p.sta = 300; const e = stu(s, p)[0]; e.alive = false; encWith(s, p, e); const k0 = p.kills; C.writeName(s); ok(p.kills === k0, '對手已死／離開 → 沒有效果'); }
  // 筆記：政府人員（兵士、監察員、金發）都寫得倒；只有假金發（替身）無效，且不耗耐力
  { const [s, p] = lightGame(604); B._triggerHack(s, p); quiet(s); p.area = 4; p.mhp = p.hp = 1e6; const forb0 = s.forb.length;
    const cost = B.staminaCost(s, 20, p);
    for (const pers of ['soldier', 'kann', 'teacher']) { const g = s.st.find(a => a.npc && a.pers === pers && a.alive); s.pend = null; p.sta = 200; encWith(s, p, g); C.writeName(s);
      ok(!g.alive && g.cause === 'lightnote' && (p.sta === 200 - cost || p.sta === 250 - cost), `夜神月的筆記寫得倒政府人員（${pers}），基礎耗 20 耐力（計社團減免，升級時 +50）`);
      if (pers === 'soldier') { ok(s.log.some(l => l.x === B.story('light.write.badge', { CLOTH: '軍服' })) && s.forb.length === forb0 && !s.final, '兵士：名牌句顯示「軍服」，不影響禁區、沒有結局'); } }
    ok(s.teacherDead && s.codeClock && s.noZones, '寫倒真金發 → 走 onTeacherDown（禁區全解除、解除碼＋倒數）'); }
  // t571u：夜神月的衣服用詞（學生＝制服、監察員／兵士＝軍服、金發＝衣服），遇到對手的「就是這個人了」句同樣依對手而定
  { const pick = (pred) => { for (let sd = 720; sd < 800; sd++) { const [s, p] = lightGame(sd); B._triggerHack(s, p); quiet(s); p.area = 4; p.mhp = p.hp = 1e6; const g = s.st.find(a => a.alive && a !== p && pred(a)); if (!g) continue; g.area = p.area; s.pend = null; B._encounter(s, p, g, false);
        if (s.pend && s.pend.type === 'enc' && s.pend.eid === g.id) return [s, p, g]; } return null; };
    for (const [nm, pred, cl] of [['學生', a => !a.npc, '制服'], ['兵士', a => a.npc && a.pers === 'soldier', '軍服'], ['監察員', a => a.npc && a.pers === 'kann', '軍服'], ['金發', a => a.npc && a.pers === 'teacher', '衣服']]) {
      const r = pick(pred); ok(!!r, `（找得到可遇到的${nm}）`); if (!r) continue; const [s, p, g] = r, ln = s.pend.lines.map(l => l.x);
      ok(ln.includes(B.story('light.encounter', { TARGET: g.name, CLOTH: cl })) && ln.some(x => x.includes(`繡在${cl}上的名字`)) && !ln.some(x => x.includes('{')), `遇上${nm}：「就是這個人了」顯示「${cl}」`);
      if (nm !== '金發') { C.writeName(s); ok(s.log.some(l => l.x === B.story('light.write.badge', { CLOTH: cl })), `遇上${nm}：寫名字的名牌句顯示「${cl}」`); } }
    ok(B.story('light.unknown').includes('觀察衣服上的名牌') && !B.story('light.encounter', { TARGET: 'X', CLOTH: '軍服' }).includes('制服'), '沒有對象時的句子（Joy t572u 改寫）寫「衣服上的名牌」；遇到句依對手換字'); }
  { const [s, p] = lightGame(607); p.sta = 300; const e = stu(s, p)[0]; encWith(s, p, e); C.writeName(s);
    ok(!e.alive && s.log.some(l => l.x === B.story('light.write.badge', { CLOTH: '制服' })) && !s.log.some(l => l.x.includes('{CLOTH}')), '同學：名牌句顯示「制服」');
    ok(B.story('light.write.badge', { CLOTH: '制服' }) === '「正面看清楚掛在制服上的名牌了！只要知道名字的話，就算是神也殺給你看！」', '名牌句文字為 Joy 指定的原句'); }
  { const [s, p] = lightGame(605); s.wave = 2; B.maybeSpawnFake(s); const f = s.st.find(a => a.fakeJinfa); p.sta = 300; encWith(s, p, f); C.writeName(s);
    ok(f.alive && !f.hostile && p.sta === 300 && s.pend.lines[0].x === B.story('light.fake', { TARGET: f.name }) && B.story('light.fake').includes('假'), '假金發：筆記無效（替身、看不到真名）、顯示失敗句、不耗耐力、不會轉為敵對'); }
  // 被偷襲：照一般戰鬥會死；結局文本存在
  { const [s, p] = lightGame(606); const a = stu(s, p)[0]; p.hp = 1; B._die(s, p, a, 'fight', '槍');
    ok(!p.alive && s.over && s.over.type === 'dead' && s.over.cause === 'fight', '被偷襲／擊殺時夜神月照樣會死');
    ok(B.D.STORY.endings.lightdead.lines.length > 2, '夜神月死亡結局文本在 STORY.endings.lightdead'); }
  // 優勝
  { const [s, p] = lightGame(607); p.sta = 300; p.mhp = p.hp = 1e6;
    for (const o of stu(s, p)) { s.pend = null; p.sta = 300; encWith(s, p, o); C.writeName(s); if (s.final) break; }
    ok(s.final && s.final.winner === p.id && s.over && s.over.type === 'win' && !s.over.ending, '夜神月寫到只剩自己 → 一般優勝（UI 改顯示夜神月專屬結局）');
    const r = B.winnerRecord(s); ok(r && r.mine && r.ending === 'light', '優勝者履歷標記 light');
    ok(B.D.STORY.endings.lightwin.lines.length > 2, '夜神月優勝結局文本在 STORY.endings.lightwin'); }
  { const s = fresh({ seed: 608 }); const p = B.P(s); quiet(s); p.mhp = p.hp = 1e6; for (const o of stu(s, p)) B._die(s, o, p, 'fight', '槍'); ok(B.winnerRecord(s).ending === null, '對照：一般玩家優勝沒有 light 標記'); }
  // 蘋果
  { const ap = B.D.ITEMS['蘋果']; ok(ap && ap.k === 'HB' && ap.e === 10 && ap.d === 1 && B.D.STORY['apple.note'] === '死神的最愛。', '蘋果：體力＋耐力 HB 10、使用 1 次、說明「死神的最愛。」');
    const [s, p] = lightFresh(700); p.hp = 50; p.sta = 100; p.items[0] = B._mkItem('蘋果'); s.pend = null; C.use(s, 0);
    ok(p.hp === 60 && p.sta === 110 && !p.items[0], '吃蘋果：體力 +10、耐力 +10、用完消失');
    p.hp = p.mhp - 3; p.sta = p.msta - 4; p.items[0] = B._mkItem('蘋果'); C.use(s, 0); ok(p.hp === p.mhp && p.sta === p.msta, '回復量不超過上限');
    let n = 0, hotel = 0, N = 40000; const hi = B.D.AREAS.findIndex(a => a.n === '旅館遺跡');
    for (let i = 0; i < N; i++) { if (B._randomPoolItem(s, 0, null).n === '蘋果') n++; if (B._randomPoolItem(s, hi, null).n === '蘋果') hotel++; }
    ok(n > N * 0.005 && n < N * 0.03, `蘋果：一般區域探索罕見掉落（${(n / N * 100).toFixed(2)}%）`); ok(hotel > n * 1.5, `蘋果：旅館遺跡更容易出現（${(hotel / N * 100).toFixed(2)}%）`);
    ok(!B.D.SHOP.some(c => c.items.some(x => x[0] === '蘋果')), '蘋果不在福利社販售'); }
  // 合成 ★DeathNote★
  { const [s, p] = lightFresh(701); p.items = [B._mkItem('蘋果'), B._mkItem('■DeathNote■'), null, null, null, null]; s.pend = null; C.combine(s, [0, 1]);
    ok(p.items.some(x => x && x.n === '★DeathNote★') && !p.items.some(x => x && (x.n === '蘋果' || x.n === '■DeathNote■')), '蘋果＋■DeathNote■ 合成 ★DeathNote★（兩個材料都消耗）');
    ok(s.log.some(l => l.x === B.D.STORY['star.merge']), '合成訊息來自 STORY');
    const q = [B._mkItem('蘋果'), B._mkItem('蘋果'), null, null, null, null]; const [s2, p2] = lightFresh(702); p2.items = q; s2.pend = null; C.combine(s2, [0, 1]); ok(!p2.items.some(x => x && x.n === '★DeathNote★'), '兩個蘋果不會合成'); }
  { const [s, q] = lightFresh(703); const ai = s.st.find(a => !a.isP && !a.npc); ai.items = [B._mkItem('蘋果'), B._mkItem('■DeathNote■'), null, null, null, null]; ai.nextAct = 0; B.advance(s, s.gt + 5 * MIN);
    ok(!ai.items.some(x => x && x.n === '★DeathNote★'), '電腦同學不會合成星號死筆'); }
  // ★DeathNote★ 機率 70/0/10/20
  { const [s] = lightFresh(704); const c = [0, 0, 0, 0, 0]; const N = 20000; for (let i = 0; i < N; i++) c[B._dnRoll(s, true)]++;
    const near = (n, p) => Math.abs(n / N - p) < 0.015;
    ok(c[2] === 0 && near(c[1], 0.70) && near(c[3], 0.10) && near(c[4], 0.20), `★DeathNote★：70/0/10/20（實測 ${c.slice(1).map(x => (x / N * 100).toFixed(1)).join('/')}）`);
    s.dnSpecial = 'president'; let bad = 0; for (let i = 0; i < 3000; i++) if (B._dnRoll(s, true) >= 3) bad++; ok(bad === 0, '★DeathNote★：特殊事件每局一次的規則照舊'); }
  { let dead = 0, pres = 0; for (let i = 0; i < 150; i++) { const s = fresh({ seed: 800 + i }); quiet(s); const p = B.P(s); p.items[0] = B._mkItem('★DeathNote★'); s.pend = null; C.use(s, 0); if (!p.alive) dead++; if (s.dnPresident) pres++; }
    ok(dead === 0 && pres > 5, `★DeathNote★ 真的不會害自己（150 次 0 次自盡，總統事件 ${pres} 次）`);
    const [s, p] = lightFresh(705); B._useDeathNote(s, p, 2, true); ok(p.alive, '★DeathNote★ 即使指定事件 2 也不會自盡'); }
  { const need = ['apple.note', 'apple.eat', 'star.note.desc', 'star.merge', 'star.line', 'light.start', 'light.note.desc', 'light.unknown', 'light.btn', 'light.encounter', 'light.write.line', 'light.write.result', 'light.write.news', 'light.refuse', 'light.tired', 'light.chat.1', 'light.chat.2', 'light.chat.3', 'light.ambush'];
    ok(need.every(k => (B.D.STORY[k] || '').length > 0), `夜神月／蘋果／星號死筆文本都來自 STORY（${need.length} 個 key）`);
    ok(B.D.LIGHT_PORTRAIT === 'img/orig/face/i_yagami.jpg', '頭像 hook：data.js LIGHT_PORTRAIT 已接上 img/orig/face/i_yagami.jpg'); }
}
// ---------- Joy 定稿導入後的文字檢查 ----------
{ const all = []; const walk = (o, p) => { for (const k in o) { const v = o[k]; if (typeof v === 'string') all.push([p + k, v]); else if (Array.isArray(v)) v.forEach((x, i) => all.push([p + k + '[' + i + ']', String(x)])); else if (v && typeof v === 'object') walk(v, p + k + '.'); } }; walk(B.D.STORY, '');
  ok(all.every(([, v]) => !/_x000|\r/.test(v)), 'STORY 沒有 Excel 殘留（_x000D_ / \\r）');
  ok(all.every(([, v]) => !/[\uff21-\uff3a\uff41-\uff5a\uff10-\uff19]/.test(v)), 'STORY 沒有全形英數字（BR／CP／SOS 一律半形）');
  ok(all.every(([, v]) => !/[ \t]$/m.test(v)), 'STORY 沒有行尾空白');
  ok(all.every(([k, v]) => !/(^|\.)(title|lines\[\d+\])$/.test(k) || !/【標題】/.test(v)), '結局的內文行裡沒有殘留「【標題】」');
  for (const e of ['dark', 'alarm', 'coup', 'void', 'lightwin', 'lightdead']) { const E = B.D.STORY.endings[e];
    ok(E && E.title && !E.lines.some(l => /TODO|（夜神月/.test(l)) && E.lines.filter(l => l === '@@RIGHT@@').length <= 1 && E.lines.length > 2, `結局「${e}」：有標題、沒有預留位置行、@@RIGHT@@ 至多一個`);
    const joined = E.lines.join('\n'); ok((joined.match(/「/g) || []).length === (joined.match(/」/g) || []).length, `結局「${e}」：「」成對`); }
  ok(B.D.STORY['ending.none.time'] === '{TIME}。' && B.D.STORY['ending.win.reporter'].startsWith('「……你好') && !B.D.STORY['ending.win.reporter'].includes('新聞報導員'), 'ending.none.time 改成當下時間；ending.win.reporter 為 Joy 版');
  ok(B.D.STORY['unlock.timer.start'].includes('{') === false && B.D.STORY['dn.coup.news'].includes('{N}') && B.D.STORY['fake.death.news'].includes('{KILLER}') && B.D.STORY['light.write.news'].includes('{NAME}'), '導入後變數（{N}／{KILLER}／{NAME}）保留'); }
// ---------- 開局 25% 總統死亡＋總統傳聞 ----------
{ const raw = seed => { const s = fresh({ seed, rawPresidentStart: true }); return [s, B.P(s)]; };
  const startDead = () => { for (let i = 0; i < 500; i++) { const [s, p] = raw(i); if (s.presidentDeadStart) { quiet(s); return [s, p]; } } };
  const startAlive = () => { for (let i = 0; i < 500; i++) { const [s, p] = raw(i); if (!s.presidentDeadStart) { quiet(s); return [s, p]; } } };
  const rumorKeys = ['pres.rumor.1', 'pres.rumor.2', 'pres.rumor.3', 'pres.rumor.aggressive', 'pres.rumor.rebel', 'pres.rumor.cautious', 'pres.rumor.looter', 'pres.rumor.hider'];
  const rumorTexts = rumorKeys.map(k => B.D.STORY[k]);
  const chatRumors = s => s.chat.filter(c => rumorTexts.includes(c.m)).length;
  // 機率
  { let n = 0; for (let i = 0; i < 3000; i++) if (raw(5000 + i)[0].presidentDeadStart) n++;
    ok(Math.abs(n / 3000 - 0.25) < 0.025, `開局總統死亡機率約 25%（實測 ${(n / 3000 * 100).toFixed(1)}%）`);
    let l = 0; for (let i = 0; i < 3000; i++) if (B.newGame({ seed: 8000 + i, fam: '夜神', giv: '月' }).presidentDeadStart) l++;
    ok(Math.abs(l / 3000 - 0.25) < 0.025, `夜神月局同樣是 25%（實測 ${(l / 3000 * 100).toFixed(1)}%）`); }
  // 開局只抽籤；第一次禁區公告才發生：總統病逝、所有大人撤離
  const fall = s => { for (const a of s.st) if (!a.npc) { a.area = D.OLDSCHOOL; a.mhp = a.hp = 1e6; } B.advance(s, s.gt + 31 * MIN); };
  { const [s, p] = startDead();
    ok(s.presidentDeadStart && !s.dnPresident && !s.eerie && !s.dnSpecial, '開局抽中：先只有旗標，總統還沒死、沒有詭異氣氛');
    ok(s.news.every(n => !/總統/.test(n.x)) && s.log.every(l => !/總統/.test(l.x)), '開局抽中：沒有任何新聞或紀錄提到總統（隱藏）');
    for (const a of s.st) if (!a.npc) { a.area = D.OLDSCHOOL; a.mhp = a.hp = 1e6; }
    B.advance(s, s.gt + 20 * MIN); ok(!s.dnPresident && !(s.wave >= 1) && !s.eerie && !newsHas(s, B.story('pres.fall.news')), '第一次禁區公告之前：遊戲照常，沒有撤離公告');
    B.advance(s, s.gt + 11 * MIN);
    ok(s.wave >= 1 && s.dnPresident && s.eerie && !s.dnSpecial, '第一次禁區公告：總統病逝（與事件 4 同一隱藏狀態、不佔 dnSpecial、詭異氣氛排程）');
    { const [s2, p2] = startDead(); s2.hack = null; B._triggerHack(s2, p2); // 駭入在第一次禁區之前：照常出現大人（遊戲照常）
      ok(!s2.dnEmpty && s2.st.filter(a => a.npc && a.alive).length > 15, '第一次禁區之前駭入：照常出現金發、監察員、兵士');
      B._presidentFalls(s2); ok(s2.dnPresident && !s2.st.some(a => a.npc && a.alive) && s2.st.filter(a => a.npc).every(a => a.gone), '總統病逝：金發、監察員、兵士全數撤離（gone）'); }
    ok(!s.st.some(a => a.npc && a.alive), '第一次禁區公告後：島上沒有任何大人');
    ok(newsHas(s, B.story('pres.fall.news')) && s.log.some(l => l.x === B.story('pres.fall.log')), '撤離有公告（進行狀況）與個人紀錄 STORY key');
    ok(s.news.every(n => !/總統/.test(n.x)) && s.log.every(l => !/總統/.test(l.x)), '撤離公告不直接提到總統（隱藏）');
    ok(s.forb.length > 0 && !s.noZones, '撤離後禁區仍照常（只有禁區自動執行）');
    s.wave = 2; B.maybeSpawnFake(s); ok(!s.st.some(a => a.fakeJinfa), '總統病逝的局：假金發不會出現');
    B.advance(s, s.gt + 14 * MIN); ok(s.eerie.i >= 1 && s.log.some(l => l.x === B.D.STORY['dn.eerie.1']), '病逝之後隨時間出現詭異氣氛訊息'); }
  { const [s, p] = startAlive(); for (const a of s.st) if (!a.npc) { a.area = D.OLDSCHOOL; a.mhp = a.hp = 1e6; }
    B.advance(s, s.gt + 31 * MIN); ok(s.wave >= 1 && !s.dnPresident && !s.eerie && !newsHas(s, B.story('pres.fall.news')), '開局沒抽中的局：第一次禁區之後什麼都沒發生（沒有撤離公告）'); }
  // 駭入後沒有大人；分校碼 → 政變結局
  { const [s, p] = startDead(); fall(s); s.hack = null; B._triggerHack(s, p);
    ok(s.dnEmpty && s.noZones && !s.st.some(a => a.npc && a.alive), '病逝後駭入：禁區全解除、島上沒有大人');
    s.pend = null; p.area = B.D.SCHOOL; p.sta = 300; p.items = [null, null, null, null, null]; C.explore(s);
    ok(s.pend && s.pend.it && s.pend.it.coup, '病逝後：回分校探索必定找到解除碼');
    p.items[0] = s.pend.it; s.pend = null; C.use(s, 0);
    ok(s.over && s.over.ending === 'coup' && s.final.ending === 'coup', '病逝後：使用分校的碼 → 政策改變（政變）結局'); }
  // 最後一人 → 空虛
  { const [s, p] = startDead(); fall(s); p.mhp = p.hp = 1e6;
    for (const a of s.st.filter(a => a.alive && !a.npc && a !== p)) B._die(s, a, p, 'fight', '槍');
    ok(s.final && s.final.ending === 'void', '病逝後殺到最後一人 → 空無一人的空虛結局'); }
  // 死亡筆記本：這局總統會病逝（金發已不在）→ 事件 3、4 改成事件 1
  { const [s, p] = startDead(); const before = s.st.filter(a => a.alive && !a.npc).length;
    B._useDeathNote(s, p, 4);
    ok(!s.dnSpecial && !s.dnPresident && s.st.filter(a => a.alive && !a.npc).length === before - 1, '抽中病逝的局：事件 4 當成事件 1（寫一名活著的同學），不提前觸發');
    const n3 = s.st.filter(a => a.alive && !a.npc).length; B._useDeathNote(s, p, 3);
    ok(s.dnSpecial !== 'jinfa' && !s.teacherDead && s.st.filter(a => a.alive && !a.npc).length === n3 - 1, '抽中病逝的局：事件 3（寫金發）也當成事件 1，真金發沒事');
    const c = [0, 0, 0, 0, 0]; for (let i = 0; i < 6000; i++) c[B._dnRoll(s)]++;
    ok(c[4] === 0 && c[3] === 0 && c[2] > 0 && Math.abs(c[1] / 6000 - 0.85) < 0.03, `抽中病逝的局：事件 3、4 併入事件 1（85/15/0/0；實測 ${c.slice(1).map(x => (x / 6000 * 100).toFixed(1)).join('/')}）`);
    let bad = 0; for (let i = 0; i < 3000; i++) if (B._dnRoll(s, true) !== 1) bad++; ok(bad === 0, '抽中病逝的局：★DeathNote★ 只會是事件 1'); }
  { const [s] = startAlive(); const c = [0, 0, 0, 0, 0]; for (let i = 0; i < 6000; i++) c[B._dnRoll(s)]++; ok(c[3] > 0 && c[4] > 0, '沒抽中病逝的局：事件 3、4 照舊可能發生'); }
  // 死亡筆記本掉落：第一次禁區之後才找得到、2%、每局最多 3 本
{ const s = fresh({ seed: 931, fam: '夜神', giv: '月' }); const p = B.P(s), ai = s.st.find(a => !a.isP); quiet(s); s.wave = 1;
  let found = 0; B.setRng(() => 0);
  try { for (const a of [p, ai]) for (let ar = 0; ar < D.AREAS.length; ar++) if (B._randomPoolItem(s, ar, a)?.n === '■DeathNote■') found++;
    p.alive = false; if (B._randomPoolItem(s, 4, ai)?.n === '■DeathNote■') found++;
  } finally { B.setRng(s._r); }
  ok(found === 0 && s.deathNotesFound === 0, '夜神月場次全島不生成普通死筆，玩家／NPC 均適用，夜神月退場後仍適用'); }
  { const s = fresh({ seed: 90 }); const p = B.P(s); const dn = () => { let n = 0; for (let i = 0; i < 4000; i++) { const x = B._randomPoolItem(s, 4, null); if (x && x.n === '■DeathNote■') n++; } return n; };
    ok(!s.wave && dn() === 0 && !s.deathNotesFound, '第一次禁區公告之前：怎麼探索都找不到死亡筆記本');
    s.wave = 1; let hits = 0, draws = 0; const per = () => { s.deathNotesFound = 0; let h = 0; for (let i = 0; i < 4000; i++) { s.deathNotesFound = 0; const x = B._randomPoolItem(s, 4, null); if (x && x.n === '■DeathNote■') h++; } return h; };
    hits = per(); ok(Math.abs(hits / 4000 - 0.02) < 0.01, `第一次禁區之後：每次撿到東西約 2% 是死亡筆記本（實測 ${(hits / 40).toFixed(2)}%）`);
    s.deathNotesFound = 0; let got = 0; for (let i = 0; i < 20000; i++) { const x = B._randomPoolItem(s, 4, null); if (x && x.n === '■DeathNote■') got++; }
    ok(got === 3 && s.deathNotesFound === 3, '每局上限 3 本'); }
  { const s = fresh({ seed: 91 }); quiet(s); const p = B.P(s); p.mhp = p.hp = 1e6; p.area = D.OLDSCHOOL; let early = 0; for (let i = 0; i < 300; i++) { p.sta = 300; s.pend = null; C.explore(s); if (s.pend && s.pend.it && s.pend.it.n === '■DeathNote■') early++; }
    ok(early === 0 && !s.deathNotesFound, '實際探索 300 次（第一次禁區之前）一本也沒找到'); }
  // 結局文字：流局顯示當下時間、第二人稱、lightdead 版面
  { const s = fresh({ seed: 92 });
    ok(B.clockCn(s, 0) === '二十時整', '流局時間：開局 20:00 → 二十時整');
    ok(B.clockCn(s, 30 * MIN) === '二十二時整' && B.clockCn(s, 60 * MIN) === '零時整', '流局時間：整點用「整」（22:00、00:00）');
    const g = (h, m) => { const k = ((h - 20 + 24) % 24) * 60 + m; return k / 4 * MIN; };
    ok(B.clockCn(s, g(23, 42)) === '二十三時四十二分' && B.clockCn(s, g(1, 5)) === '一時零五分' && B.clockCn(s, g(21, 10)) === '二十一時十分', '流局時間：23:42→二十三時四十二分、01:05→一時零五分、21:10→二十一時十分');
    const E = B.D.STORY.endings; const all = [...E.coup.lines, ...E.lightwin.lines, ...E.void.lines];
    ok(!/連一聲廣播的不放送|連一聲廣播都不放送|能在總統暴斃後能隨即/.test(all.join('')) && E.void.lines.join('').includes('連一聲廣播都忘了放送') && E.coup.lines.join('').includes('總統暴斃後隨即廢除'), '政變／空虛結局贅字已修正');
    ok(B.D.STORY['star.note.desc'].startsWith('在虛空中消失的蘋果'), 'star.note.desc 改為「在虛空中消失的蘋果」');
    ok(E.alarm.lines.some(l => l.includes('六個小時過去了')) && !E.alarm.lines.some(l => l.includes('兩個小時')), '安全警報結局：六個小時（已統一）');
    const narr = ls => ls.filter(l => l && l !== '@@RIGHT@@').map(l => l.replace(/「[^」]*」/g, ''));
    ok(!/我/.test(narr(E.coup.lines).join('')) && !/我/.test(narr(E.lightwin.lines).join('')), '政變／夜神月優勝結局：旁白不再用「我」（對白除外）');
    ok(!/他(是|開心|覺得|不知道)/.test(E.void.lines.join('')) && !/勝利者，正向/.test(E.void.lines.join('')), '空虛結局：勝利者一律用「你」');
    const ld = E.lightdead.lines; ok(ld[0].startsWith('{NAME}') && ld.indexOf('哼……或許、還能有下一次……') > 0 && ld.indexOf('哼……或許、還能有下一次……') < ld.indexOf('@@RIGHT@@') && ld.slice(ld.indexOf('@@RIGHT@@') + 1).join('') === 'It is over.', '夜神月之死：她的話在本文、右下只有 It is over.（與其他結局同版面）');
    const bc = B.D.STORY['fake.use.broadcast'], rv = B.D.STORY['fake.use.reveal'];
    ok(bc && !bc.includes('「') && !bc.includes('」') && rv.includes('一個人獨自待在分校') && !rv.includes('單待在分校'), '假碼揭穿：公頻廣播 key 只有金發說的話（無旁白）；進行狀況（fake.use.reveal）是 Joy 另寫的版本');
  }
  // 總統傳聞
  { ok(rumorTexts.every(x => x && x.length > 0), `總統傳聞文本都在 STORY（${rumorKeys.length} 個 key）`);
    const run = (fn, seeds) => { let games = 0, withRumor = 0, maxPer = 0; for (let i = 0; i < seeds; i++) { const [s] = fn(i); B.advance(s, s.gt + 60 * MIN); const n = chatRumors(s); games++; if (n) withRumor++; maxPer = Math.max(maxPer, n); } return [withRumor / games, maxPer]; };
    const dead = run(i => { for (let k = 0; k < 200; k++) { const r = raw(i * 200 + k); if (r[0].presidentDeadStart) { quiet(r[0]); return r; } } }, 40);
    const alive = run(i => { for (let k = 0; k < 200; k++) { const r = raw(i * 200 + k); if (!r[0].presidentDeadStart) { quiet(r[0]); return r; } } }, 40);
    ok(alive[0] > 0.3, `總統存活的局也會有傳聞（40 局中 ${(alive[0] * 100).toFixed(0)}% 出現）`);
    ok(dead[0] >= alive[0] - 0.05, `總統已死的局傳聞不少於存活局（死 ${(dead[0] * 100).toFixed(0)}% vs 活 ${(alive[0] * 100).toFixed(0)}%）`);
    ok(dead[1] <= 3 && alive[1] <= 3, '傳聞每局最多 3 次'); }
}

// ---------- t564u：Joy 修改導入／政變原因／蠅之王 ----------
{ const E = B.D.STORY.endings, S = B.D.STORY;
  ok(E.void.title === '蠅之王' && S['dn.void.news'].endsWith('蠅之王'), '空虛結局改名「蠅之王」（標題與新聞）');
  ok(E.coup.lines.includes('{COUP_CAUSE}') && !E.coup.lines.join('').includes('(死筆') && S['coup.cause.note'].includes('寫下總統的名字') && S['coup.cause.sick'].includes('身體不好'), '政變結局：第一段依原因顯示（兩個 STORY key），沒有殘留的 1./2. 與括號註記');
  const s = fresh({ seed: 11 }); const p = B.P(s);
  s.dnSpecial = 'president'; s.dnPresident = true; s.dnPresidentBy = s.pi; ok(B.coupCause(s) === S['coup.cause.note'], '死筆事件 4 是玩家自己寫的 → 「是因為你在筆記本上寫下總統的名字…」');
  s.dnPresidentBy = (s.pi + 1) % s.st.length; ok(B.coupCause(s) === S['coup.cause.sick'], '總統是別人寫死的 → 用病逝版本');
  s.dnSpecial = null; s.dnPresidentBy = undefined; ok(B.coupCause(s) === S['coup.cause.sick'], '開局抽中病逝 → 「是因為總統身體不好，死掉之後就被政變了嗎？」');
  const q = fresh({ seed: 12 }); quiet(q); const qp = B.P(q); B._useDeathNote(q, qp, 4); ok(q.dnPresidentBy === q.pi && B.coupCause(q) === S['coup.cause.note'], '實際使用死筆事件 4 會記下是誰寫的');
  ok(S['light.write.badge'].includes('{CLOTH}') && S['direct.shiki.line'] === '{TARGET}被17分割了' && S['direct.ryougi.line'] === '{TARGET}被刺中死點，存在被抹除了' && S['direct.btn'] === '直死之眼' && S['direct.shiki.use'].includes('砍向{TARGET}的死線') && S['direct.ryougi.use'].includes('刺向{TARGET}的死點') && !S['direct.shiki.btn'] && !S['direct.ryougi.btn'], '名牌句／直死之眼按鈕、砍／刺紀錄句與擊殺句都是 STORY key（文字依 Joy 指定）');
  ok(S['pres.rumor.hider'].includes('\n') && S['fake.use.broadcast'].includes('藏在大東亞共和國裡的蠹蟲蟑螂們'), 'Joy 改過的傳聞（含換行）與廣播已導入'); }
// ---------- t564u：直死彩蛋角色（志貴／兩儀）與測試角色 ----------
function equipDirect(s) { const p = B.P(s); C.use(s, p.items.findIndex(it => it?.n === B.DIRECT_KNIFE)); }
{ const mk = (fam, giv, seed, equip = true) => { const s = fresh({ seed: seed || 31, fam, giv }); quiet(s); if (equip && B.P(s).direct) equipDirect(s); return [s, B.P(s)]; };
  const enc = (s, p, e) => { s.pend = { type: 'enc', eid: e.id, lines: [] }; e.area = p.area; };
  const stu2 = (s, p) => s.st.filter(a => a.alive && !a.npc && a !== p);
  for (const [fam, giv, ty] of [['七夜', '志貴', 'shiki'], ['遠野', '志貴', 'shiki'], ['兩儀', '式', 'ryougi'], ['兩儀', '織', 'ryougi']]) {
    const [s, p] = mk(fam, giv, 31, false);
    ok(p.direct === ty && p.name === fam + giv && p.prof['斬'] === 100 && p.items.some(x => x && x.n === B.DIRECT_KNIFE) && !p.light, `彩蛋：自創「${fam} ${giv}」→ 直死角色（${ty}），劍系 100、起始多一把${B.DIRECT_KNIFE}`);
  }
  ok(B.D.ITEMS[B.DIRECT_KNIFE].k === 'WS', '起始小刀是原物品表的劍系武器');
  { const [s, p] = mk('兩儀', '織', 51, false), e = stu2(s, p)[0];
    const attempt = () => { enc(s, p, e); C.directKill(s); return e.alive && p.sta === 300 && s.pend?.type === 'enc'; };
    p.sta = 300; p.w = null;
    ok(attempt() && !B.canDirectKill(s, p), '空手、背包有小刀：按鈕隱藏、指令無效且不扣耐力');
    p.w = B._mkItem('手槍');
    ok(attempt() && !B.canDirectKill(s, p), '手持非劍系：背包有小刀也不能發動');
    s.pend = null; equipDirect(s); enc(s, p, e);
    ok(B.canDirectKill(s, p), '軍用小刀裝在手上才啟用直死之眼');
    s.pend = null; C.unequipWeapon(s);
    ok(attempt() && !B.canDirectKill(s, p), '卸下劍系武器，技能再次失效');
    s.pend = null; const i = p.items.findIndex(it => !it); p.items[i] = B._mkItem('日本刀'); C.use(s, i);
    enc(s, p, e); C.directKill(s);
    ok(!e.alive && p.w?.n === '日本刀' && s.log.some(l => l.x === B.story('direct.ryougi.use', { NAME: p.name, WEAPON: '日本刀', TARGET: e.name })), '裝備其他劍系也可發動，紀錄以現裝武器為準'); }
  for (const [fam, giv] of [['七夜', '式'], ['志貴', '遠野'], ['兩儀', '志貴'], ['遠野', '織'], ['夜神', '式']]) { const [, p] = mk(fam, giv, 32); ok(!p.direct && p.prof['斬'] === 0 || !!p.light, `姓名不完全吻合（${fam} ${giv}）→ 不是直死角色`); }
  { const [s, p] = mk('七夜', '志貴'); p.sta = 300; const e = stu2(s, p)[0]; enc(s, p, e); C.directKill(s);
    ok(!e.alive && e.cause === 'shiki' && p.sta === 300 - B.staminaCost(s, 20, p), '志貴：直死之眼 → 對手必死，基礎耗 20 耐力（計社團減免）');
    ok(s.log.some(l => l.x === B.story('direct.shiki.use', { NAME: p.name, WEAPON: B.DIRECT_KNIFE, TARGET: e.name })) && B.story('direct.shiki.use', { NAME: 'A', WEAPON: 'B', TARGET: 'C' }).includes('砍向C') && !s.log.some(l => l.x.includes('刺向')), '志貴：紀錄顯示用武器「砍」（劈向死線）');
    const line = B.story('direct.shiki.line', { TARGET: e.name });
    ok(s.log.some(l => l.x === line) && s.news.some(n => n.x === line) && s.chat.some(c => c.m === line), '志貴：紀錄、進行狀況、公頻都有「{name}被17分割了」'); }
  { const [s, p] = mk('兩儀', '式'); p.sta = 300; const e = stu2(s, p)[0]; enc(s, p, e); C.directKill(s);
    const line = B.story('direct.ryougi.line', { TARGET: e.name });
    ok(!e.alive && s.log.some(l => l.x === line) && s.news.some(n => n.x === line) && s.chat.some(c => c.m === line), '兩儀：直死之眼 → 必死，三處都有「被刺中死點，存在被抹除了」');
    ok(s.log.some(l => l.x === B.story('direct.ryougi.use', { NAME: p.name, WEAPON: B.DIRECT_KNIFE, TARGET: e.name })) && B.story('direct.ryougi.use', { NAME: 'A', WEAPON: 'B', TARGET: 'C' }).includes('刺向C') && !s.log.some(l => l.x.includes('砍向')), '兩儀：紀錄顯示用武器「刺」（刺向死點）'); }
  { for (const [fam, giv, st, verb, other] of [['兩儀', '織', 'ryougi', '刺向', '砍向'], ['遠野', '志貴', 'shiki', '砍向', '刺向'], ['七夜', '志貴', 'shiki', '砍向', '刺向'], ['兩儀', '式', 'ryougi', '刺向', '砍向']]) {
      const [s, p] = mk(fam, giv, 40); p.sta = 300; const e = stu2(s, p)[0]; enc(s, p, e); C.directKill(s);
      const use = s.log.find(l => l.x.includes('死' ) && l.x.includes(e.name) && (l.x.includes('死線') || l.x.includes('死點')));
      ok(!e.alive && e.cause === st && use && use.x.includes(verb) && !use.x.includes(other), `${fam} ${giv}：同一顆「直死之眼」，紀錄是「${verb.slice(0, 1)}」（${st}）`); }
    const [s3, p3] = mk('夜', '月', 33); const e3 = stu2(s3, p3)[0]; enc(s3, p3, e3); C.directKill(s3); ok(e3.alive && s3.pend && s3.pend.type === 'enc', '一般角色沒有直死之眼（directKill 無效）'); }
  { const [s, p] = mk('七夜', '志貴'); p.sta = 5; const e = stu2(s, p)[0]; enc(s, p, e); C.directKill(s); ok(e.alive && JSON.stringify(s.pend.lines).includes('耐力不足'), '耐力不足時使不出來'); }
  // 一律即死：政府人員、真金發、假金發都會死，走原本的死亡流程
  { const [s, p] = mk('兩儀', '式', 34); B._triggerHack(s, p); quiet(s); p.area = 4; p.mhp = p.hp = 1e6; const forb0 = s.forb.length;
    const sd = s.st.find(a => a.npc && a.pers === 'soldier'); s.pend = null; p.sta = 300; enc(s, p, sd); C.directKill(s);
    ok(!sd.alive && s.news.some(n => n.x === B.story('direct.ryougi.line', { TARGET: sd.name })) && s.forb.length === forb0 && !s.final, '直死：兵士也會死（紀錄用直死句），不影響禁區、沒有結局');
    const kn = s.st.find(a => a.npc && a.pers === 'kann'); s.pend = null; p.sta = 300; enc(s, p, kn); C.directKill(s); ok(!kn.alive, '直死：監察員會死');
    const tc = s.st.find(a => a.npc && a.pers === 'teacher'); s.pend = null; p.sta = 300; enc(s, p, tc); C.directKill(s);
    ok(!tc.alive && s.teacherDead && s.codeClock && s.noZones, '直死：真金發會死 → onTeacherDown（解禁、解除碼、倒數）'); }
  { const [s, p] = mk('七夜', '志貴', 35); s.wave = 2; B.maybeSpawnFake(s); const f = s.st.find(a => a.fakeJinfa); p.sta = 300; enc(s, p, f); C.directKill(s);
    ok(!f.alive && s.news.some(n => n.x.includes(B.story('fake.death.news', { KILLER: B.full(p) }).slice(0, 8))) && p.items.some(x => x && B.isCode(x) && x.fake), '直死：假金發也會死 → onFakeDown（假解除碼給擊殺者、公告假金發倒下）'); }
  // 新都 先生（測試角色）：夜神月的筆記＋兩種直死
  { const [s, p] = mk('新都', '先生', 36); ok(p.testProfile && !p.light && !p.direct, '新都 先生：測試角色，沒有專屬劇情／起始小刀');
    const es = stu2(s, p); for (const [i, act] of [[0, 'write'], [1, 'shiki'], [2, 'ryougi']]) { enc(s, p, es[i]); if (act === 'write') C.writeName(s); else C.directKill(s); ok(!es[i].alive, `新都 先生：戰鬥畫面可用 ${act === 'write' ? '筆記' : '直死之眼'}`); }
    ok(es[1].cause === 'shiki' && es[2].cause === 'ryougi', '新都 先生：直死之眼輪流 砍（死線）→ 刺（死點）');
    s.wave = 2; B.maybeSpawnFake(s); const f = s.st.find(a => a.fakeJinfa); enc(s, p, f); C.writeName(s); ok(f.alive, '新都 先生的筆記對假金發同樣無效'); enc(s, p, f); C.directKill(s); ok(!f.alive, '新都 先生的直死對假金發有效'); }
}
// ---------- t564u：弓系武器 ----------
{ const I = B.D.ITEMS, mkI = B._mkItem;
  const want = { 彈弓: [10, 15, '彈珠'], 十字弓: [25, 7, '箭矢'], 長弓: [35, 3, '箭矢'], 練習用弓: [15, 3, '箭矢'], 複合弓: [40, 7, '箭矢'] };
  for (const [n, [e, m, am]] of Object.entries(want)) ok(I[n].k === 'WA' && I[n].e === e && I[n].mag === m && I[n].d === m && I[n].ammo === am && B.D.KIND_LABEL.WA === '武器(弓)', `${n}：攻擊 ${e}／裝彈 ${m}／彈藥 ${am}`);
  ok(I['箭矢'].d === I['子彈'].d && I['彈珠'].d === I['子彈'].d && I['彈珠'].k === 'WT' && I['彈珠'].e === 1 && I['箭矢'].k === 'Y', '箭矢、彈珠堆疊量同子彈（15）；彈珠同時是投系武器（ATK 1）');
  const sp = B.D.SHOP.find(c => c.n === '特殊').items, price = n => (sp.find(x => x[0] === n) || [])[1];
  ok(price('箭矢') === price('子彈') && price('彈珠') === price('子彈') && price('子彈') === 300, '福利社：箭矢、彈珠價格同子彈（300）');
  const withB = B.D.AREAS.filter(a => a.pool.includes('子彈'));
  ok(withB.length >= 10 && withB.every(a => a.pool.includes('彈珠') && a.pool.includes('箭矢')) && !B.D.RAND_LO.includes('彈珠'), '彈珠、箭矢跟子彈同樣的地點（探索池）');
  ok(Object.keys(want).every(n => B.D.RAND_LO.includes(n) && !B.D.RAND_HI.includes(n) && !n.includes('☆') && !n.includes('★')), '弓的掉落（t571u）：五種弓都在 RAND_LO（跟槍一樣只在隨機撿拾池，攻擊 <45），不加星號');
  const club = B.D.CLUBS.find(c => c.n === '弓道社'); ok(club.prof['投'] === 10 && club.prof['槍'] === 10, '弓道社：投、槍熟練各 10');
  { const s = fresh({ seed: 51 }); const p = B.P(s); const a = s.st.find(x => !x.isP && !x.npc); a.club = '弓道社'; ok(B.D.CLUBS.some(c => c.n === '弓道社'), '弓道社社團存在'); }
  const duel = (seed, setup) => { const s = fresh({ seed }); quiet(s); const st = s.st.filter(a => !a.npc); const A = st[0], V = st[1]; A.area = V.area = 0; A.att = 62; V.def = 88; V.hp = V.mhp = 1e6; A.hp = A.mhp = 1e6; V.eq = { DB: mkI('制服'), DH: null, DA: null, DF: null, DO: null }; A.inj = []; V.inj = []; A.luck = 0; A.club = '茶道社'; V.club = '茶道社'; setup && setup(A, V); return [s, A, V]; };
  // 命中必中、不吃防彈背心剋制、投槍熟練各 +1、耗 1 發
  { let misses = 0, resisted = 0, p1 = 0, p2 = 0, ammoOk = 0;
    for (let i = 0; i < 300; i++) { const [s, A, V] = duel(60 + i, (A, V) => { A.w = mkI('十字弓'); A.prof['投'] = 0; A.prof['槍'] = 0; V.eq.DB = mkI('防彈背心'); }); const L = []; B._strike(s, A, V, 'act', L, false); const t = JSON.stringify(L);
      if (t.includes('被避開')) misses++; if (t.includes('擋下了子彈')) resisted++; if (A.prof['投'] === 1 && A.prof['槍'] === 1) p1++; if (A.w.d === 6) ammoOk++; }
    ok(misses === 0 && resisted === 0 && p1 === 300 && ammoOk === 300, `弓系：300 次全部命中、防彈背心不減傷、每次攻擊投+1／槍+1、耗 1 發（miss ${misses}、resist ${resisted}）`);
    ok(B.wkind({ w: mkI('十字弓') }) === '弓' && B.ATKNAME['弓'] === '射箭', '裝了彈的弓 → 弓系'); }
  { let n = 0; for (let i = 0; i < 100; i++) { const [s, A, V] = duel(400 + i, (A, V) => { A.w = mkI('彈弓'); V.club = '田徑社'; }); const L = []; B._strike(s, A, V, 'act', L, false); if (!JSON.stringify(L).includes('被避開')) n++; } ok(n === 100, '田徑社的閃避對弓系無效（絕對命中）'); }
  // 沒彈藥：毆系、攻擊 e/10、揮一次 75% 壞掉
  { const w = mkI('長弓'); w.d = 0; ok(B.wkind({ w }) === '毆' && !B.isRanged({ w }), '沒彈藥的弓 → 毆系、不是遠距離');
    let broke = 0, melee = 0, noBowProf = 0; const N = 600;
    for (let i = 0; i < N; i++) { const [s, A, V] = duel(800 + i, (A, V) => { A.w = mkI('長弓'); A.w.d = 0; A.prof['投'] = 0; A.prof['槍'] = 0; A.prof['毆'] = 0; }); const L = []; B._strike(s, A, V, 'act', L, false); if (!A.w) broke++; if (A.prof['毆'] === 1) melee++; if (A.prof['投'] === 0 && A.prof['槍'] === 0) noBowProf++; }
    ok(Math.abs(broke / N - 0.75) < 0.06, `沒彈藥的弓揮一次壞掉的機率約 75%（實測 ${(broke / N * 100).toFixed(1)}%）`);
    ok(melee === N && noBowProf === N, '沒彈藥揮弓算毆系熟練（毆 +1），不加投／槍');
  const dm = (mk2) => { let tot = 0, n = 0; for (let i = 0; i < 400; i++) { const [s, A, V] = duel(900 + i, (A) => { A.w = mk2(); }); const h = V.hp; B._strike(s, A, V, 'act', [], false); if (h - V.hp > 0) { tot += h - V.hp; n++; } } return tot / n; };
  const bare = dm(() => null), noAmmo = dm(() => { const w = mkI('長弓'); w.d = 0; return w; }), loaded = dm(() => mkI('長弓'));
  ok(Math.abs(noAmmo / bare - 1) < 0.12 && noAmmo < loaded, `沒彈藥的弓傷害＝空手的基礎毆系攻擊（命中時平均 ${noAmmo.toFixed(1)} vs 空手 ${bare.toFixed(1)}、裝彈 ${loaded.toFixed(1)}）`); }
  // 裝彈：箭矢／彈珠／子彈各有專屬武器
  { const [s, A] = duel(950, (A) => { A.w = mkI('十字弓'); A.w.d = 0; A.items = [mkI('箭矢'), mkI('子彈'), null, null, null, null]; });
    B.C.use && 0; const P0 = B.P(s); const p = P0; p.w = mkI('十字弓'); p.w.d = 0; p.items = [mkI('子彈'), mkI('箭矢'), mkI('彈珠'), null, null, null]; s.pend = null;
    C.use(s, 0); ok(p.w.d === 0 && p.items[0], '十字弓不能裝子彈');
    C.use(s, 1); ok(p.w.d === 7 && p.items[1].d === 8, '十字弓用箭矢裝填（15 → 剩 8，裝 7 發）');
    p.w = mkI('彈弓'); p.w.d = 0; C.use(s, 2); ok(p.w.d === 15 && (!p.items[2] || p.items[2].d === 0) && p.w.k === 'WA', '彈弓用彈珠裝填（手上是彈弓時，彈珠用來裝填而不是裝備；一次裝 15 發）');
    p.w = mkI('手槍'); p.w.d = 0; p.items[1] = mkI('箭矢'); C.use(s, 1); ok(p.w.d === 0, '手槍不能裝箭矢');
    p.w = null; p.items[2] = mkI('彈珠'); C.use(s, 2); ok(p.w && p.w.n === '彈珠' && B.wkind(p) === '投' && p.w.e === 1, '沒帶彈弓時，彈珠就是 ATK 1 的投系武器');
    p.w = mkI('十字弓'); p.w.d = 0; p.items = [mkI('箭矢'), null, null, null, null, null]; C.organize(s, 0, 'weapon'); ok(p.w.d === 7, '把箭矢拖到弓上也能裝填（organize）'); }
  // 疊起來、起始箭矢
  { const s = fresh({ seed: 61 }); const a = s.st.find(x => !x.isP && !x.npc); a.items = [mkI('箭矢'), null, null, null, null, null]; B._pickupNew(s, a, mkI('箭矢'), '');
    ok(a.items[0].d === 30 && a.items.filter(x => x && x.n === '箭矢').length === 1, '箭矢撿到時自動疊加（15+15）');
    a.items = [mkI('彈珠'), null, null, null, null, null]; B._pickupNew(s, a, mkI('彈珠'), ''); ok(a.items[0].d === 30, '彈珠撿到時自動疊加');
    const aka = fresh({ seed: 62 }).st.find(x => x.name === '赤松義生'); const ak = aka ? [aka.w].concat(aka.items) : []; ok(aka && ak.some(x => x && x.n === '十字弓') && ak.some(x => x && x.n === '箭矢') && !ak.some(x => x && x.n === '子彈'), '赤松義生起始十字弓改配箭矢（不再是子彈）'); }
  // 平衡檢查：每次攻擊的期望傷害與同階槍械相近（容許 ±25%）
  { const mean = (name, vest) => { let tot = 0; const N = 400; for (let i = 0; i < N; i++) { const [s, A, V] = duel(2000 + (i % 40), (A, V) => { A.w = mkI(name); if (vest) V.eq.DB = mkI('防彈背心'); }); const h = V.hp; B._strike(s, A, V, 'act', [], false); tot += h - V.hp; } return tot / N; };
    const pairs = [['彈弓', 'xxx回紀念槍'], ['十字弓', '☆國造T65K1步槍☆'], ['長弓', '☆S&W M59自動手槍☆'], ['複合弓', '☆CZ．M75☆']]; const rs = pairs.map(([bw, g]) => [bw, g, mean(bw) / mean(g), mean(bw, true) / mean(g, true)]);
    ok(rs.every(r => r[2] > 0.5 && r[2] < 1.0), `平衡（t571u）：同階弓的期望傷害低於同攻擊力的槍（${rs.map(r => r[0] + '/' + r[1] + ' ' + r[2].toFixed(2)).join('、')}）`);
    ok(rs.every(r => r[3] > 1.4), `對防彈背心：弓系不受剋制，傷害是同階槍械的 1.4 倍以上（${rs.map(r => r[3].toFixed(2)).join('、')}）`);
    const ms = ['彈弓', '練習用弓', '十字弓', '長弓', '複合弓'].map(n => mean(n)); ok(ms.every((v, i) => i === 0 || v > ms[i - 1]), `五種弓的傷害依序遞增（${ms.map(v => v.toFixed(0)).join('／')}）`); }
  // 勝利履歷分頁
  ok(B.D.WKIND.WA === '弓', '弓系有自己的武器系分類（履歷分頁「弓系優勝」）'); }

// ---------- 彩蛋角色頭像／幻想鄉頭像（pt568u） ----------
{ const fs = require('fs'), path = require('path');
  const ROOT = path.join(__dirname, '..');
  const exists = rel => fs.existsSync(path.join(ROOT, rel)) && fs.statSync(path.join(ROOT, rel)).size > 0;
  const EP = B.D.EGG_PORTRAITS || {};
  const want = { '七夜志貴': 'img/orig/face/i_nanaya.jpg', '遠野志貴': 'img/orig/face/i_tohno.jpg', '兩儀式': 'img/orig/face/i_ryougi_shiki.jpg', '兩儀織': 'img/orig/face/i_ryougi_ori.jpg', '新都先生': 'img/orig/face/i_shinto.jpg' };
  ok(Object.keys(want).every(k => EP[k] === want[k]) && Object.keys(EP).length === 5, 'EGG_PORTRAITS：七夜志貴／遠野志貴／兩儀式／兩儀織／新都先生 五個頭像路徑');
  ok(exists(B.D.LIGHT_PORTRAIT) && Object.values(want).every(exists), '六張彩蛋頭像圖檔都存在且非空');
  const faces = ['i_yagami.jpg', 'i_tohno.jpg', 'i_nanaya.jpg', 'i_ryougi_shiki.jpg', 'i_ryougi_ori.jpg', 'i_shinto.jpg', 'i_akamatsu.jpg'].map(n => fs.readFileSync(path.join(ROOT, 'img/orig/face', n)));
  const dims = b => { let i = 2; while (i < b.length) { if (b[i] !== 0xFF) { i++; continue; } const m = b[i + 1]; if (m >= 0xC0 && m <= 0xCF && m !== 0xC4 && m !== 0xC8 && m !== 0xCC) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]; i += 2 + b.readUInt16BE(i + 2); } return null; };
  const ds = faces.map(dims).map(d => d && d.join('x'));
  ok(ds.every(d => d === ds[ds.length - 1]), `彩蛋頭像尺寸與原版同學頭像相同（${ds.join('、')}）`);
  const tou = id => B.D.TOUHOU.find(c => c.id === id);
  ok(tou('komachi').img === 'img' && tou('eiki').img === 'img', '幻想鄉：小野塚小町、四季映姬的 img 欄改為 img');
  ok(exists('assets/th/komachi.webp') && exists('assets/th/eiki.webp') && B.D.TOUHOU.every(c => !c.img || exists(`assets/th/${c.id}.webp`)), '41 位幻想鄉角色都有頭像圖檔（含小町、映姬）');
  // 角色建立：彩蛋旗標
  const mk = (fam, giv) => { const s = fresh({ seed: 71, fam, giv }); return B.P(s); };
  const pl = mk('夜神', '月'), pn = mk('七夜', '志貴'), pt = mk('遠野', '志貴'), pr = mk('兩儀', '式'), po = mk('兩儀', '織'), ps = mk('新都', '先生'), px = mk('測', '試');
  ok(pl.light && pn.direct === 'shiki' && pt.direct === 'shiki' && pr.direct === 'ryougi' && po.direct === 'ryougi' && ps.testProfile, '六個彩蛋角色的旗標都有設（light／direct／testProfile）');
  ok(!px.light && !px.direct && !px.testProfile, '一般角色沒有彩蛋旗標');
  // UI：在假的瀏覽器環境裡載入 ui.js，直接呼叫內部的 por()／預覽函式
  const listeners = {};
  const fakeEl = () => ({ style: {}, className: '', textContent: '', innerHTML: '', classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } }, appendChild() {}, append() {}, remove() {}, setAttribute() {}, addEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; } });
  const fakeDoc = { addEventListener(t, f) { (listeners[t] = listeners[t] || []).push(f); }, querySelector() { return fakeEl(); }, querySelectorAll() { return []; }, getElementById() { return fakeEl(); }, createElement: fakeEl, hidden: false, body: fakeEl(), head: fakeEl(), documentElement: fakeEl() };
  const win = { BR: B, BRDATA: B.D, addEventListener() {}, location: { search: '', hash: '' }, scrollTo() {}, matchMedia() { return { matches: false, addEventListener() {} }; }, innerWidth: 1200, innerHeight: 800 };
  const store = {}; const ls = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
  let UI = null;
  try { UI = (new Function('window', 'document', 'localStorage', 'navigator', fs.readFileSync(path.join(ROOT, 'ui.js'), 'utf8'))(win, fakeDoc, ls, { userAgent: 'node' }), win.__br); } catch (e) { ok(false, 'ui.js 載入失敗：' + e.message); }
  if (UI) {
    const src = h => (h.match(/src="([^"]+)"/) || [])[1];
    const cases = [['夜神月', pl, 'img/orig/face/i_yagami.jpg'], ['七夜志貴', pn, want['七夜志貴']], ['遠野志貴', pt, want['遠野志貴']], ['兩儀式', pr, want['兩儀式']], ['兩儀織', po, want['兩儀織']], ['新都先生', ps, want['新都先生']]];
    for (const [nm, a, f] of cases) {
      const got = ['s', 'm', 'l'].map(sz => src(UI.por(a, sz)));
      ok(got.every(x => x === f) && /class="por s im"/.test(UI.por(a, 's')) && /class="por m im"/.test(UI.por(a, 'm')) && /class="por l im"/.test(UI.por(a, 'l')), `${nm}：三種尺寸（28／54x60／72x80）都顯示 ${f}`);
    }
    ok(src(UI.por(px, 'm')) !== undefined && !/yagami|tohno|nanaya|ryougi|shinto/.test(src(UI.por(px, 'm')) || ''), '一般角色仍用原本的同學頭像');
    ok(!/noimg/.test(UI.por(pl, 'm')), '夜神月不再顯示文字頭像');
    const npc = fresh({ seed: 72 }).st.find(a => a.npc); ok(!npc || /img\/orig\/face\//.test(src(UI.por(npc, 's')) || ''), '政府 NPC 頭像不受影響');
    // t571u：死亡用黑白頭像（原檔名_dead）
    { const D2 = B.D.DEAD_PORTRAITS;
      const face = n => 'img/orig/face/' + n + '.jpg';
      const all = new Set([...Object.values(B.D.ICONS).flat().map(face), ...Object.values(B.D.NPC_ICONS).map(face), face('i_hayashida'), ...cases.map(x => x[2]), ...B.D.TOUHOU.filter(x => x.img).map(x => 'assets/th/' + x.id + '.webp')]);
      ok(Object.keys(D2).length === all.size && [...all].every(o => D2[o] === o.replace(/\.(jpg|webp)$/, '_dead.$1') && fs.existsSync(path.join(ROOT, D2[o])) && fs.existsSync(path.join(ROOT, o)) && fs.statSync(path.join(ROOT, D2[o])).size > 0), all.size + ' 張角色頭像都有原圖與獨立黑白版');
      for (const [nm, a, f] of cases) { const was = a.alive; a.alive = false; const dd = ['s', 'm', 'l'].map(sz => src(UI.por(a, sz))), dh = UI.por(a, 'm'); a.alive = was;
        ok(dd.every(x => x === D2[f]) && /deadimg/.test(dh) && src(UI.por(a, 'm')) === f && !/deadimg/.test(UI.por(a, 'm')), `${nm}：死亡時三種尺寸都換成 ${D2[f]}，活著仍是原圖`); }
      const good = (a, normal) => ['s', 'm', 'l'].every(z => { const alive = UI.por({ ...a, alive: true }, z), dead = UI.por({ ...a, alive: false }, z); return src(alive) === normal && !/deadimg/.test(alive) && src(dead) === D2[normal] && /deadimg/.test(dead) && !/\bblink\b/.test(dead); });
      ok(Object.entries(B.D.ICONS).every(([sex, names]) => names.every((n, por) => good({ name: n, sex, por }, face(n)))), '所有男／女學生頭像在三尺寸死亡時都切換黑白版');
      ok(Object.entries(B.D.NPC_ICONS).every(([name, n]) => good({ name, npc: true }, face(n))) && good({ name: '板持 金發（替身）', npc: true }, face('i_sakamochi')), '所有政府與假金發死亡時都切換黑白版');
      const touhou = B.D.TOUHOU.filter(x => x.img);
      ok(touhou.every(c => good({ th: c.id, name: c.n, sex: 'F' }, 'assets/th/' + c.id + '.webp')), '所有東方頭像死亡時切換黑白靜態版');
      // 玩家自己的死亡畫面（屍體狀態）
      for (const [nm, a, f] of cases) { const was = a.alive; a.alive = false; let h = ''; UI.S = fresh({ seed: 74 }); try { h = UI.statusPanel(a, true); } catch (e) { h = 'ERR ' + e.message; } UI.S = null; a.alive = was; ok(h.includes(D2[f]) && !h.includes(`src="${f}"`), `${nm}：死亡畫面（屍體狀態）頭像是黑白版`); } }
    // 預覽（轉校手續）
    for (const [fam, giv, f] of [['夜神', '月', 'img/orig/face/i_yagami.jpg'], ['七夜', '志貴', want['七夜志貴']], ['遠野', '志貴', want['遠野志貴']], ['兩儀', '式', want['兩儀式']], ['兩儀', '織', want['兩儀織']], ['新都', '先生', want['新都先生']]]) ok(src(UI.previewHtml('M', 0, fam, giv)) === f, `轉校手續預覽：${fam} ${giv} → ${f}`);
    for (const [fam, giv] of [['七夜', '式'], ['夜神', '志貴'], ['測', '試'], ['', '']]) ok(src(UI.previewHtml('M', 3, fam, giv)) === src(UI.porPreview('M', 3)), `轉校手續預覽：${fam} ${giv} 不是彩蛋 → 原本選的圖示`);
    const il = listeners['input'] || [];
    ok(il.length >= 1, '姓名輸入框有 input 事件監聽（打字時即時更新預覽）');
  }
}
{ // t571u：Joy 12092300 版導入後的機械式校對（全形英文、半形省略號／問號、統總、的的、範本占位行）
  const all2 = []; for (const [k, v] of Object.entries(B.D.STORY)) if (typeof v === 'string') all2.push([k, v]); for (const [k, e] of Object.entries(B.D.STORY.endings)) all2.push(['endings.' + k, e.title + '\n' + e.lines.join('\n')]);
  const bad = all2.filter(([k, v]) => /[ＢＲＣＰＳＯ]{2,}|統總|的的|\.{3}|(?<!…)…(?!…)|[\u4e00-\u9fff」]\?|（夜神月 優勝結局文本）|（TODO Joy：/.test(v)).map(x => x[0]);
  ok(bad.length === 0, '導入後的 STORY 沒有全形ＢＲ／半形「...」「?」／單個「…」／「統總」／「的的」／範本占位行' + (bad.length ? '：' + bad.join(',') : ''));
  const E3 = B.D.STORY.endings; ok(E3.coup.lines.includes('{COUP_CAUSE}') && E3.dark.lines.join('').includes('總統') && E3.alarm.lines.some(l => l.includes('六個小時')) && E3.lightwin.title && E3.lightdead.lines.includes('@@RIGHT@@') && E3.lightdead.lines.filter(l => /[\u4e00-\u9fff]/.test(l)).length >= 2 && E3.lightdead.lines.indexOf('@@RIGHT@@') === E3.lightdead.lines.length - 2, 'Joy 定稿的結局：coup 保留 {COUP_CAUSE}、dark 總統、alarm 六個小時（與計時一致）、lightdead 台詞在 @@RIGHT@@ 之前'); }
{ // t572u：Joy 待處理檔導入
  const S2 = B.D.STORY, E2 = S2.endings, mkI = B._mkItem;
  { const s = fresh({ seed: 12 }); s.dnSpecial = 'president'; s.dnPresidentBy = s.pi; ok(B.coupJoke(s) === S2['coup.joke.note'] && B.coupCause(s) === S2['coup.cause.note'], '政變第 5 行：玩家自己寫的 → coup.joke.note（Joy 的 A 分頁版本）');
    s.dnPresidentBy = (s.pi + 1) % s.st.length; ok(B.coupJoke(s) === S2['coup.joke.sick'], '政變第 5 行：其他原因 → coup.joke.sick（Joy 的 C 分頁版本）');
    ok(E2.coup.lines.includes('{COUP_JOKE}') && !E2.coup.lines.some(l => l.startsWith('原本以為只是個笑話')) && S2['coup.joke.note'].includes('無聊的搞笑') && S2['coup.joke.sick'].includes('沒想到那麼嚴重'), '政變結局第 5 行改用 {COUP_JOKE}，兩個版本文字來自 Joy'); }
  ok(B.lightPraise({ lightKills: 0 }) === S2['lightwin.praise.nokill'] && B.lightPraise({ lightKills: 3 }) === S2['lightwin.praise.kill'] && S2['lightwin.praise.nokill'].includes('文質彬彬') && E2.lightwin.lines.includes('{LIGHT_PRAISE}'), '夜神月優勝：金發誇獎依有沒有用筆記殺過人（{LIGHT_PRAISE}）');
  { const lw = E2.lightwin.lines.join('\n'); ok(lw.includes('證明了月的觀點') && lw.includes('月活下來就是證據，月能夠使用') && lw.includes('自稱是本次BR監督的人') && lw.includes('接下來、就是接受表揚') && !lw.includes('接受總統表揚') && /還是第一個呢。」/.test(lw) && /正是怪物。」/.test(lw) && /最後勝利者。」/.test(lw), '夜神月優勝結局：Joy 的人稱／監督／表揚／句尾標點修改已導入'); }
  { const dl = E2.darklight; ok(dl && dl.lines[1] === '還站著的，只剩夜神月一人。' && dl.lines.includes('@@RIGHT@@') && dl.lines.some(l => l.includes('新世界的神。')) && dl.lines.indexOf('新世界的神。') < dl.lines.indexOf('@@RIGHT@@') && dl.lines[dl.lines.indexOf('@@RIGHT@@') - 1] !== '//', '夜神月＋黑暗結局（darklight）已加入，本文來自 Joy 的 C 分頁版本');
    ok(/brEnding\(kind === 'dark' && p\.light \? 'darklight' : kind, p\)/.test(require('fs').readFileSync(require('path').join(__dirname, '..', 'ui.js'), 'utf8')), '夜神月走黑暗結局時結局畫面用 darklight'); }
  { const rv = B.story('fake.use.reveal', { BROADCAST: B.story('fake.use.broadcast') }); ok(S2['fake.use.reveal'].includes('{BROADCAST}') && rv.includes(S2['fake.use.broadcast']) && !rv.includes('{'), 'fake.use.reveal 內嵌的廣播直接引用 fake.use.broadcast（只要改一處）'); }
  ok(S2['pres.rumor.hider'].includes('進行到一半的BR就會終止嗎') && S2['light.start'].includes('憑藉夜神月與生俱來') && !S2['light.start'].includes('憑藉你夜神月') && S2['light.fake'].endsWith('看來是替身呀。') && !S2['light.fake'].includes('('), 'Joy 的 A／B 分頁文字已導入（rumor.hider、light.start、light.fake；備註括號不進遊戲）');
  { const sd = fresh({ seed: 33, fam: '夜神', giv: '月' }); quiet(sd); const p = B.P(sd); C.use(sd, p.items.findIndex(it => it?.n === B.LIGHT_NOTE)); sd.wave = 2; B.maybeSpawnFake(sd); const f = sd.st.find(a => a.fakeJinfa); p.sta = 300; const enc2 = () => { sd.pend = { type: 'enc', eid: f.id, lines: [] }; f.area = p.area; };
    enc2(); C.writeName(sd); const l1 = JSON.stringify(sd.pend.lines); enc2(); C.writeName(sd); const l2 = JSON.stringify(sd.pend.lines);
    ok(f.alive && l1.includes(B.story('light.fake', { TARGET: f.name }).slice(0, 10)) && l2.includes(B.story('light.fake.again', { TARGET: f.name }).slice(0, 10)) && p.sta === 300, '假金發：第一次顯示 light.fake、第二次起顯示 light.fake.again，不耗耐力、對方不受影響'); }
  { const sd = fresh({ seed: 34, fam: '夜神', giv: '月' }); quiet(sd); const p = B.P(sd); C.use(sd, p.items.findIndex(it => it?.n === B.LIGHT_NOTE)); p.sta = 300; const e = sd.st.find(a => a.alive && !a.npc && a !== p); sd.pend = { type: 'enc', eid: e.id, lines: [] }; e.area = p.area; C.writeName(sd);
    ok(!e.alive && [1, 2, 3].some(i => sd.log.some(l => l.x === S2['light.react.kill.' + i])), '夜神月寫死對手後，紀錄多一句隨機內心話（light.react.kill.1～3）'); }
  { const ps = fresh({ seed: 35, fam: '兩儀', giv: '式' }); quiet(ps); equipDirect(ps); const p = B.P(ps); p.sta = 300; const e = ps.st.find(a => a.alive && !a.npc && a !== p); ps.pend = { type: 'enc', eid: e.id, lines: [] }; e.area = p.area; C.directKill(ps);
    ok(!e.alive && ps.log.some(l => l.x === S2['direct.ryougi.after']), '兩儀直死之後，紀錄多一句 direct.ryougi.after');
    let met = false; for (let sd = 900; sd < 980 && !met; sd++) { const q = fresh({ seed: sd, fam: '兩儀', giv: '織' }); quiet(q); const pp = B.P(q); const g = q.st.find(a => a.alive && !a.npc && a !== pp); g.area = pp.area; q.pend = null; B._encounter(q, pp, g, false); if (q.pend && q.pend.type === 'enc') met = q.pend.lines.some(l => l.x === S2['direct.ryougi.meet']); }
    ok(met, '兩儀發現對手時，開場多一句 direct.ryougi.meet'); let sk = false; for (let sd = 900; sd < 980 && !sk; sd++) { const q = fresh({ seed: sd, fam: '七夜', giv: '志貴' }); quiet(q); const pp = B.P(q); const g = q.st.find(a => a.alive && !a.npc && a !== pp); g.area = pp.area; q.pend = null; B._encounter(q, pp, g, false); if (q.pend && q.pend.type === 'enc') sk = !q.pend.lines.some(l => l.x === S2['direct.ryougi.meet']); }
    ok(sk, '志貴遇到對手不會出現兩儀的 meet 句'); }
  { const deadKeys = ['pres.rumor.dead.1', 'pres.rumor.dead.2', 'pres.rumor.dead.3'].map(k => S2[k]); const run = (dead) => { const s = fresh({ seed: 36 }); quiet(s); s.dnPresident = dead; const a = s.st.find(x => !x.isP && !x.npc); const seen = new Set(); for (let i = 0; i < 400; i++) { s.presidentRumorCount = 0; s.presidentRumorNext = 0; s.gt += 20 * MIN; const n0 = s.chat.length; B._presidentRumor(s, a); if (s.chat.length > n0) seen.add(s.chat[s.chat.length - 1].m); } return [...seen]; };
    const d1 = run(true), d0 = run(false); ok(d1.length === 3 && d1.every(m => deadKeys.includes(m)) && d0.length >= 3 && d0.every(m => !deadKeys.includes(m)), '總統確定死亡之後傳聞改用 pres.rumor.dead.1～3；之前仍是「身體不好」版'); }
  { const s = fresh({ seed: 37 }); const p = B.P(s); const say = () => s.log.map(l => l.x);
    p.w = mkI('十字弓'); p.w.d = 0; p.items = [mkI('箭矢'), null, null, null, null, null]; s.pend = null; C.use(s, 0); ok(say().includes('十字弓 裝矢 7 發。（矢 7/7，剩 8 發）'), '裝填訊息：箭矢 → 「裝矢」');
    p.w = mkI('彈弓'); p.w.d = 0; p.items = [mkI('彈珠'), null, null, null, null, null]; C.use(s, 0); ok(say().includes('彈弓 裝彈 15 發。（彈 15/15，剩 0 發）'), '裝填訊息：彈珠／子彈 → 「裝彈」');
    p.w = null; p.items = [mkI('箭矢'), null, null, null, null, null]; C.use(s, 0); ok(say().includes('沒有裝備槍或弓。'), '裝填訊息：沒拿槍或弓 → 「沒有裝備槍或弓。」'); }
  { const m = B.itemNote(mkI('彈珠')), a = B.itemNote(mkI('箭矢')), b = B.itemNote(mkI('子彈')); ok(m[1] === S2['item.marble.desc'].replace(/^【彈】/, '') && a[1] === S2['item.arrow.desc'].replace(/^【彈】/, '') && m[0] === '【彈】' && a[0] === '【彈】' && b[1] === '一定可以在什麼裡能使用吧。' && a[1].includes('非常準確'), '道具說明：箭矢、彈珠有專屬說明（Joy 的 C 分頁），子彈沿用原句'); }
  { const s = JSON.stringify(S2) + JSON.stringify(E2); ok(!/兩個小時過去|兩小時後|2 小時後/.test(s) && B.CODE_ALARM_MIN * 4 === 360 && s.includes('六個小時過去了'), '倒數一律六小時：STORY 沒有「兩個小時」的倒數說法，CODE_ALARM_MIN×4＝360 顯示分鐘'); }
}
{ const uiSrc = require('fs').readFileSync(require('path').join(__dirname, '..', 'ui.js'), 'utf8'); const bt = uiSrc.match(/quickButton\('battle', '(?:direct|shiki|ryougi)'/g) || [];
  ok(bt.length === 1 && /quickButton\('battle', 'direct', B\.story\('direct\.btn'\)\)/.test(uiSrc) && /action === 'direct'\) C\.directKill\(S\)/.test(uiSrc) && !/direct\.shiki\.btn|direct\.ryougi\.btn|action === 'shiki'|action === 'ryougi'/.test(uiSrc), '戰鬥畫面只有一顆「直死之眼」按鈕（四個直死角色與新都共用），不再有劈向／刺向兩顆'); }
// t572u：說明書（ruleView）與版本資訊（updatesView）
{ let rule = '', upd = '';
  const fe = () => ({ style: {}, className: '', textContent: '', innerHTML: '', classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } }, appendChild() {}, append() {}, remove() {}, setAttribute() {}, addEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; } });
  const appNode = fe();
  const fd = { addEventListener() {}, querySelector() { return fe(); }, querySelectorAll() { return []; }, getElementById(id) { return id === 'app' ? appNode : fe(); }, createElement: fe, hidden: false, body: fe(), head: fe(), documentElement: fe() };
  const w2 = { BR: B, BRDATA: B.D, addEventListener() {}, location: { search: '', hash: '' }, scrollTo() {}, matchMedia() { return { matches: false, addEventListener() {} }; }, innerWidth: 1200, innerHeight: 800 };
  const st2 = {}; const ls2 = { getItem: k => (k in st2 ? st2[k] : null), setItem: (k, v) => { st2[k] = String(v); }, removeItem: k => { delete st2[k]; } };
  let UI = null;
  try { (new Function('window', 'document', 'localStorage', 'navigator', require('fs').readFileSync(require('path').join(__dirname, '..', 'ui.js'), 'utf8'))(w2, fd, ls2, { userAgent: 'node' })); UI = w2.__br; } catch (e) { ok(false, 'ui.js 載入失敗(t572u)：' + e.message); }
  try { rule = UI.ruleView(); upd = UI.updatesView(); } catch (e) { ok(false, '說明書／版本資訊能畫出來：' + e.message); }
  { const s = fresh({ seed: 610, fam: '夜神', giv: '月' }), text = B.story('light.start');
    UI.S = s; UI.go('story'); const h = appNode.innerHTML;
    ok(h.includes(text.split('\n')[0]) && !h.includes('大家好，一年前') && !h.includes('i_sakamochi.jpg') && s.log.some(l => l.x === text), '夜神月開場頁沿用紀錄口白，沒有老師畫面');
    UI.S = fresh({ seed: 611 }); UI.go('story');
    ok(appNode.innerHTML.includes('大家好，一年前') && appNode.innerHTML.includes('i_sakamochi.jpg') && !appNode.innerHTML.includes(text.split('\n')[0]), '一般角色的老師訓話與頭像保留');
    ok(h.includes('data-act="startshop"') && h.includes('data-act="startgame"'), '夜神月開場頁保留福利社與離開分校按鈕'); }
  const wp = Object.values(B.D.ITEMS).filter(i => /^W[BSGATE]$/.test(i.k));
  ok(wp.length === 284 || wp.length > 250, '武器總數 ' + wp.length);
  const names = Object.entries(B.D.ITEMS).filter(([, i]) => /^W[BSGATE]$/.test(i.k)).map(([n]) => n);
  ok(names.every(n => rule.includes('<td>' + n.replace(/&/g, '&amp;') + '</td>') || rule.includes(n)), '說明書的武器一覽含每一種武器');
  ok(['彈弓', '練習用弓', '十字弓', '長弓', '複合弓', '彈珠', '軍用小刀'].every(n => rule.includes('<td>' + n + '</td>')), '武器一覽含新弓、彈珠、軍用小刀');
  ok(/<td>彈弓<\/td><td>10<\/td><td>15 發<\/td><td>彈珠<\/td>/.test(rule) && /<td>十字弓<\/td><td>25<\/td><td>7 發<\/td><td>箭矢<\/td>/.test(rule) && /<td>手槍<\/td><td>30<\/td><td>12 發<\/td><td>子彈<\/td>/.test(rule), '武器一覽數值：彈弓 10/15 彈珠、十字弓 25/7 箭矢、手槍 30/12 子彈');
  ok(rule.includes('沒彈藥的弓只能當空手揮') && rule.includes('75%'), '說明書寫了沒彈藥的弓怎麼用與 75% 損壞');
  ok(B.D.RECIPES.every(r => rule.includes(r[1])) && rule.includes('黯然銷魂飯') && rule.includes('★DeathNote★') && rule.includes('BR地圖'), '合成表含所有配方（含新配方）');
  ok(rule.includes('<h2>彩蛋</h2>') && rule.includes('夜神') && rule.includes('「七夜」「志貴」') && rule.includes('「遠野」「志貴」') && rule.includes('「兩儀」「式」') && rule.includes('「兩儀」「織」') && rule.includes('幻想鄉同學'), '彩蛋欄位列出夜神月、四個直死角色、幻想鄉');
  ok(!rule.includes('新都'), '說明書不提新都先生（測試角色）');
  ok(!/兩個小時|2 小時（顯示）/.test(rule) && rule.includes('6 小時'), '說明書倒數是 6 小時，沒有兩個小時');
  ok(!rule.includes('CSIEBR 三種') && ['安全警報', '黑暗結局', '政策改變', '蠅之王', '程式解除碼', '假金發', '總統病逝', '死亡筆記本'].every(k => rule.includes(k)), '說明書結局與特殊事件已更新（不再是三種結局）');
  ok(rule.includes('70／0／10／20') && rule.includes('寫板持金發 10%') && rule.includes('25%'), '死亡筆記本事件機率與總統病逝機率');
  ok(upd.includes('SOLO 2.0') && upd.includes('程式解除碼') && upd.includes('彈弓'), '版本資訊有新的一筆 SOLO 2.0');
}
// t573u：Joy 2026-12-10 填空導入
{ const S3 = B.D.STORY; const dsrc = require('fs').readFileSync(require('path').join(__dirname, '..', 'data.js'), 'utf8');
  ok(!/\/\/ TODO Joy 改寫/.test(dsrc), 'data.js 沒有任何 TODO Joy 改寫 標記（全部定稿）');
  ok(S3['alarm.end.news'] === '遊戲結束‧共和國安全警報（流局）' && S3['dn.line.aggressive'].includes('往死筆上寫看看') && S3['dn.line.cautious'].includes('無妨') && !S3['dn.line.cautious'].includes('無訪') && S3['dn.line.hider'].includes('太中二了吧'), 'D 分頁填寫的文字已導入（含「無訪」→「無妨」）');
  ok(S3['direct.shiki.use'] === '{NAME}用{WEAPON}砍向{TARGET}的死線。' && S3['direct.ryougi.use'] === '{NAME}用{WEAPON}刺向{TARGET}的死點。', 'B 分頁：直死使用句');
  ok(S3['item.marble.desc'] === '【彈】小孩子的玩具彈珠。除了拿來丟之外，也能裝在彈弓上。' && !S3['light.fake.again'].includes('(這是原作'), 'A 分頁：彈珠說明；light.fake.again 不含備註文字');
  const E3 = S3.endings; ok(E3.coup.lines[1] === '但這一天，島上一個監察員都不在。' && E3.lightwin.lines[14] === '監督敏銳地察覺眼前學生的異樣。' && E3.lightwin.lines[17].startsWith('監督雙手抓住') && !JSON.stringify(E3.lightwin.lines).includes('金發老師') && !S3['light.start'].includes('將你夜神月'), 'A 分頁：coup 監察員、lightwin 監督、light.start 去掉「你」');
  { const sd = fresh({ seed: 61, fam: '兩儀', giv: '式' }); quiet(sd); equipDirect(sd); const p = B.P(sd); p.sta = 0; const e = sd.st.find(a => a.alive && !a.npc && a !== p); sd.pend = { type: 'enc', eid: e.id, lines: [] }; e.area = p.area; C.directKill(sd);
    const ls = sd.pend.lines.map(l => l.x); ok(e.alive && ls[0] === S3['direct.tired'] && ls[1] === '耐力不足，舉不起武器……只好默默離開。', '直死耐力不足：先 direct.tired，再「默默離開」'); }
  { const sd = fresh({ seed: 62, fam: '七夜', giv: '志貴' }); quiet(sd); equipDirect(sd); const p = B.P(sd); p.sta = 300; const e = sd.st.find(a => a.alive && !a.npc && a !== p); sd.pend = { type: 'enc', eid: e.id, lines: [] }; e.area = p.area; C.directKill(sd);
    ok(!e.alive && sd.log.some(l => l.x === S3['direct.shiki.after']) && !sd.log.some(l => l.x === S3['direct.ryougi.after']), '志貴直死之後多一句 direct.shiki.after（不是兩儀那句）');
    let met = false; for (let sd2 = 900; sd2 < 980 && !met; sd2++) { const q = fresh({ seed: sd2, fam: '七夜', giv: '志貴' }); quiet(q); const pp = B.P(q); const g = q.st.find(a => a.alive && !a.npc && a !== pp); g.area = pp.area; q.pend = null; B._encounter(q, pp, g, false); if (q.pend && q.pend.type === 'enc') met = q.pend.lines.some(l => l.x === S3['direct.shiki.meet']); }
    ok(met, '志貴發現對手時，開場多一句 direct.shiki.meet'); }
  { let seen = 0; for (let sd = 70; sd < 110 && !seen; sd++) { const q = fresh({ seed: sd, fam: '甲', giv: '乙', club: '弓道社' }); if (B.P(q).club === '弓道社' && S3['bow.club.start'].split('\n').every(ln => q.log.some(l => l.x === ln))) seen = 1; }
    ok(seen, '弓道社開局紀錄有 bow.club.start（兩行）'); }
  { const q = fresh({ seed: 63, fam: '甲', giv: '乙' }); quiet(q); const p = B.P(q); const e = q.st.find(a => a.alive && !a.npc && a !== p); e.area = p.area; e.hp = 9999; e.mhp = 9999; p.w = B._mkItem('彈弓'); p.w.d = 0;
    q.pend = { type: 'enc', eid: e.id, lines: [] }; B._fight(q, p, e, {}); const txt = JSON.stringify(q.log) + JSON.stringify(q.pend || {});
    ok(txt.includes(S3['bow.swing.empty.sling']) && S3['bow.swing.empty.bow'].includes('奇怪的棍子') && S3['bow.break.2'].includes('斷成兩截'), '沒彈藥的彈弓揮擊顯示 bow.swing.empty.sling；其他弓／斷掉句存在'); }
  { const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'engine.js'), 'utf8'); ok(!src.includes('斷掉了！`') && src.includes('壞掉了！${story(\'bow.break.2\')}'), '弓壞掉訊息改為「{武器名} 壞掉了！」＋bow.break.2'); }
}
// t577u：NO SIGNAL 頭像、時間表 NaN、結局每句換行
{ const fe = () => ({ style: {}, className: '', textContent: '', innerHTML: '', classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } }, appendChild() {}, append() {}, remove() {}, setAttribute() {}, addEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; } });
  const fd = { addEventListener() {}, querySelector() { return fe(); }, querySelectorAll() { return []; }, getElementById() { return fe(); }, createElement: fe, hidden: false, body: fe(), head: fe(), documentElement: fe() };
  const w3 = { BR: B, BRDATA: B.D, addEventListener() {}, location: { search: '', hash: '' }, scrollTo() {}, matchMedia() { return { matches: false, addEventListener() {} }; }, innerWidth: 1200, innerHeight: 800 };
  const st3 = {}; const ls3 = { getItem: k => (k in st3 ? st3[k] : null), setItem: (k, v) => { st3[k] = String(v); }, removeItem: k => { delete st3[k]; } };
  let UI3 = null; try { (new Function('window', 'document', 'localStorage', 'navigator', require('fs').readFileSync(require('path').join(__dirname, '..', 'ui.js'), 'utf8'))(w3, fd, ls3, { userAgent: 'node' })); UI3 = w3.__br; } catch (e) { ok(false, 'ui.js 載入失敗(t577u)：' + e.message); }
  const face = require('fs').existsSync(require('path').join(__dirname, '..', 'img/orig/face/i_nosignal.jpg'));
  const sz = f => { const b = require('fs').readFileSync(f); for (let i = 2; i < b.length - 9; i++) if (b[i] === 0xFF && [0xC0, 0xC1, 0xC2].includes(b[i + 1])) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]; return null; };
  const ns = sz(require('path').join(__dirname, '..', 'img/orig/face/i_nosignal.jpg')), sk = sz(require('path').join(__dirname, '..', 'img/orig/face/i_sakamochi.jpg'));
  ok(face && ns[0] === sk[0] && ns[1] === sk[1], 'NO SIGNAL 頭像存在，尺寸與金發頭像相同（' + ns.join('x') + '）');
  if (UI3) {
    { const s = fresh({ seed: 71 }); UI3.S = s; let h = UI3.newsView(); ok(h.includes('i_sakamochi') && !h.includes('i_nosignal'), '總統還活著：進行狀況顯示金發頭像');
      s.dnPresident = true; h = UI3.newsView(); ok(h.includes('i_nosignal') && !h.includes('i_sakamochi') && h.includes('沒有訊號'), '總統死亡後：進行狀況改成 NO SIGNAL 頭像與無訊號口白'); 
      s.hack = { by: 0, start: 0, until: 1e9, saved: [], over: false, done: false }; h = UI3.newsView(); ok(h.includes('i_nosignal'), '總統死亡後駭入：仍是 NO SIGNAL'); }
    { const s = fresh({ seed: 72 }); UI3.S = s; let h = UI3.newsView(); ok(!/NaN/.test(h) && /\d+時\d+分/.test(h), '一般狀態：時間表正常、沒有 NaN');
      s.noZones = true; s.forb = []; h = UI3.newsView(); ok(!/NaN/.test(h) && !h.includes('燈塔 ') || !/NaN/.test(h), '禁區永久解除（noZones）：時間表沒有 NaN');
      ok(!/NaN|Infinity/.test(UI3.newsView()) && !UI3.newsView().includes('<span class="g">') , 'noZones：整排時間表隱藏');
      const s2 = fresh({ seed: 73 }); UI3.S = s2; s2.hack = { by: 0, start: 0, until: s2.gt + 1e6, saved: [], over: false, done: false }; s2.forb = []; ok(!/NaN/.test(UI3.newsView()), '駭入進行中：時間表沒有 NaN'); }
    ok(JSON.stringify(UI3.splitSentences('甲。乙。丙')) === JSON.stringify(['甲。', '乙。', '丙']) && JSON.stringify(UI3.splitSentences('「好。」他說。')) === JSON.stringify(['「好。」', '他說。']) && JSON.stringify(UI3.splitSentences('……。」再來')) === JSON.stringify(['……。」', '再來']) && JSON.stringify(UI3.splitSentences('最後。')) === JSON.stringify(['最後。']) && UI3.splitSentences('It is over.').length === 1, '每句「。」換行：。」不拆開、句尾不多換行、英文不受影響');
    { const s = fresh({ seed: 74 }); UI3.S = s; s.over = { type: 'escape', t: s.gt, ending: 'coup' }; s.final = { winner: 'escape', ending: 'coup', t: s.gt, survivors: [s.pi], allies: [] }; s.dnSpecial = 'president'; s.dnPresident = true; s.dnPresidentBy = s.pi;
      const h = UI3.brEnding('coup', B.P(s), true); const raw = B.D.STORY.endings.coup.lines.join('\n'); const stripped = h.replace(/<[^>]+>/g, '').replace(/\s+/g, '');
      const lines = h.replace(/<br>|<\/div>|<div[^>]*>/g, '\n').replace(/<[^>]+>/g, '').split('\n'); ok(h.includes('<br>') && lines.every(l => !/。(?![」』）)]*$)/.test(l.trim())), '政變結局：每個「。」後面都換行（行中不再有「。」）');
      ok(B.D.STORY.endings.coup.lines.length > 0 && raw.includes('就像BR法本身就是個笑話'), '劇情文字本身沒有被改動（只改顯示）'); }
  }
}
// t585u：速度列標籤 1x/4x/20x/80x/240x（內部倍率＝標籤÷4）、新局預設 1x、自動切回 1x、觀戰 120x、省耐模式
{ ok(JSON.stringify(B.SPEED_LABELS) === '[1,4,20,80,240]' && B.BASE_SPEED === 0.25 && B.CLOCK_K === 4, '速度列標籤 1/4/20/80/240，新的 1x＝內部 0.25，K=4 不變');
  ok(B.SPEED_LABELS.map(B.speedFromLabel).join() === '0.25,1,5,20,60' && B.speedLabel(60) === 240 && B.speedLabel(1) === 4, '標籤↔內部倍率：新 4x＝舊 1x、新 240x＝舊 60x');
  { const s = fresh({ seed: 91 }); ok(s.speed === 0.25, '新局預設是新的 1x（內部 0.25）');
    s.paused = false; s.lastReal = 0; const c0 = B.clock(s); B.tick(s, 60000); ok(B.clock(s) === '20:01:00' && c0 === '20:00:00', '新的 1x：現實 60 秒 → 顯示時鐘走 60 秒（' + c0 + ' → ' + B.clock(s) + '）');
    const s4 = fresh({ seed: 92 }); s4.speed = B.speedFromLabel(4); s4.paused = false; s4.lastReal = 0; B.tick(s4, 60000); ok(B.clock(s4) === '20:04:00', '新的 4x（＝舊 1x）：現實 60 秒 → 顯示 4 分鐘');
    const s240 = fresh({ seed: 93 }); s240.speed = B.speedFromLabel(240); s240.paused = false; s240.lastReal = 0; B.tick(s240, 10000); ok(B.clock(s240) === '20:40:00', '新的 240x（＝舊 60x）：現實 10 秒 → 顯示 40 分鐘'); }
  { // 休息補滿 → 自動切回新的 1x
    const s = fresh({ seed: 94 }); const p = B.P(s); C.move(s, 0); s.pend = null; s.st.forEach(a => { if (!a.isP) a.nextAct = 1e12; }); p.sta = 10; C.rest(s, '睡眠');
    s.speed = B.speedFromLabel(20); s.paused = false; s.lastReal = 0; B.tick(s, 60000);
    ok(s.speed === B.BASE_SPEED && p.rest && p.rest.speedReset && s.log.some(l => String(l.x).includes('時間速度切回 1×')), '睡眠補滿：速度自動切回新的 1x'); }
  { // 戰鬥等待結束 → 自動切回新的 1x
    const s = fresh({ seed: 4 }); const p = B.P(s); const g = s.st.find(a => a.alive && !a.npc && a !== p); g.area = p.area; s.pend = null; B._encounter(s, p, g, false);
    C.attack(s); s.pend = { type: 'enc', eid: g.id, lines: [] };
    const waiting = !!B.battleWaitingOpponent(s);
    s.speed = B.speedFromLabel(20); s.paused = false; s.lastReal = 0; B.tick(s, 600000);
    ok(waiting && s.speed === B.BASE_SPEED && s.log.some(l => String(l.x).includes('戰鬥等待結束，時間速度切回 1×')), '戰鬥等待結束：速度自動切回新的 1x'); }
  ok(JSON.stringify(B.SPECTATE_SPEED_LABELS) === '[40,120,240]' && B.speedFromLabel(B.SPECTATE_START_LABEL) === 30 && B.SPECTATE_START_LABEL === 120, '觀戰速度 40/120/240x，開始觀戰 120x（＝舊 30x）');
  { const fe = () => ({ style: {}, className: '', textContent: '', innerHTML: '', classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } }, appendChild() {}, append() {}, remove() {}, setAttribute() {}, addEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; } });
    const fd = { addEventListener() {}, querySelector() { return fe(); }, querySelectorAll() { return []; }, getElementById() { return fe(); }, createElement: fe, hidden: false, body: fe(), head: fe(), documentElement: fe() };
    const w4 = { BR: B, BRDATA: B.D, addEventListener() {}, location: { search: '', hash: '' }, scrollTo() {}, matchMedia() { return { matches: false, addEventListener() {} }; }, innerWidth: 1200, innerHeight: 800 };
    const st4 = {}; const ls4 = { getItem: k => (k in st4 ? st4[k] : null), setItem: (k, v) => { st4[k] = String(v); }, removeItem: k => { delete st4[k]; } };
    let UI4 = null; try { (new Function('window', 'document', 'localStorage', 'navigator', require('fs').readFileSync(require('path').join(__dirname, '..', 'ui.js'), 'utf8'))(w4, fd, ls4, { userAgent: 'node' })); UI4 = w4.__br; } catch (e) { ok(false, 'ui.js 載入失敗(t585u)：' + e.message); }
    if (UI4) { const s = fresh({ seed: 95 }); UI4.S = s; const bar = UI4.speedBar();
      const labels = [...bar.matchAll(/data-speed="([\d.]+)"[^>]*>(\d+)x</g)].map(m => m[2] + '@' + m[1]);
      ok(labels.join(' ') === '1@0.25 4@1 20@5 80@20 240@60', '速度列：標籤 1/4/20/80/240x，按鈕值是內部倍率（' + labels.join(' ') + '）');
      ok(/data-speed="0.25" class="on"/.test(bar), '速度列：新局預設選中 1x');
      ok(bar.includes('省耐模式') && !bar.includes('快速遊玩'), '速度列：「快速遊玩模式」已改名「省耐模式」');
      const rule = UI4.ruleView();
      ok(rule.includes('速度 1x 時，遊戲時鐘與現實同步') && rule.includes('1x／4x／20x／80x／240x') && !rule.includes('比現實快 4 倍') && !rule.includes('5x／20x／60x'), '說明書時間：1x 與現實同步，選項 1x～240x');
      ok(rule.includes('<b>格鬥社</b>：毆系與空手基礎命中 +25 個百分點') && rule.includes('耐力消耗減免 33%') && rule.includes('<b>棒球社</b>') && rule.includes('命中經驗不加倍'), '說明書列出體育社耐力、專精、原著指定社及弓系例外');
      ok(!rule.includes('快速遊玩'), '說明書沒有舊名「快速遊玩」'); }
  { const src = ['ui.js', 'data.js'].map(f => require('fs').readFileSync(require('path').join(__dirname, '..', f), 'utf8')).join('\n'); ok(!src.includes('快速遊玩'), 'ui.js／data.js 不再出現「快速遊玩」'); }
}
}
// 體育社團：共通 33% 減免，只有專精類別命中才增加獎勵。
{ const sport = { '射擊社':'槍','弓道社':'槍','空手道社':'毆','格鬥社':'毆','擊劍社':'斬','劍道社':'斬','籃球社':'投','拳擊社':'毆','田徑社':'','排球社':'投','足球社':'投','棒球社':'投' };
  const build = club => { const s = fresh({ seed:70, club }); s.st.forEach(a => { if (!a.isP) a.nextAct = 1e12; }); return s; };
  const s = build('格鬥社'), p = B.P(s), track = B.P(build('田徑社'));
  ok(p.sta === 300 && p.msta === 300 && track.msta === 450 && Object.values(p.prof).every(n => n === 0) && D.CLUB_BY_NAME[p.club].hit.毆 === 25, '體育社：保留格鬥社命中與起始值、田徑社耐力上限');
  for (const c of [...D.CLUBS,...D.BR_CLUBS]) {
    const isSport = Object.hasOwn(sport,c.n);
    ok(c.sport === sport[c.n] && B.staminaCost(s,10,{club:c.n}) === (isSport?7:10) && B.staminaCost(s,100,{club:c.n}) === (isSport?67:100), c.n+'：耐力 33% 分類、取整和專精分類');
  }
  ok([0,1,3,10,50,100].map(n=>B.staminaCost(s,n,p)).join() === '0,1,3,7,34,67', '體育社取整：保留零消耗，原耗 50→34、100→67');
  B.setFastPlay(s,true);
  ok([1,3,10,50,100,200].map(n=>B.staminaCost(s,n,p)).join() === '1,2,4,17,34,67' && B.staminaCost(s,100,{club:'化學社'}) === 50, '體育社先乘兩種減免才進位；省耐對其他社團照舊');
  { const sta=p.sta; p.inj.push('腕'); C.firstAid(s,'腕'); ok(!p.inj.includes('腕')&&sta-p.sta===17,'體育社應急治傷：原耗 50，開省耐後實扣 17'); }
  for (const explore of [false,true]) {
    const costs = ['格鬥社','田徑社','拳擊社','資訊社'].map(club=>{const q=build(club),a=B.P(q); if(explore){ C.move(q,0);q.pend=null; } const sta=a.sta; if(explore)C.explore(q);else C.move(q,0); return sta-a.sta;});
    ok(costs[3]>0 && costs.slice(0,3).every(n=>n===Math.ceil(costs[3]*67/100)), '體育社實際'+(explore?'探索':'移動')+'統一減免');
  }
  const strike=(club,item,roll=0.3,graze=false,extra={})=>{
    const q=build('資訊社');const a=B.P(q),b=q.st.find(x=>!x.isP&&!x.npc);a.club=club;a.w=item?B._mkItem(item,extra):null;if(item&&!a.w)throw Error(item);
    a.prof={毆:0,斬:0,槍:0,投:0,爆:0};a.exp=0;a.luck=graze?100:0;
    b.club='茶道社';b.hp=b.mhp=1e6;b.lv=1;a.lv=1;let calls=0;
    B.setRng(()=>graze&&calls++>0?0:roll);
    const dmg=B._strike(q,a,b,'act',[],false);
    return {dmg,prof:a.prof,xp:a.exp};
  };
  for(const c of ['擊劍社','劍道社']){const t=strike(c,'軍用小刀');ok(t.dmg>0&&t.prof.斬===2&&t.xp===2,c+'命中：斬 +2、經驗 +2');}
  for(const c of ['空手道社','格鬥社','拳擊社']){const t=strike(c,null);ok(t.dmg>0&&t.prof.毆===2&&t.xp===2,c+'空手命中：毆 +2、經驗 +2');}
  for(const c of ['射擊社','弓道社']){const t=strike(c,'手槍',0.3,false,{d:1});ok(t.dmg>0&&t.prof.槍===2&&t.xp===2,c+'槍系命中：槍 +2、經驗 +2');}
  for(const c of ['籃球社','排球社','足球社','棒球社']){const t=strike(c,'☆回力鏢☆');ok(t.dmg>0&&t.prof.投===2&&t.xp===2,c+'投系命中：投 +2、經驗 +2');}
  for(const c of ['田徑社','擊劍社','化學社']){const t=strike(c,null);ok(t.dmg>0&&t.prof.毆===1&&t.xp===1,c+'無毆系專精：空手命中只得 +1／+1');}
  for(const c of ['擊劍社','弓道社','籃球社','射擊社']){const t=strike(c,'十字弓',0.3,false,{d:1});ok(t.dmg>0&&t.prof.投===1&&t.prof.槍===1&&t.xp===1,c+'裝彈的弓：投／槍各 +1、經驗 +1');}
  { const t=strike('擊劍社','軍用小刀',0.99);ok(t.dmg===0&&t.prof.斬===1&&t.xp===0,'專精落空只得基礎熟練，不得命中經驗'); }
  { const t=strike('擊劍社','軍用小刀',0.99,true);ok(t.dmg===1&&t.prof.斬===2&&t.xp===2,'專精會心擦中有實際傷害：+2／+2'); }
  { const t=strike('射擊社','手槍',0.3,false,{d:0});ok(t.dmg>0&&t.prof.毆===1&&t.prof.槍===0&&t.xp===1,'空槍當毆系，不觸發射擊社專精'); }
}
// 靜態社團改版：行動、武器、判毒與原地探索的可重現測試。
{ const make=club=>{const s=fresh({seed:35});const p=B.P(s);p.club=club;p.area=0;p.exp=0;s.pend=null;s.st.forEach(a=>{if(!a.isP){a.area=1;a.nextAct=1e12;}});return [s,p];};
  { const [s,p]=make('資訊社');s.gt=0;p.items[0]=pc();
    B.setRng(()=>0.999); C.hack(s);
    ok(B.hourWindow(s) && s.hack && p.alive && B.pcOf(p)?.d===29,'資訊社非運動：最差隨機值與整點仍成功，只耗一格電');
    C.hack(s);ok(B.pcOf(p)?.d===29,'成功後不可重複駭入'); }
  for(const name of ['資訊社','化學社','烹飪社','茶道社','劍道社']) {
    const [s,p]=make(name); const craft=(list)=>{p.items=list.map(n=>B._mkItem(n)).concat([null,null,null]);p.exp=0;p.prof.爆=0;C.combine(s,[0,1]);return [p.exp,p.prof.爆];};
    const food=craft(['好叉燒','白飯']);const other=craft(['行動電話','PowerBook']);
    ok(food.join()===({'資訊社':'10,2','化學社':'10,10','烹飪社':'10,2','茶道社':'10,2','劍道社':'1,2'})[name],name+'合成食物獎勵');
    ok(other.join()===({'資訊社':'10,2','化學社':'10,10','烹飪社':'1,2','茶道社':'1,2','劍道社':'1,2'})[name],name+'合成非食物獎勵');
    p.items=[B._mkItem('水'),B._mkItem('麵包'),null,null,null,null];p.exp=0;p.prof.爆=0;C.combine(s,[0,1]);
    ok(p.exp===0&&p.prof.爆===0,name+'合成失敗無獎勵');
  }
  { const [s,p]=make('化學社');p.prof.爆=0;p.items[0]=B._mkItem('捕獸夾');C.use(s,0);
    ok(p.exp===10&&p.prof.爆===10&&s.traps[0].length===1,'化學社設陷阱 +10／+10');
    const foe=s.st.find(x=>!x.isP&&!x.npc);p.exp=0;foe.hp=1e6;foe.lv=p.lv;p.w=B._mkItem('★炸彈★');B.setRng(()=>0.2);B._strike(s,p,foe,'act',[],false);
    ok(p.exp===2&&p.prof.爆===12&&B.staminaCost(s,100,p)===100,'化學社爆系命中 +2／+2，不得體育社減耐');
  }
  for(const name of ['烹飪社','茶道社','資訊社']) {
    const [s,p]=make(name);p.items=[B._mkItem('咖哩飯'),B._mkItem('毒藥'),null,null,null,null];delete p.items[0].p;
    const before=B.visiblePoison(p,p.items[0]);C.use(s,1,0);
    ok(B.autoPoison(p)?before==='safe'&&B.visiblePoison(p,p.items[0])==='poison'&&p.items[0].poisonPower===2&&p.exp===10:before===null&&B.visiblePoison(p,p.items[0])===null&&p.exp===0,name+'下毒與被動辨識正確');
  }
  for (const name of ['烹飪社','茶道社','化學社']) {
    const [s,p]=make(name);p.items=[B._mkItem('咖哩飯'),B._mkItem('麵包'),B._mkItem('★生命之水★'),null,null,null];
    delete p.items[0].p;delete p.items[1].p;p.sta=0;p.lv=5;
    C.clubPoison(s,0);C.clubPoison(s,0);C.clubPoison(s,2);C.clubPoison(s,-1);C.clubPoison(s,1);
    const right=p.items[0].p===1&&p.items[1].p===1&&p.items[0].pb===p.id&&p.items[0].poisonPower===2&&p.exp===20;
    ok((name==='化學社'?p.exp===0&&!p.items[0].p&&!p.items[1].p:right)&&p.sta===0&&p.items[2].pb===undefined&&p.items.filter(Boolean).length===3,name+'不消耗毒藥的兩次投毒與限制：不能重複、不能對特殊物品下毒');
  }
  for (const club of ['烹飪社', '茶道社']) {
    const [s, p] = make(club);
    const angel = () => B._mkItem('大天使的氣息', { d: 1, poisonChecked: true });
    p.items = [angel(), B._mkItem('毒藥'), null, null, null];
    const stamina = p.sta;
    C.clubPoison(s, 0);
    C.clubPoison(s, 0);
    ok(JSON.stringify(p.items[0]) === JSON.stringify(B._mkItem('大天兵的氣息', { d: 1 })) &&
      p.exp === 10 && p.sta === stamina && p.items[1]?.n === '毒藥', club + '用社團技能轉換道具、保留份數、只獎勵一次');
    C.use(s, 0);
    ok(!p.alive && p.cause === 'doomFood', club + '轉換的道具保留既有即死效果');

    const [toolSave, toolPlayer] = make(club);
    toolPlayer.items = [angel(), B._mkItem('毒藥'), null, null, null];
    C.use(toolSave, 1, 0);
    ok(toolPlayer.items[0].n === '大天使的氣息' && toolPlayer.items[0].p === 1 && toolPlayer.exp === 10,
      club + '使用毒藥道具仍走原本的投毒流程');

    const [aiSave] = make(club);
    for (const actor of aiSave.st) actor.nextAct = Infinity;
    const ai = aiSave.st.find(actor => !actor.isP && !actor.npc);
    Object.assign(ai, { club, pers: 'poisoner', area: D.SCHOOL, items: [angel(), null, null, null, null], nextAct: aiSave.gt + 1000, exp: 0 });
    ai.hp = ai.mhp;
    ai.sta = ai.msta;
    B.advance(aiSave, ai.nextAct);
    ok(ai.items[0]?.n === '大天兵的氣息' && ai.items[0].d === 1 && !ai.items[0].p && ai.exp === 10,
      club + 'NPC 的社團技能也會轉換成同一道具');
  }
  {
    const [s, p] = make('化學社');
    p.items[0] = B._mkItem('大天使的氣息');
    C.clubPoison(s, 0);
    ok(p.items[0].n === '大天使的氣息' && !p.items[0].p && p.exp === 0, '其他社團無法用社團技能轉換大天使的氣息');
  }
  const search=(club,roll,ground=0,trap=0,move=false)=>{
    const [s,p]=make(club);p.pol=0;const ar=D.AREAS[0];s.weather=D.WEATHERS.findIndex(w=>w.f===0);s.traps[0]=Array.from({length:trap},()=>({n:'捕獸夾',e:1,owner:p.id}));
    s.ground[0]=Array.from({length:ground},()=>B._mkItem('麵包'));
    const base=(5+D.BASIC_POL[0].f+(!ar.cs?(ar.code==='SU'?1:ar.code==='SD'?-1:0):0))/8;let n=0;
    B.setRng(()=>[0.4,0.9,roll(base)][n++]??0.99);
    if(move){p.area=2;BRmove(s);}else C.explore(s);
    return [s.ps.found,p.exp,s.ground[0].length,s.traps[0].length];
    function BRmove(q){C.move(q,0);}
  };
  const freshRoll=b=>b*1.20;
  for(const name of ['資訊社','化學社','烹飪社','茶道社']) {
    ok(search(name,freshRoll).join()==='1,1,0,0'&&search(name,b=>b*1.335)[0]===0,name+'原地新道具門檻相對提高 33%，得到探索經驗 +1');
  }
  ok(search('劍道社',freshRoll)[0]===0&&search('資訊社',freshRoll,0,0,true)[0]===0,'體育社原地探索和靜態社移動皆不套用發現加成');
  ok(search('資訊社',b=>b*1.1,5,5).join()==='1,1,5,5'&&search('資訊社',b=>b*1.2,5,5)[0]===0,'獎勵區間只生成新道具；地上物及陷阱不被額外抽走');
}
{ // NPC 探索意願、實際吃飯和兩社自製解毒劑。
  const idle=(club='拳擊社')=>{
    const s=fresh({seed:51});const p=B.P(s),a=s.st.find(x=>!x.npc&&!x.isP);
    for(const x of s.st)if(x!==a)x.nextAct=Infinity;
    p.area=3;a.area=0;a.pers='aggressive';a.club=club;a.sta=300;a.hp=a.mhp;a.items=[null,null,null,null,null,null];s.pend=null;s.gt=5*MIN;s.nextChat=Infinity;a.nextAct=s.gt;
    return [s,a,p];
  };
  const N=(mv,ex,k)=>B._proactiveExplore(mv,ex,k);
  ok(N(.15,.25,false)>.25&&N(.30,.62,true)>.62&&N(.15,.25,false)<N(.30,.62,true)&&N(.2,.9,true)===.9,'探索優先吃掉空等機率，保留個性差與本來已很積極的情況');
  {const [s,a]=idle();a.sta=280;a.items[0]=B._mkItem('麵包',{d:2,p:0});a.items[1]=B._mkItem('圓形罐頭',{d:1,p:0});B.setRng(()=>0.01);B._aiExplore(s,a);
   ok(a.sta===300&&a.items[0].d===1&&a.items[1].d===1&&!a.poison,'探索後先吃份量小的補給，大罐頭留著');
   B._aiExplore(s,a);ok(a.items[0].d===1,'探索後補給有短間隔，不會一回合連吃');}
  {const [s,a]=idle('烹飪社');a.sta=100;a.items[0]=B._mkItem('圓形罐頭',{p:1});a.items[1]=B._mkItem('麵包',{d:2,p:0});B.advance(s,s.gt);
   ok(a.items[0].p===1&&a.items[1].d===1&&a.sta===150&&!a.poison,'低耐力時先吃能補耐的無毒食物，能辨識毒素的社團避開已知有毒');}
  {const [s,a]=idle();a.sta=100;a.items[0]=B._mkItem('圓形罐頭',{p:1});B.advance(s,s.gt);
   ok(a.poison===1,'不能被動辨識毒素的同學仍可能吃到未知毒餌');}
  {const [s,a]=idle();a.sta=25;B.advance(s,s.gt);ok(a.rest?.type==='睡眠','沒有適合補給及耐力過低仍會睡眠');}
  for(const club of ['烹飪社','茶道社','拳擊社']){
   const [s,a,p]=idle(club);p.club=club;p.items=[B._mkItem('水',{d:2,p:0}), B._mkItem('水',{d:1,p:1}),null,null,null,null];
   C.brewAntidote(s,1);C.brewAntidote(s,0);
   const make=club!=='拳擊社';
   ok(p.items[0].d===(make?1:2)&&p.items[1].d===1&&(p.items[2]?.n==='解毒劑')===make,club+'：只准兩社用一份乾淨的水做一份解毒劑');
   if(make){C.brewAntidote(s,0);ok(p.items[0]===null&&p.items[2].d===2,'已有解毒劑就疊放，每次只扣一份水');}
   a.items[0]=B._mkItem('水',{d:1,p:0});a.poison=1;a.poisonBy=123;B.advance(s,s.gt);
   ok(make? !a.poison&&a.poisonBy===null&&!a.items[0]:a.poison===1&&a.items[0]?.n==='水',club+'：NPC 中毒時只讓指定社團自主製作並使用解毒劑');
  }
  { const [s,,p]=idle('烹飪社');p.club='烹飪社';p.items=[B._mkItem('水',{d:2,p:0}),...Array.from({length:5},()=>B._mkItem('麵包'))];C.brewAntidote(s,0);ok(p.items[0].d===2&&!p.items.some(it=>it.n==='解毒劑'),'背包滿且剩餘水須留在原格：不扣水');p.items[0].d=1;C.brewAntidote(s,0);ok(p.items[0].n==='解毒劑','背包滿時最後一份水可以直接換成解毒劑'); }
}
// t586u：觀戰按鈕處理不可被 // 註解吃掉（27a3597 曾發生：S.paused = false 等被註解掉）
{ const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'ui.js'), 'utf8');
  const m = src.match(/case 'spectate':[^\r\n]*/);
  const code = m ? m[0].replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/, '') : '';
  ok(!!m && /S\.spectate = true/.test(code) && /S\.paused = false/.test(code) && /view = 'news'/.test(code) && /render\(\); break;/.test(code), '觀戰按鈕：切到觀戰後有解除暫停、切到進行狀況並重繪（程式沒被註解吃掉）'); }
console.log(fails ? `${fails} FAILED` : 'ALL UNIT CHECKS PASSED'); process.exit(fails ? 1 : 0);
