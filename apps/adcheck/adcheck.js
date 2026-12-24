// 广告体检：视频全程只在浏览器里算，没有任何上传。算法在 core.js，声音放到 worker.js 里算。
import { demux, talk, cuts, luma } from './core.js';

const LG = document.documentElement.lang.slice(0, 2), i = { zh: 0, en: 1, es: 2 }[LG] ?? 1, t = (...a) => a[i];
const root = document.querySelector('[data-adcheck]'), HERE = new URL('.', import.meta.url);
const el = (tag, cls, txt) => { const n = document.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; return n; };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), x1 = v => v.toFixed(1), f1 = v => LG === 'es' ? x1(v).replace('.', ',') : x1(v);
const secs = v => t(`${f1(v)} 秒`, `${f1(v)} s`, `${f1(v)} s`), MAXMB = 300, MAXS = 300, SW = 45, SH = 80;

// 安全区：上、右、下、左各留多少（占画面的比例）。Reels、Shorts 是官方数字；TikTok 官方只给下载模板，这里是近似
const P = {
  tiktok: { n: 'TikTok', safe: [130 / 1920, 140 / 1080, 484 / 1920, 44 / 1080], about: true, min: 540, rec: 720 },
  reels: { n: 'Reels', safe: [.14, .06, .35, .06], min: 540, rec: 1080, best: '1440×2560' },
  shorts: { n: 'Shorts', safe: [288 / 1920, 192 / 1080, 672 / 1920, 48 / 1080], min: 540, rec: 1080, best: '1080×1920' }
};
let plat = 'tiktok', cur = null, items = [], busy = false, after = false, zone = true;

// ---------- 骨架 ----------
root.innerHTML = `
<div class="ac-bar">
 <div class="ac-tabs" role="tablist"></div>
 <label class="btn solid ac-pick">${t('换成你的视频', 'Try your own video', 'Prueba con tu video')}<input type="file" accept="video/*" multiple></label>
</div>
<div class="ac-main">
 <div class="ac-view">
  <div class="ac-screen"><video playsinline preload="auto"></video><canvas class="ac-scan" width="270" height="480"></canvas><div class="ac-zone" aria-hidden="true"><i></i></div><button class="ac-play" type="button" aria-label="${t('播放', 'Play', 'Reproducir')}"><i aria-hidden="true"></i></button></div>
  <div class="ac-opts"><button type="button" class="ac-sw" data-k="zone" aria-pressed="true">${t('安全区', 'Safe zone', 'Zona segura')}</button><button type="button" class="ac-sw" data-k="after" aria-pressed="false">${t('试听改后的音量', 'Hear it fixed', 'Oír corregido')}</button></div>
 </div>
 <div class="ac-side">
  <div class="ac-head"><h3 aria-live="polite"></h3><div class="ac-seg" role="group" aria-label="${t('投放平台', 'Platform', 'Plataforma')}">${Object.entries(P).map(([k, p]) => `<button type="button" data-p="${k}" aria-pressed="${k === plat}">${p.n}</button>`).join('')}</div></div>
  <ol class="ac-list"></ol>
 </div>
</div>
<div class="ac-time"><div class="ac-tracks"></div></div>
<div class="ac-foot"><span>${t('视频只在你的电脑上算，不上传。MP4、MOV、WebM，5 分钟以内。', 'Your video never leaves your computer. MP4, MOV or WebM, up to 5 minutes.', 'Tu video no sale de tu equipo. MP4, MOV o WebM, hasta 5 minutos.')}</span><button type="button" class="ac-csv" hidden>${t('导出表格', 'Export CSV', 'Exportar CSV')}</button></div>
<div class="ac-over" aria-hidden="true">${t('松手就开始', 'Drop to start', 'Suelta para empezar')}</div>`;
const $ = s => root.querySelector(s), video = $('video'), scan = $('.ac-scan'), sctx = scan.getContext('2d'), list = $('.ac-list'), head = $('.ac-head h3'), tabs = $('.ac-tabs'), tracks = $('.ac-tracks');

// ---------- 看画面 ----------
const small = Object.assign(document.createElement('canvas'), { width: SW, height: SH }).getContext('2d', { willReadFrequently: true });
function look(src, rot, time, into, every) {
  const put = (c, w, h) => { c.save(); if (rot) { c.translate(w / 2, h / 2); c.rotate(rot * Math.PI / 180); const q = rot % 180; c.drawImage(src, -(q ? h : w) / 2, -(q ? w : h) / 2, q ? h : w, q ? w : h); } else c.drawImage(src, 0, 0, w, h); c.restore(); };
  put(small, SW, SH);
  const d = small.getImageData(0, 0, SW, SH).data, px = new Uint8Array(SW * SH * 3); for (let a = 0, b = 0; a < d.length; a += 4) { px[b++] = d[a]; px[b++] = d[a + 1]; px[b++] = d[a + 2]; }
  into.frames.push({ t: time, px });
  if (time >= into.nextThumb) { const c = document.createElement('canvas'); c.width = 72; c.height = 128; put(c.getContext('2d'), 72, 128); into.thumbs.push({ t: time, c }); into.nextThumb = time + every; put(sctx, scan.width, scan.height); }
}
const idle = () => new Promise(r => setTimeout(r));

// 首选：直接解码每一帧，不受播放速度限制，切点准到一帧
async function byDecode(buf, info, into, on) {
  const v = info.video, cfg = { codec: v.codec, codedWidth: v.width, codedHeight: v.height, description: v.description, optimizeForLatency: false };
  if (!('VideoDecoder' in window) || !(await VideoDecoder.isConfigSupported(cfg).catch(() => ({}))).supported) return false;
  const every = Math.max(.12, v.duration / 160), step = Math.max(1, Math.floor(v.fps / 24 + .01)); let bad = null, got = 0, last = -1;
  const dec = new VideoDecoder({
    output: f => { try { const s = f.timestamp / 1e6; if (got++ % step === 0 && s >= -.001 && s > last) { last = s; look(f, v.rot, Math.max(0, s), into, every); } } catch (e) { bad = e; } finally { f.close(); } },
    error: e => (bad = e)
  });
  dec.configure(cfg);
  for (let k = 0; k < v.count && !bad; k++) {
    dec.decode(new EncodedVideoChunk({ type: v.key[k] ? 'key' : 'delta', timestamp: Math.round(v.time(k) * 1e6), data: new Uint8Array(buf, v.off[k], v.size(k)) }));
    while (dec.decodeQueueSize > 12 && !bad) await new Promise(r => setTimeout(r, 2));
    if (k % 24 === 0) { on(k / v.count); await idle(); }
  }
  if (!bad) await dec.flush().catch(e => (bad = e));
  if (dec.state !== 'closed') dec.close();
  if (bad || into.frames.length < 2) { into.frames.length = into.thumbs.length = 0; into.nextThumb = 0; return false; }
  return true;
}
// 解不了的格式：让浏览器自己快进着跳，每秒看 10 帧
async function bySeek(url, dur, into, on) {
  const v = Object.assign(document.createElement('video'), { muted: true, playsInline: true, preload: 'auto', src: url }), every = Math.max(.12, dur / 160), step = Math.max(.1, dur / 900);
  await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = () => no(Error('video')); });
  for (let s = 0; s < dur - .02; s += step) { await new Promise(r => { v.onseeked = r; v.currentTime = s; }); look(v, 0, s, into, every); on(s / dur); }
}

// ---------- 听声音 ----------
const ask = (msg, move, on) => new Promise((ok, no) => {
  const w = new Worker(new URL('worker.js', HERE), { type: 'module' });
  w.onmessage = ({ data }) => { if (data.p != null) return on && on(data.p); w.terminate(); ok(data); };
  w.onerror = e => { w.terminate(); no(e); }; w.postMessage(msg, move);
});
async function listen(buf, on) {
  let a; try { a = await new OfflineAudioContext(2, 48000, 48000).decodeAudioData(buf); } catch { return null; }
  const off = new OfflineAudioContext(1, Math.max(1, Math.ceil(a.duration * 16000)), 16000), s = off.createBufferSource(); s.buffer = a; s.connect(off.destination); s.start();
  const mono = (await off.startRendering()).getChannelData(0), ch = Array.from({ length: a.numberOfChannels }, (_, k) => a.getChannelData(k).slice());
  const [l, v] = await Promise.all([ask({ ch, fs: 48000 }, ch.map(c => c.buffer)), ask({ mono }, [mono.buffer], on)]);
  return { ...l.loud, channels: a.numberOfChannels, talk: v.prob ? talk(v.prob, a.duration) : null };
}

// ---------- 体检一条 ----------
async function examine(it) {
  busy = true; it.state = 'run'; root.classList.add('busy'); show(it);
  const step = (n, p) => { if (cur === it) steps(n, p); };
  try {
    if (!it.file) it.file = await (await fetch(it.url)).blob();
    it.src = it.src || URL.createObjectURL(it.file); if (cur === it) video.src = it.src;
    const meta = await new Promise((ok, no) => { const v = document.createElement('video'); v.preload = 'metadata'; v.onloadedmetadata = () => ok({ w: v.videoWidth, h: v.videoHeight, d: v.duration }); v.onerror = () => no(Error('read')); v.src = it.src; });
    if (!meta.w || !isFinite(meta.d)) throw Error('read');
    if (meta.d > MAXS || it.file.size > MAXMB * 1048576) throw Error('big');
    step(0, 0);
    const buf = await it.file.arrayBuffer(), into = { frames: [], thumbs: [], nextThumb: 0 }; let info = null; try { info = demux(buf); } catch {}
    if (!(info && await byDecode(buf, info, into, p => step(0, p)))) await bySeek(it.src, meta.d, into, p => step(0, p));
    step(1, 0);
    const c = cuts(into.frames, meta.d), lum = into.frames.map(f => [f.t, luma(f.px)]), lit = lum.find(x => x[1] >= 26);
    const snd = await listen(buf, p => step(1, p));
    it.r = { ...meta, mb: it.file.size / 1048576, kbps: it.file.size * 8 / 1000 / meta.d, fps: info ? info.video.fps : 0, codec: info ? info.video.fourcc : '', shots: c.shots, cuts: c.at, black: lum[0][1] < 26 ? (lit ? lit[0] : meta.d) : 0, thumbs: into.thumbs, snd };
    it.state = 'done';
  } catch (e) { it.state = 'bad'; it.err = e.message; console.warn('adcheck', e); }
  busy = false; root.classList.remove('busy'); if (cur === it) { show(it); if (it.r) rest(it.r); } else drawTabs();
  const next = items.find(x => x.state === 'wait' && x.own); if (next) examine(next);
}

// ---------- 判断：红 = 要改，黄 = 看一眼，绿 = 没问题，粉 = 得你自己看 ----------
function judge(r) {
  const p = P[plat], out = [], add = (lv, k, val, tip, at, more) => out.push({ lv, k, val, tip, at, more }), s = r.snd;
  // 开口
  const k1 = t('几秒开口', 'First words', 'Primera voz');
  if (!s) add(2, k1, t('没有声音', 'No sound', 'Sin sonido'), t('整条视频没有音轨。', 'There is no audio track at all.', 'El video no tiene pista de audio.'));
  else if (!s.talk) add(1, k1, '—', t('人声模型没加载出来，刷新再试。', 'The speech model didn’t load. Refresh and try again.', 'No cargó el modelo de voz. Recarga la página.'));
  else if (!s.talk.length) add(1, k1, t('没听到人说话', 'Nobody speaks', 'Nadie habla'), t('要是故意不说话，前 3 秒得靠画面和大字把卖点讲出来。', 'If that’s on purpose, the picture has to carry the offer in the first 3 seconds.', 'Si es a propósito, la imagen debe contar la oferta en los primeros 3 segundos.'));
  else { const a = s.talk[0][0]; add(a <= 2 ? 0 : a <= 3 ? 1 : 2, k1, secs(a), a <= 2 ? t('开口够快。', 'Quick enough.', 'Arranca rápido.') : t(`前 3 秒就要讲清卖点。把 ${f1(a)} 秒前没用的剪掉。`, `The offer should land within 3 seconds. Trim what comes before ${f1(a)} s.`, `La oferta debe quedar clara en 3 segundos. Recorta lo que hay antes del segundo ${f1(a)}.`), a); }
  // 开头
  add(r.black > .15 ? 2 : 0, t('第一眼', 'First frame', 'Primer cuadro'), r.black > .15 ? t(`黑屏 ${f1(r.black)} 秒`, `${f1(r.black)} s of black`, `${f1(r.black)} s en negro`) : t('有画面', 'Has a picture', 'Con imagen'), r.black > .15 ? t('刷到黑屏，人已经划走了。直接从有画面的那一帧开始。', 'People have scrolled past by then. Start on a real picture.', 'Para entonces ya deslizaron. Empieza con una imagen.') : t('没有黑屏开头。', 'No black opening.', 'No empieza en negro.'), 0);
  // 响度
  if (s && isFinite(s.I)) {
    const d = s.I + 14, a = Math.abs(d); add(a <= 2 ? 0 : a <= 5 ? 1 : 2, t('响度', 'Loudness', 'Volumen'), `${f1(s.I)} LUFS`, a <= 2 ? t('和信息流里的其他视频差不多响。', 'About as loud as the rest of the feed.', 'Suena como el resto del feed.') : d < 0 ? t(`比常见的 −14 小了 ${f1(a)} dB，夹在别人中间会听不清。`, `${f1(a)} dB below the usual −14. It will sound weak between other videos.`, `${f1(a)} dB por debajo de los −14 habituales. Sonará débil entre otros videos.`) : t(`比常见的 −14 大了 ${f1(a)} dB，平台会压下来，还容易吵到人。`, `${f1(a)} dB above the usual −14. Platforms will turn it down.`, `${f1(a)} dB por encima de los −14 habituales. La plataforma lo bajará.`), null, a > 2 ? 'cmd' : null);
    add(s.TP <= -1 ? 0 : s.TP <= 0 ? 1 : 2, t('会不会破音', 'Clipping', 'Distorsión'), `${f1(s.TP)} dBTP`, s.TP <= -1 ? t('峰值留了余量。', 'There is headroom left.', 'Queda margen.') : t('峰值太满，转码后可能破音。压到 −1 以下。', 'Peaks are too hot and may distort after transcoding. Keep them under −1.', 'Los picos están al límite y pueden distorsionar. Déjalos por debajo de −1.'));
  }
  // 节奏
  const n = r.shots.length, avg = r.d / n, long = r.shots.reduce((a, b) => b[1] - b[0] > a[1] - a[0] ? b : a), L = long[1] - long[0], early = r.cuts.some(c => c.t < 3.05), slow = avg > 4 || L > 6 || !early && r.d > 5;
  add(slow ? 1 : 0, t('剪辑节奏', 'Pacing', 'Ritmo'), n === 1 ? t('一镜到底', 'Single take', 'Una sola toma') : t(`${n} 个镜头，平均 ${f1(avg)} 秒`, `${n} shots, ${f1(avg)} s each`, `${n} planos, ${f1(avg)} s de media`), !slow ? t('画面换得够勤。', 'The picture keeps moving.', 'La imagen cambia lo suficiente.') : !early && r.d > 5 ? t(`前 3 秒画面没换过，最长一个镜头 ${f1(L)} 秒。`, `Nothing changes in the first 3 seconds. The longest shot runs ${f1(L)} s.`, `Nada cambia en los primeros 3 segundos. El plano más largo dura ${f1(L)} s.`) : t(`最长一个镜头 ${f1(L)} 秒，中间插个特写或者换个景。`, `The longest shot runs ${f1(L)} s. Break it with a close-up.`, `El plano más largo dura ${f1(L)} s. Córtalo con un primer plano.`), long[0]);
  // 画幅
  const ratio = r.w / r.h, ok = Math.abs(ratio - 9 / 16) < .012, w = Math.min(r.w, r.h);
  add(!ok || w < p.min ? 2 : w < p.rec ? 1 : 0, t('画幅', 'Frame', 'Formato'), `${r.w}×${r.h}`, !ok ? t('不是 9:16 竖屏，会留黑边或者被裁。', 'Not 9:16 vertical, so it will be letterboxed or cropped.', 'No es vertical 9:16: tendrá bandas o se recortará.') : w < p.min ? t(`低于 ${p.n} 的最低要求 540×960。`, `Below ${p.n}’s 540×960 minimum.`, `Por debajo del mínimo de ${p.n}: 540×960.`) : w < p.rec ? t(`能投，${p.n} 官方推荐 ${p.best}。`, `It will run, but ${p.n} recommends ${p.best}.`, `Se puede publicar, pero ${p.n} recomienda ${p.best}.`) : t('9:16，清晰度够。', '9:16 and sharp enough.', '9:16 y con buena resolución.'));
  // 文件
  const weak = plat === 'tiktok' && r.kbps < 516, mono = plat === 'reels' && s && s.channels < 2, len = t(`${f1(r.d)} 秒 · ${f1(r.mb)} MB`, `${f1(r.d)} s · ${f1(r.mb)} MB`, `${f1(r.d)} s · ${f1(r.mb)} MB`);
  add(weak ? 2 : mono ? 1 : 0, t('文件', 'File', 'Archivo'), len, weak ? t(`码率 ${Math.round(r.kbps)} kbps，TikTok 要求至少 516。`, `${Math.round(r.kbps)} kbps. TikTok needs at least 516.`, `${Math.round(r.kbps)} kbps. TikTok pide al menos 516.`) : mono ? t('单声道。Reels 推荐立体声、128 kbps 以上。', 'Mono. Reels recommends stereo at 128 kbps or more.', 'Mono. Reels recomienda estéreo a 128 kbps o más.') : t('时长、大小、码率都在要求内。', 'Length, size and bitrate are all fine.', 'Duración, peso y bitrate correctos.'));
  const lastShot = r.shots[n - 1];
  add(3, t('按钮会不会被挡', 'Covered buttons', 'Botones tapados'), '', t(`画面上暗掉的是 ${p.n} 自己的按钮和文案${p.about ? '（约）' : ''}。看看你的字幕和按钮有没有掉进去。`, `The dimmed area is where ${p.n} puts its own buttons and text${p.about ? ' (approx.)' : ''}. Check that your captions and CTA stay out of it.`, `La zona oscura es donde ${p.n} pone sus botones y textos${p.about ? ' (aprox.)' : ''}. Comprueba que tus subtítulos y tu botón no caigan ahí.`), (lastShot[0] + lastShot[1]) / 2);
  return out.sort((a, b) => [2, 1, 3, 0].indexOf(a.lv) - [2, 1, 3, 0].indexOf(b.lv));
}
const command = it => { const s = it.r.snd, q = v => v.toFixed(2), n = it.own ? it.name : 'ad.mp4', ext = n.replace(/\.[^.]+$/, ''); return `ffmpeg -i "${n}" -c:v copy -af loudnorm=I=-14:TP=-1:LRA=11:measured_I=${q(s.I)}:measured_TP=${q(s.TP)}:measured_LRA=${q(s.LRA)}:measured_thresh=${q(s.thresh)}:linear=true -ar 48000 -c:a aac -b:a 192k "${ext}_-14LUFS.mp4"`; };

// ---------- 画结果 ----------
const MARK = [t('没问题', 'Fine', 'Bien'), t('看一眼', 'Check', 'Revisar'), t('要改', 'Fix', 'Corregir'), t('你来看', 'You', 'Tú')];
function drawTabs() {
  tabs.replaceChildren(...items.map(it => { const b = el('button', 'ac-tab', it.name); b.type = 'button'; b.role = 'tab'; b.setAttribute('aria-selected', it === cur); if (it.state === 'done') { const v = judge(it.r), n = v.filter(x => x.lv === 2).length; b.append(el('i', n ? 'l2' : v.some(x => x.lv === 1) ? 'l1' : 'l0')); } b.onclick = () => { video.pause(); if (it.state === 'wait' && !busy) { cur = it; examine(it); } else { show(it); if (it.r) { const go = () => rest(it.r); video.readyState ? go() : video.addEventListener('loadedmetadata', go, { once: true }); } } }; return b; }));
  $('.ac-csv').hidden = !items.some(x => x.own && x.state === 'done');
}
function steps(n, p) {
  const S = [t('一帧一帧看画面', 'Looking at every frame', 'Mirando cada cuadro'), t('听响度，找人声', 'Listening for loudness and speech', 'Escuchando volumen y voz')];
  head.textContent = t('正在看…', 'Checking…', 'Revisando…');
  if (list.children.length !== 2 || !list.firstChild.classList.contains('ac-step')) list.replaceChildren(...S.map(x => { const l = el('li', 'ac-step'); l.append(el('span', '', x), el('b')); return l; }));
  [...list.children].forEach((l, k) => { l.classList.toggle('on', k === n); l.classList.toggle('ok', k < n); l.style.setProperty('--p', k < n ? 1 : k === n ? clamp(p, .02, 1) : 0); });
}
function show(it) {
  cur = it; drawTabs(); root.classList.toggle('done', it.state === 'done'); root.dataset.state = it.state;
  if (it.src && video.src !== it.src) { video.src = it.src; }
  tracks.replaceChildren();
  if (it.state === 'bad') { head.textContent = it.err === 'big' ? t('太大了', 'Too big', 'Demasiado grande') : t('打不开这条', 'Can’t open this one', 'No se puede abrir'); list.replaceChildren(Object.assign(el('li', 'ac-note'), { textContent: it.err === 'big' ? t(`最多 5 分钟、${MAXMB} MB。先剪短或者压一下。`, `Up to 5 minutes and ${MAXMB} MB. Trim or compress it first.`, `Máximo 5 minutos y ${MAXMB} MB. Recórtalo o comprímelo antes.`) : t('这个浏览器放不了它的编码。转成 H.264 的 MP4 再试，或者换 Chrome、Edge。', 'This browser can’t play its codec. Convert it to H.264 MP4, or use Chrome or Edge.', 'Este navegador no lee su códec. Conviértelo a MP4 H.264 o usa Chrome o Edge.') })); return; }
  if (it.state !== 'done') return steps(0, 0);
  const v = judge(it.r), n = v.filter(x => x.lv === 2).length, m = v.filter(x => x.lv === 1).length;
  head.textContent = n ? t(`${n} 处要改`, `${n} thing${n > 1 ? 's' : ''} to fix`, `${n} cosa${n > 1 ? 's' : ''} por corregir`) : m ? t(`没有硬伤，${m} 处看一眼`, `No real problems, ${m} to check`, `Sin fallos graves, ${m} por revisar`) : t('没挑出毛病', 'Nothing to complain about', 'Sin quejas');
  list.replaceChildren(...v.map(x => {
    const l = el('li', 'ac-row l' + x.lv), b = el('button'); b.type = 'button'; const top = el('span', 'ac-k'); top.append(el('i', '', MARK[x.lv]), el('b', '', x.k), el('em', '', x.val)); b.append(top, el('span', 'ac-tip', x.tip)); b.disabled = x.at == null; b.onclick = () => { if (x.lv === 3) setZone(true); seek(x.at); }; l.append(b);
    if (x.more === 'cmd') { const c = el('button', 'ac-cmd', t('复制 FFmpeg 命令，一步改好', 'Copy the FFmpeg command that fixes it', 'Copiar el comando FFmpeg que lo corrige')); c.type = 'button'; c.onclick = async () => { const s = command(it); try { await navigator.clipboard.writeText(s); c.textContent = t('已复制', 'Copied', 'Copiado'); } catch { c.textContent = s; } }; l.append(c); }
    return l;
  }));
  drawTime(it.r); setZone(zone); tick();
}
function drawTime(r) {
  const row = (name, cls) => { const x = el('div', 'ac-tr ' + cls), b = el('div', 'ac-lane'); x.append(el('span', 'ac-name', name), b); tracks.append(x); return b; }, pc = s => s / r.d * 100 + '%';
  const a = row(t('镜头', 'Shots', 'Planos'), 'shots');
  for (const [s, e] of r.shots) { const d = el('div', 'ac-shot'), mid = (s + e) / 2; d.style.left = pc(s); d.style.width = pc(e - s); d.title = `${f1(s)}–${f1(e)} s`; const T = r.thumbs.filter(x => x.t >= s - .02 && x.t < e), many = clamp(Math.round((e - s) / r.d * 14), 1, 6); for (let k = 0; k < many; k++) { const want = many === 1 ? mid : s + (e - s) * (k + .5) / many, th = (T.length ? T : r.thumbs).reduce((p, q) => Math.abs(q.t - want) < Math.abs(p.t - want) ? q : p), c = document.createElement('canvas'); c.width = 72; c.height = 128; c.getContext('2d').drawImage(th.c, 0, 0); d.append(c); } a.append(d); }
  if (r.snd) {
    const b = row(t('人声', 'Speech', 'Voz'), 'talk'); for (const [s, e] of r.snd.talk || []) { const d = el('i'); d.style.left = pc(s); d.style.width = pc(e - s); b.append(d); }
    const c = row(t('响度', 'Loudness', 'Volumen'), 'loud'), Y = v => clamp((-6 - v) / 34, 0, 1) * 60, cv = r.snd.curve, q = Math.max(1, Math.floor(cv.length / 600)); let p = ''; for (let k = 0; k < cv.length; k += q) { let m = -70; for (let j = k; j < Math.min(cv.length, k + q); j++) m = Math.max(m, cv[j]); p += `${p ? 'L' : 'M'}${((k * r.snd.hop + .2) / r.d * 1000).toFixed(1)} ${Y(m).toFixed(1)}`; }
    c.innerHTML = `<svg viewBox="0 0 1000 60" preserveAspectRatio="none" aria-hidden="true"><rect x="0" y="${Y(-12)}" width="1000" height="${Y(-16) - Y(-12)}"/><path d="${p}" vector-effect="non-scaling-stroke"/></svg><small style="top:${Y(-14) / 60 * 100}%">−14</small>`;
  }
  if (r.d > 3.2) { const m = el('div', 'ac-three'); m.style.setProperty('--x', 3 / r.d); m.append(el('span', '', t('3 秒', '3 s', '3 s'))); tracks.append(m); }
  tracks.append(el('div', 'ac-ph'));
}

// ---------- 播放 ----------
let ac, gain, lim, parked = false;
// 停在最后一个镜头：按钮一般在那儿，正好对着安全区看
const rest = r => { const s = r.shots[r.shots.length - 1]; video.currentTime = s[0] + (s[1] - s[0]) * .7; parked = true; };
const start = () => { if (parked) { video.currentTime = 0; parked = false; } level(); return video.play().catch(() => {}); };
const seek = s => { parked = false; if (s != null) video.currentTime = Math.min(s, (cur.r ? cur.r.d : 1e9) - .05); };
function setZone(on) { zone = on; root.classList.toggle('zoned', on); $('[data-k=zone]').setAttribute('aria-pressed', on); const s = P[plat].safe, z = $('.ac-zone i').style; z.top = s[0] * 100 + '%'; z.right = s[1] * 100 + '%'; z.bottom = s[2] * 100 + '%'; z.left = s[3] * 100 + '%'; }
function level() { if (!ac && after) { ac = new AudioContext(); const m = ac.createMediaElementSource(video); gain = ac.createGain(); lim = ac.createDynamicsCompressor(); lim.threshold.value = -2; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = .002; lim.release.value = .12; m.connect(gain).connect(lim).connect(ac.destination); } if (ac) { ac.resume(); const s = cur && cur.r && cur.r.snd; gain.gain.setTargetAtTime(after && s && isFinite(s.I) ? 10 ** (clamp(-14 - s.I, -24, 24) / 20) : 1, ac.currentTime, .02); } }
$('[data-k=zone]').onclick = () => setZone(!zone);
$('[data-k=after]').onclick = e => { after = !after; e.currentTarget.setAttribute('aria-pressed', after); level(); if (after && video.paused) start(); };
$('.ac-play').onclick = () => { if (busy && cur.state !== 'done') return; if (video.paused) { document.querySelectorAll('audio,video').forEach(m => m !== video && m.pause()); start(); } else video.pause(); };
['play', 'pause', 'ended'].forEach(k => video.addEventListener(k, () => { root.classList.toggle('playing', !video.paused); $('.ac-play').setAttribute('aria-label', video.paused ? t('播放', 'Play', 'Reproducir') : t('暂停', 'Pause', 'Pausar')); if (!video.paused) requestAnimationFrame(run); }));
video.addEventListener('seeked', tick);
function tick() { const p = tracks.querySelector('.ac-ph'); if (p && cur && cur.r) p.style.setProperty('--x', clamp(video.currentTime / cur.r.d, 0, 1)); }
function run() { tick(); if (!video.paused) requestAnimationFrame(run); }
let drag = false; const scrub = e => { const lane = tracks.querySelector('.ac-lane'); if (!lane || !cur.r) return; parked = false; const b = lane.getBoundingClientRect(); video.currentTime = clamp((e.clientX - b.left) / b.width, 0, .999) * cur.r.d; tick(); };
tracks.addEventListener('pointerdown', e => { if (e.button || !cur.r) return; drag = true; tracks.setPointerCapture(e.pointerId); scrub(e); });
tracks.addEventListener('pointermove', e => drag && scrub(e)); ['pointerup', 'pointercancel'].forEach(k => tracks.addEventListener(k, () => (drag = false)));

// ---------- 平台、选文件、导出 ----------
$('.ac-seg').onclick = e => { const b = e.target.closest('[data-p]'); if (!b) return; plat = b.dataset.p; root.querySelectorAll('[data-p]').forEach(x => x.setAttribute('aria-pressed', x === b)); if (cur && cur.state === 'done') { const T = video.currentTime; show(cur); video.currentTime = T; } setZone(zone); };
function take(files) {
  const v = [...files].filter(f => /^video\//.test(f.type) || /\.(mp4|mov|m4v|webm|mkv)$/i.test(f.name)).slice(0, 20); if (!v.length) return;
  items = items.filter(x => x.own || x.state !== 'wait'); const add = v.map(f => ({ name: f.name, file: f, own: true, state: 'wait' })); items = [...add, ...items]; video.pause(); cur = add[0]; drawTabs(); if (!busy) examine(add[0]); else show(add[0]);
}
$('.ac-pick input').onchange = e => { take(e.target.files); e.target.value = ''; };
let depth = 0; const zoneEl = document;
zoneEl.addEventListener('dragenter', e => { if ([...e.dataTransfer.types].includes('Files')) { depth++; root.classList.add('over'); } });
zoneEl.addEventListener('dragleave', () => { if (--depth <= 0) { depth = 0; root.classList.remove('over'); } });
zoneEl.addEventListener('dragover', e => e.preventDefault());
zoneEl.addEventListener('drop', e => { e.preventDefault(); depth = 0; root.classList.remove('over'); take(e.dataTransfer.files); });
$('.ac-csv').onclick = () => {
  const H = [t('文件', 'File', 'Archivo'), t('时长(秒)', 'Length (s)', 'Duración (s)'), t('尺寸', 'Size', 'Tamaño'), 'MB', 'kbps', 'fps', t('开口(秒)', 'First words (s)', 'Primera voz (s)'), 'LUFS', 'dBTP', t('镜头数', 'Shots', 'Planos'), t('平均镜头(秒)', 'Avg shot (s)', 'Plano medio (s)'), t('黑屏(秒)', 'Black (s)', 'Negro (s)'), t('要改', 'To fix', 'Por corregir')];
  const cell = v => { v = String(v); if (/^[=+@\-]/.test(v) && isNaN(v)) v = "'" + v; return `"${v.replace(/"/g, '""')}"`; };
  const R = items.filter(x => x.own && x.state === 'done').map(({ name, r }) => [name, x1(r.d), `${r.w}x${r.h}`, x1(r.mb), Math.round(r.kbps), r.fps ? r.fps.toFixed(2) : '', r.snd && r.snd.talk && r.snd.talk[0] ? x1(r.snd.talk[0][0]) : '', r.snd && isFinite(r.snd.I) ? x1(r.snd.I) : '', r.snd ? x1(r.snd.TP) : '', r.shots.length, x1(r.d / r.shots.length), x1(r.black), judge(r).filter(x => x.lv === 2).map(x => x.k).join(' / ')]);
  const a = el('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + [H, ...R].map(l => l.map(cell).join(',')).join('\r\n')], { type: 'text/csv' })); a.download = 'ad-check.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};

// ---------- 开场：滚到眼前，先拿一条有毛病的示例跑一遍 ----------
items = [{ name: t('薯条险 · 有毛病的', 'Fries insurance · with problems', 'Papa Segura · con fallos'), url: new URL('bad.mp4', HERE), state: 'wait' }, { name: t('薯条险 · 改好的', 'Fries insurance · fixed', 'Papa Segura · corregido'), url: new URL('good.mp4', HERE), state: 'wait' }];
cur = items[0]; drawTabs(); steps(0, 0); setZone(true);
const io = new IntersectionObserver(r => { if (r.some(x => x.isIntersecting)) { io.disconnect(); if (cur.state === 'wait' && !busy) examine(cur); } }, { rootMargin: '0px 0px -20% 0px' }); io.observe(root);
window.ADCHECK = { get items() { return items; }, get cur() { return cur; } }; // 自测用
