// 無頭模擬：用自動玩家跑完整局，檢查會結束、沒有錯誤、禁區會殺人、有人勝出。 node test/sim.js [每難度局數]
require('../data.js');
const B = require('../engine.js');
const D = B.D, MIN = B.MIN;
const N = +process.argv[2] || 30;
let rng = B.mulberry(12345); const R = () => rng();

function autoPlayer(s) {
  const p = B.P(s), C = B.C;
  if (s.pend) {
    const pd = s.pend;
    if (pd.type === 'enc') { if (p.hp > p.mhp * 0.35 && p.sta >= B.COST.attack) C.attack(s, ''); else C.flee(s); }
    else if (pd.type === 'loot' || pd.type === 'corpse') {
      const v = s.st[pd.eid]; const opts = B.lootOptions(v);
      const best = opts.find(o => B.isWeapon(o.it) && (!p.w || o.it.e > p.w.e)) || opts.find(o => B.isFood(o.it)) || opts.find(o => B.isArmor(o.it) && !p.eq[o.it.k]);
      if (best && B.freeSlot(p) >= 0) C.loot(s, best.src); else C.loot(s, null);
      if (s.pend) C.closePend(s);
    } else if (pd.type === 'item') C.pick(s, 'take'), s.pend && C.pick(s, 'leave');
    else C.closePend(s);
    return;
  }
  if (s.gt < 3 * MIN && p.pol === 0) { C.policy(s, 4, 2); return; }
  if (B.alive(s).length <= 8 && p.pol === 4) { C.policy(s, 1, 1); return; }
  if (p.rest) {
    const el = (s.gt - p.rest.since) / MIN, t = p.rest.type;
    if ((t === '睡眠' && (p.sta >= p.msta - 10 || el > 4)) || (t === '治療' && (p.hp >= p.mhp * 0.9 || el > 7)) || (t === '駭入' && el > 2.3) || (t === '靜養' && el > 5)) C.restReturn(s);
    return;
  }
  // 裝備
  const wi = p.items.findIndex(x => B.isWeapon(x) && (!p.w || x.e > p.w.e) && !(x.k === 'WG' && x.d <= 0));
  if (wi >= 0) return C.use(s, wi);
  const ai = p.items.findIndex(x => B.isArmor(x) && (!p.eq[x.k] || p.eq[x.k].e < x.e));
  if (ai >= 0) return C.use(s, ai);
  const bul = p.items.findIndex(x => x && x.n === '子彈');
  if (bul >= 0 && p.w && p.w.k === 'WG' && p.w.d < 3) return C.use(s, bul);
  // 安全
  const wt = B.waveTime(s, s.wave);
  const danger = (B.nextWaveAreas(s).includes(p.area) && wt - s.gt < 8 * MIN) || (p.area === D.SCHOOL && !B.hackActive(s) && s.gt > 2 * MIN) ||
    (s.hack && !s.hack.done && s.hack.saved.includes(p.area) && (s.relockAt || s.hack.until - s.gt < 6 * MIN));
  if (danger) { const ok = B.safeAreas(s, true).filter(i => i !== p.area); if (ok.length) return C.move(s, ok[Math.floor(R() * ok.length)]); }
  if (p.poison) { const i = p.items.findIndex(x => x && x.n === '解毒劑'); if (i >= 0) return C.use(s, i); }
  if (p.hp < p.mhp * 0.45) { const i = p.items.findIndex(x => x && (x.k === 'HH' || x.k === 'HB')); if (i >= 0) return C.use(s, i); return C.rest(s, '治療'); }
  if (p.sta < 60) { const i = p.items.findIndex(x => x && x.k === 'HS'); if (i >= 0) return C.use(s, i); return C.rest(s, '睡眠'); }
  if (p.inj.includes('足') && p.sta > 150) return C.firstAid(s, '足');
  if (p.club === '資訊社' && B.hasLaptop(p) && B.pcOf(p).d > 0 && !s.hackDone && R() < 0.15) return C.hack(s);
  if (B.hackActive(s) && p.hp > p.mhp * 0.6) { if (p.area !== D.SCHOOL) return C.move(s, D.SCHOOL); return C.explore(s); }
  if (R() < 0.18) { const ok = B.safeAreas(s, true).filter(i => i !== p.area); if (ok.length) return C.move(s, ok[Math.floor(R() * ok.length)]); }
  return C.explore(s);
}

function runRound(seed, diff, mode) {
  const s = B.newGame({ fam: '測試', giv: String(seed), sex: seed % 2 ? 'F' : 'M', seed, diff });
  if (mode === 'spectate') s.spectate = true;
  let steps = 0;
  while (!s.final && !(s.over && mode !== 'spectate') && s.gt < 330 * MIN) {
    B.advance(s, s.gt + (20 + R() * 25) * 1000);
    if (mode === 'auto' && B.P(s).alive && !s.over) autoPlayer(s);
    if (mode === 'reload' && steps % 50 === 0) { const j = JSON.parse(JSON.stringify(s)); Object.keys(s).forEach(k => delete s[k]); Object.assign(s, j); }
    if (mode === 'reload' && B.P(s).alive && !s.over) autoPlayer(s);
    steps++;
  }
  return s;
}

if (require.main !== module) { module.exports = { autoPlayer, runRound }; return; }
const T = { rounds: 0, errors: [], unfinished: 0, forbDeaths: 0, aiWinner: 0, escape: 0, noWinner: 0, byDiff: {} };
const t0 = Date.now();
for (const diff of ['easy', 'normal', 'hard']) {
  const d = T.byDiff[diff] = { auto: 0, playerWin: 0, playerEscape: 0, playerDead: 0, spectateWinner: 0, spectate: 0, hacks: 0, avgEnd: 0, avgKills: 0, avgLv: 0 };
  for (let i = 0; i < N; i++) {
    for (const mode of ['auto', 'spectate', i % 5 === 0 ? 'reload' : null].filter(Boolean)) {
      const seed = 1000 * (diff.length) + i * 7 + (mode === 'spectate' ? 500000 : 0);
      let s;
      try { s = runRound(seed, diff, mode); } catch (e) { T.errors.push(`${diff}/${mode}/${seed}: ${e.stack.split('\n').slice(0, 3).join(' | ')}`); continue; }
      T.rounds++;
      const done = !!(s.final || s.over);
      if (!done) T.unfinished++;
      T.forbDeaths += s.st.filter(a => !a.npc && a.cause === 'forb').length;
      if (s.hack) d.hacks++;
      if (mode === 'auto' || mode === 'reload') {
        d.auto++; const p = B.P(s);
        if (s.over && s.over.type === 'win') d.playerWin++; else if (s.over && s.over.type === 'escape') d.playerEscape++; else d.playerDead++;
        d.avgKills += p.kills / N; d.avgLv += p.lv / N;
      } else {
        d.spectate++;
        if (s.final && s.final.winner !== null) { d.spectateWinner++; if (s.final.winner === 'escape') T.escape++; else T.aiWinner++; } else T.noWinner++;
        if (s.final) d.avgEnd += s.final.t / MIN / N;
      }
    }
  }
  d.avgEnd = Math.round(d.avgEnd); d.avgKills = +d.avgKills.toFixed(1); d.avgLv = +d.avgLv.toFixed(1);
}
console.log(JSON.stringify(T, null, 1));
console.log(`elapsed ${(Date.now() - t0) / 1000}s`);
const ok = T.errors.length === 0 && T.unfinished === 0 && T.forbDeaths > 0 && Object.values(T.byDiff).every(d => d.spectateWinner >= d.spectate * 0.3 && d.avgEnd >= 150 && d.avgEnd <= 180) && T.byDiff.normal.playerWin >= T.byDiff.normal.auto * 0.2;
// 無人生還（時間到全島禁區）是原版會發生的結局（約五成）；節奏：一局平均在 22:30～23:00 結束；普通難度自動玩家至少兩成能優勝
console.log(ok ? 'ALL CHECKS PASSED' : 'CHECK FAILED');
process.exit(ok ? 0 : 1);
