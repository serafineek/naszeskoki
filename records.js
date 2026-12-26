// Rekordy online: najlepszy skok każdego gracza na każdej skoczni.
// Zapis w bazie Postgres, gdy jest zmienna DATABASE_URL. Bez niej w pliku zapis/rekordy.json, co wystarcza na własnym komputerze.
const fs = require('fs'), path = require('path'), zlib = require('zlib'), crypto = require('crypto');
const G = require('./gra'), { look, text } = require('./look'), { play, juryGate, build, clamp } = G.SIM, { HILLS, JUMPERS } = G.DATA;
const KEEP = 20, HELP = 1, UP = 5, DOWN = 5, WIND = { mean: .5, gust: 0, cross: 0, prof: [0, 0, 0, 0, 0] };
const zip = v => zlib.gzipSync(JSON.stringify(v), { level: 9 }).toString('base64'), unzip = s => JSON.parse(zlib.gunzipSync(Buffer.from(s, 'base64'), { maxOutputLength: 4e6 }));
const pidOf = sid => crypto.createHash('sha256').update('skoki:' + sid).digest('hex').slice(0, 16);
const over = (a, b) => a.d !== b.d ? b.d - a.d : a.t !== b.t ? b.t - a.t : a.at - b.at; // dalej, potem lepsza nota, potem kto pierwszy

// próba bicia rekordu: na danej skoczni zawsze te same warunki, gracz wybiera tylko belkę
const tries = {}; for (const h of HILLS) { const jury = juryGate(h, WIND, 92, 0), p = build(h); tries[h.id] = { jury, lo: Math.max(1, jury - DOWN), hi: Math.min(p.gates, jury + UP), wind: WIND, help: HELP, seed: 1 }; }
const tryOpt = (h, gate) => { const q = tries[h.id]; return { gate, juryGate: gate, refGate: gate, comp: false, ice: 0, form: 0, seed: q.seed, wind: q.wind }; };

class FileStore {
  constructor(dir) { this.kind = 'plik'; this.file = path.join(dir, 'rekordy.json'); }
  async load() { try { return JSON.parse(fs.readFileSync(this.file, 'utf8')); } catch (e) { if (e.code === 'ENOENT') return []; try { fs.renameSync(this.file, this.file + '.uszkodzony'); } catch (x) { } console.error('Plik z rekordami był uszkodzony, odkładam go i zaczynam od nowa.'); return []; } }
  async save(row, gone, all) { fs.mkdirSync(path.dirname(this.file), { recursive: true }); fs.writeFileSync(this.file + '.nowy', JSON.stringify(all())); fs.renameSync(this.file + '.nowy', this.file); }
}
class PgStore {
  constructor(url) { this.kind = 'baza'; const { Pool } = require('pg'); this.db = new Pool({ connectionString: url.replace(/([?&]sslmode=)(require|prefer|verify-ca)\b/, '$1verify-full'), max: 2, idleTimeoutMillis: 10000, connectionTimeoutMillis: 15000, query_timeout: 20000 }); this.db.on('error', () => { }); } // uśpiona baza zrywa bezczynne połączenia
  async load() {
    await this.db.query('create table if not exists rekordy (skocznia text not null, gracz text not null, nick text not null, kraj text not null, metry real not null, nota real not null, belka int not null, skad text not null, kiedy bigint not null, skok text not null, primary key (skocznia, gracz))');
    return (await this.db.query('select * from rekordy')).rows.map(r => ({ h: r.skocznia, pid: r.gracz, name: r.nick, nat: r.kraj, d: +r.metry, t: Math.round(r.nota * 10) / 10, g: r.belka, src: r.skad, at: +r.kiedy, data: r.skok }));
  }
  async save(r, gone) {
    await this.db.query('insert into rekordy values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) on conflict (skocznia, gracz) do update set nick=$3, kraj=$4, metry=$5, nota=$6, belka=$7, skad=$8, kiedy=$9, skok=$10 where (excluded.metry, excluded.nota) >= (rekordy.metry, rekordy.nota)', [r.h, r.pid, r.name, r.nat, r.d, r.t, r.g, r.src, r.at, r.data]);
    if (gone.length) await this.db.query('delete from rekordy where skocznia=$1 and gracz = any($2)', [r.h, gone]);
  }
}
class Records {
  constructor(env = process.env) {
    this.T = {}; HILLS.forEach(h => { this.T[h.id] = []; }); this.q = []; this.ok = false; this.hits = new Map();
    this.store = env.DATABASE_URL ? new PgStore(env.DATABASE_URL) : new FileStore(env.DANE || path.join(__dirname, 'zapis')); this.load();
  }
  async load() {
    try { for (const r of await this.store.load()) if (this.T[r.h]) this.put(r); this.ok = true; this.flush(); }
    catch (e) { this.note('Nie mogę wczytać rekordów, spróbuję znowu za 30 s', e); setTimeout(() => this.load(), 30000).unref(); }
  }
  note(m, e) { const s = m + ': ' + (e.code || '') + ' ' + String(e.message).split('\n')[0].replace(/postgres(ql)?:\/\/\S+/g, '[adres bazy]'); if (s !== this.said) console.error(s); this.said = s; }
  // zwraca miejsce i to, kto wypadł z tabeli
  put(r) { const L = this.T[r.h], i = L.findIndex(q => q.pid === r.pid); if (i >= 0) { if (over(r, L[i]) >= 0) return null; L.splice(i, 1); } L.push(r); L.sort(over); const gone = L.splice(KEEP).map(q => q.pid), place = L.indexOf(r) + 1; return place ? { place, gone } : null; }
  add(h, p, r, o, rec, src) { // r: wynik policzony przez serwer
    if (!r || r.fallen || !p.sid) return null; const row = { h: h.id, pid: pidOf(p.sid), name: p.j.name, nat: p.j.nat, d: r.dist, t: r.total, g: r.gate, src, at: Date.now(), data: zip({ o: Object.assign({}, o, { j: p.j }), rec }) };
    const q = this.put(row); if (!q) return null; this.q.push([row, q.gone]); this.flush(); return q.place;
  }
  async flush() { // zapisy idą po kolei; gdy baza nie odpowiada, czekają
    if (!this.ok || this.busy) return; this.busy = true;
    while (this.q.length) { try { await this.store.save(...this.q[0], () => Object.values(this.T).flat()); this.q.shift(); this.said = ''; } catch (e) { this.note('Nie mogę zapisać rekordu, spróbuję znowu za 30 s', e); setTimeout(() => this.flush(), 30000).unref(); break; } }
    this.busy = false;
  }
  list(sid) { const me = sid && pidOf(sid), o = {}; for (const id in this.T) o[id] = this.T[id].map(r => ({ id: r.pid, name: r.name, nat: r.nat, d: r.d, t: r.t, g: r.g, src: r.src, at: r.at, me: r.pid === me ? 1 : undefined })); return { hills: o, tries, saved: this.store.kind === 'baza' }; }
  jump(id, pid) { // powtórka tylko wtedy, gdy obecna fizyka gry daje ten sam wynik
    const h = HILLS.find(x => x.id === id), r = h && this.T[id].find(q => q.pid === pid); if (!r) return { err: 'Tego skoku już nie ma w tabeli.' }; const v = unzip(r.data);
    if (r.same == null) { const q = play(h, v.o, v.rec); r.same = !!q && q.s.result().dist === r.d; } return r.same ? { o: v.o, rec: v.rec, name: r.name } : { err: 'Ten skok jest ze starszej wersji gry, powtórki już nie ma.' };
  }
  tryJump(m) {
    const h = HILLS.find(x => x.id === (m && m.h)), sid = text(m && m.sid, 40, ''), q = h && tries[h.id]; if (!h || sid.length < 16) return { err: 'Niepełne dane skoku.' };
    const gate = m.gate | 0; if (gate < q.lo || gate > q.hi) return { err: 'Tej belki nie ma w próbie.' }; const p = { sid, j: look(m.j, text(m.name, 14, 'Skoczek')) }, o = Object.assign(tryOpt(h, gate), { j: p.j, help: q.help }), s = m.rec && play(h, o, m.rec); if (!s) return { err: 'Nie udało się odczytać skoku.' };
    const r = s.s.result(), me = pidOf(sid), was = this.T[h.id].find(x => x.pid === me), before = was && { d: was.d, t: was.t }, place = this.add(h, p, r, o, m.rec, 'p'), now = this.T[h.id].findIndex(x => x.pid === me) + 1, L = this.T[h.id];
    return { d: r.dist, t: r.total, fallen: r.fallen, place, now, before, need: L.length >= KEEP && !now ? L[KEEP - 1].d : null };
  }
  // najwyżej 40 zapytań na 10 sekund z jednego adresu
  busyIp(ip) { const t = Date.now(); if (this.hits.size > 5000) this.hits.clear(); let e = this.hits.get(ip); if (!e || t - e.t > 10000) this.hits.set(ip, e = { t, n: 0 }); return ++e.n > 40; }
}
module.exports = { Records, tries, pidOf };
