// 海鸥的声音。调度和声学模型来自 Jax 的「Ferrol 夜航自然声景台」：
// 一只领叫，附近几只接力，底下垫着远处鸥群的录音；每一声按距离做空气吸收、关窗隔音、街道立面回声。
// 位置只是示意的方向和距离（米，已取整、镜像），不对应真实地址。
(() => {
'use strict';
const BASE = ((document.currentScript && document.currentScript.src) || location.href).replace(/flock\.js.*$/, '') + 'gulls/';
// id | 种类 | 时长（秒）。l 领叫 r 应答 p 成片 f 远处底声 d 飘过。前面的先下载
const FILES = `322855-v4-0 l,976583-v4-2 l,462462-v4-0 r,976583-v4-3 r,1002938-v4-2 r,776692-v4-1 r,976583-v4-0 r,98479-v4-0 r,191738-v4-0 r,322855-v4-2 r,1002938-v4-0 r,462462-1 f,798340-0 p,776692-v4-2 l,976583-v4-10 l,322855-v4-1 l,73497-0 l,541304-v4-0 l,
322855-v4-3 r,776692-v4-0 r,776692-v4-3 r,1002938-v4-1 r,1002938-v4-3 r,1002938-v4-4 r,976583-v4-1 r,976583-v4-4 r,976583-v4-5 r,976583-v4-6 r,976583-v4-7 r,976583-v4-8 r,976583-v4-9 r,976583-v4-11 r,976583-v4-12 r,976583-v4-13 r,976583-v4-14 r,976583-v4-15 r,976583-v4-16 r,976583-v4-17 r,462462-v4-1 r,462462-v4-2 r,191738-v4-1 r,191738-v4-2 r,98479-v4-1 r,98479-v4-2 r,
976583-v4-18 d,976583-v4-19 d,976583-v4-20 d,462462-v4-3 d,462462-v4-4 d,462462-v4-5 d,191738-v4-3 d,191738-v4-4 d,191738-v4-5 d,191738-3 f,98479-0 p,317428-2 f,191738-0 p,462462-2 p,98479-2 f,98479-4 p,317428-3 f,191738-2 p,462462-4 f,98479-3 p,191738-1 p,462462-3 p,98479-1 p,191738-4 p,462462-0 p`
  .split(/,\s*/).map(q => { const [id, k] = q.trim().split(' '); return { id, source: id.split('-')[0], kind: { l: 'lead', r: 'reply', p: 'pack', f: 'floor', d: 'drift' }[k] }; });
const FIRST = 13, LIGHT = 53; // 头一批够开口；省流量时只下到 LIGHT

const { hypot, PI, min, max } = Math, clamp = (v, a, b) => min(b, max(a, v)), range = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
const at = (d, deg) => [d * Math.cos(deg * PI / 180), d * Math.sin(deg * PI / 180)];
const groups = [[230, 100, 11, 15, .21, 'mid'], [240, 180, 9, 11, .25, 'mid'], [370, -120, 8, 10, .21, 'mid'], [770, -130, 8, 13, .45, 'far'], [900, 0, 5, 10, .24, 'far'], [1640, 25, 7, 12, .5, 'horizon'], [460, 50, 11, 8, .32, 'far']]
  .map(([d, a, z, n, edge, role], i) => ({ id: i + 1, xy: at(d, a), z, n, edge, role, next: -Infinity }));
const VOL = .33, LAYER = .85, STREET = .64, QUIET = 180;
const AIR = [.4, 1, 1.9, 3.7, 9.7, 32.8, 117], FREQ = [125, 250, 500, 1000, 2000, 4000, 8000], WINDOW = [16, 19, 23, 26, 28, 33, 38]; // 关着窗听
const dB = L => 10 ** (L / 20), pan = (x, y) => .88 * x / max(1, hypot(x, y));

let ac, out, bus, conv, running = false, timer = 0, epoch = 0, loading = null, plain = false, buffers = [];
let used = new Map(), history = [], tails = [], lastGroup = null, floor = [], nextWave = Infinity, pending = [], active = new Map(), light = false, answered = -1e9, dry = false; // dry：离线渲染核对时用

function attach(context, dest) {
  if (ac === context) return; ac = context;
  bus = ac.createGain(); bus.gain.value = VOL * .82;
  const lim = ac.createDynamicsCompressor(); lim.threshold.value = -16; lim.knee.value = 8; lim.ratio.value = 8; lim.attack.value = .004; lim.release.value = .29;
  out = ac.createGain(); out.gain.value = 0; bus.connect(lim).connect(out).connect(dest || ac.destination);
  conv = ac.createConvolver(); conv.normalize = false; conv.buffer = impulse(); conv.connect(bus);
  light = (navigator.hardwareConcurrency || 4) <= 4; // 手机和老机器少算几条回声
}
// 街谷余音：90 个稀疏的早期反射
function impulse() {
  const b = ac.createBuffer(1, Math.ceil(ac.sampleRate * 1.45), ac.sampleRate), v = b.getChannelData(0); let seed = 79014, d = .064;
  const rr = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  for (let k = 0; k < 90; k++) { d += .005 + .02 * rr() + k * .00004; const tap = Math.floor(d * ac.sampleRate), a = (rr() < .5 ? -1 : 1) * Math.exp(-d / .34) * (.14 + .21 * rr()); if (tap + 68 >= v.length) break; for (let j = 0; j < 68; j++) v[tap + j] += a * Math.exp(-j / 16) * Math.sin(PI * j / 69); }
  return b;
}

// ---------- 下载 ----------
async function one(f) {
  if (f.b) return f; const url = BASE + f.id + '.mp3';
  const r = await fetch(url); if (!r.ok) throw Error(f.id); f.b = await ac.decodeAudioData(await r.arrayBuffer()); buffers.push(f); return f;
}
function load() {
  return loading ??= (async () => {
    const net = navigator.connection || {}, stopAt = net.saveData || /2g|3g/.test(net.effectiveType || '') ? LIGHT : FILES.length;
    const got = await Promise.allSettled(FILES.slice(0, FIRST).map(one));
    if (!got.some(r => r.status === 'fulfilled')) { if (location.protocol === 'file:') { plain = true; return true; } loading = null; return false; }
    (async () => { let i = FIRST; const lane = async () => { while (i < stopAt) { const f = FILES[i++]; try { await one(f); } catch {} } }; await Promise.all([lane(), lane(), lane()]); })();
    return true;
  })();
}

// ---------- 传播 ----------
function propagation(x, y, z, edge) {
  const d = hypot(x, y, z - 1.15);
  return { d, path: 20 * Math.log10(max(1, d / 105)), loss: AIR.map((v, i) => v * max(0, d - 20) / 1000 + (edge > 0 ? min(22, 10 * Math.log10(3 + 20 * edge * FREQ[i] / 343)) : 0) + WINDOW[i]) };
}
const node = (type, set, nodes) => { const n = ac['create' + type](...(type === 'Delay' ? [max(.08, set.delayTime + .04)] : [])); for (const k in set) typeof set[k] === 'string' ? (n[k] = set[k]) : (n[k].value = set[k]); nodes.push(n); return n; };
const WALLS = [[[-120, 170], [110, 160]], [[-110, 70], [100, 60]], [[-110, 70], [-140, -150]], [[100, 120], [140, -160]], [[-270, 180], [-240, -130]], [[250, 220], [190, -160]], [[-280, -210], [140, -210]], [[-180, 280], [210, 270]], [[160, -210], [270, -200]]];
function facades(x, y) {
  const o = [];
  for (const [[ax, ay], [bx, by]] of WALLS) {
    const ux = bx - ax, uy = by - ay, len = hypot(ux, uy), nx = -uy / len, ny = ux / len, ds = (x - ax) * nx + (y - ay) * ny, dr = -ax * nx - ay * ny; if (ds * dr <= 0) continue;
    const f = dr / (dr + ds), rx = (x - 2 * ds * nx) * f, ry = (y - 2 * ds * ny) * f, u = ((rx - ax) * ux + (ry - ay) * uy) / (len * len); if (u < 0 || u > 1) continue;
    const delta = hypot(x - rx, y - ry) + hypot(rx, ry) - hypot(x, y); if (delta > 11 && delta < 270) o.push({ rx, ry, delta, inc: clamp(hypot(rx, ry) > 0 ? Math.abs((rx * nx + ry * ny) / hypot(rx, ry)) : .35, .2, 1) });
  }
  return o.sort((a, b) => a.delta - b.delta).filter((v, i, a) => !i || v.delta - a[i - 1].delta > 10).slice(0, light ? 1 : 3);
}
function spatial(e) {
  if (!e || (!dry && active.size >= (light ? 20 : 37))) return;
  const { m, kind, t: when, x, y, z, s, rate, level } = e, src = ac.createBufferSource(), nodes = [src]; src.buffer = s.b; src.playbackRate.value = rate;
  const hp = node('BiquadFilter', { type: 'highpass', frequency: 300, Q: .55 }, nodes), phrase = node('Gain', { gain: 0 }, nodes);
  const tail = kind === 'floor' || kind === 'drift', dur = s.b.duration / rate, t = max(when, ac.currentTime + .016), a = kind === 'drift' ? .17 : tail ? .6 : kind === 'pack' ? .43 : .07, b = kind === 'drift' ? .42 : tail ? 1.15 : kind === 'pack' ? 1.5 : .14;
  phrase.gain.setValueAtTime(0, t); phrase.gain.linearRampToValueAtTime(1, t + min(a, dur * .23)); phrase.gain.setValueAtTime(1, t + max(dur * .46, dur - b)); phrase.gain.linearRampToValueAtTime(0, t + dur);
  src.connect(phrase).connect(hp);
  const near = max(0, 1 - hypot(x, y) / 485), trim = tail ? (m.role === 'horizon' ? 1.7 : 1.52) * 1.84 : 1, gain = 9.5 * { lead: .63, reply: .48, floor: .47, drift: .26, pack: .5 }[kind] * level * trim * LAYER;
  const q = propagation(x, y, z, m.edge), low = dB(15 - q.loss[0] - q.path), first = q.d / 343;
  // 直达声：按频段一级级压高频
  let n = node('Gain', { gain: gain * (1 - .23 * near) * low }, nodes); hp.connect(node('Delay', { delayTime: first }, nodes)).connect(n);
  for (let i = 1; i < 7; i++) { const k = node('BiquadFilter', { type: 'highshelf', frequency: Math.sqrt(FREQ[i] * FREQ[i - 1]), gain: q.loss[i - 1] - q.loss[i] }, nodes); n.connect(k); n = k; }
  n.connect(node('StereoPanner', { pan: pan(x, y) }, nodes)).connect(bus);
  // 街道立面的几次反射，加一条余音
  if (kind !== 'drift' && (!tail || m.role !== 'horizon')) {
    for (const k of facades(x, y)) hp.connect(node('Delay', { delayTime: (q.d + k.delta) / 343 }, nodes)).connect(node('BiquadFilter', { type: 'lowpass', frequency: clamp(1480 / (1 + k.delta / 152), 570, 1480) }, nodes)).connect(node('Gain', { gain: gain * min(.45, .52 * k.inc) * STREET * low / (1 + k.delta / 185) }, nodes)).connect(node('StereoPanner', { pan: pan(k.rx, k.ry) }, nodes)).connect(bus);
    hp.connect(node('Delay', { delayTime: first }, nodes)).connect(node('BiquadFilter', { type: 'lowpass', frequency: 1020 }, nodes)).connect(node('Gain', { gain: gain * STREET * .66 * low }, nodes)).connect(conv);
  }
  hp.connect(node('BiquadFilter', { type: 'lowpass', frequency: 1170 }, nodes)).connect(node('Delay', { delayTime: (q.d + 6.1) / 343 }, nodes)).connect(node('Gain', { gain: gain * .13 * low }, nodes)).connect(node('StereoPanner', { pan: pan(x * .59 + 18, y * .61 + 12) }, nodes)).connect(bus);
  src.start(t); const dispose = () => { for (const k of nodes) k.disconnect(); active.delete(src); }; active.set(src, dispose);
  src.onended = () => setTimeout(dispose, (first + 1.53) * 1000);
  if (kind === 'lead') { const ep = epoch; setTimeout(() => { if (running && ep === epoch) document.dispatchEvent(new CustomEvent('gull-call', { detail: { pan: pan(x, y) } })); }, max(0, t + first - ac.currentTime) * 1000); }
}

// ---------- 谁先叫、谁接 ----------
function bankFor(kind, t) {
  const gap = { lead: 40, reply: 65, pack: 92, floor: 60, drift: 29 }[kind], ago = s => t - (used.get(s.id) ?? -1e5);
  const bank = buffers.filter(s => s.kind === kind && ago(s) > gap), recent = history.slice(kind === 'reply' ? -2 : -3), fresh = bank.filter(s => !recent.includes(s.source));
  const s = pick(fresh.length ? fresh : bank) || (kind === 'floor' && pick(buffers.filter(s => s.kind === kind && ago(s) > 40))); if (!s) return;
  used.set(s.id, t); history.push(s.source); if (history.length > 12) history.shift(); return s;
}
function event(m, kind, t, level, dx = 0, dy = 0) {
  const s = bankFor(kind, t); if (!s) return null; let x = m.xy[0] + dx, y = m.xy[1] + dy; const d = hypot(x, y); if (d < QUIET) { x *= QUIET / d; y *= QUIET / d; }
  return { m, kind, t, s, level, x, y, z: m.z + range(-1, 2), rate: range(.971, 1.029) };
}
function distant(t, i) {
  const far = groups.filter(g => g.role === 'far'), zones = i === 0 || Math.random() < .85 ? far : far.concat(groups.filter(g => g.role === 'horizon')), g = pick(zones.filter(z => z.id !== tails[i] && z.id !== tails[1 - i])) || pick(zones); tails[i] = g.id;
  const e = event(g, 'floor', t, i ? .59 : .8, range(-26, 26), range(-26, 26)) || event(g, 'pack', t, i ? .39 : .54); if (!e) return 1.4; spatial(e);
  return max(3.4, e.s.b.duration / e.rate + hypot(e.x, e.y, e.z) / 343 - range(3.65, 5));
}
function murmur(t) { const pool = groups.filter(g => { const d = hypot(...g.xy); return d >= 390 && d <= 1150; }), g = pick(pool.filter(z => z.id !== tails[2])) || pick(pool); tails[2] = g.id; spatial(event(g, 'drift', t, range(.83, 1), range(-27, 27), range(-27, 27))); return range(4.2, 6.4); }
function wave(t, noLead) {
  const ok = (r, g) => r(g) && g.next < t && g !== lastGroup, mid = groups.filter(g => ok(z => z.role === 'mid', g)), ready = groups.filter(g => ok(z => z.role !== 'horizon', g)), g = pick(mid.length ? mid : ready.length ? ready : groups.filter(g => g !== lastGroup)); lastGroup = g; g.next = t + range(29, 50);
  const o = [], w = min(35, 8 + g.n * 1.4), x = range(-w * .3, w * .3), y = range(-w * .3, w * .3); if (!noLead) o.push(event(g, 'lead', t, .93, x, y) || event(g, 'reply', t, .95, x, y));
  // 最近的几只先接上，到高潮再多几只
  const count = min(g.n - 1, Math.floor(range(5, 10))); let on = t + (noLead ? 0 : range(.55, 1.06));
  for (let i = 0; i < count; i++) { o.push(event(g, 'reply', on, (.57 + .23 * Math.sin(i / max(1, count - 1) * PI)) * range(.84, 1.05), range(-w, w), range(-w, w))); on += range(.44, .88) + (i >= Math.ceil(count * .6) ? range(.35, 1.45) : 0); }
  if (g.n >= 4) o.push(event(g, 'pack', t + range(1.1, 2.1), .76, range(-16, 16), range(-16, 16)));
  const other = pick(groups.filter(z => z !== g && z.role !== 'horizon' && hypot(z.xy[0] - g.xy[0], z.xy[1] - g.xy[1]) < 790 && z.next < t)); if (other && Math.random() < .52) { other.next = t + range(13, 26); o.push(event(other, 'reply', t + range(4.6, 7.4), .5, range(-19, 19), range(-19, 19))); }
  return o.filter(Boolean);
}
const queue = list => { pending.push(...list); pending.sort((a, b) => a.t - b.t); };
function tick(now) {
  if (!running || (now === undefined && ac.state !== 'running')) return; const t = now ?? ac.currentTime; dry = now !== undefined;
  if (plain) { if (t >= nextWave) { nextWave = t + range(14, 30); [['l', 0], ['r', 700], ['r', 1500], ['r', 2100]].forEach(([k, ms]) => setTimeout(() => running && simple(k === 'l' ? 'lead' : 'reply', .1), ms)); } return; }
  if (t >= nextWave) { queue(wave(t + .1)); nextWave = t + range(14, 30); }
  floor.forEach((f, i) => { if (t >= f) floor[i] = t + (i === 2 ? murmur(t + .1) : distant(t + .1, i)); });
  for (let k = 0; pending.length && pending[0].t <= t + .6 && k < 3; k++) spatial(pending.shift());
}
// 双击打开本地文件时浏览器不让 fetch，退回普通 audio 元素
function simple(kind, vol) { const f = pick(FILES.slice(0, 18).filter(f => f.kind === kind)), a = new Audio(BASE + f.id + '.mp3'); a.volume = vol; a.play().catch(() => {}); }

function start(first = 1) {
  if (running) return; running = true; epoch++; const t = ac.currentTime; used.clear(); history = []; pending = []; tails = []; lastGroup = null; for (const g of groups) g.next = -Infinity;
  floor = [t, t + .82, t + 2.25]; nextWave = t + first; clearInterval(timer); timer = setInterval(tick, 120); tick();
}
function stop() { running = false; epoch++; pending = []; clearInterval(timer); if (!ac) return; const t = ac.currentTime; for (const [src, dispose] of active) { try { src.stop(t + .5); } catch {} setTimeout(dispose, 850); } }
const level = (v, tc = .32) => { if (ac) out.gain.setTargetAtTime(v * .9, ac.currentTime, tc); };

// ---------- 眼前这只：没隔窗、没隔街，嘴型跟着录音的响度走 ----------
function envelope(b) {
  if (b.env) return b.env; const d = b.getChannelData(0), n = Math.floor(b.sampleRate / 60), e = []; let top = 0;
  for (let i = 0; i < d.length; i += n) { let s = 0; for (let k = i; k < min(i + n, d.length); k++) s += d[k] * d[k]; s = Math.sqrt(s / n); e.push(s); top = max(top, s); }
  let h = 0; return (b.env = e.map(v => { v = Math.pow(v / top, .7); h = v > h ? v : h * .72 + v * .28; return h < .12 ? 0 : h; }));
}
let mine = [];
function near(n = 1, x = .8) {
  if (!running) return null; if (plain) { simple(n > 1 ? 'lead' : 'reply', .22); return null; }
  const want = buffers.filter(s => (n > 1 ? s.kind === 'lead' && s.b.duration < 4.2 : s.kind === 'reply' && s.b.duration > .9)), s = pick(want.filter(s => !mine.includes(s.id))) || pick(want); if (!s) return null;
  mine.push(s.id); if (mine.length > 4) mine.shift(); used.set(s.id, ac.currentTime);
  const nodes = [], src = ac.createBufferSource(), t = ac.currentTime + .13, rate = range(.98, 1.03); src.buffer = s.b; src.playbackRate.value = rate; nodes.push(src);
  const g = node('Gain', { gain: 1 + min(3, n) * .15 }, nodes); src.connect(node('BiquadFilter', { type: 'highpass', frequency: 260 }, nodes)).connect(node('BiquadFilter', { type: 'highshelf', frequency: 3400, gain: -7 }, nodes)).connect(g);
  g.connect(node('StereoPanner', { pan: clamp(x * 2 - 1, -.7, .7) }, nodes)).connect(bus); g.connect(node('Gain', { gain: .22 }, nodes)).connect(conv);
  src.start(t); src.onended = () => setTimeout(() => nodes.forEach(k => k.disconnect()), 1600);
  return { dur: s.b.duration / rate, env: envelope(s.b), rate };
}
// 眼前这只叫完，远处接上
function answer(after = .6) { if (!running || plain) return; const t = ac.currentTime; if (t - answered < 7) return; answered = t; queue(wave(t + after, true)); nextWave = t + range(16, 30); }

window.Flock = { attach, load, start, stop, level, near, answer, tick, FILES, get ready() { return plain || buffers.length > 0; }, get on() { return running; }, get count() { return buffers.length; } };
})();
