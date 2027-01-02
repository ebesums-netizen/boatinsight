// 1マーク展開シミュレーション v3。スタートのST(スリット)から展開を決め、その展開の軌跡を物理風に動かす。単位=m・秒。マーク=(0,0)
const STM = {"c":[{"lead1":-0.1198,"mz":0.1188},{"d1":-0.0805,"dn":0.1478,"dmin":-0.0965,"mz":0.1358},{"d1":0.013,"dn":-0.0806,"dmin":-0.2065,"mz":0.1864},{"d1":-0.0613,"dn":-0.05,"mz":0.1261}],"mu":[{"lead1":-0.895,"mz":0.025},{"d1":1.39,"dn":0.59,"dmin":3.678,"mz":-0.023},{"d1":1.39,"dn":0.59,"dmin":3.678,"mz":-0.023},{"d1":1.39,"dn":0.59,"dmin":3.678,"mz":-0.023}],"sd":0.0583,"off":[-0.0066,0.0015,-0.0037,-0.0019,0.001,0.0103]};
const RP = {"CS":{"Tw":1.5,"Tm":0.0,"Tsl":1.0,"Dsl":0.92,"Txb":30,"t2":0.07,"t3":0.03,"s":0.03,"nbT":1.8,"nbD":0.8,"big":0.15,"ks":0.5,"ssl":0.03,"sq0":0.08,"sq1":0.10,"sqr":2.0,"sqp":0.07,"rk":0.35,"rmin":3.4},"nige1":{"r0":4.6,"r1":4.4,"pre":0.3,"m":1.03,"sl":1},"sashi1":{"r0":9.932,"r1":11.955,"pre":0.3,"m":0.995,"sl":0.63,"xb":40,"dx":3},"sashiJ":{"r0":4.713,"r1":3.416,"pre":-0.148,"m":1.213,"dx":-6,"xb":5,"dxj":-1,"r0j":1.654,"r1j":0,"mj":0.011,"xbj":2.948},"makuriJ":{"r0":10.809,"r1":10.286,"pre":0,"m":1.241,"sl":1.061,"xb":16.149,"dx":3.265,"r0j":0.508,"r1j":-0.061,"mj":0.01,"xbj":-4,"dxj":0.022},"makuri1":{"r0":5.189,"r1":3.518,"pre":0.1,"m":0.844,"sl":0.4,"dx":-3.517},"mzK":{"r0":15,"r1":14.964,"pre":0.45,"m":1.266,"sl":1,"xb":18.724,"dx":3.666,"dxj":0,"r0j":2,"r1j":0,"mj":0.08,"xbj":0},"mz1":{"r0":9.592,"r1":8.14,"pre":0.3,"m":0.98,"sl":0.505,"xb":23.858,"dx":3},"mzJ":{"r0":3.455,"r1":3.3,"pre":-0.155,"m":1.156,"dx":-5.211,"xb":5,"dxj":-0.661,"r0j":0,"r1j":0,"mj":0,"xbj":0},"rs1":{"in":14.275,"out":21.198,"gap":3.665,"dx":0,"sl":0.669},"rs2":{"in":7.836,"out":20,"gap":3.176,"dx":-6,"sl":0.602},"rs3":{"in":15.424,"out":21.24,"gap":3.584,"dx":-4.321,"sl":0.607}};
const CAL = { lam: 1, bias: [0.139, -0.059, -0.327, -0.073, 0, 0] };   // 3年分の実際の結果に合わせた補正(lam=STとモーターの効きの倍率、bias=決まり手ごとの偏り)
const SIM = (() => {
  const DXT = 1.2, VMAX = 21, XS = -55, RB = 1.35, LANE = 8.5, laneY = c => 5 + (c - 1) * LANE;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), sm = u => u * u * (3 - 2 * u), ramp = x => clamp((x + 30) / 25, 0, 1);
  const gauss = r => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.2831853 * r());
  function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function mkPath(y0, r0, r1, pre, xbOff, slope) {                      // レーン → なめらかに円弧(半径は r0 から r1 へ変化)→ バックストレッチ
    const a0 = -pre, ax = r0 * Math.sin(a0), ay = r0 * Math.cos(a0), P = [], R = [];
    const xb = Math.max(XS - 4, Math.min(ax - xbOff, -30, ax - Math.abs(ay - y0) / (slope || 0.20)));   // 横へ動く角度の上限(スタートラインより手前では動かない)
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
      boats.state = st;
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
    boats.forEach((b, i) => {
      const y0 = laneY(b.c); b.path = mkPath(y0, b.r0, b.r1, b.pre, b.xb); b.i = 0; b.x = XS + 17 * (-1.5 - b.st); b.dxp = 0; b.y = y0; b.th = 0; b.v = 17;
      b.trail = []; b.hit = 0; b.rmin = 99; b.wake = 0; let bd = 1e9; b.path.P.forEach((p, n) => { const d = Math.hypot(p[0] - b.x, p[1] - b.y); if (d < bd) { bd = d; b.i = n; } });
    });
    return boats;
  }
  function step(boats, dt, T, wx) {
    for (const b of boats) {
      let pen = 0, steer = 0, slow = 1;
      for (const o of boats) if (o !== b) {
        const dx = b.x - o.x, dy = b.y - o.y, d = Math.hypot(dx, dy), back = -(dx * Math.cos(o.th) + dy * Math.sin(o.th)), lat = -dx * Math.sin(o.th) + dy * Math.cos(o.th);
        if (back > 2 && back < 40 && Math.abs(lat) < 5) pen += (1 - back / 40) * (1 - Math.abs(lat) / 5);                    // 引き波
        const fx = -dx, fy = -dy, ahead = fx * Math.cos(b.th) + fy * Math.sin(b.th), side = -fx * Math.sin(b.th) + fy * Math.cos(b.th);
        if (d < 9 && ahead > 0 && Math.abs(side) < 3.6) { steer += (side > 0 ? -1 : 1) * (1 - d / 9); slow = Math.min(slow, d < 7 ? 0.5 + 0.06 * d : 0.95); }   // 前に入られると、ぶつからないよう大きく減速(押さえ込まれる)  // 前の艇を避ける
      }
      b.wake = Math.min(pen, 1);
      const P = b.path.P; let bi = b.i, bd = 1e9;
      for (let i = b.i; i < Math.min(P.length, b.i + 80); i++) { const d = Math.hypot(P[i][0] - b.x, P[i][1] - b.y); if (d < bd) { bd = d; bi = i; } }
      b.i = bi; const ti = Math.min(P.length - 1, bi + 14);
      let da = Math.atan2(P[ti][1] - b.y, P[ti][0] - b.x) - b.th; da = Math.atan2(Math.sin(da), Math.cos(da)) + 0.3 * clamp(steer, -1.5, 1.5);
      const rp = ramp(b.x), rr = Math.min(b.path.R[Math.min(bi + 8, P.length - 1)], b.path.R[Math.min(bi + 26, P.length - 1)]);
      let vt = VMAX * (1 + Math.min(b.m - 1, 0.1) * rp * (1 - b.wake)) * (1 - 0.22 * b.wake) * slow;   // 引き波の中では、速さの上乗せも効かず、最大2割ほど落ちる
      if (rr < 90) vt = Math.min(vt, (12 + 0.5 * rr) * (1 + (b.sl - 1) * rp) * (1 - 0.012 * (wx ? wx.wave : 0)));
      if (T < 0) vt = Math.min(vt, 17);
      b.v += clamp(vt - b.v, -12 * dt, 8 * dt);
      const wmax = 28 / Math.max(b.v, 6); b.th += clamp(12 * da * dt, -wmax * dt, wmax * dt);
      b.vx = b.v * Math.cos(b.th); b.vy = b.v * Math.sin(b.th); b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.x > -6 && b.x < 12) b.rmin = Math.min(b.rmin, Math.hypot(b.x, b.y)); if (b.hit > 0) b.hit -= dt;
    }
    // ---- 接触の判定(艇の形=長さ6.4m・幅2.2mのカプセル)
    //  舳先だけ(重なりが艇の長さの3分の1未満)→ 前に出ている艇が優先、後ろの艇が押し出されて減速
    //  3分の1以上かかる接触 → 内側の艇が優先して残り、外側の艇だけが押し出されて減速(内側へは寄せられない=壁)
    const HL = 6.4, RW = 1.1, SEG = HL / 2 - RW, TS = [-1, -0.5, 0, 0.5, 1];
    const rho = b => (b.x < -8 ? b.y : Math.hypot(b.x, b.y));
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < boats.length; i++) for (let j = i + 1; j < boats.length; j++) {
      const a = boats[i], b = boats[j]; if (Math.abs(a.x - b.x) > 9 || Math.abs(a.y - b.y) > 9) continue;
      let dm = 1e9, pa = null, pb = null;
      for (const ta of TS) { const ax = a.x + Math.cos(a.th) * SEG * ta, ay = a.y + Math.sin(a.th) * SEG * ta;
        for (const tb of TS) { const bx = b.x + Math.cos(b.th) * SEG * tb, by = b.y + Math.sin(b.th) * SEG * tb, d = Math.hypot(bx - ax, by - ay); if (d < dm) { dm = d; pa = [ax, ay]; pb = [bx, by]; } } }
      if (dm >= 2 * RW) continue;
      const th = (a.th + b.th) / 2, ux = Math.cos(th), uy = Math.sin(th), sa = a.x * ux + a.y * uy, sb = b.x * ux + b.y * uy;
      const frac = clamp((HL - Math.abs(sa - sb)) / HL, 0, 1);                       // 前後方向の重なり
      let pri, yld;
      if (frac < 1 / 3) { pri = sa >= sb ? a : b; yld = pri === a ? b : a; }          // 舳先だけ: 前の艇が優先
      else { pri = rho(a) <= rho(b) ? a : b; yld = pri === a ? b : a; }               // 3分の1以上: 内側の艇が優先
      let nx = yld.x - pri.x, ny = yld.y - pri.y; const nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl;
      const push = 2 * RW - dm + 0.05; yld.x += nx * push; yld.y += ny * push;        // 押し出されるのは譲る側だけ
      const vn = yld.vx * (-nx) + yld.vy * (-ny); if (vn > 0) { yld.vx += nx * vn; yld.vy += ny * vn; }
      yld.v *= 0.96; if (pass === 0 && yld.hit <= 0) { yld.hit = pri.hit = 0.5; }
    }
  }
  const rem = b => (b.path.arc1 + 150 - b.i) * 0.5;
  function judge(boats) {
    const o = boats.slice().sort((p, q) => rem(p) - rem(q)), w = o[0], b1 = boats[0]; let lab = '逃げ';
    if (w.c !== 1) lab = w.rmin > b1.rmin + 1.5 ? 'まくり' : w.rmin < b1.rmin - 0.5 ? '差し' : 'まくり差し';
    return { win: w.c, lab, order: o.map(x => x.c) };
  }
  // ===== 役割ごとの走り方。スリットの形から始め、指定の着順で入線するように直線の速さを合わせる =====
  function roles(sc) {            // 艇ごとに [入口の半径, 出口の半径, 旋回の速さ, 動き]
    const k = sc.k === 4 ? 0 : sc.k, j = k === 0 ? 1 : sc.j, R = {}; let out = 0;
    for (let c = 1; c <= 6; c++) {
      let v;
      if (k === 0) v = c === 1 ? [9.5, 9.5, 14, 'N'] : c === 2 ? [4.5, 4.5, 10, 'D'] : [10 + 3.5 * (c - 3), 10 + 3.5 * (c - 3), 15, 'T'];
      else if (k === 1) v = c === j ? [4.8, 3.8, 9, 'D'] : c === 1 ? [8, 11, 13.5, 'N'] : [12.5 + 3.5 * out, 12.5 + 3.5 * out++, 15, 'T'];
      else if (k === 2) v = c === j ? [15, 15, 20.5, 'T'] : c < j ? [6 + 3 * (c - 1), 6 + 3 * (c - 1), 11, 'D'] : [18.5 + 3.5 * out, 18.5 + 3.5 * out++, 15, 'T'];
      else { const a = 10.5 + 3 * (j - 2); v = c === j ? [a, 3.8, 12.5, 'D'] : c < j ? [7.5 + 3 * (c - 1), 8.5 + 3 * (c - 1), 12, 'D'] : [a + 3.5 + 3.5 * out, a + 3.5 + 3.5 * out++, 15, 'T']; }
      R[c] = v;
    }
    return { R, k, j };
  }
  function run(race, sc, rng, wx) {
    const DT = 1 / 60, X0 = XS - 40, { R, k, j } = roles(sc), wave = 1 - 0.012 * (wx ? wx.wave : 0);
    const pw = (window_() && window_().w) || race.b.map(b => b[3].reduce((a, p) => a + p, 0));
    const head = sc.pred || [j], order = head.concat([1, 2, 3, 4, 5, 6].filter(c => head.indexOf(c) < 0).sort((a, b) => pw[b - 1] - pw[a - 1]));
    [order[1], order[2]].forEach((c, n) => { if (c === j && k) return; if (c === 1 && k === 0) return; R[c] = n ? [7.5, 7, 11.5, 'D'] : [5, 4.2, 10.5, 'D']; });
    const boats = [1, 2, 3, 4, 5, 6].map(c => {
      let [r0, r1, vt] = R[c]; const inside = order.indexOf(c) < 3, lim = laneY(c) - (inside ? 17 : 8);   // 一度に内へ寄せられる幅の上限
      if (r0 < lim && !(inside && c > 2 && R[c][3] === 'D')) { r1 = inside ? r1 : Math.max(r1, lim); r0 = lim; }
      const path = mkPath(laneY(c), r0, r1, 0.3, c === j && k === 1 ? 30 : 14), st = sc.sts[c - 1];
      return { c, st, path, rr: [r0, r1], xo: c === j && k === 1 ? 30 : 14, slowTurn: R[c][3] === 'D', vt: vt * wave, x: XS + 17 * (-1.5 - st), y: laneY(c), th: 0, v: 17, wake: 0, hit: 0, trail: [], i: Math.floor((XS + 17 * (-1.5 - st) - X0) * 2) };
    });
    boats.state = {}; boats.forEach(b => { boats.state[b.c] = R[b.c][3]; b.ox = 0; b.oy = 0; b.tk = 0; b.slow = 1; });
    // たまに、隣の艇を弾く乱暴な選手がいる(弾かれるのは4着以下の艇)
    const bumpAt = rng() < 0.25 ? 2.2 + rng() : 99; let bumped = null;
    const plan = (b, q) => {      // q が大きいほど遅い(直線の速さ→入りの遅れの順に調整)
      const P = b.path, end = (P.arc1 + 120) * 0.5, vout = 22.5 - 6.5 * Math.min(q, 1), boost = 1 + Math.max(-q, 0) * 0.25, lag = Math.max(q - 1, 0) * 0.4;
      let s = b.x - X0, v = 17, t = -1.5; const S = [s], V = [v];
      while (s < end && t < 30) {
        const i = Math.floor(s * 2); let turn = false; for (let m = i; m < i + (b.slowTurn ? 50 : 20) && m <= P.arc1; m++) if (P.R[m] < 90) { turn = true; break; }
        const after = i > P.arc0 + (P.arc1 - P.arc0) * 0.6;
        let tg = turn ? Math.min(20.5, b.vt * boost) : i > P.arc1 ? vout : 21 * (1 - lag); if (t < 0) tg = 17;
        v += Math.max(-12 * DT, Math.min((after ? 5 : 6) * DT, tg - v)); s += v * DT; t += DT; S.push(s); V.push(v);
      }
      return { S, V, fin: t };
    };
    boats.forEach(b => { b.pl = plan(b, 0); });
    const end = boats[order[0] - 1].pl.fin, I0 = 90, span = end / DT;
    order.forEach((c, n) => {      // n着の艇は、1着の艇がゴールした瞬間に 5.5m×n 後ろにいる
      const b = boats[c - 1], S = b.pl.S, goal = (b.path.arc1 + 120) * 0.5 - 5.5 * n; let i = 0; while (i < S.length - 1 && S[i] < goal) i++;
      b.extra = n ? i - I0 - span : 0;
    });
    const W = 0.6, dipAt = u => u < W ? Math.pow(Math.sin(Math.PI * u / W), 2) : 0;
    const tkAt = (b, now) => { const u = Math.max(0, Math.min(1, now / end)); return I0 + now / DT + b.extra * u * u * (3 - 2 * u) - (b.dip || 0) * dipAt(u); };
    const posAt = (b, now) => { const i = Math.max(0, Math.min(Math.floor(now < 0 ? (now + 1.5) / DT : tkAt(b, now)), b.pl.S.length - 1)), f = Math.min(b.path.P.length - 2, b.pl.S[i] * 2), a = Math.floor(f); return b.path.P[a]; };
    // 内を差しに行く外の艇は、内側の艇が前に出るのを待って、その後ろを横切る(ぶつからない待ち方と寄せ方を選ぶ)
    const cutters = boats.filter(b => b.c > 2 && order.indexOf(b.c) < 3 && b.slowTurn);
    cutters.forEach(b => {
      let best = null;
      for (const slope of [0.2, 0.3, 0.45]) for (const dip of [0, 20, 35, 50, 65]) {
        const [r0, r1] = b.rr; b.path = mkPath(laneY(b.c), r0, r1, 0.3, b.xo, slope); b.pl = plan(b, 0);
        let i = 0; while (i < b.pl.S.length - 1 && b.pl.S[i] < (b.path.arc1 + 120) * 0.5 - 5.5 * order.indexOf(b.c)) i++;
        b.extra = order[0] === b.c ? 0 : i - I0 - span; b.dip = dip;
        let cost = dip * 0.02 + slope;
        for (let t = 0; t < end; t += 0.1) { const p = posAt(b, t); boats.forEach(o => { if (o !== b) { const q = posAt(o, t), d = Math.hypot(p[0] - q[0], (p[1] - q[1]) * 1.6); if (d < 7) cost += 7 - d; } }); }
        if (!best || cost < best.cost) best = { cost, path: b.path, pl: b.pl, extra: b.extra, dip };
      }
      Object.assign(b, best);
    });
    let T = -1.5, n = 0, done = false, res = null, hits = 0;
    return { boats, sc, T: () => T, hits: () => hits, done: () => done, res: () => res, tick(dt) {
      if (done) return; T += dt; const to = Math.round((T + 1.5) / DT);
      for (; n < to; n++) {
        const now = n * DT - 1.5, top = order.slice(0, 3);
        boats.forEach(b => {
          const rate = now < 0 ? 1 : Math.max(0.4, (tkAt(b, now + DT) - tkAt(b, now - DT)) / 2);
          b.tk = now < 0 ? n : tkAt(b, now) - (b.lost || 0); if (b.slow < 1) b.lost = (b.lost || 0) + (1 - b.slow); b.slow = 1;
          const P = b.path.P, i = Math.min(Math.floor(b.tk), b.pl.S.length - 1), f = Math.min(P.length - 8, b.pl.S[i] * 2), a = Math.floor(f), u = f - a;
          b.ox *= 1 - 0.25 * DT; b.oy *= 1 - 0.25 * DT; b.hit = Math.max(0, b.hit - DT);
          b.x = P[a][0] + (P[a + 1][0] - P[a][0]) * u + b.ox; b.y = P[a][1] + (P[a + 1][1] - P[a][1]) * u + b.oy; b.v = b.pl.V[i] * rate; b.i = a;
          const p = P[Math.max(0, a - 2)], nx = P[a + 5]; let d = Math.atan2(nx[1] - p[1], nx[0] - p[0]) - b.th; if (k === 2 && b.c === j && i > 0 && a > b.path.arc0 && a < b.path.arc1) { const t0 = Math.atan2(nx[1] - p[1], nx[0] - p[0]), inward = Math.sin(Math.atan2(-P[a][1], -P[a][0]) - t0); d += Math.sign(inward) * 0.45; }
          d = Math.atan2(Math.sin(d), Math.cos(d)); b.th += Math.max(-4 * DT, Math.min(4 * DT, d));
          b.vx = b.v * Math.cos(b.th); b.vy = b.v * Math.sin(b.th);
        });
        // 間隔を保つ:近づきすぎたら、着順が下の艇が離れて少し減速する
        for (let i = 0; i < 6; i++) for (let m = i + 1; m < 6; m++) {
          const A = boats[i], B = boats[m], dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy) || 0.1;
          if (d >= 6) continue;
          const back = cutters.find(q => (q === A || q === B) && (q === A ? A.x - B.x : B.x - A.x) * (q.th && Math.cos(q.th) < 0 ? 1 : -1) > 3), low = back || (order.indexOf(A.c) > order.indexOf(B.c) ? A : B), sg = low === B ? 1 : -1, push = (6 - d) * 7 * DT;
          const nx = -Math.sin(low.th), ny = Math.cos(low.th), side = (sg * (dx * nx + dy * ny) >= 0 ? 1 : -1) * push;   // 横へ離れる(前後の順は変えない)
          low.ox += nx * side; low.oy += ny * side; low.x += nx * side; low.y += ny * side;
          if (d < 4) { if (top.indexOf(low.c) < 0) low.slow = 0.75; A.hit = B.hit = 0.4; }
        }
        if (!bumped && now >= bumpAt) {
          let best = null;
          boats.forEach(v => { if (top.indexOf(v.c) < 0) boats.forEach(h => { const d = Math.hypot(v.x - h.x, v.y - h.y); if (h !== v && d < 11 && (!best || d < best.d)) best = { v, h, d }; }); });
          if (best) bumped = { ...best, until: now + 0.5 };
        }
        if (bumped && now < bumped.until) { const { v, h } = bumped, d = Math.hypot(v.x - h.x, v.y - h.y) || 1; v.ox += (v.x - h.x) / d * 9 * DT; v.oy += (v.y - h.y) / d * 9 * DT; v.slow = 0.5; v.hit = h.hit = 0.4; }
      }
      if (boats.some((a, i) => boats.some((b, m) => m > i && Math.hypot(a.x - b.x, a.y - b.y) < 2.5))) hits++;
      if (T >= end) { done = true; order.splice(3, 3, ...boats.slice().sort((p, q) => p.x - q.x).map(b => b.c).filter(c => order.indexOf(c) > 2)); res = { win: order[0], lab: ['逃げ', '差し', 'まくり', 'まくり差し'][k], order: order.slice(), ok: true }; }
    } };
  }
  const window_ = () => (typeof window !== 'undefined' ? window.BI_PRED : null);
  // 着順予想どおりの展開(スリットは各選手の平均ST)
  function pred(race, ratio) {
    const p = window_(); if (!p) return null;
    const j = p.tri[0], sts = race.b.map((b, i) => b[2] + flate(i, b[6])); let k = 0;
    if (j !== 1) k = weights(race, sts, ratio).filter(o => o.j === j && o.k >= 1 && o.k <= 3).sort((a, b) => b.w - a.w)[0].k;
    return { k, j, sts, pred: p.tri.slice() };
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
  return { pred, flate, run, scenario, many, mulberry, laneY, adjust, XS, weights, sampleST, calib, calib2 };
})();
if (typeof module !== 'undefined') module.exports = { SIM, STM, RP, CAL };
