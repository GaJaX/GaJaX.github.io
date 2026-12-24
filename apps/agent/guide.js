// 制作规范里两页看图的内容：声音对照、剪辑节奏。给剪辑同学看的，先看图，再看一句话。
window.GUIDE = (() => {
const G = '#3ccf7e', O = '#f5a524', R = '#ff5d5d', INK = '#8e9097', D = SND.dur, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
let stop = () => {};
const seg = (id, L, on) => `<div class="seg" id="${id}">${L.map(([k, n]) => `<button data-k="${k}" class="${k === on ? 'on' : ''}">${n}</button>`).join('')}</div>`;
const canvas = c => { const r = Math.min(2, devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight; if (c.width !== Math.round(w * r) || c.height !== Math.round(h * r)) { c.width = Math.round(w * r); c.height = Math.round(h * r); } const g = c.getContext('2d'); g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, w, h); g.font = '10.5px ui-monospace,Consolas,Microsoft YaHei,monospace'; return [g, w, h]; };

// ================= 声音 =================
const S = { view: 'wave', bad: 'A', t: 0, vol: .4, on: null };
const BAD = { A: ['前瘦中鼓尾塌', '开头听不清，中段突然顶上来，结尾又掉下去'], B: ['掉尾音', '前面都好，快到「点下载」那句声音没了'], C: ['静音坑 + 炸尾', '中间断了三秒，结尾猛地变响'] };
const HOW = { wave: '别盯尖刺，看中间实心那条的胖瘦。上轨像一根匀称的香肠；下轨一眼就能看出哪里变细、哪里鼓包撞红。', curve: '色带有多高，起伏就有多大。上轨一直走在窄通道里；下轨上蹿下跳，导出时再标准化也压不平。', radar: '转一圈就是整条片子，绿环是目标音量。上轨贴着环走；下轨有的地方缩进去，有的地方冲出来。' };
const mid = a => [...a].sort((x, y) => x - y)[a.length >> 1];
const band = T => { const a = T.st.filter(v => v > T.I - 21).sort((x, y) => x - y), q = p => a[Math.round((a.length - 1) * p)]; return [q(.1), q(.95)]; };
const level = (T, t) => { const i = clamp(t / D, 0, .9999) * T.bd.length, k = Math.floor(i), f = i - k; return T.bd[k] * (1 - f) + (T.bd[k + 1] ?? T.bd[k]) * f; };
const L0 = 44, R0 = 58; // 左边刻度、右边音量表各占多宽
function drawTrack(c, T, col, t, live) {
  const [g, W, H] = canvas(c), x = s => L0 + s / D * (W - L0 - R0), top = 12, bot = H - 22;
  if (S.view === 'radar') return radar(g, W, H, T, col, t);
  g.fillStyle = INK; g.textAlign = 'center'; for (let s = 0; s <= D; s += W < 460 ? 10 : 5) g.fillText(s + 's', x(s), H - 6);
  g.textAlign = 'right';
  if (S.view === 'wave') {
    const m = (top + bot) / 2, half = (bot - top) / 2, amp = d => Math.pow(10, Math.min(d, 1.5) / 20 * .62) * half, n = T.pk.length, bw = (W - L0 - R0) / n;
    g.fillText('0 dB', L0 - 8, top + 4); g.fillText('−∞', L0 - 8, m + 4); g.fillText('0 dB', L0 - 8, bot + 2);
    g.strokeStyle = '#ffffff14'; [top, m, bot].forEach(y => { g.beginPath(); g.moveTo(L0, y); g.lineTo(W - R0, y); g.stroke(); });
    for (let i = 0; i < n; i++) { const over = T.pk[i] > -.1, X = L0 + i * bw, p = Math.min(half + 3, amp(T.pk[i])), b = amp(T.bd[i] + 5); g.fillStyle = over ? R : col; g.globalAlpha = over ? .75 : .32; g.fillRect(X, m - p, bw - 1, p * 2); g.globalAlpha = 1; g.fillRect(X, m - b, bw - 1, b * 2); }
  } else {
    const y = v => top + clamp((-5 - v) / 30, 0, 1) * (bot - top), [lo, hi] = band(T), c2 = col === G ? G : R;
    [-10, -13, -20, -30].forEach(v => { g.fillStyle = v === -13 ? G : INK; g.fillText(v, L0 - 8, y(v) + 4); g.strokeStyle = '#ffffff10'; g.beginPath(); g.moveTo(L0, y(v)); g.lineTo(W - R0, y(v)); g.stroke(); });
    g.fillStyle = c2; g.globalAlpha = .17; g.fillRect(L0, y(hi), W - L0 - R0, y(lo) - y(hi)); g.globalAlpha = 1;
    g.setLineDash([5, 4]); g.strokeStyle = '#ffffff80'; g.beginPath(); g.moveTo(L0, y(mid(T.st))); g.lineTo(W - R0, y(mid(T.st))); g.stroke(); g.setLineDash([]);
    g.strokeStyle = c2; g.lineWidth = 2.2; g.lineJoin = 'round'; g.beginPath(); T.st.forEach((v, i) => g[i ? 'lineTo' : 'moveTo'](x(Math.min(D, i * .5)), y(v))); g.stroke(); g.lineWidth = 1;
    const s = `起伏 ${T.LRA.toFixed(1)} LU`; g.font = '600 12px system-ui,Microsoft YaHei,sans-serif'; g.textAlign = 'left'; const w = g.measureText(s).width, ly = col === G ? y(lo) + 20 : bot - 8; g.fillStyle = '#121315d0'; g.fillRect(L0 + 6, ly - 13, w + 12, 18); g.fillStyle = c2; g.fillText(s, L0 + 12, ly);
  }
  g.fillStyle = '#fff'; g.fillRect(x(t) - .75, top - 4, 1.5, bot - top + 8);
  meter(g, W - 34, top, bot, live ? level(T, t) + 3 : -60);
}
function meter(g, x, top, bot, v) {
  g.fillStyle = '#ffffff12'; g.beginPath(); g.roundRect(x, top, 11, bot - top, 4); g.fill();
  const h = clamp((v + 40) / 40, 0, 1) * (bot - top); if (h > 1) { g.fillStyle = v > -6 ? R : v < -24 ? O : G; g.beginPath(); g.roundRect(x, bot - h, 11, h, 4); g.fill(); }
  g.fillStyle = INK; g.textAlign = 'center'; g.font = '10.5px system-ui,Microsoft YaHei,sans-serif'; g.fillText('音量表', x + 5, bot + 16);
}
function radar(g, W, H, T, col, t) {
  const cx = W / 2, cy = H / 2, M = Math.min(W, H) / 2 - 16, r = v => clamp((v + 34) / 29, .04, 1) * M, a = s => s / D * Math.PI * 2 - Math.PI / 2, c2 = col === G ? G : O;
  g.strokeStyle = '#ffffff12'; [-30, -20, -6].forEach(v => { g.beginPath(); g.arc(cx, cy, r(v), 0, 7); g.stroke(); });
  g.beginPath(); T.st.forEach((v, i) => { const A = a(i * .5), q = r(v); g[i ? 'lineTo' : 'moveTo'](cx + Math.cos(A) * q, cy + Math.sin(A) * q); }); g.closePath(); g.fillStyle = c2; g.globalAlpha = .28; g.fill(); g.globalAlpha = 1; g.strokeStyle = c2; g.lineWidth = 2; g.stroke();
  g.strokeStyle = G; g.lineWidth = 5; g.globalAlpha = .35; g.beginPath(); g.arc(cx, cy, r(-13), 0, 7); g.stroke(); g.globalAlpha = 1;
  g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a(t)) * M, cy + Math.sin(a(t)) * M); g.stroke(); g.lineWidth = 1;
  g.fillStyle = INK; g.textAlign = 'center'; [[0, '0s'], [D / 4, D / 4 + 's'], [D / 2, D / 2 + 's'], [D * .75, D * .75 + 's']].forEach(([s, n]) => g.fillText(n, cx + Math.cos(a(s)) * (M + 9), cy + Math.sin(a(s)) * (M + 9) + 4));
}
// 播放：同一条声音，反例只是跟着包络改音量。总音量默认 4 成，再过一道限幅，不会突然吓人
let ac, buf, nd;
const load = async () => { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); if (!buf) buf = await ac.decodeAudioData(await (await fetch(SND.src)).arrayBuffer()); };
const envAt = (e, t) => { for (let i = 1; i < e.length; i++) if (t <= e[i][0]) { const [a, x] = e[i - 1], [b, y] = e[i]; return x + (y - x) * (t - a) / (b - a || 1); } return e[e.length - 1][1]; };
const db = v => Math.pow(10, v / 20);
function silence() { if (!nd) return; const { src, out } = nd; nd = null; try { out.gain.cancelScheduledValues(ac.currentTime); out.gain.setTargetAtTime(0, ac.currentTime, .015); src.stop(ac.currentTime + .08); } catch (e) {} }
function sound(k, from) {
  silence(); const src = ac.createBufferSource(), env = ac.createGain(), out = ac.createGain(), lim = ac.createDynamicsCompressor(), t0 = ac.currentTime + .04, e = SND.T[k].env;
  src.buffer = buf; lim.threshold.value = -9; lim.ratio.value = 12; lim.attack.value = .003; src.connect(env).connect(out).connect(lim).connect(ac.destination);
  env.gain.setValueAtTime(db(envAt(e, from)), t0); for (let s = Math.ceil(from * 10) / 10 + .1; s < D; s += .1) env.gain.linearRampToValueAtTime(db(envAt(e, s)), t0 + s - from);
  out.gain.setValueAtTime(0, t0); out.gain.linearRampToValueAtTime(S.vol, t0 + .12); src.start(t0, from); nd = { src, out, t0, from };
}
function lufs(B) {
  const scale = (min, max, zones, pts, ticks) => { const p = v => (v - min) / (max - min) * 100; return `<div class="scl"><div class="sbar">${zones.map(([a, b, c, n]) => `<i style="left:${p(a)}%;width:${p(b) - p(a)}%;background:${c}">${n || ''}</i>`).join('')}${pts.map(([v, n, c, up]) => `<b class="${up ? 'up' : 'dn'}" style="left:${p(v)}%;--c:${c}"><span>${n}</span></b>`).join('')}</div><div class="tks">${ticks.map(v => `<span style="left:${p(v)}%">${v > 0 ? '+' : ''}${v}</span>`).join('')}</div></div>`; };
  const track = (k, cls) => `<div class="trk ${cls}"><div class="ti"><b></b><span class="d"></span><span class="n"></span></div><div class="ro"><button class="pb" data-p="${k}" aria-label="试听"></button><canvas tabindex="0" role="slider" aria-label="播放位置" aria-valuemin="0" aria-valuemax="${D}"></canvas></div></div>`;
  B.innerHTML = `<h2>声音：拉够音量、别破音、全程压稳</h2><p class="lede">导出统一设成 <b>-13 LUFS · 容差 0.5 LU · 限幅 -1.5 dBTP</b>。</p>
  <div class="blk cmp"><div class="avh"><div><h3>响度起伏对照</h3><p>两轨总响度都是 -13，差的是稳不稳。AEO 要求起伏 &lt; 3 LU。</p></div><button class="btn pri" id="walk">▶ 模拟走带</button></div>
  <div class="avt">${seg('vw', [['wave', '1. PR 波形'], ['curve', '2. 响度曲线'], ['radar', '3. 响度雷达']], S.view)}${seg('bd', Object.entries(BAD).map(([k, v]) => [k, `反例 ${k} · ${v[0]}`]), S.bad)}</div>
  <div class="trs">${track('S', 'gd')}${track('X', 'xx')}</div>
  <div class="how"><span id="how"></span><b id="pg"></b></div>
  <div class="vol"><label>试听音量 <input type="range" min="5" max="80" value="${Math.round(S.vol * 100)}" id="vl"></label><span>听到一半点另一轨，会从同一秒接着放。声音取自一条滴滴的公开广告，下轨是拿同一条人为做坏的。</span></div></div>
  <div class="blk"><h3>音量大小与真峰值</h3><div class="pk"><div class="scs"><h4>1. 综合响度（LUFS）：越往右越响</h4>${scale(-22, -9, [[-22, -16, '#7a2b30', '太轻'], [-14, -12.5, '#22643f']], [[-19.5, 'B 包 -19.5', R, 1], [-15, 'A 包 -15.0', O, 1], [-13, '推荐 -13', G, 0]], [-22, -20, -18, -16, -14, -12, -10])}
  <h4>2. 真实峰值（dBTP）：过 0 就削波</h4>${scale(-4, 1, [[-4, -1, '#22643f', '安全'], [0, 1, '#7a2b30', '破音']], [[-2.6, 'B 包 -2.6', '#b5b7bd', 1], [.4, 'A 包 +0.4', R, 1], [-1.5, '推荐限幅 -1.5', G, 0]], [-4, -3, -2, -1, 0, 1])}<small>A 包、B 包的数是演示。</small></div>
  <div class="pkr"><div class="wv"><figure><figcaption style="color:${G}">-1.5 圆润</figcaption><svg viewBox="0 0 120 70"><path d="M0 12H120" stroke="${R}" stroke-dasharray="4 3" opacity=".6"/><path d="${Array.from({ length: 61 }, (_, i) => `${i ? 'L' : 'M'}${i * 2} ${(38 - 21 * Math.sin(i / 60 * Math.PI * 4)).toFixed(1)}`).join('')}" stroke="${G}" stroke-width="2" fill="none"/></svg></figure><figure><figcaption style="color:${R}">破 0 削平</figcaption><svg viewBox="0 0 120 70"><path d="M0 12H120" stroke="${R}" stroke-dasharray="4 3" opacity=".6"/><path d="${Array.from({ length: 61 }, (_, i) => `${i ? 'L' : 'M'}${i * 2} ${clamp(38 - 40 * Math.sin(i / 60 * Math.PI * 4), 12, 64).toFixed(1)}`).join('')}" stroke="${R}" stroke-width="2" fill="none"/></svg></figure></div>
  <div class="vd"><div><i>🔈</i><span><b>B 包偏轻</b>：外放听不清，拉到 -13。</span></div><div><i>💥</i><span><b>A 包破音</b>：总轨最后挂真峰值限幅器。</span></div><div><i>⚠️</i><span>PR 的「响度标准化」只会整体加减，压不平忽大忽小，先在时间轴里压好。</span></div></div></div></div></div>`;
  const q = s => B.querySelector(s), cs = [...B.querySelectorAll('canvas')], tr = [...B.querySelectorAll('.trk')]; let raf = 0, last = 0, busy = 0;
  const T = i => SND.T[i ? S.bad : 'S'];
  const paint = () => {
    q('.trs').classList.toggle('rad', S.view === 'radar');
    [['上轨 · 稳态参考', '从头到尾一样厚'], [`下轨 · 反例 ${S.bad}`, BAD[S.bad][1]]].forEach(([a, b], i) => { const x = T(i); tr[i].querySelector('b').textContent = a; tr[i].querySelector('.d').textContent = b; tr[i].querySelector('.n').innerHTML = `${x.I.toFixed(1)} LUFS · 起伏 <em>${x.LRA.toFixed(1)} LU</em>${x.TP > 0 ? ` · 峰值 <em>+${x.TP.toFixed(1)}</em>` : ''}`; });
    q('#how').textContent = HOW[S.view]; frame();
  };
  const frame = () => {
    cs.forEach((c, i) => { drawTrack(c, T(i), i ? O : G, S.t, !!S.on); c.setAttribute('aria-valuenow', S.t.toFixed(1)); });
    const f = i => S.on ? (level(T(i), S.t) + 3).toFixed(0) : '−∞'; q('#pg').textContent = `${S.t.toFixed(1)}s · 稳态 ${f(0)} / 反例 ${f(1)} dB`;
    q('#walk').textContent = S.on === 'walk' ? '⏸ 停' : '▶ 模拟走带'; B.querySelectorAll('.pb').forEach(b => { const on = S.on === b.dataset.p; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  };
  const halt = () => { S.on = null; cancelAnimationFrame(raf); silence(); };
  const tick = now => {
    if (!B.isConnected || !cs[0].isConnected) return halt();
    if (nd) S.t = nd.from + Math.max(0, ac.currentTime - nd.t0); else S.t += (now - last) / 1000 * 2; last = now; // 走带不出声，2 倍速
    if (S.t >= D) { S.t = 0; halt(); frame(); return; }
    frame(); raf = requestAnimationFrame(tick);
  };
  const go = async k => {
    if (busy) return; if (S.on === k) { halt(); frame(); return; }
    cancelAnimationFrame(raf); silence();
    if (k !== 'walk') { busy = 1; try { await load(); } catch (e) { busy = 0; S.on = null; frame(); KIT.toast('这台设备放不了声音'); return; } busy = 0; if (!cs[0].isConnected) return; sound(k === 'S' ? 'S' : S.bad, S.t); }
    S.on = k; last = performance.now(); raf = requestAnimationFrame(tick);
  };
  const seek = t => { S.t = clamp(t, 0, D - .05); if (nd) sound(S.on === 'S' ? 'S' : S.bad, S.t); frame(); };
  q('#walk').onclick = () => go('walk'); B.querySelectorAll('.pb').forEach(b => b.onclick = () => go(b.dataset.p));
  cs.forEach(c => { c.onpointerdown = e => { const r = c.getBoundingClientRect(), k = c.clientWidth / r.width, x = (e.clientX - r.left) * k, y = (e.clientY - r.top) * k; if (S.view === 'radar') { let a = Math.atan2(y - c.clientHeight / 2, x - c.clientWidth / 2) + Math.PI / 2; if (a < 0) a += Math.PI * 2; seek(a / Math.PI / 2 * D); } else seek((x - L0) / (c.clientWidth - L0 - R0) * D); }; c.onkeydown = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); seek(S.t + d); } }; });
  const sg = (id, fn) => q(id).onclick = e => { const b = e.target.closest('button'); if (!b) return; q(id).querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); fn(b.dataset.k); paint(); };
  sg('#vw', k => S.view = k); sg('#bd', k => { S.bad = k; if (nd && S.on === 'X') sound(k, S.t); });
  q('#vl').oninput = e => { S.vol = e.target.value / 100; if (nd) nd.out.gain.setTargetAtTime(S.vol, ac.currentTime, .03); };
  const ro = new ResizeObserver(frame); ro.observe(cs[0]); paint();
  stop = () => { halt(); ro.disconnect(); };
}

// ================= 剪辑节奏 =================
// 每条规则：推荐的样子 + 三个（或四个）典型剪坏的样子。参数：时长、每秒几刀、最长静屏 %、尾板秒数
const Z = {
  'A·AEO': { say: '少切镜，但画面里每 3–5 秒要有点动静。', good: [24, .06, 14, 1.8], du: null, cu: [0, .1], ho: [0, 20] },
  'B·AEO': { say: '短片，少切，给一段完整展示的时间。', good: [21, .05, 26, 1.8], du: [10, 25], cu: [0, .1], ho: [20, 40] },
  'A·VO': { say: '短片，真人自然讲，不用刻意僵住。', good: [20, .08, 30, 1.8], du: [16, 25], cu: null, ho: [20, 40] },
  'B·VO': { say: '长片，适度切镜，把额度、流程、场景讲清楚。', good: [39, .15, 24, 1.8], du: [35, 45], cu: [.1, .2], ho: null }
};
const BADC = r => { const g = Z[r].good; return [['freeze', '僵屏', [g[0], .04, 52, 1.8]], ['chop', '碎切', [g[0], .3, 6, 1.8]], ['tail', '尾板拖沓', [g[0], g[1], g[2], 5]], ...(Z[r].du ? [['len', g[0] > 30 ? '太短' : '太长', [g[0] > 30 ? 17 : 44, g[1], g[2], 1.8]]] : [])]; };
const C = { rule: 'A·AEO', bad: 'freeze', p: null, t: 0, sp: 4, on: 0 };
const AD = [[10, 0], [2, 1], [16, 2], [4, 0], [22, 1], [9, 0], [13, 1], [6, 1], [19, 1], [31, 4], [8, 1], [20, 4], [3, 3], [0, 1]].map(([a, k]) => `../lci/frames/a${String(a).padStart(2, '0')}_${k}.webp`);
// 由四个参数排出一条片子：镜头、最长那段静屏、有动静的点、尾板
function plan([du, cu, ho, tl]) {
  const body = du - tl, n = Math.round(cu * du), hs = Math.min(ho / 100 * du, body - 1), h0 = clamp(body * .34, 1, body - hs), free = body - hs, cuts = [];
  for (let i = 1; i <= n; i++) { const p = free * i / (n + 1) + Math.sin(i * 7.3) * free / (n + 1) * .16; cuts.push(p < h0 ? p : p + hs); }
  const ev = []; for (let s = .8, i = 0; s < body - .6; s += 2.4 + (i++ % 3) * .5) if (s < h0 - .3 || s > h0 + hs) ev.push(s); if (hs > 1) ev.push(h0 + hs);
  return { du, body, tl, hs, h0, cuts, ev: ev.sort((a, b) => a - b), shots: [0, ...cuts, body].slice(0, -1).map((a, i, A) => [a, A[i + 1] ?? body]) };
}
const KEY = ['du', 'cu', 'ho', 'tl'];
const RNG = [['视频时长', 10, 55, 1, v => v + ' 秒'], ['切镜', 0, .35, .01, (v, p) => `${Math.round(v * p[0])} 刀`], ['最长一段不动', 0, 60, 1, (v, p) => (v / 100 * p[0]).toFixed(1) + ' 秒'], ['尾板', 0, 6, .1, v => (+v).toFixed(1) + ' 秒']];
const zone = (r, i) => i === 3 ? [1.5, 2] : Z[r][KEY[i]];
const okv = (r, i, v) => { const z = zone(r, i); return !z ? null : i === 3 ? v < 3 && v >= 1 : v >= z[0] && (i === 2 && z[0] === 0 ? v < z[1] : v <= z[1]); };
const TIP = { du: ['剪短一点', '时间不够讲清楚'], cu: ['切太碎，眼睛跟不上', '一个镜头到底，太闷'], ho: ['画面僵住了，加贴片或额度卡', '太碎，留一段完整展示'], tl: ['尾板别超过 2 秒，别静音', '尾板太短，看不清按钮'] };
function cut(B) {
  C.p = C.p || [...BADC(C.rule).find(x => x[0] === C.bad)[2]];
  const lane = c => `<div class="ln ${c}"><div class="mini"><img alt=""><span class="pop">$8,500</span><span class="frz"></span><span class="end">Descargar</span></div><div class="rl"><div class="ti"><b></b><span class="d"></span></div><div class="tlx"><div class="sh"></div><div class="mv"></div><i class="phd"></i></div></div></div>`;
  B.innerHTML = `<h2>剪辑节奏：什么时候切，什么时候得动一下</h2><p class="lede" id="say"></p>
  <div class="blk cmp"><div class="avh"><div><h3>两条时间轴对着看</h3><p>上面照着剪，下面是剪坏的样子。点走带，看左边两个小画面。</p></div><button class="btn pri" id="walk">▶ 走带</button></div>
  <div class="avt">${seg('ru', Object.keys(Z).map(k => [k, k.replace('·', ' 包 · ')]), C.rule)}<div class="seg" id="bc"></div></div>
  <div class="lanes">${lane('gd')}${lane('xx')}<div class="ax"></div></div>
  <div class="lgd"><span><i class="a"></i>镜头，缝就是切一刀</span><span><i class="b"></i>画面有动静</span><span><i class="c"></i>最长一段不动</span><span><i class="e"></i>尾板</span><span class="sp"></span>${seg('sp', [['1', '1 倍速'], ['4', '4 倍速']], String(C.sp))}</div></div>
  <div class="blk"><h3>自己拖一拖</h3><p>把圆点拖进绿色里，上面第二条会跟着变。</p><div class="rgs">${RNG.map(([n, a, b, s], i) => `<div class="rg"><label for="rg${i}">${n}</label><div class="rgt"><i></i><input id="rg${i}" type="range" min="${a}" max="${b}" step="${s}" data-i="${i}"></div><b></b><span></span></div>`).join('')}</div></div>`;
  const q = s => B.querySelector(s), ln = [...B.querySelectorAll('.ln')], P = [null, null]; let raf = 0, last = 0, max = 30;
  const build = () => {
    P[0] = plan(Z[C.rule].good); P[1] = plan(C.p); max = Math.max(P[0].du, P[1].du);
    const w = s => (s / max * 100).toFixed(2) + '%', z = Z[C.rule], bad = BADC(C.rule);
    q('#say').innerHTML = `<b>${C.rule.replace('·', ' 包 · ')}</b>：${z.say}`;
    q('#bc').innerHTML = bad.map(([k, n]) => `<button data-k="${k}" class="${k === C.bad ? 'on' : ''}">反例 · ${n}</button>`).join('') + (C.bad ? '' : '<button class="on">自己调的</button>');
    P.forEach((p, i) => {
      const good = !i, v = i ? C.p : z.good, wrong = KEY.map((_, k) => okv(C.rule, k, v[k]) === false), allOk = !wrong.includes(true);
      ln[i].classList.toggle('fine', allOk);
      ln[i].querySelector('.ti b').textContent = good ? '✅ 照这样剪' : allOk ? '✅ 这样也行' : `❌ ${C.bad ? '反例 · ' + bad.find(x => x[0] === C.bad)[1] : '还差一点'}`;
      ln[i].querySelector('.d').textContent = `${p.du} 秒 · ${p.cuts.length} 刀 · 最长 ${p.hs.toFixed(1)} 秒不动 · 尾板 ${p.tl.toFixed(1)} 秒`;
      ln[i].querySelector('.sh').innerHTML = p.shots.map(([a, b], k) => `<span style="left:${w(a)};width:calc(${w(b - a)} - 2px);background-image:url(${AD[k % AD.length]})"></span>`).join('') + `<span class="tail ${wrong[3] ? 'no' : ''}" style="left:${w(p.body)};width:${w(p.tl)}"></span>`;
      ln[i].querySelector('.mv').innerHTML = p.ev.map(s => `<i style="left:${w(s)};width:${w(Math.min(1, p.body - s))}"></i>`).join('') + (p.hs > .5 ? `<em class="${wrong[2] ? 'no' : ''}" style="left:${w(p.h0)};width:${w(p.hs)}">${p.hs / max > .09 ? p.hs.toFixed(1) + 's 不动' : ''}</em>` : '');
    });
    q('.ax').innerHTML = Array.from({ length: Math.floor(max / 5) + 1 }, (_, i) => `<span style="left:${w(i * 5)}">${i * 5}s</span>`).join('');
    B.querySelectorAll('.rg').forEach((g, i) => { const [, a, b, , f] = RNG[i], zz = zone(C.rule, i), o = okv(C.rule, i, C.p[i]), pc = x => clamp((x - a) / (b - a), 0, 1) * 100; g.querySelector('input').value = C.p[i]; const bar = g.querySelector('i'); bar.style.left = zz ? pc(zz[0]) + '%' : 0; bar.style.width = zz ? pc(zz[1]) - pc(zz[0]) + '%' : 0; g.className = 'rg ' + (o === false ? 'no' : o ? 'yes' : ''); g.querySelector('b').textContent = f(C.p[i], C.p); g.querySelector('span').textContent = o === null ? '这个方向不卡' : o ? '✅' : '❌ ' + TIP[KEY[i]][C.p[i] > zz[1] || (i === 2 && C.p[i] >= zz[1]) ? 0 : 1]; });
    frame();
  };
  const frame = () => {
    P.forEach((p, i) => {
      const t = Math.min(C.t, p.du), m = ln[i].querySelector('.mini'), k = p.shots.findIndex(([a, b]) => t >= a && t < b), end = t >= p.body, im = m.querySelector('img'), src = AD[(k < 0 ? p.shots.length - 1 : k) % AD.length];
      if (im.getAttribute('src') !== src) im.src = src;
      const e = p.ev.filter(s => s <= t).pop(), hot = e !== undefined && t - e < 1, still = !end && t >= p.h0 && t < p.h0 + p.hs;
      m.classList.toggle('hot', hot && !still && !end); m.classList.toggle('still', still); m.classList.toggle('tail', end); m.classList.toggle('done', C.t > p.du);
      m.querySelector('.frz').textContent = still ? `没动 ${(t - p.h0).toFixed(1)}s` : ''; ln[i].querySelector('.phd').style.left = t / max * 100 + '%';
    });
    q('#walk').textContent = C.on ? '⏸ 停' : '▶ 走带';
  };
  const halt = () => { C.on = 0; cancelAnimationFrame(raf); };
  const tick = now => { if (!ln[0].isConnected) return halt(); C.t += (now - last) / 1000 * C.sp; last = now; if (C.t >= max) { C.t = 0; halt(); frame(); return; } frame(); raf = requestAnimationFrame(tick); };
  q('#walk').onclick = () => { if (C.on) { halt(); frame(); return; } C.on = 1; last = performance.now(); raf = requestAnimationFrame(tick); };
  B.querySelectorAll('.tlx').forEach(x => x.onpointerdown = e => { const r = x.getBoundingClientRect(); C.t = clamp((e.clientX - r.left) / r.width * max, 0, max - .05); frame(); });
  const pick = (id, fn) => q(id).onclick = e => { const b = e.target.closest('[data-k]'); if (!b) return; q(id).querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); fn(b.dataset.k); build(); };
  const setBad = k => { const L = BADC(C.rule), x = L.find(y => y[0] === k) || L[0]; C.bad = x[0]; C.p = [...x[2]]; C.t = 0; };
  pick('#ru', k => { C.rule = k; setBad(C.bad); }); pick('#bc', setBad); pick('#sp', k => C.sp = +k);
  B.querySelectorAll('.rg input').forEach(i => i.oninput = () => { C.p[+i.dataset.i] = +i.value; C.bad = null; build(); });
  build(); stop = halt;
}
return { lufs, cut, stop: () => { stop(); stop = () => {}; } };
})();
