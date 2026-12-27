// Przebieg konkursów i cykli: kwalifikacje, serie, KO, drużynówka, klasyfikacje.
(function (root) {
  const { Jump, juryGate, build, rng, gauss, clamp } = SIM;
  const PTS = [100, 80, 60, 50, 45, 40, 36, 32, 29, 26, 24, 22, 20, 18, 16, 15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1];
  const TPTS = [400, 350, 300, 250, 200, 150, 100, 50];
  const byTotal = (a, b) => b.total - a.total || (b.last || 0) - (a.last || 0);

  // lista startowa: limit na kraj, gospodarze mają więcej miejsc
  function entries(hill, pool, humans, max) {
    const r = Math.random, sorted = pool.map(j => ({ j, k: j.r + gauss(r) * 1.5 + (humans.includes(j.id) ? 999 : 0) })).sort((a, b) => b.k - a.k), cnt = {}, out = [];
    for (const { j } of sorted) { const lim = j.nat === hill.nat ? 9 : 6; cnt[j.nat] = (cnt[j.nat] || 0) + 1; if (humans.includes(j.id) || (cnt[j.nat] <= lim && out.length < max)) out.push(j); }
    return out;
  }

  class Event {
    // o: {hill, type, pool, humans, cond, qual, standings, diff, single}
    constructor(o) {
      Object.assign(this, o); this.fly = build(this.hill).fly; this.standings = o.standings || {}; this.form = {}; this.res = {}; this.log = [];
      this.w = 0; this.teams = null; this.done = false; this.pairs = null;
      const c = o.cond; this.ice = c.ice || 0; this.prof = SIM.condProf(c);
      if (this.type === 'team') this.setupTeams(); else {
        this.list = entries(this.hill, o.pool, o.humans, o.max || 65);
        this.list.sort((a, b) => (this.standings[a.id] || 0) - (this.standings[b.id] || 0) || a.r - b.r);
        this.list.forEach((j, i) => { j.bib = i + 1; });
      }
      (this.list || []).forEach(j => { this.form[j.id] = gauss(Math.random) * 3.2 + (o.shape && o.shape[j.id] || 0); });
      const need = this.fly ? 40 : 50;
      this.begin(this.type !== 'team' && o.qual !== false && this.list.length > (this.type === 'ko' ? 49 : need) ? 'Q' : '1', this.teams || this.list);
    }
    setupTeams() {
      const nat = {}; [...this.pool].sort((a, b) => (this.humans.includes(b.id) ? 999 : b.r) - (this.humans.includes(a.id) ? 999 : a.r)).forEach(j => (nat[j.nat] = nat[j.nat] || []).push(j));
      this.teams = Object.keys(nat).filter(n => nat[n].length >= 4).map(n => ({ nat: n, js: nat[n].slice(0, 4).sort((a, b) => a.r - b.r), total: 0, js2: [] })).sort((a, b) => b.js.reduce((s, j) => s + j.r, 0) - a.js.reduce((s, j) => s + j.r, 0)).slice(0, 12);
      this.list = this.teams.flatMap(t => t.js); this.list.forEach((j, i) => { j.bib = i + 1; });
    }
    label(s) { s = s || this.stage; return s === 'Q' ? 'Kwalifikacje' : s === '1' ? (this.type === 'ko' ? 'Seria KO' : 'Seria 1') : 'Seria finałowa'; }
    begin(stage, list) {
      this.stage = stage; this.idx = 0;
      if (this.type === 'team') { const ts = [...list].reverse(); this.order = []; for (let k = 0; k < 4; k++) ts.forEach(t => this.order.push(t.js[k])); }
      else this.order = list;
      const c = this.cond, top = Math.max(...this.order.map(j => j.r + (this.fly ? j.fly || 0 : 0)));
      this.gate = c.gate || juryGate(this.hill, { mean: c.wind, gust: c.gust, prof: this.prof }, top + 1, this.ice);
      if (this.refGate == null || stage !== '2') this.refGate = this.gate;
      this.stageRes = []; this.w = gauss(Math.random) * c.gust * .4;
    }
    get cur() { return this.order[this.idx]; }
    isHuman(j) { return this.humans.includes(j.id); }
    // warunki najbliższego skoku; ustalane raz, żeby podgląd zgadzał się ze skokiem
    prep() {
      if (this.nextO && this.nextO.idx === this.idx && this.nextO.stage === this.stage) return this.nextO;
      const c = this.cond; this.w = this.w * .8 + gauss(Math.random) * c.gust * .4; if (this.prof && c.wmode !== 'own') { const n = SIM.condProf(c); this.prof = this.prof.map((v, i) => v * .9 + n[i] * .43); } // wiatr na zeskoku zmienia się powoli, ze skoku na skok
      this.nextO = { idx: this.idx, stage: this.stage, j: this.cur, gate: this.gate, juryGate: this.gate, refGate: this.refGate, comp: c.comp !== false, ice: this.ice, form: this.form[this.cur.id] * (this.isHuman(this.cur) ? .4 : 1) + (this.isHuman(this.cur) ? 0 : (this.diff || 0)), seed: Math.random() * 1e9 | 0, wind: { mean: clamp(c.wind + this.w, -3.5, 3.5), gust: c.gust * .7, cross: c.cross || 0, prof: this.prof } };
      this.aiCoach(this.nextO); return this.nextO;
    }
    // trenerzy czołówki też obniżają belkę, gdy skok zapowiada się za rozmiar skoczni
    aiCoach(o) {
      if (o.coach != null || this.isHuman(o.j) || this.stage === 'Q' || !o.comp || o.j.r < 86) return; o.coach = 0; const far = g => { const s = new Jump(this.hill, { j: o.j, gate: g, wind: { mean: o.wind.mean, gust: 0, cross: 0, prof: o.wind.prof }, seed: 1, perfect: true, form: o.form, ice: o.ice }); while (!s.landed && s.t < 60) s.step(SIM.DT, s.ai()); return s.rawDist; };
      let d = far(o.gate); while (o.coach < 3 && o.gate > 1 && d > this.hill.HS - 1 && Math.random() < .75) { const e = far(o.gate - 1); if (e < this.hill.HS * .97) break; o.gate--; o.coach++; d = e; }
    }
    auto() { const r = Jump.auto(this.hill, this.prep()); this.submit(r); return r; }
    submit(r) {
      const j = this.cur; r.j = j; r.stage = this.stage; this.stageRes.push(r); this.last = r;
      if (this.stage === 'Q') { r.sum = r.total; }
      else if (this.type === 'team') { const t = this.teams.find(t => t.js.includes(j)); t.total = +(t.total + r.total).toFixed(1); r.sum = t.total; t.last = r.total; (t.jumps = t.jumps || []).push(r); }
      else { const e = this.res[j.id] = this.res[j.id] || { j, total: 0, jumps: [] }; e.jumps.push(r); e.total = +(e.total + r.total).toFixed(1); e.last = r.total; r.sum = e.total; }
      if (r.dist > this.hill.HS + (this.fly ? 3 : 2) && r.gate === this.gate && this.gate > 2 && this.idx < this.order.length - 1 && !this.cond.gate) { this.gate--; r.gateDown = true; }
      if (!r.fallen && (!this.best || r.dist > this.best.dist)) this.best = r;
      this.idx++;
    }
    get stageOver() { return this.idx >= this.order.length; }
    ranking() { // bieżąca tabela serii
      if (this.stage === 'Q') return [...this.stageRes].sort((a, b) => b.total - a.total).map(r => ({ j: r.j, total: r.total, jumps: [r] }));
      if (this.type === 'team') return [...this.teams].sort(byTotal);
      const all = Object.values(this.res); if (this.stage === '1' || !this.r1) return all.sort(byTotal);
      const fin = new Set(this.order.map(j => j.id)), a = all.filter(e => fin.has(e.j.id)), b = all.filter(e => !fin.has(e.j.id));
      return [...a.filter(e => e.jumps.length > 1).sort(byTotal), ...a.filter(e => e.jumps.length < 2).sort(byTotal), ...b.sort(byTotal)];
    }
    // wynik, który trzeba przebić w tej serii
    leader() { const r = this.ranking().filter(e => this.stage !== '2' || this.type === 'team' || e.jumps.length > 1); return r[0]; }
    // ile trzeba skoczyć po prowadzenie przy bieżącym wietrze, belce i notach po 18
    need(o) {
      const team = this.type === 'team', p = build(this.hill), mv = SIM.meter(this.hill), HS = this.hill.HS; let L, have = 0;
      if (team) { const t = this.teams.find(t => t.js.includes(o.j)), n = (t.jumps || []).length; have = t.total; L = this.teams.filter(q => q !== t && (q.jumps || []).length > n).sort(byTotal)[0]; } // drużyny, które w tej kolejce już skakały
      else { L = this.leader(); have = this.stage === '2' ? this.res[o.j.id].total : 0; }
      if (!L) return null; const w = o.comp ? -o.wind.mean * (o.wind.mean > 0 ? p.headF : p.tailF) + (o.refGate - o.juryGate) * .5 * p.gateF : 0;
      let d = this.hill.K + (L.total + .1 - have - w - 54 - (p.fly ? 120 : 60)) / mv; const cut = o.comp ? (o.juryGate - o.gate) * .5 * p.gateF / mv : 0; if (cut > 0 && d > HS * .95) d = Math.max(HS * .95, d - cut); // niższa belka daje punkty od 95% HS
      return { L, d: Math.ceil(d * 2) / 2, gap: +(L.total - have).toFixed(1), far: d > HS * 1.15, easy: d <= this.hill.K * .5 };
    }
    toBeat(o) { const n = this.need(o); return n && !n.far && !n.easy ? n.d : null; }
    // wynik zawodnika z pierwszej serii
    first(j) { if (this.stage !== '2') return null; const team = this.type === 'team', e = team ? this.teams.find(t => t.js.includes(j)) : this.res[j.id], r = e && e.jumps.find(q => q.j === j && q.stage === '1'); return r && { r, pos: this.r1.indexOf(e) + 1, total: team ? this.r1Tot(e) : r.total }; }
    r1Tot(t) { return +t.jumps.filter(r => r.stage === '1').reduce((a, r) => a + r.total, 0).toFixed(1); }
    advance() {
      const need = this.fly ? 40 : 50;
      if (this.stage === 'Q') {
        this.qual = this.ranking(); const q = this.qual.slice(0, need).map(e => e.j); this.qualified = new Set(q.map(j => j.id));
        if (this.type === 'ko') { const n = q.length >> 1; this.pairs = []; for (let i = n - 1; i >= 0; i--) this.pairs.push([q[2 * n - 1 - i], q[i]]); this.begin('1', this.pairs.flat()); }
        else this.begin('1', [...q].reverse());
        return true;
      }
      if (this.stage === '1') {
        this.r1 = this.ranking().slice();
        if (this.type === 'team') { this.begin('2', this.r1.slice(0, 8)); return true; }
        let q = this.r1.slice(0, 30);
        if (this.type === 'ko' && this.pairs) { const win = this.pairs.map(p => { const [a, b] = p.map(j => this.res[j.id]); return b.total >= a.total ? b : a; }), rest = this.r1.filter(e => !win.includes(e)).slice(0, 5); this.lucky = rest.map(e => e.j.id); q = [...win, ...rest].sort(byTotal); }
        this.r1 = q; this.begin('2', [...q].reverse().map(e => e.j)); return true;
      }
      this.done = true; this.final = this.ranking(); return false;
    }
  }

  // Cykl: Puchar Świata, turniej albo pojedynczy konkurs
  class Season {
    constructor(o) { Object.assign(this, { name: '', cal: [], humans: [], idx: 0, pts: {}, nat: {}, sums: {}, shape: {}, hist: [], mode: 'pts', diff: 0 }, o); }
    start(pool) {
      const c = this.cal[this.idx], hill = DATA.hill(c.hill);
      const cond = c.cond || { wind: clamp(gauss(Math.random) * .55 * hill.wind, -2, 2), gust: (.25 + Math.random() * .5) * hill.wind, cross: gauss(Math.random) * .5, snow: Math.random() < .22 ? .3 + Math.random() * .6 : 0, light: hill.light, ice: 0, comp: true };
      pool.forEach(j => { this.shape[j.id] = clamp((this.shape[j.id] || 0) * .85 + gauss(Math.random) * 1.1, -5, 5); });
      return new Event({ hill, type: c.type, pool, humans: this.humans, cond, standings: this.mode === 'pts' ? this.pts : Object.fromEntries(Object.entries(this.sums)), shape: this.shape, diff: this.diff, qual: c.qual });
    }
    finish(ev) {
      const c = this.cal[this.idx], F = ev.final, add = (o, k, v) => { o[k] = +((o[k] || 0) + v).toFixed(1); };
      if (ev.type === 'team') F.forEach((t, i) => { if (TPTS[i]) add(this.nat, t.nat, TPTS[i]); });
      else F.forEach((e, i) => { add(this.sums, e.j.id, e.total); if (PTS[i]) { add(this.pts, e.j.id, PTS[i]); add(this.nat, e.j.nat, PTS[i]); if (ev.fly) add(this.flyPts = this.flyPts || {}, e.j.id, PTS[i]); } if (c.cup) add(this.cup = this.cup || {}, e.j.id, e.total); });
      this.hist.push({ i: this.idx, hill: c.hill, type: c.type, date: c.date || '', podium: F.slice(0, 3).map(e => ev.type === 'team' ? { nat: e.nat, total: e.total } : { id: e.j.id, name: e.j.name, nat: e.j.nat, total: e.total }), me: this.humans.map(h => ({ id: h, pos: ev.type === 'team' ? 0 : F.findIndex(e => e.j.id === h) + 1 })) });
      this.idx++; this.over = this.idx >= this.cal.length;
    }
    table(k) { const m = k === 'cup' ? this.cup : k === 'nat' ? this.nat : k === 'fly' ? this.flyPts : this.mode === 'pts' ? this.pts : this.sums; return Object.entries(m || {}).sort((a, b) => b[1] - a[1]); }
  }
  root.COMP = { Event, Season, PTS };
})(typeof window !== 'undefined' ? window : globalThis);
