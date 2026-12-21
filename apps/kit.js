// 复现共用：语言参数、可复现的伪随机、演示角标（单独打开时才显示，嵌在项目页里不显示）。
(() => {
  const q = new URLSearchParams(location.search);
  const lang = q.get('lang') === 'en' ? 'en' : 'zh';
  const slug = (location.pathname.match(/apps\/([^/]+)\//) || [])[1] || '';
  const embedded = window.top !== window.self;
  const thumb = q.has('thumb');
  function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = Math.imul(s ^ (s >>> 15), 1 | s), s = (s + Math.imul(s ^ (s >>> 7), 61 | s)) ^ s, ((s ^ (s >>> 14)) >>> 0) / 4294967296)); }
  window.KIT = {
    lang, slug, embedded, thumb,
    t: (zh, en) => lang === 'en' ? en : zh,
    rng,
    pick: (r, a) => a[Math.floor(r() * a.length)],
    esc: s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    toast(msg) {
      let el = document.getElementById('kit-toast');
      if (!el) { el = document.createElement('div'); el.id = 'kit-toast'; el.setAttribute('role', 'status'); document.body.append(el); }
      el.textContent = msg; el.classList.add('on'); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('on'), 2200);
    }
  };
  const css = `#kit-badge{position:fixed;left:12px;bottom:12px;z-index:9999;display:flex;align-items:center;gap:8px;padding:7px 12px 7px 10px;border-radius:999px;background:#111114e8;color:#efbfcf;font:500 12px/1 "Geist Mono",ui-monospace,Consolas,monospace;text-decoration:none;box-shadow:0 6px 20px #0004;border:1px solid #efbfcf44}#kit-badge b{font:600 13px/1 system-ui;color:#fff}#kit-badge:hover{background:#000}
#kit-toast{position:fixed;left:50%;bottom:28px;z-index:9998;transform:translate(-50%,20px);opacity:0;pointer-events:none;padding:10px 16px;border-radius:10px;background:#16181d;color:#fff;font:500 13px/1.4 system-ui,"Microsoft YaHei",sans-serif;box-shadow:0 10px 30px #0005;transition:.3s cubic-bezier(.2,.7,.2,1)}#kit-toast.on{opacity:1;transform:translate(-50%,0)}`;
  const st = document.createElement('style'); st.textContent = css; document.head.append(st);
  addEventListener('DOMContentLoaded', () => {
    if (embedded || thumb) return;
    const a = document.createElement('a'); a.id = 'kit-badge';
    a.href = `../../${lang === 'en' ? 'en/' : ''}work/${slug}.html`;
    const bt = window.KIT_BADGE || {}; a.innerHTML = `<b>jax.</b>${bt[lang] || (lang === 'en' ? 'Recreation · demo data · back' : '界面复现 · 演示数据 · 返回')}`;
    document.body.append(a);
  });
})();
