// Uruchamia serwer gry i darmowy tunel Cloudflare, który daje link dla znajomych.
// Windows: start.bat. Mac i Linux: node start.js. Bez tunelu: node start.js lokalnie
const { spawn, exec } = require('child_process'), fs = require('fs'), path = require('path'), net = require('net');
const DIR = path.join(__dirname, 'narzedzia'), BASE = 'https://github.com/cloudflare/cloudflared/releases/latest/download/', win = process.platform === 'win32';
const say = (...l) => console.log(['', ...l, ''].map(x => '  ' + x).join('\n'));
const free = p => new Promise(r => { const s = net.createServer(); s.once('error', () => r(false)); s.listen(p, () => s.close(() => r(true))); });

async function tunnelFile() {
  const arch = process.arch === 'arm64' ? 'arm64' : 'amd64';
  if (!win && process.platform !== 'linux') return 'cloudflared'; // Mac: brew install cloudflared
  const name = win ? 'cloudflared-windows-amd64.exe' : 'cloudflared-linux-' + arch, f = path.join(DIR, win ? 'cloudflared.exe' : 'cloudflared');
  if (fs.existsSync(f)) return f;
  say('Pierwsze uruchomienie: pobieram program do tunelu (około 60 MB)…');
  const a = await fetch(BASE + name); if (!a.ok) throw Error('pobieranie: ' + a.status);
  fs.mkdirSync(DIR, { recursive: true }); fs.writeFileSync(f + '.czesc', Buffer.from(await a.arrayBuffer()), { mode: 0o755 }); fs.renameSync(f + '.czesc', f); return f;
}
(async () => {
  let port = +process.env.PORT || 3000; while (!(await free(port))) port++;
  process.env.PORT = port; require('./server');
  const local = `http://localhost:${port}`, open = u => { if (win) exec(`start "" "${u}"`); };
  const alone = why => { say(why, 'Gra działa tylko na tym komputerze: ' + local); };
  if (process.argv[2] === 'lokalnie') return open(local);
  let file; try { file = await tunnelFile(); } catch (e) { alone('Nie udało się pobrać tunelu (' + e.message + ').'); return open(local); }
  const t = spawn(file, ['tunnel', '--no-autoupdate', '--url', local], { stdio: ['ignore', 'pipe', 'pipe'] }); let url = '', log = '';
  const read = d => { log = (log + d).slice(-4000); const m = !url && log.match(/https:\/\/[a-z0-9]+-[a-z0-9-]+\.trycloudflare\.com/); if (m) { url = m[0]; say('GOTOWE. Wyślij znajomym ten link:', '', url, '', 'Potem w grze: Online, Załóż pokój dla znajomych.', 'Link działa, dopóki to okno jest otwarte. Zamknięcie okna kończy grę.'); setTimeout(() => open(url), 4000); } };
  t.stdout.on('data', read); t.stderr.on('data', read);
  t.on('error', () => alone('Nie udało się uruchomić tunelu.')); t.on('exit', c => { if (c) { fs.writeFileSync(path.join(__dirname, 'tunel.log'), log); alone('Tunel się zamknął. Powód jest w pliku tunel.log. Zamknij okno i uruchom jeszcze raz.'); } });
  setTimeout(() => { if (!url) say('Tunel jeszcze się łączy. Jeśli to trwa długo, sprawdź internet albo zaporę.'); }, 30000).unref();
  const end = () => { t.kill(); process.exit(0); }; process.on('SIGINT', end); process.on('SIGTERM', end); process.on('exit', () => t.kill());
})();
