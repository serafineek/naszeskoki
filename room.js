// Pokój online: wszyscy skaczą w tym samym czasie, na tej samej skoczni i przy tym samym wietrze.
// Serwer odtwarza każdy skok z zapisu ruchów gracza, więc wynik liczy sam, a nie przyjmuje na słowo.
const G = require('./gra');
const { Jump, juryGate, build, gauss, clamp, windProf } = G.SIM, { HILLS, JUMPERS, NATIONS, BRANDS, hill } = G.DATA, PTS = G.COMP.PTS;
const K = +process.env.TEMPO || 1; // testy skracają czekanie
const T = { draw: 6500 * K, jump: 75000 * K, pause: 9000 * K, final: 45000 * K, gone: 60000 * K }, MAX = 16;
const ABC = 'ABCDEFGHJKLMNPRSTUVWXYZ23456789', rnd = a => a[Math.random() * a.length | 0], code = () => Array.from({ length: 4 }, () => rnd(ABC)).join('');
const num = (v, a, b, d) => typeof v === 'number' && isFinite(v) ? clamp(v, a, b) : d, col = (v, d) => /^#[0-9a-f]{6}$/i.test(v) ? v : d;
const text = (v, n, d) => { const s = String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f<>]/g, '').trim(); return Array.from(s).slice(0, n).join('') || d; };
// wygląd i styl skoczka od gracza; siła jest u wszystkich taka sama
function look(j, name) {
  j = j && typeof j === 'object' ? j : {}; const s = j.st && typeof j.st === 'object' ? j.st : {};
  return { name, nat: NATIONS[j.nat] ? j.nat : 'POL', suit: col(j.suit, '#d8202f'), suit2: col(j.suit2, '#ffffff'), helmet: col(j.helmet, '#ffffff'), goggles: col(j.goggles, '#f08a24'), gloves: col(j.gloves, '#15171b'), skis: col(j.skis, '#d8202f'), skin: col(j.skin, '#e8b896'), bibCol: '#ffd400', brand: BRANDS.some(b => b.id === j.brand) ? j.brand : BRANDS[0].id,
    st: { v: num(s.v, 0, 24, 14), pitch: num(s.pitch, -5, 7, 0), edge: num(s.edge, 0, 20, 8), arms: num(s.arms, 0, 1, .25), gap: num(s.gap, 0, 14, 7), hip: num(s.hip, -1, 1, 0) }, r: 88, fly: 0, land: 80 };
}
class Room {
  constructor(pub, onEmpty) { this.code = code(); this.pub = !!pub; this.onEmpty = onEmpty; this.P = []; this.seq = 0; this.phase = 'lobby'; this.n = 0; this.round = 0; this.opt = { hill: '', help: 1, bots: 0 }; this.recs = {}; this.last = []; this.timer = null; this.until = 0; }
  get live() { return this.P.filter(p => p.ws); }
  get host() { return this.live[0] || null; }
  join(ws, m) {
    const sid = text(m.sid, 40, ''), old = sid && this.P.find(p => p.sid === sid && !p.bot); let name = text(m.name, 14, 'Skoczek');
    if (old) { if (old.ws && old.ws !== ws) { old.ws.room = null; old.ws.close(4001); } clearTimeout(old.gone); old.ws = ws; ws.me = old; this.push(); return old; }
    if (this.live.length >= MAX) return null; for (let i = 2; this.P.some(p => p.j.name === name); i++) name = text(m.name, 12, 'Skoczek') + ' ' + i;
    const p = { id: 'g' + ++this.seq, sid, ws, j: look(m.j, name), bib: 0, pts: 0, res: [], total: 0, in: this.phase === 'lobby' || this.phase === 'draw' || (this.phase === 'jump' && this.round === 1) }; this.P.push(p); p.bib = this.seq; ws.me = p; this.push(); return p;
  }
  drop(p, now) { // zerwane łącze: gracz ma chwilę na powrót
    p.ws = null; clearTimeout(p.gone); const out = () => { this.P = this.P.filter(q => q !== p); if (!this.live.length) return this.close(); this.push(); this.check(); };
    if (now || this.phase === 'lobby') out(); else { p.gone = setTimeout(out, T.gone); if (!this.live.length) { clearTimeout(this.empty); this.empty = setTimeout(() => { if (!this.live.length) this.close(); }, T.gone); } this.push(); this.check(); }
  }
  close() { clearTimeout(this.timer); clearTimeout(this.empty); this.P.forEach(p => clearTimeout(p.gone)); this.dead = true; this.onEmpty(this); }
  go(ms, f) { clearTimeout(this.timer); this.until = Date.now() + ms; this.timer = setTimeout(f, ms); }
  start() { // nowy konkurs na losowej skoczni
    const pick = HILLS.filter(h => !this.last.includes(h.id)), h = this.opt.hill ? hill(this.opt.hill) : rnd(pick); this.last = [h.id, ...this.last].slice(0, 8); this.hill = h; this.n++; this.round = 0; this.recs = {};
    this.P = this.P.filter(p => !p.bot); const pool = JUMPERS.slice(0, 45); for (let i = 0; i < this.opt.bots; i++) { const j = pool.splice(Math.random() * pool.length | 0, 1)[0]; this.P.push({ id: 'b' + j.id, bot: j, j: { name: j.name, nat: j.nat }, bib: 0, pts: 0, res: [], total: 0, in: true }); }
    this.P.forEach((p, i) => { p.res = []; p.total = 0; p.in = true; p.bib = i + 1; p.gain = 0; });
    const c = this.cond = { wind: +clamp(gauss(Math.random) * .55 * h.wind, -1.6, 1.6).toFixed(2), gust: +((.25 + Math.random() * .4) * h.wind).toFixed(2), cross: +(gauss(Math.random) * .4).toFixed(2), snow: Math.random() < .2 ? .5 : 0, fog: 0, ice: 0, light: Math.random() < .65 ? h.light : rnd(['dzien', 'zmierzch', 'noc']), crowd: 1, comp: true };
    this.prof = windProf(.3 + .7 * c.gust); this.phase = 'draw'; this.go(T.draw, () => this.jump(1)); this.push();
  }
  jump(r) {
    const h = this.hill, c = this.cond; this.round = r; this.phase = 'jump'; if (r === 2) { const n = windProf(.3 + .7 * c.gust); this.prof = this.prof.map((v, i) => v * .7 + n[i] * .6); }
    const wind = { mean: +clamp(c.wind + gauss(Math.random) * c.gust * .4, -2.2, 2.2).toFixed(3), gust: +(c.gust * .7).toFixed(3), cross: c.cross, prof: this.prof.map(v => +v.toFixed(3)) }, gate = juryGate(h, { mean: wind.mean, gust: c.gust, prof: wind.prof }, 92, 0); if (r === 1) this.ref = gate;
    this.o = { gate, juryGate: gate, refGate: this.ref, comp: true, ice: 0, form: 0, seed: Math.random() * 1e9 | 0, wind };
    for (const p of this.P) if (p.bot) { const o = Object.assign({}, this.o, { j: p.bot, help: null, form: gauss(Math.random) * 3, seed: Math.random() * 1e9 | 0 }); p.o = o; this.score(p, Jump.auto(h, o)); this.recs[p.id + r] = { o: Object.assign({}, o, { j: null }), bot: p.bot.id }; }
    this.go(T.jump, () => this.endRound()); this.push();
  }
  score(p, r) { p.res[this.round - 1] = r ? { d: r.dist, s: r.style, w: r.windP, g: r.gateP, t: r.total, f: r.fallen ? 1 : 0 } : { d: 0, s: 0, w: 0, g: 0, t: 0, x: 1 }; p.total = +p.res.reduce((a, q) => a + (q ? q.t : 0), 0).toFixed(1); }
  result(p, m) {
    if (this.phase !== 'jump' || m.k !== this.n * 10 + this.round || !p.in || p.res[this.round - 1]) return; let r = null;
    if (m.rec) { const o = Object.assign({}, this.o, { j: p.j, help: this.opt.help, gate: clamp(m.gate | 0, Math.max(1, this.o.juryGate - 5), this.o.juryGate) }); const q = G.SIM.play(this.hill, o, m.rec); if (q) { r = q.s.result(); this.recs[p.id + this.round] = { o: Object.assign({}, o, { j: null }), rec: m.rec }; } }
    this.score(p, r); this.push(); this.check();
  }
  check() { if (this.phase !== 'jump' || this.closing) return; const w = this.live.filter(p => p.in); if (w.length && w.every(p => p.res[this.round - 1])) this.endRound(); }
  endRound() {
    this.P.forEach(p => { if (p.in && !p.res[this.round - 1]) this.score(p, null); });
    if (this.round === 1) { this.phase = 'pause'; this.go(T.pause, () => this.jump(2)); }
    else { this.phase = 'final'; this.table().forEach((p, i) => { p.gain = p.total ? PTS[i] || 0 : 0; p.pts += p.gain; }); this.go(T.final, () => this.live.length ? this.start() : this.close()); }
    this.push();
  }
  table() { return this.P.filter(p => p.in).sort((a, b) => b.total - a.total); }
  msg(p, m) {
    const host = p === this.host;
    if (m.t === 'opt' && host && (this.phase === 'lobby' || this.phase === 'final')) { const o = this.opt; if ('hill' in m) o.hill = HILLS.some(h => h.id === m.hill) ? m.hill : ''; if ([0, 1, 2].includes(m.help)) o.help = m.help; if ([0, 3, 6, 10].includes(m.bots)) o.bots = m.bots; if ('pub' in m) this.pub = !!m.pub; this.push(); }
    else if (m.t === 'start' && host && (this.phase === 'lobby' || this.phase === 'final')) this.start();
    else if (m.t === 'res') this.result(p, m);
    else if (m.t === 'rec') { const q = this.P.find(q => q.id === m.id), r = m.r === 2 ? 2 : 1, c = q && this.recs[q.id + r]; if (c) this.send(p, { t: 'rec', id: q.id, r, o: c.o, rec: c.rec, bot: c.bot, j: q.bot ? null : q.j, bib: q.bib, help: this.opt.help }); }
    else if (m.t === 'look' && this.phase === 'lobby') { p.j = look(m.j, p.j.name); this.push(); }
  }
  state(p) {
    const jumpers = this.P.map(q => ({ id: q.id, name: q.j.name, nat: q.j.nat, on: !!(q.ws || q.bot), bot: q.bot ? 1 : 0, in: q.in, bib: q.bib, res: q.res, total: q.total, pts: q.pts, gain: q.gain || 0 }));
    return { t: 'room', code: this.code, pub: this.pub, me: p.id, look: p.j, host: this.host && this.host.id, phase: this.phase, n: this.n, round: this.round, k: this.n * 10 + this.round, opt: this.opt, hill: this.hill && this.hill.id, cond: this.cond, o: this.o, left: Math.max(0, this.until - Date.now()), P: jumpers };
  }
  send(p, m) { if (p.ws && p.ws.readyState === 1) p.ws.send(JSON.stringify(m)); }
  push() { if (this.dead) return; for (const p of this.live) this.send(p, this.state(p)); }
}
module.exports = { Room, MAX, look, text };
