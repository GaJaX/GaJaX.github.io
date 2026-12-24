(() => {
const { rng, pick, esc, toast } = KIT;
const $ = s => document.querySelector(s);
const R = rng(20260712);

// ---------- 演示数据：只有 DiDi、Duxi、MexDin 留名，其他竞品匿名；素材、评分、评论和数字都是演示 ----------
const BRANDS = [
  { name: 'DiDi Finanzas', mk: ['MX'] }, { name: 'Duxi', mk: ['MX'] }, { name: 'MexDin', mk: ['MX'] }, { name: '竞品 03', mk: ['MX'] }, { name: '竞品 05', mk: ['MX'] },
  { name: '竞品 01', mk: ['CO'] }, { name: '竞品 12', mk: ['CO'] },
  { name: '竞品 10', mk: ['AR'] }, { name: '竞品 06', mk: ['AR'] }
];
// 我方素材：包名不上网页，用 A / B 包代替
const OWNB = [{ name: 'A 包', own: 1, mk: ['MX', 'PE'] }, { name: 'B 包', own: 1, mk: ['MX', 'AR'] }];
const OMK = ['MX', 'PE', 'AR'];
const SRC = ['Meta 广告资料库', 'TikTok Creative Center', 'Google 广告透明中心', '第三方投放情报'];
const MK = ['MX', 'CO', 'AR'];
const HOOK = ['痛点提问', '反差开场', '真人口播', '街头采访', '情景短剧', '数字冲击', '前后对比', 'UGC 自拍'];
const SELL = ['极速到账', '低门槛', '无需担保', '首借免息', '额度提升', '隐私安全'];
const CTA = ['立即下载', '点击测额度', '限时领取', '注册即享'];
const STORY = ['月底缺钱', '突发医疗', '进货周转', '节日开销', '手机坏了', '房租到期'];
const VIS = ['真人', '屏幕录制', '动画', '数字人', '混剪'];
const LINES = {
  '痛点提问': ['¿Te falta para la quincena?', '¿Otra vez sin dinero a fin de mes?', '¿Y si mañana se te descompone el carro?'],
  '反差开场': ['Me rechazaron en el banco… y 10 minutos después', 'Todos me dijeron que no. Esta app me dijo que sí'],
  '真人口播': ['Te voy a contar cómo pagué la renta a tiempo', 'Soy Mariana y esto me salvó la semana'],
  '街头采访': ['¿Cuánto tardas en conseguir un préstamo?', 'Le preguntamos a la gente en la calle…'],
  '情景短剧': ['Mamá, se rompió el refri…', 'Jefe, ¿me adelanta la quincena?'],
  '数字冲击': ['Hasta $8,000 en 10 minutos', '0% de interés en tu primer préstamo'],
  '前后对比': ['Antes: filas y papeles. Ahora: 3 pasos', 'Antes del día de pago vs. ahora'],
  'UGC 自拍': ['POV: ya no le pides prestado a tu tía', 'Lo probé para que tú no tengas que adivinar']
};
const SELL_ES = { '极速到账': 'Dinero en 10 minutos', '低门槛': 'Solo con tu INE', '无需担保': 'Sin aval, sin filas', '首借免息': 'Primer préstamo sin intereses', '额度提升': 'Sube tu línea cada mes', '隐私安全': 'Tus datos, protegidos' };
const CTA_ES = { '立即下载': 'Descárgala ya', '点击测额度': 'Calcula tu monto', '限时领取': 'Solo por hoy', '注册即享': 'Regístrate gratis' };
const id = () => Array.from({ length: 6 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(R() * 32)]).join('');

const DURS = [74, 46, 45, 35, 29, 62, 22, 22, 58, 30, 36, 27, 10, 28, 28, 36, 35, 54, 36, 44, 37, 33, 33, 32, 40, 28, 48, 32, 27, 31, 40, 22];
const ASSETS = Array.from({ length: DURS.length }, (_, i) => {
  const b = pick(R, BRANDS), hook = pick(R, HOOK), sell = pick(R, SELL), cta = pick(R, CTA), vis = hook === '真人口播' || hook === 'UGC 自拍' ? '真人' : pick(R, VIS);
  const week = 32 + Math.floor(R() * 8), dur = DURS[i];
  const conf = () => +(0.62 + R() * 0.37).toFixed(2);
  const tags = [
    { dim: '钩子', v: hook, conf: conf(), src: '口播 00:00–00:03', f: 0, k: 'h' },
    { dim: '剧情', v: pick(R, STORY), conf: conf(), src: '画面 00:04–00:09', f: 1, k: '' },
    { dim: '卖点', v: sell, conf: conf(), src: 'OCR 00:06 · 口播 00:07', f: 2, k: 's' },
    { dim: '视觉', v: vis, conf: conf(), src: '关键帧 ×5', f: 3, k: '' },
    { dim: 'CTA', v: cta, conf: conf(), src: 'OCR 末帧 · 按钮', f: 4, k: 'c' }
  ].map(t => ({ ...t, models: [t.conf > .7, t.conf > .8 || R() > .4], state: t.conf < .74 ? 'cand' : 'ok' }));
  const status = tags.some(t => t.state === 'cand') ? 'review' : (R() < .08 ? 'run' : 'ok');
  return { fx: String(i).padStart(2, '0'), id: id(), b, mk: pick(R, b.mk), hook, sell, cta, vis, week, dur, days: 3 + Math.floor(R() * 40), tags, status, line: pick(R, LINES[hook]), seed: Math.floor(R() * 1e6) };
});
const OWN = Array.from({ length: 14 }, (_, i) => {
  const src = ASSETS[(i * 7 + 3) % ASSETS.length], b = OWNB[i % 2];
  return { ...src, id: id(), b, own: 1, mk: b.mk[Math.floor(R() * b.mk.length)], dir: R() < .7 ? 'VO' : 'AEO', week: 34 + Math.floor(R() * 6), days: 2 + Math.floor(R() * 25), status: R() < .2 ? 'review' : 'ok', tags: src.tags.map(t => ({ ...t, models: [...t.models] })), seed: Math.floor(R() * 1e6) };
});
ASSETS.push(...OWN);
const mmss = n => String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0');
const WEEKN = w => (w < 36 ? 'Agosto' : 'Septiembre') + ' S' + ((w - 32) % 4 + 1);

// ---------- 画面：本地真实广告的关键帧，抽帧时已缩成 12×21 色块（厚马赛克），认不出人脸、品牌和字幕 ----------
const frame = (a, fi) => `frames/a${a.fx}_${fi}.webp`;

// ---------- 路由 ----------
const NAV = [['home', '⌂', '首页'], ['crawl', '⟲', '竞品抓取'], ['new', '＋', '新建任务'], ['runs', '▶', '运行中心'], ['assets', '▦', '素材库'], ['review', '✓', '审核台'], ['tags', '#', '标签库'], ['cands', '◇', '候选标签'], ['graph', '⌘', '关系与结构'], ['analytics', '▥', '分析'], ['export', '⇩', '导出与备份'], ['system', '⚙', '系统']];
const TITLES = { home: ['首页', '本周素材与处理概况'], crawl: ['竞品抓取', '按竞品、市场和来源定时抓投放素材，去重后自动进素材库和打标队列'], new: ['新建任务', '选择素材目录和处理预设'], runs: ['运行中心', '查看所有任务、进度与失败情况'], assets: ['素材库', '所有已入库素材，可按市场、标签和状态筛选'], asset: ['素材详情', '逐帧证据、转写和标签来源'], review: ['审核台', '置信度低或模型不一致的标签，需要人工确认'], tags: ['标签库', '标签词典 v0.1 · 维度、定义与用法'], cands: ['候选标签', '模型提出、词典里还没有的新标签'], graph: ['关系与结构', '标签共现关系'], analytics: ['分析', '素材、标签、审核与模型的统计'], export: ['导出与备份', '导出表格、备份数据库'], system: ['系统', '本机模型与依赖状态'] };
const state = { f: { q: '', mk: 'ALL', hook: '', vis: '', st: '' }, rv: 0, done: new Set(), runs: null, atab: '标签' };
const reviewQ = ASSETS.flatMap(a => a.tags.filter(t => t.state === 'cand').map(t => ({ a, t }))).slice(0, 37);

// ---------- 素材库：照团队在用的素材库（深色三栏：目录树 / 卡片 / 详情）来排，画面仍是打了厚马赛克的本地关键帧 ----------
const R2 = rng(616);
const AUTH = { J: { n: 'Jax', i: 'J', c: '#e8730c' }, Q: { n: '本地审核', i: '审', c: '#6d5dfc' }, L: { n: 'LCI 自动入库', i: 'L', c: '#2f7cf6' } };
const DST = { ok: ['✅', '已确认'], review: ['👀', '待复核'], run: ['⏳', '处理中'], dup: ['♻️', '重复素材'] };
const UTAGS = ['真人出镜', '西语原声', '竖版 9:16', '屏幕录制', '动效包装', '同脚本变体', '含金额利率'];
const slugB = n => n.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, '');
const p2 = n => String(n).padStart(2, '0');
const W32 = new Date(2026, 7, 3).getTime(); // 2026-08-03 周一，ISO 第 32 周
function mkComments(a, n) {
  const pool = [
    [0, 'J', `开头 3 秒是${a.hook}：「${a.line}」，钩子标签对`],
    [.3, 'Q', 'OCR 把底部的 CAT 小字也读成卖点了，卖点只认口播和大字'],
    [.5, 'J', '和同品牌上周那条是同一套脚本换演员，算变体，不单独计数'],
    [.7, 'Q', '画面上写了金额和期限，合规字段要补'],
    [.96, 'J', `末帧按钮「${CTA_ES[a.cta]}」，和口播一致，CTA 确认`]
  ];
  const keep = pool.map((_, k) => [R2(), k]).sort((x, y) => x[0] - y[0]).slice(0, n).map(x => x[1]).sort((x, y) => x - y);
  return keep.map((k, j) => ({ t: Math.min(a.dur - 1, Math.round(a.dur * pool[k][0])), who: pool[k][1], x: pool[k][2], d: a.ds, no: j + 1, px: 25 + R2() * 50, py: 18 + R2() * 55 }));
}
ASSETS.forEach((a, i) => {
  const d = new Date(W32 + ((a.week - 32) * 7 + Math.floor(R2() * 5)) * 864e5);
  a.ds = `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
  a.name = a.own ? `${a.mk}_${slugB(a.b.name)}_${a.dir}_${a.ds.replace(/-/g, '_')}_${p2(1 + (i % 4))}.mp4` : `${a.mk}_${slugB(a.b.name)}_${a.ds.replace(/-/g, '_')}_${p2(1 + (i % 4))}.mp4`;
  a.src = a.own ? (i % 3 ? '剪辑组上传' : '工作流 v14 出片') : SRC[Math.floor(R2() * SRC.length)];
  a.mb = +(a.dur * (3.4 + R2() * 4.6) / 8).toFixed(2);
  a.rate = R2() < .3 ? 0 : 1 + Math.floor(R2() * 5);
  a.dst = i % 11 === 7 ? 'dup' : a.status;
  a.utags = R2() < .45 ? [] : [UTAGS[a.vis === '真人' ? Math.floor(R2() * 3) : 3 + Math.floor(R2() * 2)]];
  a.ctime = `${a.ds} ${p2(9 + Math.floor(R2() * 9))}:${p2(Math.floor(R2() * 60))}:${p2(Math.floor(R2() * 60))}`;
  a.cm = mkComments(a, Math.floor(R2() * 5));
});
const TR = a => [['00:00–00:03', a.line, 0], ['00:04–00:08', (a.hook === '情景短剧' ? '—No sé qué hacer, el lunes pago la renta.' : 'Y lo mejor:') + ' ' + SELL_ES[a.sell] + '.', 1], ['00:09–00:14', 'Pides desde tu celular, sin filas y sin papeles.', 2], ['00:15–' + mmss(a.dur - 3), 'Te depositamos en minutos. ' + SELL_ES[a.sell] + '.', 3], [mmss(a.dur - 3) + '–' + mmss(a.dur), CTA_ES[a.cta] + '. ' + a.b.name + '.', 4]];

const SV = (p, c = '') => `<svg viewBox="0 0 16 16" class="${c}">${p}</svg>`;
const I = {
  layout: SV('<rect x="2" y="2.5" width="4.5" height="11" rx="1"/><rect x="9.5" y="2.5" width="4.5" height="4.5" rx="1"/><rect x="9.5" y="9" width="4.5" height="4.5" rx="1"/>'),
  fields: SV('<path d="M7 4h7M7 8h7M7 12h7M4.5 5.5 2.5 8l2 2.5"/>'),
  sort: SV('<path d="M2.5 4h11M4.5 8h7M6.5 12h3"/>'),
  filter: SV('<path d="M2.5 3h11L9 8.5V13l-2-1V8.5z"/>'),
  search: SV('<circle cx="7" cy="7" r="4.5"/><path d="m10.5 10.5 3 3"/>'),
  plus: SV('<path d="M8 3v10M3 8h10"/>'),
  refresh: SV('<path d="M13 8a5 5 0 1 1-1.4-3.5M13 2.5v3h-3"/>'),
  share: SV('<path d="M9 2.5h4.5V7M13.5 2.5l-6 6M12 9.5v3.5a.5.5 0 0 1-.5.5h-8A.5.5 0 0 1 3 13V5a.5.5 0 0 1 .5-.5H7"/>'),
  folder: SV('<path d="M2 4.5a1 1 0 0 1 1-1h3l1.5 1.5H13a1 1 0 0 1 1 1V12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1z"/>'),
  open: SV('<path d="M2 12V4.5a1 1 0 0 1 1-1h3l1.5 1.5H12a1 1 0 0 1 1 1V7M2 12l1.6-4.3a1 1 0 0 1 .9-.7H14l-1.8 5.3a1 1 0 0 1-.9.7H3a1 1 0 0 1-1-1z"/>'),
  caret: SV('<path d="M6 4.5 9.5 8 6 11.5z"/>', 'sf'),
  down: SV('<path d="M4.5 6.5 8 10l3.5-3.5z"/>', 'sf'),
  tag: SV('<path d="M2.5 2.5h5l6 6-5 5-6-6z"/><circle cx="5.3" cy="5.3" r=".9"/>'),
  doc: SV('<path d="M4 2.5h5.5l3 3V13a.5.5 0 0 1-.5.5H4a.5.5 0 0 1-.5-.5V3a.5.5 0 0 1 .5-.5zM9.5 2.5v3h3"/>'),
  globe: SV('<circle cx="8" cy="8" r="5.5"/><path d="M2.5 8h11M8 2.5c-2 2.2-2 8.8 0 11M8 2.5c2 2.2 2 8.8 0 11"/>'),
  user: SV('<circle cx="8" cy="5.5" r="2.5"/><path d="M3 13.5c.6-2.6 2.6-4 5-4s4.4 1.4 5 4"/>'),
  star: SV('<path d="m8 2.3 1.7 3.6 3.9.5-2.9 2.7.8 3.9L8 11.1 4.5 13l.8-3.9-2.9-2.7 3.9-.5z"/>'),
  cm: SV('<path d="M8 2.5c3.3 0 5.5 2.2 5.5 5s-2.2 5-5.5 5c-.9 0-1.7-.1-2.4-.4L2.5 13.5l.9-2.7C2.8 9.9 2.5 8.8 2.5 7.5c0-2.8 2.2-5 5.5-5z"/>'),
  clock: SV('<circle cx="8" cy="8" r="5.5"/><path d="M8 5v3l2 1.5"/>'),
  sliders: SV('<path d="M2.5 5h6M11.5 5h2M2.5 11h2M7.5 11h6"/><circle cx="10" cy="5" r="1.5"/><circle cx="6" cy="11" r="1.5"/>'),
  box: SV('<rect x="2.5" y="3.5" width="11" height="9" rx="1.5"/><path d="M2.5 6.5h11"/>'),
  smart: SV('<path d="M3 4h10M3 8h10M3 12h6"/>'),
  sfolder: SV('<path d="M2 12V4.5a1 1 0 0 1 1-1h3l1.5 1.5H13a1 1 0 0 1 1 1V7"/><circle cx="11" cy="11" r="2.5"/><path d="m13 13 1.5 1.5"/>'),
  link: SV('<path d="M7 9a2.5 2.5 0 0 0 3.5 0l2-2A2.5 2.5 0 0 0 9 3.5l-.7.7M9 7a2.5 2.5 0 0 0-3.5 0l-2 2A2.5 2.5 0 0 0 7 12.5l.7-.7"/>'),
  copy: SV('<rect x="5" y="5" width="8.5" height="8.5" rx="1.5"/><path d="M3 10.5v-7a1 1 0 0 1 1-1h7"/>'),
  edit: SV('<circle cx="8" cy="8" r="5.5"/><path d="m6 10 .5-2 3-3 1.5 1.5-3 3z"/>'),
  pl: SV('<rect x="2" y="2.5" width="12" height="11" rx="1.5"/><path d="M6 2.5v11"/>'),
  pm: SV('<rect x="2" y="2.5" width="12" height="11" rx="1.5"/><path d="M8 5v6"/>'),
  pr: SV('<rect x="2" y="2.5" width="12" height="11" rx="1.5"/><path d="M10 2.5v11"/>'),
  back: SV('<path d="M10 3.5 5.5 8l4.5 4.5"/>'),
  next: SV('<path d="M6 3.5 10.5 8 6 12.5"/>'),
  play: SV('<path d="M5 3.2v9.6L12.6 8z"/>', 'sf'),
  pause: SV('<path d="M4.5 3h2.5v10H4.5zM9 3h2.5v10H9z"/>', 'sf'),
  b3: SV('<path d="M6 4.5A4.5 4.5 0 1 1 3.5 8.5M6 4.5H3V1.5"/><text x="8.2" y="10.6" font-size="5" stroke="none" fill="currentColor" font-weight="700">3</text>'),
  f3: SV('<path d="M10 4.5a4.5 4.5 0 1 0 2.5 4M10 4.5h3V1.5"/><text x="5.6" y="10.6" font-size="5" stroke="none" fill="currentColor" font-weight="700">3</text>'),
  pf: SV('<path d="M6 4.5A4.5 4.5 0 1 1 3.5 8.5M6 4.5H3V1.5"/>'),
  nf: SV('<path d="M10 4.5a4.5 4.5 0 1 0 2.5 4M10 4.5h3V1.5"/>'),
  vol: SV('<path d="M2.5 6h2.5l3.5-3v10L5 10H2.5zM11 5.5a3.5 3.5 0 0 1 0 5M12.5 4a5.5 5.5 0 0 1 0 8"/>'),
  loop: SV('<path d="M3 7V6a1.5 1.5 0 0 1 1.5-1.5h8L10.5 2.5M13 9v1a1.5 1.5 0 0 1-1.5 1.5h-8l2 2"/>'),
  gear: SV('<circle cx="8" cy="8" r="2"/><path d="M8 1.8 13.4 5v6L8 14.2 2.6 11V5z"/>'),
  full: SV('<path d="M2.5 6V2.5H6M10 2.5h3.5V6M13.5 10v3.5H10M6 13.5H2.5V10"/>'),
  send: SV('<path d="M2.5 8 13.5 2.5 11 13.5 7.5 9z"/>', 'sf'),
  at: SV('<circle cx="8" cy="8" r="2.3"/><path d="M10.3 8v1a1.6 1.6 0 0 0 3.2 0V8A5.5 5.5 0 1 0 11 12.6"/>'),
  clip: SV('<path d="M12.5 7.5 8 12a3 3 0 0 1-4.2-4.2l4.6-4.6a2 2 0 0 1 2.8 2.8L6.8 10.4a1 1 0 0 1-1.4-1.4L9.5 5"/>'),
  brush: SV('<path d="M13.5 2.5 8 8M8 8c-1.5-.5-3 .3-3.3 2-.2 1.2-1 2-2.2 2.2 2 1.5 5.5.8 5.8-1.7.1-.9-.1-1.8-.3-2.5z"/>')
};

const FILTERS = [
  ['tag', '标签', I.tag, () => UTAGS.map(t => [t, a => a.utags.includes(t)])],
  ['mk', '市场', I.globe, () => MK.map(m => [m, a => a.mk === m])],
  ['brand', '品牌', I.box, () => BRANDS.concat(OWNB).map(b => [b.name, a => a.b === b])],
  ['hook', '钩子', I.doc, () => HOOK.map(h => [h, a => a.hook === h])],
  ['sell', '卖点', I.doc, () => SELL.map(h => [h, a => a.sell === h])],
  ['vis', '视觉', I.doc, () => VIS.map(h => [h, a => a.vis === h])],
  ['user', '来源', I.user, () => SRC.concat(['剪辑组上传', '工作流 v14 出片']).map(x => [x, a => a.src === x])],
  ['rate', '评分', I.star, () => [5, 4, 3, 2, 1].map(n => ['★ ' + n, a => a.rate === n]).concat([['未评分', a => !a.rate]])],
  ['cm', '评论内容', I.cm, () => [['有评论', a => a.cm.length > 0], ['无评论', a => !a.cm.length]]],
  ['days', '在投天数', I.clock, () => [['< 7 天', a => a.days < 7], ['7–30 天', a => a.days >= 7 && a.days <= 30], ['> 30 天', a => a.days > 30]]],
  ['dur', '时长', I.clock, () => [['< 15s', a => a.dur < 15], ['15–30s', a => a.dur >= 15 && a.dur < 30], ['30–60s', a => a.dur >= 30 && a.dur < 60], ['≥ 60s', a => a.dur >= 60]]],
  ['st', '状态', I.sliders, () => Object.entries(DST).map(([k, [e, l]]) => [e + ' ' + l, a => a.dst === k])],
  ['fmt', '文件格式', I.doc, () => [['MP4', () => true]]],
  ['res', '视频分辨率', I.box, () => [['720 × 1280', () => true]]]
];
const SMART = [['s:all', '全部素材'], ['s:comp', '全部竞品素材'], ['s:own', '全部我方素材'], ['s:new', '本周自动抓取'], ['s:review', '待复核'], ['s:long', '在投 30 天以上'], ['s:jax', '能工智人的筛选']];
const nodeOk = (k, a) => k === 's:all' ? true : k === 's:comp' ? !a.own : k === 's:own' ? !!a.own : k === 's:new' ? !a.own && a.week >= 38 : k.startsWith('o:') ? a.own && a.mk === k.slice(2) : k.startsWith('ob:') ? a.own && (a.mk + ':' + a.b.name) === k.slice(3) : k === 's:review' ? a.dst === 'review' : k === 's:long' ? a.days > 30 : k === 's:jax' ? a.rate >= 4 && a.dst === 'ok' : k.startsWith('mk:') ? !a.own && a.mk === k.slice(3) : k.startsWith('b:') ? (a.mk + ':' + a.b.name) === k.slice(2) : true;
const crumbOf = k => k.startsWith('s:') ? ['智能文件夹', SMART.find(s => s[0] === k)[1]] : k.startsWith('o:') ? ['我方素材', k.slice(2)] : k.startsWith('ob:') ? ['我方素材', k.split(':')[1], k.split(':').slice(2).join(':')] : k.startsWith('mk:') ? ['竞品素材', k.slice(3)] : ['竞品素材', k.split(':')[1], k.split(':').slice(2).join(':')];
const D = state.d = { node: 's:all', sel: null, ff: {}, fit: 'contain', ar: '1 / 1', cs: 'M', view: 'grid', flt: true, f: { name: 1, size: 1, st: 1, desc: 0, hook: 1, rate: 1, tag: 1 }, sort: 'name', asc: 1, open: { 'mk:MX': 1, 'o:MX': 1 }, tab: '详情', q: '', list: [] };
const SORTS = [['name', '名称'], ['ctime', '创建时间'], ['days', '在投天数'], ['mb', '文件大小'], ['rate', '评分'], ['dst', '状态'], ['cm', '评论']];
const sortKey = (a, k) => k === 'cm' ? a.cm.length : k === 'dst' ? Object.keys(DST).indexOf(a.dst) : a[k];

function closePops() { document.querySelectorAll('.pop').forEach(p => p.remove()); }
function popAt(anchor, html, cls = '') {
  closePops();
  const host = anchor.closest('.dam'), r = anchor.getBoundingClientRect(), h = host.getBoundingClientRect();
  const p = document.createElement('div'); p.className = 'pop ' + cls; p.innerHTML = html; host.append(p);
  const x = Math.min(r.left - h.left, h.width - p.offsetWidth - 10);
  p.style.left = x + 'px'; p.style.top = (r.bottom - h.top + 6) + 'px';
  return p;
}
addEventListener('mousedown', e => { if (!e.target.closest('.pop,[data-pop]')) closePops(); });
addEventListener('keydown', e => { if (e.key === 'Escape') closePops(); });
const sw = on => `<span class="sw ${on ? 'on' : ''}"><i></i></span>`;
const ava = k => `<span class="ava" style="background:${AUTH[k].c}">${AUTH[k].i}</span>`;
function palette(src, el) {
  const im = new Image();
  im.onload = () => { try { const c = document.createElement('canvas'); c.width = 12; c.height = 21; const x = c.getContext('2d'); x.drawImage(im, 0, 0, 12, 21); const d = x.getImageData(0, 0, 12, 21).data, m = {}; for (let i = 0; i < d.length; i += 4) { const k = (d[i] >> 5) + ',' + (d[i + 1] >> 5) + ',' + (d[i + 2] >> 5); const o = m[k] || (m[k] = { n: 0, r: 0, g: 0, b: 0 }); o.n++; o.r += d[i]; o.g += d[i + 1]; o.b += d[i + 2]; } el.innerHTML = Object.values(m).sort((a, b) => b.n - a.n).slice(0, 9).map(v => `<i style="background:rgb(${v.r / v.n | 0},${v.g / v.n | 0},${v.b / v.n | 0})"></i>`).join(''); } catch (e) { el.remove(); } };
  im.src = src;
}
// 技术指标：字段名和阈值照「制作规范」；数值按素材种子生成，是演示数据
function techOf(a) {
  const r = rng(a.seed + 7), f = (x, d = 1) => x.toFixed(d);
  const lufs = a.own && a.b.name === 'B 包' ? -18 + r() * 4 : -16 + r() * 4.2, tp = -3 + r() * 3.4, lra = 1.4 + r() * 4.2, vo0 = r() < .7 ? r() * .18 : .25 + r() * .8, voP = 78 + r() * 19;
  const y = 100 + r() * 50, dy = -12 + r() * 22, sat = 12 + r() * 11, cut = r() * .3, hold = 8 + r() * 40;
  const z = (ok, warn) => ok ? 'ok' : warn ? 'wn' : 'bd';
  return [
    ['综合响度', f(lufs) + ' LUFS', z(lufs >= -14.5 && lufs <= -12.5, lufs > -16), '目标 -13 ~ -14 LUFS；低于 -16 手机外放听不清'],
    ['真实峰值', f(tp) + ' dBTP', z(tp <= -1.5, tp <= -1), '导出限幅 -1.5 dBTP；冲过 -1 容易破音'],
    ['响度起伏', f(lra) + ' LU', z(lra < 3, lra < 4.5), 'AEO 方向要求 < 3.0 LU'],
    ['口播首段开始', f(vo0, 2) + ' s', z(vo0 <= .2, false), '第一帧就开口；晚于 0.2 s 算违规'],
    ['口播占比', f(voP, 0) + ' %', z(voP >= 90, voP >= 80), 'VO ≥ 90%；80–89% 偏松'],
    ['画面亮度', f(y, 0) + ' YAVG', z(y >= 125 && y <= 150, y >= 112), '推荐 125–150'],
    ['开场明暗差', (dy > 0 ? '+' : '') + f(dy, 0), z(Math.abs(dy) <= 7, dy > -10 && dy < 8), '前 3 秒与正文差在 ±7 以内'],
    ['色彩饱和度', f(sat) + ' SAT', z(sat >= 15 && sat <= 20, sat <= 21), '真人实拍 15–20；> 21 显假'],
    ['镜头切换', f(cut, 2) + ' 次/秒', 'in', '少切 < 0.10 · 中频 0.10–0.20 · 碎切 ≥ 0.20'],
    ['最长静屏占比', f(hold, 0) + ' %', z(hold < 40, hold < 50), '单段画面无变化的最长时长占比']
  ];
}
const kv = rows => rows.map(([k, v]) => `<div class="kv"><span>${k}</span><b>${v}</b></div>`).join('');
const stars = (n, big) => `<span class="stars ${big ? 'big' : ''}">${[1, 2, 3, 4, 5].map(i => `<i data-r="${i}" class="${i <= n ? 'on' : ''}">★</i>`).join('')}</span>`;
const meta = (a, t) => t === '基础' ? kv([['格式', 'MPEG-4 (mp4)'], ['时长', mmss(a.dur)], ['总码率', (a.mb * 8 / a.dur).toFixed(1) + ' Mbps'], ['文件大小', a.mb + ' MB'], ['封装', 'isom']]) : t === '视频' ? kv([['视频编码格式', 'H.264 / AVC'], ['编码档次', 'High'], ['格式级别', '3.1'], ['分辨率', '720 × 1280'], ['帧率', '30 fps'], ['显示长宽比', '9:16'], ['色度抽样', '4:2:0'], ['色彩空间', 'bt709'], ['比特深度', '8-bit'], ['视频码率', ((a.mb * 8 / a.dur) - .13).toFixed(1) + ' Mbps'], ['总帧数', a.dur * 30]]) : kv([['音频编码格式', 'AAC LC'], ['采样率', '44.1 kHz'], ['声道', '立体声'], ['音频码率', '128 kbps'], ['语言', 'es（转写识别）']]);

function sidePanel(el, a, opt = {}) {
  const tab = a ? D.tab : '详情';
  const head = `<div class="tabs2"><button data-t="评论" class="${tab === '评论' ? 'on' : ''}" ${a ? '' : 'disabled'}>评论</button><button data-t="详情" class="${tab === '详情' ? 'on' : ''}">详情</button></div>`;
  if (!a) {
    const L = D.list.map(id => ASSETS.find(x => x.id === id)), c = crumbOf(D.node);
    el.innerHTML = head + `<div class="sp"><div class="pv folder">${I.folder}</div><div class="pvn">${esc(c[c.length - 1])}</div>
      <div class="sec row2"><span>文件夹管理</span><button class="ib" onclick="KIT.toast('文件夹权限：竞品组可看，Jax 可编辑')">${I.edit}</button></div>
      <div class="sec"><h5>基础信息 ${I.down}</h5>${kv([['创建人', ava('J') + ' Jax'], ['创建时间', '2026-07-28 10:12:40'], ['修改时间', (L[0] || ASSETS[0]).ctime], ['资产数量', L.length], ['文件数量', L.length], ['文件大小', (L.reduce((s, x) => s + x.mb, 0)).toFixed(2) + ' MB'], ['复制链接', `<button class="ib" onclick="KIT.toast('已复制文件夹链接（演示）')">${I.copy}</button>`]])}</div>
      <div class="sec"><h5>描述 ${I.down}</h5><textarea placeholder="请输入描述..."></textarea></div></div>`;
  } else if (tab === '详情') {
    el.innerHTML = head + `<div class="sp">${opt.viewer ? '' : `<div class="pv"><img src="${frame(a, 0)}" alt=""><span class="ext">MP4</span></div><div class="pvn">${esc(a.name)}</div><div class="pal" id="pal"></div>`}
      <div class="sec"><h5>基础信息 ${I.down}</h5>${kv([['创建人', a.own ? ava('J') + ' Jax' : ava('L') + ' LCI 自动入库'], ['来源', esc(a.src) + (a.own ? '' : ' · 首次发现 ' + a.ds)], ['创建时间', a.ctime], ['修改时间', a.ctime.slice(0, 11) + p2(18) + ':' + a.ctime.slice(14)], ['类型', '视频'], ['文件大小', a.mb + ' MB'], ['文件路径', `<span class="path">${a.own ? '我方素材' : '竞品素材'}/${a.mk}/${esc(a.b.name)}/${a.ds.slice(0, 7)}</span>`], ['资产链接', `<button class="ib" onclick="KIT.toast('已复制资产链接（演示）')">${I.copy}</button>`], ['评分', stars(a.rate)], ['状态', `<button class="stb" data-pop>${DST[a.dst][0]} ${DST[a.dst][1]}</button>`]])}</div>
      <div class="sec"><h5>标签 ${I.down}</h5><div class="chips2">${a.utags.map(t => `<span class="chip">${t}<button data-rm="${t}">×</button></span>`).join('')}<button class="chip add" data-pop>${I.plus}</button></div></div>
      <div class="sec"><h5>AI 标签 · 证据 <small>${opt.viewer ? '点一条，跳到证据帧' : '双击卡片看证据'}</small></h5><div class="ait">${a.tags.map((t, i) => `<button data-i="${i}"><span>${t.dim}</span><b>${t.v}</b><em style="color:${t.conf < .74 ? '#f5a524' : '#3ccf7a'}">${t.conf.toFixed(2)}</em></button>`).join('')}</div></div>
      <div class="sec"><h5>技术指标 <small>入库时自动测 · 对照制作规范</small></h5><div class="tm">${techOf(a).map(([k, v, st, hint]) => `<div class="tmr" title="${hint}"><span>${k}</span><b>${v}</b><i class="${st}"></i></div>`).join('')}</div></div>
      ${opt.viewer ? `<div class="sec"><h5>转写 · faster-whisper（es）</h5><div class="trl">${TR(a).map(([t, x, f]) => `<button data-f="${f}"><small>${t}</small>${esc(x)}</button>`).join('')}</div></div>` : ''}
      <div class="sec"><h5>描述 ${I.down}</h5><div class="ta">${esc(a.line)}</div></div>
      <div class="sec"><h5>元数据 ${I.down}</h5><div class="seg3">${['基础', '视频', '音频'].map(t => `<button class="${t === (D.mt || '视频') ? 'on' : ''}">${t}</button>`).join('')}</div><div id="mt">${meta(a, D.mt || '视频')}</div></div></div>`;
    const pal = el.querySelector('#pal'); if (pal) palette(frame(a, 1), pal);
  } else {
    el.innerHTML = head + `<div class="cmh"><b>所有评论 · ${a.cm.length}</b><span>${I.search}${I.sliders}${I.sort}</span></div><div class="cml">${a.cm.length ? a.cm.map(c => `<div class="cmi" data-t="${c.t}"><div class="cmt">${ava(c.who)}<b>${AUTH[c.who].n}</b><small>${c.d} · #${c.no}</small>${I.globe}</div><p><button class="tc" data-t="${c.t}">${mmss(c.t)}</button>${esc(c.x).replace(/@Jax/g, '<span class="at">@Jax</span>')}</p><button class="rp">回复</button></div>`).join('') : '<div class="none">还没有评论。在下面输入，会钉在当前时间点。</div>'}</div>
      <div class="cmb"><div class="cin"><button class="tc" id="ctc">${mmss(Math.floor(opt.tget ? opt.tget() : 0))}</button><input id="cip" placeholder="输入你的评论..." maxlength="200"></div><div class="cto"><span class="g">${I.clock}</span>${I.brush}${I.at}${I.clip}<span class="lg">${I.globe}${I.down}</span><button class="snd" id="csd">${I.send}</button></div></div>`;
  }
  el.querySelector('.tabs2').onclick = e => { const b = e.target.closest('button'); if (!b || b.disabled) return; D.tab = b.dataset.t; sidePanel(el, a, opt); opt.after && opt.after(); };
  const seg = el.querySelector('.seg3'); if (seg) seg.onclick = e => { const b = e.target.closest('button'); if (!b) return; D.mt = b.textContent; [...seg.children].forEach(x => x.classList.toggle('on', x === b)); el.querySelector('#mt').innerHTML = meta(a, D.mt); };
  if (!a) return;
  el.querySelector('.stars')?.addEventListener('click', e => { const s = e.target.closest('[data-r]'); if (!s) return; a.rate = +s.dataset.r === a.rate ? 0 : +s.dataset.r; sidePanel(el, a, opt); opt.change && opt.change(); });
  el.querySelector('.stb')?.addEventListener('click', e => statusMenu(e.currentTarget, a, () => { sidePanel(el, a, opt); opt.change && opt.change(); }));
  el.querySelector('.chip.add')?.addEventListener('click', e => tagMenu(e.currentTarget, a, () => { sidePanel(el, a, opt); opt.change && opt.change(); }));
  el.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { a.utags = a.utags.filter(t => t !== b.dataset.rm); sidePanel(el, a, opt); opt.change && opt.change(); });
  el.querySelector('.ait')?.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (opt.seekF) opt.seekF(a.tags[+b.dataset.i].f); else location.hash = '#/asset/' + a.id; });
  el.querySelector('.trl')?.addEventListener('click', e => { const b = e.target.closest('button'); if (b && opt.seekF) opt.seekF(+b.dataset.f); });
  el.querySelectorAll('.tc[data-t]').forEach(b => b.onclick = () => opt.seek ? opt.seek(+b.dataset.t, true) : (location.hash = '#/asset/' + a.id));
  const ip = el.querySelector('#cip');
  if (ip) {
    const post = () => { const x = ip.value.trim(); if (!x) return; const t = Math.floor(opt.tget ? opt.tget() : 0); a.cm.push({ t, who: 'J', x, d: '2026-09-14', no: a.cm.length + 1, px: 30 + Math.random() * 40, py: 20 + Math.random() * 50 }); a.cm.sort((p, q) => p.t - q.t).forEach((c, i) => c.no = i + 1); toast('评论已钉在 ' + mmss(t) + '（演示：只存在本页）'); sidePanel(el, a, opt); opt.change && opt.change(); };
    ip.onkeydown = e => { if (e.key === 'Enter') post(); e.stopPropagation(); };
    el.querySelector('#csd').onclick = post;
  }
}
function statusMenu(anchor, a, done) {
  const p = popAt(anchor, `<div class="pl">${Object.entries(DST).map(([k, [e, l]]) => `<button data-k="${k}" class="${a.dst === k ? 'cur' : ''}">${e} ${l}</button>`).join('')}</div>`, 'menu');
  p.onclick = e => { const b = e.target.closest('button'); if (!b) return; a.dst = b.dataset.k; closePops(); toast('状态改为「' + DST[a.dst][1] + '」'); done(); };
}
function tagMenu(anchor, a, done) {
  const p = popAt(anchor, `<div class="pl">${UTAGS.filter(t => !a.utags.includes(t)).map(t => `<button>${t}</button>`).join('')}</div>`, 'menu');
  p.onclick = e => { const b = e.target.closest('button'); if (!b) return; a.utags.push(b.textContent); closePops(); done(); };
}

function damLib(v) {
  v.innerHTML = `<div class="dam"><div class="dtop"><div class="crumb" id="crumb"></div><div class="tri">${I.pl}${I.pm}<span class="on">${I.pr}</span></div></div>
  <div class="dbody"><section class="pan tree" id="tree"></section>
  <section class="pan center"><div class="tb"><button class="tbb" data-pop id="bLay">${I.layout}布局</button><button class="tbb" data-pop id="bFld">${I.fields}字段</button><button class="tbb" data-pop id="bSrt">${I.sort}<span id="srtL"></span></button><button class="tbb ${D.flt ? 'on' : ''}" id="bFlt">${I.filter}筛选</button>
    <span class="sp1"></span><label class="sbox ${D.q ? 'on' : ''}" id="sbox">${I.search}<input id="dq" placeholder="搜索文件名、品牌、口播" value="${esc(D.q)}"></label><button class="ib" id="bAdd" title="上传">${I.plus}</button><button class="ib" id="bRef" title="刷新">${I.refresh}</button><button class="shr" id="bShr" data-pop>${I.share}分享</button></div>
    <div class="frow" id="frow"></div><div class="scr" id="scr"><div class="grp" id="grp"></div><div id="dg"></div></div></section>
  <section class="pan side" id="side"></section></div></div>`;
  const $$ = s => v.querySelector(s);
  const drawTree = () => {
    const cnt = k => ASSETS.filter(a => nodeOk(k, a)).length;
    const row = (k, name, dep, icon, kids) => `<button class="tn ${D.node === k ? 'on' : ''} ${dep === 1 ? 'b' : ''}" data-k="${k}" style="padding-left:${8 + dep * 14}px"><span class="cx" data-x="${kids ? k : ''}">${kids ? (D.open[k] ? I.down : I.caret) : ''}</span>${D.open[k] && kids ? I.open : icon}<span class="nm">${esc(name)}</span><small>${cnt(k)}</small></button>`;
    $$('#tree').innerHTML = `<h4>文件列表</h4><div class="tl"><div class="tn root">${I.box}<span class="nm">竞品素材</span><small class="auto">自动抓取</small></div>${MK.map(m => { const k = 'mk:' + m; const kids = BRANDS.filter(b => ASSETS.some(a => a.mk === m && a.b === b)); return row(k, m + ' 竞品', 1, I.folder, kids.length) + (D.open[k] ? kids.map(b => row('b:' + m + ':' + b.name, b.name, 2, I.folder, 0)).join('') : ''); }).join('')}
      <div class="tn root" style="margin-top:6px">${I.box}<span class="nm">我方素材</span></div>${OMK.map(m => { const k = 'o:' + m; const kids = OWNB.filter(b => ASSETS.some(a => a.own && a.mk === m && a.b === b)); return row(k, m + ' 我方', 1, I.folder, kids.length) + (D.open[k] ? kids.map(b => row('ob:' + m + ':' + b.name, b.name, 2, I.folder, 0)).join('') : ''); }).join('')}</div>
      <h4>智能文件夹</h4><div class="tl">${SMART.map(([k, n], i) => `<button class="tn ${D.node === k ? 'on' : ''}" data-k="${k}" style="padding-left:12px">${i ? I.sfolder : I.smart}<span class="nm">${n}</span><small>${cnt(k)}</small></button>`).join('')}</div>
      <h4>分享链接</h4><div class="tl"><button class="tn" data-share="1" style="padding-left:12px">${I.smart}<span class="nm">所有分享链接</span></button><button class="tn" data-share="1" style="padding-left:12px">${I.link}<span class="nm">周报 · MX 竞品</span></button></div>`;
  };
  const crumb = () => { const c = crumbOf(D.node); $$('#crumb').innerHTML = `${c.map((x, i) => `<span class="${i === c.length - 1 ? 'last' : ''}">${esc(x)}</span>`).join('<i>/</i>')} ${I.down}`; };
  const base = () => ASSETS.filter(a => nodeOk(D.node, a) && (!D.q || (a.name + a.b.name + a.line + a.id).toLowerCase().includes(D.q.toLowerCase())));
  const pass = (a, skip) => FILTERS.every(([k, , , opts]) => { const s = D.ff[k]; if (!s || !s.size || k === skip) return true; return opts().some(([l, f]) => s.has(l) && f(a)); });
  const drawFilters = () => {
    $$('#frow').style.display = D.flt ? '' : 'none';
    $$('#frow').innerHTML = FILTERS.map(([k, l, ic]) => { const s = D.ff[k]; const n = s ? s.size : 0; return `<button class="fc ${n ? 'on' : ''}" data-f="${k}" data-pop>${ic}${l}${n ? `<b>${n === 1 ? esc([...s][0]) : n}</b><span class="x" data-clr="${k}">×</span>` : ''}</button>`; }).join('') + `<button class="fc" id="more" data-pop>${I.plus}其他筛选</button>`;
  };
  const card = a => {
    const F = D.f, st = DST[a.dst];
    return `<div class="dc ${D.sel === a.id ? 'sel' : ''}" data-id="${a.id}"><div class="dth" style="aspect-ratio:${D.ar}"><img src="${frame(a, 0)}" alt="" style="object-fit:${D.fit}" draggable="false"><span class="ext">MP4</span>${a.cm.length ? `<span class="cmn">${I.cm}${a.cm.length}</span>` : ''}<span class="du">${mmss(a.dur)}</span><i class="scrub"></i></div>
      <div class="db">${F.name ? `<b class="fn" title="${esc(a.name)}">${esc(a.name)}</b>` : ''}${F.size ? `<small class="fs">${a.mb} MB</small>` : ''}
      ${F.st ? `<div class="fl"><span>状态</span><button class="stb" data-pop>${st[0]} ${st[1]}</button></div>` : ''}
      ${F.desc ? `<div class="fl blk"><span>描述</span><p>${esc(a.line)}</p></div>` : ''}
      ${F.hook ? `<div class="fl"><span>钩子</span><em>${a.hook}</em></div>` : ''}
      ${F.rate ? `<div class="fl"><span>评分</span><em>${a.rate ? `<i class="st">★</i> ${a.rate}` : ''}</em></div>` : ''}
      ${F.tag ? `<div class="fl blk"><span>标签</span>${a.utags.length ? `<div class="tgs">${a.utags.map(t => `<span class="chip">${t}<button data-rm="${t}">×</button></span>`).join('')}<button class="dd" data-pop>${I.down}</button></div>` : `<button class="addt" data-pop>${I.plus}添加标签</button>`}</div>` : ''}</div></div>`;
  };
  const drawGrid = () => {
    let L = base().filter(a => pass(a));
    L.sort((x, y) => { const p = sortKey(x, D.sort), q = sortKey(y, D.sort); return (p > q ? 1 : p < q ? -1 : 0) * (D.asc ? 1 : -1); });
    D.list = L.map(a => a.id);
    $$('#srtL').textContent = SORTS.find(s => s[0] === D.sort)[1] + (D.asc ? '升序' : '降序');
    $$('#grp').innerHTML = `${I.down}文件 · ${L.length}`;
    const dg = $$('#dg');
    if (D.view === 'list') {
      dg.className = 'dlist';
      dg.innerHTML = L.length ? `<div class="lh"><span></span><span>名称</span><span>状态</span><span>钩子</span><span>评分</span><span>时长</span><span>大小</span><span>创建时间</span></div>` + L.map(a => `<div class="lr dc ${D.sel === a.id ? 'sel' : ''}" data-id="${a.id}"><img src="${frame(a, 0)}" alt=""><b>${esc(a.name)}</b><span>${DST[a.dst].join(' ')}</span><span>${a.hook}</span><span>${a.rate ? '<i class="st">★</i> ' + a.rate : '—'}</span><span>${mmss(a.dur)}</span><span>${a.mb} MB</span><span>${a.ctime}</span></div>`).join('') : '';
    } else {
      dg.className = 'dgrid cs-' + D.cs;
      dg.innerHTML = L.map(card).join('');
    }
    if (!L.length) dg.innerHTML = '<div class="none big">这个文件夹里没有符合筛选的素材</div>';
    sidePanel($$('#side'), ASSETS.find(a => a.id === D.sel && D.list.includes(a.id)), { change: drawGrid });
  };
  const all = () => { drawTree(); crumb(); drawFilters(); drawGrid(); };
  all();

  $$('#tree').onclick = e => {
    if (e.target.closest('[data-share]')) return shareModal($$('#bShr'));
    const x = e.target.closest('[data-x]'); if (x && x.dataset.x) { D.open[x.dataset.x] = !D.open[x.dataset.x]; drawTree(); return; }
    const b = e.target.closest('[data-k]'); if (!b) return; D.node = b.dataset.k; D.sel = null; if (b.dataset.k.startsWith('mk:') || b.dataset.k.startsWith('o:')) D.open[b.dataset.k] = 1; all();
  };
  $$('#bFlt').onclick = () => { D.flt = !D.flt; $$('#bFlt').classList.toggle('on', D.flt); drawFilters(); };
  $$('#dq').oninput = e => { D.q = e.target.value; drawGrid(); };
  $$('#sbox').onclick = () => { $$('#sbox').classList.add('on'); $$('#dq').focus(); };
  $$('#dq').onblur = () => { if (!D.q) $$('#sbox').classList.remove('on'); };
  $$('#bAdd').onclick = () => toast('竞品素材由任务自动入库：在「新建任务」里选目录');
  $$('#bRef').onclick = () => { drawGrid(); toast('已刷新 · ' + D.list.length + ' 个文件'); };
  $$('#bShr').onclick = e => shareModal(e.currentTarget);
  $$('#bLay').onclick = e => {
    const p = popAt(e.currentTarget, `<div class="lay"><div><span>视图</span><div class="seg3" data-k="view"><button data-v="grid">网格</button><button data-v="list">列表</button></div></div>
      <div><span>填充方式</span><div class="seg3" data-k="fit"><button data-v="cover">填充</button><button data-v="contain">适应</button></div></div>
      <div><span>宽高比</span><div class="seg3" data-k="ar"><button data-v="16 / 9" title="16:9">▭</button><button data-v="1 / 1" title="1:1">□</button><button data-v="9 / 16" title="9:16">▯</button></div></div>
      <div><span>卡片大小</span><div class="seg3" data-k="cs"><button data-v="S">S</button><button data-v="M">M</button><button data-v="L">L</button></div></div>
      <div><span>显示扩展名标签</span>${sw(1)}</div><div><span>平铺视图</span>${sw(0)}</div></div>`, 'wide');
    const mark = () => p.querySelectorAll('.seg3').forEach(s => [...s.children].forEach(b => b.classList.toggle('on', D[s.dataset.k] === b.dataset.v)));
    mark();
    p.onclick = ev => { const b = ev.target.closest('.seg3 button'); if (b) { D[b.parentNode.dataset.k] = b.dataset.v; mark(); drawGrid(); } const s = ev.target.closest('.sw'); if (s) s.classList.toggle('on'); };
  };
  $$('#bFld').onclick = e => {
    const rows = [['name', '显示文件名称'], ['size', '显示文件大小'], null, ['st', '状态'], ['desc', '描述'], ['hook', '钩子'], ['rate', '评分'], ['tag', '标签']];
    const p = popAt(e.currentTarget, `<div class="lay">${rows.map(r => r ? `<div data-f="${r[0]}">${r[0].length > 4 || ['name', 'size'].includes(r[0]) ? '' : '<i class="grip">⠿</i>'}<span>${r[1]}</span>${sw(D.f[r[0]])}</div>` : '<hr>').join('')}</div>`, 'wide');
    p.onclick = ev => { const r = ev.target.closest('[data-f]'); if (!r) return; D.f[r.dataset.f] = D.f[r.dataset.f] ? 0 : 1; r.querySelector('.sw').classList.toggle('on', !!D.f[r.dataset.f]); drawGrid(); };
  };
  $$('#bSrt').onclick = e => {
    const draw = () => `<div class="pl"><small>排序</small>${SORTS.map(([k, l]) => `<button data-s="${k}">${l}${D.sort === k ? '<i>✓</i>' : ''}</button>`).join('')}<hr><button data-a="1">${SORTS.find(s => s[0] === D.sort)[1]}升序${D.asc ? '<i>✓</i>' : ''}</button><button data-a="0">${SORTS.find(s => s[0] === D.sort)[1]}降序${D.asc ? '' : '<i>✓</i>'}</button></div>`;
    const p = popAt(e.currentTarget, draw(), 'menu');
    p.onclick = ev => { const b = ev.target.closest('button'); if (!b) return; if (b.dataset.s) D.sort = b.dataset.s; if (b.dataset.a) D.asc = +b.dataset.a; p.innerHTML = draw(); drawGrid(); };
  };
  $$('#frow').onclick = e => {
    const c = e.target.closest('[data-clr]'); if (c) { delete D.ff[c.dataset.clr]; drawFilters(); drawGrid(); e.stopPropagation(); return; }
    if (e.target.closest('#more')) { const p = popAt(e.target.closest('#more'), `<div class="pl"><small>更多字段</small>${['创建时间', '修改时间', '文件大小', '帧率', '音频编码格式', '视频编码格式', '文件名称', '颜色'].map(x => `<button>${x}</button>`).join('')}</div>`, 'menu'); p.onclick = ev => { if (ev.target.closest('button')) { closePops(); toast('演示环境只接了左边这些筛选'); } }; return; }
    const b = e.target.closest('[data-f]'); if (!b) return;
    const k = b.dataset.f, def = FILTERS.find(f => f[0] === k), opts = def[3](), set = D.ff[k] || (D.ff[k] = new Set());
    let hi = 0, q = '';
    const p = popAt(b, `<div class="fp"><label class="fs">${I.search}<input placeholder="搜索..."></label><div class="fo"></div><div class="fk"><span>移动 <kbd>↑</kbd><kbd>↓</kbd></span><span>选中 <kbd>↵</kbd></span><span>关闭 <kbd>ESC</kbd></span></div></div>`, 'fpop');
    const pool = base().filter(a => pass(a, k));
    const draw = () => { const vis = opts.filter(o => o[0].toLowerCase().includes(q.toLowerCase())); hi = Math.min(hi, Math.max(0, vis.length - 1)); p.querySelector('.fo').innerHTML = vis.map(([l, f], i) => `<button class="${i === hi ? 'hi' : ''}" data-l="${esc(l)}"><i class="ck ${set.has(l) ? 'on' : ''}"></i><span>${esc(l)}</span><small>${pool.filter(f).length}</small></button>`).join('') || '<div class="none">没有匹配项</div>'; return vis; };
    let vis = draw();
    const tog = l => { set.has(l) ? set.delete(l) : set.add(l); vis = draw(); drawFilters(); drawGrid(); };
    const inp = p.querySelector('input'); inp.focus();
    inp.oninput = () => { q = inp.value; hi = 0; vis = draw(); };
    inp.onkeydown = ev => { if (ev.key === 'ArrowDown') { hi = Math.min(vis.length - 1, hi + 1); vis = draw(); ev.preventDefault(); } if (ev.key === 'ArrowUp') { hi = Math.max(0, hi - 1); vis = draw(); ev.preventDefault(); } if (ev.key === 'Enter' && vis[hi]) tog(vis[hi][0]); };
    p.querySelector('.fo').onclick = ev => { const o = ev.target.closest('[data-l]'); if (o) tog(o.dataset.l); };
  };
  const dg = $$('#dg');
  dg.onclick = e => {
    const c = e.target.closest('.dc'); if (!c) return; const a = ASSETS.find(x => x.id === c.dataset.id);
    if (e.target.closest('.stb')) return statusMenu(e.target.closest('.stb'), a, drawGrid);
    if (e.target.closest('.addt,.dd')) return tagMenu(e.target.closest('.addt,.dd'), a, drawGrid);
    const rm = e.target.closest('[data-rm]'); if (rm) { a.utags = a.utags.filter(t => t !== rm.dataset.rm); return drawGrid(); }
    D.sel = a.id; if (!a.cm.length) D.tab = '详情';
    dg.querySelectorAll('.dc').forEach(x => x.classList.toggle('sel', x === c));
    sidePanel($$('#side'), a, { change: drawGrid });
  };
  dg.ondblclick = e => { const c = e.target.closest('.dc'); if (c) location.hash = '#/asset/' + c.dataset.id; };
  dg.onmousemove = e => {
    const th = e.target.closest('.dth'); if (!th) return; const a = ASSETS.find(x => x.id === th.parentNode.dataset.id);
    const r = th.getBoundingClientRect(), f = Math.max(0, Math.min(.999, (e.clientX - r.left) / r.width)), fi = Math.floor(f * 5);
    const img = th.querySelector('img'); if (img.dataset.fi !== String(fi)) { img.dataset.fi = fi; img.src = frame(a, fi); }
    th.querySelector('.scrub').style.width = f * 100 + '%'; th.querySelector('.du').textContent = mmss(Math.floor(f * a.dur));
  };
  dg.onmouseout = e => { const th = e.target.closest('.dth'); if (!th || th.contains(e.relatedTarget)) return; const a = ASSETS.find(x => x.id === th.parentNode.dataset.id); const img = th.querySelector('img'); img.dataset.fi = 0; img.src = frame(a, 0); th.querySelector('.scrub').style.width = 0; th.querySelector('.du').textContent = mmss(a.dur); };
}
function shareModal(anchor) {
  const p = popAt(anchor, `<div class="shm"><b>分享「${esc(crumbOf(D.node).slice(-1)[0])}」</b><div class="lay">
    <div><span>有效期</span><div class="seg3"><button>1 天</button><button class="on">7 天</button><button>30 天</button></div></div>
    <div><span>访问密码</span><code>k7Q2</code></div><div><span>允许下载原文件</span>${sw(0)}</div><div><span>允许评论</span>${sw(1)}</div><div><span>记录访问日志</span>${sw(1)}</div></div>
    <div class="url">https://lci.local/s/9fK2xQ</div><button class="shr" id="cpy">${I.copy}复制链接</button></div>`, 'wide right');
  p.onclick = e => { const s = e.target.closest('.seg3 button'); if (s) [...s.parentNode.children].forEach(x => x.classList.toggle('on', x === s)); const w = e.target.closest('.sw'); if (w) w.classList.toggle('on'); if (e.target.closest('#cpy')) { closePops(); toast('演示环境不生成真实链接'); } };
}

function damView(v, aid) {
  const a = ASSETS.find(x => x.id === aid) || ASSETS[0];
  const L = D.list.length ? D.list : ASSETS.map(x => x.id), idx = Math.max(0, L.indexOf(a.id)), c = crumbOf(D.node);
  let t = 0, timer = 0, loop = false;
  v.innerHTML = `<div class="dam viewer"><div class="dtop"><div class="crumb"><a class="ib" href="#/assets" title="返回素材库">${I.back}</a>${c.map(x => `<span>${esc(x)}</span>`).join('<i>/</i>')}<i>/</i><span class="last">${esc(a.name)}</span>${I.down}
      <span class="nav2"><button class="ib" id="pv" ${idx ? '' : 'disabled'}>${I.back}</button><b>${idx + 1} / ${L.length}</b><button class="ib" id="nx" ${idx < L.length - 1 ? '' : 'disabled'}>${I.next}</button></span></div><div class="tri"><span class="on">${I.pr}</span></div></div>
    <div class="vbody"><section class="pan vstage"><div class="vid" id="vid"><div class="vf"><img id="vf" src="${frame(a, 0)}" alt="视频画面（已打码）"><div id="pins"></div></div><button class="big" id="bigp">${I.play}</button></div>
      <div class="tl2" id="tl"><div class="bar"><i id="tp"></i><b id="kn"></b></div><div class="mks" id="mks"></div></div>
      <div class="ctl"><button class="ib" id="cp" title="播放 / 暂停（空格）">${I.play}</button><button class="ib" data-d="-3" title="后退 3 秒">${I.b3}</button><button class="ib" data-d="-0.0334" title="上一帧">${I.pf}</button><button class="ib" data-d="0.0334" title="下一帧">${I.nf}</button><button class="ib" data-d="3" title="前进 3 秒">${I.f3}</button><button class="ib" id="vol" title="音量">${I.vol}</button>
        <span class="tcx"><b id="tcx">00:00</b> / ${mmss(a.dur)}</span><span class="sp1"></span><button class="ib" id="cmt" title="评论">${I.cm}</button><button class="ib" id="lp" title="循环">${I.loop}</button><button class="tx" id="q" data-pop>540p</button><button class="tx" id="lut">LUT</button><button class="ib" id="gear">${I.gear}</button><button class="ib" id="fs">${I.full}</button></div></section>
    <section class="pan side" id="side"></section></div></div>`;
  const $$ = s => v.querySelector(s);
  if (!a.cm.length) D.tab = '详情';
  const fi = () => Math.min(4, Math.floor(t / a.dur * 5));
  const marks = () => { $$('#mks').innerHTML = a.cm.map(c => `<button class="mk" style="left:${c.t / a.dur * 100}%" data-t="${c.t}" title="#${c.no} ${esc(c.x)}">${AUTH[c.who].i}</button>`).join(''); };
  const side = () => sidePanel($$('#side'), a, { viewer: 1, tget: () => t, seek, seekF: f => seek((f + .5) / 5 * a.dur, true), change: () => { marks(); draw(); }, after: () => draw() });
  function draw() {
    const f = fi(); const img = $$('#vf'); if (img.dataset.fi !== String(f)) { img.dataset.fi = f; img.src = frame(a, f); }
    $$('#tp').style.width = (t / a.dur * 100) + '%'; $$('#kn').style.left = (t / a.dur * 100) + '%'; $$('#tcx').textContent = mmss(Math.floor(t));
    $$('#pins').innerHTML = a.cm.filter(c => Math.abs(c.t - t) < .8).map(c => `<span class="pin" style="left:${c.px}%;top:${c.py}%">${c.no}</span>`).join('');
    const ct = $$('#ctc'); if (ct) ct.textContent = mmss(Math.floor(t));
    v.querySelectorAll('.cmi').forEach(el => el.classList.toggle('hl', Math.abs(+el.dataset.t - t) < .8));
    v.querySelectorAll('.trl button').forEach(el => el.classList.toggle('hl', +el.dataset.f === f));
  }
  function seek(x, stop) { t = Math.max(0, Math.min(a.dur, x)); if (stop) pause(); draw(); const s = $$('#side'); if (s) { const o = s.querySelector('#ctc'); if (o) o.textContent = mmss(Math.floor(t)); } }
  function pause() { clearInterval(timer); timer = 0; $$('#cp').innerHTML = I.play; $$('#bigp').style.display = ''; }
  function play() { if (timer) return pause(); if (t >= a.dur) t = 0; $$('#cp').innerHTML = I.pause; $$('#bigp').style.display = 'none'; timer = setInterval(() => { t += .1; if (t >= a.dur) { if (loop) t = 0; else { t = a.dur; pause(); } } draw(); }, 100); }
  side(); marks(); draw();
  $$('#cp').onclick = play; $$('#bigp').onclick = play; $$('#vid').onclick = e => { if (!e.target.closest('.big')) play(); };
  v.querySelectorAll('[data-d]').forEach(b => b.onclick = () => seek(t + +b.dataset.d, true));
  $$('#tl').onclick = e => { const m = e.target.closest('.mk'); if (m) { D.tab = '评论'; seek(+m.dataset.t, true); side(); draw(); return; } const r = $$('#tl .bar').getBoundingClientRect(); seek((e.clientX - r.left) / r.width * a.dur, true); };
  $$('#lp').onclick = () => { loop = !loop; $$('#lp').classList.toggle('on', loop); toast(loop ? '循环播放' : '关闭循环'); };
  $$('#vol').onclick = () => toast('画面已打码，演示页不放原声；转写在「详情」里');
  $$('#cmt').onclick = () => { D.tab = '评论'; side(); draw(); setTimeout(() => $$('#cip')?.focus(), 0); };
  $$('#lut').onclick = () => toast('LUT：Rec.709（素材本身就是 709，不用套）');
  $$('#gear').onclick = () => toast('播放设置：倍速 1×，逐帧步进 1/30 秒');
  $$('#fs').onclick = () => { const s = $$('.vstage'); document.fullscreenElement ? document.exitFullscreen() : s.requestFullscreen?.(); };
  $$('#q').onclick = e => { const p = popAt(e.currentTarget, `<div class="pl">${['原画 720p', '540p', '360p'].map(x => `<button>${x}${x === $$('#q').textContent || x.endsWith($$('#q').textContent) ? '<i>✓</i>' : ''}</button>`).join('')}</div>`, 'menu up'); p.onclick = ev => { const b = ev.target.closest('button'); if (b) { $$('#q').textContent = b.textContent.replace('原画 ', '').replace('✓', ''); closePops(); } }; };
  $$('#pv').onclick = () => idx && (location.hash = '#/asset/' + L[idx - 1]);
  $$('#nx').onclick = () => idx < L.length - 1 && (location.hash = '#/asset/' + L[idx + 1]);
  const key = e => { if (!$$('#vf') || !v.isConnected) return removeEventListener('keydown', key); if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return; if (e.key === ' ') { e.preventDefault(); play(); } if (e.key === 'ArrowLeft') seek(t - 1, true); if (e.key === 'ArrowRight') seek(t + 1, true); };
  addEventListener('keydown', key);
  addEventListener('hashchange', () => { clearInterval(timer); removeEventListener('keydown', key); }, { once: true });
}


function navDraw(cur) {
  $('#nav').innerHTML = NAV.map(([k, i, n]) => `<a href="#/${k}" title="${n}" class="${cur === k || (cur === 'asset' && k === 'assets') ? 'on' : ''}"><i>${i}</i>${n}${k === 'review' ? `<span class="n">${reviewQ.length - state.done.size}</span>` : ''}</a>`).join('');
}
function route() {
  const [, page = 'home', arg] = location.hash.split('/');
  const p = TITLES[page] ? page : 'home';
  document.body.classList.add('dk'); document.body.classList.toggle('damx', p === 'assets' || p === 'asset'); navDraw(p); $('#ttl').textContent = TITLES[p][0]; $('#sub').textContent = TITLES[p][1];
  const v = $('#view'); v.scrollTop = 0; v.innerHTML = '';
  (VIEWS[p] || VIEWS.home)(v, arg); v.firstElementChild?.classList.add('fade-in');
}

const pillOf = s => s === 'ok' ? '<span class="pill p-ok">已确认</span>' : s === 'review' ? '<span class="pill p-warn">待复核</span>' : '<span class="pill p-run">处理中</span>';
const STAGES = ['scan', 'metadata', 'thumbnails', 'ocr', 'asr', 'vlm', 'textmatch', 'candidates', 'write'];

const VIEWS = {
  home(v) {
    const top = count(ASSETS.map(a => a.hook)).slice(0, 6), max = top[0][1];
    v.innerHTML = `<div class="grid kpis">
      <div class="card pad kpi"><small>素材总数</small><b>4,812</b><span>本周 +134</span></div>
      <div class="card pad kpi"><small>待复核标签</small><b>${reviewQ.length - state.done.size}</b><span class="d">${reviewQ.length - state.done.size > 0 ? '需要人工确认' : '已清空'}</span></div>
      <div class="card pad kpi"><small>标签覆盖率</small><b>92.4%</b><span>五个维度均有标签</span></div>
      <div class="card pad kpi"><small>双模型一致率</small><b>81%</b><span>不一致的进审核台</span></div></div>
    <div class="grid" style="grid-template-columns:1.4fr 1fr;margin-top:16px">
      <div class="card pad"><h2>当前任务 · Septiembre S1</h2><div class="stages">${STAGES.map((s, i) => `<span class="stage ${i < 5 ? 'done' : i === 5 ? 'run' : ''}"><span class="dot"></span>${s}</span>`).join('')}</div>
        <div class="row" style="margin-top:16px"><div class="progress" style="flex:1"><i style="width:64%"></i></div><span class="muted">86 / 134 · 预计 1h 12m</span></div>
        <p class="muted" style="margin:14px 0 0">严谨模式 · 9 阶段 · VLM 与 OCR / 转写交叉校验，置信度 &lt; 0.74 自动进入审核台</p></div>
      <div class="card pad"><h2>本周钩子 Top 6</h2>${top.map(([k, n]) => `<div class="bar-row"><span>${k}</span><span class="t"><i style="width:${n / max * 100}%"></i></span><b>${n * 7}</b></div>`).join('')}</div></div>
    <div class="card" style="margin-top:16px"><table><thead><tr><th>最近入库</th><th>品牌</th><th>市场</th><th>钩子</th><th>在投天数</th><th>状态</th></tr></thead><tbody>${ASSETS.slice(0, 6).map(a => `<tr style="cursor:pointer" onclick="location.hash='#/asset/${a.id}'"><td><b style="font-family:ui-monospace,Consolas,monospace">${a.id}</b></td><td>${a.b.name}</td><td>${a.mk}</td><td><span class="tag h">${a.hook}</span></td><td>${a.days} 天</td><td>${pillOf(a.status)}</td></tr>`).join('')}</tbody></table></div>`;
  },
  crawl(v) {
    const R6 = rng(39), when = ['今天 06:00', '今天 06:00', '今天 06:05', '今天 06:10', '今天 07:30', '今天 06:00', '今天 06:20', '昨天 18:00', '今天 06:00'];
    const jobs = BRANDS.map((b, i) => ({ b, mk: b.mk[0], src: [SRC[i % 3], SRC[(i + 1) % 4]].filter((x, j, arr) => arr.indexOf(x) === j), freq: i % 4 === 3 ? '每 12 小时' : '每天', last: when[i], add: 3 + Math.floor(R6() * 22), dup: Math.floor(R6() * 9), st: i === 3 ? 'limit' : i === 7 ? 'auth' : 'ok' }));
    const tot = jobs.reduce((s, j) => s + j.add, 0), dup = jobs.reduce((s, j) => s + j.dup, 0);
    const pill = s => s === 'ok' ? '<span class="pill p-ok">正常</span>' : s === 'limit' ? '<span class="pill p-warn">限流 · 30 分钟后重试</span>' : s === 'run' ? '<span class="pill p-run">抓取中</span>' : '<span class="pill p-bad">登录失效 · 需处理</span>';
    v.innerHTML = `<div class="grid kpis"><div class="card pad kpi"><small>今天新入库</small><b id="ck1">${tot}</b><span>竞品素材 · 已进打标队列</span></div><div class="card pad kpi"><small>去重拦下</small><b>${dup}</b><span>SHA256 ${dup - 4} · 感知哈希 4</span></div><div class="card pad kpi"><small>跟踪竞品</small><b>${BRANDS.length}</b><span>${MK.length} 个市场 · ${SRC.length} 个来源</span></div><div class="card pad kpi"><small>需要处理</small><b style="color:var(--warn)">2</b><span class="d">1 个限流 · 1 个登录失效</span></div></div>
    <div class="card pad" style="margin-top:16px"><h2>入库流程</h2><div class="stages">${['定时抓取', '下载原片', 'SHA256 去重', '感知哈希去近似', '写入 竞品素材/市场/品牌/月份', '进 LCI 打标队列'].map(x => `<span class="stage done"><span class="dot"></span>${x}</span>`).join('')}</div><p class="muted" style="margin:12px 0 0">只抓公开的广告资料库和投放情报；同一母带的不同画幅按创意组折叠，不重复计数。我方素材不走这里，由剪辑组上传或工作流出片后直接入库。</p></div>
    <div class="card" style="margin-top:16px"><table><thead><tr><th>竞品</th><th>市场</th><th>来源</th><th>频率</th><th>上次运行</th><th>新增</th><th>去重</th><th>状态</th><th></th></tr></thead><tbody id="cj"></tbody></table></div>
    <div class="card pad" style="margin-top:16px"><h2>运行日志</h2><div class="clog" id="clog"></div></div>`;
    const draw = () => { $('#cj').innerHTML = jobs.map((j, i) => `<tr><td><b>${j.b.name}</b></td><td>${j.mk}</td><td class="muted" style="font-size:12px">${j.src.join(' · ')}</td><td>${j.freq}</td><td>${j.last}</td><td>${j.add}</td><td>${j.dup}</td><td>${pill(j.st)}</td><td><button class="btn" data-i="${i}" ${j.st === 'run' ? 'disabled' : ''}>${j.st === 'auth' ? '重新授权' : '立即运行'}</button></td></tr>`).join(''); };
    draw();
    const lg = $('#clog'), L = (c, x) => { lg.insertAdjacentHTML('beforeend', `<div><span class="t">${new Date().toTimeString().slice(0, 8)}</span> <span class="${c}">${x}</span></div>`); lg.scrollTop = 1e6; };
    [['', '06:00 定时任务开始 · 9 个竞品 · 3 个市场'], ['g', `${jobs[0].b.name} · ${jobs[0].src[0]}：新增 ${jobs[0].add} 条，SHA256 重复 ${jobs[0].dup} 条`], ['y', `${jobs[3].b.name} · ${jobs[3].src[0]}：HTTP 429，30 分钟后重试`], ['r', `${jobs[7].b.name} · ${jobs[7].src[0]}：登录态过期，等人工重新授权`], ['g', '本轮入库 ' + tot + ' 条 → 打标队列 Septiembre S2']].forEach(([c, x]) => L(c, x));
    $('#cj').onclick = e => { const b = e.target.closest('button[data-i]'); if (!b) return; const j = jobs[+b.dataset.i]; if (j.st === 'auth') { toast('授权页已在新窗口打开（演示）'); return; } j.st = 'run'; draw(); L('', `${j.b.name} · ${j.src[0]}：开始抓取…`);
      setTimeout(() => { const n = 1 + Math.floor(Math.random() * 6), d = Math.floor(Math.random() * 3); j.add += n; j.dup += d; j.last = '刚刚'; j.st = 'ok'; draw(); $('#ck1').textContent = jobs.reduce((s, x) => s + x.add, 0); L('g', `${j.b.name}：新增 ${n} 条，去重 ${d} 条，已进打标队列`); toast(`${j.b.name}：新增 ${n} 条`); }, 1600); };
  },
  assets: damLib,
  asset: damView,
  review(v) {
    v.innerHTML = `<div class="review"><div class="card pad"><div class="row" style="justify-content:space-between;margin-bottom:10px"><h2 style="margin:0">待复核队列</h2><span class="muted" id="rc"></span></div><div class="progress" style="margin-bottom:12px"><i id="rp"></i></div><div class="queue" id="ql"></div></div><div class="card pad" id="rv"></div></div>`;
    const draw = () => {
      $('#rc').textContent = `已处理 ${state.done.size} / ${reviewQ.length}`; $('#rp').style.width = state.done.size / reviewQ.length * 100 + '%';
      $('#ql').innerHTML = reviewQ.map((q, i) => `<button class="qi ${i === state.rv ? 'on' : ''} ${state.done.has(i) ? 'done' : ''}" data-i="${i}"><img src="${frame(q.a, q.t.f)}" alt=""><span><b>${q.t.dim} · ${q.t.v}</b><small>${q.a.id} · ${q.a.b.name} · ${q.t.conf.toFixed(2)}</small></span></button>`).join('');
      const q = reviewQ[state.rv], t = q.t;
      $('#rv').innerHTML = `<div class="cand"><img src="${frame(q.a, t.f, 360, 640)}" alt="" style="width:100%;border-radius:10px"><div>
        <span class="muted">${q.a.id} · ${q.a.b.name} · ${q.a.mk} · 证据：${t.src}</span><div class="big">${t.dim}：${t.v}</div>
        <div class="row" style="margin:6px 0 16px"><span class="conf" style="color:var(--warn)">置信度 ${t.conf.toFixed(2)}</span><span class="models" style="margin:0"><span class="${t.models[0] ? 'y' : 'n'}">VLM-A ${t.models[0] ? '同意' : '不同意'}</span><span class="${t.models[1] ? 'y' : 'n'}">VLM-B ${t.models[1] ? '同意' : '不同意'}</span></span></div>
        <div class="card pad" style="background:#1f2023"><small class="muted">口播 / OCR 证据</small><p style="margin:6px 0 0">「${esc(t.f === 0 ? q.a.line : t.f === 4 ? CTA_ES[q.a.cta] : SELL_ES[q.a.sell])}」</p></div>
        <div class="card pad" style="margin-top:12px"><small class="muted">词典定义</small><p style="margin:6px 0 0">${DEF[t.dim]}</p></div>
        <div class="row" style="margin-top:18px;flex-wrap:wrap"><button class="btn ok" id="ap">通过<span class="kbd" style="color:#fff;border-color:#ffffff80">A</span></button><button class="btn bad" id="rj">驳回<span class="kbd">R</span></button>
        <select id="chg"><option value="">改为其他标签…</option>${(t.dim === '钩子' ? HOOK : t.dim === '卖点' ? SELL : t.dim === 'CTA' ? CTA : t.dim === '视觉' ? VIS : STORY).filter(x => x !== t.v).map(x => `<option>${x}</option>`).join('')}</select><button class="btn" id="sk2">跳过<span class="kbd">J</span></button></div></div></div>`;
      const next = msg => { state.done.add(state.rv); toast(msg); const n = reviewQ.findIndex((_, i) => !state.done.has(i)); state.rv = n < 0 ? state.rv : n; navDraw('review'); draw(); };
      $('#ap').onclick = () => next('已通过 · 写入标签库');
      $('#rj').onclick = () => next('已驳回 · 记录到审计日志');
      $('#chg').onchange = e => e.target.value && next('已改为「' + e.target.value + '」');
      $('#sk2').onclick = () => { state.rv = (state.rv + 1) % reviewQ.length; draw(); };
    };
    $('#ql').onclick = e => { const b = e.target.closest('.qi'); if (b) { state.rv = +b.dataset.i; draw(); } };
    draw();
    const key = e => { if (!$('#ap')) return removeEventListener('keydown', key); if (e.target.tagName === 'SELECT') return; if (e.key === 'a') $('#ap').click(); if (e.key === 'r') $('#rj').click(); if (e.key === 'j') $('#sk2').click(); };
    addEventListener('keydown', key);
  },
  analytics(v) {
    const tabs = ['素材', '标签', '审核', '模型'];
    const dims = [['钩子', HOOK], ['卖点', SELL], ['CTA', CTA]];
    const weeks = [112, 129, 121, 141, 136, 152, 148, 167];
    v.innerHTML = `<div class="seg" id="tb" style="margin-bottom:16px">${tabs.map(t => `<button class="${state.atab === t ? 'on' : ''}">${t}</button>`).join('')}</div>
    <div class="grid" style="grid-template-columns:1fr 1fr"><div class="card pad"><h2>标签使用量 Top 6</h2>${count(ASSETS.flatMap(a => a.tags.map(t => t.v))).slice(0, 7).map(([k, n], i, arr) => `<div class="bar-row"><span>${k}</span><span class="t"><i style="width:${n / arr[0][1] * 100}%"></i></span><b>${n * 13}</b></div>`).join('')}</div>
    <div class="card pad"><h2>标签覆盖与审核</h2><div class="grid" style="grid-template-columns:1fr 1fr;gap:18px 24px"><div class="kpi"><small>平均标签 / 素材</small><b>7.8</b></div><div class="kpi"><small>Evidence 覆盖</small><b>72%</b></div><div class="kpi"><small>AI 自动通过</small><b style="color:var(--ok)">81%</b></div><div class="kpi"><small>人工改判率</small><b>34%</b></div></div></div></div>
    <div class="card pad" style="margin-top:16px"><h2>入库趋势 · 最近 8 周</h2><svg viewBox="0 0 860 200" width="100%" height="200">${weeks.map((n, i) => `<rect x="${30 + i * 104}" y="${180 - n}" width="70" height="${n}" rx="6" fill="#2f7cf6" opacity="${.55 + i * .06}"><animate attributeName="height" from="0" to="${n}" dur=".6s" fill="freeze"/><animate attributeName="y" from="180" to="${180 - n}" dur=".6s" fill="freeze"/></rect><text x="${65 + i * 104}" y="${172 - n}" text-anchor="middle" style="font-weight:600;fill:#e9e9ec">${n}</text><text x="${65 + i * 104}" y="197" text-anchor="middle">${WEEKN(32 + i)}</text>`).join('')}</svg></div>
    <div class="card pad" style="margin-top:16px"><h2>品牌 × 钩子（占该品牌素材比例）</h2><table class="heat"><thead><tr><th></th>${HOOK.map(h => `<th style="font-size:11px;text-align:center">${h}</th>`).join('')}</tr></thead><tbody>${BRANDS.map(b => { const mine = ASSETS.filter(a => a.b === b); return `<tr><th style="font-size:12px;white-space:nowrap">${b.name}</th>${HOOK.map(h => { const p = mine.length ? mine.filter(a => a.hook === h).length / mine.length : 0; return `<td style="background:rgba(47,124,246,${.08 + p * 1.6});color:${p > .3 ? '#fff' : '#b5b7bd'}">${Math.round(p * 100)}%</td>`; }).join('')}</tr>`; }).join('')}</tbody></table><p class="muted" style="margin:10px 0 0">${dims.length} 个维度均按标签词典 v0.1 统一口径统计；同一素材多个钩子只计主钩子。</p></div>`;
    $('#tb').onclick = e => { const b = e.target.closest('button'); if (b) { state.atab = b.textContent; [...$('#tb').children].forEach(x => x.classList.toggle('on', x === b)); } };
  },
  runs(v) {
    if (!state.runs) state.runs = [['Septiembre S1', '严谨', 134, 86, 3, 'run', '3h 22m'], ['Agosto S4', '快速', 130, 130, 0, 'ok', '4h 11m'], ['Agosto S3', '严谨', 130, 128, 2, 'ok', '6h 42m'], ['Tag Calibration', '基础事实', 42, 42, 0, 'ok', '18m']];
    v.innerHTML = `<div class="seg" style="margin-bottom:16px" id="rf"><button class="on">全部</button><button>运行中</button><button>已完成</button><button>失败</button></div><div class="card"><table><thead><tr><th>任务名</th><th>模式</th><th>素材</th><th>完成</th><th>失败</th><th>状态</th><th>耗时</th><th>操作</th></tr></thead><tbody id="rb"></tbody></table></div>`;
    let filt = '全部';
    const draw = () => { $('#rb').innerHTML = state.runs.filter(r => filt === '全部' || (filt === '运行中' && r[5] === 'run') || (filt === '已完成' && r[5] === 'ok') || (filt === '失败' && r[4] > 0)).map(r => `<tr><td><b>${r[0]}</b></td><td>${r[1]}</td><td>${r[2]}</td><td>${r[3]}</td><td style="color:${r[4] ? 'var(--bad)' : 'inherit'}">${r[4]}</td><td>${r[5] === 'run' ? '<span class="pill p-run">运行中</span>' : '<span class="pill p-ok">已完成</span>'}</td><td>${r[6]}</td><td><button class="btn" onclick="KIT.toast('${r[4] ? '失败 ' + r[4] + ' 条：ffprobe 读不到时长（文件损坏），已跳过，不影响其他素材' : '任务日志已打开'}')">${r[5] === 'run' ? '详情' : '查看'}</button></td></tr>`).join(''); };
    draw();
    $('#rf').onclick = e => { const b = e.target.closest('button'); if (!b) return; filt = b.textContent; [...$('#rf').children].forEach(x => x.classList.toggle('on', x === b)); draw(); };
    const tick = setInterval(() => { const r = state.runs.find(x => x[5] === 'run'); if (!r || !$('#rb')) return clearInterval(tick); r[3] = Math.min(r[2], r[3] + 1); if (r[3] >= r[2]) r[5] = 'ok'; draw(); }, 1400);
  },
  new(v) {
    const P = { '严谨': STAGES, '快速': STAGES.filter(s => s !== 'thumbnails'), '基础事实': STAGES.filter(s => !['textmatch', 'candidates'].includes(s)) };
    v.innerHTML = `<div class="card pad" style="max-width:760px"><h2>素材目录</h2><div class="row"><input value="D:\\Competitive\\2026-W39\\MX_CO_AR" style="flex:1;height:36px;border:1px solid var(--line);border-radius:9px;padding:0 12px;font-family:ui-monospace,Consolas,monospace"><button class="btn">选择…</button></div><p class="muted">源素材只读；缩略图、帧、转写和数据库都写在项目 data/ 下。</p>
    <h2 style="margin-top:22px">处理预设</h2><div class="seg" id="ps">${Object.keys(P).map((k, i) => `<button class="${i ? '' : 'on'}">${k}</button>`).join('')}</div><div class="stages" id="pst" style="margin-top:12px"></div>
    <h2 style="margin-top:22px">任务名</h2><input id="rn" value="Septiembre S2" style="height:36px;border:1px solid var(--line);border-radius:9px;padding:0 12px;width:260px">
    <div style="margin-top:22px"><button class="btn pri" id="go">开始任务</button></div></div>`;
    let cur = '严谨'; const draw = () => $('#pst').innerHTML = P[cur].map(s => `<span class="stage">${s}</span>`).join('') + `<span class="muted" style="align-self:center">${P[cur].length} 阶段</span>`; draw();
    $('#ps').onclick = e => { const b = e.target.closest('button'); if (!b) return; cur = b.textContent; [...$('#ps').children].forEach(x => x.classList.toggle('on', x === b)); draw(); };
    $('#go').onclick = () => { VIEWS.runs(document.createElement('div')); state.runs.unshift([$('#rn').value, cur, 128, 0, 0, 'run', '0m']); toast('已入队：' + $('#rn').value); location.hash = '#/runs'; };
  },
  tags(v) {
    v.innerHTML = `<div class="card"><table><thead><tr><th>维度</th><th>标签</th><th>定义</th><th>使用</th></tr></thead><tbody>${[['钩子', HOOK], ['卖点', SELL], ['CTA', CTA], ['剧情', STORY], ['视觉', VIS]].flatMap(([d, arr]) => arr.map((t, i) => `<tr><td>${i ? '' : `<b>${d}</b>`}</td><td><span class="tag ${d === '钩子' ? 'h' : d === '卖点' ? 's' : d === 'CTA' ? 'c' : ''}">${t}</span></td><td class="muted" style="font-size:13px">${DEF[d]}</td><td>${ASSETS.filter(a => a.tags.some(x => x.v === t)).length * 13}</td></tr>`)).join('')}</tbody></table></div>`;
  },
  cands(v) { v.innerHTML = `<div class="card"><table><thead><tr><th>候选标签</th><th>维度</th><th>出现</th><th>示例</th><th></th></tr></thead><tbody>${[['宠物出镜', '视觉', 14], ['方言口播', '钩子', 9], ['分期计算器', '卖点', 7], ['足球赛事借势', '剧情', 5]].map(([t, d, n]) => `<tr><td><b>${t}</b></td><td>${d}</td><td>${n}</td><td class="muted">${ASSETS[n].id}, ${ASSETS[n + 3].id}</td><td><button class="btn" onclick="KIT.toast('已提交词典评审')">提议加入词典</button></td></tr>`).join('')}</tbody></table></div>`; },
  graph(v) { v.innerHTML = `<div class="card pad"><h2>钩子 × 卖点 共现</h2><svg viewBox="0 0 860 380" width="100%">${HOOK.map((h, i) => `<text x="120" y="${30 + i * 44}" text-anchor="end" style="font-size:12px;fill:#e9e9ec">${h}</text>`).join('')}${SELL.map((s, j) => `<text x="740" y="${40 + j * 56}" style="font-size:12px;fill:#e9e9ec">${s}</text>`).join('')}${HOOK.flatMap((h, i) => SELL.map((s, j) => { const n = ASSETS.filter(a => a.hook === h && a.sell === s).length; return n ? `<path d="M130 ${26 + i * 44} C430 ${26 + i * 44} 430 ${36 + j * 56} 730 ${36 + j * 56}" stroke="#2f7cf6" stroke-opacity="${.18 + n * .2}" stroke-width="${n * 2}" fill="none"/>` : ''; })).join('')}</svg></div>`; },
  export(v) { v.innerHTML = `<div class="grid" style="grid-template-columns:1fr 1fr">${[['素材 × 标签宽表', 'xlsx · 每行一条素材，每个维度一列'], ['标签证据明细', 'csv · 标签、时间码、来源、模型、审核人'], ['周报图表包', 'png · 钩子分布、品牌对比、趋势'], ['数据库备份', 'sqlite · 含审计日志']].map(([t, d]) => `<div class="card pad"><h2>${t}</h2><p class="muted">${d}</p><button class="btn" onclick="KIT.toast('演示环境不生成文件')">导出</button></div>`).join('')}</div>`; },
  system(v) {
    const rows = [['FFmpeg / ffprobe', '元数据、关键帧、缩略图', 'ok'], ['faster-whisper', '口播转写', 'ok'], ['RapidOCR', '画面文字', 'ok'], ['VLM-A（本地，32B）', '画面理解、标签提议', 'ok'], ['VLM-B（本地，3B）', '交叉校验', 'ok'], ['bge-m3', '文本匹配与检索', 'ok'], ['GPU', '<a href="#" class="beg" data-beg>能有人无缘无故打赏我三块 DGX Spark 么</a>', 'cpu']];
    v.innerHTML = `<div class="grid kpis" style="margin-bottom:16px"><div class="card pad kpi"><small>CPU</small><b>8 核 · 72%</b><span>推理全靠它</span></div><div class="card pad kpi"><small>内存</small><b>41.2 / 64 GB</b><span class="d">VLM-A 占 22 GB</span></div><div class="card pad kpi"><small>数据库</small><b>1.8 GB</b><span>SQLite · WAL</span></div><div class="card pad kpi"><small>上次备份</small><b>今天 03:00</b><span>自动 · 保留 14 份</span></div></div>
    <div class="card"><table><thead><tr><th>组件</th><th>用途</th><th>状态</th></tr></thead><tbody>${rows.map(([a, b, st]) => `<tr><td><b>${a}</b></td><td class="muted">${b}</td><td>${st === 'ok' ? '<span class="pill p-ok">可用</span>' : '<span class="pill p-gray">买不起，用 CPU 凑合吧</span>'}</td></tr>`).join('')}</tbody></table></div>`;
    v.querySelector('[data-beg]').onclick = e => { e.preventDefault(); begModal(); };
  }
};
function begModal() {
  const m = document.createElement('div'); m.className = 'modal';
  m.innerHTML = `<div class="mbox"><button class="mx" aria-label="关闭">×</button><h3>打赏三块 DGX Spark</h3><p class="muted">微信扫一扫。一块也行，真的。</p><div class="qr"><img src="../../assets/wechat-pay.png" alt="微信收款码" onerror="this.replaceWith(Object.assign(document.createElement('span'),{textContent:'收款码还没放上来'}))"></div><p class="muted" style="margin:0">到账之后 GPU 那一行会变绿。大概。</p></div>`;
  const close = () => m.remove();
  m.onclick = e => { if (e.target === m || e.target.closest('.mx')) close(); };
  addEventListener('keydown', function esc(e) { if (e.key === 'Escape') { close(); removeEventListener('keydown', esc); } });
  document.body.append(m);
}
const DEF = { '钩子': '前 3 秒用什么抓住注意力：提问、反差、数字、真人、场景等。', '卖点': '广告承诺给用户的核心利益，以口播或画面文字为证据。', 'CTA': '结尾引导动作，看末帧按钮与口播。', '剧情': '用户为什么需要钱的情境设定。', '视觉': '主要的画面形态，按关键帧多数决。' };
function count(arr) { const m = {}; arr.forEach(x => m[x] = (m[x] || 0) + 1); return Object.entries(m).sort((a, b) => b[1] - a[1]); }

addEventListener('hashchange', route);
if (!location.hash) location.hash = '#/assets'; else route();
})();
