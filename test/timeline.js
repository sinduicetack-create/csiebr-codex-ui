// 一局的時間軸：結束時刻分佈、有勝者比例、死亡時間分佈（node test/timeline.js [每種難度局數] [JSON 調整值]）
require('../items_orig.js'); require('../data.js'); const B = require('../engine.js'); const { autoPlayer } = require('./sim.js');
const D = B.D, MIN = B.MIN, C = B.C;
const N = +process.argv[2] || 30; if (process.argv[3]) B.setTune(JSON.parse(process.argv[3]));
let rs = 1; const R = () => (rs = (rs * 16807) % 2147483647) / 2147483647;
// 小心的玩家：躲藏方針、不探索，只躲禁區、累了就休息
function idlePlayer(s) {
  const p = B.P(s); if (s.pend) { C.closePend(s); if (s.pend) C.flee(s); return; }
  if (p.pol !== 3) return C.policy(s, 3, 3);
  if (p.rest) { if ((p.sta >= p.msta - 10 && p.hp >= p.mhp * 0.9) || B.nextWaveAreas(s).includes(p.area)) C.restReturn(s); return; }
  const wt = B.waveTime(s, s.wave);
  const danger = (B.nextWaveAreas(s).includes(p.area) && wt - s.gt < 10 * MIN) || (p.area === D.SCHOOL && s.gt > MIN) || s.forb.includes(p.area);
  if (danger) { const ok = B.safeAreas(s, true).filter(i => i !== p.area); if (ok.length) return C.move(s, ok[Math.floor(R() * ok.length)]); }
  if (p.hp < p.mhp * 0.6) return C.rest(s, '治療'); if (p.sta < 150) return C.rest(s, '睡眠');
}
const clk = m => { const t = 20 * 60 + Math.round(m); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
const pct = (a, q) => { if (!a.length) return NaN; const b = [...a].sort((x, y) => x - y); return b[Math.min(b.length - 1, Math.floor(q * b.length))]; };
const out = {};
for (const mode of (process.env.MODES || 'ai,idle,auto').split(',')) for (const diff of (process.env.DIFFS || 'easy,normal,hard').split(',')) {
  const ends = [], winEnds = [], deaths = [], firstHalf = [], cause = {}, left = {}; let win = 0, pwin = 0, hacks = 0;
  for (let i = 0; i < N; i++) {
    const s = B.newGame({ fam: '測', giv: String(i), sex: i % 2 ? 'F' : 'M', seed: 7000 + i * 13 + diff.length * 101, diff });
    if (mode === 'ai') { const p = B.P(s); p.alive = false; p.deathT = 0; p.cause = 'test'; s.spectate = true; }
    if (mode !== 'auto') s.spectate = true;
    while (!s.final && !(mode === 'auto' && s.over) && s.gt < 330 * MIN) {
      B.advance(s, s.gt + (20 + R() * 25) * 1000);
      const p = B.P(s); if (p.alive && !s.over) (mode === 'idle' ? idlePlayer : autoPlayer)(s);
    }
    if (!(s.final && s.final.winner !== null)) { const n = s.st.filter(a => !a.npc && a.alive || (a.deathT >= 179.9 * MIN && !a.npc)).length; left[n] = (left[n] || 0) + 1; }
    const end = s.final ? s.final.t / MIN : s.over ? s.over.t / MIN : 330; ends.push(end);
    if (s.final && s.final.winner !== null) { win++; winEnds.push(end); }
    if (s.over && (s.over.type === 'win' || s.over.type === 'escape')) pwin++;
    if (s.hack) hacks++;
    for (const a of s.st) if (!a.npc && !a.isP && !a.alive && a.deathT !== undefined) { deaths.push(a.deathT / MIN); const k = a.cause + (a.deathT < 45 * MIN ? '<20:45' : ''); cause[k] = (cause[k] || 0) + 1; }
  }
  out[`${mode}/${diff}`] = { winnerRounds: `${win}/${N}`, playerWins: mode === 'ai' ? '-' : `${pwin}/${N}`, hacks,
    end_p10_50_90: [0.1, 0.5, 0.9].map(q => clk(pct(ends, q))).join(' '), winnerEnd_p10_50_90: [0.1, 0.5, 0.9].map(q => clk(pct(winEnds, q))).join(' '),
    before2230: `${ends.filter(e => e < 150).length}/${N}`, deaths_p25_50_75: [0.25, 0.5, 0.75].map(q => clk(pct(deaths, q))).join(' '), cause, noWinnerLeftAt2300: left };
}
console.log(JSON.stringify(out, null, 1));
