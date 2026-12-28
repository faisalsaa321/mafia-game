'use strict';
const $ = s => document.querySelector(s);
const app = $('#app'), action = $('#action'), peek = $('#peek'), secret = $('#secret'), toastEl = $('#toast'), result = $('#result');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
$('#backart').innerHTML = HAT;

const ROLE = {
  mafia: { name: 'مافيا', win: 'كل ليلة تختار ضحية. في النهار لا تنكشف.' },
  detective: { name: 'المحقق', win: 'كل ليلة تكشف لاعب واحد: مافيا أو لا.' },
  doctor: { name: 'الدكتور', win: 'كل ليلة تحمي لاعب من القتل، وتقدر تحمي نفسك.' },
  joker: { name: 'الجوكر', win: 'خلّهم يصوّتون عليك. إذا طردوك فزت لحالك، وإذا قتلتك المافيا صرت مع المواطنين.' },
  citizen: { name: 'مواطن', win: 'سلاحك الكلام والتصويت. اكشفوا المافيا.' },
};
const COLORS = ['#d9bd84', '#94b5ab', '#cf9f8f', '#a3acc9', '#b3b98a', '#c4a0b4', '#c99b70', '#9bb8c7', '#cbbd9f', '#ada0c0'];

// ---------- الجلسة ----------
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};
const invited = (new URLSearchParams(location.search).get('r') || '').replace(/\D/g, '').slice(0, 4);
let session = store.get('mafia'), S = null, sel = null, seenCard = false, phaseKey = '', deadline = 0, phaseStart = 0, run = 0;
if (session && invited && session.code !== invited) session = null;

let toastT;
function toast(msg) {
  toastEl.textContent = msg; toastEl.hidden = false;
  clearTimeout(toastT); toastT = setTimeout(() => (toastEl.hidden = true), 3200);
}
async function call(name, body, signal) {
  let r;
  try { r = await fetch('/api/' + name, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal }); }
  catch { throw Object.assign(new Error('تعذّر الاتصال، تأكد من النت'), { net: true }); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(d.error || 'تعذّر الاتصال بالسيرفر'), { status: r.status, net: r.status >= 502 });
  return d;
}
async function act(type, extra) {
  try { await call('act', { ...session, type, ...extra }); return true; }
  catch (e) { e.status === 410 ? quit(e.message) : toast(e.message); return false; }
}
function quit(msg) {
  run++; result.hidden = true; session = null; S = null; phaseKey = ''; store.set('mafia', null); hideCard(); home();
  if (msg) toast(msg);
}

let ctl;
async function loop() {
  const id = ++run;
  let fails = 0;
  while (id === run && session) {
    ctl = new AbortController();
    const cut = setTimeout(() => ctl.abort(), 28000);
    try {
      const s = await call('poll', { ...session, v: S?.v }, ctl.signal);
      if (id !== run) return;
      if (fails > 1) toast('رجع الاتصال');
      fails = 0; update(s);
    } catch (e) {
      if (id !== run) return;
      if (e.status === 410) return quit(e.message);
      if (++fails === 2) toast('انقطع الاتصال، نحاول نرجعك');
      await new Promise(r => setTimeout(r, Math.min(4000, 500 * fails)));
    } finally { clearTimeout(cut); }
  }
}
// لما يرجع اللاعب من تطبيق ثاني نجدد الطلب فورًا
document.addEventListener('visibilitychange', () => { if (!document.hidden && session) { ctl?.abort(); wake(); } else hideCard(); });

let lock;
async function wake() { try { if (S && S.phase !== 'lobby' && (!lock || lock.released)) lock = await navigator.wakeLock?.request('screen'); } catch {} }

// ---------- التحديث ----------
function update(s) {
  const key = s.phase + s.round;
  const fresh = key !== phaseKey;
  if (fresh) {
    if (phaseKey) navigator.vibrate?.(s.phase === 'night' ? [80, 60, 80] : 120);
    phaseKey = key; sel = null; armed = null;
    if (s.phase === 'roles') { seenCard = false; store.set('mafia-ack', null); }
    phaseStart = Date.now() - s.age;
  }
  deadline = s.left === null ? 0 : Date.now() + s.left;
  S = s;
  if (sel && sel !== 'skip' && !s.me.targets.includes(sel)) sel = null;
  render();
  if (fresh) { app.scrollTop = 0; wake(); }
}
function setScene(x) {
  document.body.dataset.scene = x;
  $('meta[name=theme-color]').content = getComputedStyle(document.body).getPropertyValue('--bg').trim();
}

// ---------- أجزاء مشتركة ----------
const P = id => S.players.find(p => p.id === id);
const nm = id => esc(P(id)?.name);
const colorOf = id => COLORS[S.players.findIndex(p => p.id === id) % COLORS.length];
const isMe = id => id === S.me.id;
let armed = null; // زر يحتاج ضغطتين للتأكيد
const sure = (id, label, ask, cls) => `<button type="button" class="${cls}${armed === id ? ' sure' : ''}" data-sure="${id}">${armed === id ? ask : label}</button>`;

function tile(p, { tag = 'li', small = '', extra = '', cls = '', attrs = '' } = {}) {
  const c = ['p', cls, !p.alive && 'dead', !p.online && 'off'].filter(Boolean).join(' ');
  return `<${tag} class="${c}" style="--c:${colorOf(p.id)}" ${attrs}><span class="av">${esc([...p.name][0])}</span><b>${esc(p.name)}</b>${small ? `<small>${small}</small>` : ''}${extra}</${tag}>`;
}
const topbar = label => {
  const stop = S.me.host && !['lobby', 'end'].includes(S.phase) && armed !== 'leave' ? sure('finish', 'إنهاء الجولة', 'متأكد؟ اضغط للإنهاء', 'link') : '';
  return `<div class="bar"><span>${label}</span><span>${stop}${armed === 'finish' ? '' : sure('leave', 'خروج', 'متأكد؟ اضغط للخروج', 'link')}</span></div>`;
};
const caseRow = n => `<li class="${n.mafia ? 'bad' : 'ok'}"><span>${nm(n.id)}</span><b>${n.mafia ? 'مافيا' : 'مو مافيا'}</b></li>`;
const casefile = () => S.me.role === 'detective' && S.me.notes.length ? `<ul class="cases">${[...S.me.notes].reverse().map(caseRow).join('')}</ul>` : '';
const progress = word => {
  const a = S.players.filter(p => p.alive), d = a.filter(p => p.done).length;
  return `<div class="prog"><i style="width:${(d / a.length) * 100}%"></i></div><p class="note">${d} من ${a.length} ${word}</p>`;
};
const missing = () => S.players.filter(p => p.alive && !p.done).map(p => esc(p.name)).join('، ');
const force = label => S.me.host ? `<div id="force" ${Date.now() - phaseStart < 20000 ? 'hidden' : ''}>${sure('next', label, 'متأكد؟ اضغط للتأكيد', 'line')}</div>` : '';
const board = () => `<section class="sec"><h3>اللاعبون</h3><ul class="grid">${S.players.map(p => tile(p, {
  small: p.left ? 'غادر' : !p.alive ? (p.role ? ROLE[p.role].name : 'خرج') : !p.online ? 'غير متصل' : isMe(p.id) ? 'أنت' : '',
  extra: S.me.host && p.alive && !p.online ? sure('kick:' + p.id, '×', 'إخراج؟', 'x') : '',
})).join('')}</ul></section>`;

// ---------- الشاشات ----------
function home() {
  setScene('home'); peek.hidden = true; action.innerHTML = '';
  const name = esc(store.get('mafia-name') || '');
  app.innerHTML = `
    <div class="lineup"><div>${ART.citizen}${ART.mafia}${ART.detective}${ART.doctor}</div></div>
    <div class="title"><h1>مافيا</h1><p>واحد منكم يكذب.<br>من 4 إلى 20 لاعب.</p></div>
    <form id="f" autocomplete="off">
      <label>اسمك<input id="namein" maxlength="16" placeholder="مثال: فهد" value="${name}" enterkeyhint="done"></label>
      ${invited ? `<button class="btn" data-go="join">ادخل غرفة ${invited}</button><button type="button" class="line" data-go="create">أنشئ غرفة جديدة</button>`
      : `<button type="button" class="btn" data-go="create">أنشئ غرفة</button>
      <div class="row"><label>عندك رمز غرفة؟<input id="codein" inputmode="numeric" maxlength="4" placeholder="0000"></label><button class="line" data-go="join">ادخل</button></div>`}
    </form>
    <ul class="roles">${['mafia', 'detective', 'doctor', 'joker', 'citizen'].map(r => `<li>${ART[r]}<div><h3>${ROLE[r].name}${r === 'joker' ? ' (اختياري)' : ''}</h3>${ROLE[r].win}</div></li>`).join('')}</ul>`;
}
async function enter(kind) {
  const name = $('#namein').value.trim();
  if (!name) { toast('اكتب اسمك أول'); return $('#namein').focus(); }
  const code = invited || ($('#codein')?.value || '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
  if (kind === 'join' && !/^\d{4}$/.test(code)) { toast('رمز الغرفة 4 أرقام'); return $('#codein').focus(); }
  store.set('mafia-name', name);
  const btns = app.querySelectorAll('[data-go]');
  btns.forEach(b => (b.disabled = true));
  try {
    session = await call(kind, { name, code });
    store.set('mafia', session); S = null; phaseKey = ''; loop();
  } catch (e) { toast(e.message); btns.forEach(b => (b.disabled = false)); }
}

const inviteUrl = () => (/^(localhost|127\.)/.test(location.hostname) && S.lan ? S.lan : location.origin) + '/?r=' + S.code;
function qr(text) {
  const q = qrcode(0, 'M'); q.addData(text); q.make();
  const n = q.getModuleCount(); let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
  return `<svg viewBox="-1 -1 ${n + 2} ${n + 2}" role="img" aria-label="باركود دخول الغرفة" shape-rendering="crispEdges"><path d="${d}" fill="#1c0f16"/></svg>`;
}
const MINUTES = [1, 2, 3, 5, 8, 0];
const mafiaLabel = n => ({ 1: 'واحد', 2: 'اثنين' }[n] || n);
function lobby() {
  const { settings: s, players, me } = S, short = S.min - players.length;
  const count = Math.min(s.mafia || S.auto, S.maxMafia);
  const mText = short > 0 && !s.mafia ? 'تلقائي' : mafiaLabel(count) + (s.mafia ? '' : ' (تلقائي)');
  const tText = { 0: 'بدون مؤقت', 1: 'دقيقة', 2: 'دقيقتين' }[s.minutes] || s.minutes + ' دقائق';
  const flip = k => me.host ? `<span class="step"><button type="button" class="flip" data-flip="${k}" aria-pressed="${s[k]}">${s[k] ? 'نعم' : 'لا'}</button></span>` : `<span class="step ro"><output>${s[k] ? 'نعم' : 'لا'}</output></span>`;
  const step = (k, t) => me.host ? `<span class="step"><button type="button" data-step="${k},1" aria-label="زيادة">+</button><output>${t}</output><button type="button" data-step="${k},-1" aria-label="تقليل">−</button></span>` : `<span class="step ro"><output>${t}</output></span>`;
  app.innerHTML = `${topbar('غرفة الانتظار')}
    <div class="ticket"><div><p>رمز الغرفة</p><p class="big">${S.code}</p><button type="button" class="link" data-do="copy">انسخ رابط الدعوة</button></div>${qr(inviteUrl())}</div>
    <div class="head"><h2>اللاعبون</h2><span>${players.length} من 20</span></div>
    <ul class="grid">${players.map(p => tile(p, {
      small: !p.online ? 'غير متصل' : p.host ? 'الهوست' : isMe(p.id) ? 'أنت' : '',
      extra: me.host && !isMe(p.id) ? sure('kick:' + p.id, '×', 'إخراج؟', 'x') : '',
    })).join('')}</ul>
    <div class="set">
      <div><span>عدد المافيا</span>${step('mafia', mText)}</div>
      <div><span>وقت النقاش</span>${step('minutes', tText)}</div>
      <div><span>إضافة الجوكر<small>من 5 لاعبين. يفوز إذا طردتوه بالتصويت.</small></span>${flip('joker')}</div>
      <div><span>كشف دور اللي يطلع</span>${flip('reveal')}</div>
    </div>`;
  const wait = short === 1 ? 'باقي لاعب واحد' : short === 2 ? 'باقي لاعبين' : `باقي ${short} لاعبين`;
  action.innerHTML = me.host ? `<button class="btn" data-act="start" ${short > 0 ? 'disabled' : ''}>${short > 0 ? wait : 'ابدأ اللعبة'}</button>`
    : `<p class="note">${short > 0 ? wait : 'ننتظر الهوست يبدأ اللعبة'}</p>`;
}
function roles() {
  app.innerHTML = `${topbar('توزيع الأدوار')}<div class="stage" style="margin:0"><h1>شوف دورك</h1><p class="lead">ابعد الشاشة عن اللي جنبك.</p></div>`;
  action.innerHTML = (S.me.done || !S.me.alive ? `${progress('جاهزين')}` : `<button class="btn" data-act="ready" ${seenCard ? '' : 'disabled'}>حفظت دوري</button>`) + force('ابدأ بدون انتظار الباقين');
}
const NIGHT = {
  mafia: ['مين ضحية الليلة؟', 'إذا كنتم أكثر من مافيا، الأكثر اختيارًا هو الضحية.', 'اختر الضحية'],
  detective: ['مين تحقق معه؟', 'النتيجة تطلع لك مباشرة، فابعد شاشتك عن غيرك.', 'حقّق معه'],
  doctor: ['مين تحمي الليلة؟', 'ما تقدر تحمي نفس الشخص ليلتين ورا بعض.', 'احمِه'],
  joker: ['مين تشك فيه؟', 'اختيارك ما يغيّر شيء. شغلك في النهار: خلّهم يشكّون فيك.', 'أشك فيه'],
  citizen: ['مين تشك فيه؟', 'اختيارك ما يغيّر شيء، لكنه يخلي الكل يضغط فما ينكشف أحد.', 'أشك فيه'],
};
const checked = id => S.me.notes.find(n => n.id === id);
function choose(btn, skip) {
  const grid = `<div class="grid">${S.me.targets.map(id => tile(P(id), {
    tag: 'button', cls: sel === id ? 'sel' : '', attrs: `type="button" data-sel="${id}" aria-pressed="${sel === id}"`,
    small: S.phase === 'night' && checked(id) ? (checked(id).mafia ? 'مافيا' : 'مو مافيا') : S.players.some(p => p.matePick === id) ? 'اختيار شريكك' : isMe(id) ? 'أنت' : '',
  })).join('')}</div>`;
  action.innerHTML = `<button class="btn" data-do="confirm" ${sel ? '' : 'disabled'}>${sel === 'skip' ? 'امتنع عن التصويت' : sel ? `${btn}: ${nm(sel)}` : 'اختر لاعب'}</button>`;
  return grid + (skip ? `<button type="button" class="line" style="margin-top:12px;${sel === 'skip' ? 'background:var(--ink);color:var(--bone)' : ''}" data-sel="skip" aria-pressed="${sel === 'skip'}">ما أبي أصوّت على أحد</button>` : '');
}
function night() {
  const { me } = S, t = NIGHT[me.role];
  const sky = `<div class="sky">${SKY.night}</div>`;
  if (!me.alive || me.done) {
    app.innerHTML = `${topbar('الليلة ' + S.round)}${sky}<div class="stage"><h1>${me.alive ? 'المدينة نايمة' : 'أنت خارج اللعبة'}</h1><p class="lead">${!me.alive ? 'تابع بصمت، ولا تلمّح لأحد.' : 'سجلنا اختيارك. انتظر الباقين بهدوء.'}</p>${progress('اختاروا')}</div>${casefile() && `<h3>ملف التحقيق</h3>${casefile()}`}`;
    action.innerHTML = force('تخطَّ اللي ما اختاروا');
    return;
  }
  const grid = choose(t[2]);
  app.innerHTML = `${topbar('الليلة ' + S.round)}${sky}<div class="stage"><h2>${t[0]}</h2><p class="lead">${t[1]}</p></div>${grid}`;
  action.innerHTML += force('تخطَّ اللي ما اختاروا');
}
function day() {
  const n = S.news || {}, v = n.victim && P(n.victim);
  const h = v ? (isMe(v.id) ? 'قتلوك الليلة' : `قُتل ${esc(v.name)}`) : 'ما مات أحد';
  const sub = v ? (v.role ? `دوره كان: ${ROLE[v.role].name}.` : 'دوره يبقى سر.') : n.saved ? 'هجمت المافيا، والدكتور أنقذ الضحية.' : 'مرّت الليلة بهدوء.';
  app.innerHTML = `${topbar('نهار ' + S.round)}<div class="sky">${SKY.day}</div>
    <div class="stage"><h1>${h}</h1><p class="lead">${sub} ${S.me.alive ? 'تناقشوا: مين المافيا؟' : 'أنت خارج اللعبة، تابع بصمت.'}</p>${deadline ? '<p class="clock" id="clock"></p>' : ''}</div>${board()}`;
  action.innerHTML = S.me.host ? `<button class="btn" data-act="next">ابدأ التصويت</button>` : '';
}
function vote() {
  const { me } = S;
  if (!me.alive || me.done) {
    app.innerHTML = `${topbar('التصويت')}<div class="stage"><h1>${me.alive ? 'صوتك وصل' : 'المدينة تصوّت'}</h1><p class="lead">التصويت سري، والنتيجة تطلع للكل مع بعض. ننتظر: ${missing()}</p>${progress('صوّتوا')}</div>${board()}`;
    action.innerHTML = force('أنهِ التصويت الآن');
    return;
  }
  const grid = choose('صوّت ضد', true);
  app.innerHTML = `${topbar('التصويت')}<div class="stage"><h1>مين يطلع؟</h1><p class="lead">التصويت سري، ومحد يدري مين صوّت على مين. إذا تعادلت الأصوات ما يطلع أحد.</p></div>${grid}`;
  action.innerHTML += force('أنهِ التصويت الآن');
}
function tally() {
  const rows = Object.entries(S.news?.tally || {}).sort((a, b) => b[1] - a[1]);
  return rows.length ? `<ul class="who">${rows.map(([to, n]) => `<li class="tl"><span>${to === 'skip' ? 'امتناع' : nm(to)}</span><b class="big">${n}</b></li>`).join('')}</ul>` : '<p class="note">ما صوّت أحد.</p>';
}
function verdict() {
  const o = S.news?.out && P(S.news.out);
  app.innerHTML = `${topbar('نتيجة التصويت')}<div class="stage">${o ? (o.role ? ART[o.role] : HAT) : ''}<h1>${o ? (isMe(o.id) ? 'طردوك' : `طلع ${esc(o.name)}`) : 'ما طلع أحد'}</h1>
    <p class="lead">${o ? (o.role ? (o.role === 'mafia' ? 'كان من المافيا. أحسنتم!' : `ما كان مافيا، كان ${ROLE[o.role].name}.`) : 'دوره يبقى سر.') : S.news?.tie ? 'تعادلت الأصوات.' : 'الأغلبية امتنعت.'}</p></div>${tally()}${board()}`;
  action.innerHTML = S.me.host ? '<button class="btn" data-act="next">ابدأ الليلة الجاية</button>' : '<p class="note">ننتظر الهوست يبدأ الليلة</p>';
}
function end() {
  const w = S.winner, r = S.me.role;
  const won = w === 'joker' ? r === 'joker' : w === 'mafia' ? r === 'mafia' : r !== 'mafia' && (r !== 'joker' || S.me.turned);
  const [pic, head, sub] = { mafia: [ART.mafia, 'فازت المافيا', ''], city: [ART.detective, 'فازت المدينة', ''], joker: [ART.joker, 'فاز الجوكر', 'صوّتوا عليه، وهذا اللي يبيه.'] }[w] || [HAT, 'انتهت الجولة', 'أنهاها الهوست قبل ما يفوز أحد.'];
  const line = e => ({
    killed: () => `الليلة ${e.round}: قتلت المافيا ${nm(e.id)}`, saved: () => `الليلة ${e.round}: أنقذ الدكتور ${nm(e.id)}`,
    quiet: () => `الليلة ${e.round}: ما مات أحد`, voted: () => `نهار ${e.round}: طردت المدينة ${nm(e.id)}`,
    spared: () => `نهار ${e.round}: ما طلع أحد`, left: () => `غادر ${nm(e.id)}`,
  }[e.kind]());
  app.innerHTML = `${topbar(!w ? 'نهاية الجولة' : won ? 'مبروك، فزت' : 'خسرت هالمرة')}<div class="stage">${pic}<h1>${head}</h1>${sub && `<p class="lead">${sub}</p>`}</div>
    <ul class="grid">${[...S.players].sort((a, b) => (b.role === 'mafia') - (a.role === 'mafia')).map(p => tile(p, { small: ROLE[p.role].name })).join('')}</ul>
    ${w === 'joker' ? `<section class="sec"><h3>الأصوات</h3>${tally()}</section>` : ''}<section class="sec"><h3>وش صار؟</h3><ul class="who">${S.log.map(e => `<li>${line(e)}</li>`).join('')}</ul></section>`;
  action.innerHTML = S.me.host ? '<button class="btn" data-act="again">جولة جديدة</button>' : '<p class="note">ننتظر الهوست يبدأ جولة جديدة</p>';
}
function render() {
  const f = S.phase;
  setScene(f === 'end' ? (S.winner || 'home') : f);
  const y = app.scrollTop;
  ({ lobby, roles, night, day, vote, verdict, end })[f]();
  app.scrollTop = y;
  peek.hidden = f === 'lobby' || f === 'end';
  showResult();
  if (peek.hidden) hideCard(); else if (!secret.hidden) secret.innerHTML = cardHtml();
  tick();
}
function tick() {
  if (!S) return;
  const c = $('#clock');
  if (c) {
    const s = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
    c.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    c.classList.toggle('low', s <= 15);
  }
  const f = $('#force');
  if (f && f.hidden && Date.now() - phaseStart >= 20000) f.hidden = false;
}
setInterval(tick, 500);

// ---------- البطاقة السرية: تظهر فقط طول ما الإصبع عليها ----------
function cardHtml() {
  const { me } = S, r = ROLE[me.role];
  const mates = me.role === 'mafia' ? S.players.filter(p => p.role === 'mafia' && !isMe(p.id)).map(p => esc(p.name)) : [];
  const notes = casefile();
  return `<div class="card">${ART[me.role]}<h2>${r.name}</h2><p>${me.turned ? 'قتلتك المافيا، فصرت مع المواطنين.' : r.win}</p>${mates.length ? `<p class="priv">معك: ${mates.join('، ')}</p>` : ''}${notes ? `<div class="priv">ملف التحقيق${notes}</div>` : ''}</div>`;
}
// نتيجة المحقق: تبقى على الشاشة لين يضغط "فهمت"، حتى لو طلع النهار
const ackKey = () => { const n = S.me.notes.at(-1); return n ? `${S.code}-${n.round}-${n.id}` : ''; };
function showResult() {
  const n = S?.me.role === 'detective' && S.phase !== 'end' && S.me.notes.at(-1);
  if (!n || store.get('mafia-ack') === ackKey()) { result.hidden = true; result.innerHTML = ''; return; }
  if (!result.hidden && result.dataset.k === ackKey()) return;
  result.dataset.k = ackKey();
  result.className = n.mafia ? 'bad' : 'ok';
  result.innerHTML = `<div class="card"><p>نتيجة تحقيقك في الليلة ${n.round}</p><span class="av" style="--c:${colorOf(n.id)}">${esc([...P(n.id).name][0])}</span><h3>${nm(n.id)}</h3><p class="stamp">${n.mafia ? 'مافيا' : 'مو مافيا'}</p><p>${n.mafia ? 'أقنع الباقين يصوّتون عليه، بس انتبه لا تنكشف.' : S.settings.joker ? 'ممكن يكون مواطن أو الدكتور أو الجوكر.' : 'ممكن يكون مواطن أو الدكتور.'}</p><button type="button" class="btn" data-do="ack">فهمت</button></div>`;
  result.hidden = false;
  result.querySelector('button').focus({ preventScroll: true });
}
function showCard() { if (!S?.me.role) return; secret.innerHTML = cardHtml(); secret.hidden = false; }
function hideCard() {
  if (secret.hidden) return;
  secret.hidden = true; secret.innerHTML = '';
  if (S?.phase === 'roles' && !seenCard) { seenCard = true; render(); }
}
peek.addEventListener('pointerdown', e => { e.preventDefault(); showCard(); });
for (const t of ['pointerup', 'pointercancel', 'blur']) addEventListener(t, hideCard);
peek.addEventListener('contextmenu', e => e.preventDefault());
peek.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); showCard(); } });
peek.addEventListener('keyup', hideCard);

// ---------- الأزرار ----------
let busy = false, armT;
async function once(fn) { if (busy) return; busy = true; try { await fn(); } finally { busy = false; } }
document.addEventListener('submit', e => { e.preventDefault(); if (e.submitter?.dataset.go) enter(e.submitter.dataset.go); });
document.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b || b.disabled) return;
  const d = b.dataset;
  if (d.go && b.type === 'button') return enter(d.go);
  if (!S) return;
  if (d.sel) { sel = d.sel; return render(); }
  if (d.sure) {
    clearTimeout(armT);
    if (armed !== d.sure) { armed = d.sure; armT = setTimeout(() => { armed = null; if (S) render(); }, 3500); return render(); }
    armed = null;
    const [k, id] = d.sure.split(':');
    return once(async () => { if (await act(k, { target: id }) && k === 'leave') quit(); });
  }
  if (d.act) return once(() => act(d.act));
  if (d.do === 'confirm') return once(() => act('pick', { target: sel }));
  if (d.flip) return once(() => act('settings', { settings: { [d.flip]: !S.settings[d.flip] } }));
  if (d.do === 'ack') { store.set('mafia-ack', ackKey()); return showResult(); }
  if (d.do === 'copy') return copy(inviteUrl());
  if (d.step) {
    const [k, n] = d.step.split(',');
    const list = k === 'minutes' ? MINUTES : [0, ...Array.from({ length: S.maxMafia }, (_, i) => i + 1)];
    const at = Math.max(0, list.indexOf(S.settings[k]));
    return once(() => act('settings', { settings: { [k]: list[(at + Number(n) + list.length) % list.length] } }));
  }
});
async function copy(text) {
  try { await navigator.clipboard.writeText(text); }
  catch { // المتصفح يمنع الحافظة على روابط http العادية
    const t = document.createElement('textarea'); t.value = text; document.body.append(t); t.select();
    const ok = document.execCommand('copy'); t.remove();
    if (!ok) return toast(text);
  }
  toast('انتسخ الرابط، أرسله لأصحابك');
}

if (session) loop(); else home();
