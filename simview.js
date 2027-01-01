// 1マーク展開シミュレーションの表示(カメラ追跡つき)と、展示後の入力欄。SIM(sim.js) が先に読み込まれていること
const SIMVIEW = (() => {
  const NAMES = ['逃げ', '差し', 'まくり', 'まくり差し', 'その他'], PC = ['#22D3EE', '#F5B942', '#34D399', '#C084FC', '#64748B'];
  const COL = { 1: ['#F3F4F6', '#111'], 2: ['#202020', '#fff'], 3: ['#DC2626', '#fff'], 4: ['#2563EB', '#fff'], 5: ['#FACC15', '#111'], 6: ['#22C55E', '#052e12'] };
  const DIRS = ['北', '北東', '東', '南東', '南', '南西', '西', '北西'];
  function draw(g, w, h, run, cam, sparks, T) {
    const S = cam.s, X = x => (x - cam.x) * S + w / 2, Y = y => (y - cam.y) * S + h / 2;
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0A2E49'); gr.addColorStop(1, '#0F5176'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.lineWidth = 1; g.strokeStyle = 'rgba(255,255,255,.09)';                                  // 水面の波(世界に固定。カメラが動くと流れて見える)
    for (let gx = Math.floor((cam.x - w / 2 / S) / 8) * 8; gx < cam.x + w / 2 / S; gx += 8) for (let gy = Math.floor((cam.y - h / 2 / S) / 6) * 6; gy < cam.y + h / 2 / S; gy += 6) {
      const o = Math.abs(Math.sin(gx * 12.9 + gy * 78.2) * 43758.5) % 1, px = X(gx + o * 5), py = Y(gy + o * 4); g.beginPath(); g.moveTo(px, py); g.quadraticCurveTo(px + 6, py - 2.5, px + 13, py); g.stroke();
    }
    const xs = SIM.XS;                                                                          // スタートライン
    if (X(xs) > -20 && X(xs) < w + 20) { g.setLineDash([8, 6]); g.strokeStyle = '#F5B942'; g.lineWidth = 2; g.beginPath(); g.moveTo(X(xs), 0); g.lineTo(X(xs), h); g.stroke(); g.setLineDash([]); g.fillStyle = '#F5B942'; g.font = '12px sans-serif'; g.fillText('スタートライン', X(xs) + 6, 16); }
    const bx = X(0), by = Y(0), gl = g.createRadialGradient(bx, by, 2, bx, by, 34); gl.addColorStop(0, 'rgba(251,146,60,.55)'); gl.addColorStop(1, 'rgba(251,146,60,0)'); g.fillStyle = gl; g.fillRect(bx - 40, by - 40, 80, 80);   // 1マーク
    g.fillStyle = '#FB923C'; g.beginPath(); g.arc(bx, by, 7, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); g.fillStyle = '#fff'; g.font = 'bold 12px sans-serif'; g.fillText('1マーク', bx + 11, by + 4);
    if (!run) return;
    for (const b of run.boats) {                                                                 // 航跡(泡)
      b.trail.forEach((p, i) => { const a = i / b.trail.length; g.fillStyle = `rgba(210,240,255,${0.28 * a})`; g.beginPath(); g.arc(X(p[0]), Y(p[1]), 1.5 + 3.5 * a, 0, 7); g.fill(); });
    }
    const order = run.boats.slice().sort((p, q) => p.x - q.x);
    for (const b of order) {
      const k = S, L = 6.4 * S;
      g.save(); g.translate(X(b.x), Y(b.y)); g.rotate(b.th);
      if (b.wake > 0.2) { g.strokeStyle = `rgba(150,215,255,${0.35 + 0.4 * b.wake})`; g.lineWidth = 2; g.beginPath(); g.ellipse(0, 0, L * 0.9, L * 0.55, 0, 0, 7); g.stroke(); }   // 引き波の影響
      const vl = 4 + 10 * (b.v / 21); g.strokeStyle = 'rgba(235,248,255,.55)'; g.lineWidth = 2; g.beginPath(); g.moveTo(-L * 0.45, 0); g.lineTo(-L * 0.45 - vl * k, -vl * 0.38 * k); g.moveTo(-L * 0.45, 0); g.lineTo(-L * 0.45 - vl * k, vl * 0.38 * k); g.stroke();   // 波のV字
      const [c, t] = COL[b.c]; g.fillStyle = '#E8EDF5'; g.strokeStyle = '#1B2433'; g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(L * 0.55, 0); g.quadraticCurveTo(L * 0.3, -L * 0.2, -L * 0.45, -L * 0.2); g.lineTo(-L * 0.5, -L * 0.15); g.lineTo(-L * 0.5, L * 0.15); g.lineTo(-L * 0.45, L * 0.2); g.quadraticCurveTo(L * 0.3, L * 0.2, L * 0.55, 0); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = c; g.beginPath(); g.arc(-L * 0.05, 0, L * 0.17, 0, 7); g.fill(); g.stroke();
      g.restore();
      g.fillStyle = c; g.strokeStyle = '#0B0F17'; g.lineWidth = 2; g.beginPath(); g.arc(X(b.x), Y(b.y) - L * 0.55, 9, 0, 7); g.fill(); g.stroke(); g.fillStyle = t; g.font = 'bold 11px sans-serif'; g.textAlign = 'center'; g.fillText(b.c, X(b.x), Y(b.y) - L * 0.55 + 4); g.textAlign = 'left';
    }
    sparks.forEach(s => { g.strokeStyle = `rgba(255,95,60,${s[2]})`; g.lineWidth = 2.5; g.beginPath(); g.arc(X(s[0]), Y(s[1]), 8 + 26 * (1 - s[2]), 0, 7); g.stroke(); });
    if (T < 2.4) for (const b of run.boats) { const a = Math.min(1, (2.4 - T) / 1.2); g.fillStyle = `rgba(245,185,66,${a})`; g.font = 'bold 12px sans-serif'; g.fillText('ST ' + (b.st < 1 ? '.' + String(Math.round(b.st * 100)).padStart(2, '0') : b.st.toFixed(2)), X(b.x) - 58, Y(b.y) + 4); }
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(8, 8, 96, 24); g.fillStyle = '#fff'; g.font = '13px sans-serif'; g.fillText('経過 ' + Math.max(0, T).toFixed(1) + ' 秒', 14, 25);
  }
  const CSS = `.sv{margin:6px 0}.sv canvas{width:100%;display:block;border-radius:10px;background:#0A2E49}.sv .bar{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:8px 0;height:auto;overflow:visible;flex:none;background:transparent;border-radius:0}.sv .bar select{width:auto}
.sv button,.sv select,.sv input{font:inherit;padding:8px 10px;border-radius:9px;border:1px solid var(--line,#222C3F);background:var(--card,#121826);color:var(--tx,#E6EAF2);min-height:38px}.sv button{cursor:pointer}.sv button.p{background:var(--acc,#22D3EE);color:#04222B;border-color:transparent;font-weight:800}
.sv .res{font-weight:800;min-height:1.4em;margin:2px 0}.sv .mut{color:var(--mut,#9AA4B8);font-size:.82rem}.sv .pb{display:flex;height:11px;border-radius:6px;overflow:hidden;margin:4px 0}.sv .pb i{display:block}
.sv details{border:1px solid var(--line,#222C3F);border-radius:10px;padding:8px 10px;margin:8px 0}.sv summary{cursor:pointer;font-weight:700}.sv .g{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin:8px 0}.sv .g label{display:flex;flex-direction:column;font-size:.78rem;color:var(--mut,#9AA4B8);gap:3px}.sv .g input,.sv .g select{width:100%;box-sizing:border-box}
.sv table{border-collapse:collapse;width:100%;font-size:.86rem}.sv td,.sv th{padding:4px 5px;border-bottom:1px solid var(--line,#222C3F);text-align:right}.sv th:first-child,.sv td:first-child{text-align:left}`;
  // カメラ: 進んでいる順の上位3艇と、攻める艇が画面に収まるように追う(必要なら引く)
  function aim(cam, run) {
    const T = run.T(), left = b => b.path.arc1 - b.i;                 // 小さいほど先行
    const front = run.boats.slice().sort((a, b) => left(a) - left(b)).slice(0, 3);
    const atk = run.boats[(run.sc.k === 0 || run.sc.k === 4 ? 1 : run.sc.j) - 1];
    if (!front.includes(atk)) front.push(atk);
    const xs = front.map(b => b.x), ys = front.map(b => b.y), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const early = T < 1.2, tx = early ? -58 : (x0 + x1) / 2 + 3, ty = early ? 21 : (y0 + y1) / 2;
    const ts = early ? 6.2 : Math.max(3.8, Math.min(7.2, 800 / (x1 - x0 + 30), 440 / (y1 - y0 + 18)));
    cam.x += (tx - cam.x) * 0.08; cam.y += (ty - cam.y) * 0.08; cam.s += (ts - cam.s) * (ts < cam.s ? 0.08 : 0.03);
  }

  function mount(root, race0, venue, W, onEx, auto) {
    if (!document.getElementById('svcss')) { const st = document.createElement('style'); st.id = 'svcss'; st.textContent = CSS; document.head.appendChild(st); }
    let race = race0, ratio = [1, 1, 1, 1, 1], wx = null, seed = 7, rng = SIM.mulberry(seed), sc = null, run = null, last = 0, sparks = [], alive = true, playing = false, cam = { x: -60, y: 20, s: 6.2 };
    const bars = P => `<div class="pb">${P.map((p, i) => `<i style="width:${p * 100}%;background:${PC[i]}"></i>`).join('')}</div><div class="mut">${P.map((p, i) => NAMES[i] + ' ' + Math.round(p * 100) + '%').join(' ・ ')}</div>`;
    root.innerHTML = `<div class="sv"><canvas width="800" height="440"></canvas>
      <div class="res"></div><div class="mut sc"></div>
      <div class="bar"><button class="p b1">▶ もう一度</button><button class="b2">🎲 新しい展開</button><select class="sp"><option value="0.5">ゆっくり</option><option value="1" selected>ふつう</option></select></div>
      <div class="pm"></div>
      <details><summary>展示後に更新(風・波・展示タイム)</summary>
        <div class="g"><label>風向き<span class="wdl mut">M-SNIPERの取得後に表示</span></label><label>風速(m)<input class="ww" type="number" min="0" max="15" step="1" value="2"></label><label>波高(cm)<input class="wv" type="number" min="0" max="20" step="1" value="2"></label></div>
        <div class="g">${[1, 2, 3, 4, 5, 6].map(i => `<label>${i}号艇 展示<input class="tn" type="number" step="0.01" min="6" max="8" placeholder="6.78"></label>`).join('')}</div>
        <div class="bar"><button class="p b4">この条件で更新</button><button class="b5">朝の状態に戻す</button></div>
        <p class="mut">風速・波高は、3年分の結果で「その会場の普段」との差が展開に効いた分(逃げが減り、まくりが増えるなど)を反映します。風向きは表示だけで、予想には使いません(展示時点の風向きは、レース時とずれやすく、検証で予想がよくならなかったため)。展示タイムは、6艇ぶん入力すると、速い艇ほど攻める展開が選ばれやすくなります。6艇ぶんの展示タイムを入れると、ページ下の「着順予想」も展示後の値に変わります。M-SNIPER が展示データを取得していれば自動で入ります。ないときは、公式の直前情報を見て入力してください。</p></details>
      <b>200回まわした分布</b> <button class="b3">計算する</button><table class="mt"></table>
      <p class="mut">データの確率から展開を選び、その動きを物理風に動かした模式図です。実際の航跡ではなく、予想や的中の保証でもありません。</p></div>`;
    const $ = s => root.querySelector(s), cv = $('canvas'), g = cv.getContext('2d');
    const Pnow = () => race0.P.map((p, i) => p * ratio[i]).map((p, _, a) => p / a.reduce((s, x) => s + x, 0));
    const show = () => { $('.pm').innerHTML = '<b>データから出した展開の確率</b>' + (wx ? '<div class="mut">朝の状態</div>' + bars(race0.P) + '<div class="mut">展示後</div>' : '') + bars(Pnow()); };
    const start = (nw, play = true) => {
      playing = play; $('.b1').textContent = play ? '▶ もう一度' : '▶ スタート';
      if (nw || !sc) sc = (!window.BI_RAND && SIM.pred(race0, ratio)) || SIM.scenario(race0, rng, null, ratio);
      if (nw) seed++;
      run = SIM.run(race0, sc, SIM.mulberry(seed * 7919), wx); sparks = []; last = 0; $('.res').textContent = '';
      const f3 = t => '.' + String(Math.round(t * 100)).padStart(2, '0');
      $('.sc').innerHTML = '今回のスタート(スリット): ' + sc.sts.map((t, i) => (i + 1) + '号艇 ' + f3(t)).join(' ・ ') + '<br>' + (sc.pred ? '着順予想どおりの展開' : 'このスリットから選ばれた展開') + ': ' + (sc.k === 0 ? '1号艇の逃げ' : sc.k === 4 ? 'その他(抜き・恵まれ)' : sc.j + '号艇の' + NAMES[sc.k]) + '<br>各艇の動き: ' + [1, 2, 3, 4, 5, 6].map(c => c + '号艇 ' + ({ N: '通常', T: '旋回', D: '落として回る' }[(run.boats.state || {})[c]] || '通常')).join(' ・ ');
      cam = { x: -62, y: 21, s: 6.2 };
      if (!play) $('.sc').textContent = '「▶ スタート」を押すと始まります。';
    };
    function loop(t) {
      if (!alive || !root.isConnected) return; const sp = +$('.sp').value;
      if (playing && run && !run.done()) {
        const dt = Math.min(0.05, (t - last) / 1000 || 0) * sp; last = t; const n = Math.max(1, Math.ceil(dt / (1 / 60))); for (let i = 0; i < n; i++) run.tick(dt / n);
        if (run.done()) { const r = run.res(); $('.res').textContent = r.win + '号艇が先頭(' + r.lab + (r.ok ? '' : '・選ばれた展開とは別の動き') + ')  順位 ' + r.order.join('-'); }
      } else last = t;
      if (run && playing) {                                                                       // カメラ: 先頭の艇を追う(動きはなめらかに)
        aim(cam, run);
        run.boats.forEach(b => { b.trail.push([b.x, b.y]); if (b.trail.length > 40) b.trail.shift(); if (b.hit > 0.3) sparks.push([b.x, b.y, 1]); });
        sparks = sparks.filter(s => (s[2] -= 0.04) > 0);
      }
      draw(g, 800, 440, run, cam, sparks, run ? run.T() : 0); requestAnimationFrame(loop);
    }
    $('.b1').onclick = () => start(false); $('.b2').onclick = () => { window.BI_RAND = true; start(true); window.BI_RAND = false; };
    const apply = play => {
      const tn = [...root.querySelectorAll('.tn')].map(e => parseFloat(e.value)), ok = tn.every(v => v > 0);
      wx = { v: String(venue), dir: '', wind: +$('.ww').value || 0, wave: +$('.wv').value || 0 };
      const Pa = SIM.adjust(race0, wx, ok ? tn : null, W); ratio = Pa.map((p, i) => p / Math.max(race0.P[i], 1e-6)); show(); start(true, play);
      if (onEx) onEx(tn.length === 6 && ok ? { tn, wind: wx.wind, wave: wx.wave } : false, ratio);   // 着順予想・展開予測の更新
    };
    // M-SNIPER の展示データを入力欄に入れて反映する(再生はしない)
    const fill = a => {
      if (!a) return;
      $('.wdl').textContent = a.wlabel || '不明';
      $('.ww').value = a.wind; $('.wv').value = a.wave;
      root.querySelectorAll('.tn').forEach((e, i) => { e.value = a.tn[i].toFixed(2); });
      apply(false);
    };
    $('.b4').onclick = () => apply(true);
    $('.b5').onclick = () => { wx = null; ratio = [1, 1, 1, 1, 1]; show(); start(true); if (onEx) onEx(null, null); };
    $('.b3').onclick = () => { $('.b3').textContent = '計算中…'; setTimeout(() => { const c = SIM.many(race0, 200, 11, wx, ratio), P = Pnow(), s4 = P.slice(0, 4).reduce((a, b) => a + b, 0);
      $('.mt').innerHTML = '<tr><th></th>' + NAMES.slice(0, 4).map(n => '<th>' + n + '</th>').join('') + '</tr><tr><td>データ(4種で合計100%)</td>' + P.slice(0, 4).map(p => '<td>' + Math.round(p / s4 * 100) + '%</td>').join('') + '</tr><tr><td>スリット(ST)を反映した展開</td>' + NAMES.slice(0, 4).map(n => '<td>' + Math.round(c['狙い'][n] / 2 * 100 / Math.max(1, (200 - c['狙い']['その他']) / 2)) + '%</td>').join('') + '</tr><tr><td>動かした結果</td>' + NAMES.slice(0, 4).map(n => '<td>' + Math.round(c[n] / 2) + '%</td>').join('') + '</tr><tr><td>接触があった回</td><td colspan="4">' + Math.round(c.hit * 100) + '%</td></tr>';
      $('.b3').textContent = 'もう一度計算'; }, 30); };
    show(); start(true, false); fill(auto); requestAnimationFrame(loop);
    return { stop() { alive = false; }, fill };
  }
  return { draw, mount };
})();
if (typeof module !== 'undefined') module.exports = SIMVIEW;
