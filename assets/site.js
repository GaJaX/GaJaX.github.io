(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const LG = document.documentElement.lang.slice(0, 2), T = (zh, e, s) => LG === 'zh' ? zh : LG === 'es' ? s ?? e : e;
const root = document.documentElement, moving = () => root.dataset.anim === 'on'; // 动效档位，见 site.css

// 顶栏：离开首屏后加底
const onScroll = () => document.body.classList.toggle('scrolled', scrollY > 40);
addEventListener('scroll', onScroll, { passive: true }); onScroll();

// 返回：前面有首页就真的「后退」过去，停在离开时的位置；没有（直接打开的项目页）才走链接，落到首页对应的那张卡
$$('a[data-back]').forEach(a => a.addEventListener('click', e => {
  if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const path = u => { try { const x = new URL(u); return x.origin + x.pathname.replace(/index\.html$/, ''); } catch { return ''; } }, home = path(a.href), nv = window.navigation;
  if (nv?.entries && nv.currentEntry) {
    const hit = nv.entries().slice(0, nv.currentEntry.index).reverse().find(x => path(x.url) === home);
    if (hit) { e.preventDefault(); nv.traverseTo(hit.key); }
  } else if (path(document.referrer) === home) { e.preventDefault(); history.back(); }
}));

// 逐块进场：同一批进入视口的按上下顺序错开。后退回来、或者直接落到某张卡的，不再从头播一遍
const returning = performance.getEntriesByType?.('navigation')[0]?.type === 'back_forward' || /^#p-/.test(location.hash);
if ('IntersectionObserver' in window && moving() && !returning) {
  document.body.classList.add('reveal-ready');
  const io = new IntersectionObserver(recs => {
    recs.filter(r => r.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top).forEach((r, i) => {
      r.target.style.setProperty('--entrance', Math.min(i * 110, 440) + 'ms');
      r.target.classList.add('arrived'); io.unobserve(r.target); setTimeout(() => r.target.classList.add('settled'), 1700);
    });
  }, { threshold: 0, rootMargin: '0px 0px -12% 0px' });
  $$('[data-reveal]').forEach(el => io.observe(el));
}

// 从首页点进项目页：被点的那张截图和标题直接变成下一页的界面和大标题（浏览器不支持就是普通跳转）
addEventListener('pageswap', e => {
  if (!e.viewTransition) return; if (!moving()) return e.viewTransition.skipTransition();
  const m = /work\/([\w-]+)\.html/.exec(e.activation?.entry?.url || ''), c = m && $(`[data-slug="${m[1]}"]`); if (!c) return;
  const b = c.getBoundingClientRect(); if (b.bottom < 0 || b.top > innerHeight) return;
  const s = $('.wc-shot,.mc-shot', c), h = $('h3', c); s.style.transform = 'none'; s.style.viewTransitionName = 'shot'; h.style.viewTransitionName = 'case-title';
  e.viewTransition.finished.finally(() => { s.style.transform = s.style.viewTransitionName = h.style.viewTransitionName = ''; });
});

// 顶栏高亮块：滑到指针所在的那一项，离开就回到当前页
const nav = $('.nav');
if (nav && matchMedia('(hover:hover)').matches) {
  const ink = document.createElement('span'); ink.className = 'nav-ink'; ink.setAttribute('aria-hidden', 'true'); nav.prepend(ink); nav.classList.add('has-ink');
  const home = $('a[aria-current=page]', nav);
  const go = a => { if (!a) { ink.style.opacity = 0; return; } if (ink.style.opacity !== '1') { ink.style.transition = 'opacity .25s'; place(a); ink.offsetWidth; ink.style.transition = ''; } ink.style.opacity = 1; place(a); };
  const place = a => { ink.style.transform = `translateX(${a.offsetLeft}px)`; ink.style.width = a.offsetWidth + 'px'; };
  $$('a', nav).forEach(a => { a.addEventListener('pointerenter', () => go(a)); a.addEventListener('focus', () => go(a)); a.addEventListener('blur', () => go(home)); });
  nav.addEventListener('pointerleave', () => go(home)); go(home); document.fonts?.ready.then(() => home && place(home));
}

// 作品卡：截图跟着指针轻轻转，松开弹回去
if (matchMedia('(hover:hover) and (pointer:fine)').matches) $$('.work-card').forEach(card => {
  const shot = $('.wc-shot', card); let tx = 0, ty = 0, x = 0, y = 0, vx = 0, vy = 0, raf = 0, last = 0, inside = false;
  const step = now => {
    const dt = Math.min(.032, last ? (now - last) / 1000 : .016); last = now;
    vx += ((tx - x) * 150 - vx * 17) * dt; vy += ((ty - y) * 150 - vy * 17) * dt; x += vx * dt; y += vy * dt;
    shot.style.transform = `perspective(1400px) rotateY(${(x * 7).toFixed(2)}deg) rotateX(${(-y * 5).toFixed(2)}deg) translateY(-4px)`;
    raf = inside || Math.abs(vx) + Math.abs(vy) > .01 ? requestAnimationFrame(step) : 0;
  };
  card.addEventListener('pointerenter', () => { if (!moving() || innerWidth <= 1080) return; inside = true; card.classList.add('lean'); x = -.7; y = -.3; vx = vy = last = 0; if (!raf) raf = requestAnimationFrame(step); });
  card.addEventListener('pointermove', e => { if (!inside) return; const r = card.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top; tx = px / r.width * 2 - 1; ty = py / r.height * 2 - 1; card.style.setProperty('--px', px + 'px'); card.style.setProperty('--py', py + 'px'); });
  card.addEventListener('pointerleave', () => { inside = false; cancelAnimationFrame(raf); raf = 0; card.classList.remove('lean'); shot.style.transform = ''; });
});

$$('[data-top]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); scrollTo({ top: 0, behavior: moving() ? 'smooth' : 'auto' }); }));
$$('[data-print]').forEach(b => b.addEventListener('click', () => print()));

// 首页一分钟音频
const audio = $('.feature audio'), controls = $('.audio-controls');
if (audio && controls) {
  const play = $('.play-btn'), clock = $('.clock'), seek = $('.seek input');
  const fmt = n => { n = Math.max(0, Math.round(n)); return Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0'); };
  const draw = () => {
    const d = Number.isFinite(audio.duration) ? audio.duration : 60;
    seek.max = String(Math.round(d * 10) / 10); seek.value = audio.currentTime; seek.setAttribute('aria-valuetext', fmt(audio.currentTime));
    clock.textContent = fmt(audio.currentTime) + ' / ' + fmt(d);
    $('.play-icon', play).textContent = audio.paused ? '▶' : 'Ⅱ';
    $('.play-text', play).textContent = audio.paused ? play.dataset.lPlay : play.dataset.lPause;
  };
  const listen = async () => { try { await audio.play(); } catch { location.href = audio.currentSrc || audio.src; } draw(); };
  play.addEventListener('click', () => audio.paused ? listen() : audio.pause());
  seek.addEventListener('input', () => { audio.currentTime = Number(seek.value); draw(); });
  $$('[data-cue]').forEach(b => b.addEventListener('click', () => { audio.currentTime = Number(b.dataset.cue); listen(); }));
  ['timeupdate', 'play', 'pause', 'loadedmetadata', 'ended'].forEach(e => audio.addEventListener(e, draw));
  audio.hidden = true; controls.hidden = false; draw();
}

// 项目页：桌面端界面按 1280×800 渲染再等比缩放；窄屏换成截图 + 全屏打开
$$('.viewport').forEach(vp => {
  const frame = $('iframe', vp), src = frame.getAttribute('src'), W = +vp.dataset.vw, H = +vp.dataset.vh;
    const fb = document.createElement('div'); fb.className = 'vp-fallback';
  fb.innerHTML = `<img src="${vp.dataset.shot}" alt="" loading="lazy"><a href="${src}" target="_blank" rel="noopener">${T('打开界面复现', 'Open the recreation', 'Abrir la reconstrucción')} ↗</a>`;
  vp.append(fb);
  frame.removeAttribute('src');
  let loaded = false;
  const fit = () => {
    const w = vp.clientWidth, narrow = w < 620;
    vp.classList.toggle('narrow', narrow);
    if (narrow) return;
    if (!loaded) { vp.classList.add('wait'); frame.addEventListener('load', () => setTimeout(() => vp.classList.remove('wait'), 60), { once: true }); frame.src = src; loaded = true; }
    const s = w / W; frame.style.transform = `scale(${s})`; frame.style.width = W + 'px'; frame.style.height = H + 'px';
  };
  new ResizeObserver(fit).observe(vp); fit();
});

// ---------- 验证码：画在 canvas 上，点一下换一张 ----------
const CHARS = 'ABCDEFGHJKMNPQRSTUVWXY3456789';
function captcha(cv) {
  const g = cv.getContext('2d'); let code = '';
  const draw = () => {
    code = Array.from({ length: 4 }, () => CHARS[Math.floor(Math.random() * CHARS.length)]).join('');
    const W = cv.width, H = cv.height, rnd = (a, b) => a + Math.random() * (b - a);
    g.fillStyle = '#1d1c22'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 5; i++) { g.strokeStyle = `hsla(${rnd(300, 360)},50%,70%,.35)`; g.lineWidth = rnd(1, 2); g.beginPath(); g.moveTo(rnd(0, W), rnd(0, H)); g.bezierCurveTo(rnd(0, W), rnd(0, H), rnd(0, W), rnd(0, H), rnd(0, W), rnd(0, H)); g.stroke(); }
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(241,235,230,${rnd(.08, .3)})`; g.fillRect(rnd(0, W), rnd(0, H), 1.5, 1.5); }
    [...code].forEach((c, i) => {
      g.save(); g.translate(18 + i * 28, H / 2 + rnd(-3, 4)); g.rotate(rnd(-.38, .38));
      g.font = `600 ${Math.round(rnd(23, 28))}px "Geist Mono",Consolas,monospace`; g.textBaseline = 'middle'; g.textAlign = 'center';
      g.fillStyle = ['#efbfcf', '#f3c77d', '#8db5d8', '#f1ebe6'][i % 4]; g.fillText(c, 0, 0); g.restore();
    });
  };
  cv.addEventListener('click', draw); draw();
  return { ok: v => String(v).trim().toUpperCase() === code, next: draw };
}
const store = {
  get: k => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } },
  set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};

// ---------- 笔记：看起来有东西，但谁来都验证失败 ----------
function notesForm() {
  const f = document.createElement('form'); f.className = 'lock-form'; f.noValidate = true;
  f.innerHTML = `<label class="field"><span>${T('访问密码', 'Password')}</span><input name="pw" type="password" autocomplete="off"></label>
<label class="field cap"><span>${T('验证码', 'Code')}</span><span class="cap-row"><input name="cap" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false"><canvas width="132" height="46" role="img" aria-label="${T('验证码图片，点一下换一张', 'Code image, click for a new one')}" title="${T('看不清？点一下换一张', 'Can’t read it? Click for a new one')}"></canvas></span></label>
<button class="btn solid" type="submit">${T('验证', 'Verify')}</button><p class="lock-msg" role="status" aria-live="polite"></p>`;
  const cap = captcha($('canvas', f)), msg = $('.lock-msg', f), btn = $('button', f);
  let busy = false;
  f.addEventListener('submit', e => {
    e.preventDefault(); if (busy) return;
    const st = store.get('notesGate');
    if (st.until > Date.now()) { msg.textContent = T(`尝试次数过多，请 ${Math.ceil((st.until - Date.now()) / 60000)} 分钟后再试。`, `Too many attempts. Try again in ${Math.ceil((st.until - Date.now()) / 60000)} min.`); return; }
    if (!f.pw.value || !f.cap.value) { msg.textContent = T('请输入访问密码和验证码。', 'Enter the password and the code.'); return; }
    if (!cap.ok(f.cap.value)) { msg.textContent = T('验证码不对，换了一张。', 'Wrong code. Here’s a new one.'); cap.next(); f.cap.value = ''; return; }
    busy = true; btn.disabled = true; msg.textContent = T('正在验证…', 'Verifying…');
    setTimeout(() => {
      const n = (st.n || 0) + 1, id = Math.random().toString(16).slice(2, 10);
      store.set('notesGate', n >= 5 ? { n: 0, until: Date.now() + 10 * 60000 } : { n });
      msg.textContent = n >= 5 ? T('尝试次数过多，请 10 分钟后再试。', 'Too many attempts. Try again in 10 min.')
        : T(`验证失败（401）：访问密码不正确或已失效。请求编号 ${id}`, `Verification failed (401): wrong or expired password. Request ${id}`);
      f.pw.value = ''; f.cap.value = ''; cap.next(); busy = false; btn.disabled = false;
    }, 700 + Math.random() * 700);
  });
  return f;
}
$$('[data-notes-lock]').forEach(el => el.append(notesForm()));
let dlg;
$$('a[data-locked]').forEach(a => a.addEventListener('click', e => {
  if (!window.HTMLDialogElement || $('[data-notes-lock]')) return;
  e.preventDefault();
  if (!dlg) {
    dlg = document.createElement('dialog'); dlg.className = 'lock-dlg';
    dlg.innerHTML = `<div class="dlg-in"><button class="dlg-x" type="button" aria-label="${T('关闭', 'Close')}">×</button><p class="kicker">${T('笔记', 'Notes')}</p><h2>${T('需要访问密码', 'Password required')}</h2><p class="fine">${T('笔记暂时只给认识的人看。', 'For now the notes are for people I know.')}</p></div>`;
    $('.dlg-in', dlg).append(notesForm());
    $('.dlg-x', dlg).addEventListener('click', () => dlg.close());
    dlg.addEventListener('click', ev => { if (ev.target === dlg) dlg.close(); });
    document.body.append(dlg);
  }
  dlg.showModal(); setTimeout(() => $('input', dlg).focus(), 30);
}));

// ---------- 联系页：拼出邮箱、复制 ----------
$$('[data-mail]').forEach(a => {
  const [u, d] = a.dataset.mail.split('|'), addr = u + '@' + d;
  a.textContent = addr; a.href = 'mailto:' + addr;
  $$('[data-mail-go]').forEach(g => (g.href = 'mailto:' + addr));
  $$('[data-copy-mail]').forEach(b => b.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(addr); } catch { const r = document.createRange(); r.selectNodeContents(a); getSelection().removeAllRanges(); getSelection().addRange(r); document.execCommand('copy'); }
    const t = b.textContent; b.textContent = b.dataset.done; setTimeout(() => (b.textContent = t), 1600);
  }));
});

// ---------- 在线简历：用手机号派生密钥解密；手机号本身不在页面里 ----------
const gate = $('[data-cv-lock]');
if (gate) {
  const out = $('.cv-out', gate), box = $('.lock-box', gate), form = $('.lock-form', gate);
  const raw = $('.cv-data', gate), data = raw ? JSON.parse(raw.textContent) : null;
  const KEY = 'cvOpen-' + document.documentElement.lang;
  const show = html => {
    out.innerHTML = html; out.hidden = false; box.hidden = true;
    $$('[data-print]', out).forEach(b => b.addEventListener('click', () => print()));
  };
  try { const kept = sessionStorage.getItem(KEY); if (kept) show(kept); } catch {}
  if (form && data) {
    const L = form.dataset, msg = $('.lock-msg', form), btn = $('button', form), cap = captcha($('canvas', form));
    const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
    const norm = s => String(s).replace(/\D/g, '').replace(/^(00)?86(?=1\d{10}$)/, '');
    const unseal = async phone => {
      const enc = new TextEncoder();
      const base = await crypto.subtle.importKey('raw', enc.encode(phone), 'PBKDF2', false, ['deriveKey']);
      const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: b64(data.s), iterations: data.it, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
      return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(data.i) }, key, b64(data.d)));
    };
    let busy = false, timer;
    const wait = () => { const st = store.get('cvGate'); return Math.max(0, Math.ceil(((st.until || 0) - Date.now()) / 1000)); };
    const tick = () => {
      clearTimeout(timer); const s = wait();
      btn.disabled = s > 0 || busy;
      if (s > 0) { msg.textContent = L.lWait.replace('{s}', s); timer = setTimeout(tick, 1000); }
    };
    tick();
    form.addEventListener('submit', async e => {
      e.preventDefault();
      if (busy) { msg.textContent = L.lBusy2; return; }   // 一次只验一个，不并发
      if (wait() > 0) return tick();
      if (!window.crypto || !crypto.subtle) { msg.textContent = L.lNocrypto; return; }
      const phone = norm(form.phone.value);
      if (!phone || !form.cap.value) { msg.textContent = L.lEmpty; return; }
      if (!cap.ok(form.cap.value)) { msg.textContent = L.lCap; cap.next(); form.cap.value = ''; return; }
      busy = true; btn.disabled = true; msg.textContent = L.lBusy;
      try {
        const html = await unseal(phone);
        store.set('cvGate', {}); try { sessionStorage.setItem(KEY, html); } catch {}
        show(html); out.scrollIntoView({ behavior: moving() ? 'smooth' : 'auto', block: 'start' });
      } catch {
        const n = (store.get('cvGate').n || 0) + 1;
        store.set('cvGate', { n, until: n < 2 ? 0 : Date.now() + Math.min(300, 2 ** (n - 1)) * 1000 });
        msg.textContent = L.lBad; form.cap.value = ''; cap.next();
        busy = false; setTimeout(tick, 900); return;
      }
      busy = false;
    });
  }
}

// ---------- App 录屏：自己的播放键，不让浏览器的控制条压在 App 的按钮上 ----------
document.querySelectorAll('[data-reel]').forEach(fig => {
  const v = fig.querySelector('video'), scr = fig.querySelector('.screen'), d = fig.dataset; if (!v || !scr) return;
  const b = document.createElement('button'), r = document.createElement('input');
  b.type = 'button'; b.className = 'reel-play'; b.innerHTML = '<i aria-hidden="true"></i>';
  r.type = 'range'; r.className = 'reel-seek'; r.min = 0; r.max = 1000; r.value = 0; r.setAttribute('aria-label', d.lSeek);
  v.controls = false; v.tabIndex = -1; scr.append(b); scr.after(r);
  const draw = () => { const on = !v.paused && !v.ended; fig.classList.toggle('on', on); b.setAttribute('aria-label', on ? d.lPause : d.lPlay); };
  const pos = () => { const k = v.duration ? v.currentTime / v.duration : 0; if (!r.matches(':active')) r.value = k * 1000; r.style.setProperty('--k', r.value / 10 + '%'); };
  b.onclick = () => { if (v.paused || v.ended) { document.querySelectorAll('audio,video').forEach(m => m !== v && m.pause()); v.play().catch(() => {}); } else v.pause(); };
  r.oninput = () => { r.style.setProperty('--k', r.value / 10 + '%'); const go = () => { v.currentTime = r.value / 1000 * v.duration; }; if (v.duration) go(); else { v.addEventListener('loadedmetadata', go, { once: true }); v.preload = 'metadata'; v.load(); } };
  ['play', 'pause', 'ended'].forEach(e => v.addEventListener(e, draw)); v.addEventListener('timeupdate', pos); v.addEventListener('ended', () => { v.currentTime = 0; }); draw();
});
document.querySelectorAll('audio').forEach(a => a.addEventListener('play', () => document.querySelectorAll('[data-reel] video').forEach(v => v.pause())));
})();
