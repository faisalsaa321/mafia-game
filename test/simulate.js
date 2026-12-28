// يلعب مئات الجولات العشوائية ويتأكد من القوانين ومن عدم تسريب الأدوار: npm test
const assert = require('assert');
const { Room, GameError, autoMafia, maxMafia } = require('../game');
const rnd = n => Math.floor(Math.random() * n);
const wins = { mafia: 0, city: 0, joker: 0, stopped: 0 };

function noLeaks(room) {
  for (const me of room.players) for (const p of room.view(me).players) {
    if (p.role === null || p.id === me.id || room.phase === 'end') continue;
    const real = room.byId(p.id);
    assert(!real.alive && room.settings.reveal || me.role === 'mafia' && real.role === 'mafia', 'تسريب دور');
  }
  for (const me of room.players) for (const p of room.view(me).players) // الجوكر المقتول يظهر مواطن
    if (p.role === 'joker') assert(p.id === me.id || room.phase === 'end' || !room.byId(p.id).turned);
  if (room.news?.tally) assert(!('votes' in room.news) && Object.values(room.news.tally).every(Number.isInteger));
  for (const me of room.players) assert(!JSON.stringify(room.view(me)).includes(me.token), 'تسريب رمز الدخول');
}
for (let g = 0; g < 1000; g++) {
  const joker = !!rnd(2), n = (joker ? 5 : 4) + rnd(joker ? 16 : 17), room = new Room('1234');
  for (let i = 0; i < n; i++) room.join('لاعب' + i);
  const host = room.players[0];
  room.act(host, { type: 'settings', settings: { mafia: rnd(6), minutes: 0, reveal: !!rnd(2), joker } });
  room.act(host, { type: 'start' });
  const count = r => room.players.filter(p => p.role === r).length;
  assert.equal(count('detective'), 1); assert.equal(count('doctor'), 1);
  assert(count('mafia') >= 1 && count('mafia') <= maxMafia(n, joker) && count('citizen') >= 1);
  assert.equal(count('joker'), joker ? 1 : 0);
  let steps = 0;
  while (room.phase !== 'end') {
    assert(++steps < 5000, 'اللعبة علقت');
    noLeaks(room);
    if (['day', 'verdict'].includes(room.phase)) { room.act(room.host, { type: 'next' }); continue; }
    const p = room.alive.filter(x => !x.done)[0];
    if (room.phase === 'roles') { room.act(p, { type: 'ready' }); continue; }
    if (rnd(60) === 0) { room.remove(room.alive[rnd(room.alive.length)]); continue; }
    if (rnd(60) === 0) { room.act(room.host, { type: 'next' }); continue; }
    if (rnd(900) === 0) { room.act(room.host, { type: 'finish' }); break; }
    const t = room.targets(p);
    if (room.phase === 'night' && p.role === 'doctor') assert(!t.some(x => x.id === room.lastSaved));
    room.act(p, { type: 'pick', target: room.phase === 'vote' && rnd(5) === 0 ? 'skip' : t[rnd(t.length)].id });
  }
  const bad = room.alive.filter(p => p.role === 'mafia').length;
  const jk = room.players.find(p => p.role === 'joker');
  if (room.winner === 'joker') assert(!jk.alive && !jk.turned && room.log.at(-1).id === jk.id);
  else if (room.winner) assert.equal(room.winner, bad ? 'mafia' : 'city');
  if (room.winner === 'mafia') assert(bad >= room.alive.length - bad);
  wins[room.winner || 'stopped']++;
  noLeaks(room);
  if (room.players.some(p => !p.left)) { room.act(room.host, { type: 'again' }); assert.equal(room.phase, 'lobby'); assert(room.players.every(p => !p.role)); }
}
// قواعد محددة
const r = new Room('1'); ['a', 'b', 'c'].forEach(x => r.join(x));
assert.throws(() => r.act(r.players[0], { type: 'start' }), GameError);
assert.throws(() => r.join('a'), GameError);
const by = {}; r.join('d'); r.start(); r.players.forEach(p => (by[p.role] = p)); r.startNight();
assert.throws(() => r.act(r.players.find(p => !p.host), { type: 'next' }), GameError);
r.act(by.mafia, { type: 'pick', target: by.citizen.id });
r.act(by.doctor, { type: 'pick', target: by.citizen.id });
r.act(by.detective, { type: 'pick', target: by.mafia.id });
r.act(by.citizen, { type: 'pick', target: by.mafia.id });
assert(r.phase === 'day' && r.news.saved && by.citizen.alive && by.detective.notes[0].mafia);
clearTimeout(r.timer);
assert.throws(() => r.act(r.players.find(p => !p.host), { type: 'finish' }), GameError);
const k = new Room('2'); ['a', 'b', 'c', 'd'].forEach(x => k.join(x));
k.act(k.host, { type: 'settings', settings: { joker: true } });
assert.throws(() => k.act(k.host, { type: 'start' }), GameError); // مع الجوكر الحد 5
console.log('نجحت كل الاختبارات. 1000 جولة عشوائية:', wins, '| مافيا تلقائي لـ 4/7/11:', autoMafia(4), autoMafia(7), autoMafia(11));
