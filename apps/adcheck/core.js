// 广告体检的算法部分，不碰页面：拆 MP4、量响度、找人声、找切点。浏览器和 Node 都能跑。

// ---------- 拆 MP4 / MOV：只读索引，不解码。拆不了就返回 null，页面改用播放的办法 ----------
export function demux(buf) {
  const dv = new DataView(buf), N = buf.byteLength;
  const cc = p => String.fromCharCode(dv.getUint8(p), dv.getUint8(p + 1), dv.getUint8(p + 2), dv.getUint8(p + 3));
  const boxes = (a, b) => {
    const r = []; let p = a;
    while (p + 8 <= b) {
      let n = dv.getUint32(p), h = 8; const k = cc(p + 4);
      if (n === 1) { n = Number(dv.getBigUint64(p + 8)); h = 16; } else if (n === 0) n = b - p;
      if (n < h) break;
      r.push({ k, a: p + h, b: Math.min(p + n, b) }); p += n;
    }
    return r;
  };
  const kid = (x, k) => x && boxes(x.a, x.b).find(y => y.k === k);
  const top = boxes(0, N), moov = top.find(x => x.k === 'moov');
  if (!moov || top.some(x => x.k === 'moof')) return null;
  const out = { audio: null, video: null, brand: top[0] && top[0].k === 'ftyp' ? cc(top[0].a).trim() : '' };
  const mvhd = kid(moov, 'mvhd'), movieScale = mvhd ? dv.getUint32(mvhd.a + (dv.getUint8(mvhd.a) ? 20 : 12)) : 1000;
  for (const trak of boxes(moov.a, moov.b).filter(x => x.k === 'trak')) {
    const mdia = kid(trak, 'mdia'), hd = kid(mdia, 'hdlr'), stbl = kid(kid(mdia, 'minf'), 'stbl'), md = kid(mdia, 'mdhd');
    if (!hd || !stbl || !md) continue;
    const type = cc(hd.a + 8), v1 = dv.getUint8(md.a), scale = dv.getUint32(md.a + (v1 ? 20 : 12));
    const stsd = kid(stbl, 'stsd'), ent = stsd && boxes(stsd.a + 8, stsd.b)[0]; if (!ent) continue;
    const full = k => { const x = kid(stbl, k); return x ? { n: dv.getUint32(x.a + 4), p: x.a + 8, x } : null; };
    const sz = full('stsz'); if (!sz) continue;
    const fixed = sz.n, count = dv.getUint32(sz.p), sizeAt = i => fixed || dv.getUint32(sz.p + 4 + i * 4);
    let bytes = 0; for (let i = 0; i < count; i++) bytes += sizeAt(i);
    if (type === 'soun' && !out.audio) {
      out.audio = { codec: ent.k, channels: dv.getUint16(ent.a + 16), rate: dv.getUint32(ent.a + 24) >>> 16, bytes }; continue;
    }
    if (type !== 'vide' || out.video) continue;
    const width = dv.getUint16(ent.a + 24), height = dv.getUint16(ent.a + 26), conf = boxes(ent.a + 78, ent.b).find(x => /^(avcC|hvcC|av1C|vpcC)$/.test(x.k));
    if (!conf) return null;
    const u = i => dv.getUint8(conf.a + i), hex = v => v.toString(16).padStart(2, '0'); let codec;
    if (conf.k === 'avcC') codec = `avc1.${hex(u(1))}${hex(u(2))}${hex(u(3))}`;
    else if (conf.k === 'hvcC') {
      let c = dv.getUint32(conf.a + 2), rev = 0; for (let i = 0; i < 32; i++) { rev = (rev << 1 | c & 1) >>> 0; c >>>= 1; }
      const cons = []; for (let i = 6; i < 12; i++) cons.push(u(i)); while (cons.length && !cons[cons.length - 1]) cons.pop();
      codec = `${ent.k}.${['', 'A', 'B', 'C'][u(1) >> 6]}${u(1) & 31}.${rev.toString(16)}.${u(1) & 32 ? 'H' : 'L'}${u(12)}${cons.map(x => '.' + x.toString(16)).join('')}`;
    } else if (conf.k === 'av1C') codec = `av01.${u(1) >> 5}.${String(u(1) & 31).padStart(2, '0')}${u(2) & 128 ? 'H' : 'M'}.${u(2) & 64 ? (u(2) & 32 ? '12' : '10') : '08'}`;
    else codec = `vp09.${String(u(4)).padStart(2, '0')}.${String(u(5)).padStart(2, '0')}.${String(u(6) >> 4).padStart(2, '0')}`;
    // 旋转：手机竖着拍的视频，画面是横着存的，靠矩阵转过来
    const tk = kid(trak, 'tkhd'), m = tk.a + (dv.getUint8(tk.a) ? 52 : 40), rot = (Math.round(Math.atan2(dv.getInt32(m + 4), dv.getInt32(m)) * 180 / Math.PI) + 360) % 360;
    const dts = new Float64Array(count), pts = new Float64Array(count), off = new Float64Array(count), key = new Uint8Array(count);
    const stts = full('stts'); let i = 0, t = 0;
    for (let e = 0; e < stts.n; e++) { const c = dv.getUint32(stts.p + e * 8), d = dv.getUint32(stts.p + e * 8 + 4); for (let j = 0; j < c && i < count; j++) { dts[i++] = t; t += d; } }
    const total = t; pts.set(dts);
    const ctts = full('ctts'); if (ctts) { i = 0; for (let e = 0; e < ctts.n; e++) { const c = dv.getUint32(ctts.p + e * 8), d = dv.getInt32(ctts.p + e * 8 + 4); for (let j = 0; j < c && i < count; j++, i++) pts[i] += d; } }
    const stss = full('stss'); if (stss) for (let e = 0; e < stss.n; e++) key[dv.getUint32(stss.p + e * 4) - 1] = 1; else key.fill(1);
    const co = full('stco'), c64 = co ? null : full('co64'), chunks = (co || c64).n, chunkAt = c => co ? dv.getUint32(co.p + c * 4) : Number(dv.getBigUint64(c64.p + c * 8));
    const sc = full('stsc'); i = 0;
    for (let e = 0; e < sc.n; e++) {
      const first = dv.getUint32(sc.p + e * 12) - 1, per = dv.getUint32(sc.p + e * 12 + 4), last = e + 1 < sc.n ? dv.getUint32(sc.p + e * 12 + 12) - 1 : chunks;
      for (let c = first; c < last; c++) { let p = chunkAt(c); for (let j = 0; j < per && i < count; j++, i++) { off[i] = p; p += sizeAt(i); } }
    }
    // 剪辑表：真正从哪一刻开始放
    const el = kid(kid(trak, 'edts'), 'elst'); let start = 0;
    if (el) { const v = dv.getUint8(el.a), n = dv.getUint32(el.a + 4), w = v ? 20 : 12; for (let e = 0; e < n; e++) { const p = el.a + 8 + e * w, d = v ? Number(dv.getBigUint64(p)) : dv.getUint32(p), mt = v ? Number(dv.getBigInt64(p + 8)) : dv.getInt32(p + 4); if (mt === -1) start -= d / movieScale * scale; else { start += mt; break; } } }
    out.video = { codec, fourcc: ent.k, width, height, rot, count, bytes, scale, duration: total / scale, fps: count / (total / scale), description: new Uint8Array(buf, conf.a, conf.b - conf.a), dts, key, off, size: sizeAt, time: j => (pts[j] - start) / scale };
  }
  return out.video ? out : null;
}

// ---------- 响度：ITU-R BS.1770 / EBU R128 ----------
export function loudness(ch, fs) {
  const n = ch[0].length, hop = Math.round(fs * .1);
  // K 计权两级滤波，系数按采样率现算
  const K1 = Math.tan(Math.PI * 1681.974450955533 / fs), Q1 = .7071752369554196, Vh = 10 ** (3.999843853973347 / 20), Vb = Vh ** .4996667741545416, a0 = 1 + K1 / Q1 + K1 * K1;
  const p = [(Vh + Vb * K1 / Q1 + K1 * K1) / a0, 2 * (K1 * K1 - Vh) / a0, (Vh - Vb * K1 / Q1 + K1 * K1) / a0, 2 * (K1 * K1 - 1) / a0, (1 - K1 / Q1 + K1 * K1) / a0];
  const K2 = Math.tan(Math.PI * 38.13547087602444 / fs), Q2 = .5003270373238773, d0 = 1 + K2 / Q2 + K2 * K2, r1 = 2 * (K2 * K2 - 1) / d0, r2 = (1 - K2 / Q2 + K2 * K2) / d0;
  const steps = Math.floor(n / hop), e = new Float64Array(steps); let peak = 0;
  for (const x of ch.slice(0, 2)) {
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0, z1 = 0, z2 = 0;
    for (let s = 0, i = 0; s < steps; s++) {
      let q = 0;
      for (const end = i + hop; i < end; i++) {
        const v = x[i], y = p[0] * v + p[1] * x1 + p[2] * x2 - p[3] * y1 - p[4] * y2, z = y - 2 * y1 + y2 - r1 * z1 - r2 * z2;
        x2 = x1; x1 = v; y2 = y1; y1 = y; z2 = z1; z1 = z; q += z * z;
      }
      e[s] += q / hop;
    }
    peak = Math.max(peak, truePeak(x));
  }
  const lu = v => -.691 + 10 * Math.log10(v + 1e-20), win = k => { const r = []; let s = 0; for (let i = 0; i < steps; i++) { s += e[i]; if (i >= k) s -= e[i - k]; if (i >= k - 1) r.push(Math.max(0, s / k)); } return r; };
  const mean = a => a.reduce((s, v) => s + v, 0) / (a.length || 1);
  const m = win(4), abs = m.filter(v => lu(v) > -70), gate = lu(mean(abs)) - 10, kept = abs.filter(v => lu(v) > gate);
  const st = win(30).filter(v => lu(v) > -70), g2 = lu(mean(st)) - 20, sl = st.map(lu).filter(v => v > g2).sort((a, b) => a - b), at = q => sl[Math.round((sl.length - 1) * q)];
  return { I: kept.length ? lu(mean(kept)) : -Infinity, TP: 20 * Math.log10(peak + 1e-12), LRA: sl.length ? at(.95) - at(.1) : 0, thresh: abs.length ? gate : -70, curve: Float32Array.from(m, v => Math.max(-70, lu(v))), hop: .1 };
}
// 真峰值：4 倍过采样，抓得到两个采样点中间冒出来的尖
function truePeak(x) {
  const T = 12, F = []; for (let f = 1; f < 4; f++) { const h = new Float64Array(T); let s = 0; for (let k = 0; k < T; k++) { const t = k - T / 2 + 1 - f / 4, w = .5 + .5 * Math.cos(Math.PI * t / (T / 2 + .25)); h[k] = (Math.abs(t) < 1e-9 ? 1 : Math.sin(Math.PI * t) / (Math.PI * t)) * w; s += h[k]; } F.push(h.map(v => v / s)); }
  let p = 0; for (let i = 0; i < x.length; i++) { const v = Math.abs(x[i]); if (v > p) p = v; }
  const floor = p * .6;
  for (let i = T; i < x.length - T; i++) { if (Math.abs(x[i]) < floor) continue; for (const h of F) { let v = 0; for (let k = 0; k < T; k++) v += h[k] * x[i + k - T / 2 + 1]; v = Math.abs(v); if (v > p) p = v; } }
  return p;
}

// ---------- 人声：Silero VAD v6（MIT），手写前向，16 kHz 单声道，每 32 毫秒给一个概率 ----------
export class Voice {
  constructor(bin) {
    const half = new Uint16Array(bin), L = [[128, 129, 3], [128], [64, 128, 3], [64], [64, 64, 3], [64], [128, 64, 3], [128], [128], [1], [512, 128], [512, 128], [1024]];
    let p = 0; this.w = L.map(d => { const n = d.reduce((a, b) => a * b), f = new Float32Array(n); for (let i = 0; i < n; i++) { const h = half[p++], s = h >> 15 ? -1 : 1, e = h >> 10 & 31, m = h & 1023; f[i] = s * (e ? 2 ** (e - 15) * (1 + m / 1024) : 2 ** -14 * (m / 1024)); } return f; });
    this.cos = new Float32Array(129 * 256); this.sin = new Float32Array(129 * 256);
    for (let k = 0; k < 129; k++) for (let i = 0; i < 256; i++) { const w = .5 - .5 * Math.cos(2 * Math.PI * i / 256), a = 2 * Math.PI * k * i / 256; this.cos[k * 256 + i] = w * Math.cos(a); this.sin[k * 256 + i] = -w * Math.sin(a); }
    this.reset();
  }
  reset() { this.h = new Float32Array(128); this.c = new Float32Array(128); }
  conv(x, ci, n, w, b, co, stride) { // 核宽 3，两边各补 1
    const m = Math.floor((n - 1) / stride) + 1, y = new Float32Array(co * m);
    for (let o = 0; o < co; o++) for (let t = 0; t < m; t++) {
      let v = b[o]; const c0 = t * stride - 1;
      for (let k = 0; k < 3; k++) { const q = c0 + k; if (q < 0 || q >= n) continue; for (let i = 0, wi = o * ci * 3 + k, xi = q; i < ci; i++, wi += 3, xi += n) v += w[wi] * x[xi]; }
      y[o * m + t] = v > 0 ? v : 0;
    }
    return y;
  }
  step(win) { // 576 个采样：前 64 个是上一段的尾巴
    const x = new Float32Array(704); x.set(win); for (let i = 0; i < 128; i++) x[576 + i] = win[574 - i];
    const mag = new Float32Array(129 * 4);
    for (let t = 0; t < 4; t++) for (let k = 0; k < 129; k++) { let a = 0, b = 0; const r = k * 256, s = t * 128; for (let i = 0; i < 256; i++) { const v = x[s + i]; a += v * this.cos[r + i]; b += v * this.sin[r + i]; } mag[k * 4 + t] = Math.sqrt(a * a + b * b); }
    const w = this.w; let y = this.conv(mag, 129, 4, w[0], w[1], 128, 1); y = this.conv(y, 128, 4, w[2], w[3], 64, 2); y = this.conv(y, 64, 2, w[4], w[5], 64, 2); y = this.conv(y, 64, 1, w[6], w[7], 128, 1);
    const W = w[10], R = w[11], B = w[12], H = this.h, C = this.c, g = new Float32Array(512), sg = v => 1 / (1 + Math.exp(-v));
    for (let o = 0; o < 512; o++) { let v = B[o] + B[512 + o]; const r = o * 128; for (let i = 0; i < 128; i++) v += W[r + i] * y[i] + R[r + i] * H[i]; g[o] = v; }
    let p = w[9][0]; // 门的顺序：输入、输出、遗忘、候选
    for (let i = 0; i < 128; i++) { C[i] = sg(g[256 + i]) * C[i] + sg(g[i]) * Math.tanh(g[384 + i]); H[i] = sg(g[128 + i]) * Math.tanh(C[i]); if (H[i] > 0) p += w[8][i] * H[i]; }
    return sg(p);
  }
  run(a, onp) { const n = Math.ceil(a.length / 512), out = new Float32Array(n), win = new Float32Array(576); this.reset(); for (let i = 0; i < n; i++) { win.copyWithin(0, 512); win.fill(0, 64); win.set(a.subarray(i * 512, i * 512 + 512), 64); out[i] = this.step(win); if (onp && i % 200 === 0) onp(i / n); } return out; }
}
// 概率连成一段一段的话：短于 0.25 秒的不算，停顿不到 0.3 秒的接起来
export function talk(prob, dur) {
  const T = .032, r = []; let on = -1, quiet = 0;
  for (let i = 0; i <= prob.length; i++) {
    const v = i < prob.length ? prob[i] : 0;
    if (on < 0) { if (v >= .5) { on = i; quiet = 0; } } else if (v < .35) { if (++quiet >= 10 || i >= prob.length) { r.push([on, i - quiet + 1]); on = -1; } } else quiet = 0;
  }
  if (on >= 0) r.push([on, prob.length]);
  return r.map(([a, b]) => [a * T, Math.min(b * T, dur)]).filter(([a, b]) => b - a >= .25);
}

// ---------- 切点：每一帧缩成小图，跟上一帧比差多少、颜色分布变了多少，再跟前后几帧的平常水平比 ----------
// kind 2 = 换镜头；1 = 小跳切（人和背景没换，姿势或画面局部跳了一下）
export function cuts(src, dur) {
  const diff = (a, b) => { let s = 0; const p = a.px, q = b.px; for (let i = 0; i < p.length; i++) { const v = p[i] - q[i]; s += v < 0 ? -v : v; } return s / p.length; };
  const hist = f => { const h = new Float32Array(512), p = f.px, k = 3 / p.length; for (let i = 0; i < p.length; i += 3) h[(p[i] >> 5) * 64 + (p[i + 1] >> 5) * 8 + (p[i + 2] >> 5)] += k; return h; };
  // 先去掉重复帧：低帧率素材封进高帧率视频里，一半是重的，会把「平常水平」拉低
  const f = [], d = []; for (const x of src) { const v = f.length ? diff(x, f[f.length - 1]) : 0; if (!f.length || v > .35) { f.push(x); d.push(v); } }
  const n = f.length, at = [];
  for (let i = 1; i < n; i++) {
    if (d[i] < 17) continue;
    let s = 0, k = 0, top = true; for (let j = Math.max(1, i - 6); j <= Math.min(n - 1, i + 6); j++) if (j !== i && Math.abs(f[j].t - f[i].t) < .5) { s += d[j]; k++; if (Math.abs(j - i) < 4 && d[j] > d[i]) top = false; }
    const r = d[i] / (s / (k || 1) + 1); if (!top || r < 2.5) continue;
    // 闪一下又回到原来的画面，不算切
    if (i + 3 < n && f[i + 3].t - f[i].t < .4 && Math.min(diff(f[i + 2], f[i - 1]), diff(f[i + 3], f[i - 1])) < d[i] * .35) continue;
    const a = hist(f[i - 1]), b = hist(f[i]); let h = 0; for (let q = 0; q < 512; q++) h += Math.abs(a[q] - b[q]) / 2;
    at.push({ t: f[i].t, kind: h >= .3 || d[i] >= 40 ? 2 : 1 });
  }
  const all = [0, ...at.map(x => x.t)];
  return { at, shots: all.map((a, i) => [a, i + 1 < all.length ? all[i + 1] : dur]) };
}
export const luma = px => { let s = 0; for (let i = 0; i < px.length; i += 3) s += .2126 * px[i] + .7152 * px[i + 1] + .0722 * px[i + 2]; return s / (px.length / 3); };
