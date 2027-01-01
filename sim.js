// 1マーク展開シミュレーション v3。スタートのST(スリット)から展開を決め、その展開の軌跡を物理風に動かす。単位=m・秒。マーク=(0,0)
const STM = {"c":[{"lead1":-0.1198,"mz":0.1188},{"d1":-0.0805,"dn":0.1478,"dmin":-0.0965,"mz":0.1358},{"d1":0.013,"dn":-0.0806,"dmin":-0.2065,"mz":0.1864},{"d1":-0.0613,"dn":-0.05,"mz":0.1261}],"mu":[{"lead1":-0.895,"mz":0.025},{"d1":1.39,"dn":0.59,"dmin":3.678,"mz":-0.023},{"d1":1.39,"dn":0.59,"dmin":3.678,"mz":-0.023},{"d1":1.39,"dn":0.59,"dmin":3.678,"mz":-0.023}],"sd":0.0583,"off":[-0.0066,0.0015,-0.0037,-0.0019,0.001,0.0103]};
const RP = {"CS":{"Tw":1.5,"Tm":0.0,"Tsl":1.0,"Dsl":0.92,"Txb":30,"t2":0.07,"t3":0.03,"s":0.03,"nbT":1.8,"nbD":0.8,"big":0.15,"ks":0.5,"ssl":0.03,"sq0":0.08,"sq1":0.10,"sqr":2.0,"sqp":0.07,"rk":0.35,"rmin":3.4,"rgap":3.0,"alT":1.45},"nige1":{"r0":4.6,"r1":4.4,"pre":0.3,"m":1.03,"sl":1},"sashi1":{"r0":9.932,"r1":11.955,"pre":0.3,"m":0.995,"sl":0.63,"xb":40,"dx":3},"sashiJ":{"r0":4.713,"r1":3.416,"pre":-0.148,"m":1.213,"dx":-6,"xb":5,"dxj":-1,"r0j":1.654,"r1j":0,"mj":0.011,"xbj":2.948},"makuriJ":{"r0":10.809,"r1":10.286,"pre":0,"m":1.241,"sl":1.061,"xb":16.149,"dx":3.265,"r0j":0.508,"r1j":-0.061,"mj":0.01,"xbj":-4,"dxj":0.022},"makuri1":{"r0":5.189,"r1":3.518,"pre":0.1,"m":0.844,"sl":0.4,"dx":-3.517},"mzK":{"r0":15,"r1":14.964,"pre":0.45,"m":1.266,"sl":1,"xb":18.724,"dx":3.666,"dxj":0,"r0j":2,"r1j":0,"mj":0.08,"xbj":0},"mz1":{"r0":9.592,"r1":8.14,"pre":0.3,"m":0.98,"sl":0.505,"xb":23.858,"dx":3},"mzJ":{"r0":3.455,"r1":3.3,"pre":-0.155,"m":1.156,"dx":-5.211,"xb":5,"dxj":-0.661,"r0j":0,"r1j":0,"mj":0,"xbj":0},"rs1":{"in":14.275,"out":21.198,"gap":3.665,"dx":0,"sl":0.669},"rs2":{"in":7.836,"out":20,"gap":3.176,"dx":-6,"sl":0.602},"rs3":{"in":15.424,"out":21.24,"gap":3.584,"dx":-4.321,"sl":0.607}};
const CAL = { lam: 1, bias: [0.139, -0.059, -0.327, -0.073, 0, 0] };   // 3年分の実際の結果に合わせた補正(lam=STとモーターの効きの倍率、bias=決まり手ごとの偏り)
const SIM = (() => {
  const DXT = 1.2, VMAX = 21, XS = -55, RB = 1.35, LANE = 6.5, laneY = c => 5 + (c - 1) * LANE;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), sm = u => u * u * (3 - 2 * u), ramp = x => clamp((x + 30) / 25, 0, 1);
  const gauss = r => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.2831853 * r());
  function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function mkPath(y0, r0, r1, pre, xbOff) {                      // レーン → なめらかに円弧(半径は r0 から r1 へ変化)→ バックストレッチ
    const a0 = -pre, ax = r0 * Math.sin(a0), ay = r0 * Math.cos(a0), P = [], R = [];
    const xb = Math.max(XS - 4, Math.min(ax - xbOff, -30, ax - Math.abs(ay - y0) / 0.30));   // 横へ動く角度の上限(スタートラインより手前では動かない)
    for (let x = XS - 40; x < xb; x += 0.5) { P.push([x, y0]); R.push(99); }
    const nb = Math.ceil((ax - xb) / 0.5);
    for (let i = 0; i <= nb; i++) { const u = i / nb; P.push([xb + (ax - xb) * u, y0 + (ay - y0) * sm(u)]); R.push(99); }
    const arc0 = P.length - 1; let th = a0;
    while (th < Math.PI) { const rr = r0 + (r1 - r0) * sm(clamp((th - a0) / (Math.PI - a0), 0, 1)); P.push([rr * Math.sin(th), rr * Math.cos(th)]); R.push(rr); th += 0.5 / rr; }
    const arc1 = P.length - 1; for (let i = 1; i <= 260; i++) { P.push([-0.5 * i, -r1]); R.push(99); }
    return { P, R, arc0, arc1 };
  }
  // F持ち(b[6]=今期のF本数)の STの遅れ(秒)。同じ選手・同じコースのF無しのときとの差を3年分で測った値(行=1本・2本以上、列=進入コース)
  const FLATE = [[0.013, 0.014, 0.014, 0.019, 0.019, 0.019], [0.031, 0.039, 0.039, 0.065, 0.065, 0.065]];
  const flate = (i, f) => f > 0 ? FLATE[Math.min(f, 2) - 1][i] : 0;
  function sampleST(race, rng) { return race.b.map((b, i) => clamp(b[2] + STM.off[i] + flate(i, b[6]) + gauss(rng) * STM.sd, 0.0, 0.3)); }
  function weights(race, sts, ratio) {                            // 実際のSTの差・モーターから、各艇・各決まり手の確率(3年分のデータから出した係数)
    const out = [], B = race.b, mzOf = i => clamp((B[i][4] - 33) / 12, -2, 2);
    { const c = STM.c[0], m = STM.mu[0], lead1 = (sts[0] - (sts[1] + sts[2] + sts[3]) / 3) * 100;
      out.push({ k: 0, j: 1, w: (B[0][3][0] || 0.02) * Math.exp(CAL.lam * (c.lead1 * (lead1 - m.lead1) + c.mz * (mzOf(0) - m.mz))) * ratio[0] }); }
    for (let j = 2; j <= 6; j++) for (let k = 1; k <= 3; k++) {
      if (k === 3 && j === 2) continue;
      const p = B[j - 1][3][k] || 0.0005, c = STM.c[k], m = STM.mu[k], d1 = (sts[j - 1] - sts[0]) * 100, dn = (sts[j - 1] - sts[j - 2]) * 100, dmin = (sts[j - 1] - Math.min(...sts.slice(0, j - 1))) * 100;
      out.push({ k, j, w: p * Math.exp(CAL.lam * (c.d1 * (d1 - m.d1) + c.dn * (dn - m.dn) + (c.dmin || 0) * (dmin - (m.dmin || 0)) + c.mz * (mzOf(j - 1) - m.mz))) * ratio[k] });
    }
    out.push({ k: 4, j: 1, w: race.P[4] * ratio[4] });
    return out;
  }
  // 補正: 「全員が進入コースごとの平均STどおり」の中立なスリットで、展開の選ばれ方がデータの確率(×展示後の補正)に一致するよう係数をそろえる。
  // これで、実際のスリット(各選手の平均ST)の違いだけが、確率を動かす。
  const CMEAN = [0.16, 0.16, 0.16, 0.16, 0.16, 0.16];
  const MR = [[1,0,0,0],[0,1,0,0],[0,0,1,0],[0,0,0.004,0.996],[1,0,0,0]];                       // 動かしたときに、選ばれた展開(行)が実際にどの決まり手になるか(列=逃げ・差し・まくり・まくり差し)
  function calib(race, ratio) {
    const key = JSON.stringify(ratio || 0) + CAL.lam; if (race._cal && race._cal.key === key) return race._cal.v;
    const neu = { P: race.P, b: race.b.map((b, i) => [b[0], b[1], 0.16, b[3], b[4]]) }, rng = mulberry(12345), f = [0, 0, 0, 0, 0], one = [1, 1, 1, 1, 1], N = 400;
    for (let n = 0; n < N; n++) { const ws = weights(neu, sampleST(neu, rng), one), t = ws.reduce((a, x) => a + x.w, 0); ws.forEach(x => { f[x.k] += x.w / t / N; }); }
    const T = race.P.map((p, i) => p * (ratio ? ratio[i] : 1)), t4 = T.slice(0, 4).reduce((a, b) => a + b, 0), v = T.map((t, i) => (t / T.reduce((a, b) => a + b, 0)) / Math.max(f[i], 1e-6));
    for (let it = 0; it < 8; it++) {                    // 動かした結果(逃げ・差し・まくり・まくり差し)が、目標の確率と一致するよう、選ばれ方を微調整
      const s5 = f.map((x, i) => x * v[i]), o = [0, 0, 0, 0]; s5.forEach((x, k) => MR[k].forEach((m, l) => { o[l] += x * m; }));
      const os = o.reduce((a, b) => a + b, 0); for (let k = 0; k < 4; k++) v[k] *= Math.pow((T[k] / t4) / Math.max(o[k] / os, 1e-6), 0.8);
    }
    race._cal = { key, v }; return v;
  }
  function calib2(race, ratio) { return calib(race, ratio).map((v, k) => v * Math.exp(CAL.bias[k])); }
  function scenario(race, rng, force, ratio) {
    const sts = sampleST(race, rng), ws = weights(race, sts, calib2(race, ratio));
    let c = force != null ? ws.filter(x => x.k === force) : ws; if (!c.length) c = ws;
    const t = rng() * c.reduce((a, b) => a + b.w, 0); let q = 0, pick = c[c.length - 1];
    for (const x of c) { q += x.w; if (t <= q) { pick = x; break; } }
    return { k: pick.k, j: pick.j, sts };
  }
  function setup(race, sc, rng) {
    const { k, j, sts } = sc, boats = race.b.map((b, i) => ({ c: b[0], name: b[1], st: sts[i], m: 0.99 + clamp((b[4] - 33) / 12, -2, 2) * 0.004, sl: 1, dx: 0, pre: 0.2, r0: 0, r1: 0, xb: 14 }));
    const B = c => boats[c - 1], set = (c, o) => Object.assign(B(c), o);
    // 攻める艇は、外の艇ほど dxj(位置)・r0j(入りの半径)・mj(足)・xbj(横へ動き始める距離)だけ変える
    const atk = (c, o, from) => { const d = Math.max(0, c - from); set(c, Object.assign({}, o, { dx: (o.dx || 0) + (o.dxj || 0) * d, r0: o.r0 + (o.r0j || 0) * d, m: o.m + (o.mj || 0) * d, xb: (o.xb || 14) + (o.xbj || 0) * d, r1: o.r1 + (o.r1j || 0) * d })); };
    // ほかの艇: 攻める艇より内側は in から、外側は out から gap ずつ
    const rest = (skip, rs, j) => { let ri = rs.in, ro = rs.out; boats.forEach(b => { if (skip.includes(b.c)) return; if (b.c < j) { b.r0 = b.r1 = ri; ri += rs.gap; if (rs.dx) b.dx = rs.dx; if (rs.sl) b.sl = rs.sl; } else { b.r0 = b.r1 = ro; ro += rs.gap; } }); };
    // ほかの艇の動き: スリットの出幅と、内側の隣の艇の動き(旋回=T/落として回る=D)から決める。攻める艇の動きは、場面(k,j)で決まる。
    const casc = (skip, forced, j, rs) => {
      const C = RP.CS, sg = x => 1 / (1 + Math.exp(-x)), st = Object.assign({}, forced);
      const lead = c => Math.min(...sts.slice(0, c - 1)) - sts[c - 1], sk = race.sk || {};
      for (let c = 2; c <= 6; c++) {
        if (st[c]) continue;
        const L = lead(c); let z = (L - (c === 2 ? C.t2 : C.t3)) / C.s + C.ks * ((sk.turn || [])[c - 1] || 0);
        if (c >= 3) z += st[c - 1] === 'T' ? -C.nbT * (L < C.big ? 1 : 0.3) : C.nbD;
        if (j && c < j && k >= 2) z = -9;                      // 捲りで外から攻められる内側の艇は、押さえられて落とす側
        st[c] = rng() < sg(z) ? 'T' : 'D';
      }
      // 半径は、これまでどおり「内側から順に間隔をとる」。旋回する艇は外へ大きく、落とす艇はそのまま。速さも状態で変える
      let ri = rs.in, ro = rs.out;
      boats.forEach(b => {
        if (skip.includes(b.c)) return;
        const c = b.c, T = st[c] === 'T', inside = c < j, gap = rs.gap + (T ? C.Tw : 0);
        if (inside) { b.r0 = b.r1 = ri; ri += gap; if (rs.dx) b.dx = rs.dx; } else { b.r0 = b.r1 = ro; ro += gap; }
        const sl0 = (inside && rs.sl) ? rs.sl : 1;
        b.sl = T ? sl0 * C.Tsl + C.ssl * ((sk.turn || [])[c - 1] || 0) : sl0 * C.Dsl + C.ssl * ((sk.drop || [])[c - 1] || 0);
        b.m += T ? C.Tm : 0; b.xb = T ? C.Txb : 14;
      });
      boats.state = st; boats.forEach(b => { b.md = st[b.c]; });
    };
    if (k === 0 || k === 4) { set(1, Object.assign({}, RP.nige1, k === 4 ? { sl: 0.8 } : {})); casc([1], { 1: 'N' }, 0, { in: 8.4, out: 8.4, gap: 3.8 }); }
    if (k === 1) { set(1, RP.sashi1); atk(j, RP.sashiJ, 2); casc([1, j], { 1: 'N', [j]: 'D' }, j, RP.rs1); }          // 差し: 1号艇が外へ流れ、後ろから内側へ差し込む
    if (k === 2) { atk(j, RP.makuriJ, 2); set(1, RP.makuri1); casc([1, j], { 1: 'N', [j]: 'T' }, j, RP.rs2); }        // まくり: 外から全速で回り込み、内側の艇を押さえて前へ出る
    if (k === 3) { const kk = j - 1; atk(kk, RP.mzK, 2); set(1, RP.mz1); atk(j, RP.mzJ, 3); casc([1, kk, j], { 1: 'N', [kk]: 'T', [j]: 'D' }, j, RP.rs3); }   // まくり差し: 1つ内側の艇がまくり、その内側の隙間へ差し込む
    { // 巧さ: 捲りが上手い選手は旋回しても速度が落ちにくく、差しが上手い選手はロスなく落として差し込む(z=選手の得意度。平均0)
      const sk = race.sk || {}, cz = v => Math.max(-1.5, Math.min(1.5, v || 0)), tz = c => cz((sk.turn || [])[c - 1]), dz = c => cz((sk.drop || [])[c - 1]), ss = RP.CS.ssl;
      if (k === 2) boats[j - 1].sl += ss * tz(j);
      if (k === 1) boats[j - 1].sl += ss * dz(j);
      if (k === 3) { boats[j - 2].sl += ss * tz(j - 1); boats[j - 1].sl += ss * dz(j); }
    }
    { // 絞る動き: 内側の艇より約1艇身以上出た旋回の艇は、内側へ絞り込む。内側の艇は押さえられて速度が落ちる
      const C = RP.CS, st = boats.state || {}, clamp01 = v => Math.max(0, Math.min(1, v));
      for (let c = 2; c <= 6; c++) {
        if (st[c] !== 'T') continue;
        const g = clamp01((Math.min(...sts.slice(0, c - 1)) - sts[c - 1] - C.sq0) / C.sq1); if (g <= 0) continue;
        boats[c - 1].r0 = Math.max(C.rmin, boats[c - 1].r0 - C.sqr * g); boats[c - 1].r1 = Math.max(C.rmin, boats[c - 1].r1 - C.sqr * g * 0.7);
        for (let q = 0; q < c - 1; q++) boats[q].sl = Math.max(0.5, boats[q].sl * (1 - C.sqp * g));
      }
    }
    { // 選手ごとの旋回半径: 得意な選手ほど、同じ速さで小さく(締めて)回れる。1号艇は逃げの得意度、旋回する艇は捲り、落とす艇は差しの得意度
      const C = RP.CS, sk = race.sk || {}, cz = v => Math.max(-1.5, Math.min(1.5, v || 0)), st = boats.state || {};
      boats.forEach(b => { const c = b.c, z = c === 1 ? cz((sk.nige || [])[0]) : st[c] === 'T' ? cz((sk.turn || [])[c - 1]) : cz((sk.drop || [])[c - 1]);
        if (!(b.r0 > 0)) return; b.r0 = Math.max(C.rmin, b.r0 - C.rk * z); b.r1 = Math.max(C.rmin, b.r1 - C.rk * z * 0.7); });
    }
    if (k === 2 || k === 3) { // 捲り・捲り差し: 攻める艇が一番外側。差し込む艇は、あいた内側の線を通る
      const g = RP.CS.rgap, att = boats[(k === 2 ? j : j - 1) - 1];
      let r = (k === 3 ? 6.8 : 5.6) - 2.8;
      for (let c = 1; c < att.c; c++) { const q = boats[c - 1]; r += 2.8; q.r0 = q.r1 = r; }
      const need = r + g; if (att.r0 < need) { att.r1 += need - att.r0; att.r0 = need; }
      if (k === 3) { const q = boats[j - 1]; q.r0 = 3.8; q.r1 = 3.6; }
    }
    { // 旋回の線(半径)は最低でも約3mあける
      let prev = -9; boats.slice().sort((a, b) => (a.r0 + a.r1) - (b.r0 + b.r1)).forEach(b => { const need = prev + RP.CS.rgap; if (b.r0 < need) { const d = need - b.r0; b.r0 += d; b.r1 += d; } prev = b.r0; });
    }
    if (k === 1) { // 差し: 全速ターンの艇が大きくなりすぎないよう、1号艇のすぐ外から並べる
      let r = 13; boats.forEach(q => { if (q.c === 1) { q.r0 = 7.5; q.r1 = 8; } else if (q.c === j) { q.r0 = 4.8; q.r1 = 4; } else { q.r0 = q.r1 = r; r += 3; } });
    }
    boats.forEach((b, i) => {
      const y0 = laneY(b.c); b.path = mkPath(y0, b.r0, b.r1, b.pre, b.xb); b.i = 0; b.x = XS + 17 * (-1.5 - b.st); b.dxp = 0; b.y = y0; b.th = 0; b.v = 17;
      b.trail = []; b.hit = 0; b.rmin = 99; b.wake = 0; let bd = 1e9; b.path.P.forEach((p, n) => { const d = Math.hypot(p[0] - b.x, p[1] - b.y); if (d < bd) { bd = d; b.i = n; } });
    });
    return boats;
  }
  // ======== v5: 演出方式。経路と速さの計画を先に作り、勝つ艇が自然な着差で勝つよう調整してから動かす ========
  const ALAT = 17, DT = 1 / 60;
  const vArc = (R, f, al) => Math.sqrt(ALAT * (al || 1) * R) * f;
  function plan(b, u, lagF, wave) {
    const P = b.path.P, R = b.path.R, n = P.length, end = (b.path.arc1 + 150) * 0.5;
    const vfree = clamp(20.2 + 6 * (b.m - 1), 18.5, 21.5) * u, f = clamp(0.75 + 0.25 * b.sl, 0.7, 1.05) * u * (1 - 0.012 * (wave || 0));
    let s = b.s0, v = 17, t = -1.5; const S = [], V = [];
    while (t < 16 && s < end) {
      // 旋回中の速さは動きで決める(旋回=保つ、落として回る=はっきり落とす)。勝つ艇の調整(u)は旋回の後半から先だけ
      const i = Math.min(n - 1, Math.floor(s / 0.5)), mid = (b.path.arc0 + b.path.arc1) / 2;
      let rr = 99; for (let k = i; k < Math.min(n, i + 30); k++) rr = Math.min(rr, R[k]); const turning = s * 2 < b.path.arc1 && rr < 90;
      let tg = i < mid ? vfree / u : Math.min(vfree, b.md === 'T' ? 30 : 22);   // 旋回前は全艇そろえる
      if (turning) tg = (b.md === 'T' ? clamp(Math.sqrt(30 * rr), 18.5, 20.5) : b.md === 'D' ? 10 : 13.5) * clamp(0.9 + 0.1 * b.sl, 0.94, 1.06) * (1 - 0.012 * (wave || 0));
      if (t < 0) tg = Math.min(tg, 17); else if (lagF && t < 1.6) tg *= 1 - lagF;
      if (turning && b.md === 'D') b.slowed = 1; v += clamp(tg - v, -9 * DT, (b.md === 'D' && s * 2 > b.path.arc0 ? (b.won ? 4.5 : 3) : 5.5) * DT); s += v * DT; S.push(s); V.push(v); t += DT;
    }
    return { S, V, fin: S.length * DT - 1.5 };
  }
  function minGap(boats) {
    let best = [99, 0, 1]; const N = Math.min(...boats.map(b => b.X.length));
    for (let k = 0; k < N; k += 2) for (let a = 0; a < 6; a++) for (let c = a + 1; c < 6; c++) { const d = Math.hypot(boats[a].X[k] - boats[c].X[k], boats[a].Y[k] - boats[c].Y[k]); if (d < best[0]) best = [d, a, c]; }
    return best;
  }
  function timeline(boats) {
    boats.forEach(b => {
      const P = b.path.P, n = P.length, S = b.pl.S; b.X = []; b.Y = []; b.TH = []; b.RMIN = 99;
      for (let k = 0; k < S.length; k++) {
        const fi = Math.min(n - 1.001, S[k] / 0.5), i0 = Math.floor(fi), f = fi - i0;
        const x = P[i0][0] + (P[i0 + 1][0] - P[i0][0]) * f, y = P[i0][1] + (P[i0 + 1][1] - P[i0][1]) * f;
        const a0 = P[Math.max(0, i0 - 2)], a1 = P[Math.min(n - 1, i0 + 6)];
        b.X.push(x); b.Y.push(y); b.TH.push(Math.atan2(a1[1] - a0[1], a1[0] - a0[0]));
        if (x > -6 && x < 12) b.RMIN = Math.min(b.RMIN, Math.hypot(x, y));
      }
      const lim = 170 / 57.3 * DT; for (let k = 1; k < b.TH.length; k++) { let d = b.TH[k] - b.TH[k - 1]; d = Math.atan2(Math.sin(d), Math.cos(d)); b.TH[k] = b.TH[k - 1] + clamp(d, -lim, lim); }
    });
  }
  function build(boats, sc, rng) {
    boats.forEach(b => { b.s0 = b.i * 0.5; b.lag = 0; b.wake = 0; });
    const win = (sc.k === 0 || sc.k === 4) ? 1 : sc.j, wb = boats[win - 1]; boats.forEach(b => { b.won = b === wb; }); const target = 0.1 + 0.2 * rng();
    for (let round = 0; round < 10; round++) {
      boats.forEach(x => { if (x !== wb) x.pl = plan(x, 1, x.lag, boats.wave); });
      const best = Math.min(...boats.filter(x => x !== wb).map(x => x.pl.fin));
      let lo = 0.95, hi = 1.45, u = 1;
      for (let it = 0; it < 14; it++) { u = (lo + hi) / 2; wb.pl = plan(wb, u, wb.lag, boats.wave); if (best - wb.pl.fin > target) hi = u; else lo = u; }
      wb.pl = plan(wb, u = (lo + hi) / 2, wb.lag, boats.wave); boats.u = u; timeline(boats);
      const g = minGap(boats); boats.gap = g[0];
      if (g[0] >= 3.2) break;
      const A = boats[g[1]], B = boats[g[2]], late = A === wb ? B : B === wb ? A : (A.c > B.c ? A : B);
      late.lag = Math.min(0.7, late.lag + 0.1);
    }
  }
  const rem = b => (b.path.arc1 + 150 - b.i) * 0.5;
  function judge(boats) {
    const o = boats.slice().sort((p, q) => rem(p) - rem(q)), w = o[0], b1 = boats[0]; let lab = '逃げ';
    if (w.c !== 1) lab = w.rmin > b1.rmin + 1.5 ? 'まくり' : w.rmin < b1.rmin - 0.5 ? '差し' : 'まくり差し';
    return { win: w.c, lab, order: o.map(x => x.c) };
  }
  function run(race, sc, rng, wx) {
    const boats = setup(race, sc, rng); boats.wave = wx ? wx.wave : 0; build(boats, sc, rng);
    let T = -1.5, done = false, res = null, hits = 0, k = 0; const N = Math.min(...boats.map(b => b.X.length));
    const place = () => boats.forEach(b => { const i = Math.min(k, b.X.length - 1); b.x = b.X[i]; b.y = b.Y[i]; b.th = b.TH[i]; b.v = b.pl.V[i]; b.vx = b.v * Math.cos(b.th); b.vy = b.v * Math.sin(b.th); b.i = Math.min(b.path.P.length - 2, Math.floor(b.pl.S[i] / 0.5)); b.rmin = b.RMIN; b.hit = 0; });
    place();
    return { boats, sc, T: () => T, hits: () => hits, tick(dt) {
      if (done) return; T += dt; k = Math.round((T + 1.5) / DT); place();
      let hit = false; for (let a = 0; a < 6; a++) for (let c = a + 1; c < 6; c++) if (Math.hypot(boats[a].x - boats[c].x, boats[a].y - boats[c].y) < 2.2) { hit = true; boats[a].hit = boats[c].hit = 0.5; }
      if (hit) hits++;
      if (boats.some(b => rem(b) <= 0) || k >= N - 1 || T > 16) { done = true; res = judge(boats); res.ok = res.win === ((sc.k === 0 || sc.k === 4) ? 1 : sc.j); if (res.ok && sc.k >= 1 && sc.k <= 3) res.lab = ['', '差し', 'まくり', 'まくり差し'][sc.k]; }
    }, done: () => done, res: () => res };
  }
  function many(race, n, seed, wx, ratio) {
    const rng = mulberry(seed), cnt = { '逃げ': 0, '差し': 0, 'まくり': 0, 'まくり差し': 0, '狙い': { '逃げ': 0, '差し': 0, 'まくり': 0, 'まくり差し': 0, 'その他': 0 } }; let hit = 0;
    const NM = ['逃げ', '差し', 'まくり', 'まくり差し', 'その他'];
    for (let i = 0; i < n; i++) { const sc = scenario(race, rng, null, ratio), r = run(race, sc, rng, wx); while (!r.done()) r.tick(1 / 30); cnt[r.res().lab]++; cnt['狙い'][NM[sc.k]]++; if (r.hits() > 0) hit++; }
    cnt.hit = hit / n; return cnt;
  }
  const TB = [0.095, 0.217, 0.352, 0.258], TSD = 0.0463;
  function adjust(race, wx, tn, W) {
    const P = race.P.slice();
    if (tn && tn.length === 6 && tn.every(t => t > 0)) {
      const mu = tn.reduce((a, b) => a + b, 0) / 6, z = tn.map(t => -(t - mu) / TSD); P[0] *= Math.exp(TB[0] * z[0]);
      for (let k = 1; k <= 3; k++) { let a = 0, b = 0; race.b.forEach((x, i) => { if (x[0] > 1) { const p = x[3][k] || 0.001; a += p * Math.exp(TB[k] * z[i]); b += p; } }); P[k] *= a / b; }
    }
    if (wx && W && W.vm[wx.v]) {
      const vi = W.V.indexOf(wx.v), di = W.dirs.indexOf(wx.dir), x = [wx.wave / 5, (wx.wave / 5) ** 2, wx.wind / 3, (wx.wind / 3) ** 2];
      const dirOn = !W.nodir && W.dd && di >= 0;   // 風向きは予想に使わない版の表(nodir)では、風速と波高だけで補正する
      for (let c = 0; c < 5; c++) P[c] *= Math.exp(W.wc[c].reduce((s, w, i) => s + w * x[i], 0) + (dirOn ? W.dd[c][vi][di] : 0) - W.vm[wx.v][c]);
    }
    const s = P.reduce((a, b) => a + b, 0); return P.map(p => p / s);
  }
  return { flate, run, scenario, many, mulberry, laneY, adjust, XS, weights, sampleST, calib, calib2 };
})();
if (typeof module !== 'undefined') module.exports = { SIM, STM, RP, CAL };
