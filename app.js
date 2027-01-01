'use strict';
const KN = ['逃げ', '差し', 'まくり', 'まくり差し'];
const SEG = ['逃げ', '差し', 'まくり', 'まくり差し', '抜き・恵まれ'];
const D = {};
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pct = (x, d = 1) => x == null ? '-' : (x * 100).toFixed(d) + '%';
const ymd = s => s ? `${s.slice(0, 4)}/${+s.slice(4, 6)}/${+s.slice(6, 8)}` : '';
const ic = v => v == null ? 'i-lo' : v >= 150 ? 'i-hi' : v >= 110 ? 'i-mid' : 'i-lo';
const idx = v => v == null ? '<span class="idx i-lo">-</span>' : `<span class="idx ${ic(v)}">${Math.round(v)}</span>`;
const vic = v => v == null ? '<span class="idx i-lo">-</span>' : `<span class="idx ${v >= 150 ? 'i-red' : v >= 120 ? 'i-warn' : 'i-lo'}">${Math.round(v)}</span>`;
const bt = n => `<div class="bt b${n}">${n}</div>`;

// ---- ログイン(ログイン方式 ver.2 と同じ仕様。API が空なら従来どおりログインなしで data/*.json を読む)
const API_URL = typeof API === 'string' ? API.trim() : '';
const LS = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || 'null'); localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } };
let TOK = LS('bi_tok') || '', DEV = LS('bi_dev');
if (!DEV) { DEV = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 12); LS('bi_dev', DEV); }
const devName = () => { const u = navigator.userAgent,
  os = /iPhone|iPad/.test(u) ? 'iOS' : /Android/.test(u) ? 'Android' : /Windows/.test(u) ? 'Windows' : /Mac/.test(u) ? 'Mac' : /Linux/.test(u) ? 'Linux' : '?',
  br = /Edg\//.test(u) ? 'Edge' : /OPR\//.test(u) ? 'Opera' : /Chrome|CriOS/.test(u) ? 'Chrome' : /Firefox|FxiOS/.test(u) ? 'Firefox' : /Safari/.test(u) ? 'Safari' : '?';
  return os + ' ' + br; };
const S = { user: null };   // ログイン中なら {id, exp, dev}

const api = async (action, arg, x) => {
  if (!API_URL || (!TOK && action !== 'login')) return null;
  try {
    const r = await fetch(API_URL, { method: 'POST', body: JSON.stringify({ a: action, t: TOK, arg, ...x }) });   // Content-Type は付けない(プリフライト回避)
    const j = await r.json();
    if (j.err && action !== 'login') { logout(j.err); return null; }   // 認証エラー → ログイン画面へ
    return (action === 'login' || action === 'me') ? j : j.data;
  } catch (e) { return null; }
};
function showLogin(msg) { document.body.classList.add('login'); if (msg !== undefined) $('#lmsg').textContent = msg; }
function logout(msg) {
  TOK = ''; S.user = null; try { localStorage.removeItem('bi_tok'); } catch (e) {}
  if (API_URL) showLogin(typeof msg === 'string' ? msg : '');
}
async function loadUser() { const m = await api('me'); if (m && m.id) { S.user = { id: m.id, exp: m.exp, dev: m.dev }; return true; } return false; }

async function load() {
  const names = ['meta', 'today', 'validation', 'rankings', 'venues', 'league', 'racers'];
  if (API_URL) {   // ログインした人にだけ、GASがデータ一式を返す
    const b = await api('data');
    if (!b) throw new Error('データを取得できません(通信またはログインを確認してください)');
    const miss = names.filter(n => !b[n]);
    if (miss.length) throw new Error('サーバーにデータがまだ届いていません(' + miss.join('・') + ')');
    names.forEach(n => { D[n] = b[n]; });
    if (b.forward) D.forward = b.forward;
    return;
  }
  const res = await Promise.allSettled(names.map(async n => {
    const r = await fetch('data/' + n + '.json', { cache: 'no-cache' });
    if (!r.ok) throw new Error(n + '.json (' + r.status + ')');
    D[n] = await r.json();
  }));
  try { const fr = await fetch('data/forward.json', { cache: 'no-cache' }); if (fr.ok) D.forward = await fr.json(); } catch (e) {}
  const bad = res.map((r, i) => r.status === 'rejected' ? names[i] + '.json' : null).filter(Boolean);
  if (bad.length) throw new Error('読み込めないファイル: ' + bad.join('、'));
}

// ---- タグの意味と、検証での実績
const TAGS = {
  'イン逃げ型': { kind: '逃げ', cls: 'c', side: 'top', say: '1号艇の逃げが決まりやすい形' },
  '荒れ型': { kind: '逃げ', cls: 'r', side: 'low', say: '1号艇の逃げが決まりにくい形' },
  '差し型': { kind: '差し', cls: 'g', side: 'top', say: '差しが決まりやすい形' },
  'まくり型': { kind: 'まくり', cls: 'g', side: 'top', say: 'まくりが決まりやすい形' },
  'まくり差し型': { kind: 'まくり差し', cls: 'g', side: 'top', say: 'まくり差しが決まりやすい形' },
};
function tagNote(tag) {
  const t = TAGS[tag], k = D.validation.kinds[t.kind];
  const b = k[t.side];
  if (tag === '荒れ型') return `過去の同条件(予測下位10%・${b.n.toLocaleString()}R)では、逃げが決まらなかった割合が ${pct(1 - b.actual)}(全体 ${pct(1 - k.overall)})`;
  return `過去の同条件(予測上位10%・${b.n.toLocaleString()}R)では、${t.kind}が決まった割合が ${pct(b.actual)}(全体 ${pct(k.overall)})`;
}
const chips = tags => tags.map(t => `<span class="chip ${TAGS[t].cls}">${esc(t)}</span>`).join(' ');
const todayStr = () => { const d = new Date(); return d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0'); };
const isToday = () => D.today.date === todayStr();
const closed = r => { if (!isToday()) return false; const n = new Date(); return (n.getHours() * 60 + n.getMinutes()) >= (+r.deadline.slice(0, 2)) * 60 + (+r.deadline.slice(3)); };
const raceHref = r => `#/race/${r.venue}/${r.race}`;

function raceRow(r, all) {
  const p = r.P;
  const mini = SEG.map((s, i) => `<i class="seg${i}" style="width:${(p[s] * 100).toFixed(1)}%"></i>`).join('');
  return `<a class="item" href="${raceHref(r)}">
    <div class="col"><div style="font-weight:700">${esc(r.venue_name)} ${r.race}R <span class="mut">${esc(r.deadline)}${closed(r) ? ' 締切済' : ''}</span></div>
    <div>${chips(r.tags) || '<span class="mut">特徴なし</span>'}</div>
    <div class="mini">${mini}</div>
    <div class="exp">展開: 逃げ${pct(p['逃げ'], 0)}・差し${pct(p['差し'], 0)}・まくり${pct(p['まくり'], 0)}・まくり差し${pct(p['まくり差し'], 0)}</div>${liveLine(r, all === true ? 'all' : 'tag')}</div>
    <div style="text-align:right"><div class="big" style="font-size:1.35rem">${pct(p['逃げ'], 0)}</div><div class="mut">逃げ予測</div></div></a>`;
}

// ---- 当日のデータ(M-SNIPER の展示・2軸予想・結果)。ログイン中だけ、GAS から60秒ごとに取る
let LIVE = null, LIVEKEY = '', SIMH = null, LIVESTAT = { s: 'wait' };
const liveOf = r => (LIVE && D.today && LIVE.date === D.today.date && LIVE.races[r.venue + '_' + r.race]) || null;
// M-SNIPER の風向き(公式サイトの風向きアイコン番号1〜16)。表示は M-SNIPER の通知と同じ言い方にそろえる
const WIND_MS = [null,
  ['追い風', '追い風・スロー有利・逃げ差し', [1, 2, 3], 1], ['左後追い風', '左追い風・1号艇逃げ・3号艇差し', [1, 3], 1], ['左追い風', '左追い風・1号艇逃げ・3号艇差し', [1, 3], 1],
  ['左横追い', '左横風・イン有利・差し決まりやすい', [1, 2], 0], ['左横風', '左横風・イン有利・差し決まりやすい', [1, 2], 0], ['左前横風', '左横向かい風・差し有利', [1, 2], 0],
  ['向かい風左', '向かい風・まくり有利・4号艇有利', [4, 5, 6], -1], ['向かい風', '向かい風・ダッシュ有利・4号艇最有利', [4, 5, 6], -1], ['向かい風右', '右向かい風・5・6号艇まくり差し', [5, 6], -1],
  ['右前横風', '右横向かい風・荒れ注意・会場依存', [], 0], ['右横風', '右横風・スタンド影響・荒れ注意・会場依存', [], 0], ['右後横追い', '右斜め追い風・2号艇最有利・差し決まりやすい', [2], 1],
  ['右追い風', '右追い風・2号艇差し有利', [1, 2], 1], ['右後追い風', '右後追い風・スロー有利', [1, 2], 1], ['追い風右', '追い風・スロー有利', [1, 2, 3], 1], ['追い風', '追い風・スロー有利・逃げ差し', [1, 2, 3], 1]];
const windMs = n => WIND_MS[n] ? { rel: WIND_MS[n][0], note: WIND_MS[n][1], fav: WIND_MS[n][2], vs1: WIND_MS[n][3] } : null;
const windLabel = n => { const w = windMs(n); return w ? w.rel : '不明'; };
const autoEx = L => L && L.ex ? { tn: L.ex, wind: L.ws, wave: L.wv, wlabel: windLabel(L.wn) } : null;
const hitChip = (label, ok) => `<span class="chip ${ok ? 'g' : ''}">${label} ${ok ? '的中' : '不的中'}</span>`;
const tagHit = (t, res, kim) => TAGS[t].side === 'low' ? res[0] !== 1 : kim ? kim === TAGS[t].kind : TAGS[t].kind === '逃げ' && res[0] === 1;
const aimHit = (r, L) => { const a = aimBoat(r); return !!a && L.res[0] === a.pa; };
const aimPos = (r, L) => { const a = aimBoat(r), i = a ? L.res.indexOf(a.pa) : -1; return i < 0 ? 4 : i + 1; };   // 4=着外
const aimChip = (r, L) => { const p = aimPos(r, L); return `<span class="chip ${p === 1 ? 'g' : ''}">狙い ${p === 4 ? '4着以下' : p + '着'}${p === 1 ? ' 的中' : ''}</span>`; };
const pairHit = (p2, res) => res.includes(p2.a) && res.includes(p2.b);
// 朝の着順予想の当たり外れ
const rankHits = (r, res) => !r.rk ? '' : hitChip('本命1着', res[0] === r.rk.ex[0]) + ' ' + hitChip('2連単', res[0] === r.rk.ex[0] && res[1] === r.rk.ex[1]) + ' ' + hitChip('3連単', r.rk.tri.every((b, i) => res[i] === b));
// 一覧の各レースに付ける行。mode: 'tag'=タグ、'all'=タグと着順予想、'aim'=狙いの艇
function liveLine(r, mode) {
  const L = liveOf(r); if (!L) return '';
  const out = [];
  if (L.res) {
    out.push(`<b>結果 ${L.res.join('-')}</b>${L.kim ? ' ' + esc(L.kim) : ''}`);
    if (mode === 'aim') out.push(aimChip(r, L));
    else r.tags.forEach(t => out.push(hitChip(esc(t), tagHit(t, L.res, L.kim))));
    if (mode === 'all') out.push(rankHits(r, L.res));
  }
  if (L.p2) out.push(L.res ? hitChip(`2軸 ${L.p2.a}-${L.p2.b}(約${L.p2.rate}%)`, pairHit(L.p2, L.res)) : `<span class="mut">参考2軸 ${L.p2.a}-${L.p2.b}(約${L.p2.rate}%)</span>`);
  return out.length ? `<div style="margin-top:4px">${out.join(' ')}</div>` : '';
}
function tally(label, list, ok) { return list.length ? `${label} ${list.filter(ok).length}/${list.length}` : ''; }
function liveSummary(races, mode) {
  const done = races.filter(r => (liveOf(r) || {}).res);
  if (!done.length) return '';
  const parts = mode === 'aim' ? [tally('狙いの艇が1着', done, r => aimHit(r, liveOf(r))), tally('3着以内', done, r => aimPos(r, liveOf(r)) <= 3), tally('◎厳選の1着', done.filter(r => (aimBoat(r) || {}).tier === 3), r => aimHit(r, liveOf(r)))]
    : [tally('タグの的中', done.flatMap(r => r.tags.map(t => [r, t])), ([r, t]) => tagHit(t, liveOf(r).res, liveOf(r).kim))];
  parts.push(tally('2軸', done.filter(r => liveOf(r).p2), r => pairHit(liveOf(r).p2, liveOf(r).res)));
  return `<p class="tag-note">本日の結果(終了 ${done.length}件): ${parts.filter(Boolean).join(' ・ ')}</p>`;
}
// レース詳細の上部: 結果と2軸予想
function liveStatusText(r) {
  const S = LIVESTAT;
  if (S.s === 'old') return 'M-SNIPER連携: GAS が古いままです。Code.gs の api_ に「case \'live\': return { data: live_() };」を足して、新バージョンで再デプロイしてください。';
  if (S.s === 'note') return 'M-SNIPER連携: ' + S.msg;
  if (S.s === 'fail') return 'M-SNIPER連携: 取得に失敗しました(通信を確認してください)。';
  if (S.s === 'wait') return 'M-SNIPER連携: 取得中…';
  if (S.s === 'nologin') return '';
  if (!LIVE || LIVE.date !== D.today.date) return `M-SNIPER連携: 日付が合っていません(アプリ ${D.today.date} / M-SNIPER ${LIVE ? LIVE.date : '-'})。`;
  return `M-SNIPER連携: 接続OK(今日 ${Object.keys(LIVE.races).length}レース)。このレースのデータはまだありません。展示・2軸予想は発走の約13分前、結果は発走の20〜25分後に出ます。`;
}
function liveCard(r) {
  const L = liveOf(r); if (!L || (!L.res && !L.p2 && !L.ex)) { const t = liveStatusText(r); return t ? `<p class="note">${esc(t)}</p>` : ''; }
  const nm = n => `${bt(n)} ${esc((r.boats.find(b => b.boat === n) || {}).name || '')}`;
  const res = L.res ? `<section class="card"><h2 class="h">レース結果</h2>
    <div class="row" style="gap:6px">${L.res.map(n => bt(n)).join(' ')} <b>${L.kim ? esc(L.kim) : ''}</b></div>
    <div style="margin-top:8px">${r.tags.map(t => hitChip(esc(t), tagHit(t, L.res, L.kim))).join(' ')} ${rankHits(r, L.res)}${aimBoat(r) ? ' ' + aimChip(r, L) : ''}</div>
    <p class="note">的中・不的中は、朝の時点の予想で判定しています。</p></section>` : '';
  const ex = L.ex ? `<section class="card"><h2 class="h">展示データ(自動)</h2>
    <p class="m">${L.ex.map((t, i) => `${i + 1}号艇 ${t.toFixed(2)}`).join(' ・ ')}</p>${(() => { const w = windMs(L.wn); return w ? `<p class="mut">🌬 ${esc(w.rel)}(${esc(w.note)}) ${L.ws}m ・ 波 ${L.wv}cm</p><p class="mut">${w.fav.length ? '⚡ 有利艇: ' + w.fav.join('・') + '号艇 ・ ' : ''}📌 イン影響: ${w.vs1 === 1 ? 'イン有利↑' : w.vs1 === -1 ? 'イン不利↓' : '中立'}</p>` : `<p class="mut">風 ${L.ws}m ・ 波 ${L.wv}cm</p>`; })()}
    <p class="note">風速と波高は、下の展開予測・着順予想・アニメに反映しています。風向きは表示だけで、予想には使っていません(展示時点の風向きでは、検証で予想がよくならなかったため)。</p></section>` : '';
  return res + ex;
}
function exKim(r, ratio) {   // 展示後の展開予測(朝の確率に、展示・風・波の効きを掛ける)
  if (!ratio) return '';
  const v = SEG.map((s, i) => r.P[s] * ratio[i]), sum = v.reduce((a, b) => a + b, 0);
  return `<div class="tag-note"><b>展示後の展開予測</b><div>${SEG.map((s, i) => `${s} ${Math.round(v[i] / sum * 100)}%<span class="mut">(朝 ${Math.round(r.P[s] * 100)}%)</span>`).join(' ・ ')}</div></div>`;
}
async function loadLive() {
  if (!API_URL || !TOK || !D.today) return;
  let st = { s: 'fail' }, data = null;
  try {   // 失敗しても画面はそのまま(ログアウトさせない)
    const x = await fetch(API_URL, { method: 'POST', body: JSON.stringify({ a: 'live', t: TOK }) });
    const j = await x.json();
    if (j.err) st = { s: 'old' };
    else if (j.data && j.data.note && !Object.keys(j.data.races || {}).length) st = { s: 'note', msg: j.data.note };
    else if (j.data && j.data.races) { st = { s: 'ok' }; data = j.data; }
  } catch (e) {}
  const key = st.s + (st.msg || '') + (data ? JSON.stringify(data.races) : '');
  if (key === LIVEKEY) return;
  LIVEKEY = key; LIVESTAT = st; if (data) LIVE = data;
  refreshLive();
}
function refreshLive() {
  const [p, a, b] = location.hash.replace(/^#\/?/, '').split('?')[0].split('/');
  if (!p || p === 'races') {   // 一覧は描き直す(開いていた折りたたみと位置は保つ)
    const open = [...document.querySelectorAll('#app details')].map(d => d.open), y = window.scrollY;
    route();
    document.querySelectorAll('#app details').forEach((d, i) => { d.open = !!open[i]; });
    window.scrollTo(0, y);
  } else if (p === 'race') {   // レース詳細はアニメを止めないよう、必要な所だけ
    const r = D.today.races.find(x => x.venue === a && x.race === +b), el = $('#live');
    if (!r || !el) return;
    el.innerHTML = liveCard(r);
    const rk = $('#rk'); if (rk) rk.innerHTML = rankCard(r, CURX);   // 2軸予想・結果が後から届いた場合
    if (SIMH && SIMH.key === r.venue + '_' + r.race && !SIMH.filled && autoEx(liveOf(r))) { SIMH.filled = true; SIMH.fill(autoEx(liveOf(r))); }
  }
}

// ---- Home
// これから締切のレースを締切順に先に出し、残りと締切済みは折りたたむ
const byTime = (a, b) => a.deadline.localeCompare(b.deadline) || a.venue.localeCompare(b.venue);
const more = (label, list, row) => list.length ? `<details><summary class="mut" style="cursor:pointer;padding:10px 0">${label}(${list.length}件)</summary>${list.map(row).join('')}</details>` : '';
function timeList(list, row, max) {
  const s = list.slice().sort(byTime), open = s.filter(r => !closed(r)), done = s.filter(closed);
  if (!open.length) {   // 締切がすべて過ぎたら、折りたたまずに直近のぶんを出す
    if (!done.length) return '<p class="mut">該当なし</p>';
    return '<p class="mut">締切はすべて終了しました(終了したレースを表示しています)</p>' + done.slice(-max).map(row).join('') + more('それより前のレースを表示', done.slice(0, -max), row);
  }
  return open.slice(0, max).map(row).join('') + more('このあとのレースを表示', open.slice(max), row) + more('締切済みを表示', done, row);
}
// ---- 着順予想(朝の状態)と、1号艇以外が狙えるレース
const aimTier = r => { const x = r.rk; if (!x) return 0; if (x.qa >= 0.40 && x.q1 < 0.40) return 2; if (x.q1 < 0.30 && x.qa >= 0.35) return 1; return 0; };
const AIM = ['', '有力', '強', '◎厳選'];
// ◎厳選: 展示後の予測で、狙いの艇が50%以上・1号艇が40%未満(2025/12〜2026/12の検証で、狙いの艇が約56%の割合で1着。1日2〜3件)
const eliteOf = r => {
  const ex = autoEx(liveOf(r)); if (!r.rk || !ex) return null;
  const w = exRank(r, ex).w, qa = Math.max(...w.slice(1));
  return qa >= 0.50 && w[0] < 0.40 ? { pa: w.indexOf(qa) + 1, qa, q1: w[0] } : null;
};
// そのレースの「狙い」(厳選なら展示後の艇、そうでなければ朝の艇)
const aimBoat = r => {
  const e = eliteOf(r); if (e) return Object.assign({ tier: 3 }, e);
  const t = aimTier(r); return t ? { tier: t, pa: r.rk.pa, qa: r.rk.qa, q1: r.rk.q1 } : null;
};
function aimCard() {
  if (!D.today.races.some(r => r.rk)) return '';
  const L = D.today.races.filter(aimBoat);
  const row = r => { const a = aimBoat(r); return `<a class="item" href="#/race/${r.venue}/${r.race}"><div class="col"><div style="font-weight:700">${esc(r.venue_name)} ${r.race}R <span class="mut">${esc(r.deadline)}${closed(r) ? ' 締切済' : ''}</span> <span class="chip"${a.tier === 3 ? ' style="color:var(--gold);border-color:var(--gold)"' : ''}>${AIM[a.tier]}</span></div>
      <div class="mut">狙い${a.tier === 3 ? '(展示後)' : ''}: ${bt(a.pa)} ${Math.round(a.qa * 100)}% ・ 1号艇 ${Math.round(a.q1 * 100)}%</div>${liveLine(r, 'aim')}</div><span class="big" style="font-size:1.3rem">${Math.round(a.qa * 100)}%</span></a>`; };
  return `<section class="card list"><h2 class="h">1号艇以外が狙えるレース(${L.length}件)</h2>${liveSummary(L, 'aim')}${timeList(L, row, 12)}
    <p class="note">モデルの1着確率で絞っています。「強」=他の艇の確率40%以上かつ1号艇40%未満、「有力」=1号艇30%未満かつ他の艇35%以上。補正に使っていない期間では、「強」で狙った艇が約50%、「有力」と表示したレースで約40%の割合で1着になりました(「強」は全体の約4%、「有力」は約3%のレース)。「◎厳選」は、展示のデータが入ったあとの予測で狙いの艇が50%以上のレースで、約56%の割合で1着になりました(1日2〜3件)。狙いの艇が3着以内に入る割合は、どの区分でも約80〜85%です。M-SNIPERの2軸予想と重ねても、狙いの艇の1着率は上がりませんでした(2軸の2艇に狙いの艇が入っている割合が約9割で、同じ情報から作っているため)。収支も測りました(2026/8/30〜11/23の払い戻しで、毎回100円ずつ買った場合の回収率): 狙いの艇の単勝は「強」+「有力」で約85%、「◎厳選」で約74%、複勝は約90%、2軸予想(拡連複)は約87%で、どれも100%を超える根拠は見つかっていません(当たりやすい艇ほど配当が低いため)。オッズと予測を比べて割安な艇を選ぶ方法も試しましたが、回収率は変わりませんでした。これは当たりやすさの目安で、購入を勧めるものではありません。</p></section>`;
}
// ---- 展示後の着順予想(朝の1着確率を、展示タイム・風速・波高で補正する。計算はこの画面の中だけ)
// 係数は 2025/9〜11 の約1.2万レースで推定し、2025/12〜2026/12 の約5.6万レースで確かめた
const EXC = { base: 0.9842, t1: -2.6057, t: -4.898, wind: -0.0553, wave: -0.0165, in1: 0.1847 };
function exRank(r, ex) {
  const x = r.rk, mean = ex.tn.reduce((a, b) => a + b, 0) / 6;
  const u = x.w.map((p, i) => {
    const t = Math.max(-0.25, Math.min(0.25, ex.tn[i] - mean));
    return EXC.base * Math.log(Math.max(p, 1e-4)) + (i ? EXC.t * t : EXC.t1 * t + EXC.wind * ex.wind + EXC.wave * Math.min(ex.wave, 20) + EXC.in1);
  });
  const e = u.map(Math.exp), s = e.reduce((a, b) => a + b, 0), w = e.map(v => v / s);
  let best = -1, tri = null;   // 3連単・2連単・3連複の選び方は朝の予想と同じ
  for (let a = 0; a < 6; a++) for (let b = 0; b < 6; b++) for (let c = 0; c < 6; c++) {
    if (a === b || b === c || a === c) continue;
    const p = w[a] * w[b] / Math.max(1 - w[a], 1e-6) * w[c] / Math.max(1 - w[a] - w[b], 1e-6);
    if (p > best) { best = p; tri = [a + 1, b + 1, c + 1]; }
  }
  const f = w.indexOf(Math.max(...w)), s2 = x.p2.reduce((a, b) => a + b, 0);
  const m2 = w.map((v, i) => i === f ? -1 : Math.max(x.p2[i] / s2 * 2 - v, 0));
  return { w, tri, ex: [f + 1, m2.indexOf(Math.max(...m2)) + 1], trio: tri.slice().sort((a, b) => a - b) };
}
// M-SNIPER の2軸予想(拡連複)。着順予想の枠に入れ、結果が出たら的中も出す
function p2Box(r) {
  const L = liveOf(r); if (!L || !L.p2) return '';
  const p = L.p2, nm = n => esc((r.boats.find(b => b.boat === n) || {}).name || '');
  const res = L.res ? (pairHit(p, L.res) ? '<b style="color:var(--gold)">🎯的中</b>' : '<b class="mut">不的中</b>') : '';
  return `<div style="margin-top:12px;border:1px solid var(--gold);border-radius:10px;padding:10px 12px">
    <div style="color:var(--gold);font-weight:700">△ 参考 <span class="mut" style="font-weight:400">過去の的中率 約57%</span></div>
    <div style="margin-top:6px"><span style="color:var(--acc);font-weight:700">🎯 2軸予想(拡連複)</span> <span class="mut">選手成績モデル</span></div>
    <div class="row" style="gap:12px;flex-wrap:wrap;align-items:baseline;margin-top:4px"><b style="font-size:1.3rem">${p.a}-${p.b}</b><span>実測的中率 <b style="color:var(--gold)">${p.rate}%</b></span><span>損益分岐 <b>${(100 / p.rate).toFixed(2)}倍</b></span>${res}</div>
    <div class="mut" style="margin-top:2px">${p.a}号艇 ${nm(p.a)} ・ ${p.b}号艇 ${nm(p.b)}${p.elim.length ? ' ／ 消し候補 ' + p.elim.join('・') + '号艇' : ''}</div>
    <p class="note">※2艇がともに3着以内で的中。全点購入の回収率は約86%で、見送りの区分によって変わりません(見送りは的中率を絞る・損の総額を減らす目的)。購入の推奨ではなく参考表示です。</p></div>`;
}
let CURX;   // いま着順予想に反映している展示データ(更新時に作り直すため)
function rankCard(r, ex) {
  const m = r.rk; if (!m) return '';
  const x = ex ? exRank(r, ex) : m; window.BI_PRED = { w: x.w, tri: x.tri };
  const bs = r.boats.slice().sort((a, b) => a.boat - b.boat), t = aimTier(r);
  const bars = bs.map((b, i) => `<div class="row" style="gap:8px;margin:5px 0">${bt(b.boat)}<div class="col" style="flex:1"><div class="row sp"><span>${esc(b.name)}</span><b>${ex ? `<span class="mut">朝 ${Math.round(m.w[i] * 100)}% → </span>` : ''}${Math.round(x.w[i] * 100)}%</b></div>
      <div style="height:8px;border-radius:4px;background:var(--line)"><i style="display:block;height:100%;width:${(x.w[i] * 100).toFixed(1)}%;background:var(--acc);border-radius:4px"></i></div></div></div>`).join('');
  return `<section class="card"><h2 class="h">着順予想(${ex ? '展示後' : '朝の状態'})</h2>
    ${ex === false ? '<p class="tag-note">展示タイムが6艇ぶんそろっていないため、着順予想は朝のままです。</p>' : ''}
    <div class="mut">1着になる確率</div>${bars}
    <div class="row" style="gap:14px;flex-wrap:wrap;margin-top:8px"><div><div class="mut">3連単(最有力)</div><b>${x.tri.join('-')}</b></div><div><div class="mut">2連単</div><b>${x.ex.join('-')}</b></div><div><div class="mut">3連複</div><b>${x.trio.join('=')}</b></div></div>
    ${p2Box(r)}
    ${t ? `<p style="margin-top:8px"><span class="chip">${AIM[t]}</span> ${ex ? '朝の時点では、' : ''}1号艇以外が狙えるレースです(${bt(m.pa)} ${Math.round(m.qa * 100)}%)</p>` : ''}
    ${ex ? '<p class="note">朝の1着確率を、入力した展示タイム・風速・波高で補正しました。2025/12〜2026/12の約5.6万レースの検証では、確率のずれは小さくなりましたが、1着の的中率は57.3%→57.7%で、ほとんど変わりません。進入は枠なりと仮定しています。</p>' : ''}
    <p class="note">選手の実力・全国/当地の勝率・モーター・STの差・F持ち・決まり手の確率から、3年分のデータで作りました。2025/12〜2026/12の約5.6万レースで確かめた的中率は、1着57%・2連単23%・3連複24%・3連単9%です(1号艇を毎回選ぶ基準は55%・19%・18%・7%)。1着確率が65%以上の艇は約75%で1着になりました。収支やオッズは測っていません。購入を勧めるものではありません。</p>
    ${bs.some(b => b.fk) ? `<p class="note">F持ちの艇がいます(${bs.filter(b => b.fk).map(b => `${b.boat}号艇 F${b.fk}`).join('・')})。朝の着順予想は F持ちも材料にしています。</p>` : ''}</section>`;
}

// 選手の巧さ: 捲り系(まくり+まくり差し)の得意度と、差しの得意度。今日の同じ艇番の平均に対する比の対数(おおむね-2〜2)
let SKAVG = null;
function skillOf(r) {
  if (!SKAVG) {
    const a = {}; D.today.races.forEach(x => x.boats.forEach(b => { const p = b.p || [0, 0, 0, 0], o = a[b.boat] || (a[b.boat] = { n: 0, t: 0, d: 0, g: 0 }); o.n++; o.t += (p[2] || 0) + (p[3] || 0); o.d += p[1] || 0; o.g += p[0] || 0; }));
    SKAVG = a;
  }
  const z = (v, m) => m > 0 && v > 0 ? Math.max(-2, Math.min(2, Math.log(v / m) / 0.45)) : 0, sorted = r.boats.slice().sort((x, y) => x.boat - y.boat);
  return { turn: sorted.map(b => { const o = SKAVG[b.boat], p = b.p || [0, 0, 0, 0]; return z((p[2] || 0) + (p[3] || 0), o ? o.t / o.n : 0); }),
           drop: sorted.map(b => { const o = SKAVG[b.boat], p = b.p || [0, 0, 0, 0]; return z(p[1] || 0, o ? o.d / o.n : 0); }),
           nige: sorted.map(b => { const o = SKAVG[b.boat], p = b.p || [0, 0, 0, 0]; return z(p[0] || 0, o ? o.g / o.n : 0); }) };
}

function pageHome() {
  const T = D.today, tagged = T.races.filter(r => r.tags.length);
  const rec = D.validation.recent30;
  const recRows = Object.keys(rec).map(k => {
    const t = TAGS[k], o = D.validation.kinds[t.kind].overall;
    const base = k === '荒れ型' ? 1 - o : o;
    return `<tr><td>${esc(k)}</td><td class="m">${rec[k].n}</td><td class="m">${pct(rec[k].rate)}</td><td class="m">${pct(base)}</td></tr>`;
  }).join('');
  const top = ['差し', 'まくり', 'まくり差し', '逃げ'].map(k => {
    const r = D.rankings[k][0]; if (!r) return '';
    const lab = { '差し': '差し職人', 'まくり': 'まくり屋', 'まくり差し': 'まくり差し巧者', '逃げ': 'イン逃げ巧者' }[k];
    return `<a class="item" href="#/racer/${r[0]}"><div class="col"><div style="font-weight:700">${esc(r[1])}</div><div class="mut">${lab}・${r[2]}コース・${r[3]}走${r[4]}回</div></div><span class="big" style="font-size:1.38rem">${Math.round(r[5])}</span></a>`;
  }).join('');
  return `
  <div><h1>${ymd(T.date)} の注目レース</h1><div class="mut">全${T.races.length}レースを評価・特徴のあるレース ${tagged.length}件</div></div>
  <section class="card list"><h2 class="h">特徴のあるレース(タップすると展開予測と6艇の指数を表示)</h2>
    ${liveSummary(tagged, 'tag')}${timeList(tagged, r => raceRow(r), 12)}
    <a class="mut" href="#/races">すべてのレースを見る →</a></section>
  ${aimCard()}
  <section class="card"><h2 class="h">直近30日のタグ別実績(検証)</h2>
    <div class="scroll"><table><tr><th>タグ</th><th>レース数</th><th>実績</th><th>全体平均</th></tr>${recRows}</table></div>
    <p class="note">タグが付いたレースで、予測した方向に決まった割合です。「全体平均」は、タグなしを含む全レースの割合です。</p></section>
  <section class="card list"><h2 class="h">指数ランキング 1位</h2>${top}<a class="mut" href="#/rank">ランキングを見る →</a></section>
  ${foot()}`;
}

// ---- Races
function pageRaces(q) {
  const T = D.today.races;
  const vs = [...new Map(T.map(r => [r.venue, r.venue_name]))];
  const fv = q.get('v') || '', ft = q.get('t') || '';
  const list = T.filter(r => (!fv || r.venue === fv) && (!ft || r.tags.includes(ft)));
  const byV = {};
  list.forEach(r => (byV[r.venue_name] = byV[r.venue_name] || []).push(r));
  return `<h1>全レース</h1>
  <div class="filters"><select id="fv"><option value="">全場</option>${vs.map(([c, n]) => `<option value="${c}" ${c === fv ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>
  <select id="ft"><option value="">すべて</option>${Object.keys(TAGS).map(t => `<option ${t === ft ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></div>
  ${Object.keys(byV).map(n => `<section class="card list"><h2 class="h">${esc(n)}</h2>${byV[n].sort((a, b) => a.race - b.race).map(r => raceRow(r, true)).join('')}</section>`).join('') || '<p class="mut">該当なし</p>'}
  ${foot()}`;
}
function bindRaces() {
  const go = () => { location.hash = `#/races?v=${$('#fv').value}&t=${encodeURIComponent($('#ft').value)}`; };
  $('#fv').onchange = go; $('#ft').onchange = go;
}

function vfNote(r) {
  const vf = r.vf || {}, ks = [['差し', '差され'], ['まくり', 'まくられ'], ['まくり差し', 'まくられ差され']];
  if (!ks.some(([k]) => vf[k] && Math.abs(vf[k] - 1) >= 0.15)) return '';
  return `<p class="note">1号艇の被りやすさ(場の平均比): ${ks.map(([k, v]) => `${v} ×${(vf[k] || 1).toFixed(1)}`).join('・')}。1.0より大きいほど、その決まり手の予測を上げています。</p>`;
}

// ---- RaceDetail
// ---- スリット(STの傾向)。艇の位置=通算平均と直近30走の平均を半分ずつ混ぜた値、点=今節の本番ST
const fst = t => t == null ? '-' : (t < 1 ? '.' + String(Math.round(t * 100)).padStart(2, '0') : t.toFixed(2));
const BCOL = { 1: ['#F3F4F6', '#111', '#F3F4F6'], 2: ['#111', '#fff', '#9AA4B8'], 3: ['#DC2626', '#fff', '#DC2626'], 4: ['#2563EB', '#fff', '#2563EB'], 5: ['#FACC15', '#111', '#FACC15'], 6: ['#22C55E', '#052e12', '#22C55E'] };
function slitSvg(r) {
  const X0 = 44, X1 = 324, T0 = 0.45, W = 340, RH = 40, Y0 = 26, H = Y0 + RH * 6 + 6;
  const x = t => X0 + (T0 - t) / T0 * (X1 - X0);
  let g = '';
  for (let k = 0; k <= 9; k++) {   // 0.05秒ごとの細い線。0.10ごとに数字
    const t = k * 0.05, big = k % 2 === 0;
    g += `<line x1="${x(t).toFixed(1)}" y1="${Y0 - 6}" x2="${x(t).toFixed(1)}" y2="${H - 4}" stroke="${k === 0 ? '#F5B942' : '#1F2A3D'}" stroke-width="${k === 0 ? 2 : 1}"/>`;
    if (big && k > 0 && t <= 0.40) g += `<text x="${x(t).toFixed(1)}" y="14" text-anchor="middle" font-size="10" fill="#9AA4B8">.${String(Math.round(t * 100)).padStart(2, '0')}</text>`;
  }
  g += `<text x="${x(0).toFixed(1)}" y="14" text-anchor="middle" font-size="10" fill="#F5B942">0</text>`;
  r.boats.forEach((b, i) => {
    const cy = Y0 + RH * i + 20, [fill, tx, dot] = BCOL[b.boat];
    g += `<text x="14" y="${cy + 4}" text-anchor="middle" font-size="12" font-weight="700" fill="#E6EAF2">${b.boat}</text>`;
    g += `<line x1="${X0}" y1="${cy + RH / 2 - 1}" x2="${X1}" y2="${cy + RH / 2 - 1}" stroke="#16202F" stroke-width="1"/>`;
    if (!b.st) { g += `<text x="${X0 + 8}" y="${cy + 3}" font-size="10" fill="#9AA4B8">STデータなし(出走が少ない)</text>`; return; }
    const tp = x(b.st.avg + (typeof SIM !== 'undefined' ? SIM.flate(i, b.fk) : 0));   // F持ちは遅れのぶん下げる
    g += `<g class="slitbo" style="animation-delay:${i * 0.06}s">
      <rect x="${(tp - 70).toFixed(1)}" y="${cy - 5}" width="46" height="10" fill="url(#tr)"/>
      <polygon points="${(tp - 24).toFixed(1)},${cy - 8} ${(tp - 5).toFixed(1)},${cy - 8} ${tp.toFixed(1)},${cy} ${(tp - 5).toFixed(1)},${cy + 8} ${(tp - 24).toFixed(1)},${cy + 8}" fill="${fill}"${b.boat === 2 ? ' stroke="#9AA4B8"' : ''}/>
      <text x="${(tp - 13).toFixed(1)}" y="${cy + 4}" text-anchor="middle" font-size="11" font-weight="800" fill="${tx}">${b.boat}</text></g>`;
    let fcount = 0;
    (b.st.meet || []).forEach(m => {   // [日付, R, 進入, ST(1/100秒), 旗]
      if (m[4] === 1) { g += `<text x="${(x(0) - 8 - fcount * 9).toFixed(1)}" y="${cy + 17}" text-anchor="middle" font-size="9" font-weight="800" fill="#F87171">F</text>`; fcount++; }
      else if (m[4] === 2) g += `<text x="${(X0 + 6).toFixed(1)}" y="${cy + 17}" font-size="9" font-weight="800" fill="#F87171">L</text>`;
      else if (m[3] != null) g += `<circle cx="${x(m[3] / 100).toFixed(1)}" cy="${cy + 14}" r="2.6" fill="${dot}" stroke="#0B0F17" stroke-width=".6"/>`;
    });
  });
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="スリットの図(各艇の平均ST)"><defs><linearGradient id="tr" x1="0" x2="1"><stop offset="0" stop-color="#9AA4B8" stop-opacity="0"/><stop offset="1" stop-color="#9AA4B8" stop-opacity=".35"/></linearGradient></defs>${g}</svg>`;
}
function slitCard(r) {
  if (!r.boats.some(b => b.st)) return '';
  const list = r.boats.map(b => !b.st ? '' : `<div class="row" style="gap:8px">${bt(b.boat)}<div class="col"><div style="font-weight:700">${esc(b.name)}</div>
      <div class="mut">平均 ${fst(b.st.avg)}(通算 ${fst(b.st.all)}・直近30走 ${fst(b.st.r30)})・${b.fk == null ? '' : b.fk ? `<b>今期F${b.fk}</b>・` : '今期Fなし・'}3年通算F ${b.st.f}回${b.st.meet && b.st.meet.length ? '・今節 ' + b.st.meet.map(m => m[4] === 1 ? 'F' : m[4] === 2 ? 'L' : fst(m[3] / 100)).join(' ') : ''}</div></div></div>`).join('');
  return `<section class="card"><div class="row sp"><h2 class="h">スリット(STの傾向)</h2><button class="chip" id="slitgo" type="button">もう一度見る</button></div>
    <div id="slitbox" class="slit">${slitSvg(r)}</div>
    <p class="note">艇の位置=通算の平均STと直近30走の平均を半分ずつ混ぜた値。下の点=今節(同じ場の直近6日)の本番ST、Fは右端。今期F持ちの艇は、過去の平均的な遅れ(F1で約0.02秒、F2で約0.05秒)だけ下げています。進入は枠なりと仮定しています。予想ではなく、各選手のST傾向を並べた図です。</p>
    <div class="col" style="gap:8px">${list}</div></section>`;
}
function bindRace() {
  const root = $('#simroot'), m = location.hash.replace(/^#\/?/, '').split('/'), r = D.today.races.find(x => x.venue === m[1] && x.race === +m[2]);
  if (root && r && typeof SIMVIEW !== 'undefined') {
    const P0 = r.P0 || r.P;   // アニメは補正前の確率を使い、F持ちは ST の遅れとして反映する(二重に効かせない)
    const P = ['逃げ', '差し', 'まくり', 'まくり差し', '抜き・恵まれ'].map(k => (P0 && P0[k]) || 0);
    const race = { P, b: r.boats.map(b => [b.boat, b.name, b.st ? b.st.avg : 0.16, (b.p || [0, 0, 0, 0]).map(x => x || 0), b.motor_2 || 33, b.grade, b.fk || 0]) };
    race.sk = skillOf(r);   // 選手の巧さ(捲り・差し)。同じ艇番の今日の平均との比で、速さの落ちにくさや旋回する確率に効かせる
    (window.__W ? Promise.resolve(window.__W) : fetch('weather.json').then(x => x.json()).catch(() => null)).then(W => { window.__W = W; if (root.isConnected) SIMH = { key: r.venue + '_' + r.race, filled: !!autoEx(liveOf(r)) }, SIMH.fill = SIMVIEW.mount(root, race, r.venue, W, (ex, ratio) => { CURX = ex; const el = $('#rk'); if (el) el.innerHTML = rankCard(r, ex); const k = $('#exk'); if (k) k.innerHTML = exKim(r, ratio); }, autoEx(liveOf(r))).fill; });
  }
  const btn = $('#slitgo');
  if (btn) btn.onclick = () => { const m = location.hash.replace(/^#\/?/, '').split('/'); const r = D.today.races.find(x => x.venue === m[1] && x.race === +m[2]); const box = $('#slitbox'); if (r && box) { box.innerHTML = ''; void box.offsetWidth; box.innerHTML = slitSvg(r); } };
}

function pageRace(v, n) {
  CURX = undefined;
  const r = D.today.races.find(x => x.venue === v && x.race === +n);
  if (!r) return '<p class="pad">レースが見つかりません。</p>';
  const P = r.P;
  const vc = D.league.venue_course[v + '_1'], cc = D.league.course['1'];
  const vstat = D.venues[v] || {};
  const b1 = r.boats[0];
  let threat = null;
  r.boats.slice(1).forEach(b => {
    const sc = [1, 2, 3].map(i => b.p[i] || 0); const sum = sc[0] + sc[1] + sc[2];
    if (!threat || sum > threat.sum) threat = { b, sum, k: sc.indexOf(Math.max(...sc)) + 1 };
  });
  const bars = SEG.map((s, i) => `<i class="seg${i}" style="width:${(P[s] * 100).toFixed(1)}%"></i>`).join('');
  const legend = SEG.map((s, i) => `<span><b class="seg${i}"></b>${s} <span class="m">${pct(P[s], 0)}</span></span>`).join('');
  const rows = r.boats.map(b => {
    const main = b.boat === 1 ? `<div style="text-align:right"><div class="mut" style="font-size:0.75rem">逃げ</div>${idx(b.idx[0])}</div>${(b.vic || []).map((v, i) => `<div style="text-align:right;min-width:34px"><div class="mut" style="font-size:0.75rem">${['差され', 'まくられ', 'まくS被'][i]}</div>${vic(v)}</div>`).join('')}`
      : [1, 2, 3].map(i => `<div style="text-align:right;min-width:34px"><div class="mut" style="font-size:0.75rem">${['', '差', 'ま', 'まS'][i]}</div>${idx(b.idx[i])}</div>`).join('');
    return `<a class="item" href="#/racer/${b.regno}">${bt(b.boat)}<div class="col"><div style="font-weight:700">${esc(b.name)} <span class="chip">${esc(b.grade)}</span>${b.fk ? ` <span class="chip r">F${b.fk}</span>` : ''}</div>
      <div class="mut">${b.n ? b.n + '走' : '実績なし'}${b.n && b.n < 20 ? '(データ少)' : ''}・全国 ${b.nat_win.toFixed(2)}・当地 ${b.loc_win.toFixed(2)}・モーター ${b.motor_2.toFixed(0)}%</div></div>
      <div class="row" style="gap:8px">${main}</div></a>`;
  }).join('');
  const notes = r.tags.map(t => `<div class="tag-note"><span class="chip ${TAGS[t].cls}">${esc(t)}</span> ${esc(TAGS[t].say)}<div class="note">${esc(tagNote(t))}</div></div>`).join('');
  return `
  <div class="row sp"><div><h1>${esc(r.venue_name)} ${r.race}R</h1><div class="mut">${esc(r.title)}・${r.boats.length}艇・締切 ${esc(r.deadline)}・進入は枠なりと仮定</div></div>
  <a class="chip" href="#/races">一覧</a></div>
  <div id="live">${liveCard(r)}</div>
  <section class="card"><h2 class="h">展開の予測</h2>
    <div class="row sp"><div class="big" style="font-size:2.12rem">${pct(P['逃げ'], 0)}</div><div class="mut" style="text-align:right">1号艇の逃げ予測<br>場の平均 ${pct(vc ? vc[1] : null, 0)}・全場 ${pct(cc[0], 0)}</div></div>
    <div class="bar" style="height:12px">${bars}</div><div class="legend">${legend}</div>
    ${r.P0 ? `<p class="note">1号艇が今期F${b1.fk}のため、逃げの予測を ${pct(r.P0['逃げ'], 0)} から ${pct(P['逃げ'], 0)} に下げています。下のシミュレーションの「データ」の欄は補正前の値で、F持ちは ST の遅れとして反映しています。</p>` : ''}
    <div id="exk"></div>
    ${notes}
    ${vfNote(r)}
    <p class="note">${esc(b1.name)}(1号艇)の逃げ指数は ${b1.idx[0] == null ? '-' : Math.round(b1.idx[0])}(平均=100、${b1.n}走)。${threat ? `外側で最も警戒は ${threat.b.boat}号艇 ${esc(threat.b.name)} の「${KN[threat.k]}」(指数 ${threat.b.idx[threat.k] == null ? '-' : Math.round(threat.b.idx[threat.k])})。` : ''}</p></section>
  <div id="rk">${rankCard(r)}</div>
  ${slitCard(r)}
  <section class="card"><h2 class="h">1マーク展開シミュレーション(イメージ)</h2><div id="simroot" class="mut">読み込み中…</div></section>
  <section class="card list"><h2 class="h">出走表と指数(平均=100、150以上が得意)</h2>${rows}</section>
  <section class="card"><h2 class="h">${esc(r.venue_name)}の特徴</h2><div class="row" style="gap:20px;flex-wrap:wrap">
    <div><div class="mut">1コース1着率</div><div class="big">${pct(vstat.in1, 1)}</div></div>
    <div><div class="mut">万舟率</div><div class="big">${pct(vstat.manshu, 1)}</div></div>
    <div><div class="mut">3連単中央値</div><div class="big">${vstat.tri_median ? vstat.tri_median.toLocaleString() + '円' : '-'}</div></div></div></section>
  ${foot()}`;
}

// ---- 期間の切り替え(表示用。予想の計算は3年のまま)
let PER = '';   // ''=3年, 'y'=1年, 'h'=半年
const perInfo = () => PER && D.rankings._p ? D.rankings._p[PER] : null;
const perTabs = () => D.rankings._p ? `<div class="tabs per">${[['', '3年'], ['y', '1年'], ['h', '半年']].map(([k, l]) => `<button type="button" class="${k === PER ? 'on' : ''}" data-p="${k}">${l}</button>`).join('')}</div>` : '';
const perNote = () => { const x = perInfo(); return x ? `<p class="note">${ymd(x.from)}〜${ymd(x.to)} の成績です。走数が少ないので指数は平均に寄りやすく、ぶれも大きくなります。過去の検証では、決まり手の予測は3年が最も当たりました。そのためレースの予測は3年のままです。</p>` : ''; };

// ---- Racers
function pageRacers(q) {
  const s = q.get('q') || '';
  return `<h1>選手を探す</h1><input id="rq" type="search" placeholder="名前(例: 毒島)または登録番号" value="${esc(s)}" autocomplete="off">
  <section class="card list" id="rres"></section>${foot()}`;
}
function bindRacers() {
  const draw = () => {
    const s = $('#rq').value.trim();
    const all = Object.entries(D.racers);
    const hit = (s ? all.filter(([id, r]) => id.startsWith(s) || r.n.includes(s)) : all.sort((a, b) => totalN(b[1]) - totalN(a[1]))).slice(0, 40);
    $('#rres').innerHTML = hit.map(([id, r]) => `<a class="item" href="#/racer/${id}"><div class="col"><div style="font-weight:700">${esc(r.n)}</div><div class="mut">${id}・${totalN(r)}走</div></div></a>`).join('') || '<p class="mut">見つかりません</p>';
  };
  $('#rq').oninput = draw; draw();
}
const totalN = r => Object.values(r.c).reduce((a, x) => a + x[0], 0);

function pageRacer(id) {
  const r = D.racers[id];
  if (!r) return '<p class="pad">選手が見つかりません。</p>';
  const info = perInfo(), C = info ? (r[PER] || {}) : r.c, min = info ? info.min : 50;
  const best = [];
  Object.entries(C).forEach(([c, x]) => { if (x[0] >= min) KN.forEach((k, i) => { if (x[8 + i] != null && x[8 + i] >= 130 && (c !== '1' ? i > 0 : i === 0)) best.push([c, k, x[8 + i], x[1 + i], x[0]]); }); });
  best.sort((a, b) => b[2] - a[2]);
  const rows = [1, 2, 3, 4, 5, 6].map(c => {
    const x = C[c]; if (!x) return `<tr><td>${bt(c)}</td><td colspan="6" class="mut" style="text-align:left">実績なし</td></tr>`;
    const cells = KN.map((k, i) => `<td>${idx(x[8 + i])}<div class="mut m" style="font-size:0.75rem">${x[1 + i]}回</div></td>`).join('');
    return `<tr><td>${bt(c)}</td><td class="m">${x[0]}</td><td class="m">${pct(x[5] / x[0], 0)}</td>${cells}</tr>`;
  }).join('');
  return `
  <div class="row sp"><div><h1>${esc(r.n)}</h1><div class="mut">登録番号 ${id}・${info ? (PER === 'y' ? '直近約1年' : '直近約半年') : '直近3年'} ${totalN({ c: C })}走</div></div><a class="chip" href="#/racers">検索</a></div>
  ${perTabs()}${perNote()}
  <section class="card"><h2 class="h">得意な形(指数130以上・${min}走以上)</h2>
    ${best.slice(0, 6).map(b => `<div class="row sp"><div>${bt(+b[0])} <b>${b[0]}コース ${esc(b[1])}</b> <span class="mut">${b[3]}回/${b[4]}走</span></div>${idx(b[2])}</div>`).join('') || '<p class="mut">該当なし(平均的、またはデータ不足)</p>'}</section>
  ${C['1'] && C['1'].length > 15 ? `<section class="card"><h2 class="h">1コースで負けるとき(被りやすさ。高いほど負けやすい)</h2>
    <div class="row" style="justify-content:space-around">${['差され', 'まくられ', 'まくられ差され'].map((k, i) => `<div style="text-align:center"><div class="mut">${k}</div>${vic(C['1'][15 + i])}<div class="mut m" style="font-size:0.75rem">${C['1'][12 + i]}回/${C['1'][0]}走(${pct(C['1'][12 + i] / C['1'][0], 1)})</div></div>`).join('')}</div>
    <p class="note">1コースの艇が、相手の差し・まくり・まくり差しで1着を取られた回数です(指数100=同じ場の平均)。外から「まくり」が得意な艇が来て、1号艇が「まくられ」やすいと、まくりが決まる割合が上がります。</p></section>` : ''}
  <section class="card"><h2 class="h">コース別の指数(下の小さい数字=その決まり手で1着になった回数)</h2><div class="scroll"><table>
    <tr><th>コース</th><th>走</th><th>1着</th><th>逃げ</th><th>差し</th><th>まくり</th><th>まくり差し</th></tr>${rows}</table></div>
    <p class="note">指数は、同じコースの全体平均を100とした補正値です(回数が少ないほど平均に近づきます)。逃げが意味を持つのは1コースのみ、他の決まり手は主に外側のコースで起きます。</p></section>
  ${foot()}`;
}

// ---- Rank
function pageRank(q) {
  const k = q.get('k') || '差し';
  const lab = { '差し': '差し職人', 'まくり': 'まくり屋', 'まくり差し': 'まくり差し巧者', '逃げ': 'イン逃げ巧者', '差され': '差されやすい', 'まくられ': 'まくられやすい', 'まくられ差': 'まくられ差されやすい' };
  const info = perInfo(), list = (info ? D.rankings['_' + PER][k] : D.rankings[k]) || [];
  return `<h1>指数ランキング</h1>
  ${perTabs()}${perNote()}
  <div class="tabs">${Object.keys(lab).map(x => `<button class="${x === k ? 'on' : ''}" data-k="${x}">${lab[x]}</button>`).join('')}</div>
  <section class="card list"><h2 class="h">${lab[k]} 上位50(${info ? info.min : 50}走以上・そのコースで3%以上起きる決まり手のみ)</h2>
  ${list.map((r, i) => `<a class="item" href="#/racer/${r[0]}"><span class="mut m" style="width:22px">${i + 1}</span><div class="col"><div style="font-weight:700">${esc(r[1])}</div>
    <div class="mut">${bt(r[2])} ${r[3]}走${r[4]}回(${pct(r[4] / r[3])}・平均 ${pct(r[6])})</div></div>${['差され', 'まくられ', 'まくられ差'].includes(k) ? vic(r[5]) : idx(r[5])}</a>`).join('')}</section>${foot()}`;
}
function bindRank() { document.querySelectorAll('.tabs:not(.per) button').forEach(b => b.onclick = () => { location.hash = '#/rank?k=' + encodeURIComponent(b.dataset.k); }); }

// ---- Venues
function pageVenues() {
  const cards = Object.entries(D.venues).sort((a, b) => a[0].localeCompare(b[0])).map(([c, v]) => {
    const k = v.kimarite || {};
    const segs = ['逃げ', '差し', 'まくり', 'まくり差し'].map((s, i) => `<i class="seg${i}" style="width:${((k[s] || 0) * 100).toFixed(1)}%"></i>`).join('');
    return `<div class="card"><div class="row sp"><b>${esc(v.name)}</b><span class="mut m">${v.races.toLocaleString()}R</span></div>
      <div class="row sp"><div><div class="mut">1コース1着率</div><div class="big">${pct(v.in1, 1)}</div></div><div style="text-align:right"><div class="mut">万舟率</div><div class="big">${pct(v.manshu, 1)}</div></div></div>
      <div class="bar">${segs}</div><div class="mut">逃げ ${pct(k['逃げ'], 0)}・差し ${pct(k['差し'], 0)}・まくり ${pct(k['まくり'], 0)}・まくり差し ${pct(k['まくり差し'], 0)}</div>
      <div class="mut">3連単中央値 ${v.tri_median ? v.tri_median.toLocaleString() + '円' : '-'}・平均風速 ${v.wind_avg}m</div></div>`;
  }).join('');
  return `<h1>場の特徴</h1><div class="grid">${cards}</div><p class="note">直近3年の全レースから集計しています。</p>${foot()}`;
}

// ---- About / 検証
function pageAbout() {
  const V = D.validation, M = D.meta;
  const tabs = Object.entries(V.kinds).map(([k, v]) => `<section class="card"><h2 class="h">${esc(k)}:予測10分位ごとの実際</h2>
    <div class="scroll"><table><tr><th>分位</th><th>レース数</th><th>予測</th><th>実際</th><th>95%区間</th></tr>
    ${v.deciles.map(d => `<tr><td class="m">${d.q}</td><td class="m">${d.n}</td><td class="m">${pct(d.pred)}</td><td class="m"><b>${pct(d.actual)}</b></td><td class="m">${pct(d.lo)}-${pct(d.hi)}</td></tr>`).join('')}</table></div></section>`).join('');
  return `<h1>検証と注意</h1>
  <section class="card"><h2 class="h">このアプリの考え方</h2><p class="note">BoatInsight は予想サイトではなく、過去データから「どんな形のレースで、どんな決まり手が起きやすいか」を数値にして見せる分析ツールです。的中や利益は保証しません。回収率(儲かるか)は検証していませんし、数値は購入を勧めるものではありません。</p></section>
  <section class="card"><h2 class="h">データと設定</h2><p class="note">対象: 公式の競走成績 ${ymd(M.data_from)}〜${ymd(M.data_to)}(${M.races.toLocaleString()}レース)。指数は、選手×コースの実績を同コースの全体平均に近づける補正(ベイズ補正)で作り、場の違いを補正しています。古い成績の重みは付けていません(検証で差がなかったため)。更新: ${esc(M.generated)}。</p></section>
  <section class="card"><h2 class="h">検証の方法</h2><p class="note">${ymd(M.split)} より前のデータだけで指数を作り、それ以降(${V.races.toLocaleString()}レース)の実際の結果と比べています。進入は枠なりと仮定しているため、実際に進入が変わると外れることがあります。下の表で「予測」と「実際」が近いほど、予測の割合が信頼できます。</p></section>
  ${V.victim ? `<section class="card"><h2 class="h">被りやすさの補正は効くか</h2><p class="note">「まくりが得意な艇」と「まくられやすい1号艇」の組み合わせで、まくりが決まりやすくなるかを検証しました(検証期間・レース単位の対数損失の改善/1000レース。+なら補正が有効)。差し ${V.victim.gain_per_1000['差し']}、まくり ${V.victim.gain_per_1000['まくり']}、まくり差し ${V.victim.gain_per_1000['まくり差し']}。事前の基準(合計が+なら採用)により、<b>${V.victim.adopted ? '採用しています' : '採用していません'}</b>。</p></section>` : ''}
  ${D.forward ? `<section class="card"><h2 class="h">前向き検証(自動更新が毎日記録)</h2><p class="note">毎朝、その日の予測を保存し、翌日以降に実際の結果と照合しています。結果を見てから条件を変えないための記録です。現在 ${D.forward.days}日・${D.forward.races}レース(判定の目安: ${D.forward.need}レース以上)。${D.forward.races ? `被りやすさを掛けたモデルの改善(対数損失/1000レース、+なら有効): 差し ${D.forward.gain_per_1000['差し']}、まくり ${D.forward.gain_per_1000['まくり']}、まくり差し ${D.forward.gain_per_1000['まくり差し']}、合計 ${D.forward.total}。` : 'まだ照合できるレースがありません。'}</p></section>` : ''}
  ${tabs}
  <p class="foot">舟券の購入は20歳以上・自己責任で。のめり込みに不安があるときは、公的な相談窓口に相談してください。</p>${acct()}`;
}
const acct = () => S.user ? `<p class="foot">ログイン中: ${esc(S.user.id)}${S.user.exp ? '(〜' + esc(S.user.exp) + ')' : ''}・端末 ${S.user.dev.n}/${S.user.dev.max} <a href="#" id="lo" style="text-decoration:underline">ログアウト</a></p>` : '';
const foot = () => '<p class="foot">指数は過去データの統計です。予想の的中や利益を保証するものではありません。購入は20歳以上・自己責任で。</p>' + acct();

// ---- ルーター
function route() {
  const h = location.hash.replace(/^#\/?/, '');
  const [path, qs] = h.split('?');
  const q = new URLSearchParams(qs || '');
  const [p, a, b] = path.split('/');
  let html = '', bind = null;
  try {
    if (!p) html = pageHome();
    else if (p === 'races') { html = pageRaces(q); bind = bindRaces; }
    else if (p === 'race') { html = pageRace(a, b); bind = bindRace; }
    else if (p === 'racers') { html = pageRacers(q); bind = bindRacers; }
    else if (p === 'racer') html = pageRacer(a);
    else if (p === 'rank') { html = pageRank(q); bind = bindRank; }
    else if (p === 'venues') html = pageVenues();
    else if (p === 'about') html = pageAbout();
    else html = '<p class="pad">ページが見つかりません。</p>';
  } catch (e) { html = `<p class="pad">表示エラー: ${esc(e.message)}</p>`; console.error(e); }
  $('#app').innerHTML = html;
  if (bind) bind();
  document.querySelectorAll('.per button').forEach(b => b.onclick = () => { PER = b.dataset.p; route(); });
  document.querySelectorAll('#nav a').forEach(x => x.classList.toggle('on', x.dataset.k === (['race'].includes(p) ? 'races' : ['racer'].includes(p) ? 'racers' : p || '')));
  window.scrollTo(0, 0);
}
function zoomInit() {
  let z = 1; try { z = parseFloat(localStorage.getItem('bi_z')) || 1; } catch (e) {}
  const set = v => { z = Math.min(1.5, Math.max(0.85, v)); document.documentElement.style.setProperty('--z', z); try { localStorage.setItem('bi_z', z); } catch (e) {} };
  set(z);
  $('#zm').onclick = () => set(z - 0.1); $('#zp').onclick = () => set(z + 0.1);
}
let started = false;
async function boot() {
  document.body.classList.remove('login');
  try { await load(); } catch (e) {
    if (API_URL && !S.user) return;   // 認証エラーでログイン画面に戻ったとき
    $('#app').innerHTML = `<p class="pad">データを読み込めません。${esc(e.message)}。${API_URL ? '時間をおいて再読み込みしてください。' : 'リポジトリの data フォルダに7つのJSON(meta・today・validation・rankings・venues・league・racers)があるか確認してください。'}</p>`;
    return;
  }
  $('#stamp').textContent = `データ ${ymd(D.meta.data_to)}まで`;
  if (!started) { started = true; window.addEventListener('hashchange', () => { if (D.today && !document.body.classList.contains('login')) route(); }); }
  route();
  loadLive();
}
setInterval(() => { if (!document.hidden && !document.body.classList.contains('login')) loadLive(); }, 60000);
$('#lgo').onclick = async () => {
  const id = $('#lid').value.trim(), pw = $('#lpw').value;
  if (!id || !pw) { $('#lmsg').textContent = 'IDとパスワードを入力してください。'; return; }
  $('#lmsg').textContent = '確認中…';
  const j = await api('login', null, { id, pw, dev: DEV, dn: devName() });
  if (!j) { $('#lmsg').textContent = 'サーバーに接続できません。通信を確認してください。'; return; }
  if (j.err) { $('#lmsg').textContent = j.err; return; }   // 端末数オーバーのメッセージもここに出る
  TOK = j.token; LS('bi_tok', TOK); $('#lpw').value = ''; $('#lmsg').textContent = '';
  if (await loadUser()) await boot();
};
$('#lpw').addEventListener('keydown', e => { if (e.key === 'Enter') $('#lgo').click(); });
document.addEventListener('click', e => { if (e.target && e.target.id === 'lo') { e.preventDefault(); logout('ログアウトしました。'); } });
(async () => {
  zoomInit();
  if (API_URL && TOK) await loadUser();   // 保存済みトークンの確認(端末の解除・停止・期限切れもここで弾かれる)
  if (API_URL && !S.user) { showLogin(); return; }
  await boot();                           // API が空なら、ログインなしでそのまま動く
})();
