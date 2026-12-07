// 小型規則檢查：node test/unit.js
require('../data.js'); const B = require('../engine.js'); const D = B.D, MIN = B.MIN, C = B.C;
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const fresh = (o) => { const s = B.newGame(Object.assign({ fam: '測', giv: '試', seed: 42 }, o || {})); return s; };
// 1. 太快返回沒有效果；睡夠就回滿
{ const s = fresh(); const p = B.P(s); C.move(s, 0); s.pend = null; p.sta = 10; C.rest(s, '睡眠'); s.gt += 30000; C.restReturn(s); ok(p.sta === 10, '睡 30 秒就返回 → 沒有回復');
  C.rest(s, '睡眠'); s.gt += 4 * MIN; C.restReturn(s); ok(p.sta === p.msta, '睡 4 分鐘 → 耐力回滿 (' + p.sta + ')');
  p.hp = 30; C.rest(s, '治療'); s.gt += 4 * MIN; C.restReturn(s); ok(p.hp >= 65 && p.hp <= 75, '治療 4 分鐘約回 40 體力 (30→' + p.hp + ')'); }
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
    while (B.clock(s).split(':')[1] !== '00') s.gt += 1000; C.hack(s); if (s.hack) wins++; }
  ok(wins === 0, `整點時駭入：40 次中成功 ${wins} 次（應全部失敗）`); }
{ const s = fresh({ seed: 6 }); const p = B.P(s); p.club = '資訊社'; p.items[4] = { n: '行動PC', k: 'Y', e: 1, d: 0 }; C.move(s, 14); s.pend = null; C.hack(s); ok(!s.hack && p.alive, '行動PC 沒電不能駭入');
  p.items[3] = { n: '電池', k: 'Y', e: 5, d: 1 }; C.use(s, 3); ok(p.items[4].d === 5, '電池幫行動PC充電 (+5)'); }
// 9. 打倒老師 → 全員脫出
{ const s = fresh({ seed: 3 }); const p = B.P(s); p.club = '資訊社'; s.hackDone = false; s.st.forEach(a => { if (!a.isP) a.nextAct = 1e12; }); p.area = 14;
  p.items[4] = pc(); p.items[4].d = 999; let n = 0; while (!s.hack && p.alive && n++ < 500) { if (!B.pcOf(p)) p.items[4] = Object.assign(pc(), { d: 999 }); s.gt += 2 * MIN; if (B.clock(s).split(':')[1] !== '00') C.hack(s); }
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
    let n = 0; while (!s.hack && p.alive && n++ < 300) { if (!B.pcOf(p)) p.items[4] = pc(); s.gt += MIN; if (B.clock(s).split(':')[1] !== '00') C.hack(s); }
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
console.log(fails ? `${fails} FAILED` : 'ALL UNIT CHECKS PASSED'); process.exit(fails ? 1 : 0);
