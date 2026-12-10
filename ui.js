/* 孤島大逃殺 SOLO — 畫面（自行撰寫） */
(function () {
  'use strict';
  const B = window.BR, D = B.D, C = B.C;
  const KEY = 'brsolo_codex_ui_save_v3', META = 'brsolo_codex_ui_meta_v1';
  let S = null, winTab = null, view = 'front', sub = null, subArg = null, lastRev = -1, lastSave = 0, reg = null, toastT = 0;
  let mapDestination = null, bagSelection = null, newsFilter = 'all';
  const load = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  let meta = load(META) || { round: 0, history: [] };
  function save() { try { if (S) localStorage.setItem(KEY, JSON.stringify(S)); localStorage.setItem(META, JSON.stringify(meta)); } catch (e) { } lastSave = Date.now(); }
  const esc = t => String(t === undefined || t === null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clean = (t, n) => String(t || '').replace(/[<>&"'`\\]/g, '').trim().slice(0, n || 40);
  const $ = sel => document.querySelector(sel);
  const app = () => document.getElementById('app');
  const P = () => S.st[S.pi];
  const O = 'img/orig/';
  const sexno = a => B.seatNo(a), clsOf = a => B.seatCls(a);
  const dlabel = d => (d < 0 ? '∞' : d);

  const FACE = n => `${O}face/${n}.jpg`;
  function npcFace(a) { const k = Object.keys(D.NPC_ICONS).find(x => a.name.includes(x)); return D.NPC_ICONS[k || '金發']; }
  // 死亡用黑白頭像（t571u）：D.DEAD_PORTRAITS 有登錄的頭像，角色死亡時換成 _dead 版；無登錄的保留原圖（戰鬥畫面仍有 CSS 後備）
  const deadSrc = (src, dead) => (dead && (D.DEAD_PORTRAITS || {})[src]) || src;
  function porImg(src, size, alt, dead) { const s2 = deadSrc(src, dead); return `<span class="por ${size} im${s2 !== src ? ' deadimg' : ''}"><img src="${s2}" alt="${esc(alt || '')}" loading="lazy" decoding="async"></span>`; }
  // 彩蛋頭像：夜神月（a.light）→ LIGHT_PORTRAIT；直死角色（a.direct）與測試角色新都先生（a.testProfile）→ EGG_PORTRAITS[姓名]（只限玩家本人）
  function eggPortrait(a) {
    if (a.light) return D.LIGHT_PORTRAIT || null;
    if (a.isP && (a.direct || a.testProfile)) return (D.EGG_PORTRAITS || {})[a.name] || null;
    return null;
  }
  function por(a, size) {
    const dead = a.alive === false; // 已死亡：有黑白版的頭像一律改用黑白版（含玩家自己的死亡畫面）
    if (a.npc) return porImg(FACE(npcFace(a)), size, a.name, dead);
    if (a.light || a.direct || a.testProfile) { const ep = eggPortrait(a); if (ep) return porImg(ep, size, a.name, dead); if (a.light) return `<span class="por ${size} th noimg" title="${esc(a.name)}">${esc(a.name.slice(0, size === 's' ? 1 : 4))}</span>`; } // 彩蛋頭像：見 eggPortrait
    const th = a.th && D.TOUHOU.find(c => c.id === a.th);
    if (th && th.img) { const src = `assets/th/${th.id}.webp`, s2 = deadSrc(src, dead); return `<span class="por ${size} th${!dead && th.img === 'blink' ? ' blink' : ''}${s2 !== src ? ' deadimg' : ''}"><img src="${s2}" alt="${esc(a.name)}" loading="lazy" decoding="async"></span>`; }
    if (th) return `<span class="por ${size} th noimg" title="${esc(a.name)}">${esc(a.name.slice(0, size === 's' ? 1 : 4))}</span>`;
    const L = D.ICONS[a.sex] || D.ICONS.M;
    return porImg(FACE(L[(a.por || 0) % L.length]), size, a.name, dead);
  }
  function nav() {
    const g = S && !S.over ? ' | <a href="#" data-go="game">回到遊戲</a>' : '';
    return `<nav class="top"><a href="#" data-go="front">HOME</a> | <a href="#" data-go="rule">說明書</a> | <a href="#" data-go="survivors">生存者一覽</a> | <a href="#" data-go="map">地圖</a> | <a href="#" data-go="news">進行狀況</a> | <a href="#" data-go="winners">優勝者履歷</a> | <a href="#" data-go="updates">版本資訊</a>${g}</nav>`;
  }
  // BR1.19 disp_cmd.cgi：數值條＝兩張 1px 圖拉寬（經驗 gold／yellow 高 5、耐力 blue／red 高 10、體力 green／pink 高 10）
  const BAR_IMG = { 'b-exp': ['gold', 'yellow', 5], 'b-sta': ['blue', 'red', 10], 'b-hp': ['green', 'pink', 10] };
  function bar(cls, v, m) {
    const w = Math.round(Math.max(0, Math.min(100, m ? v / m * 100 : 0))), [a, b, h] = BAR_IMG[cls];
    return `<div class="barw ${cls}">${w ? `<img src="${O}${a}.PNG" style="width:${w}%;height:${h}px" alt="">` : ''}${w < 100 ? `<img src="${O}${b}.PNG" style="width:${100 - w}%;height:${h}px" alt="">` : ''}</div>`;
  }
  function mmss(ms) { if (!isFinite(ms)) return '--:--'; ms = Math.max(0, ms); const t = Math.floor(ms / 1000); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; }

  // ---------------- 速度列 ----------------
  function upcomingForbidden() {
    if (S.noZones) return { areas: [], time: Infinity, restoring: false };
    if (B.hackActive(S) || S.relockAt) {
      return { areas: S.hack.saved || [], time: S.relockAt || S.hack.until, restoring: true };
    }
    return { areas: B.nextWaveAreas(S), time: B.waveTime(S, S.wave), restoring: false };
  }
  function localForbiddenWarning() {
    const p = P(), { areas, time, restoring } = upcomingForbidden();
    if (!p.alive || S.over || S.forb.includes(p.area) || !areas.includes(p.area) || !Number.isFinite(time)) return '';
    const when = B.clock(S, time).slice(0, 5);
    return `<div class="local-forbidden" role="alert"><strong>⚠ 你現在所在的「${esc(D.AREAS[p.area].n)}」將${restoring ? '恢復為' : '成為'}禁區</strong>
      <div>${when} 生效，剩 <span data-local-forbidden>${mmss((time - S.gt) / S.speed)}</span> 實際時間${S.paused ? '（已暫停）' : ''}。請在生效前離開。</div>${view === 'map' ? '' : '<button type="button" class="quick-btn" data-go="map">前往地圖</button>'}</div>`;
  }
  function upcomingAreaList(areas) {
    return areas.length ? `<span class="upcoming-forbidden">${areas.map(i => esc(D.AREAS[i].n)).join('、')}</span>` : '無';
  }

  const speedText = sp => String(Math.round(B.speedLabel(sp) * 100) / 100); // 內部倍率 → 速度列上的標籤（×4）
  function speedBar() {
    if (!S) return '';
    const sp = B.SPEED_LABELS.map(x => `<button data-speed="${B.speedFromLabel(x)}" class="${S.speed === B.speedFromLabel(x) ? 'on' : ''}">${x}x</button>`).join('');
    const wt = B.waveTime(S, S.wave);
    let info = S.noZones ? '<span class="g">禁止區域已全部解除</span>' : S.wave < S.sched.length ? `下次禁區 <span class="y" data-wave>${B.clock(S, wt).slice(0, 5)}（剩 ${mmss((wt - S.gt) / S.speed)} 實際時間）</span>` : '全島已成禁區';
    if (B.hackActive(S)) info = `<span class="g">⚠ 系統已被駭入！禁區解除中，討伐老師剩 <span data-hack>${mmss((S.hack.until - S.gt) / S.speed)}</span></span>`;
    else if (S.relockAt) info = `<span class="r">禁區即將恢復！ ${B.clock(S, S.relockAt).slice(0, 5)}</span>`;
    if (S.codeClock && !S.codeClock.used && !S.final) info += ` <span class="r">政府安全警報倒數 <span data-code-alarm>${mmss((S.codeClock.alarmAt - S.gt) / S.speed)}</span></span>`;
    const fast = B.fastPlayOn(S);
    info += ` <span class="fast-play" data-fast-info ${fast ? '' : 'hidden'}>省耐模式中（剩 <span data-fast-time>${fast ? mmss((S.fastPlay.until - S.gt) / S.speed) : ''}</span>）</span>`;
    return `<div class="bar">時間速度：${sp}<button data-act="pause">${S.paused ? '▶ 繼續' : '⏸ 暫停'}</button>
      <label><input type="checkbox" data-act="autopause" ${S.autoPause ? 'checked' : ''}>離開時暫停</label>
      <label title="耐力消耗減半，不改變時間速度"><input type="checkbox" data-act="fast-play" ${fast ? 'checked' : ''}>省耐模式</label>
      <span>難度：${B.DIFF[S.diff].n}</span><span>${info}</span></div>
      ${S.paused ? '<div class="warn" style="text-align:center">遊戲暫停中（時間停止，電腦玩家也不會行動）。按「▶ 繼續」恢復。</div>' : ''}`;
  }

  // ---------------- 狀態欄 ----------------
  function stateText(p) {
    let t = p.rest ? `<span class="b">${p.rest.type}中</span>` : '<span class="g">正常</span>';
    if (p.poison) t += ' <span class="r">中毒</span>';
    if (p.hp < p.mhp * 0.25) t += ' <span class="r">瀕死</span>';
    return t;
  }
  const PROF_LBL = { 毆: '毆', 斬: '劍', 槍: '槍', 弓: '弓', 投: '投', 爆: '爆' };
  const PROF_ORDER = ['毆', '槍', '斬', '投', '爆'];
  function dateLine() {
    const d0 = new Date(S.created || Date.now());
    const mins = 20 * 60 + Math.floor(S.gt * B.CLOCK_K / 60000); const d = new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() + Math.floor(mins / 1440));
    return `${d.getMonth() + 1}月 ${d.getDate()}日 星期${'日一二三四五六'[d.getDay()]} <span data-clock>${B.clock(S)}</span>`;
  }
  // 狀態：BR1.19 的 fine／caution／danger／dead／poison.swf（以 Ruffle 播放原檔逐格轉成 GIF）＋受傷部位圖（OK／H／B／A／F.jpg）
  const KEGA = ['OK', 'H', 'B', 'A', 'F', 'HB', 'HA', 'HF', 'BA', 'BF', 'AF', 'HBA', 'HBF', 'HAF', 'BAF', 'HBAF'];
  const KEGA_HAVE = ['OK', 'H', 'B', 'A', 'F', 'HB', 'HF', 'BA', 'BF', 'AF', 'HBA', 'HAF', 'BAF', 'HBAF']; // 原版缺 HA、HBF
  function kegaImg(p) {
    let k = ['頭', '腹', '腕', '足'].map((x, i) => p.inj.includes(x) ? 'HBAF'[i] : '').join('') || 'OK';
    if (!KEGA_HAVE.includes(k)) k = { HA: 'HBA', HBF: 'HBAF' }[k] || 'OK'; // 原版沒有這兩張：用最接近的
    return `<img class="kega" src="${O}${k}.jpg" width="24" height="70" alt="${p.inj.join('') || '無傷'}">`;
  }
  function ecg(p) {
    const r = p.hp / p.mhp;
    const [cls, txt] = !p.alive ? ['dead', '死亡'] : p.poison ? ['poison', '中毒'] : r < 0.25 ? ['danger', '危險'] : (r < 0.5 || p.inj.length) ? ['caution', '注意'] : ['fine', '正常'];
    return [txt, `<div class="ecg">${kegaImg(p)}<img class="mon" src="${O}${cls}.gif" width="140" height="70" alt="${cls.toUpperCase()}"></div>`];
  }
  const armorSlot = { DB: '身體', DH: '頭部', DA: '手腕', DF: '足部', DO: '飾品' };
  function quickButton(action, value, label, primary = false, hint = '') {
    const title = hint ? ` title="${esc(hint)}"` : '';
    return `<button type="button" class="quick-btn${primary ? ' quick-primary' : ''}" data-act="${action}" data-value="${esc(value)}"${title}>${esc(label)}</button>`;
  }
  const hackParts = ['行動電話', 'PowerBook'];
  const hackBatteries = ['電池', '雷達用電池'];
  const hackItemNotes = new Map([
    ['行動電話', '駭入材料。與 PowerBook 合成行動PC。可能是開局分發品，福利社在第二波禁區後也會上架。'],
    ['PowerBook', '駭入材料。與行動電話合成行動PC。可在清水池探索，福利社在第二波禁區後也會上架。'],
    ['行動PC', '駭入用道具。使用電池充電後，可從「特殊」或本列發動駭入。每次通常耗 1 格電。資訊社駭入必成功，其他社團每個整點的前 4 分鐘（XX:00–XX:03）一定失敗。'],
    ['電池', '可替行動PC補電。背包有行動PC時會優先充它；沒有時可替雷達換電池。'],
    ['雷達用電池', '可替雷達或行動PC補電。行動PC沒電或背包沒有雷達時，會優先充行動PC。']
  ]);
  function itemButton(p, item, i) {
    if (hackParts.includes(item.n)) return '';
    if (item.n === '行動PC') return item === B.pcOf(p) && item.d > 0 && !S.hackDone
      ? quickButton('special-action', 'hack', '駭入') : '';
    if (hackBatteries.includes(item.n)) return quickButton('use-item', i, '充電');
    const slot = B.isWeapon(item) ? '武器' : armorSlot[item.k];
    const worn = B.isWeapon(item) ? p.w : p.eq[item.k];
    const label = slot ? `${worn ? '換裝' : '裝備'} · ${slot}` : B.isFood(item) ? '食用' : B.isAmmo(item) ? '裝彈' : '使用';
    const hint = worn ? `目前：${worn.n}，效 ${worn.e}／${dlabel(worn.d)}。舊裝會放回這一格。` : '';
    return quickButton('use-item', i, label, false, hint);
  }
  const specialItemNotes = new Map([
    ['御神籤', '抽籤隨機增減攻擊、防禦與目前體力。凶籤可能使體力歸零。佩戴★月影翩翩吸運符★時必定抽到大吉。'],
    ['可燃式烏龍茶', '標籤寫著烏龍茶，其實是點著了火的生命之水。丟出去很燙，喝下去更燙，請不要當茶喝。'],
    ['先人的筆記', '好像是之前參與者留下的紀錄…'],
    ['地圖', '這個島嶼的詳細地理地圖。'],
    ['BR地圖', '腕欄飾品（與毒物判定指南共用腕欄，只能戴一個）。佩戴後，在地圖頁把滑鼠移到地區上（手機則點選地區），就能看到該區的探索・挖掘品。'],
    ['★月影翩翩吸運符★', '飾品。必須佩戴在飾品欄，使用御神籤才會必定抽到大吉。'],
    ['磨刀石', '使用時手上須裝備劍系武器。攻擊力 +5、有限耐久 +5，並獲得 1 點經驗。'],
    ['■DeathNote■', B.story('dn.item.note')],
    ['★DeathNote★', B.story('star.note.desc')],
    [B.LIGHT_NOTE, B.story('light.note.desc') + ' 先裝備在腕欄，再原地探索找到對手。'],
    ['蘋果', B.story('apple.note')],
    ['輕油', '合成用道具。不能食用。'],
    ['汽油', '合成用道具。不能食用。'],
    ['肥料', '食用回復 10 耐力。也可用於合成。'],
    ['阿茲卡班通緝令', '一次清除全島所有屍體及屍體上的戰利品。原先已掉在地上的物品會保留。'],
    ['毒物說明書', '佩戴時對食物下毒，之後食用該食物的毒傷為 1.5 倍。烹飪社、茶道社或幽靈的毒藥優先使用 2 倍。'],
    ['幽靈的毒藥', '用於食物時會使毒傷為 2 倍。'],
    ['大天使的氣息', '體力與耐力各回復 1000 點，治癒所有部位負傷，並解除中毒。使用者會公布在進行狀況與紀錄。'],
    ['大天兵的氣息', '體力與耐力各回復 1000 點，治癒所有部位負傷，並解除中毒。使用者會公布在進行狀況與紀錄。'],
    ['黯然銷魂飯', '三種食材的體力與耐力回復量分別相加後乘二。'],
    ['棍棒', '和釘合成釘棍棒，可增加 20 點攻擊力並恢復耐久。'],
    ['釘棍棒', '可再和釘合成以恢復耐久。'],
    ['雷達', '掃描周圍九宮格各區的其他存活學生人數。'],
    ['簡易雷達', '掃描周圍九宮格各區的其他存活學生人數。可與天線合成升級。'],
    ['簡易雷達●改', '掃描全島各區的其他存活學生人數，電量上限 9 格。'],
    ['簡易軍用雷達', '掃描周圍九宮格各區的其他存活學生人數，電量上限 10 格。'],
    ['簡易軍用雷達●改', '掃描全島各區的其他存活學生人數。與電池或雷達用電池合成可充電，上限 10 格。'],
    ['■軍用雷達■', '直接掃描全島 22 區的其他存活學生人數，無需合成或耗電，可無限使用。']
  ]);
  function itemName(item, key, poison = null) {
    const name = esc(item.n);
    const notes = [];
    if (B.isArmor(item)) {
      if (item.n.includes('防彈')) notes.push('被槍命中時，有 70% 機率將該次傷害降至 1/10；被劍命中時，有 70% 機率使該次傷害增加 50%。');
      if (item.k === 'DB' && item.start) notes.push('這件開局防具不能用針線包修補。');
    }
    if (item.n === '毒物判定指南' && item.k === 'DA') notes.push('佩戴後可使用「特殊 → 檢查毒物」，一般消耗 30 耐力，省耐模式時消耗 15。');
    if (item.n === '程式解除碼') notes.push(B.story('item.code.note'));
    if (item.n === '攜行用腰包' && item.k === 'DO') notes.push('佩戴後所持品增加 4 格，總共可放 10 格。腰包損壞時，放不回原有 6 格的物品會掉在地上。');
    if (poison === 'uncheckable') notes.push('無法驗。這種東西不像能判定的食物。');
    else if (poison === 'poison') notes.push('這份食物有毒。');
    else if (poison === 'safe') notes.push('未發現毒素。');
    const hackNote = hackItemNotes.get(item.n);
    if (hackNote) {
      notes.push(hackNote);
      if (item.n === '行動PC') notes.push(`目前電量 ${item.d} 格。`);
      else if (hackBatteries.includes(item.n)) notes.push(`每份可充 ${item.e} 格。`);
    }
    const effect = specialItemNotes.get(item.n);
    if (effect) notes.push(effect);
    if (item.n === '黯然銷魂飯' && item.hpRecovery !== undefined) {
      notes.push(`這份可回復體力 ${item.hpRecovery}、耐力 ${item.staRecovery}。`);
    }
    const recipes = D.RECIPES.filter(([ingredients]) => ingredients.includes(item.n));
    if (recipes.length) {
      notes.push('可用合成配方：');
      for (const [ingredients, result, club] of recipes) {
        notes.push(`${ingredients.join(' ＋ ')} → ${result}${club ? `（限${club}）` : ''}`);
      }
    }
    if (!notes.length) return name;
    return noteButton(item.n, key, notes.join('\n'));
  }
  function noteButton(label, key, note) {
    const name = esc(label);
    return `<button type="button" class="gear-name" data-gear-key="${esc(key)}" data-gear-name="${name}" data-gear-note="${esc(note)}" aria-expanded="false" aria-controls="gear-note">${name}<span class="gear-info" aria-hidden="true">ⓘ</span></button>`;
  }
  function weatherName(key) {
    const { n, da, dd, f, f2 } = D.WEATHERS[S.weather];
    if ([da, dd, f, f2].every(value => value === 0)) return noteButton(n, key, '目前天氣沒有額外修正。');
    const signed = value => value > 0 ? `+${value}` : String(value);
    const note = `攻擊倍率 ${signed(da)}、防禦倍率 ${signed(dd)}。發現判定值 ${signed(f)}、先制判定值 ${signed(f2)}。倍率修正會與方針、地區等相加；發現和先制的數字是判定值修正。`;
    return noteButton(n, key, note);
  }
  function armorUpgrade(p, item) {
    if (!B.isArmor(item)) return '';
    const delta = item.e - (p.eq[item.k]?.e || 0);
    return delta > 0 ? ` <span class="armor-upgrade">防禦 +${delta}</span>` : '';
  }
  function bagOrganizer(p) {
    const item = p.items[bagSelection?.slot];
    if (!item || item !== bagSelection.item) return '';
    const targets = p.items.map((target, i) => i === bagSelection.slot ? '' :
      quickButton('bag-place', i, `${B.bagOperation(item, target)} ${i + 1}．${target?.n || '空格'}`));
    if (B.isAmmo(item) && B.isGun(p.w) && item.n === B.ammoOf(p.w)) targets.unshift(quickButton('bag-place', 'weapon', `裝彈．手上 ${p.w.n}`, true));
    return `<div class="bag-organizer"><strong>整理 ${esc(item.n)}</strong>
      <div class="touch-actions">${targets.join('')}${quickButton('bag-cancel', '', '取消')}</div></div>`;
  }

  function statusPanel(p, corpse) {
    const w = p.w, db = p.eq.DB, arm = Object.values(p.eq).reduce((t, x) => t + (x ? x.e : 0), 0);
    const prof = PROF_ORDER.map(k => `${PROF_LBL[k]}:${p.prof[k]}`).join(' ');
    const eqRows = [['頭', 'DH'], ['腕', 'DA'], ['足', 'DF'], ['飾', 'DO']].map(([n, k]) => { const x = p.eq[k]; return `<tr><td>${n}</td><td>${x ? itemName(x, k) : '無'}</td><td>${x ? x.e : '-'}</td><td>${x ? dlabel(x.d) : '-'}</td></tr>`; }).join('');
    const canUse = view === 'game' && !corpse && !sub && !S.pend && !p.rest;
    const inv = p.items.map((item, i) => {
      const handle = canUse && item ? `<span class="bag-handle" data-bag-source="${i}" aria-hidden="true" title="拖曳整理">⠿</span>` : '';
      const poison = view === 'game' ? B.visiblePoison(p, item) : null;
      const cells = item ? `<td>${handle}${itemName(item, 'bag:' + i, poison)}${view === 'game' && B.autoPoison(p) ? poisonBadge(poison) : ''}${!corpse ? armorUpgrade(p, item) : ''}</td><td>${item.e}</td><td>${dlabel(item.d)}</td><td class="kind">【${D.KIND_LABEL[item.k]}】</td>` : '<td>無</td><td>-</td><td>-</td><td>-</td>';
      const action = canUse ? `<td class="item-action">${item ? itemButton(p, item, i) + quickButton('bag-select', i, '整理') : ''}</td>` : '';
      return `<tr${canUse ? ` data-bag-target="${i}"` : ''}>${cells}${action}</tr>`;
    }).join('');
    const [stTxt, mon] = ecg(p);
    const nx = B.nextExp(p.lv);
    return `<table class="t status">
      <tr><th>等級 ${p.lv}</th><td colspan="3" class="hd">${dateLine()}</td><th>經驗值</th><td class="expc">${p.exp}/${nx}${bar('b-exp', p.exp, nx)}</td><th>天氣</th><td>${weatherName('weather-status')}</td></tr>
      <tr><td rowspan="4" class="porc">${por(p, 'm')}</td><th>姓 名</th><td colspan="2">${esc(p.name)}</td><th rowspan="4" class="stc">狀態<br>${stTxt}${p.rest ? `<br><span class="b">${p.rest.type}中</span>` : ''}</th><td colspan="3" rowspan="4" class="monc">${mon}</td></tr>
      <tr><th>班級座號</th><td colspan="2">${clsOf(p)} ${sexno(p)}</td></tr>
      <tr><th>隊伍名稱</th><td colspan="2">${p.team ? esc(p.team) : '無'}</td></tr>
      <tr><th>受傷部位</th><td colspan="2" class="${p.inj.length ? 'r' : ''}">${p.inj.length ? p.inj.join(' ') : '無'}</td></tr>
      <tr><th>攻擊力</th><td>${p.att}+${w ? w.e : 0}</td><th>耐 力</th><td>${p.sta}/${p.msta}</td><td colspan="4">${bar('b-sta', p.sta, p.msta)}</td></tr>
      <tr><th>防禦力</th><td>${p.def}+${arm}</td><th>體 力</th><td>${p.hp}/${p.mhp}</td><td colspan="4">${bar('b-hp', p.hp, p.mhp)}</td></tr>
      <tr${canUse && B.isGun(w) ? ' data-bag-target="weapon"' : ''}><th>武　器</th><td colspan="4">${w ? esc(w.n) : '空手'}</td><td colspan="2">${w ? w.e : 0}</td><td>${w ? (B.isGun(w) ? `彈${w.d}/${w.mag || 6}` : dlabel(w.d)) : '∞'}</td></tr>
      <tr><th>防　具</th><td colspan="4">${db ? itemName(db, 'DB') : '無'}</td><td colspan="2">${db ? db.e : 0}</td><td>${db ? dlabel(db.d) : '-'}</td></tr>
      <tr><th>基本方針</th><td>${D.BASIC_POL[p.pol].n}</td><th>熟練值</th><td colspan="5">${prof}</td></tr>
      <tr><th>應戰方針</th><td>${D.BATTLE_POL[p.bpol].n}</td>${corpse ? `<th>殺害人數</th><td class="r">${p.kills}</td>` : `<th>連鬥倒數</th><td>${B.rengo(S) ? '<span class="r">連鬥中</span>' : '未連鬥'}</td>`}<th>社團</th><td>${p.club}</td><th>資金</th><td>${p.money} 圓</td></tr>
    </table>
    <div class="eqinv">
      <table class="t inv"><tr><th colspan="4">裝備</th></tr><tr><th>種</th><th>名稱</th><th>效</th><th>耐</th></tr>${eqRows}</table>
      <table class="t inv"><tr><th colspan="${canUse ? 5 : 4}">所持品</th></tr><tr><th>名稱</th><th>效</th><th>數</th><th>種</th>${canUse ? '<th>操作</th>' : ''}</tr>${canUse && bagSelection ? `<tr><td colspan="5">${bagOrganizer(p)}</td></tr>` : ''}${inv}</table>
    </div>`;
  }

  // ---------------- 指令區 ----------------
  function areaOptions(p) {
    const hack = B.schoolOpen(S);
    const { areas, restoring } = upcomingForbidden();
    return D.AREAS.map((a, i) => {
      if (i !== p.area && (S.forb.includes(i) || (i === D.SCHOOL && !hack))) return '';
      const upcoming = areas.includes(i) && !S.forb.includes(i);
      const warning = upcoming ? (restoring ? ' ⚠ 即將恢復禁區' : ' ⚠ 下一波禁區') : '';
      const here = i === p.area ? ' ※現在位置※' : '';
      return `<option value="${i}"${upcoming ? ' class="upcoming-forbidden"' : ''}>${a.n}(${a.c})${warning}${here}</option>`;
    }).join('');
  }
  function hackPartSlots(p) {
    return hackParts.map(name => p.items.findIndex(item => item?.n === name));
  }

  function hackControls(p) {
    if (S.hackDone) {
      const summary = B.hackActive(S) ? '禁區已解除。請在駭入失效前到分校打倒板持金發，取得「程式解除碼」。' : '本局已發動過駭入。';
      return `<div class="hack-controls"><strong>駭入系統</strong><div>${summary}</div></div>`;
    }

    const pc = B.pcOf(p);
    let guidance, action = '';
    if (pc) {
      const hasBattery = p.items.some(item => item && hackBatteries.includes(item.n));
      guidance = `行動PC電量 ${pc.d} 格。`;
      if (pc.d > 0) {
        guidance += `成功率 ${Math.round(B.hackChance(S, p) * 100)}%。成功後可用的時間，是距下一個「4 小時節點」（00:00／04:00／08:00）的兩倍，最長 8 小時。請在時限內打倒分校的板持金發。`;
        action = quickButton('special-action', 'hack', '發動駭入', true);
      } else {
        guidance += hasBattery ? '按電池那一列的「充電」。' : '需要電池或雷達用電池充電。';
      }
    } else {
      const slots = hackPartSlots(p);
      const missing = hackParts.filter((_, i) => slots[i] < 0);
      guidance = missing.length ? `需要行動電話與 PowerBook 合成行動PC。還缺：${missing.join('、')}。` : '行動電話和 PowerBook 已備齊。';
      if (!missing.length) action = quickButton('special-action', 'assemble-pc', '合成行動PC', true);
    }
    const hour = p.club !== '資訊社' && pc?.d > 0 ? `<div class="r" data-hack-hour ${B.hourWindow(S) ? '' : 'hidden'}>整點前後（XX:00–XX:03）嘗試一定失敗。</div>` : '';
    return `<div class="hack-controls"><strong>駭入系統</strong><div>${guidance}</div>${hour}${action}</div>`;
  }

  function mainCmd(p) {
    const atShop = B.shopOpen(S, p.area);
    const items = [['organize', '整理物品'], ['combine', '合成物品'], ['drop', '丟棄物品']];
    if (p.w) items.push(['unw', '脫掉武器']);
    for (const slot of Object.keys(armorSlot)) {
      if (p.eq[slot]) items.push(['unequip:' + slot, '卸下' + armorSlot[slot] + '裝備']);
    }
    const heal = [['治療', '治療(體力)'], ['睡眠', '睡眠(耐力)']];
    if (p.area === D.CLINIC) heal.push(['靜養', '靜養(體耐)']);
    if (p.inj.length) heal.push(['aid', '應急治傷']);
    const sp = [['policy', '行動方針'], ['team', '隊伍'], ['profile', '修改個人資料']];
    if (atShop) sp.push(['shop', '福利社']);
    if (B.canCheckPoison(p)) sp.push(['poisoncheck', '檢查毒物']);
    if (B.autoPoison(p)) sp.push(['clubpoison', '下毒（不耗道具）'], ['brew-antidote', '製作解毒劑']);
    const group = (label, action, options) => `<div class="quick-group"><div class="quick-label">${label}</div><div class="quick-actions">${options.map(([value, name]) => quickButton(action, value, name)).join('')}</div></div>`;
    const canExplore = p.area !== D.SCHOOL || B.schoolOpen(S);
    const radarReady = p.radarReady ? '<div class="g small">雷達已就緒。</div>' : '';
    return `${canExplore ? quickButton('explore-here', '', '原地探索', true) : ''}${radarReady}${S.radar?.item ? '<button type="button" class="quick-btn" data-go="radar">上次雷達掃描</button>' : ''}
      <div class="row quick-move"><select id="s_move" aria-label="移動目的地"><option value="">選擇目的地</option>${areaOptions(p)}</select>${quickButton('move-to', '', '移動')}</div>
      ${group('回復', 'heal-action', heal)}
      ${group('物品管理', 'item-action', items)}
      ${group('特殊', 'special-action', sp)}${hackControls(p)}`;
  }
  function itemRadios(p, filter) {
    return p.items.map((x, i) => x && (!filter || filter(x)) ? `<label><input type="radio" name="sel" value="${i}"> ${esc(x.n)}/${x.e}/${dlabel(x.d)}</label>` : '').join('') + '<div style="height:8px"></div>';
  }
  function itemSelect(p, id, includeEmpty = false) {
    return `<select id="${id}"><option value="-1">（無）</option>${p.items.map((x, i) => x || includeEmpty ? `<option value="${i}">${i + 1}. ${x ? esc(x.n) : '空格'}</option>` : '').join('')}</select>`;
  }
  const back = '<label><input type="radio" name="sel" value="back"> 返回</label>';
  const okBtn = '<div style="margin-top:8px"><button data-act="subok">決定</button></div>';
  function recipePreparation(p, ingredients) {
    const slots = [], missing = [];
    for (const name of ingredients) {
      const i = p.items.findIndex((item, index) => item?.n === name && !slots.includes(index));
      if (i < 0) missing.push(name);
      else slots.push(i);
    }
    return { slots, missing };
  }

  function recipeChoices(p) {
    const rows = D.RECIPES.map(([ingredients, output, club], index) => {
      const { slots, missing } = recipePreparation(p, ingredients);
      if (!slots.length) return null;
      const eligible = !club || club === p.club;
      const formula = `${esc(ingredients.join(' ＋ '))} → ${esc(output)}`;
      if (missing.length || !eligible) {
        const reason = [missing.length ? `缺 ${missing.join('、')}` : '', !eligible ? `限${club}` : ''].filter(Boolean).join('；');
        return { ready: false, html: `<div>${formula}<br><span class="y small">${esc(reason)}</span></div>` };
      }
      const positions = slots.map((slot, i) => `第 ${slot + 1} 格 ${ingredients[i]}`).join('、');
      return { ready: true, html: `<div>${formula}<br><span class="small">${esc(positions)}</span> ${quickButton('prepare-recipe', index, '帶入材料')}</div>` };
    }).filter(Boolean);
    const list = ready => rows.filter(row => row.ready === ready).map(row => row.html).join('');
    const ready = list(true), incomplete = list(false);
    return `${ready ? `<div class="recipe-options"><b>材料齊全</b>${ready}</div>` : ''}
      ${incomplete ? `<details class="recipe-options" id="recipe-missing"><summary>缺少材料或條件的配方</summary>${incomplete}</details>` : ''}`;
  }

  function shopCategory(p) {
    const category = D.SHOP[subArg];
    const products = category.items.map(([name, price, wave], i) => {
      const data = D.ITEMS[name];
      const item = data && { ...data, n: name };
      const available = (wave || 0) <= S.wave;
      const buttons = !available ? `<span class="small">第 ${wave} 次禁區後上架</span>` :
        price > p.money ? '<span class="small">資金不足</span>' : [
          quickButton('shop-buy', `bag:${i}`, '購買'),
          item && B.directEquipPlan(p, item) ? quickButton('shop-buy', `equip:${i}`, '購買並裝備') : '',
          item && B.shopUseCount(p, item) ? quickButton('shop-buy', `use:${i}`, B.isFood(item) ? '購買並食用' : '購買並使用') : ''
        ].join('');
      return `<div class="quick-loot"><div><b>${item ? itemName(item, 'shop:' + i) : esc(name)}</b>
        <span class="small">${price} 圓${item ? `・效 ${item.e}・數／耐 ${dlabel(item.d)}` : ''}</span></div>
        <div class="quick-actions">${buttons}</div></div>`;
    }).join('');
    return `<div class="q">${esc(category.n)}</div>
      <label for="buyqty">購買數量</label> <input type="number" id="buyqty" min="1" max="99" value="1" style="width:4em">
      <div class="small">立即裝備或使用每次買一份。同樣的無毒飲食和可堆疊耗材會合併。</div>
      <div class="quick-list">${products}</div>${quickButton('shop-back', '', '返回分類')}`;
  }

  function subCmd(p) {
    switch (sub) {
      case 'poison': return `<div class="q">要在哪個食物裡下毒？</div><div class="sub">${itemRadios(p, B.isPoisonableFood)}${back}</div>${okBtn}`;
      case 'brew-antidote': return `<div class="q">用一份無毒的水製作一份解毒劑。</div><div class="sub">${p.items.some(B.antidoteWater) ? itemRadios(p, B.antidoteWater) : '<div>背包沒有無毒的水。</div>'}${back}</div>${okBtn}`;
      case 'clubpoison': {
        const valid = x => B.canClubPoison(p, x);
        return `<div class="q">選一份未下毒的食物。不消耗毒藥或耐力。</div><div class="sub">${p.items.some(valid) ? itemRadios(p, valid) : '<div>沒有可下毒的食物。</div>'}${back}</div>${okBtn}`;
      }
      case 'drop': return `<div class="q">要丟棄什麼？</div><div class="sub">${itemRadios(p)}${back}</div><div class="small">丟在地上的東西會留在這個區域，誰都可能撿走。</div>${okBtn}`;
      case 'combine': return `<div class="q">要合成哪些物品？</div>${recipeChoices(p)}<div class="sub">物品一 ${itemSelect(p, 'c1')}<br>物品二 ${itemSelect(p, 'c2')}<br>物品三 ${itemSelect(p, 'c3')}<br>${back}</div><div class="quick-actions">${quickButton('subok', '', '合成', true)}</div>`;
      case 'organize': return `<div class="q">整理哪兩個物品？</div><div class="sub">${itemSelect(p, 'o1')} ⇄ ${itemSelect(p, 'o2', true)}<br><span class="small">同名同效的可堆疊道具會合併，混入毒品會使整疊有毒。子彈可裝入目標槍械。</span><br>${back}</div>${okBtn}`;
      case 'aid': return `<div class="q">要包紮哪裡？（耐力 ${B.staminaCost(S, B.COST.aid, p)}）</div><div class="sub">${p.inj.map(x => `<label><input type="radio" name="sel" value="${x}"> ${x}部</label>`).join('')}${back}</div>${okBtn}`;
      case 'policy': return `<div class="q">請決定行動方針。</div><div class="sub" style="text-align:center">基本方針(主動):<br><select id="pol">${D.BASIC_POL.map((x, i) => `<option value="${i}" ${i === p.pol ? 'selected' : ''}>${x.n}</option>`).join('')}</select><br>應戰方針(被動):<br><select id="bpol">${D.BATTLE_POL.map((x, i) => `<option value="${i}" ${i === p.bpol ? 'selected' : ''}>${x.n}</option>`).join('')}</select></div>${okBtn}`;
      case 'team': return `<div class="q">請輸入隊伍名稱與密碼。</div><div class="sub">隊名 <input type="text" id="tn" maxlength="12" style="width:100px"><br>密碼 <input type="text" id="tp" maxlength="8" style="width:100px"><br><span class="small">公開頻道上偶爾有人公布「隊名/密碼」。</span><br><label><input type="radio" name="sel" value="ok" checked> 加入／建立</label>${p.team ? '<label><input type="radio" name="sel" value="leave"> 離開隊伍</label>' : ''}${back}</div>${okBtn}`;
      case 'profile': return `<div class="q">修改個人資料</div><div class="sub">口頭禪 <input type="text" id="pf1" value="${esc(p.phrase)}" maxlength="30"><br>生存之道 <input type="text" id="pf2" value="${esc(p.motto)}" maxlength="30"><br>遺言 <input type="text" id="pf3" value="${esc(p.last)}" maxlength="30"><br><label><input type="radio" name="sel" value="ok" checked> 更新</label>${back}</div>${okBtn}`;
      case 'shop': return `<div class="q">要買什麼呢……（資金 ${p.money} 圓）</div><div class="sub">${D.SHOP.map((c, i) => `<label><input type="radio" name="sel" value="${i}"> ${c.n}</label>`).join('')}${back}</div>${okBtn}`;
      case 'shopcat': return shopCategory(p);
      case 'rest': {
        const hk = p.rest && p.rest.type === '駭入';
        return `<div class="q">${p.rest ? p.rest.type : ''}中...</div><div class="sub">
          ${hk ? '' : '<div class="quick-rest" data-rest-summary></div>'}
          ${quickButton('end-rest', '', hk ? '返回' : `結束${p.rest.type}`, true)}
          ${hk ? `<div class="small" style="margin-top:6px">至少專心 ${B.HACK_TIME} 分鐘才會有結果。成功率約 ${Math.round(B.hackChance(S, p) * 100)}%。</div>` : ''}</div>`;
      }
    }
    return mainCmd(p);
  }

  // ---------------- 紀錄 / 頻道 ----------------
  const nl = x => String(x).replace(/\n/g, '<br>'); // STORY 文字裡的換行（紀錄／進行狀況／公頻／戰鬥紀錄）
  function logPanel() {
    const groups = new Map();
    for (const l of S.log) { if (!groups.has(l.g)) groups.set(l.g, []); groups.get(l.g).push(l); }
    const gs = [...groups.values()].reverse().slice(0, 25);
    return gs.map((g, i) => `<div class="${i === 0 ? 'g0' : 'gx'}"><span class="t">${B.clock(S, g[0].t)}</span><br>${g.map(l => `<span class="${l.c || ''}">${nl(l.x)}</span>`).join('<br>')}</div>`).join('');
  }
  function chatPanel() {
    return S.chat.slice().reverse().slice(0, 40).map(c => `<div class="c ${c.me ? 'me' : ''}"><span class="n">${B.hm(S, c.t)} ${esc(c.n)}</span><br><span class="x">「${nl(esc(c.m))}」</span></div>`).join('') || '<div class="small">（還沒有人說話）</div>';
  }

  function msgBox() {
    return `<div class="box"><div class="cap">訊息與隊頻</div><div class="in"><textarea id="chatmsg" rows="3" style="width:100%" maxlength="60"></textarea><br><button data-act="chat">傳送並更新</button> <button data-act="chatclr">重打</button></div></div>`;
  }
  function moving() { return B.alive(S).filter(a => !a.isP && !a.rest).length; }
  function gameView() {
    const p = P();
    if (S.pend && S.pend.type !== 'item') return battleView();
    if (p.rest) sub = 'rest'; else if (sub === 'rest') sub = null;
    const a = D.AREAS[p.area];
    return `<div class="wrap"><h1 class="area">${a.n}(${a.c})</h1>${nav()}${localForbiddenWarning()}${speedBar()}
      <div class="grid-top explore-grid">
        <div class="box explore-status"><div class="in">${statusPanel(p)}</div></div>
        <div class="rcol"><div class="box cmd"><div class="cap">指令</div><div class="in">${S.pend && S.pend.type === 'item' ? itemCmd(p) : sub ? subCmd(p) : mainCmd(p)}</div></div>${msgBox()}</div>
        <div class="grid-bot explore-feed">
          <div class="box"><div class="cap">紀錄 <span class="r small">(線上 ${B.alive(S).length} 人, ${moving()} 移動中)</span></div><div class="in log">${logPanel()}</div></div>
          <div class="box"><div class="cap">公開訊息頻道</div><div class="in chat">${chatPanel()}</div></div>
        </div>
      </div></div>`;
  }
  function poisonBadge(status) {
    if (status === 'uncheckable') return ' <span class="y">〔無法驗〕</span>';
    if (status === 'poison') return ' <span class="r">〔有毒〕</span>';
    if (status === 'safe') return ' <span class="g">〔無毒〕</span>';
    return '';
  }
  const itLine = (it, key, check = null) => `${itemName(it, key, check)} <span class="small">效${it.e} ${B.isGun(it) ? '彈' : '數'}${dlabel(it.d)} ${D.KIND_LABEL[it.k] || ''}</span>${poisonBadge(check)}`;
  // BR1.19 ITEMGET 後的處理畫面：「要如何處理這個道具？」捨棄／撿；放不下時「丟掉哪個？」
  function directEquipButton(p, item, action, value) {
    const plan = B.directEquipPlan(p, item);
    if (!plan) return '';
    if (plan.blocked) return '<span class="small y">換下腰包前需先騰出空間</span>';
    const slot = B.isWeapon(item) ? '武器' : armorSlot[item.k];
    const hint = plan.old ? `換下的 ${plan.old.n}${plan.dropsOld ? '將留在原地' : '會放入背包'}。` : '';
    return quickButton(action, value, `直接裝備 · ${slot}`, false, hint);
  }

  function confirmDirectEquip(p, item) {
    const plan = B.directEquipPlan(p, item);
    if (!plan || plan.blocked) return false;
    return !plan.dropsOld || confirm(`要裝備「${item.n}」，並把換下的「${plan.old.n}」留在原地嗎？`);
  }

  function itemCmd(p) {
    const pd = S.pend, it = pd.it, full = pd.full || B.freeSlot(p) < 0;
    const head = `<div class="q">${itLine(it, 'found', B.visiblePoison(p, it))}${armorUpgrade(p, it)} <span class="c">${pd.tp || ''}</span> 發現。</div><div class="small">${esc(pd.note || '')}</div>`;
    const leave = quickButton('pick-item', 'leave', '放棄（留在原地）');
    const use = B.canUseFound(it) ? quickButton('pick-item', 'use', B.isFood(it) ? '立即食用' : '立即使用') : '';
    const equip = directEquipButton(p, it, 'pick-item', 'equip');
    if (!full) return `${head}<div class="quick-actions">${quickButton('pick-item', 'take', '拾取', true)}${equip}${use}${leave}</div>`;
    return `${head}<div class="q">背包已滿。要用哪件物品交換？</div>${use || equip ? `<div class="quick-actions">${use}${equip}</div>` : ''}
      <div class="quick-list">${p.items.map((item, i) => item ? `<div class="quick-loot">${itLine(item, 'swap:' + i, B.visiblePoison(p, item))}${quickButton('pick-item', 'swap:' + i, '交換')}</div>` : '').join('')}${leave}</div>`;
  }
  function condText(e) { if (!e.alive) return '<span class="r">死亡</span>'; const r = e.hp / e.mhp; return r > 0.7 ? '<span class="g">健康</span>' : r > 0.4 ? '<span class="y">注意</span>' : r > 0.15 ? '<span class="r">危險</span>' : '<span class="r">瀕死</span>'; }
  function lootVitals(p, meal) {
    const delta = n => n > 0 ? `<span class="g">+${n}</span>` : n < 0 ? `<span class="r">−${Math.abs(n)}</span>` : '<span class="small">±0</span>';
    const row = (label, kind, current, max, change) => `<tr><th scope="row">${label}</th>
      <td class="loot-meter">${bar(kind, current, max)}</td><td>${current} / ${max}</td>
      ${meal ? `<td>${delta(change)}</td>` : ''}</tr>`;
    return `<div class="loot-vitals" aria-label="玩家體力與耐力">
      <table class="t"><tr><th colspan="${meal ? 4 : 3}">你的狀態</th></tr>
        ${row('體力', 'b-hp', p.hp, p.mhp, meal?.hp)}
        ${row('耐力', 'b-sta', p.sta, p.msta, meal?.sta)}
      </table>
      ${meal ? `<div class="loot-meal small" role="status">食用 ${esc(meal.name)}　體力 ${delta(meal.hp)}　耐力 ${delta(meal.sta)}</div>` : ''}
      ${p.poison ? '<div class="r small">中毒中</div>' : ''}
    </div>`;
  }

  function battleView() {
    const p = P(), pd = S.pend, e = S.st[pd.eid];
    let cmd = '';
    if (pd.duel) {
      const k = B.wkind(p), { turn, count, support } = pd.duel;
      const items = B.duelItems(p).map(i => quickButton('battle', 'item:' + i, B.isAmmo(p.items[i]) ? '裝彈' : `使用 ${p.items[i].n}`)).join('');
      cmd = `<div class="q">第 ${turn} 回合</div>
        <div class="small">決鬥期間暫停島上時間。使用道具或防禦時，對方會出手。</div>
        <div class="duel-support"><b>聲援 ${count} 人</b>　傷害 +${support * 4}%／對手命中 −${support * 3} 個百分點</div>
        <div class="quick-actions duel-actions">
          ${quickButton('battle', 'attack', `${B.ATKNAME[k]}（${PROF_LBL[k]}:${p.prof[k]}）`, true)}
          ${quickButton('battle', 'guard', '防禦（減傷一半）')}${items}
          ${quickButton('battle', 'leave', '退出決鬥')}
        </div>`;
    } else if (pd.type === 'enc') {
      const k = B.wkind(p);
      cmd = `<div class="q">要做什麼呢？</div>
        <label for="bmsg">訊息</label><input type="text" id="bmsg" maxlength="30" style="width:100%">
        <div class="quick-actions">
          ${quickButton('battle', 'attack', `${B.ATKNAME[k]}（${PROF_LBL[k]}:${p.prof[k]}）`, true)}
          ${B.canWriteName(S, p) ? quickButton('battle', 'write', B.story('light.btn')) : ''}
          ${B.canDirectKill(S, p) ? quickButton('battle', 'direct', B.story('direct.btn')) : ''}
          
          ${quickButton('battle', 'leave', '逃跑')}
        </div><div class="battle-availability y" data-battle-availability></div>`;
    } else if (pd.type === 'loot' || pd.type === 'corpse') {
      const opts = B.lootOptions(e), sw = pd.swapFor && opts.find(o => o.src === pd.swapFor);
      const where = o => o.src === 'w' ? '（武器）' : o.src.startsWith('eq:') ? '（防具）' : '';
      const canCheckLoot = B.canCheckPoison(p) && e.items.some(it => B.isFood(it) && it.poisonChecked === undefined);
      const checkLootButton = canCheckLoot ? quickButton('loot-item', 'check', `毒見（檢查身上的食物，耗耐力 ${B.staminaCost(S, B.COST.poisonCheck, p)}）`) : '';
      const eatLootButton = o => B.isFood(o.it) && B.canUseFound(o.it)
        ? quickButton('loot-item', 'eat:' + o.src, '直接食用')
        : '';
      cmd = sw ? `<div class="q">${itLine(sw.it, 'loot-swap', B.visiblePoison(p, sw.it))}${armorUpgrade(p, sw.it)}<br>背包已滿。要用哪件物品交換？</div><div class="quick-list">
          ${p.items.map((item, i) => item ? `<div class="quick-loot">${itLine(item, 'swap:' + i, B.visiblePoison(p, item))}${quickButton('loot-item', 'swap:' + i, '交換')}</div>` : '').join('')}
          ${directEquipButton(p, sw.it, 'loot-item', 'equip:' + sw.src)}${eatLootButton(sw)}
          ${quickButton('loot-item', 'swap:-1', '不拿這件')}</div>`
        : `<div class="q">${opts.length ? '要奪走什麼？' : '屍體上已沒有物品。'}</div><div class="small">背包：${p.items.filter(Boolean).length}/${p.items.length}</div>${pd.warn ? `<div class="warn">${pd.warn}</div>` : ''}<div class="quick-list">
          ${opts.map(o => `<div class="quick-loot">${itLine(o.it, 'loot:' + o.src, B.visiblePoison(p, o.it))}${where(o)}${armorUpgrade(p, o.it)}<div class="quick-actions">${quickButton('loot-item', o.src, '拿取')}${directEquipButton(p, o.it, 'loot-item', 'equip:' + o.src)}${eatLootButton(o)}</div></div>`).join('')}
          ${checkLootButton}${quickButton('loot-item', 'none', '離開')}</div>`;
    } else cmd = quickButton('battle', 'leave', '返回');
    const a = D.AREAS[p.area];
    return `<div class="wrap battle"><h1 class="area">${a.n}(${a.c})</h1>${nav()}${localForbiddenWarning()}${pd.duel ? '' : speedBar()}
      <div class="grid-top"><div class="box"><div class="in"><h2>${pd.duel ? '分校決鬥' : pd.type === 'corpse' ? '發現屍體' : '戰鬥發生'}</h2><div class="vs">
        <div>${por(p, 'l')}<br>${clsOf(p)} ${sexno(p)}<br><b>${esc(p.name)}</b><br>${p.hp} / ${p.mhp}${pd.duel ? `<progress aria-label="主角體力" value="${p.hp}" max="${p.mhp}"></progress>` : '<br>'}${esc(B.wname(p))}</div>
        <div class="mid">VS<br>姓名<br>體力<br>武器</div>
        <div class="${e.alive ? '' : 'dead'}">${por(e, 'l')}<br>${e.npc ? '政府' : `${clsOf(e)} ${sexno(e)}`}<br><b>${esc(e.name)}</b><br>${pd.duel ? `${e.hp} / ${e.mhp}<progress aria-label="對手體力" value="${e.hp}" max="${e.mhp}"></progress>` : `${condText(e)}<br>`}${esc(B.wname(e))}</div>
      </div>${pd.type === 'loot' || pd.type === 'corpse' ? lootVitals(p, pd.lastMeal) : ''}</div></div><div class="box cmd"><div class="cap">指令</div><div class="in">${cmd}</div></div></div>
      <div class="grid-bot b2"><div class="box"><div class="cap">紀錄</div><div class="in log" style="height:auto;min-height:140px">${pd.lines.filter(l => l.c !== 'm').map(l => `<div class="${l.c === 'hd' ? 'hd2' : l.c || ''}">${nl(l.x)}</div>`).join('')}</div></div>
      <div class="box"><div class="cap">訊息</div><div class="in log" style="height:auto;min-height:140px">${pd.lines.filter(l => l.c === 'm').map(l => `<div class="m">${nl(l.x)}</div>`).join('') || ''}</div></div></div></div>`;
  }

  // ---------------- 其他頁面 ----------------
  function frontView() {
    const al = S ? B.alive(S).length : 0, dead = S ? S.st.filter(a => !a.alive).length : 0;
    let st = '尚未開始';
    if (S) st = S.over ? `第 ${S.round}回 已結束 。` : `第 ${S.round}回 進行中 。 遊戲時間 ${B.clock(S)}（${S.paused ? '暫停中' : speedText(S.speed) + ' 倍速'}）`;
    const d = new Date(), wk = '日一二三四五六'[d.getDay()];
    return `<div class="wrap front"><div class="logo">■ NTU CSIE BATTLE ROYALE ■</div>
      <table class="t ftab">
        <tr><th>連線網址：</th><td>本機（單機版，不連網），維護者： Joy</td></tr>
        <tr><th>現在時間：</th><td>${d.getMonth() + 1}月 ${d.getDate()}日 星期${wk} <span data-now>${d.toLocaleTimeString('zh-TW', { hour12: false })}</span></td></tr>
        <tr><th>版本資訊：</th><td>版本 0.9 SOLO · Codex UI 對照版</td></tr>
        <tr><th>進行狀況：</th><td>${st} 本局限 2 班（共 42 人, 連鬥門檻 ${B.RENGO_AT} 人）</td></tr>
      </table>
      <fieldset class="fs">新手請務必先看過 [<a href="#" data-go="rule">說明書</a>]<br>不看、不守規矩干擾遊戲者，班導有權殺之</fieldset>
      ${S ? `<div class="cnt">【生存人數：${al}人】【死亡人數：${dead}人】</div>` : ''}
      <div class="btns"><button class="big" data-go="rule">說明書</button><button class="big" data-act="newreg">開始新遊戲</button>${S && !S.over ? '<button class="big" data-go="game">回到遊戲</button>' : ''}</div>
      <div class="btns"><button data-go="survivors">生存者一覽</button><button data-go="map">地圖</button><button data-go="news">進行狀況</button><button data-go="winners">優勝者履歷</button></div>
      <div class="small foot">進度自動存在這個瀏覽器裡（localStorage）。<br>BATTLE ROYALE 1.19 — zcecil, llwang, kcwu, piaip, keric, rafan, ledia, littleco, drinker, onlyblue, yoko（CSIEBR Team）／ CSIEBR v0.9</div></div>`;
  }
  function newGameView() {
    return `<div class="wrap front"><div class="logo">■ NTU CSIE BATTLE ROYALE ■</div>
      <fieldset class="fs">辦理轉校手續可自行設定角色。<br>直接開局會抽選一名《大逃殺》白岩中學三年 B 班的學生，與原作同學同場。</fieldset>
      <div class="btns"><button class="big" data-act="transfer-reg">辦理轉校手續</button><button class="big" data-act="quick-start">直接開局</button></div>
      <div class="btns"><button data-go="front">返回首頁</button></div></div>`;
  }
  function porPreview(sex, i) { const L = D.ICONS[sex]; return porImg(FACE(L[i % L.length]), 'l', `${sex === 'M' ? '男子' : '女子'}${i + 1}番`); }
  // 轉校手續的頭像預覽：輸入的姓名剛好是彩蛋角色時，直接顯示該角色頭像；否則顯示選到的男女圖示
  function eggPreviewSrc(fam, giv) {
    const n = String(fam || '').trim() + String(giv || '').trim();
    if (n === '夜神月') return D.LIGHT_PORTRAIT || null;
    return (D.EGG_PORTRAITS || {})[n] || null;
  }
  function previewHtml(sex, i, fam, giv) { const src = eggPreviewSrc(fam, giv); return src ? porImg(src, 'l', String(fam || '').trim() + String(giv || '').trim()) : porPreview(sex, i); }
  function refreshPreview() {
    const el = document.getElementById('porprev'); if (!el) return;
    const f = document.getElementById('r_fam'), g = document.getElementById('r_giv');
    el.innerHTML = previewHtml((reg && reg.sex) || 'M', (reg && reg.por) || 0, f ? f.value : (reg && reg.fam), g ? g.value : (reg && reg.giv));
  }
  function registerView() {
    const sex = (reg && reg.sex) || 'M', pi = (reg && reg.por) || 0;
    const opts = ['M', 'F'].map(sx => D.ICONS[sx].map((_, i) => `<option value="${sx}:${i}" ${sx === sex && i === pi ? 'selected' : ''}>${sx === 'M' ? '男子' : '女子'}${i + 1}番</option>`).join('')).join('');
    return `<div class="wrap reg"><h1 class="ttl">轉校手續</h1>
      <div class="npc">${porImg(FACE('i_hayashida'), 'm', '林田')}<div class="say">你是轉校生？我是擔當者林田。<br>嘿，你還很懂挑學校 (露出邪惡的笑容)，<br>無論如何你先填好你的資料吧。<br><br>首先，在這裡寫上你的姓名，記上性別！<br>再向我提交就可以了。</div>
        <div class="y small" style="clear:both;padding-top:6px">這是只在你這台瀏覽器裡進行的單機遊戲。同班的 41 位同學都是電腦。</div></div>
      <div class="regf">
        <div>姓：<input type="text" id="r_fam" maxlength="4" value="${esc(reg && reg.fam || '')}"></div>
        <div>名：<input type="text" id="r_giv" maxlength="4" value="${esc(reg && reg.giv || '')}"></div>
        <div class="small">(姓跟名各只能最多全形 4 個字)</div>
        <div id="porprev" style="margin:8px 0">${previewHtml(sex, pi, reg && reg.fam, reg && reg.giv)}</div>
        <div>性別與圖示：<select id="r_sexpor">${opts}</select></div>
        <div><label for="r_club">你想起……你原本隸屬於某個社團（可選）</label><br>
          <select id="r_club"><option value="">由遊戲隨機分配</option>${D.CLUBS.map(c => `<option value="${esc(c.n)}">${esc(c.n)}</option>`).join('')}</select></div>
        <div><label><input type="checkbox" id="r_touhou"> 幻想鄉同學（彩蛋）</label>
          <div class="small">預設與《大逃殺》原作同學同場。</div></div>
        <div>難度：<select id="r_diff"><option value="easy">簡單</option><option value="normal" selected>普通</option><option value="hard">困難</option></select>
          <label style="margin-left:8px"><input type="checkbox" id="r_fast_play"> 省耐模式</label></div>
        <div class="small">（省耐模式：啟用後 ${B.FAST_PLAY_MINUTES * B.CLOCK_K / 60} 遊戲小時內，耐力消耗減半；不改變時間速度。可在遊戲中開關）</div>
      </div>
      <div class="opt"><div class="cap">以下可省略不輸入</div>
        <div class="orow"><span>口頭禪：</span><input type="text" id="r_phrase" maxlength="30" value="${esc(reg && reg.phrase || '')}"><div class="small">(殺死別人時的台詞，可不輸入)</div></div>
        <div class="orow"><span>遺　言：</span><input type="text" id="r_last" maxlength="30" value="${esc(reg && reg.last || '')}"><div class="small">(自己死亡時的台詞，可不輸入)</div></div>
        <div class="orow"><span>生存之道：</span><input type="text" id="r_motto" maxlength="30" value="${esc(reg && reg.motto || '')}"><div class="small">(生存者列表中出現的註解，可不輸入)</div></div>
      </div>
      <div style="text-align:center;margin-top:10px"><button data-act="register">確定</button> <button data-act="regreset">重寫</button> <button data-go="newgame">返回</button></div></div>`;
  }
  function registeredView() {
    const p = P();
    return `<div class="wrap"><h1 class="ttl">轉校手續完成</h1>
      <table class="t" style="max-width:420px;margin:0 auto">
        <tr><th>班級</th><td colspan="3">${clsOf(p)}</td></tr><tr><th>姓名</th><td colspan="3">${esc(p.name)}</td></tr><tr><th>編號</th><td colspan="3">${sexno(p)}</td></tr>
        <tr><th>社團</th><td colspan="3">${p.club}</td></tr>
        <tr><th>體力</th><td>${p.hp}/${p.mhp}</td><th>耐力</th><td>${p.sta}</td></tr>
        <tr><th>攻擊力</th><td>${p.att}</td><th>武器</th><td>${esc((p.items.find(x => x && x.k[0] === 'W') || { n: '空手' }).n)}</td></tr>
        <tr><th>防禦力</th><td>${p.def}</td><th>防具</th><td>${p.eq.DB.n}</td></tr>
      </table>
      <div class="page" style="max-width:420px;margin:10px auto;text-align:center">${esc(p.name)}${p.sex === 'M' ? '決定了吧？' : '是嗎？'}<br><br>
      轉校急急忙忙，不過，明天是修學旅行。<br>你也真幸運，千萬記著不要遲到！<br><br>
      <span class="small">社團：${D.clubNote(D.CLUB_BY_NAME[p.club])}<br>隨身行李：${p.items.filter(Boolean).map(x => esc(x.n)).join('、')}（開始遊戲後可從所持品直接裝備武器）</span></div>
      <div style="text-align:center"><button class="big" data-act="tostory">修學旅行出發</button></div></div>`;
  }
  // BR1.19 regist.cgi「登錄完成」原文（時間規則與本機版不同，下面另外註明）
  function storyView() {
    const L = P().light ? B.story('light.start').split('\n') : ['張開眼睛後，發現自己在一個像教室的地方。我不是應該去了修學旅行嗎···？', '「對了，在去修學旅行的巴士中忽然睡意襲來···」',
      '縱覽四周，看見其他的學生好像也在。用心地看的話，發現了大家的頸上套上了銀色項圈，', '用手碰自己的頸，也感覺到冷冷的金屬觸感。',
      '正在疑惑大家為什麼都套上同樣的那個銀色項圈的時候...', '突然，從前面的門，一個男人全副武裝裝備的軍人走了進來···。', '%FACE',
      '「大家好，一年前的時候我也是這次計劃的擔當者。很榮幸能再擔任此次計劃的任務。很好！',
      '隨著時間日子人民越來越安於現狀，過著幸福日子的時候，相信各位已經忘記了國家曾多努力多辛苦才能建成今天的社會地位，',
      '如今國家開始衰退，想再振興，但人們已經再沒有自信，這是很危險的。因此，偉大的人們商量製定了這個計劃。',
      '@■ BATTLE ROYALE ■', '今天起開始，在這裡諸位要開始互相殺害對方。', '如果你想取下那個項圈，嘗試打算逃走的話，你將會立即被殺。', '直到剩下一人生存為止，乖乖遵守別犯規。',
      '哎呀，老師都忘記了說，這裡是一個四面環海的荒島。', '而這裡是這個島的分校。', '老師會一直在這裡看著各位努力。',
      '那麼，開始說這個計劃如何執行。你從這裡出去後去哪裡也可以。', '每天8小時 (0點和8點和6點)，做全島廣播。一日三回。', '在那裡，大家會看到地圖，這個區域什麼時候危險老師會告知。',
      '好好地了解地圖，離開那一個區域，', '要很快地從那個區域出來喔。', '為何會這樣說呢，不逃離廣播危險區域的範圍，那個項圈是會爆炸的。',
      '因此呀，潛伏在該區域中的建築物中也是不行。', '就算挖洞隱藏無線電波也會找到你引爆喔。', '對了，建築物平常是可以讓你任意隱藏的。',
      '但還是你要知道。計劃有時間限制。你只有 一週 時間去完成。', '時間夠如果還留下不止一人，剩下的那些人的項圈一樣會爆炸。因為冠軍只能夠存活 —人 。',
      '既然參加了游戲就要全力以赴，老師可不想看到沒勝利者呢！', '你們每個人將被派發到一個物品包，裡面有食物和水，指南針，以及一件武器。', '下面開始，按照學號，拿好你們的東西，一個個離開這裡！」'];
    return `<div class="wrap"><h1 class="ttl">登錄完成</h1><div class="page story" style="text-align:center;line-height:1.8">
      ${L.map(l => l === '%FACE' ? `<div style="margin:8px 0">${porImg(FACE('i_sakamochi'), 'l', '板持')}</div>` : l[0] === '@' ? `<div class="r" style="font-size:1.4em;font-weight:bold;margin:8px 0">${l.slice(1)}</div>` : esc(l)).join('<br>')}
      <div class="small y" style="margin-top:12px">（本機版：每 2 小時廣播一次禁止區域，20:00 開始、隔天 08:00 全島封鎖；速度 1x 時，遊戲時鐘與現實同步；可用速度列加速，最高 240x。）</div></div>
      <div style="text-align:center;margin-top:10px"><button class="big" data-act="startshop">先去福利社</button> <button class="big" data-act="startgame">離開分校</button></div></div>`;
  }
  function mapMoveBlock(reason) {
    if (!P().alive || S.over) return '這局已結束。';
    if (S.pend || P().rest) return '請先回到遊戲完成目前的指令。';
    return reason;
  }

  // 地圖：該區的探索・挖掘品（直接取自 D.AREAS[i].pool 與 B.DIG_POOL，與 engine.randomPoolItem/digItem 同一份資料）
  function mapItemsHtml(i) {
    const a = D.AREAS[i]; if (!a || !canMapInfo()) return '';
    const uniq = list => [...new Set(list)];
    const nm = n => `${esc(n)}<span class="small">（${esc(D.KIND_LABEL[D.ITEMS[n]?.k] || '道具')}）</span>`;
    const fixed = uniq(a.pool || []), dig = a.dig ? uniq(B.DIG_POOL) : [];
    return `<table class="t map-items"><tr><th colspan="2">${esc(a.n)}（${a.c}）的探索・挖掘品</th></tr>
      <tr><th>固定產物</th><td class="l">${fixed.length ? fixed.map(nm).join('、') : '（無）'}</td></tr>
      ${a.dig ? `<tr><th>挖掘</th><td class="l">${dig.map(nm).join('、')}<span class="small">（挖到的食物偶爾有毒）</span></td></tr>` : ''}
      <tr><th>其他</th><td class="l small">各地共通的隨機物品也會出現。</td></tr></table>`;
  }
  const canMapInfo = () => !!S && B.hasBRMap(P());
  const mapHoverHint = () => canMapInfo() ? '<div class="small">滑鼠移到地區上（或點選地區）可查看該區的探索・挖掘品。</div>' : '<div class="small">佩戴「BR地圖」（腕欄）後，可在這裡查看各地區的探索・挖掘品。</div>';
  function mapDestinationDetails() {
    const area = D.AREAS[mapDestination];
    if (!area) return `<div class="map-destination">${S ? '選一個地區查看移動資訊。' : '選一個地區查看介紹。開始遊戲後才能移動。'}</div>`;
    if (!S) return `<div class="map-destination"><strong>${esc(area.n)}（${area.c}）</strong><span>${esc(area.f)}</span></div>${mapItemsHtml(mapDestination)}`;
    const { areas, time } = upcomingForbidden();
    const here = P().area === mapDestination;
    const closed = S.forb.includes(mapDestination) || (mapDestination === D.SCHOOL && !B.schoolOpen(S) && !here);
    const upcoming = !closed && areas.includes(mapDestination) && Number.isFinite(time);
    const status = closed ? '禁止進入' : upcoming ? `${B.clock(S, time).slice(0, 5)} 將成為禁區` : '可前往';
    const [minCost, maxCost] = B.moveCostRange(P()).map(cost => B.staminaCost(S, cost, P()));
    const reason = mapMoveBlock(here ? '目前所在地。' : closed ? '目前禁止前往。' : '');
    return `<div class="map-destination"><strong>${esc(area.n)}（${area.c}）</strong>
      <span class="${closed || upcoming ? 'upcoming-forbidden' : 'g'}">${status}</span>
      ${upcoming ? `<span>剩 <span data-local-forbidden>${mmss((time - S.gt) / S.speed)}</span> 實際時間</span>` : ''}
      ${!here && !closed && !S.over ? `<span>耗耐力約 ${minCost}–${maxCost}（現有 ${P().sta}）</span>` : ''}
      ${reason ? `<span class="small">${reason}</span>` : quickButton('map-move', mapDestination, '移動到這裡', true)}</div>${mapItemsHtml(mapDestination)}`;
  }

  function mapView() {
    const p = S ? P() : null;
    const cell = {}; D.AREAS.forEach((a, i) => { cell[a.c] = i; });
    const { areas: nx, restoring } = S ? upcomingForbidden() : { areas: [], restoring: false };
    let h = '<table class="map"><tr><th></th>' + [...Array(10)].map((_, i) => `<th>${i + 1}</th>`).join('') + '</tr>';
    'ABCDEFGHIJ'.split('').forEach((r, ri) => {
      h += `<tr><th>${r}</th>`;
      for (let c = 1; c <= 10; c++) {
        const i = cell[`${r}-${c}`], [tile, icon] = D.MAP_TILES[ri][c - 1], bg = `background-image:url('${O}map2022/${tile}')`;
        if (i === undefined) { h += `<td class="tile" style="${bg}"></td>`; continue; }
        const st = S?.forb.includes(i) ? 'm_danger.gif' : '';
        const upcoming = !st && nx.includes(i);
        const cls = ['tile ar', st ? 'forb' : upcoming ? 'next' : '', p?.alive && p.area === i ? 'me' : ''].join(' ');
        const cnt = S?.radar?.counts[i] != null && S.gt - S.radar.t < 10 * B.MIN ? `<span class="cnt">${S.radar.counts[i]}人</span>` : '';
        const ic = icon ? `${O}map2022/${icon}` : '';
        h += `<td class="${cls}" style="${bg}" title="${D.AREAS[i].n}${st ? ' (禁區)' : upcoming ? ' (即將成為禁區)' : ''}"><div class="ic" style="${st && ic ? `background-image:url('${ic}')` : ''}">${st ? `<img class="ov" src="${O}map2022/${st}" alt="">` : ic ? `<img class="ov" src="${ic}" alt="">` : ''}</div><span class="an">${upcoming ? '⚠ ' : ''}${D.AREAS[i].n}</span>${cnt}<button type="button" class="map-target" data-act="map-select" data-value="${i}" aria-label="${esc(D.AREAS[i].n)} ${D.AREAS[i].c}" aria-pressed="${mapDestination === i}"></button></td>`;
      }
      h += '</tr>';
    });
    h += '</table>';
    if (!S) return `<div class="wrap"><h1 class="ttl">會場簡易地圖</h1>${nav()}<div class="page">${mapDestinationDetails()}${h}</div></div>`;
    const sch = S.sched.map((w, k) => !restoring && k >= S.wave && Number.isFinite(B.waveTime(S, k)) ? `${B.clock(S, B.waveTime(S, k)).slice(0, 5)}：${w.map(i => D.AREAS[i].n).join(' ')}` : '').filter(Boolean).join('<br>');
    return `<div class="wrap"><h1 class="ttl">會場簡易地圖</h1>${nav()}${localForbiddenWarning()}<div class="page">以下為本島全圖。<span class="r">紅色 ✕</span> 為現行禁區，<span class="upcoming-forbidden">紅色 ⚠</span> 為即將生效的禁區，綠框是你的位置。${S.radar ? '<br><span class="b">藍字為最近一次雷達掃描的人數（10 分鐘內有效）。</span>' : ''}
      ${mapDestinationDetails()}${h}<div id="map-hover" class="map-hover">${mapHoverHint()}</div><b>現在的禁止區域：</b>${S.forb.map(i => D.AREAS[i].n).join(' ') || '無'}<br><b>${restoring ? '即將恢復的禁區' : '下一波禁止區域'}：</b>${upcomingAreaList(nx)}<br><b>今後的禁止區域：</b><br>${sch || '無'}
      ${B.hackActive(S) ? '<div class="warn">系統被駭入中：所有禁區暫時解除。時間結束後會恢復。</div>' : ''}</div></div>`;
  }
  function radarView() {
    const scan = S?.radar;
    if (!scan?.item) return S ? mapView() : frontView();
    const rows = D.AREAS.map((area, i) => scan.counts[i] == null ? '' :
      `<tr><td>${esc(area.n)}（${area.c}）</td><td>${scan.counts[i]} 人</td></tr>`).join('');
    return `<div class="wrap"><h1 class="ttl">${esc(scan.item)}</h1><div class="page">
      <p>${scan.nearby ? '周圍九宮格' : '全島'}・${B.hm(S, scan.t)} 掃描結果<br>統計其他存活學生，包含掃描範圍內的禁區。</p>
      <p><button type="button" class="quick-btn" data-go="game">回到遊戲</button></p>
      <table class="t"><thead><tr><th scope="col">地區</th><th scope="col">存活人數</th></tr></thead><tbody>${rows}</tbody></table>
      <p><button type="button" class="quick-btn" data-go="game">回到遊戲</button></p>
    </div></div>`;
  }
  function survivorsView() {
    const al = S.st.filter(a => a.alive && !a.npc);
    const rows = al.map(a => `<tr><td>${esc(a.name)}</td><td>${clsOf(a)} ${sexno(a)}</td><td>${por(a, 's')}</td><td>${a.lv}</td><td>${a.team ? esc(a.team) : '無'}</td><td>${a.kills}</td><td>${esc(a.motto)}</td></tr>`).join('');
    const dead = S.st.filter(a => !a.alive && !a.npc).sort((x, y) => x.deathT - y.deathT).map(a => `${esc(a.name)}（${B.hm(S, a.deathT)}）`).join('、');
    return `<div class="wrap"><h1 class="ttl">生存者一覽</h1>${nav()}<div class="page">
      <table class="t"><tr><th>姓名</th><th>班號學號</th><th>圖示</th><th>等級</th><th>隊伍名</th><th>殺害者數</th><th>生存之道</th></tr>${rows}</table>
      <p style="text-align:center">【生存者數：${al.length} 人】</p><h2>死亡者</h2><div class="small">${dead || '無'}</div></div></div>`;
  }
  function updatesView() {
    const highlights = [
      ['操作與提示', '一鍵探索、攻擊、拾取、食用與換裝。背包可拖曳排序、堆疊和裝彈。地圖可直接移動，禁區與再戰有倒數，休息達回復上限時自動切回 1×。'],
      ['道具與合成', '浮動提示顯示效果、天氣修正與配方，合成可預填材料。新增或補完死亡筆記、清屍通緝令、軍用雷達、食神料理、釘棍棒、磨刀石及天使、天兵的氣息。'],
      ['探索與補給', '探索找到新物品或觸發事件可獲得經驗。玩家開局資金調為 5000 元，福利社販售毒物判定指南和攜行用腰包，診療所及消防局可探索到解毒劑。'],
      ['驗毒與換裝', '烹飪社、茶道社或佩戴指南可查看逐格驗毒結果。所有食物都會檢查，少數特殊物品無法驗。有毒道具合併後會影響整疊。探索和搜屍均可直接裝備，防禦較高的防具會醒目標示。'],
      ['駭入與結局', '駭入面板顯示材料、電量及成功率，資訊社同學會主動準備，政府方撤離後留下裝備。一般優勝依本局戰況變化，「進行狀況」的老師台詞也會隨局勢改變。'],
      ['程式解除碼與新結局', '打倒板持金發後要拿著「程式解除碼」按使用才會逃脫，6 小時（遊戲顯示）內沒人使用就是安全警報。新增黑暗結局、政策改變、蠅之王，以及假金發與假解除碼。死亡筆記本與總統病逝事件會改變局勢。'],
      ['弓與彩蛋', '新增弓系武器（彈弓、練習用弓、十字弓、長弓、複合弓）、彈珠、箭矢與軍用小刀。彩蛋角色：夜神月、直死之眼（七夜／遠野志貴、兩儀式／織）、幻想鄉同學。說明書補上武器一覽、完整合成表與彩蛋。']
    ];
    const L = [
      ['SOLO 2.0', '劇情與機制大更新：程式解除碼流程（打倒真・金發取得解除碼，使用才逃脫，6 小時倒數）、安全警報／黑暗結局／政策改變／蠅之王／夜神月專屬結局、假金發與假解除碼、死亡筆記本事件與總統病逝；新增弓系武器五種、彈珠、箭矢、軍用小刀；彩蛋角色夜神月（寫名字）與直死之眼；彩蛋角色專屬頭像；大量口上與結局文字由 Joy 改寫；說明書全面校對，加入武器一覽、完整合成表與彩蛋說明。' +
        // TODO Joy：下面這句是風格建議，請自行調整或刪除
        '本作與其說是還原原版，更像是在台大 BR 的框架上，創造屬於我這一代人的梗。'],
      ['SOLO 1.9', '圖改用原版檔案：狀態心電圖用 BR1.19 的 fine／caution／danger／dead／poison 原動畫（逐格轉成 GIF）、受傷部位圖、數值條、BR 月桂背景；你的頭像改用 BR1.19 學生頭像（男子／女子 1～21番），板持金發與監察員、兵士、林田也用原版頭像；地圖換成原站格子底圖與 DANGER／CAUTION 標示，山岳地帶、寺院、燈塔的座標改回原版。節奏：開場不再半小時死一半，一局大多在 22:30～23:00 才分出勝負；終盤電腦同學保留個性（躲的還是躲、守的還是守），不會一起衝著你來；最後一區時間快到時大家才會被迫動手，剩 10 人以下電腦同學之間會連鬥追擊。'],
      ['SOLO 1.8', '撿東西照 BR1.19：探索發現物品時先問「拾取／放棄」；背包滿了選一樣丟掉來換（丟掉的留在原地），或放棄新的；子彈、磨刀石等同樣的東西自動疊在一起。屍體可以一樣一樣拿（含武器、防具），拿到選「離開」為止，滿了一樣可以選交換。優勝者履歷照原站：電腦同學優勝、別人的駭客勝利也會記（你死後旁觀到的也算），流局不記；你自己的優勝有 ★，可以在優勝畫面寫勝利宣言。'],
      ['SOLO 1.7', '原汁原味校正：地名改回原站寫法（消防局、旅館遺跡、山岳地帶）；開局改為麵包×2、水×2、隨機一份武器（特殊物品也算）、制服／水手服 5/30（不能用針線包補）；拿掉繃帶、急救箱；捕獸夾 65/1；任何社團都能駭入（資訊社 1/4、其他 1/9）；政府方 NPC 換上原站共筆記載的裝備（氫粒子水槍、A式／B式突擊步槍、高級軍服…）；座號改回「3年A班 女子N號」；首頁、生存者一覽、優勝者履歷、進行狀況照原站版面；轉校手續與開場用 BR1.19 原文。'],
      ['SOLO 1.6', '結局改為 CSIEBR 三種：一般優勝（BR1.19 ENDING2 原文）、駭客勝利（和志同道合的同學一起打倒板持金發，集體逃出成為反動份子；交戰時同區同學會幫忙或背刺）、無人生還（流局）。三種結局同一個版面。移除遊戲解除鑰匙。'],
      ['SOLO 1.5', '依 BR1.19 原始程式移植戰鬥：命中／傷害／熟練倍率、基本與應戰方針、10 種天氣、地區碼、武器距離與 50% 反擊、受傷率、經驗與升級、移動探索耗力、SEARCH2 探索流程（發見、先制、屍體、地區事件）、毒、陷阱、磨刀石／縫紉／裝彈、駭入（機材損壞與處刑）、政府方 NPC（板持金發、監查員 4、兵士 15）。結局與新聞使用 BR1.19 原文。'],
      ['SOLO 1.4', '依原版 CSIEBR v0.9 校正：物品／地區／福利社／合成表改用原站共筆資料（558 項），武器五系（毆槍劍投爆），社團改回原版 10 個（資訊社、擊劍社…），防具剋制只看「防彈」（對槍 70% 降為 1/10、對劍 70% +50%），駭入改成行動電話＋PowerBook→行動PC、充電、整點必敗，討伐板持金發與兵士。近戰武器每命中耐久 -1、防具每被打中耐久 -1；裝彈的槍是遠距離攻擊，對方沒有遠距離武器就不能反擊。'],
      ['SOLO 1.3', '同學換成幻想鄉的 41 位少女（era Touhou 現成頭像與口上）。加入連鬥（剩 ' + B.RENGO_AT + ' 人以下）。'],
      ['SOLO 1.2', '戰鬥改用經典 BR 公式：命中＝武器基礎命中＋熟練/20，傷害＝(攻−防)的一半到全部，防具相剋 ×0.5／×1.5。'],
      ['SOLO 1.1', '社團特殊能力、駭入結局（班導與士兵）、防具抗性、諧音食物、野狗事件。'],
      ['SOLO 1.0', '單機版開張：42 人、每 30 分鐘 4 個禁區、時間速度可調。']
    ];
    return `<div class="wrap"><h1 class="ttl">版本資訊</h1>${nav()}<div class="page">
      <h2>2026/12/04 更新</h2>
      <ul>
        <li><b>開場</b>　紅色 BR 徽章完整置中於黑色背景，隨螢幕大小縮放。</li>
        <li><b>開局與社團</b>　可自訂角色及社團，或抽選原作角色直接開局。預設對手為原作同學，幻想鄉陣容可在轉校手續勾選。球類社團開局投系 20，茶道社可查毒且下毒傷害加倍。</li>
        <li><b>觸控與移動</b>　點按所持品的「整理」即可搬移、堆疊或裝彈。地圖顯示移動耗耐與禁區倒數。</li>
        <li><b>進行狀況與觀戰</b>　可篩選廣播、死亡和駭入紀錄，查看存活者排行。陣亡後可暫停或調整觀戰速度。</li>
      </ul>
      <h2>歷次版本</h2>
      <details><summary>Codex UI 先前更新</summary><ul>${highlights.map(([name, detail]) =>
        `<li><b>${name}</b>　${detail}</li>`).join('')}</ul></details>
      ${L.map(([v, t]) => `<details><summary>${v}</summary><p>${t}</p></details>`).join('')}
      </div></div>`;
  }
  // 總統已死（開局病逝或死亡筆記本事件 4）：大人們都不在了，廣播沒有人，進行狀況的金發頭像改成 NO SIGNAL（t577u）
  const signalLost = s => !!(s && s.dnPresident);
  const broadcasterPor = s => signalLost(s) ? porImg(FACE('i_nosignal'), 'm', 'NO SIGNAL') : porImg(FACE('i_sakamochi'), 'm', '板持', s?.teacherDead);
  function teacherNewsLine(s) {
    if (s.final?.winner === 'escape' || s.over?.type === 'escape') {
      return '……喂？聽得到嗎？快把廣播切回來！……（訊號中斷）';
    }
    if (signalLost(s)) return '……（沒有訊號。廣播裡沒有任何人在說話。）';
    if ((s.final && s.final.winner === null) || s.over?.type === 'none') {
      return '一個都沒活下來？連優勝者都沒有，真無趣。今天就到這裡吧。';
    }
    const winner = Number.isInteger(s.final?.winner) ? s.st[s.final.winner] :
      s.over?.type === 'win' ? B.P(s) : null;
    if (winner) return `讓我們大家恭喜這次的優勝者，${winner.name}同學！辛苦你了，待在原地等老師派人來接你。`;
    if (B.hackActive(s)) return '喂，控制室！禁區怎麼全解除了？你們還愣著做什麼，快把系統搶回來！';
    return '大家都還活得很好嘛，以下是到目前為止的情況，希望各位今天也繼續努力。';
  }

  function newsMatches(n) {
    const death = n.c === 'kill' || (n.c === 'forb' && /頸環爆炸|處刑/.test(n.x));
    if (newsFilter === 'death') return death;
    if (newsFilter === 'hack') return /駭入|板持金發|程式緊急停止|政府部隊|禁區恢復了/.test(n.x);
    if (newsFilter === 'broadcast') return (n.c === 'forb' && !death) || n.c === 'sys' || n.c === 'win';
    return true;
  }

  function spectatorSummary() {
    const alive = B.alive(S);
    const leaders = alive.slice().sort((a, b) => b.kills - a.kills || b.lv - a.lv).slice(0, 5);
    const finished = S.final;
    const watching = S.over?.type === 'dead' && !finished;
    let phase = B.hackActive(S) ? '駭入進行中' : B.rengo(S) ? '連鬥中' : '比賽進行中';
    if (finished) {
      phase = finished.winner === 'escape' ? '倖存者已逃離島嶼'
        : finished.winner === null ? '無人生還' : `優勝者 ${esc(S.st[finished.winner]?.name)}`;
    }
    const controls = S.spectate
      ? `<button class="quick-btn" data-act="pause">${S.paused ? '繼續觀戰' : '暫停觀戰'}</button>${B.SPECTATE_SPEED_LABELS.map(speed =>
        `<button class="quick-btn" data-speed="${B.speedFromLabel(speed)}" aria-pressed="${S.speed === B.speedFromLabel(speed)}">${speed}×</button>`).join('')}`
      : quickButton('spectate', '', '開始觀戰', true);
    return `<div class="contest-summary"><strong>${phase}</strong>　
      <span>存活 ${alive.length}／${S.st.filter(a => !a.npc).length} 人</span>　<span data-clock>${B.clock(S)}</span>
      ${watching ? `<div class="touch-actions">${controls}</div>` : ''}
      ${leaders.length ? `<table class="t"><tr><th>存活者排行</th><th>等級</th><th>擊倒</th></tr>${leaders.map(a =>
        `<tr><td>${esc(a.name)}</td><td>${a.lv}</td><td>${a.kills}</td></tr>`).join('')}</table>` : ''}
      <button type="button" class="quick-btn" data-go="survivors">生存者一覽</button></div>`;
  }

  function newsView() {
    const { areas: nx, restoring } = upcomingForbidden();
    const sch = S.sched.map((w, k) => !restoring && k >= S.wave && Number.isFinite(B.waveTime(S, k)) ? `<span class="g">${B.hm(S, B.waveTime(S, k))}</span>：${w.map(i => D.AREAS[i].n).join(' ')}` : '').filter(Boolean).join('　');
    const all = sub === 'allnews';
    const events = S.news.filter(newsMatches);
    const feed = events.reverse().slice(0, all ? undefined : 60)
      .map(n => `<li class="${n.c}">${B.hm(S, n.t)}、 ${nl(n.x)}</li>`).join('');
    const filters = [['all','全部'], ['broadcast','廣播'], ['death','死亡'], ['hack','駭入']].map(([id, label]) =>
      `<button type="button" class="quick-btn" data-act="news-filter" data-value="${id}" aria-pressed="${newsFilter === id}">${label}</button>`).join('');
    return `<div class="wrap"><h1 class="ttl">進行狀況</h1>${nav()}${localForbiddenWarning()}<div class="page">
      <div class="small newsq">${broadcasterPor(S)}『${esc(teacherNewsLine(S))}』</div>
      <b class="g">現在的天氣狀況</b> ${weatherName('weather-news')}<br><b class="g">現在的禁止區域</b> ${S.forb.map(i => D.AREAS[i].n).join(' ') || '無'}<br><b class="g">${restoring ? '即將恢復的禁區' : '下次的禁止區域'}</b> ${upcomingAreaList(nx)}<br>${sch}
      ${spectatorSummary()}
      <hr><div class="touch-actions" role="group" aria-label="事件篩選">${filters}</div>
      ${feed ? `<ul class="news">${feed}</ul>` : '<p>這一類暫時沒有紀錄。</p>'}
      ${!all && events.length > 60 ? '<button data-act="allnews">顯示更早的紀錄</button>' : ''}</div></div>`;
  }
  // 原站 winner.cgi：毆系／劍系／槍系／投系／爆系優勝、解除程式；欄位 回／優勝者名／Version 版本／流水號／Time／生存之道
  function winnersView() {
    const TABS = [['毆', '毆系優勝'], ['斬', '劍系優勝'], ['槍', '槍系優勝'], ['弓', '弓系優勝'], ['投', '投系優勝'], ['爆', '爆系優勝'], ['hack', '解除程式']];
    const tab = winTab || 'all';
    const hs = meta.history.slice().reverse().filter(h => tab === 'all' || (tab === 'hack' ? h.type === 'escape' : h.type !== 'escape' && (h.wk || '毆') === tab));
    const mine = h => h.mine !== false; // 舊紀錄只有你自己的優勝
    const rows = hs.map(h => `<tr class="${mine(h) ? 'me' : ''}"><td>${h.round}</td><td>${mine(h) ? '<span class="y">★</span> ' : ''}${esc(h.name)}${h.seat ? `<br><span class="small">${esc(h.seat)}</span>` : ''}${h.type === 'escape' ? ' <span class="g small">(解除程式)</span>' : ''}${h.ending === 'dark' ? ' <span class="r small">(黑暗結局)</span>' : ''}${h.ending === 'light' ? ' <span class="r small">(夜神月)</span>' : ''}${h.ending === 'coup' ? ' <span class="r small">(政策改變)</span>' : ''}${h.ending === 'void' ? ' <span class="r small">(空無一人的空虛)</span>' : ''}${mine(h) ? ' <span class="y small">（你）</span>' : ''}</td><td>中文V0.9 SOLO</td><td>${h.diff}</td><td>${h.kills ?? '-'}</td><td>${h.date} ${h.time}</td><td>${esc(h.motto)}</td></tr>`).join('');
    return `<div class="wrap"><h1 class="ttl">優勝者履歷</h1>${nav()}<div class="page">
      <div class="tabs" style="text-align:center">${TABS.map(([k, n]) => `<a href="#" data-wtab="${k}" class="${tab === k ? 'y' : ''}">${n}</a>`).join(' ')} <a href="#" data-wtab="all" class="${tab === 'all' ? 'y' : ''}">全部</a></div>
      ${rows ? `<table class="t"><tr><th>回</th><th>優勝者名</th><th>Version 版本</th><th>難度</th><th>殺害數</th><th>Time</th><th>生存之道（勝利宣言）</th></tr>${rows}</table>` : '<p>還沒有紀錄。</p>'}
      <p class="small">共挑戰 ${meta.round} 局。</p></div></div>`;
  }
  function sourceCredits() {
    return `<div class="small source-credits">
      <b>BATTLE ROYALE CGI BR1.19 中文版</b>（製作總指揮 tanatos；Special Thanks 神谷榮和氏、箕輪氏、海蜇氏）。參考戰鬥、天氣、方針、政府方 NPC 與部分劇情，沿用學生及政府方頭像、背景、狀態圖與數值條，原心電圖動畫轉為 GIF。<br>
      <b>台大資工 CSIEBR v0.9</b>（CSIEBR Team：zcecil、llwang、kcwu、piaip、rafan、keric、ledia、littleco、drinker、onlyblue、yoko）。參考原站網頁存檔（Wayback Machine）、說明書、地圖與介面，以及 Fandom 玩家共筆及巴哈姆特精華區的物品、合成、地區、福利社和玩法記錄。遊戲主畫面的早期排列也參考了 CSIEBR Rebirth 截圖。<br>
      <b>東方 Project／era Touhou</b>。東方角色原作為上海アリス幻樂団，角色立繪、頭像與口上取自 Joy 的 era Touhou 專案。<br>
      <b>道具梗參考</b>。黯然銷魂飯取意自周星馳電影《食神》，去死去死團取意自漫畫《稻中桌球隊》，死亡筆記及阿茲卡班通緝令分別呼應《死亡筆記本》與《哈利波特》。<br>
      <b>單機版還原與本次協力修正</b>。Grok BOT 協助原單機版還原，Joy 與 Codex 協力完成本次介面、道具與玩法修正。新版一般優勝劇情由 Joy 改寫，Codex 協助實作依本局結果變化的段落。
    </div>`;
  }
  // ---- 說明書自動表（直接讀 D／B，改資料就會跟著變）：合成備註、武器一覽、彩蛋 ----
  const RECIPE_NOTE = {
    '叉燒飯': '體力回復食物。', '黯然銷魂飯': '體耐回復食物（叉燒飯＋洋蔥＋糖心荷包蛋）。',
    '簡易軍用雷達': '掃描周圍九宮格各區人數；與天線合成「改」版後可掃描全島。軍用雷達仍保留下一次探索的同區搜尋效果。', '簡易軍用雷達●改': '與天線合成的升級版，掃描全島各區人數。', '簡易雷達●改': '與天線合成的升級版，掃描全島各區人數。',
    '大天兵的氣息': '看起來像大天使的氣息，但吃下去會直接死亡（驗不出來）。拿來整人或丟在地上等別人撿。',
    '★簡易火炎放射器★': '槍系武器。', '行動PC': '駭入用（要先用電池充電）。', '★生命之水★': '體耐回復，驗不出毒。', '可燃式烏龍茶': '爆系武器。',
    'BR地圖': '戴在腕欄，地圖頁就能查看各地區的探索・挖掘品。材料先人的筆記與地圖只有你探索時才會撿到，每局各最多 1 個。',
    '★DeathNote★': '強化版死亡筆記。事件機率改為 70／10／20（不會寫到自己），見「特殊事件」。', '釘棍棒': '毆系武器。',
  };
  function recipeHtml() {
    return D.RECIPES.map(r => `${esc(r[0].join(' ＋ '))} → <b>${esc(r[1])}</b>${RECIPE_NOTE[r[1]] ? `<span class="small">　${esc(RECIPE_NOTE[r[1]])}</span>` : ''}`).join('<br>');
  }
  function weaponTableHtml() {
    const KINDS = [['WA', '弓'], ['WG', '槍'], ['WS', '劍'], ['WB', '毆'], ['WT', '投'], ['WE', '爆']];
    const blocks = KINDS.map(([k, label]) => {
      const list = Object.entries(D.ITEMS).filter(([, i]) => i.k === k).sort((a, b) => a[1].e - b[1].e);
      const body = list.map(([n, i]) => {
        const gun = k === 'WG' || k === 'WA';
        const dur = gun ? `${i.mag || 6} 發` : (k === 'WT' || k === 'WE') ? `${i.d} 次` : (i.d >= 99 ? '不會壞' : `${i.d} 次`);
        return `<tr><td>${esc(n)}</td><td>${i.e}</td><td>${dur}</td><td>${gun ? esc(B.ammoOf(i)) : '—'}</td></tr>`;
      }).join('');
      return `<details><summary><b>${label}系</b>（${list.length} 種）</summary><table class="t"><tr><th>名稱</th><th>效（攻擊）</th><th>${k === 'WG' || k === 'WA' ? '彈匣' : '耐久／使用次數'}</th><th>彈藥</th></tr>${body}</table></details>`;
    }).join('');
    return `<h2>武器一覽</h2><div class="small">「效」是武器攻擊值；槍與弓的「彈匣」是一次最多裝填的發數（耐久不用算，打光就裝彈）；近戰武器每打中一次耐久 -1，標「不會壞」的近戰武器不會損耗（用磨刀石之類修過的劍除外）；投系、爆系是用一次少一次。</div>
      <ul class="small"><li><b>槍</b>：彈藥是「子彈」（福利社 300 元）。沒子彈時當鈍器，武器效只剩 1/10。</li>
      <li><b>弓</b>（本作新增，共 ${Object.values(D.ITEMS).filter(i => i.k === 'WA').length} 種）：<b>彈弓</b>射「彈珠」，其他弓（練習用弓、十字弓、長弓、複合弓）射「箭矢」；彈珠與箭矢福利社各 300 元。傷害是「效＋你的攻×0.5」，裝了彈藥時<b>必中</b>、不受防彈衣剋制，每次攻擊投、槍熟練各 +1，並算遠距離。<b>沒彈藥的弓只能當空手揮</b>（武器效 0），而且揮一次有 75% 會壞掉。彈弓威力設定得較低：一次練兩系又不會落空。</li>
      <li><b>彈珠</b>：投系，效 ${D.ITEMS['彈珠'].e}、${D.ITEMS['彈珠'].d} 個，可直接丟，也是彈弓的彈藥。</li>
      <li><b>軍用小刀</b>：劍系，效 ${D.ITEMS['軍用小刀'].e}、耐久 ${D.ITEMS['軍用小刀'].d}（直死角色開局會多拿一把）。</li></ul>${blocks}`;
  }
  function eggHtml() {
    const names = kind => B.DIRECT_CHARS.filter(c => c[2] === kind).map(c => `「${c[0]}」「${c[1]}」`).join('、');
    return `<h2>彩蛋</h2>開局登錄畫面的「姓」「名」欄輸入下列組合（字要完全一致）就會觸發；觸發後頭像也會換成該角色。<br>
      <b>夜神月</b>：姓「夜神」、名「月」。開局背包已有不限次數的死亡筆記本「${esc(B.LIGHT_NOTE)}」。先裝備在腕欄，原地探索時由你先發現對手，戰鬥畫面才會有「寫名字」：<b>指名的對象當場死亡</b>，要消耗基礎耐力 20（可減免）；名牌是假的（假金發）就沒有反應。真・板持金發、監察員、兵士也寫得死。此外有專屬結局：一般優勝「新世界的神」、打倒金發後解除碼沒人用的黑暗結局，以及死亡時的「夜神月之死」。<br>
      <b>直死之眼</b>：志貴系 ${names('shiki')}，兩儀系 ${names('ryougi')}。劍系熟練度（斬）開局直接 100，背包多一把軍用小刀。必須把小刀或其他劍系武器裝在手上，遭遇戰鬥才會出現「直死之眼」：<b>砍（志貴）或刺（兩儀）一擊必殺任何對象</b>，兵士、監察員、真假金發都不例外，基礎耗耐 20（可減免）。<br>
      <b>幻想鄉同學</b>：勾選「幻想鄉同學（彩蛋）」，班上的 41 位同學換成幻想鄉的 41 位少女（頭像與口上都是現成的）。<br>
      <b>同名取代</b>：輸入的姓名和原班同學一樣時，會取代那位同學，不會出現兩個同名的人。`;
  }
  function ruleView() {
    return `<div class="wrap"><h1 class="ttl">說明書</h1>${nav()}<div class="page">
      <p>這是一個人玩的大逃殺。班上 42 人（你＋41 名電腦同學）被丟到孤島上，只有最後活著的一個人能離開。可在「指令」區直接探索或回復，也可在所持品表直接裝備或食用。電腦同學空閒時更常探索，會用身上的食物補耐力；謹慎和躲藏型仍較少出來。</p>
      <h2>結局</h2>
      <b>一般優勝</b>：隔天 08:00 全島封鎖前，成為島上唯一的生存者。<br>
      <b>駭客勝利（逃脫）</b>：駭入成功後，真・板持金發登場。打倒他之後，他身上會掉出「程式解除碼」，由拿到的人在所持品按「使用」，<b>所有存活者就一起逃離小島</b>，成為追緝中的反動份子。只打倒金發不會結束遊戲：禁區從此永久解除，並開始 <b>6 小時（遊戲顯示時間）倒數</b>，剩最後 1 小時會再提醒一次。<br>
      <b>安全警報（流局）</b>：金發倒下後 6 小時內沒有人使用解除碼，政府啟動警報，遊戲結束。<br>
      <b>黑暗結局「金發二代目」</b>：金發倒下、解除碼沒人用，而你是唯一的生存者。（夜神月有專屬文字。）<br>
      <b>政策改變</b>：總統死亡的局，駭入後島上沒有大人，回分校探索必定找到解除碼，使用即結束。<br>
      <b>蠅之王</b>：總統死亡的局，殺到只剩最後一人而沒有使用政變解除碼。<br>
      <b>無人生還（流局）</b>：時限內沒有人達成條件——全員死亡，或是 08:00 全島封鎖時還有兩人以上活著。<br>
      假解除碼不會結束遊戲，見「特殊事件」。夜神月的專屬結局見「彩蛋」。
      <h2>時間</h2>速度 1x 時，遊戲時鐘與現實同步（現實 1 秒＝遊戲 1 秒），這也是新局的預設。速度列可選 1x／4x／20x／80x／240x，數字是遊戲時鐘相對現實的倍率；4x 以上是給想加快的人用的。睡眠、治療等休息補滿時，或戰鬥等待結束時，會自動切回 1x。也可以暫停。勾選「離開時暫停」的話，切走頁面或重新整理都會自動暫停；取消勾選就會像原版一樣，你不在的時候世界照樣運轉。
      <h2>指令</h2><b>移動</b>：到別的區域，耗 8～12 耐力（BR1.19）。<b>原地探索</b>：耗 15～19 耐力。探索（BR1.19 SEARCH2）：六成機會找人——逐一判定能不能發現對方（看你的基本方針、天氣、地區和對方的應戰方針），也可能發現屍體（三成機會可搜身）；沒找到人時可能撿到物品或察覺「什麼人潛藏著」。另外四成是撿物品或遇到地區事件：住宅街的烏鴉、山岳地帶的落石、森林地帶的野狗、源二郎池滑落池中。移動到新區域也會做一次找人判定。原地探索找到新物品或遇到事件時，獲得 1 點經驗。<br>
      <b>物品</b>：基本 6 格，裝備攜行用腰包後可用 10 格。在所持品表按「裝備」或「換裝」來更換武器或防具，按「食用」吃掉一份食物。拖曳物品名稱旁的 ⠿ 可移動、交換或堆疊。將子彈拖到槍械可裝彈。可從指令區合成或丟棄物品。<br>
      <b>回復</b>：不用做什麼，體力與耐力也會隨遊戲時間慢慢恢復（耐力每遊戲分鐘約 7.5、體力約 0.75；中毒時體力不自然恢復）。休息時更快：睡眠約每遊戲分鐘 22 耐力（約 13 遊戲分鐘睡滿），治療約每遊戲分鐘 4.5 體力，靜養兩者都回（只有診療所可以）。腹部負傷恢復減半，專心治療加倍。<span class="r">不到 4 遊戲分鐘就返回是沒有效果的</span>，省耐模式啟用時，耐力消耗減半（奇數向上取整，不改變時間速度）。休息中會即時顯示可回復量，結束休息時入帳。睡覺時非常容易被偷襲。受傷後會出現「應急治傷」（基礎耐力 50，可減免）。<br>
      <b>特殊</b>：行動方針、隊伍、個人資料；在分校和廢校可以進福利社（錢只能靠殺人拿；部分商品要第 N 次禁區後才上架）。福利社賣的食物一般沒有毒。烹飪社、茶道社在背包、探索與搜屍時直接看到食物有毒或無毒，不必耗耐力；其他社團要佩戴毒物判定指南並主動檢查（基礎耗耐 30）。部分特殊物品仍無法驗。烹飪社、茶道社可直接從「特殊 → 下毒（不耗道具）」選未下毒的背包食物，不消耗毒藥或耐力；毒傷為兩倍，成功下毒或合成食物經驗 +10。用此社團指令對大天使的氣息下毒，會直接變成大天兵的氣息，保留份數。兩社可從「特殊 → 製作解毒劑」消耗一份無毒的水，製成一份解毒劑。
      <h2>耐力</h2>耐力不夠就不能移動、探索，連攻擊都需要耐力。耐力是一切的本錢——吃得越多、睡得越安穩，能打的架就越多。
      <h2>戰鬥</h2>發現對方後，依先制判定（基本方針＋天氣）決定是你先出手，還是被對方偷襲。被攻擊的一方有一半機率反擊（專心治療、逃跑狀態不反擊），但<b>武器距離</b>要對得上：近戰（毆、劍、沒子彈的槍或弓）是近距離、投擲和有子彈的槍或弓是中距離、爆裂物是遠距離；距離不同就「不能反擊」。打倒對方可以拿走他的資金，也可以逐件拿取戰利品，拿夠了按「離開」。<br>
      武器分 <b>毆、槍、劍、投、爆</b> 五系（原版）加上本作新增的 <b>弓</b>，每系熟練度分開計算（弓的熟練度是投、槍熟練度的平均）。每次攻擊該系基礎熟練 +1，命中通常得 1 點經驗（依等級差浮動；擊倒另加 1 點）；體育社團使用專精武器命中時，該系熟練與命中經驗加倍。裝彈的弓例外：投、槍熟練各 +1，命中經驗不加倍。熟練每 20 點傷害倍率提高一級（0.9→1.15）。本版有隱藏幸運值。暴擊必定造成隨機部位負傷。命中暴擊會提高傷害、加倍磨損防具，並公布在進行狀況。未命中也可能擦中。高傷害暴擊若致命，物品會散落在當地。<br>
      投系與裝了彈藥的弓攻擊必定命中。其他武器以基礎命中判定（空手與毆系 70%、劍系 80%、有彈槍與爆系 50%、無彈槍與無彈藥的弓 80%），熟練度每 20 點加 1 個百分點，頭傷扣 20 個百分點，另計社團修正。弓道社與射擊社的槍系基礎命中 +25 個百分點，空手道社與格鬥社的毆系和空手基礎命中 +25 個百分點。爆系傷害以武器效值與爆系熟練度為基礎，無視角色防禦，仍扣除防具效值。投系武器效值照算，角色基本攻擊只計一半。傷害無視防具，仍扣除角色防禦，每次命中會磨損可消耗的防具。<br>
      傷害大約是（武器攻擊＋攻擊力）× 方針、地形、天氣倍率 × 熟練倍率（0.9～1.15）減掉對方的防禦，再取一半到全部。所以剛開學拿十手打人通常只有 1 點，等級、熟練度和好武器疊起來才會越打越痛。<span class="small">（本作把一局壓縮在 3 小時：公式算出的傷害（含最低 1 點）再 ×3，相當於大家的體力池縮小；原版一局要跑好幾天。）</span><br>
      防具相剋（2004 官方規則）：只有名稱含「防彈」的防具有剋制——被槍打中時 70% 機率傷害降為 1/10；被劍砍中時 70% 機率傷害 +50%。其他防具沒有剋制。<br>
      <b>耐久</b>：近戰武器每打中一次耐久 -1；防具每被打中一次，身上每件防具耐久 -1；歸零就壞掉。<br>
      <b>槍</b>：要先裝彈（裝備槍後使用子彈），每射一發耗 1 發。有子彈時是<b>遠距離攻擊</b>——對方手上沒有裝彈的槍（或弓）就無法反擊。沒子彈時槍只能當鈍器（毆）用（武器效只剩 1/10）。<b>弓</b>：彈弓用彈珠、其他弓用箭矢，裝彈方式與槍相同；裝了彈藥時必中（比照投系）、沒有防彈衣的剋制，每次攻擊投、槍熟練各 +1。沒彈藥時弓只能當空手揮，揮一次有 75% 會壞掉。各武器數值見下方「武器一覽」。投系必中但威力小、用一個少一個。爆系無視防禦、保證傷害、數量少。斬系最容易造成受傷也最容易壞。
      ${weaponTableHtml()}
      <h2>防具</h2>防具加防禦（效＝防禦、耐＝耐久）。頭、腕、足的防具還能擋下該部位的受傷。
      <h2>受傷與毒</h2>頭：命中下降／腕：攻擊下降／腹：回復變慢／足：移動探索更耗耐力。受傷不會自己好。<br>中毒時每次移動、探索都會掉體力，可用解毒劑或大天使的氣息解除中毒。有些東西天生帶毒（廢校的冰沙帶毒率很高，部分野菇也一樣…），也有人會故意下毒，把食物丟在地上或帶在身上，等你撿或搜屍時吃到。特製的諧音食物（碧椰綠杏凍、菇島燉飯、柚聖冰茶）很補，但偶爾也會有毒。
      <h2>池塘</h2>清水池、源二郎池可以在岸邊挖到挫冰、水、圓形罐頭，但大約五分之一有毒。
      <h2>方針</h2><b>基本方針</b>（主動時，BR1.19 TACTGET）：通常／攻擊重視（攻×1.4、防×0.6）／防禦重視（攻×0.6、防×1.4、先制 −2）／隱密行動（攻防×0.6、發見 −2、先制 +4）／探索行動（攻防×0.8、發見 +4、先制 +4）。<br>
      <b>應戰方針</b>（被攻擊時，BR1.19 TACTGET2）：通常／攻擊重視（攻×1.4、防×0.6）／防禦重視（攻×0.6、防×1.4、較易被發現）／隱密行動（攻×0.6、防×0.4、不易被發現）／專心治療（回復兩倍、防×0.6、不反擊）／逃跑狀態（防×0.8、不反擊，所在地變禁區時自動逃走）。<span class="r">隱密應戰被偷襲時非常脆弱。</span>
      <h2>禁區</h2>22:00 起每 2 小時增加禁區（22:00、00:00、02:00、04:00、06:00，第一波含分校）。公告那一刻還在禁區裡的人頸環爆炸。隔天 08:00 全島成為禁區，還有兩人以上活著就全滅。
      <h2>天氣與地區</h2>天氣在每次禁區公告時改變（BR1.19 的 10 種天氣：快晴、晴、變陰、雨、豪雨、台風、雷雨、雪、霧、濃霧），影響攻擊、防禦、發見與先制。地區修正依共筆玩家推估（攻、防、被探率；沒有共筆資料的地區用 BR1.19 地區碼）：北方海角攻↑防↓（被打最痛）、南方海角攻↑且容易被發現、北村住宅街／郵局／燈塔防↑、隧道攻↑、森林地帶攻↑防↓；神社、燈塔、寺院、源二郎池較不容易被發現。
      <h2>社團</h2>${D.CLUBS.map(c => `<b>${c.n}</b>：${D.clubNote(c)}`).join('<br>')}<br><b>原著角色指定</b><br>${D.BR_CLUBS.map(c => `<b>${c.n}</b>：${D.clubNote(c)}`).join('<br>')}<br>靜態社團（資訊、化學、烹飪、茶道）：只在原地探索時，新道具發現機率相對增加 33%（最高 100%）；移動、找人、搜屍、拾取地上舊物機率不變。發現新道具仍是探索經驗 +1。<br>體育社團的耐力扣除以原消耗 × ${D.SPORT_STAMINA_PAY}% 計，省耐模式再乘 0.5，最後才無條件進位；耐力上限不變。
      <h2>合成</h2>在指令區按「合成」選材料（所持品裡有配方的材料會被預填）。<br>${recipeHtml()}
      <h2>特殊事件</h2>
      <b>死亡筆記本</b>：第一次禁區公告之後，探索撿到東西時約 2% 會是「■DeathNote■」（每局最多 3 本；有夜神月登場的場次，全地圖不會出現這種筆記本）。蘋果（約 1.2%）＋■DeathNote■ 可以合成「★DeathNote★」。使用時抽一個事件：寫同學致死 70%、寫到自己 15%、寫板持金發 10%、寫總統 5%；★DeathNote★ 是 70／0／10／20（不會寫到自己）。寫了金發：他當場倒下，禁區永久解除，解除碼留在屍體上並開始 6 小時倒數。寫了總統：這局之後政府系統變得空無一人（見「政策改變」「蠅之王」）。<br>
      <b>總統病逝</b>：每局有 25% 在第一次禁區公告時傳出總統病逝，金發與大人們撤離，之後的駭入也不再有政府部隊。公頻偶爾會流傳總統的消息，總統已死的局傳聞內容也會跟著改變。<br>
      <b>假金發與假解除碼</b>：第 2 波禁區公告後（顯示 00:00 起），如果還沒駭入、真金發沒死、總統也沒死，廢校會出現一名假金發，身上帶著假的「程式解除碼」。打倒他也拿得到。使用假解除碼不會逃脫：真金發與政府部隊登場清場，禁區全部解除，真金發一開始就處於燃燒生命狀態。
      <h2>雷達</h2>使用雷達會立即顯示掃描結果。簡易雷達和簡易軍用雷達只掃描以自己為中心的九宮格，分別與天線合成「改」版後可掃描全島。普通雷達顯示九宮格。板持金發的■軍用雷達■可直接掃描全島 22 區，無需合成或耗電，可無限使用。每區顯示掃描當時的其他存活學生人數，含禁區及 0 人地區。回到遊戲後可用「上次雷達掃描」重新查看。<br>
      <h2>駭入與解除碼</h2>行動電話＋PowerBook 合成「行動PC」，用「電池」或「雷達用電池」充電（每顆 +5 格）。每次按下去馬上判定、耗 1 格電。資訊社成功率 100%，不受整點限制、不會弄壞行動PC。其他社團約 1/9，<span class="r">每個整點的前 4 分鐘（XX:00–XX:03）一定失敗</span>，仍有機材損壞及政府處刑的風險。PowerBook、行動電話有人在轉學時就分配到，不然就四處找；第二次禁區後福利社也有賣（各 2000 元，電池 1000 元）。<br>
      成功後所有禁區解除，<span class="r">維持距下一個 4 小時節點（00:00／04:00／08:00）剩餘時間的兩倍，最長 8 小時</span>。時限一到，禁區立刻全部恢復，還待在裡面的人頸環爆炸。金發倒下則禁區永久解除，不再恢復。政府方依 BR1.19 名單出現：板持金發＋監察員 4 名守在分校，兵士 15 名分散在其他地區；裝備照原站共筆（板持金發：氫粒子水槍、青山西裝…；監察員：A式突擊步槍、高級軍服…；兵士：B式突擊步槍、軍服）。能力值與裝備效果依難度縮放。他們不會主動找人，但被發現時會應戰或先開槍。老師、監察員、兵士的防具耐久依序為 25、15、10，每次命中都會磨損。板持金發偶爾會「燃燒生命」，體力減半，簡單與普通難度的該擊攻擊力倍率為 2，困難為 4。在駭入失效前打倒板持金發，取得「程式解除碼」並使用，所有存活者就一起逃出（駭客勝利，流程見「結局」）。七原秋也等原作同學若仍存活，會響應駭入廣播，向分校集結並攻擊政府方。在分校遇到監察員或板持金發時進入一對一決鬥，島上時間暫停；在場響應的同學與隊友提供聲援，每人提高傷害 4%、降低對手命中 3 個百分點，最多計 5 人。你和政府方交戰時，同一區的隊友和想反抗的同學也可能衝上來幫忙，有人會趁亂背刺。駭入時限內沒人打倒金發，時限一到政府人員撤離（留下裝備），禁區立刻恢復。
      ${eggHtml()}
      <h2>贏的訣竅</h2>原版的老手都知道：滾雪球。守在人會經過的地方偷襲新手、搶他們的麵包和水；或是在池塘一直挖罐頭補耐力。耐力越多→能打越多架→熟練度和等級越高→越容易一擊斃命→搶到更多東西。
      <h2>製作群與來源</h2>${sourceCredits()}</div></div>`;
  }
  function lastOpponent(winner) {
    if (S.final && 'lastStudentDeath' in S.final) {
      return Number.isInteger(S.final.lastStudentDeath) ? S.st[S.final.lastStudentDeath] : null;
    }
    // 舊存檔從死亡時間回推。同時倒下的情況缺少順序，使用通用回憶。
    const fallen = S.st.filter(a => a !== winner && !a.npc && Number.isFinite(a.deathT) && a.deathT <= S.over.t);
    fallen.sort((a, b) => b.deathT - a.deathT);
    return fallen[0] && fallen[0].deathT !== fallen[1]?.deathT ? fallen[0] : null;
  }

  function winningMemory(winner) {
    const other = lastOpponent(winner);
    if (other?.killer === winner.id && other.cause === 'fight') {
      const them = other.sex === 'F' ? '她' : '他';
      const blows = {
        斬: `我的刀子刺穿了${them}的身體，好友發出痛苦的聲音。`,
        槍: `我扣下扳機。槍聲過後，${them}在我面前倒了下去。`,
        爆: `我丟出手上的炸藥。${them}被爆炸掀倒，再也沒有站起來。`,
        投: `我把手上的東西一丟，不偏不倚砸中${them}的頭。`,
        毆: other.killWeapon && other.killWeapon !== '空手'
          ? `我用手上的${other.killWeapon}反擊，${them}倒地不起。`
          : `我用力地揮拳反擊，${them}倒地不起。`
      };
      return [
        `眼前有個同班好友。是${other.name}。`,
        '「你是想殺死我還是想做被殺的人？」',
        '回頭向後看，發覺堆滿了同班同學的屍體。',
        '「看見了吧！大家都被殺了，現在只剩下你和我！」',
        '說罷，好友朝我衝過來。',
        '「受死吧！」', '',
        `可是...不知為什麼，${blows[other.killKind] || '等我回過神，好友已經倒在地上。'}`,
        '然後，四周回復了平靜，地上滿是鮮血...',
        '「我不想這樣做，大家明明都是朋友！　我只是想活...只是想活下去啊......」'
      ].join('\n');
    }
    const indirect = {
      poison: '我想起自己留下的那份食物。當時我只是盯著它，沒去想最後會是誰拿走。',
      trap: '我想起自己留下的陷阱。它被人觸發的那一刻，我甚至沒看見對方的臉。',
      deathnote: '我想起自己在筆記本上寫下的名字。那幾個字，忽然怎麼也忘不掉了。'
    };
    const outside = {
      forb: '最後一波廣播響起時，還有人留在禁區。我記不清自己是不是聽見了爆炸。',
      poison: '有人沒能熬過中毒。等我再聽到消息時，島上只剩我了。',
      trap: '有同學踩中了陷阱。最後那一刻，我沒能看見那張臉。'
    };
    const memory = other?.killer === winner.id ? indirect[other.cause] : outside[other?.cause];
    return [
      memory || '眼前閃過一張張同學的臉。我試著叫出他們的名字，四周卻沒有回音。',
      winner.kills === 0 ? '「我只是想活下去。怎麼到最後，只剩我一個人？」' :
        '「我不想這樣做，大家明明都是朋友！　我只是想活...只是想活下去啊......」'
    ].join('\n');
  }

  function victoryAftermath(winner) {
    if (winner.inj.length) return '身上的傷還在痛。我這才發覺，自己一直緊繃著，連手都沒有鬆開。';
    if (winner.kills === 0) return '我一直在等下一次廣播，盼它告訴我還有誰活著。現在它終於響了，我卻不敢再聽。';
    if (winner.kills >= 5) return '我想把每個名字都記住，卻怎麼也排不出他們倒下的先後。';
    if (S.over.t < 60 * B.MIN) return '明明才過了不到一個小時，怎麼像已經過了好幾天？';
    return '大概是這幾個小時一直不敢放鬆。現在連剛才聽見的話，都快要想不起來了。';
  }
  // 結局文字：短句置中逐行；會折行的長句（.long）是靠左的段落區塊，後面不再補 <br>
  const joinEnding = arr => arr.map((x, i) => x.startsWith('<div class="long">') ? x : x + (i < arr.length - 1 ? '<br>' : '')).join('');
  // 結局排版：每個以「。」結尾的句子換到下一行（。後面緊跟的 」』）) 留在同一行）；只改顯示，不動劇情文字
  const splitSentences = x => String(x).replace(/(。+[」』）)]*)(?=\S)/g, '$1\n').split('\n');
  function brEnding(kind, p, noCredits) {
    const E = (typeof window !== 'undefined' && window.BR_ENDINGS) || null;
    const EN = (D.STORY && D.STORY.endings && D.STORY.endings[kind]) || (E && E[kind]); if (!EN) return '';
    const nm = `${sexno(p).replace('號', '番')} ${p.name}`;
    const al = ((S.final && S.final.allies) || []).map(i => S.st[i]).filter(a => a && a.alive).map(a => a.name);
    const others = ((S.final && S.final.survivors) || []).filter(i => i !== S.pi).length;
    const allies = al.length ? `和你並肩作戰的 ${al.join('、')}${others > al.length ? `，還有其他 ${others - al.length} 名同學` : ''}，都還活著。從今天起，我們都是這個國家的反動份子。`
      : others ? `活下來的 ${others} 名同學彼此對看了一眼。從今天起，我們都是這個國家的反動份子。` : '只剩下自己一個人。從今天起，我就是這個國家的反動份子。';
    const parts = kind === 'win'
      ? { NAME: `${clsOf(p)} ${nm}`, AFTERMATH: victoryAftermath(p), LAST_SCENE: winningMemory(p) }
      : { NAME: nm, ALLIES: allies, N: String(others + 1), R: String(S.round), TIME: B.clockCn(S, (S.over && S.over.t) ?? (S.final && S.final.t) ?? S.gt), COUP_CAUSE: B.coupCause(S), COUP_JOKE: B.coupJoke(S), LIGHT_PRAISE: B.lightPraise(p) };
    const sub = line => line.replace(/\{STORY:([a-z0-9_.]+)\}/g, (marker, key) => (D.STORY && D.STORY[key]) ?? marker).replace(/\{([A-Z_]+)\}/g, (marker, key) => parts[key] ?? marker);
    let right = false; const main = [], tail = [];
    for (const l of EN.lines) { if (l === '@@RIGHT@@') { right = true; continue; } (right ? tail : main).push(...sub(l).split('\n').flatMap(splitSentences).map(x => x.length > 40 ? `<div class="long">${esc(x)}</div>` : esc(x))); }
    return `<div class="br-ending"><div class="headline r" style="font-size:1.8em;font-weight:bold">${esc(EN.title)}</div>
      <div class="story" style="text-align:center;line-height:1.8">${joinEnding(main)}</div>
      ${tail.length ? `<div style="text-align:right;margin-top:1em">${joinEnding(tail)}</div>` : ''}${noCredits ? '' : `<hr>
      ${credits()}`}</div>`;
  }
  function credits() {
    const E = (typeof window !== 'undefined' && window.BR_ENDINGS) || null;
    const c = E ? E.credits : [];
    return `<div class="credits small" style="text-align:center;line-height:1.7">${c.map(x => esc(x)).join('<br>')}
      </div>${sourceCredits()}`;
  }
  function endView() {
    const p = P(), o = S.over;
    const t = B.clock(S, o.t);
    // 三種結局（CSIEBR）都用 BR1.19 ENDING2 的版面：標題 → 故事 → 右下英文 → 製作群 → 返回
    if (o.type === 'win' || o.type === 'escape' || o.type === 'none') {
      const kind = o.ending === 'dark' ? 'dark' : o.ending === 'alarm' ? 'alarm' : o.ending === 'coup' ? 'coup' : o.ending === 'void' ? 'void' : P().light && o.type === 'win' && !o.ending ? 'lightwin' : o.type === 'win' ? 'win' : o.type === 'escape' ? 'hack' : 'none';
      const head = { dark: `第${S.round}回　黑暗結局<br><span class="small">殺害數-${p.kills}</span>`, alarm: `第${S.round}回　流局（安全警報）`, lightwin: `第${S.round}回優勝者　夜神月<br><span class="small">殺害數-${p.kills}</span>`, coup: `第${S.round}回　政策改變<br><span class="small">殺害數-${p.kills}</span>`, void: `第${S.round}回　蠅之王<br><span class="small">殺害數-${p.kills}</span>`, win: `第${S.round}回優勝者<br><span class="small">殺害數-${p.kills}</span>`, hack: `第${S.round}回　駭客勝利<br><span class="small">殺害數-${p.kills}</span>`, none: `第${S.round}回　流局` }[kind];
      return `<div class="wrap end br-end"><div class="small" style="text-align:center;color:#aaa">${head}</div>
        ${brEnding(kind === 'dark' && p.light ? 'darklight' : kind, p)}
        ${kind !== 'none' && kind !== 'alarm' && histEntry() && histEntry().mine ? `<div class="decl" style="text-align:center;margin:10px 0">勝利宣言：<input type="text" id="decl" maxlength="40" style="width:min(70%,360px)" value="${esc(histEntry().motto)}"> <button data-act="decl">寫進優勝者履歷</button></div>` : ''}
        <p style="text-align:center"><button class="big" data-go="front">返回</button> <button data-act="newreg">再來一局</button> <button data-go="news">看進行狀況</button></p>
        <details class="pstat"><summary>本回合紀錄</summary><table class="t" style="max-width:360px;margin:6px auto"><tr><th>結束時刻</th><td>${t}</td></tr><tr><th>等級</th><td>${p.lv}</td></tr><tr><th>殺人數</th><td>${p.kills}${p.npcKills ? `（＋政府方 ${p.npcKills}）` : ''}</td></tr><tr><th>造成傷害</th><td>${p.dealt}</td></tr><tr><th>武器</th><td>${esc(B.wname(p))}</td></tr><tr><th>難度</th><td>${B.DIFF[S.diff].n}</td></tr></table>
        <div class="m">生存之道：「${esc(p.motto)}」</div></details></div>`;
    }
    const k = o.killer !== null && o.killer !== undefined ? S.st[o.killer] : null;
    const cause = { fight: `被 ${k ? esc(B.full(k)) : '某人'} ${B.KILLV[o.kind] || '殺死'}`, forb: '待在禁區，頸環爆炸', poison: '毒發身亡', trap: '誤觸陷阱', accident: '遭遇意外', deathnote: '名字被寫進死亡筆記本', lightnote: '名字被寫進死亡筆記本', dnself: '在死亡筆記本上寫了自己的名字', lethalFood: '吃下致命道具', doomFood: '使用了大天兵的氣息', fortune: '抽到凶籤後體力耗盡' }[o.cause] || '死亡';
    const last = (S.deathLines || []).map(l => `<div class="${l.c === 'hd' ? 'hd2' : l.c || ''}">${nl(l.x)}</div>`).join('');
    const inv = p.items.filter(Boolean).map(x => esc(x.n)).join('、') || '無';
    const pf = (S.pfights || []).slice(-3).reverse().map(f => `<div class="${f.k === '死亡' ? 'r' : 'y'}">${f.t} ${f.k}: ${esc(f.foe)}</div>`).join('');
    return `<div class="wrap end"><div class="headline dead1">你已經死了</div><div class="headline dead2">你的英勇將長存人心</div>${p.light ? brEnding('lightdead', p, true) : ''}
      <p>死因: ${cause}</p>
      <div class="lastmsg"><span>死前訊息:</span><div>${pf || `<div class="y">${t} 死亡</div>`}</div></div>
      <div class="m">${esc(p.name)}：「${esc(p.last)}」</div>
      <p><b>屍體狀態:</b></p><div class="box dead-st" style="text-align:left"><div class="in">${statusPanel(p, true)}</div></div>
      <details class="pstat"><summary>玩家統計資料</summary><table class="t" style="max-width:420px;margin:6px auto"><tr><th>死亡時刻</th><td>${t}</td></tr><tr><th>殺人數</th><td>${p.kills}</td></tr><tr><th>造成傷害</th><td>${p.dealt}</td></tr><tr><th>探索／移動</th><td>${S.ps.explores}／${S.ps.moves}</td></tr><tr><th>難度</th><td>${B.DIFF[S.diff].n}</td></tr></table>
        <div style="text-align:left;max-width:560px;margin:0 auto">${last}</div></details>
      <p>剩下 ${B.alive(S).length} 人還活著。</p>
      ${S.final ? `<p>${S.final.ending === 'coup' ? '高層內部政變，政策改變：「程式解除碼」被啟動，頸環的控制系統停止運作（政策改變）。' : S.final.ending === 'void' ? '最後的生存者是 ' + esc(B.full(S.st[S.final.winner])) + '。沒有任何人來宣布結果（蠅之王）。' : S.final.winner === 'escape' ? '板持金發倒下後，「程式解除碼」被啟動，倖存的同學們一起逃出了島（駭客勝利）。' : S.final.ending === 'alarm' ? '「程式解除碼」沒有被啟動，政府的安全警報響起，無人生還（流局）。' : S.final.winner !== null ? `最後的生存者是 ${esc(B.full(S.st[S.final.winner]))}。` : '最後沒有任何人活下來（無人生還，流局）。'}</p>` : '<button data-act="spectate">開始觀戰</button> '}
      <button class="big" data-act="newreg">再來一局</button> <button data-go="news">看進行狀況</button><p><a href="#" data-go="front" class="home">回到首頁</a></p></div>`;
  }

  // ---------------- render ----------------
  function snapshot() {
    const st = {}; const root = app(); if (!root) return st;
    st.recipeMissingOpen = !!root.querySelector('#recipe-missing[open]');
    root.querySelectorAll('input,select,textarea').forEach(el => {
      if (el.type === 'radio') { if (el.checked) st['r:' + el.name] = el.value; }
      else if (el.type === 'checkbox') { }
      else if (el.id) st[el.id] = el.value;
    });
    return st;
  }
  function restore(st) {
    const root = app();
    for (const k in st) {
      if (k.startsWith('r:')) { const el = root.querySelector(`input[type=radio][name="${k.slice(2)}"][value="${CSS.escape(st[k])}"]`); if (el && !el.disabled) el.checked = true; }
      else { const el = document.getElementById(k); if (el && el.type !== 'checkbox') { if (el.tagName === 'SELECT') { if ([...el.options].some(o => o.value === st[k])) el.value = st[k]; } else el.value = st[k]; } }
    }
  }
  function render(keep) {
    if (S && S.over && view === 'game') { view = 'end'; onOver(); }
    else if (S && S.over && view === 'end') onOver();
    const st = keep ? snapshot() : null;
    const y = window.scrollY;
    let h;
    switch (view) {
      case 'newgame': h = newGameView(); break;
      case 'register': h = registerView(); break;
      case 'registered': h = registeredView(); break;
      case 'story': h = storyView(); break;
      case 'game': h = gameView(); break;
      case 'end': h = endView(); break;
      case 'map': h = mapView(); break;
      case 'radar': h = radarView(); break;
      case 'survivors': h = S ? survivorsView() : frontView(); break;
      case 'news': h = S ? newsView() : frontView(); break;
      case 'updates': h = updatesView(); break;
      case 'winners': h = winnersView(); break;
      case 'rule': h = ruleView(); break;
      default: h = frontView();
    }
    document.body.className = 'pg-' + view;
    stopBagDrag();
    if (!S || view !== 'game' || S.pend || sub || P().rest || (bagSelection && P().items[bagSelection.slot] !== bagSelection.item)) bagSelection = null;
    app().innerHTML = h;
    updateRestSummary();
    updateBattleAvailability();
    if (st) {
      restore(st);
      const details = $('#recipe-missing');
      if (details) details.open = st.recipeMissingOpen;
    }
    if (keep) window.scrollTo(0, y);
    restoreGearNote(keep);
    lastRev = S ? S.rev : -1;
  }
  // 優勝者履歷：本局有勝者（你、電腦同學、駭客勝利）就記一次；流局不記。用 gid 防止重新整理後重複記
  const gidOf = s => `${s.created || 0}-${s.round}`;
  function histEntry() { const g = S && gidOf(S); return g ? meta.history.find(h => h.gid === g) : null; }
  function recordWin() {
    if (!S || !S.final) return;
    const gid = gidOf(S);
    if (meta.history.some(h => h.gid === gid || (!h.gid && h.round === S.round))) return; // 舊版存檔已經記過這一局
    const r = B.winnerRecord(S); if (!r) return;
    meta.history.push(Object.assign(r, { gid, diff: B.DIFF[S.diff].n, date: new Date().toLocaleDateString('zh-TW') }));
    save();
  }
  function onOver() {
    if (!S.over || S.recorded) return;
    S.recorded = true;
    if (S.over.type === 'dead') S.deathLines = S.pend && S.pend.lines ? S.pend.lines : S.log.slice(-8);
    S.pend = null;
    recordWin();
    save();
  }
  function toast(msg) { const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 2500); }

  // ---------------- 事件 ----------------
  const radioVal = name => { const el = document.querySelector(`input[name="${name}"]:checked`); return el ? el.value : null; };
  const val = id => { const el = document.getElementById(id); return el ? el.value : null; };
  function after() { save(); render(false); }
  function commandAction(action, value) {
    const p = P(), previousScan = S.radar;
    const finish = () => {
      const hasNewScan = S.radar !== previousScan && S.radar?.item;
      if (hasNewScan) view = 'radar';
      after();
      if (hasNewScan) window.scrollTo(0, 0);
    };
    if (action === 'pick-item') {
      if (S.pend?.type !== 'item') return;
      if (value === 'equip' && !confirmDirectEquip(p, S.pend.it)) return;
      if (value.startsWith('swap:')) {
        const old = p.items[Number(value.slice(5))];
        if (!old || !confirm(`要丟下「${old.n}」，換成「${S.pend.it.n}」嗎？`)) return;
      }
      C.pick(S, value);
      sub = null;
      return finish();
    }
    if (action === 'loot-item') {
      const pd = S.pend;
      if (pd?.type !== 'loot' && pd?.type !== 'corpse') return;
      if (value.startsWith('eat:')) {
        C.eatLoot(S, value.slice(4));
      } else if (value === 'check') {
        C.checkLootPoison(S);
      } else if (value.startsWith('equip:')) {
        const src = value.slice(6);
        const incoming = B.lootOptions(S.st[pd.eid]).find(o => o.src === src);
        if (!incoming || !confirmDirectEquip(p, incoming.it)) return;
        C.loot(S, src, undefined, true);
      } else if (value.startsWith('swap:')) {
        const idx = Number(value.slice(5));
        const old = p.items[idx];
        const incoming = B.lootOptions(S.st[pd.eid]).find(o => o.src === pd.swapFor);
        if (idx >= 0 && (!old || !incoming || !confirm(`要丟下「${old.n}」，換成「${incoming.it.n}」嗎？`))) return;
        C.loot(S, pd.swapFor, idx);
      } else {
        C.loot(S, value === 'none' ? null : value);
      }
      sub = null;
      return finish();
    }
    if (S.pend) return;
    if (action === 'end-rest') {
      if (p.rest) C.restReturn(S);
      sub = null;
      return finish();
    }
    if (sub || p.rest) return;
    switch (action) {
      case 'explore-here': C.explore(S); break;
      case 'move-to': {
        const destination = val('s_move');
        if (!destination) return toast('請先選擇目的地');
        C.move(S, +destination);
        break;
      }
      case 'use-item': {
        const idx = Number(value), item = p.items[idx];
        if (!item) return;
        if (B.isPoisonTool(item)) { subArg = idx; sub = 'poison'; }
        else C.use(S, idx);
        break;
      }
      case 'item-action':
        if (value === 'unw') C.unequipWeapon(S);
        else if (value.startsWith('unequip:')) C.unequipArmor(S, value.slice(8));
        else sub = value;
        break;
      case 'heal-action':
        if (value === 'aid') sub = 'aid';
        else C.rest(S, value);
        break;
      case 'special-action':
        if (value === 'poisoncheck') C.checkPoison(S);
        else if (value === 'hack') C.hack(S);
        else if (value === 'assemble-pc' && !B.hasLaptop(p)) {
          const slots = hackPartSlots(p);
          if (slots.every(i => i >= 0)) C.combine(S, slots);
        }
        else sub = value;
        break;
    }
    finish();
  }
  function decideSub() {
    const p = P(); const v = radioVal('sel');
    if (v === 'back' && sub !== 'rest') { sub = sub === 'shopcat' ? 'shop' : null; return after(); }
    switch (sub) {
      case 'poison': if (v === null) return toast('請選擇食物'); C.use(S, subArg, +v); sub = null; break;
      case 'brew-antidote': if (v === null) return toast('請選擇無毒的水'); C.brewAntidote(S, +v); sub = null; break;
      case 'clubpoison': if (v === null) return toast('請選擇未下毒的食物'); C.clubPoison(S, +v); sub = null; break;
      case 'drop': if (v === null) return toast('請選擇物品'); C.drop(S, +v); sub = null; break;
      case 'combine': C.combine(S, [+val('c1'), +val('c2'), +val('c3')]); sub = null; break;
      case 'organize': C.organize(S, +val('o1'), +val('o2')); sub = null; break;
      case 'aid': if (v === null) return toast('請選擇部位'); C.firstAid(S, v); sub = null; break;
      case 'policy': C.policy(S, +val('pol'), +val('bpol')); sub = null; break;
      case 'team': if (v === 'leave') C.leaveTeam(S); else C.team(S, clean(val('tn'), 12), clean(val('tp'), 8)); sub = null; break;
      case 'profile': C.profile(S, clean(val('pf1'), 30), clean(val('pf2'), 30), clean(val('pf3'), 30)); sub = null; break;
      case 'shop': if (v === null) return toast('請選擇分類'); subArg = +v; sub = 'shopcat'; break;
    }
    after();
  }
  function decideBattle(action) {
    if (!S?.pend || view !== 'game') return;
    if (S.pend.duel && action !== 'leave') {
      if (action.startsWith('item:')) C.duelTurn(S, 'item', Number(action.slice(5)));
      else C.duelTurn(S, action);
    } else if (S.pend.type === 'enc') {
      if (action === 'attack') C.attack(S, clean(val('bmsg'), 30));
      else if (action === 'write') C.writeName(S);
      else if (action === 'direct') C.directKill(S);
      else if (action === 'leave') C.flee(S);
      else return;
    } else if (action === 'leave') C.closePend(S);
    else return;
    sub = null;
    after();
  }

  function updateBattleAvailability() {
    const note = $('[data-battle-availability]');
    if (!note || S?.pend?.type !== 'enc') return;
    const attack = $('[data-act="battle"][data-value="attack"]');
    const leave = $('[data-act="battle"][data-value="leave"]');
    const opponent = S.st[S.pend.eid];
    const nearby = opponent.alive && opponent.area === P().area;
    const waiting = B.battleWaitingOpponent(S);
    let text = nearby ? '' : '對手已離開或倒下。';
    if (waiting) {
      const remain = Math.max(1, Math.ceil((opponent.nextAct - S.gt) / S.speed / 1000));
      text = `剛交手過。對手下次行動約剩 ${mmss(remain * 1000)}${S.paused ? '（已暫停）' : '（實際時間）'}。${S.speed > B.BASE_SPEED ? '等待結束自動切回 1×。' : ''}`;
    }
    attack.disabled = !nearby || !!waiting;
    for (const v of ['write', 'direct']) { const btn = $(`[data-act="battle"][data-value="${v}"]`); if (btn) btn.disabled = !nearby; }
    const leaveText = attack.disabled ? '返回' : '逃跑';
    if (leave.textContent !== leaveText) leave.textContent = leaveText;
    if (note.textContent !== text) note.textContent = text;
  }
  function startNew() {
    const fam = clean(val('r_fam'), 4), giv = clean(val('r_giv'), 4);
    if (!fam || !giv) return toast('請輸入姓和名');
    const [sex, porS] = (val('r_sexpor') || 'M:0').split(':'); const por = +porS;
    beginNewGame({
      fam, giv, sex, por, club: val('r_club'),
      phrase: clean(val('r_phrase'), 30), last: clean(val('r_last'), 30), motto: clean(val('r_motto'), 30),
      diff: val('r_diff') || 'normal', touhouCast: !!$('#r_touhou')?.checked, fastPlay: !!document.getElementById('r_fast_play')?.checked
    }, 'registered');
  }

  function beginNewGame(registration, nextView) {
    if (S && !S.over && !confirm('要放棄目前這一局，重新開始嗎？')) return;
    meta.round++;
    S = B.newGame({ ...registration, round: meta.round });
    mapDestination = null;
    bagSelection = null;
    newsFilter = 'all';
    S.created = Date.now();
    if (registration.fastPlay) B.setFastPlay(S, true);
    S.paused = nextView === 'registered';
    sub = null;
    view = nextView;
    save();
    render();
    window.scrollTo(0, 0);
  }
  document.addEventListener('click', ev => {
    const el = ev.target.closest('[data-go],[data-act],[data-speed],[data-wtab]');
    if (!el) return;
    if (el.dataset.wtab) { ev.preventDefault(); winTab = el.dataset.wtab; render(); return; }
    if (el.dataset.go) { ev.preventDefault(); view = el.dataset.go; if (view === 'game' && (!S || S.over)) view = S ? 'end' : 'front'; sub = view === 'news' ? null : sub; render(); window.scrollTo(0, 0); return; }
    if (el.dataset.speed) { B.tick(S); S.speed = +el.dataset.speed; save(); render(true); return; }
    const a = el.dataset.act;
    if (a === 'sex') { reg = Object.assign(reg || {}, { sex: el.value, fam: val('r_fam'), giv: val('r_giv'), por: 0, phrase: val('r_phrase'), last: val('r_last'), motto: val('r_motto') }); render(); return; }
    if (a === 'autopause') { S.autoPause = el.checked; save(); return; }
    if (a === 'fast-play') { B.tick(S); B.setFastPlay(S, el.checked); save(); render(true); return; }
    ev.preventDefault();
    switch (a) {
      case 'newreg': view = 'newgame'; render(); window.scrollTo(0, 0); break;
      case 'transfer-reg': reg = null; view = 'register'; render(); window.scrollTo(0, 0); break;
      case 'quick-start': beginNewGame({ quickStart: true }, 'game'); break;
      case 'regreset': reg = null; render(); break;
      case 'register': startNew(); break;
      case 'tostory': view = 'story'; render(); window.scrollTo(0, 0); break;
      case 'startshop': S.paused = false; S.lastReal = Date.now(); view = 'game'; sub = 'shop'; save(); render(); window.scrollTo(0, 0); break;
      case 'startgame': S.paused = false; S.lastReal = Date.now(); view = 'game'; save(); render(); window.scrollTo(0, 0); break;
      case 'pause': B.tick(S); S.paused = !S.paused; S.lastReal = Date.now(); S.autoPaused = false; save(); render(true); break;
      case 'explore-here':
      case 'move-to':
      case 'use-item':
      case 'item-action':
      case 'heal-action':
      case 'special-action':
      case 'pick-item':
      case 'loot-item':
      case 'end-rest':
        if (S && !S.over && view === 'game') commandAction(a, el.dataset.value);
        break;
      case 'shop-back':
        if (view === 'game' && sub === 'shopcat') { sub = 'shop'; after(); }
        break;
      case 'shop-buy': {
        if (view !== 'game' || sub !== 'shopcat' || !S || S.over || S.pend) break;
        const [mode, index] = el.dataset.value.split(':');
        const stock = D.SHOP[subArg]?.items[Number(index)];
        if (!stock) break;
        if (mode === 'equip') {
          const item = { ...D.ITEMS[stock[0]], n: stock[0] };
          if (!confirmDirectEquip(P(), item)) break;
        }
        const quantity = Math.min(99, Math.max(1, Math.floor(Number(val('buyqty')) || 1)));
        C.buy(S, subArg, Number(index), quantity, mode);
        save();
        render(true);
        break;
      }
      case 'subok': decideSub(); break;
      case 'battle': decideBattle(el.dataset.value); break;
      case 'prepare-recipe': {
        if (view !== 'game' || sub !== 'combine' || S.pend) break;
        const recipe = D.RECIPES[Number(el.dataset.value)];
        if (!recipe || (recipe[2] && P().club !== recipe[2])) break;
        const { slots, missing } = recipePreparation(P(), recipe[0]);
        if (missing.length) break;
        ['c1', 'c2', 'c3'].forEach((id, i) => { document.getElementById(id).value = slots[i] ?? -1; });
        break;
      }
      case 'bag-select': {
        if (view !== 'game' || !S || S.over || S.pend || sub || P().rest) break;
        const slot = Number(el.dataset.value), item = P().items[slot];
        if (!item) break;
        bagSelection = bagSelection?.slot === slot ? null : { slot, item };
        render(true);
        const organizer = $('.bag-organizer');
        organizer?.scrollIntoView({ block: 'nearest' });
        organizer?.querySelector('button')?.focus({ preventScroll: true });
        break;
      }
      case 'bag-cancel': bagSelection = null; render(true); break;
      case 'bag-place': {
        if (view !== 'game' || !S || S.over || S.pend || sub || P().rest || !bagSelection) break;
        const { slot, item } = bagSelection;
        bagSelection = null;
        if (P().items[slot] === item) C.organize(S, slot, el.dataset.value === 'weapon' ? 'weapon' : Number(el.dataset.value));
        save();
        render(true);
        break;
      }
      case 'map-select':
        if (view === 'map') { mapDestination = Number(el.dataset.value); render(true); $('.map-target[aria-pressed="true"]')?.focus({ preventScroll: true }); }
        break;
      case 'map-move': {
        if (view !== 'map' || !S) break;
        const destination = Number(el.dataset.value);
        if (!D.AREAS[destination] || mapMoveBlock('')) break;
        if (P().area === destination || S.forb.includes(destination) ||
            (destination === D.SCHOOL && !B.schoolOpen(S))) break;
        C.move(S, destination);
        mapDestination = null;
        view = 'game';
        sub = null;
        after();
        window.scrollTo(0, 0);
        break;
      }
      case 'chat': { const t = clean(val('chatmsg'), 60); if (t) { C.chat(S, t); document.getElementById('chatmsg').value = ''; save(); render(false); } break; }
      case 'chatclr': document.getElementById('chatmsg').value = ''; break;
      case 'news-filter': newsFilter = el.dataset.value; sub = null; render(true); break;
      case 'allnews': sub = 'allnews'; render(true); break;
      case 'decl': { const h = histEntry(); if (h && h.mine) { h.motto = clean(val('decl'), 40) || P().motto || ''; save(); toast('已寫進優勝者履歷'); } break; }
      case 'spectate': S.spectate = true; S.speed = B.speedFromLabel(B.SPECTATE_START_LABEL); /* 標籤 120x（舊的 30x，t585u） */ S.paused = false; S.lastReal = Date.now(); view = 'news'; save(); render(); break;
    }
  });
  // 戰鬥畫面的「決定」共用 subok → 交給 battle
  document.addEventListener('click', ev => { }, true);
  document.addEventListener('change', ev => {
    if (ev.target.id === 'r_sexpor') { const [sx, i] = ev.target.value.split(':'); reg = Object.assign(reg || {}, { sex: sx, por: +i }); refreshPreview(); return; }
  });
  document.addEventListener('input', ev => { if (ev.target && (ev.target.id === 'r_fam' || ev.target.id === 'r_giv')) refreshPreview(); });
  document.addEventListener('visibilitychange', () => {
    if (!S || S.over) return;
    if (document.hidden) { if (S.autoPause && !S.paused) { B.tick(S); S.paused = true; S.autoPaused = true; } save(); }
    else if (S.autoPaused) { S.paused = false; S.autoPaused = false; S.lastReal = Date.now(); render(true); }
  });
  window.addEventListener('pagehide', save);

  let bagDrag = null;
  const bagGhost = document.createElement('div');
  bagGhost.className = 'bag-ghost';
  bagGhost.hidden = true;
  document.body.append(bagGhost);

  function stopBagDrag() {
    if (!bagDrag) return;
    const { source, target, frame, handle, pointerId } = bagDrag;
    bagDrag = null;
    cancelAnimationFrame(frame);
    source.classList.remove('bag-dragging');
    target?.classList.remove('bag-drop-target');
    bagGhost.hidden = true;
    if (handle.hasPointerCapture(pointerId)) handle.releasePointerCapture(pointerId);
  }

  function bagTarget(drag) {
    const row = document.elementFromPoint(drag.x, drag.y)?.closest('[data-bag-target]');
    if (!row || row === drag.source) return null;
    if (row.dataset.bagTarget === 'weapon' && !B.isAmmo(drag.item)) return null;
    return row;
  }

  function updateBagDrag() {
    const drag = bagDrag;
    if (!drag || !drag.active) return;
    const edge = 42;
    if (drag.y < edge) window.scrollBy(0, -10);
    else if (drag.y > document.documentElement.clientHeight - edge) window.scrollBy(0, 10);
    const target = bagTarget(drag);
    if (target !== drag.target) {
      drag.target?.classList.remove('bag-drop-target');
      target?.classList.add('bag-drop-target');
      drag.target = target;
    }
    drag.frame = requestAnimationFrame(updateBagDrag);
  }

  document.addEventListener('pointerdown', ev => {
    const handle = ev.target.closest('[data-bag-source]');
    if (!handle || bagDrag || ev.button !== 0 || !ev.isPrimary) return;
    ev.preventDefault();
    hideGearNote();
    const index = Number(handle.dataset.bagSource);
    bagDrag = { index, item: P().items[index], source: handle.closest('tr'), handle,
      pointerId: ev.pointerId, x: ev.clientX, y: ev.clientY, startX: ev.clientX, startY: ev.clientY };
    handle.setPointerCapture(ev.pointerId);
  });
  document.addEventListener('pointermove', ev => {
    const drag = bagDrag;
    if (!drag || drag.pointerId !== ev.pointerId) return;
    drag.x = ev.clientX;
    drag.y = ev.clientY;
    if (!drag.active) {
      if (Math.hypot(drag.x - drag.startX, drag.y - drag.startY) < 5) return;
      drag.active = true;
      drag.source.classList.add('bag-dragging');
      bagGhost.textContent = drag.item.n;
      bagGhost.hidden = false;
      updateBagDrag();
    }
    bagGhost.style.left = `${Math.max(4, Math.min(drag.x + 12, document.documentElement.clientWidth - bagGhost.offsetWidth - 4))}px`;
    bagGhost.style.top = `${Math.max(4, Math.min(drag.y + 12, document.documentElement.clientHeight - bagGhost.offsetHeight - 4))}px`;
  });
  document.addEventListener('pointerup', ev => {
    const drag = bagDrag;
    if (!drag || drag.pointerId !== ev.pointerId) return;
    drag.x = ev.clientX;
    drag.y = ev.clientY;
    const destination = drag.active ? bagTarget(drag)?.dataset.bagTarget : undefined;
    stopBagDrag();
    if (destination === undefined || view !== 'game' || S.over || S.pend || sub || P().rest ||
        P().items[drag.index] !== drag.item) return;
    C.organize(S, drag.index, destination === 'weapon' ? destination : Number(destination));
    after();
  });
  for (const event of ['pointercancel', 'lostpointercapture']) {
    document.addEventListener(event, ev => { if (bagDrag?.pointerId === ev.pointerId) stopBagDrag(); });
  }
  window.addEventListener('blur', stopBagDrag);
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape') stopBagDrag(); });

  const gearNote = document.createElement('div');
  gearNote.id = 'gear-note';
  gearNote.className = 'gear-note';
  gearNote.hidden = true;
  gearNote.innerHTML = '<strong></strong><div></div>';
  document.body.append(gearNote);
  let gearAnchor = null;
  let gearPinned = false;

  function positionGearNote() {
    if (!gearAnchor) return;
    const rect = gearAnchor.getBoundingClientRect();
    const { clientWidth, clientHeight } = document.documentElement;
    if (rect.bottom < 0 || rect.top > clientHeight) return hideGearNote();
    const left = Math.max(8, Math.min(rect.left, clientWidth - gearNote.offsetWidth - 8));
    const below = rect.bottom + 6;
    const above = rect.top - gearNote.offsetHeight - 6;
    const top = below + gearNote.offsetHeight <= clientHeight - 8 ? below : Math.max(8, above);
    gearNote.style.left = `${left}px`;
    gearNote.style.top = `${top}px`;
  }

  function showGearNote(button, pinned) {
    if (gearAnchor && gearAnchor !== button) gearAnchor.setAttribute('aria-expanded', 'false');
    gearAnchor = button;
    gearPinned = pinned;
    gearNote.firstElementChild.textContent = button.dataset.gearName;
    gearNote.lastElementChild.textContent = button.dataset.gearNote;
    gearNote.hidden = false;
    button.setAttribute('aria-expanded', 'true');
    positionGearNote();
  }

  function hideGearNote() {
    gearAnchor?.setAttribute('aria-expanded', 'false');
    gearAnchor = null;
    gearPinned = false;
    gearNote.hidden = true;
  }

  function restoreGearNote(keep) {
    if (!gearAnchor) return;
    if (!keep || !gearPinned) return hideGearNote();
    const { gearKey, gearName, gearNote } = gearAnchor.dataset;
    const match = [...app().querySelectorAll('[data-gear-key]')].find(button =>
      button.dataset.gearKey === gearKey && button.dataset.gearName === gearName && button.dataset.gearNote === gearNote);
    if (match) showGearNote(match, true);
    else hideGearNote();
  }

  // 地圖：滑鼠移到地區就在地圖下方的固定區塊預覽探索品（觸控沒有 hover，改走「點選地區」→ 上方資訊列，再按「移動到這裡」才會移動）
  document.addEventListener('pointerover', ev => {
    if (ev.pointerType !== 'mouse' || view !== 'map' || !canMapInfo()) return;
    const t = ev.target.closest('.map-target'), box = $('#map-hover');
    if (t && box) box.innerHTML = mapItemsHtml(Number(t.dataset.value));
  });
  document.addEventListener('pointerout', ev => {
    if (ev.pointerType !== 'mouse' || view !== 'map') return;
    const t = ev.target.closest('.map-target'), box = $('#map-hover');
    if (t && box && !t.contains(ev.relatedTarget)) box.innerHTML = mapHoverHint();
  });
  document.addEventListener('pointerover', ev => {
    if (ev.pointerType !== 'mouse' || gearPinned) return;
    const button = ev.target.closest('[data-gear-key]');
    if (button && button !== gearAnchor) showGearNote(button, false);
  });
  document.addEventListener('pointerout', ev => {
    if (ev.pointerType === 'mouse' && !gearPinned && gearAnchor &&
        gearAnchor.contains(ev.target) && !gearAnchor.contains(ev.relatedTarget)) hideGearNote();
  });
  document.addEventListener('click', ev => {
    const button = ev.target.closest('[data-gear-key]');
    if (button) {
      if (button === gearAnchor && gearPinned) hideGearNote();
      else showGearNote(button, true);
    } else if (gearAnchor && !gearNote.contains(ev.target)) hideGearNote();
  });
  document.addEventListener('keydown', ev => {
    if (ev.key === 'Escape' && gearAnchor) hideGearNote();
  });
  window.addEventListener('resize', positionGearNote);
  window.addEventListener('scroll', positionGearNote, { passive: true });

  // ---------------- 主迴圈 ----------------
  function updateRestSummary() {
    const label = $('[data-rest-summary]');
    if (!label || !S) return;
    const p = P();
    if (!p.rest) return;
    const gain = B.restGain(S, p);
    const wait = Math.ceil((B.MINREST - gain.el) * 60 * B.CLOCK_K);
    const recovered = [];
    if (p.rest.type !== '睡眠') recovered.push(`體力 ${p.hp + gain.hp}/${p.mhp}（+${gain.hp}）`);
    if (p.rest.type !== '治療') recovered.push(`耐力 ${p.sta + gain.sta}/${p.msta}（+${gain.sta}）`);
    const text = wait > 0 ? `再 ${wait} 遊戲秒可結算回復` : `現在結束可回復至 ${recovered.join('、')}`;
    if (label.textContent !== text) label.textContent = text;
  }
  function loop() {
    if (S && !S.over || (S && S.spectate && !S.final)) {
      const prevPend = S.pend ? S.pend.type : null;
      B.tick(S);
      if (S.final) recordWin();
      if (S.over && view === 'game') { render(); }
      else if (S.rev !== lastRev && ['game', 'map', 'survivors', 'news', 'end'].includes(view)) {
        const ae = document.activeElement;
        const typing = ae && (ae.tagName === 'TEXTAREA' || (ae.tagName === 'INPUT' && ae.type === 'text'));
        const pendChanged = (S.pend ? S.pend.type : null) !== prevPend;
        if ((!typing && !bagDrag) || pendChanged) render(true);
      }
      if (Date.now() - lastSave > 2000) save();
    }
    if (S) {
      updateRestSummary();
      updateBattleAvailability();
      document.querySelectorAll('[data-clock]').forEach(e => { e.textContent = B.clock(S); });
      const fast = B.fastPlayOn(S);
      const fastInfo = $('[data-fast-info]');
      if (fastInfo) fastInfo.hidden = !fast;
      const fastToggle = $('[data-act="fast-play"]');
      if (fastToggle) fastToggle.checked = fast;
      const fastTime = $('[data-fast-time]');
      if (fast && fastTime) fastTime.textContent = mmss((S.fastPlay.until - S.gt) / S.speed);
      const p = P();
      document.querySelectorAll('[data-elapsed]').forEach(e => { if (p.rest) e.textContent = mmss((S.gt - p.rest.since) * B.CLOCK_K); });
      document.querySelectorAll('[data-hack]').forEach(e => { if (S.hack) e.textContent = mmss((S.hack.until - S.gt) / S.speed); });
      const atHour = B.hourWindow(S);
      document.querySelectorAll('[data-hack-hour]').forEach(e => { e.hidden = !atHour; });
      document.querySelectorAll('[data-local-forbidden]').forEach(e => {
        const text = mmss((upcomingForbidden().time - S.gt) / S.speed);
        if (e.textContent !== text) e.textContent = text;
      });
      document.querySelectorAll('[data-code-alarm]').forEach(e => { if (S.codeClock) e.textContent = mmss((S.codeClock.alarmAt - S.gt) / S.speed); });
    document.querySelectorAll('[data-wave]').forEach(e => { const wt = B.waveTime(S, S.wave); if (!Number.isFinite(wt)) return; e.textContent = `${B.clock(S, wt).slice(0, 5)}（剩 ${mmss((wt - S.gt) / S.speed)} 實際時間）`; });
    }
    document.querySelectorAll('[data-now]').forEach(e => { e.textContent = new Date().toLocaleTimeString('zh-TW', { hour12: false }); });
  }

  // ---------------- 啟動 ----------------
  S = load(KEY);
  if (S && (!S.st || S.v !== 2)) S = null;
  if (S) {
    B.migrateItems(S);
    recordWin();
    if (S.over) { view = 'front'; }
    else {
      if (S.autoPause && !S.paused) { S.paused = true; S.autoPaused = false; }
      S.lastReal = Date.now();
      view = 'front';
    }
  }
  window.__br = { get S() { return S; }, set S(v) { S = v; }, get meta() { return meta; }, recordWin, render, por, statusPanel, eggPortrait, speedBar, previewHtml, eggPreviewSrc, porPreview, ruleView, updatesView, newsView, teacherNewsLine, splitSentences, brEnding, go: v => { view = v; if (view === 'game' && (!S || S.over)) view = S ? 'end' : 'front'; render(); } };
  render();
  setInterval(loop, 250);
})();
