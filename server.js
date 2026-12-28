// سيرفر بدون أي مكتبات: node server.js
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { randomInt } = require('crypto');
const { Room, GameError } = require('./game');

const PORT = Number(process.env.PORT) || 3000;
const HOLD = 20000;          // مدة انتظار الطلب المفتوح
const ROOM_TTL = 3 * 3600e3; // تُحذف الغرفة بعد 3 ساعات خمول
const MAX_ROOMS = 2000;

const rooms = new Map();
const waiters = new Map(); // كود الغرفة -> طلبات تنتظر أي تغيير

const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2' };
const files = new Map(fs.readdirSync(path.join(__dirname, 'public')).map(f => ['/' + f, path.join(__dirname, 'public', f)]));
files.set('/', path.join(__dirname, 'public', 'index.html'));

function lanAddress() {
  const all = Object.values(os.networkInterfaces()).flat().filter(i => i.family === 'IPv4' && !i.internal).map(i => i.address);
  return all.find(a => a.startsWith('192.168.')) || all.find(a => a.startsWith('10.')) || all[0] || null;
}

function send(res, status, body) {
  if (res.writableEnded || res.destroyed) return;
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}

function flush(room) {
  const set = waiters.get(room.code);
  if (!set) return;
  waiters.delete(room.code);
  for (const w of set) w();
}

function newRoom() {
  if (rooms.size >= MAX_ROOMS) throw new GameError('السيرفر مزدحم، حاول بعد شوي');
  let code;
  do code = String(randomInt(1000, 10000)); while (rooms.has(code));
  const room = new Room(code, flush);
  rooms.set(code, room);
  return room;
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let s = '';
    req.setEncoding('utf8');
    req.on('data', d => { s += d; if (s.length > 4096) { reject(new GameError('الطلب كبير')); req.destroy(); } });
    req.on('end', () => {
      try { const o = JSON.parse(s || '{}'); resolve(o && typeof o === 'object' ? o : {}); }
      catch { reject(new GameError('طلب غير صالح')); }
    });
    req.on('error', reject);
  });
}

function auth(b) {
  const room = rooms.get(String(b.code));
  const p = room?.players.find(x => x.token === b.token && !x.left);
  return p ? { room, p } : null;
}

async function api(name, b, req, res) {
  if (name === 'create' || name === 'join') {
    const room = name === 'create' ? newRoom() : rooms.get(String(b.code));
    if (!room) return send(res, 404, { error: 'ما لقينا غرفة بهذا الرمز' });
    try {
      const p = room.join(b.name);
      p.seen = Date.now();
      return send(res, 200, { code: room.code, token: p.token });
    } catch (e) {
      if (!room.players.length) rooms.delete(room.code);
      throw e;
    }
  }

  const who = auth(b);
  if (!who) return send(res, 410, { error: 'الغرفة انتهت أو خرجت منها' });
  const { room, p } = who;
  p.seen = Date.now();
  if (!p.online) { p.online = true; room.changed(); }

  if (name === 'act') {
    room.act(p, b);
    if (room.players.every(x => x.left)) rooms.delete(room.code);
    return send(res, 200, { ok: true });
  }

  if (name === 'poll') {
    const reply = () => {
      p.seen = Date.now();
      if (p.left || !room.players.includes(p)) return send(res, 410, { error: 'خرجت من الغرفة' });
      send(res, 200, { ...room.view(p), lan: lanAddress() && `http://${lanAddress()}:${PORT}` });
    };
    if (b.v !== room.v) return reply();
    const set = waiters.get(room.code) || new Set();
    waiters.set(room.code, set);
    p.open = (p.open || 0) + 1;
    let finished = false;
    const finish = answer => {
      if (finished) return;
      finished = true;
      clearTimeout(t);
      set.delete(wake);
      p.open--;
      p.seen = Date.now();
      if (answer) reply();
    };
    const wake = () => finish(true);
    const t = setTimeout(wake, HOLD);
    set.add(wake);
    res.on('close', () => finish(false));
    return;
  }
  send(res, 404, { error: 'غير موجود' });
}

const server = http.createServer(async (req, res) => {
  const { pathname } = new URL(req.url, 'http://x');
  if (pathname.startsWith('/api/')) {
    if (req.method !== 'POST') return send(res, 405, { error: 'POST فقط' });
    try { await api(pathname.slice(5), await readBody(req), req, res); }
    catch (e) {
      if (e instanceof GameError) return send(res, 400, { error: e.message });
      console.error(e);
      send(res, 500, { error: 'صار خطأ في السيرفر' });
    }
    return;
  }
  const file = files.get(pathname);
  if (!file) { res.writeHead(404); return res.end('404'); }
  res.writeHead(200, {
    'Content-Type': types[path.extname(file)] || 'application/octet-stream',
    'Cache-Control': file.endsWith('.woff2') ? 'public, max-age=604800' : 'no-cache',
    'X-Content-Type-Options': 'nosniff',
  });
  fs.createReadStream(file).pipe(res);
});

// متابعة الاتصال: من يغيب يظهر "غير متصل"، ولو غاب الهوست 45 ثانية تنتقل الصلاحية لغيره
setInterval(() => {
  const now = Date.now();
  for (const [code, room] of rooms) {
    if (now - room.touched > ROOM_TTL) { clearTimeout(room.timer); rooms.delete(code); flush(room); continue; }
    let dirty = false;
    for (const p of room.players) {
      if (p.left) continue;
      const away = p.open > 0 ? 0 : now - (p.seen || 0);
      const online = away < 8000;
      if (online !== p.online) { p.online = online; dirty = true; }
      if (p.host && away > 45000 && room.passHost()) dirty = true;
    }
    if (dirty) { const t = room.touched; room.changed(); room.touched = t; }
  }
}, 3000).unref();

server.listen(PORT, '0.0.0.0', () => {
  const lan = lanAddress();
  console.log('\n  لعبة مافيا شغالة\n');
  console.log(`  على هذا الجهاز:      http://localhost:${PORT}`);
  if (lan) console.log(`  من الجوالات (نفس الواي فاي): http://${lan}:${PORT}\n`);
});
