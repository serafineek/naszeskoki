// Serwer gry Nasze Skoki. Uruchomienie: node server.js, potem http://localhost:3000
const http = require('http'), fs = require('fs'), path = require('path'), zlib = require('zlib'), crypto = require('crypto');
const { WebSocketServer } = require('ws'), { dir } = require('./gra'), { Room } = require('./room');
const PORT = +process.env.PORT || 3000, TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.jpg': 'image/jpeg' };

// wszystkie pliki gry wczytane raz do pamięci: serwer wydaje tylko to, co jest na tej liście
const files = new Map();
(function scan(d, base) { for (const f of fs.readdirSync(d, { withFileTypes: true })) { if (f.name[0] === '.') continue; const p = path.join(d, f.name); if (f.isDirectory()) scan(p, base + f.name + '/'); else if (TYPE[path.extname(f.name)]) { let b = fs.readFileSync(p); if (base + f.name === '/index.html') b = Buffer.from(b.toString().replace('<script src="ui.js">', '<script>window.ONLINE = 1</script>\n<script src="ui.js">')); const type = TYPE[path.extname(f.name)]; files.set(base + f.name, { b, type, z: /jpeg/.test(type) ? null : zlib.gzipSync(b, { level: 8 }), tag: '"' + crypto.createHash('sha1').update(b).digest('hex').slice(0, 16) + '"' }); } } })(dir, '/');

const rooms = new Map();
const srv = http.createServer((q, a) => {
  const u = q.url.split('?')[0]; if (u === '/zdrowie') { a.writeHead(200, { 'content-type': 'text/plain' }); return a.end('ok ' + rooms.size); }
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
        if (!r) { if (rooms.size >= 300) return err(ws, 'Serwer jest pełny, spróbuj za chwilę.'); do r = new Room(m.quick || m.pub, x => rooms.delete(x.code)); while (rooms.has(r.code)); rooms.set(r.code, r); }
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
