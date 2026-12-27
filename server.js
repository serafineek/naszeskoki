// Serwer gry Nasze Skoki. Uruchomienie: node server.js, potem http://localhost:3000
const http = require('http'), fs = require('fs'), path = require('path'), zlib = require('zlib'), crypto = require('crypto');
const { WebSocketServer } = require('ws'), { dir } = require('./gra'), { Room } = require('./room'), { Records } = require('./records');
const PORT = +process.env.PORT || 3000, TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };

// wszystkie pliki gry wczytane raz do pamięci: serwer wydaje tylko to, co jest na tej liście
const files = new Map();
(function scan(d, base) { for (const f of fs.readdirSync(d, { withFileTypes: true })) { if (f.name[0] === '.') continue; const p = path.join(d, f.name); if (f.isDirectory()) scan(p, base + f.name + '/'); else if (TYPE[path.extname(f.name)]) { let b = fs.readFileSync(p); if (base + f.name === '/index.html') b = Buffer.from(b.toString().replace('<script src="data.js">', '<script>window.ONLINE = 1</script>\n<script src="data.js">')); const type = TYPE[path.extname(f.name)]; files.set(base + f.name, { b, type, z: /jpeg|png/.test(type) ? null : zlib.gzipSync(b, { level: 8 }), tag: '"' + crypto.createHash('sha1').update(b).digest('hex').slice(0, 16) + '"' }); } } })(dir, '/');

const rooms = new Map(), records = new Records();
const json = (a, v, c = 200) => { const b = Buffer.from(JSON.stringify(v)); a.writeHead(c, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'content-length': b.length }); a.end(b); };
function api(q, a, u) { // rekordy: lista, powtórka jednego skoku i nowa próba
  const ip = String(q.headers['x-forwarded-for'] || q.socket.remoteAddress).split(',')[0].trim(); if (records.busyIp(ip)) return json(a, { err: 'Za szybko, odczekaj chwilę.' }, 429);
  if (!records.ok) return json(a, { err: 'Rekordy się wczytują, spróbuj za chwilę.' }, 503);
  if (u === '/rekordy/skok' && q.method === 'GET') { const p = new URL(q.url, 'http://x').searchParams; return json(a, records.jump(p.get('h'), p.get('p'))); }
  if (u !== '/rekordy') return json(a, { err: 'Nie ma takiej strony.' }, 404); if (q.method === 'GET') return json(a, records.list(q.headers['x-gracz']));
  if (q.method !== 'POST' || !/^application\/json/.test(q.headers['content-type'] || '')) return json(a, { err: 'Zły format.' }, 400);
  let n = 0; const L = []; q.on('data', d => { n += d.length; if (n > 96 * 1024) { json(a, { err: 'Za duży zapis skoku.' }, 413); q.destroy(); } else L.push(d); });
  q.on('end', () => { if (a.writableEnded) return; let m; try { m = JSON.parse(Buffer.concat(L)); } catch (e) { return json(a, { err: 'Zły format.' }, 400); } try { const v = records.tryJump(m); json(a, v, v.err ? 400 : 200); } catch (e) { console.error('Błąd rekordu', e); json(a, { err: 'Coś poszło nie tak.' }, 500); } });
}
const srv = http.createServer((q, a) => {
  const u = q.url.split('?')[0]; if (u === '/zdrowie') { a.writeHead(200, { 'content-type': 'text/plain' }); return a.end(`ok ${rooms.size}, rekordy: ${records.ok ? records.store.kind : 'brak połączenia z bazą'}`); }
  if (u === '/rekordy' || u.startsWith('/rekordy/')) return api(q, a, u);
  const f = (q.method === 'GET' || q.method === 'HEAD') && files.get(u === '/' ? '/index.html' : u); if (!f) { a.writeHead(404); return a.end(); }
  const h = { 'content-type': f.type, etag: f.tag, 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff' }; if (q.headers['if-none-match'] === f.tag) { a.writeHead(304, h); return a.end(); }
  const z = f.z && /\bgzip\b/.test(q.headers['accept-encoding'] || ''); if (z) { h['content-encoding'] = 'gzip'; h.vary = 'accept-encoding'; } const b = z ? f.z : f.b; h['content-length'] = b.length; a.writeHead(200, h); a.end(q.method === 'HEAD' ? undefined : b);
});

const wss = new WebSocketServer({ server: srv, path: '/online', maxPayload: 96 * 1024 });
const err = (ws, m) => ws.readyState === 1 && ws.send(JSON.stringify({ t: 'err', m }));
wss.on('connection', ws => {
  ws.ok = true; ws.n = 0; ws.t0 = Date.now(); ws.on('pong', () => { ws.ok = true; }); ws.on('error', () => { });
  ws.on('message', raw => {
    const now = Date.now(); if (now - ws.t0 > 5000) { ws.t0 = now; ws.n = 0; } if (++ws.n > 60) return ws.close(4008); // zalew wiadomości
    let m; try { m = JSON.parse(raw); } catch (e) { return; } if (!m || typeof m !== 'object') return;
    try {
      if (m.t === 'hi' && !ws.room) {
        let r; if (m.code) { r = rooms.get(String(m.code).toUpperCase().trim()); if (!r) return err(ws, 'Nie ma takiego pokoju. Sprawdź kod.'); }
        else if (m.quick) r = [...rooms.values()].filter(r => r.pub && r.live.length && r.live.length < 12).sort((a, b) => b.live.length - a.live.length)[0];
        if (!r) { if (rooms.size >= 300) return err(ws, 'Serwer jest pełny, spróbuj za chwilę.'); do r = new Room(m.quick || m.pub, x => rooms.delete(x.code), records); while (rooms.has(r.code)); rooms.set(r.code, r); }
        if (!r.join(ws, m)) return err(ws, 'Ten pokój jest pełny.'); ws.room = r; const p = ws.me; if (p.ws === ws) r.push();
      } else if (m.t === 'bye' && ws.room) { const r = ws.room; ws.room = null; r.drop(ws.me, true); }
      else if (ws.room && ws.me) ws.room.msg(ws.me, m);
    } catch (e) { console.error('Błąd wiadomości', m.t, e); }
  });
  ws.on('close', () => { const r = ws.room; ws.room = null; if (r && ws.me && ws.me.ws === ws) r.drop(ws.me); });
});
setInterval(() => wss.clients.forEach(ws => { if (!ws.ok) return ws.terminate(); ws.ok = false; ws.ping(); }), 25000).unref();
srv.on('error', e => { console.error(e.code === 'EADDRINUSE' ? `Port ${PORT} jest zajęty. Zamknij drugie okno serwera albo ustaw inny PORT.` : e); process.exit(1); });
srv.listen(PORT, () => console.log(`Nasze Skoki działają: http://localhost:${PORT}`));
