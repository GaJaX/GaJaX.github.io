// 会动的海鸥。画还是那只块面海鸥，只是每个顶点按权重绑在骨头上（身体 / 脖子 / 头 / 翅膀），
// 用弹簧驱动，所以低头、张嘴、扇翅膀时形体连着变，不会露缝。
// 同一套骨骼用两次：首屏敲键盘的那只，和作品区轨道上陪读的那只。
(() => {
'use strict';
const root = document.documentElement, TAU = Math.PI * 2, RAD = Math.PI / 180;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const level = () => root.dataset.anim || 'off'; // on 全开；calm 系统要求减少动态，只留小幅动作；off 暂停

// ---------- 二维仿射 ----------
const mul = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
const rot = (deg, x, y) => { const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD); return [c, s, -s, c, x - c * x + s * y, y - s * x - c * y]; };
const move = (x, y) => [1, 0, 0, 1, x, y];
const scale = (sx, sy, x, y) => [sx, 0, 0, sy, x - sx * x, y - sy * y];
const r1 = v => Math.round(v * 10) / 10;

// ---------- 顶点权重：[脖子, 头]，剩下的归身体 ----------
const NECK = [268, 122], TIP = [152, 120], SHOULDER = [286, 168], AXIS = 35.4 * RAD, WINGLEN = 145;
const W = {
  body: [[.6, .3], [.5, .15], [.1, 0], 0, 0, 0, 0, 0, 0, [.35, 0]],
  chest: [[.4, .5], [0, 1], [.5, .35], [.5, .05], 0, 0, 0, 0, [.15, 0]],
  head: [[0, 1], [0, 1], [0, 1], [0, 1], [0, 1], [0, 1], [0, 1], [.08, .92], [.25, .75], [.45, .55], [.3, .7], [0, 1]],
  shade: [[0, 1], [0, 1], [0, 1], [.08, .92], [.38, .62], [.3, .7], [0, 1], [0, 1], [0, 1]],
  glow: [[0, 1], [0, 1], [0, 1], [0, 1], [.25, .75], [0, 1]]
};
// 转头时各顶点横移多少：五官动得多，后脑勺不动，看起来就是侧过来了
const YAW = { head: [.3, .25, .1, 0, 0, 0, 0, 0, 0, 0, .2, .3], shade: [.4, 0, 0, 0, 0, .7, 1.2, 1.2, 1], glow: [.3, .25, .1, .9, .2, .3] };
const BREATH = { chest: { 6: .4, 7: 1, 8: 1.4 }, body: { 7: .4, 8: 1, 9: 1 } };

// ---------- 弹簧：[现在, 速度, 目标, 频率Hz, 阻尼比] ----------
const SPRINGS = { hx: [3.2, .72], hy: [3.2, .72], hr: [3.4, .66], nx: [4.2, .6], ny: [4.2, .6], nr: [4.2, .6], yaw: [3.4, .8], jaw: [9, .8], px: [8, 1], py: [8, 1], slant: [6, 1],
  bx: [2.4, .6], by: [2.6, .6], br: [2.4, .62], sq: [4.6, .34], raise: [4, .7], spread: [3.6, .8], bend: [4, .5], amp: [3.2, .9], tail: [3, .38], tuck: [3.6, .85], lid: [1.9, .5], glow: [3, 1], shout: [7, 1] };

class Gull {
  constructor(svg, desk) {
    this.svg = svg; this.el = {}; this.base = {};
    svg.querySelectorAll('[data-p]').forEach(n => {
      this.el[n.dataset.p] = n;
      const p = n.getAttribute('points'); if (p) this.base[n.dataset.p] = p.trim().split(/\s+/).map(q => q.split(',').map(Number));
    });
    this.s = {}; for (const k in SPRINGS) this.s[k] = [0, 0, 0, ...SPRINGS[k]];
    this.set('sq', 1); this.set('lid', 125);
    this.t = rnd(0, 9); this.rx = this.ry = 0; this.vy = 0; this.ground = true; this.phase = 0; this.hz = 5;
    this.blink = 0; this.blinkIn = 1.4; this.blinkT = 9; this.sleepy = 0;
    this.free = true; this.look = null; this.saccade = 0; this.wait = 0; this.co = null; this.feathers = [];
    this.desk = desk ? new Desk(this) : null;
  }
  set(k, v) { const s = this.s[k]; s[0] = s[2] = v; s[1] = 0; }
  aim(o, f, z) { for (const k in o) { const s = this.s[k]; s[2] = o[k]; s[3] = f || SPRINGS[k][0]; s[4] = z || SPRINGS[k][1]; } }
  kick(k, v) { this.s[k][1] += v; }
  v(k) { return this.s[k][0]; }
  run(gen) { this.co = gen; this.wait = 0; }
  // 让喙尖落在 (x, y)、头转到 deg：反推脖子该伸多少
  reach(x, y, deg, f, z) {
    const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD), a = TIP[0] - NECK[0], b = TIP[1] - NECK[1];
    this.aim({ hx: x - (a * c - b * s) - NECK[0], hy: y - (a * s + b * c) - NECK[1], hr: deg }, f, z);
  }
  rest(f, z) { this.aim({ hx: 0, hy: 0, hr: 0, yaw: 0, jaw: 0, bx: 0, by: 0, br: 0, slant: 0, shout: 0 }, f, z); }
  wings(open) { open ? this.aim({ spread: 1, raise: -52, amp: 58, bend: -6, tuck: 1, tail: -16 }) : this.aim({ spread: 0, raise: 0, amp: 0, bend: 0, tuck: 0, tail: 0 }, 3.4, .74); }
  hop(h) { if (this.ground) { this.vy = -h; this.ground = false; this.kick('sq', 3); } }

  step(dt) {
    this.t += dt;
    // 行为：生成器里 yield 毫秒数
    if (this.co) { this.wait -= dt; let n = 0; while (this.wait <= 0 && this.co && n++ < 8) { const co = this.co, r = co.next(); if (this.co !== co) continue; if (r.done) { this.co = this.next ? this.next() : null; } else this.wait += r.value / 1000; } }
    this.gaze(dt);
    const S = this.s;
    S.nx[2] = S.hx[0] * .55; S.ny[2] = S.hy[0] * .55; S.nr[2] = S.hr[0] * .4;
    const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n;
    for (const k in S) { const s = S[k], w = TAU * s[3]; for (let i = 0; i < n; i++) { s[1] += (w * w * (s[2] - s[0]) - 2 * s[4] * w * s[1]) * h; s[0] += s[1] * h; } }
    if (!this.ground && !this.path) { this.vy += 1500 * dt; this.ry += this.vy * dt; if (this.ry >= 0) { this.ry = 0; this.ground = true; this.kick('sq', -Math.min(5, this.vy / 60)); this.vy = 0; } }
    if (this.path) { const p = this.path; p.t = Math.min(1, p.t + dt / p.d); const e = p.ease(p.t), a = 1 - e, b = p.b; this.rx = a * a * a * b[0][0] + 3 * a * a * e * b[1][0] + 3 * a * e * e * b[2][0] + e * e * e * b[3][0]; this.ry = a * a * a * b[0][1] + 3 * a * a * e * b[1][1] + 3 * a * e * e * b[2][1] + e * e * e * b[3][1]; if (p.t >= 1) this.path = null; }
    this.phase += dt * this.hz * TAU;
    // 眨眼：闭得快、睁得慢，偶尔连眨两下
    this.blinkIn -= dt; if (this.blinkIn < 0) { this.blinkT = 0; this.blinkIn = Math.random() < .22 ? .26 : rnd(1.8, 5.2); }
    this.blinkT += dt; const b = this.blinkT; this.blink = b < .07 ? b / .07 : b < .1 ? 1 : b < .24 ? 1 - (b - .1) / .14 : 0;
    if (this.desk) this.desk.step(dt);
    for (const f of this.feathers) f.step(dt); this.feathers = this.feathers.filter(f => !f.dead);
    this.draw();
  }
  // 眼睛跟着指针走。鸟转头是一下一下的，所以隔一小会儿才换一次目标
  gaze(dt) {
    if ((this.saccade -= dt) > 0) return; this.saccade = rnd(.09, .26);
    if (!this.look || !this.free) return;
    const dx = this.look[0] - 236 - this.v('hx'), dy = this.look[1] - 88 - this.v('hy');
    const a = Math.atan2(dy, Math.max(60, Math.abs(dx))) / RAD;
    this.aim({ hr: clamp(-a * .5, -34, 30), yaw: dx > 0 ? clamp(dx / 140, .2, 1) : 0, hy: clamp(dy * .04, -9, 12), hx: clamp(dx * .012, -9, 6), px: clamp(dx / 50, -3, 3.4), py: clamp(dy / 55, -2.6, 2.8) });
  }

  // ---------- 把骨头算成形状 ----------
  draw() {
    const v = k => this.s[k][0], air = clamp(v('tuck'), 0, 1), breath = Math.sin(this.t * 1.7), amp = v('amp'), flap = Math.sin(this.phase);
    const R = mul(move(this.rx, this.ry), scale(1 / Math.sqrt(Math.max(.3, v('sq'))), v('sq'), 300, 306));
    const px = 300, py = lerp(288, 215, air);
    const B = mul(R, mul(move(v('bx'), v('by') + breath * .7 - amp * .13 * Math.sin(this.phase - .7)), rot(v('br'), px, py)));
    const sway = Math.sin(this.t * .9) * .7;
    const H = mul(B, mul(move(v('hx') + sway, v('hy') + breath * .5), rot(v('hr') - v('br') * air * .8, NECK[0], NECK[1])));
    const N = mul(B, mul(move(v('nx'), v('ny')), rot(v('nr'), 285, 170)));
    const low = clamp(v('hy') / 60, 0, 1.2); // 低头时胸口往回收，不然会戳出一个尖角
    const yaw = v('yaw') * 11, E = this.el;
    const put = (name, pts) => { let o = ''; for (const p of pts) o += r1(p[0]) + ',' + r1(p[1]) + ' '; E[name].setAttribute('points', o); };
    const on = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
    for (const name in W) {
      if (!E[name]) continue;
      const w = W[name], z = YAW[name], br = BREATH[name];
      put(name, this.base[name].map(([x, y], i) => {
        if (z) x += yaw * z[i]; if (name === 'chest' && i > 6) { x += low * (i - 7) * 17 + low * 3; y += low * (i - 7) * 24 + low * 4; } if (br && br[i]) x -= breath * br[i];
        const q = w[i], b = on(B, x, y); if (!q) return b;
        const nn = q[0] ? on(N, x, y) : b, hh = q[1] ? on(H, x, y) : b, rest = 1 - q[0] - q[1];
        return [b[0] * rest + nn[0] * q[0] + hh[0] * q[1], b[1] * rest + nn[1] * q[0] + hh[1] * q[1]];
      }));
    }
    // 喙：上下两片绕嘴角张开；转头时缩短
    const jaw = v('jaw'), short = 1 - .2 * clamp(v('yaw'), 0, 1), U = rot(jaw * 10, 222, 104), D = rot(-jaw * 25, 214, 112);
    const bk = (m, [x, y]) => { const q = on(m, x, y); return on(H, 214 + (q[0] - 214) * short + yaw, q[1]); };
    put('beakU', this.base.beakU.map(p => bk(U, p))); put('beakL', this.base.beakL.map(p => bk(D, p)));
    put('mouth', jaw > .03 ? [bk(U, [212, 112]), bk(U, [170, 122]), bk(D, [186, 121]), bk(D, [209, 115])] : [[0, 0]]);
    E.glow.setAttribute('opacity', r1(v('glow') * 100) / 1000);
    // 眼睛
    E.eye.setAttribute('transform', `matrix(${mul(H, move(yaw * .95, 0)).map(q => Math.round(q * 1e3) / 1e3).join(' ')})`);
    E.pupil.setAttribute('transform', `translate(${r1(v('px'))} ${r1(v('py'))})`);
    const shut = Math.max(this.blink, this.sleepy, v('slant') * .4), sl = v('slant') * 5, top = 72.5 + shut * 20.5;
    if (shut > .02 || sl > .3) { put('lid', [[216, 70], [240, 70], [240, top - sl * .6], [228, top + 1], [216, top + sl]]); E.lash.setAttribute('opacity', shut > .55 ? smooth(.55, .95, shut) : 0); put('lash', [[216, 88], [227, 92.4], [239, 88.6], [227, 95.4]]); }
    else { E.lid.setAttribute('points', ''); E.lash.setAttribute('opacity', 0); }
    // 翅膀：一根会弯的梁，翅尖比翅根慢半拍
    const spread = v('spread'), raise = v('raise') + amp * flap, bend = v('bend') + amp * .75 * Math.sin(this.phase - 1.15);
    const wing = (pts, ox, oy, rs, bd) => pts.map(([x, y]) => {
      const dx = x - SHOULDER[0], dy = y - SHOULDER[1], c = Math.cos(AXIS), s = Math.sin(AXIS), u = dx * c + dy * s, w = dy * c - dx * s, k = u / WINGLEN;
      const len = u > 0 ? u * (1 + spread * .85) : u, wid = w * (1 - spread * .12), th = AXIS + (rs * smooth(-.22, .2, k) + bd * k * Math.abs(k)) * RAD, C = Math.cos(th), Q = Math.sin(th);
      return on(B, SHOULDER[0] + ox + C * len - Q * wid, SHOULDER[1] + oy + Q * len + C * wid);
    });
    for (const k of ['w1', 'w2', 'w3', 'w4', 'w5', 'w6']) put(k, wing(this.base[k], 0, 0, raise, bend));
    const far = spread > .06;
    for (const [k, src] of [['wf1', 'w1'], ['wf2', 'w3']]) { E[k].setAttribute('display', far ? 'inline' : 'none'); if (far) put(k, wing(this.base[src], -14, -10, raise - 12, bend - 6)); }
    // 尾巴和脚：脚钉在地上，起飞才收
    const T = mul(B, rot(v('tail') + Math.sin(this.t * 1.1) * .5, 335, 195)), tw = [.25, .7, 1, 1, .35];
    for (const k of ['tail1', 'tail2']) put(k, this.base[k].map(([x, y], i) => { const a = on(B, x, y), b = on(T, x, y); return [lerp(a[0], b[0], tw[i]), lerp(a[1], b[1], tw[i])]; }));
    for (const [k, hx, hy, d] of [['leg1', 285, 269, 0], ['leg2', 347, 269, 6]]) {
      const L = mul(B, mul(rot(-62 * air + d * air, hx, hy), scale(1, 1 - .25 * air, hx, hy)));
      put(k, this.base[k].map(([x, y], i) => { const b = on(B, x, y); if (i < 2) return b; const g = on(R, x, y), f = on(L, x, y); return [lerp(g[0], f[0], air), lerp(g[1], f[1], air)]; }));
    }
    if (this.marks) { const o = clamp(v('shout'), 0, 1); this.marks.setAttribute('opacity', r1(o * 10) / 10); if (o > .02) { const t = on(H, 140, 118), a = v('hr') - v('br'); this.marks.setAttribute('transform', `translate(${r1(t[0])} ${r1(t[1])}) rotate(${r1(a)}) scale(${r1((.7 + o * .3) * 10) / 10})`); } }
    this.H = H; this.B = B;
  }
  feather() { if (this.el.fx) this.feathers.push(new Feather(this.el.fx, this.rx + rnd(320, 380), this.ry + rnd(170, 210))); }

  // ---------- 通用动作 ----------
  // v 是这一声录音的响度曲线（flock.js 给的），嘴按它张合；没开声音就按固定节奏张嘴
  *squawk(big, v) {
    this.free = false; this.aim({ hr: -14, hy: 12, hx: 4, by: 3, px: 0, py: 0, slant: 0 }, 6); yield 110;
    const up = big ? 42 : 30; this.aim({ hr: up, hy: -12, hx: 6, br: 5 }, 6, .6); if (big) this.aim({ spread: .5, raise: -46, amp: 20, bend: -10 }, 5); this.hz = 7;
    if (v) {
      const t0 = this.t; let e = 0;
      while ((e = this.t - t0) < v.dur) { const a = v.env[Math.floor(e * 60 * v.rate)] || 0; this.aim({ jaw: a < .05 ? 0 : .12 + a * .95, shout: a > .3 ? 1 : 0, hr: up - 8 + a * 12, hy: -8 - a * 6 }, 11, .9); if (big) this.aim({ amp: 6 + a * 20 }); yield 16; }
    } else { this.aim({ jaw: 1, shout: 1 }); yield 170; for (let i = 0; i < (big ? 3 : 2); i++) { this.aim({ jaw: .35, shout: .2, hr: up - 8 }, 9); yield 80; this.aim({ jaw: 1, shout: 1, hr: up + 2 }, 9); yield 150; } }
    this.aim({ jaw: 0, shout: 0 }); if (big) this.wings(false); this.rest(3); yield 420; this.free = true;
  }
  *shake() { this.free = false; for (let i = 0; i < 5; i++) { this.aim({ hr: i % 2 ? 9 : -9, yaw: i % 2 ? .5 : 0 }, 8, .8); yield 75; } this.rest(); yield 200; this.free = true; }
}

// ---------- 掉一根羽毛 ----------
class Feather {
  constructor(layer, x, y) { this.n = document.createElementNS('http://www.w3.org/2000/svg', 'polygon'); this.n.setAttribute('points', '-17,2 -4,-4 12,-3 18,0 10,4 -5,5'); this.n.setAttribute('fill', '#cbbfb8'); layer.append(this.n); this.x = x; this.y = y; this.t = 0; this.a = rnd(0, 6); }
  step(dt) { this.t += dt; const g = this.y > 304; if (!g) { this.y += (46 + 34 * Math.abs(Math.cos(this.t * 2.6 + this.a))) * dt; this.x += Math.sin(this.t * 2.6 + this.a) * 74 * dt; } else this.rest = (this.rest || 0) + dt; const o = g ? clamp(1.6 - this.rest, 0, 1) : clamp(this.t * 5, 0, 1); this.n.setAttribute('opacity', r1(o * 10) / 10); this.n.setAttribute('transform', `translate(${r1(this.x)} ${r1(this.y)}) rotate(${r1(g ? 4 : 26 * Math.cos(this.t * 2.6 + this.a))})`); if (o <= 0) { this.n.remove(); this.dead = true; } }
}

// ---------- 电脑：屏幕能合上，代码一段段敲出来 ----------
const INK = ['#bd879b', '#7d7482', '#7d7482', '#8fa9c4', '#7d7482', '#d8b27c'];
class Desk {
  constructor(g) { this.g = g; this.code = g.el.code; this.rows = []; this.pool = []; this.scroll = 0; this.keyT = 9; this.fish = null; this.bar = -1; this.code.textContent = ''; for (let i = 0; i < 4; i++) this.newRow(); this.rows.forEach((r, i) => { const n = [2, 1, 3, 1][i]; for (let k = 0; k < n; k++) this.token(r, 1); }); }
  at(u, w) { const a = this.g.v('lid') * RAD; return [79 + 129 * u + 83 * Math.cos(a) * w, 282 - 123 * Math.sin(a) * w]; }
  newRow() { this.rows.push({ x: .12 + pick([0, .06, .06, .12]), t: [], y: this.rows.length ? this.rows[this.rows.length - 1].y + 1 : 0 }); if (this.rows.length > 9) this.rows.shift(); }
  token(row, g = 0) { const len = pick([.07, .1, .14, .2, .26]); row.t.push({ x: row.x, len: Math.min(len, .84 - row.x), c: row.t.length ? pick(INK) : pick(['#bd879b', '#7d7482', '#8fa9c4']), g }); row.x += len + .035; }
  type() { let r = this.rows[this.rows.length - 1]; if (r.x > .66 || (r.t.length > 1 && Math.random() < .3)) { this.newRow(); r = this.rows[this.rows.length - 1]; } this.token(r); }
  press(x) { this.keyT = 0; this.keyX = x; this.type(); this.g.kick('lid', rnd(-9, -5)); }
  poly(i, fill, pts, o = 1) { let n = this.pool[i]; if (!n) { n = this.pool[i] = document.createElementNS('http://www.w3.org/2000/svg', 'polygon'); this.code.append(n); } let s = ''; for (const p of pts) s += r1(p[0]) + ',' + r1(p[1]) + ' '; n.setAttribute('points', s); if (n._f !== fill) n.setAttribute('fill', n._f = fill); o = r1(o * 10) / 10; if (n._o !== o) n.setAttribute('opacity', n._o = o); }
  step(dt) {
    const g = this.g, E = g.el, at = (u, w) => this.at(u, w), pts = (n, a) => E[n].setAttribute('points', a.map(p => r1(p[0]) + ',' + r1(p[1])).join(' '));
    const tl = at(0, 1), tr = at(1, 1); pts('lidFace', [tl, tr, at(1, 0), at(0, 0)]); pts('lidBack', [[tl[0] - 2, tl[1] + 4], [tr[0] - 2, tr[1] + 4], [206, 284], [77, 284]]); pts('screen', [at(.06, .911), at(.912, .911), at(.917, .089), at(.072, .089)]);
    // 按键亮一下
    this.keyT += dt; const k = clamp(1 - this.keyT / .22, 0, 1); E.key.setAttribute('opacity', r1(k * 10) / 10); if (k > 0) { const x = this.keyX; pts('key', [[x - 11, 283], [x + 9, 283], [x + 13, 288], [x - 8, 288]]); }
    const last = this.rows[this.rows.length - 1].y; this.scroll += (Math.max(0, last - 6) - this.scroll) * Math.min(1, dt * 11);
    let i = 0; const dim = this.fish || this.bar >= 0 ? .16 : 1; this.dim = lerp(this.dim ?? 1, dim, Math.min(1, dt * 9));
    for (const r of this.rows) { const line = r.y - this.scroll; if (line < -1 || line > 6.9) continue; const w = .82 - line * .105, o = clamp(line + 1, 0, 1) * this.dim; for (const t of r.t) { t.g += (1 - t.g) * Math.min(1, dt * 16); const e = t.x + t.len * t.g; this.poly(i++, t.c, [at(t.x, w), at(e, w), at(e, w - .05), at(t.x, w - .05)], o); } }
    const r = this.rows[this.rows.length - 1], cw = .83 - (r.y - this.scroll) * .105; if (Math.sin(g.t * 7) > -.1 || this.keyT < .4) this.poly(i++, '#efbfcf', [at(r.x, cw), at(r.x + .022, cw), at(r.x + .022, cw - .07), at(r.x, cw - .07)], this.dim);
    if (this.bar >= 0) { this.poly(i++, '#565361', [at(.22, .54), at(.78, .54), at(.78, .46), at(.22, .46)]); const e = .23 + .54 * clamp(this.bar, 0, 1); this.poly(i++, '#efbfcf', [at(.23, .53), at(e, .53), at(e, .47), at(.23, .47)]); }
    if (this.fish) { const f = this.fish; f.t += dt; f.s += (1 - f.s) * Math.min(1, dt * 8); if (f.flee) { f.v += 3.4 * dt; f.u -= f.v * dt; } else f.u = .5 + Math.sin(f.t * 1.3) * .14; f.w = .52 + Math.sin(f.t * 2.3) * .05;
      const d = f.flee || Math.cos(f.t * 1.3) < 0 ? -1 : 1, tail = Math.sin(f.t * (f.flee ? 34 : 13)) * .05, q = (x, y) => at(clamp(f.u + x * d * f.s, .07, .91), f.w + y * f.s), o = clamp((f.u + .3) * 5, 0, 1);
      this.poly(i++, '#7f9cbb', [q(-.15, .02), q(-.27, .13 + tail), q(-.23, tail), q(-.27, -.12 + tail)], o); this.poly(i++, '#a9c3dc', [q(.2, .01), q(.08, .14), q(-.09, .12), q(-.17, .01), q(-.08, -.11), q(.09, -.12)], o); this.poly(i++, '#7f9cbb', [q(.09, -.12), q(-.08, -.11), q(-.17, .01), q(.02, -.02)], o); this.poly(i++, '#1d1c22', [q(.12, .06), q(.145, .06), q(.145, .02), q(.12, .02)], o);
      if (f.flee && f.u < -.45) this.fish = null; }
    for (let k = i; k < this.pool.length; k++) if (this.pool[k]._o !== 0) this.pool[k].setAttribute('opacity', this.pool[k]._o = 0);
  }
}

// ---------- 首屏那只 ----------
function hero(svg) {
  const g = new Gull(svg, true), D = g.desk, box = svg.closest('[data-gull]') || svg;
  const NS = 'http://www.w3.org/2000/svg';
  g.marks = document.createElementNS(NS, 'g'); g.marks.innerHTML = '<path d="M-14 0h-22M-11-13l-16-12M-11 13l-16 12" stroke="#efbfcf" stroke-width="4" stroke-linecap="square" fill="none"/>'; g.marks.setAttribute('opacity', 0); g.el.fx.append(g.marks);
  let state = 'home', landing = false, pokes = 0, pokeAt = 0, bursts = 0, idle = 0;
  const show = v => { g.el.bird.style.visibility = v ? 'visible' : 'hidden'; };
  const fast = t => t * t * .55 + t * .45, slow = t => 1 - Math.pow(1 - t, 2.4);
  const toUnits = px => px * 470 / (svg.getBoundingClientRect().width || 470);

  function* type(n) {
    g.free = false; g.aim({ px: -1, py: 2.4 }); g.reach(230, 246, -50, 3.4, .8); g.aim({ by: 5, br: 2 }); yield 250;
    for (let i = 0; i < n; i++) {
      const x = rnd(212, 236); g.reach(x, 280, -57, 9.5, .95); yield 72; D.press(x); yield 34; g.reach(x + rnd(-4, 4), rnd(246, 254), -50, 6.5, .7); yield rnd(70, 135);
      if (i === n >> 1 && Math.random() < .4) { g.aim({ hr: -22, hy: 26, px: -2.4 }, 3.4); yield rnd(320, 620); }
    }
    g.rest(2.8, .7); yield 260; g.free = true;
  }
  // 读屏幕：眼珠一行行扫，头跟着微微点
  function* read(n) { g.free = true; for (let i = 0; i < n; i++) { if (!g.look) { g.aim({ px: -2.8, py: .6 + (i % 3) * .7, hr: -6 - (i % 3) * 2.2, hy: 2, yaw: 0 }); } yield rnd(170, 260); if (!g.look) g.aim({ px: -.4 }); yield rnd(240, 420); } }
  function* think() { g.free = true; if (!g.look) g.aim({ hr: 13, hx: 5, yaw: .55, px: 1.6, py: -2 }); yield rnd(700, 1100); if (!g.look) g.aim({ hr: -9, yaw: 0, px: -2 }); yield 380; }
  function* ruffle() { g.free = false; g.aim({ hr: -4, hy: 6, sq: .95 }, 4); yield 200; for (let i = 0; i < 7; i++) { g.aim({ br: i % 2 ? 2.6 : -2.6, raise: i % 2 ? -9 : -3, spread: .07, tail: i % 2 ? 7 : -7, hr: i % 2 ? 5 : -7 }, 9, .8); yield 62; } g.aim({ sq: 1, raise: 0, spread: 0, tail: 0 }); g.feather(); g.rest(3, .6); yield 420; g.free = true; }
  // 跑一次「生成」：进度条走完，出来一条鱼
  function* render() {
    g.free = false; D.bar = 0; g.aim({ hr: -10, hx: -10, hy: 10, br: -3, px: -2.8, py: 1.4, glow: .22 }, 2.4);
    for (let i = 0; i < 9; i++) { D.bar = Math.min(1, D.bar + rnd(.05, .2)); yield rnd(90, 300); } D.bar = 1; yield 240; D.bar = -1;
    D.fish = { t: 0, s: .15, u: .5, w: .5, v: 0 }; g.aim({ glow: .5 }); g.aim({ hr: 10, hx: 8, hy: -8, yaw: .25, jaw: .55 }, 7, .55); g.blinkIn = 1; yield 260;
    g.aim({ jaw: 0 }); g.aim({ spread: .45, raise: -40, amp: 26 }, 7); g.hz = 8; g.hop(210); yield 330; g.hop(170); yield 300; g.wings(false);
    for (let i = 0; i < 9; i++) { const f = D.fish; if (f) g.aim({ hr: -13 + (f.u - .5) * -26, hx: -10, hy: 14, yaw: 0, px: -2.4 + (f.u - .5) * 5, py: 1.8 }, 4.5, .7); yield 150; }
    g.reach(212, 212, -24, 3.2, .85); g.aim({ br: -4 }); yield 380; g.reach(187, 236, -30, 10, .95); yield 78; g.kick('lid', 120); if (D.fish) D.fish.flee = true; yield 40;
    g.reach(214, 146, 2, 7, .5); g.aim({ br: 4, glow: 0 }); g.kick('sq', 2.4); g.blinkIn = 0; yield 420; yield* g.shake(); g.aim({ yaw: 1, hr: -3, px: 2.4, py: .6, slant: .7 }, 3); yield 900; g.blinkIn = 0; yield 340; g.rest(); yield 260;
  }
  function* work() {
    if (level() === 'calm') { yield* read(3); if (Math.random() < .7) { for (let i = 0; i < 4; i++) { D.type(); yield rnd(160, 320); } } if (Math.random() < .3) yield* think(); return; }
    if (idle > 45) { yield* nap(); return; }
    yield* read(1 + (Math.random() * 2 | 0)); yield* type(4 + (Math.random() * 5 | 0)); bursts++;
    if (bursts % 3 === 0) yield* render(); else if (Math.random() < .35) yield* think(); else if (Math.random() < .22) yield* ruffle();
  }
  function* nap() { g.free = false; g.aim({ hr: -20, hx: 14, hy: 30, by: 5, glow: 0 }, .7, 1); for (let i = 0; i <= 20; i++) { g.sleepy = i / 20; yield 70; } while (idle > 3) yield 200; g.sleepy = 0; g.blinkIn = .3; g.aim({ hr: 14, hy: -8, yaw: .8 }, 6, .5); g.kick('sq', 3); yield 420; yield* g.shake(); }
  function* leave() {
    state = 'away'; landing = false; g.free = false; g.sleepy = 0; D.bar = -1; g.rest(6); g.aim({ sq: .84, by: 6, hr: 8, glow: 0 }, 6, .8); yield 130;
    g.kick('sq', 5); g.aim({ sq: 1 }); g.wings(true); g.aim({ br: -20, hx: -16, hy: 14 }, 3); g.hz = 5.4; g.ground = false; g.feather();
    const far = -toUnits(svg.getBoundingClientRect().right + 80); g.path = { t: 0, d: 1.15, ease: fast, b: [[g.rx, g.ry], [g.rx - 30, g.ry - 230], [far * .4, -430], [far, -330]] }; while (g.path) yield 16; show(false);
  }
  function* arrive() {
    state = 'home'; landing = true; g.free = false; g.rest(); for (const [k, v] of [['spread', 1], ['raise', -52], ['amp', 46], ['tuck', 1], ['tail', -16], ['br', -14], ['hx', -14], ['hy', 12], ['hr', 0]]) g.set(k, v);
    const from = toUnits(innerWidth - svg.getBoundingClientRect().left) + 60; g.rx = from; g.ry = -300; g.ground = false; g.hz = 4.6; show(true);
    g.path = { t: 0, d: 1.25, ease: slow, b: [[from, -300], [from * .55, -330], [70, -190], [0, 0]] };
    while (g.path && g.path.t < .5) yield 16; g.aim({ br: 13, raise: -84, amp: 34, tuck: 0, hr: -12, hy: 4 }, 3); g.hz = 8.5; while (g.path) yield 16;
    g.ground = true; g.rx = g.ry = 0; landing = false; g.kick('sq', -5); g.wings(false); g.rest(3, .6); g.kick('tail', 300); yield 520; g.kick('tail', -260); yield 200; g.free = true;
  }
  g.next = () => (state === 'home' ? work() : null);

  // 戳它：叫一声；连着戳会炸毛；再戳就飞走，过一会儿自己回来
  box.addEventListener('click', e => {
    e.preventDefault(); if (state !== 'home' || landing) return; idle = 0; g.sleepy = 0;
    const now = performance.now(); pokes = now - pokeAt < 2600 ? pokes + 1 : 1; pokeAt = now;
    const voice = window.Flock && window.Flock.near(pokes, e.clientX ? e.clientX / innerWidth : .8); if (voice && pokes > 1) window.Flock.answer(voice.dur * .7);
    if (level() === 'off') return;
    if (D.fish) D.fish.flee = true; D.bar = -1; g.wings(false);
    if (pokes >= 4 && level() === 'on') { pokes = 0; api.sulk = true; g.run((function* () { yield* leave(); yield 2600; api.sulk = false; })()); return; }
    g.run((function* () { if (level() === 'on') g.hop(pokes > 1 ? 240 : 150); if (pokes > 1) { g.feather(); g.aim({ slant: 1 }); } yield* g.squawk(pokes > 1, voice); g.aim({ yaw: 1, px: 2.6, slant: pokes > 1 ? 1 : 0 }); yield 700; g.aim({ slant: 0 }); })());
  });

  // 指针离得近、动得久才理你
  let lookTill = 0, mx = 0, my = 0;
  addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; idle = 0; const d = Math.hypot(e.clientX - mx, e.clientY - my); if (d < 6) return; mx = e.clientX; my = e.clientY; lookTill = performance.now() + 1500; }, { passive: true });
  addEventListener('scroll', () => { idle = 0; }, { passive: true }); addEventListener('keydown', () => { idle = 0; });
  // 声音刚打开：它先开口，港口那边再接上
  const sing = (n, wait) => { const F = window.Flock, r = svg.getBoundingClientRect(), v = F && F.near(n, (r.left + r.width / 2) / innerWidth); if (!v) return false; F.answer(v.dur * wait); g.sleepy = 0; D.bar = -1; if (D.fish) D.fish.flee = true; g.wings(false); g.run(g.squawk(n > 1, v)); return true; };
  const here = () => state === 'home' && !landing && !document.hidden && scrollY < innerHeight * .35 && level() !== 'off';
  document.addEventListener('flock-ready', () => { let n = 0; const go = () => { if (here()) sing(2, .8); else if (n++ < 12 && scrollY < innerHeight * .3) setTimeout(go, 150); }; go(); });
  // 远处有海鸥领叫时，它抬头朝那边看一眼；隔得久了会回一嗓子
  let sang = 0;
  document.addEventListener('gull-call', e => {
    if (!here() || !g.free) return; const now = performance.now();
    if (now - sang > 45000 && Math.random() < .45) { sang = now; setTimeout(() => { if (here() && g.free) sing(1, 1.1); }, 900); }
    g.run((function* () { g.free = false; g.aim({ hr: 20, yaw: e.detail.pan > .1 ? 1 : 0, hy: -8, px: e.detail.pan * 3, py: -2 }, 5, .6); yield 900; g.rest(); yield 200; g.free = true; })());
  });

  const api = {
    acts: { type, read, think, render, ruffle, nap, leave, arrive },
    g, home: () => state === 'home',
    tick(dt) {
      idle += dt; const now = performance.now();
      if (now < lookTill) { const r = svg.getBoundingClientRect(), k = 470 / r.width; g.look = [(mx - r.left) * k, (my - r.top) * k]; } else if (g.look) { g.look = null; if (g.free) g.aim({ hr: -6, yaw: 0, px: -2, py: 1, hx: 0, hy: 0 }); }
      if (level() === 'on') { // 往下滚：合上电脑，人（鸟）先走一步
        const p = scrollY / innerHeight, open = 125 - 104 * smooth(.1, .62, p); g.s.lid[2] = landing ? 24 : state === 'home' || p > .1 ? open : 38;
        if (state === 'home' && p > .4) g.run(leave()); else if (state === 'away' && p < .26 && g.el.bird.style.visibility === 'hidden' && !api.sulk) g.run(arrive());
      } else { g.s.lid[2] = 125; if (state === 'away') { state = 'home'; g.path = null; g.rx = g.ry = 0; g.ground = true; g.wings(false); show(true); g.run(work()); } }
      g.step(dt);
    },
    // 暂停动效：别僵在半个动作里，回到看屏幕的样子再停
    settle() { state = 'home'; landing = false; api.sulk = false; g.co = null; g.path = null; g.rx = g.ry = g.vy = 0; g.ground = true; g.free = true; g.look = null; g.sleepy = 0; g.blink = 0; g.blinkT = 9; g.feathers.forEach(f => f.n.remove()); g.feathers = []; D.fish = null; D.bar = -1; for (const k in g.s) g.set(k, k === 'sq' ? 1 : k === 'lid' ? 125 : 0); g.set('hr', -6); g.set('px', -2); g.set('py', 1); show(true); g.draw(); D.step(1); },
    start() { if (level() === 'on' && scrollY < innerHeight * .3) { g.set('lid', 24); g.run(arrive()); } else if (level() === 'on') { state = 'away'; show(false); g.run(null); } else { show(true); g.run(work()); } }
  };
  return api;
}

// ---------- 作品区轨道上那只 ----------
function rider(source) {
  const sec = document.querySelector('.work'), cards = [...document.querySelectorAll('.work-card')]; if (!sec || !cards.length) return null;
  const svg = source.cloneNode(true); svg.setAttribute('class', 'rider'); svg.removeAttribute('viewBox'); svg.removeAttribute('width'); svg.removeAttribute('height'); svg.querySelector('[data-p=desk]').remove(); svg.querySelector('polygon').remove(); sec.append(svg);
  const g = new Gull(svg, false); g.rest(); g.t += 3;
  const fills = [...document.querySelectorAll('.work-list')].map(l => { const i = document.createElement('i'); i.className = 'rail-fill'; l.append(i); return { l, i }; });
  // 用 offset 链算位置：卡片进场时带着位移，量矩形会量偏
  const from = el => { let x = 0, y = 0; for (let n = el; n && n !== sec; n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop; } return { x, y }; };
  let secTop = 0, nodes = [], x = 0, y = 0, vx = 0, vy = 0, cur = -1, flying = false, on = false, mx = 0, my = 0, seen = 0, K = .2;
  const measure = () => { const st = getComputedStyle(cards[0], '::before'), sx = parseFloat(st.left) + parseFloat(st.width) / 2, sy = parseFloat(st.top); secTop = sec.getBoundingClientRect().top + scrollY; nodes = cards.map(c => { const o = from(c); return { x: o.x + sx, y: o.y + sy }; }); fills.forEach(f => { f.y = from(f.l).y + 10; f.h = f.l.offsetHeight - 20; }); K = innerWidth > 1080 ? .215 : .15; svg.style.setProperty('--k', K); };
  measure(); addEventListener('resize', measure, { passive: true }); addEventListener('load', measure);
  addEventListener('pointermove', e => { mx = e.clientX; my = e.clientY; seen = performance.now(); }, { passive: true });
  g.next = function* () { // 站着的时候：看卡片、看指针、偶尔啄一下轨道
    const w = Math.random(); g.free = true;
    if (w < .45) { if (!g.look) g.aim({ hr: rnd(-16, 6), yaw: pick([0, 0, .5]), px: rnd(-2, 1), py: rnd(-1, 2) }); yield rnd(500, 1300); }
    else if (w < .6) { g.free = false; for (let i = 0; i < 2; i++) { g.reach(222, 300, -62, 8, .9); yield 90; g.reach(230, 250, -50, 6); yield 120; } g.rest(3); yield 400; g.free = true; }
    else if (w < .72) { g.kick('tail', 320); yield 500; } else if (w < .8) { yield* g.shake(); } else { if (!g.look) g.aim({ hr: 6, yaw: .8, px: 2 }); yield rnd(500, 900); g.rest(); yield 300; }
  };
  const pickNode = () => { let k = -1; const line = scrollY - secTop + innerHeight * .56; for (let i = 0; i < nodes.length; i++) if (nodes[i].y < line) k = i; return k; };
  const launch = () => { flying = true; g.free = false; g.look = null; g.wings(true); g.rest(4); g.aim({ br: -16, hx: -14, hy: 12 }, 3); g.run((function* () { while (flying) yield 100; })()); };
  const land = n => { flying = false; x = n.x; y = n.y; vx = vy = 0; g.wings(false); g.rest(3, .6); g.kick('sq', -4.5); g.kick('tail', 260); g.run((function* () { yield 480; g.free = true; })()); cards.forEach((c, i) => c.classList.toggle('lit', i <= cur)); };
  return {
    g, visible: () => on,
    tick(dt, away) {
      if (level() !== 'on') { if (on) { on = false; svg.classList.remove('on'); } return; }
      const k = pickNode(), end = sec.offsetHeight; let n = nodes[k];
      if (k < 0 || !away) { if (on) { if (!flying) launch(); vy -= 2600 * dt; vx -= 900 * dt; x += vx * dt; y += vy * dt; if (y < (nodes[0]?.y || 0) - 700 || y + sec.getBoundingClientRect().top < -160) { on = false; cur = -1; svg.classList.remove('on'); cards.forEach(c => c.classList.remove('lit')); } } }
      else {
        if (!on) { on = true; svg.classList.add('on'); const top = -sec.getBoundingClientRect().top; x = n.x + 40; y = Math.max(top - 90, n.y - 620); vx = 0; vy = 260; cur = k; for (const [q, v] of [['spread', 1], ['raise', -52], ['amp', 50], ['tuck', 1]]) g.set(q, v); launch(); }
        if (k !== cur) { cur = k; if (!flying) launch(); }
        if (flying) { const dx = n.x - x, dy = n.y - y, far = Math.abs(dy), w = TAU * (far > 900 ? 1.05 : .82); vx += (w * w * (dx - Math.min(26, far * .12)) - 2 * w * vx) * dt; vy += (w * w * dy - 2 * .96 * w * vy) * dt; x += vx * dt; y += vy * dt;
          g.hz = vy > 260 ? 3.2 : 6.2; const near = far < 90; g.aim({ br: near ? 12 : clamp(-16 + vy * .02, -26, 6), amp: near ? 36 : vy > 260 ? 24 : 58, raise: near ? -80 : vy > 260 ? -70 : -52, tuck: near ? 0 : 1 }, 3.4); if (far < 7 && Math.abs(vy) < 90) land(n); }
      }
      if (!on) { fills.forEach(f => (f.i.style.transform = 'scaleY(0)')); return; }
      fills.forEach(f => { f.i.style.transform = `scaleY(${clamp((y - f.y) / f.h, 0, 1).toFixed(4)})`; });
      if (!flying && performance.now() - seen < 1600) { const r = svg.getBoundingClientRect(); g.look = [300 - (mx - r.left) / K, 306 + (my - r.top) / K]; } else g.look = null;
      svg.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`; g.step(dt);
    }
  };
}

// ---------- 循环：只在看得见的时候跑 ----------
const svg = document.querySelector('svg.gull'); if (!svg) return;
const source = svg.cloneNode(true), H = hero(svg), R = rider(source);
let seen = true, last = 0, raf = 0;
const frame = now => { raf = 0; const dt = Math.min(.05, last ? (now - last) / 1000 : .016); last = now; if (seen) H.tick(dt); if (R) R.tick(dt, !H.home() || !seen); wake(); };
const wake = () => { if (!raf && !document.hidden && level() !== 'off' && !window.GULL.hold) raf = requestAnimationFrame(frame); else if (!raf) last = 0; };
window.GULL = { hero: H, rider: R, hold: false, wake };
new IntersectionObserver(r => { seen = r[0].isIntersecting; }, { rootMargin: '300px 0px' }).observe(svg);
document.addEventListener('visibilitychange', () => { last = 0; wake(); });
document.addEventListener('motion', () => { last = 0; if (level() === 'off') { H.settle(); if (R) R.tick(0, false); } if (level() === 'on' && H.home()) { H.start(); } wake(); });
H.start(); root.classList.add('gull-alive'); wake();
})();
