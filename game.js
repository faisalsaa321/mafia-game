// منطق اللعبة كامل هنا، بدون أي شيء يخص الشبكة.
const { randomInt, randomBytes } = require('crypto');

const MIN = 4, MAX = 20;
const pickRandom = a => a[randomInt(a.length)];
const shuffle = a => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const autoMafia = n => (n < 7 ? 1 : n < 11 ? 2 : n < 15 ? 3 : 4);
// لازم يبقى محقق ودكتور ومواطن واحد على الأقل، والمافيا أقل من النصف
const maxMafia = (n, joker) => Math.max(1, Math.min(5, Math.floor((n - 1) / 2), n - (joker ? 4 : 3)));

class GameError extends Error {}
const need = (ok, msg) => { if (!ok) throw new GameError(msg); };

class Room {
  constructor(code, onChange = () => {}) {
    this.code = code;
    this.onChange = onChange;
    this.v = 1;
    this.players = [];
    this.settings = { mafia: 0, minutes: 3, reveal: true, joker: false }; // mafia: 0 = تلقائي
    this.touched = Date.now();
    this.reset();
  }

  reset() {
    clearTimeout(this.timer);
    this.players = this.players.filter(p => !p.left);
    for (const p of this.players) Object.assign(p, { role: null, alive: true, turned: false, done: false, pick: null, notes: [] });
    Object.assign(this, { phase: 'lobby', round: 0, endsAt: 0, news: null, winner: null, lastSaved: null, log: [] });
  }

  changed() { this.v++; this.touched = Date.now(); this.onChange(this); }

  get alive() { return this.players.filter(p => p.alive); }
  get host() { return this.players.find(p => p.host); }
  byId(id) { return this.players.find(p => p.id === id); }

  join(rawName) {
    const name = String(rawName || '').replace(/[\p{C}\s]+/gu, ' ').trim().slice(0, 16);
    need(name, 'اكتب اسمك أول');
    need(this.phase === 'lobby', 'اللعبة بدأت، انتظر الجولة الجاية');
    need(this.players.length < MAX, 'الغرفة ممتلئة');
    need(!this.players.some(p => p.name === name), 'الاسم مأخوذ، اختر اسم ثاني');
    const p = {
      id: randomBytes(4).toString('hex'), token: randomBytes(16).toString('hex'),
      name, host: !this.players.length, online: true, left: false,
      role: null, alive: true, turned: false, done: false, pick: null, notes: [],
    };
    this.players.push(p);
    this.changed();
    return p;
  }

  passHost() {
    const next = this.players.find(p => !p.left && !p.host && p.online);
    if (!next) return false;
    for (const p of this.players) p.host = false;
    next.host = true;
    return true;
  }

  remove(p) {
    if (this.phase === 'lobby' || this.phase === 'end') {
      if (p.host) this.passHost();
      if (this.phase === 'lobby') this.players = this.players.filter(x => x !== p);
      else p.left = true;
      return this.changed();
    }
    if (p.host) this.passHost();
    const wasAlive = p.alive;
    Object.assign(p, { left: true, alive: false, online: false });
    if (wasAlive) this.log.push({ round: this.round, kind: 'left', id: p.id });
    if (!this.checkWin()) this.advanceIfReady();
    this.changed();
  }

  get min() { return this.settings.joker ? MIN + 1 : MIN; }

  // ---- الانتقال بين المراحل ----
  setPhase(phase) {
    clearTimeout(this.timer);
    this.phase = phase;
    this.phaseAt = Date.now();
    this.endsAt = 0;
    for (const p of this.players) { p.done = false; p.pick = null; }
  }

  start() {
    const n = this.players.length, { joker } = this.settings;
    need(n >= this.min, `تحتاجون ${this.min} لاعبين على الأقل`);
    const mafia = Math.min(this.settings.mafia || autoMafia(n), maxMafia(n, joker));
    const roles = shuffle([
      ...Array(mafia).fill('mafia'), 'detective', 'doctor', ...(joker ? ['joker'] : []),
      ...Array(n - mafia - 2 - (joker ? 1 : 0)).fill('citizen'),
    ]);
    this.players.forEach((p, i) => { p.role = roles[i]; p.alive = true; p.turned = false; p.notes = []; });
    this.log = [];
    this.lastSaved = null;
    this.round = 0;
    this.setPhase('roles');
  }

  startNight() {
    this.setPhase('night');
    this.round++;
    this.news = null;
  }

  targets(p) {
    if (!p.alive) return [];
    const a = this.alive;
    if (this.phase === 'vote') return a.filter(x => x !== p);
    if (this.phase !== 'night') return [];
    if (p.role === 'mafia') return a.filter(x => x.role !== 'mafia');
    if (p.role === 'doctor') return a.filter(x => x.id !== this.lastSaved);
    return a.filter(x => x !== p);
  }

  static top(ids) {
    const c = {};
    for (const id of ids) c[id] = (c[id] || 0) + 1;
    const max = Math.max(0, ...Object.values(c));
    return Object.keys(c).filter(id => c[id] === max);
  }

  endNight() {
    const a = this.alive;
    const kills = Room.top(a.filter(p => p.role === 'mafia' && p.pick).map(p => p.pick));
    const victimId = kills.length ? pickRandom(kills) : null;
    const saved = a.find(p => p.role === 'doctor')?.pick || null;
    this.lastSaved = saved;
    const wasSaved = !!victimId && victimId === saved;
    const victim = victimId && !wasSaved ? this.byId(victimId) : null;
    if (victim) {
      victim.alive = false;
      if (victim.role === 'joker') victim.turned = true; // الجوكر المقتول ينحسب مواطن
    }
    this.news = { victim: victim?.id || null, saved: wasSaved };
    this.log.push({ round: this.round, kind: victim ? 'killed' : wasSaved ? 'saved' : 'quiet', id: victimId });
    if (this.checkWin()) return;
    const { minutes } = this.settings;
    this.setPhase('day');
    if (minutes) {
      this.endsAt = Date.now() + minutes * 60000;
      this.timer = setTimeout(() => { this.setPhase('vote'); this.changed(); }, minutes * 60000);
      this.timer.unref?.();
    }
  }

  endVote() {
    // التصويت سري: نحتفظ بعدد الأصوات فقط، ولا يخرج من صوّت على من
    const picks = this.alive.map(p => p.pick).filter(Boolean);
    const tally = {};
    for (const id of picks) tally[id] = (tally[id] || 0) + 1;
    const top = Room.top(picks);
    const out = top.length === 1 && top[0] !== 'skip' ? this.byId(top[0]) : null;
    if (out) out.alive = false;
    this.news = { out: out?.id || null, tie: top.length > 1, tally };
    this.log.push({ round: this.round, kind: out ? 'voted' : 'spared', id: out?.id || null });
    if (out?.role === 'joker') return this.finish('joker');
    if (this.checkWin()) return;
    this.setPhase('verdict');
  }

  checkWin() {
    if (['lobby', 'end'].includes(this.phase)) return false;
    const bad = this.alive.filter(p => p.role === 'mafia').length;
    const good = this.alive.length - bad;
    if (bad && bad < good) return false;
    this.finish(bad ? 'mafia' : 'city');
    return true;
  }

  finish(winner) {
    this.winner = winner; // null = أنهاها الهوست
    this.setPhase('end');
  }

  advanceIfReady() {
    const waiting = this.alive.some(p => !p.done);
    if (waiting) return;
    if (this.phase === 'roles') this.startNight();
    else if (this.phase === 'night') this.endNight();
    else if (this.phase === 'vote') this.endVote();
  }

  // ---- أوامر اللاعبين ----
  act(p, { type, target, settings }) {
    const hostOnly = () => need(p.host, 'هذا الزر للهوست فقط');
    const inPhase = (...x) => need(x.includes(this.phase), 'المرحلة تغيّرت');
    switch (type) {
      case 'settings': {
        hostOnly(); inPhase('lobby');
        const s = settings || {};
        if ([0, 1, 2, 3, 4, 5].includes(s.mafia)) this.settings.mafia = s.mafia;
        if ([0, 1, 2, 3, 5, 8].includes(s.minutes)) this.settings.minutes = s.minutes;
        if (typeof s.reveal === 'boolean') this.settings.reveal = s.reveal;
        if (typeof s.joker === 'boolean') this.settings.joker = s.joker;
        break;
      }
      case 'start': hostOnly(); inPhase('lobby'); this.start(); break;
      case 'ready':
        inPhase('roles'); need(p.alive, 'أنت خارج اللعبة');
        p.done = true; this.advanceIfReady(); break;
      case 'pick': {
        inPhase('night', 'vote');
        need(p.alive, 'أنت خارج اللعبة');
        need(!p.done, 'اختيارك مسجّل');
        const ok = (this.phase === 'vote' && target === 'skip') || this.targets(p).some(x => x.id === target);
        need(ok, 'اختيار غير متاح');
        p.pick = target; p.done = true;
        if (this.phase === 'night' && p.role === 'detective')
          p.notes.push({ round: this.round, id: target, mafia: this.byId(target).role === 'mafia' });
        this.advanceIfReady();
        break;
      }
      case 'next': // الهوست ينقل المرحلة، أو يتخطى اللي ما اختاروا
        hostOnly(); inPhase('roles', 'night', 'day', 'vote', 'verdict');
        ({ roles: () => this.startNight(), night: () => this.endNight(), day: () => this.setPhase('vote'),
           vote: () => this.endVote(), verdict: () => this.startNight() })[this.phase]();
        break;
      case 'finish': hostOnly(); inPhase('roles', 'night', 'day', 'vote', 'verdict'); this.finish(null); break;
      case 'again': hostOnly(); inPhase('end'); this.reset(); break;
      case 'kick': {
        hostOnly();
        const t = this.byId(target);
        need(t && t !== p && !t.left, 'اللاعب غير موجود');
        return this.remove(t);
      }
      case 'leave': return this.remove(p);
      default: need(false, 'أمر غير معروف');
    }
    this.changed();
  }

  // ---- ما يراه لاعب واحد. لا يخرج من هنا دور لاعب آخر إلا إذا كان مسموحًا ----
  view(me) {
    const end = this.phase === 'end';
    const mafiaMe = me.role === 'mafia';
    const n = this.players.length;
    return {
      v: this.v, code: this.code, phase: this.phase, round: this.round,
      left: this.endsAt ? Math.max(0, this.endsAt - Date.now()) : null,
      age: Date.now() - (this.phaseAt || 0),
      settings: this.settings, auto: autoMafia(n), maxMafia: maxMafia(n, this.settings.joker), min: this.min,
      news: this.news, winner: this.winner,
      log: end ? this.log : null,
      me: {
        id: me.id, name: me.name, host: me.host, alive: me.alive, role: me.role, turned: me.turned,
        done: me.done, pick: me.pick, notes: me.notes,
        targets: this.targets(me).map(x => x.id),
        blocked: this.phase === 'night' && me.role === 'doctor' ? this.lastSaved : null,
      },
      players: this.players.map(p => ({
        id: p.id, name: p.name, host: p.host, alive: p.alive, online: p.online, left: p.left, done: p.done,
        role: end || p === me || (mafiaMe && p.role === 'mafia') || (!p.alive && this.settings.reveal && !p.left)
          ? (p.turned && !end && p !== me ? 'citizen' : p.role) : null,
        matePick: this.phase === 'night' && mafiaMe && p.role === 'mafia' && p !== me ? p.pick : null,
      })),
    };
  }
}

module.exports = { Room, GameError, autoMafia, maxMafia, MIN, MAX };
