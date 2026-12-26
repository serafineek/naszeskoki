// Fizyka skoku i punktacja. Bez zależności od grafiki: ten sam kod liczy skok gracza i rywali.
(function (root) {
  const G = 9.81, RAD = Math.PI / 180, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
  const DT = 1 / 120, HOLD = .6;
  function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const gauss = r => { let u = 0; for (let i = 0; i < 6; i++) u += r(); return (u - 3) * 1.414; };

  // ---------- profil skoczni ----------
  function build(h) {
    if (h.p) return h.p;
    const fly = h.K >= 180, t = h.t || (fly ? 8 : 6.6), r1 = h.r1 || (fly ? 125 : 95), al = h.al * RAD, ga = h.ga * RAD;
    // rozbieg liczony od progu w górę: u = odległość do progu
    const cx = -t * Math.cos(al), cy = t * Math.sin(al), arc = r1 * (ga - al);
    const inrun = u => {
      if (u <= t) return { x: -u * Math.cos(al), y: u * Math.sin(al), a: al };
      if (u < t + arc) { const a = al + (u - t) / r1; return { x: cx - r1 * (Math.sin(a) - Math.sin(al)), y: cy + r1 * (Math.cos(al) - Math.cos(a)), a }; }
      const w = u - t - arc;
      return { x: cx - r1 * (Math.sin(ga) - Math.sin(al)) - w * Math.cos(ga), y: cy + r1 * (Math.cos(al) - Math.cos(ga)) + w * Math.sin(ga), a: ga };
    };
    // zeskok według normy FIS: bula to parabola sześcienna do punktu P, strefa lądowania P-L to łuk rL, dalej przejście r2 w wybieg
    const st = .25, L = h.HS, rL = h.rL || (fly ? 470 : 330), l1 = h.l1 || (fly ? 30 : 14), r2 = h.r2 || (fly ? 125 : 102), bK = h.be * RAD, bP = bK + l1 / rL, bL = bK - (L - h.K) / rL, b0 = bP / 6, up = (h.up || 0) * RAD, dU = L + r2 * bL, up0 = dU + 45;
    const beta = d => d < L ? bK - (d - h.K) / rL : d < dU ? bL - (d - L) / r2 : d < up0 ? 0 : -up * Math.min(1, (d - up0) / 30);
    let D = h.K, g; const th = Math.atan(h.hn);
    for (let it = 0; it < 6; it++) { // punkt K leży dokładnie K metrów po zeskoku
      const xK = D * Math.cos(th), yK = -D * Math.sin(th); let xP = xK, yP = yK; for (let q = h.K; q > h.K - l1; q -= .05) { const b = beta(q); xP -= Math.cos(b) * .05; yP += Math.sin(b) * .05; }
      const m0 = -Math.tan(b0) * xP, m1 = -Math.tan(bP) * xP, y0 = -h.s, c2 = 3 * (yP - y0) - 2 * m0 - m1, c3 = 2 * (y0 - yP) + m0 + m1;
      const xs = [0], ys = [y0], bs = [b0]; let x = 0, d = 0;
      while (x < xP) { const u = x / xP, sl = (m0 + 2 * c2 * u + 3 * c3 * u * u) / xP; x += st / Math.hypot(1, sl); d += st; const w = Math.min(1.02, x / xP); xs.push(x); ys.push(y0 + m0 * w + c2 * w * w + c3 * w * w * w); bs.push(-Math.atan((m0 + 2 * c2 * w + 3 * c3 * w * w) / xP)); }
      let y = ys[ys.length - 1]; const err = d + l1 - h.K; const off = d - (h.K - l1);
      for (; d <= dU + 185; ) { const b = beta(d - off + st / 2); x += Math.cos(b) * st; y -= Math.sin(b) * st; d += st; xs.push(x); ys.push(y); bs.push(beta(d - off)); }
      g = { xs, ys, bs, st }; if (Math.abs(err) < .15) break; D -= err;
    }
    const find = x => { let a = 0, b = g.xs.length - 1; if (x <= 0) return 0; if (x >= g.xs[b]) return b - 1.001; while (b - a > 1) { const m = a + b >> 1; g.xs[m] <= x ? a = m : b = m; } return a + (x - g.xs[a]) / (g.xs[a + 1] - g.xs[a]); };
    const at = d => { const i = clamp(d / g.st, 0, g.xs.length - 1.001), k = i | 0, f = i - k; return { x: lerp(g.xs[k], g.xs[k + 1], f), y: lerp(g.ys[k], g.ys[k + 1], f), b: lerp(g.bs[k], g.bs[k + 1], f) }; };
    const p = h.p = { fly, t, arc, inrun, at, dist: x => find(x) * g.st, ground: x => at(find(x) * g.st), endD: dU + 180, flatD: dU };
    // belki co 0,5 m, numerowane od dołu; belka bazowa daje prędkość projektową
    p.speed = (u, ice) => { let v = 0, q = u; const c = inrunK(ice); while (q > 0) { const a = inrun(q).a; v = Math.max(.5, v + (G * Math.sin(a) - c.mu * G * Math.cos(a) - c.k * v * v) * .01); q -= v * .01; } return v; };
    let u = 40; while (p.speed(u, 0) * 3.6 < h.v * .985 && u < h.e - 3) u += .5;
    p.baseU = u; p.baseGate = Math.min(20, Math.round((u - t - arc) / .5) - 2); p.gates = p.baseGate + Math.max(6, Math.min(20, Math.floor((h.e - u) / .5)));
    p.gateU = n => u + (n - p.baseGate) * .5;
    p.lift = 1; let a = .7, b = 1.5; const target = fly ? h.HS - 9 : h.HS - 4;
    for (let i = 0; i < 18; i++) { p.lift = (a + b) / 2; quick(h, { r: 92 }, p.baseGate, 0) < target ? a = p.lift : b = p.lift; }
    const d0 = quick(h, { r: 85 }, p.baseGate, 0), mv = meter(h);
    p.gateF = +((quick(h, { r: 85 }, p.baseGate + 3, 0) - quick(h, { r: 85 }, p.baseGate - 3, 0)) / 3 * mv).toFixed(2);  // pkt za metr rozbiegu
    p.headF = +((quick(h, { r: 85 }, p.baseGate, .8) - d0) / .8 * mv).toFixed(2);
    p.tailF = +(p.headF * 1.5).toFixed(2);
    return p;
  }
  const inrunK = ice => ({ mu: .02 - (ice || 0) * .006, k: .0016 });
  const meter = h => h.K >= 180 ? 1.2 : h.K >= 135 ? 1.6 : h.K >= 110 ? 1.8 : 2;
  const quick = (h, j, gate, w) => { const s = new Jump(h, { j: { r: j.r, fly: 0, land: 80 }, gate, wind: { mean: w, gust: 0, cross: 0 }, seed: 1, perfect: true }); while (!s.landed && s.t < 60) s.step(DT, s.ai()); return s.rawDist; };

  // ---------- skok ----------
  // wejście: {go, lean: 0..1 | null, dl: -1|0|1, tele, both}
  // wybicie trwa: idealnie zaczyna się TK sekund przed progiem, żeby nogi zdążyły się wyprostować na progu
  const TK = .15, takeErr = d => d >= TK ? d - TK : (d - TK) * .055 / TK, takeAt = e => TK + (e >= 0 ? e : e * TK / .055);
  class Jump {
    constructor(h, o) {
      this.h = h; this.p = h.p || build(h); this.o = o; this.r = rng(o.seed || 1); this.j = o.j; this.help = o.help == null ? 1 : o.help; this.tol = o.help == null ? .24 : [.4, .55, .6][o.help]; this.dead = o.help == null ? .025 : [.035, .06, .08][o.help];
      this.phase = 'inrun'; this.t = 0; this.u = this.p.gateU(o.gate); this.v = 0; this.gateU = this.u; this.ice = o.ice || 0;
      const i = this.p.inrun(this.u); this.x = i.x; this.y = i.y; this.ang = -i.a; this.vx = this.vy = 0;
      this.lean = 0; this.tgt = 0; this.opt = 0; this.dev = 0; this.air = 0; this.landT = -1; this.mode = null; this.take = null; this.bal = 0; this.balV = 0; this.maxBal = 0;
      this.devSum = 0; this.wob = 0; this.windS = []; this.flightDed = 0; this.landed = false; this.fallen = false; this.done = false; this.side = 0; this.sideV = 0; this.leanV = 0; this.roll = 0; this.rollV = 0; this.bend = 0; this.bendV = 0; this.tuck = 0; this.steer = 0; this.ext = 0; this.msg = '';
      const w = o.wind; this.xHS = this.p.at(h.HS).x; this.ank = 0; this.pre = 0; this.ph = [this.r() * 9, this.r() * 9, this.r() * 9];
      // sylwetka: lepsza forma = mocniejsze odbicie i więcej nośności; zmienność z ziarna
      const f = o.perfect ? 0 : gauss(this.r), e = o.perfect ? 0 : 1, R = this.j.r + (this.p.fly ? (this.j.fly || 0) : 0) + (o.form || 0);
      const st = this.j.st; this.stL = this.stD = this.stS = 1; // ułożenie nart: szersze V daje nośność i spokój, zadarte dzioby nośność za cenę oporu
      if (st) { this.stL = 1 - Math.pow((st.v - 16) / 16, 2) * .045 - Math.pow((st.edge - 8) / 12, 2) * .012 + st.pitch * .0028; this.stD = 1 + st.pitch * .011 + (st.arms - .25) * .035 + (st.v - 14) * .002 + Math.abs(st.hip) * .012; this.stS = 1 + (st.v - 14) * .012 + (st.arms - .25) * .25 + (st.gap - 7) * .008; }
      this.pow = 1 + (R - 85) * .0015; this.nos = 1 + (R - 85) * .00062;
      this.aiE = { dt: takeAt(Math.max(-.043, e * gauss(this.r) * (.02 + (100 - R) * .0004))), off: e * gauss(this.r) * (.05 + (100 - R) * .0008), lag: this.r() * 6, land: .5 + e * gauss(this.r) * (.05 + (100 - (this.j.land || 75)) * .0022), f, slip: e && this.r() < .004, both: e && this.r() < .015 + (100 - (this.j.land || 75)) * .0012 };
      this.aiE.nos = 1 + e * f * .007;
    }
    // stały rozkład wiatru: pięć czujników od progu (0) do rozmiaru skoczni (1), między nimi płynne przejście
    windBase(x) { const w = this.o.wind, P = w.prof; if (!P) return w.mean; const q = clamp(x / this.xHS, 0, 1) * (P.length - 1), i = Math.min(P.length - 2, q | 0), f = q - i; return w.mean + lerp(P[i], P[i + 1], f * f * (3 - 2 * f)); }
    windAt(x) { const w = this.o.wind, p = this.ph, k = x * .035 + this.t * .25; return this.windBase(x) + w.gust * (.6 * Math.sin(k + p[0]) + .4 * Math.sin(k * 2.3 + p[1])); }
    cross() { const w = this.o.wind; return (w.cross || 0) + w.gust * .5 * Math.sin(this.t * .9 + this.ph[2]); }
    height() { return this.y - this.p.ground(this.x).y; }
    tta() { // szacowany czas do lądowania
      const g = this.p.ground(this.x), h = this.y - g.y, c = -this.vy - this.vx * Math.tan(g.b); if (h <= 0) return 0; const a = 1.2; return (-c + Math.sqrt(Math.max(0, c * c + 2 * a * h))) / a;
    }
    ai() { // sterowanie komputera
      const e = this.aiE, i = { go: 0, lean: null, dl: 0, tele: 0, both: 0 };
      if (this.phase === 'inrun') i.go = this.v > 5 && this.u / this.v <= e.dt;
      else if (this.phase === 'air') { i.lean = this.opt + e.off * .6 + .035 * Math.sin(this.t * 2.1 + e.lag) * (this.o.perfect ? 0 : 1); if (this.air > 1 && this.tta() < (e.slip ? .03 : e.land)) e.both ? i.both = 1 : i.tele = 1; }
      else i.lean = .5 + clamp(this.bal * 1.2 + this.balV * .5, -.5, .5);
      return i;
    }
    step(dt, inp) {
      this.t += dt;
      if (this.phase === 'inrun') {
        if (this.t < HOLD) return; // chwyt belki i wypchnięcie bioder, narty jeszcze stoją
        const s = this.p.inrun(this.u), c = inrunK(this.ice);
        if (inp.dm) this.tuck = clamp(this.tuck + inp.dm * 1.6, -1, 1); this.tuck *= 1 - dt * .35; // mysz w najeździe: niższa pozycja stawia mniejszy opór
        this.v = Math.max(.5, this.v + (G * Math.sin(s.a) - c.mu * G * Math.cos(s.a) - c.k * (1 - .05 * this.tuck + (this.take && this.o.help != null ? 1.6 * clamp((this.t - this.takeT - .15) / .25, 0, 1) : 0)) * this.v * this.v) * dt);
        if (inp.go && !this.take && this.v > (this.o.help == null ? 5 : 10)) { // gracz może wybić się, kiedy chce: po zbyt wczesnym jedzie wyprostowany i traci prędkość
          this.take = { dt: this.u / this.v }; this.takeT = this.t; this.takeU = this.u; }
        if (this.take) { this.ext = Math.min(1, this.ext + dt * 7); this.pre += (inp.dm || 0) - this.pre * dt * 3; } // ruch myszy rozpoczęty jeszcze na progu wyprowadza skoczka do przodu
        this.u -= this.v * dt;
        const n = this.p.inrun(Math.max(0, this.u)); this.x = n.x; this.y = n.y; this.ang = -n.a;
        if (this.u <= 0) this.leave();
        return;
      }
      if (this.phase === 'air') return this.fly(dt, inp);
      if (this.phase === 'run') return this.run(dt, inp);
    }
    // jakość odbicia: siła, jaka zostaje na progu. Za wcześnie: nogi są już proste. Za późno: próg ucieka spod nart.
    quality(err) {
      const H = this.o.help, e = Math.abs(err); if (H == null) return clamp(1 - Math.pow(e / (err > 0 ? .34 : .16), 1.5), .12, 1);
      return clamp(1 - Math.pow(Math.max(0, e - [.006, .012, .025][H]) / ((err > 0 ? .25 : .125) * [.85, 1, 1.3][H]), 1.5), 0, 1);
    }
    // ile odbicia trafia w lot: nawet zepsute trochę podnosi, brak odbicia prawie nic
    imp(q) { return this.o.help == null ? q : this.take ? .3 + .7 * q : .1; }
    // spóźnione odbicie gracza: tuż za progiem jeszcze działa, ale słabiej
    late1(q, err) { this.take = { dt: -this.air }; const a = this.h.al * RAD, vp = 3.0 * this.pow * (this.imp(q) - .1); this.takeT = this.t; this.takeU = 0; this.takeErr = err; this.takeQ = q; this.vx += vp * Math.sin(a); this.vy += vp * Math.cos(a); this.leanV += .7; }
    leave() {
      const a = this.h.al * RAD; let q = 0, err = null;
      if (this.take) { err = takeErr(this.take.dt); q = this.quality(err); } if (this.o.fixQ != null) q = this.o.fixQ;
      this.takeQ = q; this.takeErr = err; this.kmh = this.v * 3.6;
      const vp = 3.0 * this.pow * this.imp(q); this.vx = this.v * Math.cos(a) + vp * Math.sin(a); this.vy = -this.v * Math.sin(a) + vp * Math.cos(a);
      this.phase = 'air'; this.x = 0; this.y = 0; this.lean = this.tgt = .3; this.leanV = (this.o.help != null ? .85 + clamp(this.pre * 3, -.5, .6) : 0) + (err == null ? -.7 : clamp(err * 3, -.35, .5) * (this.o.perfect ? 0 : 1)); this.pang = null; this.late = !this.take; this.apex = 0;
    }
    fly(dt, inp) {
      this.air += dt; const T = this.air, w = this.windAt(this.x), fly = this.p.fly;
      this.windNow = w; if (!this.nextS || this.x >= this.nextS) { this.windS.push(w); this.nextS = (this.nextS || 0) + 12; }
      // najlepsze pochylenie: szybko do przodu po progu, potem powolne podnoszenie
      if (this.o.help != null && !this.take && this.o.fixQ == null) { if (inp.go && T <= .2) this.late1(this.quality(-T - .055), -T - .055); }
      const rise = clamp(T / .75, 0, 1), base = this.windBase(this.x), gust = this.gust = w - base + .3 * (base - this.o.wind.mean); // skoczka obraca zmiana wiatru, nie sam stały wiatr
     
      this.opt = lerp(.3, .76, rise * rise * (3 - 2 * rise)) - clamp((T - 1.2) * (fly ? .035 : .055), 0, .26) - gust * .05 + .03 * Math.sin(T * 1.7 + this.ph[0]) * (this.o.perfect || this.o.help != null ? 0 : 1);
      if (inp.lean != null) this.tgt = clamp(inp.lean, 0, 1); if (inp.dl) this.tgt = clamp(this.tgt + inp.dl * dt * .95, 0, 1); if (inp.dm) this.tgt = clamp(this.tgt + inp.dm, 0, 1);
      if (inp.ds) this.steer = clamp(this.steer + inp.ds, -1, 1); else if (inp.dr) this.steer = clamp(this.steer + inp.dr * dt * 3, -1, 1); else this.steer *= 1 - Math.min(1, dt * 2.5);
      // ciało jako bryła z bezwładnością: mięśnie ciągną do zadanego ułożenia, powietrze tłumi i wytrąca
      const old = this.lean, qd = clamp((this.vx * this.vx + this.vy * this.vy) / 700, .5, 1.6), human = this.o.help != null, cw = this.cross();
      if (human) { // gracz: mysz nadaje ciału obrót, nic go samo nie trzyma; tor lotu opada, więc trzeba stale dokładać pochylenia
        const a = Math.atan2(this.vy, this.vx), da = this.pang == null ? 0 : a - this.pang; this.pang = a;
        // Ciało obraca się swobodnie wokół środka masy: ruch myszy nadaje obrót, który trwa, dopóki go nie zahamujesz.
        // Tor lotu opada, więc kąt natarcia sam rośnie. Blisko dobrej pozycji powietrze prawie nie obraca, dalej od niej wywraca coraz mocniej.
        const H = this.help; this.mb = clamp((this.mb || 0) + (inp.dm || 0), -.05, .05); const mm = clamp(this.mb, -.012, .012); this.mb -= mm; // mięśnie mają skończoną szybkość: szarpnięcie myszą nie rzuca skoczkiem
        const imp = mm + (inp.dl || 0) * dt * 1.1, e = this.lean - this.opt, off = Math.max(0, Math.abs(e) - [.2, .34, .38][H]) * Math.sign(e);
        if (this.fallen !== 'air') {
          this.bendV += imp * 14 + (-gust * qd * 1.6 - 169 * this.bend - 9.5 * this.bendV) * dt; this.bend = clamp(this.bend + this.bendV * dt, -.5, .5); // tułów rusza pierwszy, nogi za nim
          const torque = qd * ([0, -.1, -.25][H] * e - [.36, .22, .13][H] * clamp((T - .3) / 1.1, 0, 1) + Math.max([2.2, .9, .5][H] * Math.min(0, off), -.6) - [1.6, 3, 4][H] * Math.max(0, e - .1) /* za mocno położonego skoczka powietrze samo podnosi */ - gust * [.6, .5, .35][H] / this.stS), damp = .3 + qd * [1.35, 1.65, 1.8][H] * this.stS;
          this.ank = clamp(this.ank + imp * 2.6 - this.ank * 6 * dt, -.4, .4); this.lean += imp * .2; this.leanV += imp * .8 + (this.bend * 15 + torque - damp * this.leanV) * dt; this.lean += this.leanV * dt + da * .95;
        }
        else { this.flipV = (this.flipV || 0) + (Math.sign(this.flipV || 1) * 5 - (this.flipV || 0)) * dt * 2; this.flip = (this.flip || 0) + this.flipV * dt; }
        // na granicy równowagi skoczek chwieje się przez chwilę, zanim runie: to czas na ratunek
        const out = this.lean > 1.12 || this.lean < -.12; this.edge = clamp((this.edge || 0) + (out ? dt : -dt * 2), 0, 2); if (out && this.fallen !== 'air') { this.leanV *= 1 - dt * 7; this.lean = clamp(this.lean, -.24, 1.24); }
        if (this.fallen !== 'air' && T > .35 && this.edge > [.3, .6, .9][this.help]) { this.fallen = 'air'; this.salto = this.lean > 1 ? 'przód' : 'tył'; this.flipV = this.lean > 1 ? 2 : -2; this.mode = null; }
        this.lean = clamp(this.lean, -.26, 1.26); this.tgt = this.lean;
      } else {
      const aL = 78 * (this.tgt - this.lean) - (11 + 4 * qd) * this.leanV + qd * (7 * (this.lean - this.opt) + gust * 1.1); this.leanV += aL * dt; this.lean = clamp(this.lean + this.leanV * dt, -.1, 1.15); }
      // przechył boczny: boczny wiatr na nartach w V, odruch prostujący i ruch gracza
      const auto = 12, aR = qd * cw * 1.5 - auto * this.roll - 3.6 * this.rollV; this.rollV += aR * dt; this.roll = clamp(this.roll + this.rollV * dt, -1, 1);
      this.rollMax = Math.max(this.rollMax || 0, Math.abs(this.roll)); this.wob += Math.abs(this.lean - old) * (T > 1 ? 1 : 0);
      this.dev = this.lean - this.opt; const d = Math.max(0, Math.abs(this.dev) - this.dead) / this.tol, m = Math.pow(Math.min(d, 2.2), 1.5) * clamp((T - .25) / .7, 0, 1); if (T > .8) { this.devSum += Math.min(1.5, d) * dt; if (this.landT < 0) this.devSg = (this.devSg || 0) + this.dev * dt; }
      // lądowanie
      if (this.landT < 0 && T > .5 && !this.fallen && (inp.tele || inp.both)) { this.landT = 0; this.mode = inp.both ? 'both' : 'tele'; this.leg = inp.tele; } else if (this.mode === 'tele' && inp.both && this.landT < .2) this.mode = 'both'; // drugi przycisk zaraz po pierwszym: dwie nogi
      let pose = 0; if (this.landT >= 0) { this.landT += dt; pose = clamp(this.landT / .35, 0, 1); }
      const build = .35 + .65 * clamp(T / .9, 0, 1), fwd = this.dev > 0;
      const kL = .00560 * this.p.lift * this.nos * this.aiE.nos * this.stL * build * (1 - (human && fwd ? .27 : .17) * m) * (1 - .22 * pose) * (1 - .3 * this.roll * this.roll);
      const kD = .00360 * this.stD * (1 + (fwd ? .08 : .3) * m) * (1 + .45 * pose) * (1.35 - .35 * build);
      const rx = this.vx + w * .9, ry = this.vy - w * .2, V = Math.hypot(rx, ry);
      this.vx += (-kD * V * rx - kL * V * ry) * dt; this.vy += (-G - kD * V * ry + kL * V * rx) * dt;
      this.x += this.vx * dt; this.y += this.vy * dt; this.ang = Math.atan2(this.vy, this.vx); this.sideV += (Math.sin(this.roll) * 3.2 + cw * .12 - this.sideV * .8) * dt; this.side = clamp(this.side + this.sideV * dt, -6, 6);
      // zbyt głębokie pochylenie: utrata równowagi w locie
      this.tip = Math.max(0, (this.tip || 0) + (!human && this.dev > .42 && T > 1 ? dt : -dt * 2)); if (this.tip > .55) { this.fallen = 'air'; this.mode = null; }
      const g = this.p.ground(this.x); if (this.y <= g.y && this.x > 1) this.touch(g);
    }
    touch(g) {
      this.landed = true; this.phase = 'run'; this.y = g.y; this.d = this.rawDist = this.p.dist(this.x); this.dist = Math.max(0, Math.round(this.d * 2) / 2); this.landAt = this.t;
      const vn = this.vn = -(this.vy * Math.cos(g.b) + this.vx * Math.sin(g.b)); this.v = this.vx * Math.cos(g.b) - this.vy * Math.sin(g.b); this.ang = -g.b;
      const T = this.landT, lim = (this.mode === 'tele' ? 5.6 : 6.7) + ((this.j.land || 75) - 75) * .012, over = Math.max(0, vn - lim + .9);
      let ded = 0, kick = .035 + over * .12 + Math.abs(this.roll) * .5 + (this.o.help == null ? 0 : Math.max(0, Math.abs(this.dev) - .12) * .5), txt;
      if (this.fallen) { txt = 'Upadek'; }
      else if (!this.mode) { ded = 3; kick += .22 + over * .2; txt = 'Bez telemarku'; if (vn > 4.6) this.fallen = 'land'; }
      else if (this.mode === 'both') { ded = 3; kick += T < .1 ? .1 : 0; txt = 'Na dwie nogi'; }
      else if (T < .1) { ded = 2; kick += .2; txt = 'Spóźniony telemark'; if (vn > 4.9) this.fallen = 'land'; }
      else if (T < .22) { ded = 2; kick += .08; txt = 'Spóźniony telemark'; }
      else { const e = T < .32 ? (.32 - T) * 6 : T > .72 ? Math.min(1, (T - .72) * 1.6) : 0; ded = e + over * .55; txt = e < .35 && over < .5 ? 'Czysty telemark' : T > .72 ? 'Za wczesny telemark' : 'Niepewny telemark'; }
      if (vn > lim + 1.1) this.fallen = 'land';
      this.landDed = Math.min(5, ded); this.landTxt = this.fallen ? 'Upadek' : txt; this.balV = kick * (this.r() < .5 ? -1 : 1) * (this.help === 2 ? .6 : 1); this.runT = 0;
      const w = this.windS; this.windAvg = w.length ? w.reduce((a, b) => a + b, 0) / w.length : 0;
    }
    run(dt, inp) {
      this.runT += dt; const g = this.p.ground(this.x);
      const brake = this.p.dist(this.x) > this.p.flatD + 25 ? 5.5 : 0, fr = this.fallen ? 4.5 : .3;
      this.v = Math.max(0, this.v + (G * Math.sin(g.b) - fr - .0035 * this.v * this.v - brake) * dt); this.x += this.v * Math.cos(g.b) * dt; const n = this.p.ground(this.x); this.y = n.y; this.ang = -n.b;
      if (!this.fallen && this.runT < 2.6) { // równowaga po lądowaniu: 0,5 = środek
        if (inp.lean != null) this.tgt = clamp(inp.lean, 0, 1); else { if (this.runT < .1) this.tgt = .5; this.tgt += (.5 - this.tgt) * dt * 5; } if (inp.dl) this.tgt = clamp(this.tgt + inp.dl * dt * 3.2, 0, 1); if (inp.ds) this.tgt = clamp(this.tgt + inp.ds * .55, 0, 1);
        this.roll *= 1 - Math.min(1, dt * 3); this.side += this.sideV * dt * Math.max(0, 1 - this.runT);
        this.balV += (this.bal * (this.o.help == null ? 1.25 : [1.25, .95, .55][this.help]) - (this.tgt - .5) * 2.4 - this.balV * .55) * dt; this.bal += this.balV * dt * 1.6; this.maxBal = Math.max(this.maxBal, Math.abs(this.bal));
        if (Math.abs(this.bal) > 1) this.fallen = 'run';
      } else this.bal *= 1 - dt * 2;
      if (this.v < .4 || this.p.dist(this.x) > this.p.endD || this.runT > 14) { this.done = true; }
    }
    // pełny przebieg bez grafiki
    static auto(h, o) { const s = new Jump(h, o); while (!(s.landed && (s.runT > 2.7 || s.fallen)) && s.t < 60) s.step(DT, s.ai()); return s.result(); }
    // ile metrów kosztowało odbicie, a ile prowadzenie lotu: ten sam skok powtórzony bez błędów
    losses() { const o = this.o, run = q => { const s = new Jump(this.h, { j: o.j, gate: o.gate, wind: o.wind, seed: o.seed, ice: o.ice, perfect: true, fixQ: q }); while (!s.landed && s.t < 60) s.step(DT, s.ai()); return s.rawDist; }; const a = run(this.imp(this.takeQ)), b = run(1); return { take: Math.max(0, b - a), fly: a - this.rawDist, dir: (this.devSg || 0) / Math.max(1, this.air) }; }
    result() {
      const h = this.h, p = this.p, o = this.o, mv = meter(h), d = this.dist, r = rng((o.seed || 1) + 77);
      const flight = clamp(this.devSum / Math.max(1, this.air) * 2.6 + Math.max(0, this.wob - .5) * (o.help == null ? .7 : .25) + Math.max(0, Math.abs(this.rollMax || 0) - .22) * 2 + (this.landT > .9 ? .5 : 0), 0, 5), out = this.fallen ? 7 : clamp((this.maxBal - .28) * 3.4, 0, 3);
      const land = this.fallen ? 5 : this.landDed, base = 19.6 - Math.min(.6, Math.max(0, (h.K - d) * .035)) - flight - land - out;
      const judges = Array.from({ length: 5 }, () => clamp(Math.round((base + (r() - .5) * .9) * 2) / 2, 0, 20)), so = [...judges].sort((a, b) => a - b);
      const style = so[1] + so[2] + so[3], distP = +((h.K >= 180 ? 120 : 60) + (d - h.K) * mv).toFixed(1);
      const windP = o.comp === false ? 0 : +(-this.windAvg * (this.windAvg > 0 ? p.headF : p.tailF)).toFixed(1);
      const ref = o.refGate == null ? o.gate : o.refGate, jury = o.juryGate == null ? o.gate : o.juryGate; let gateP = (ref - jury) * .5 * p.gateF, lost = false;
      if (o.gate < jury) { if (d >= h.HS * .95) gateP += (jury - o.gate) * .5 * p.gateF; else lost = true; }
      gateP = o.comp === false ? 0 : +gateP.toFixed(1);
      return { dist: d, distP, judges, style, windP, gateP, coachLost: lost, wind: this.windAvg, gate: o.gate, kmh: this.kmh, fallen: !!this.fallen, salto: this.salto, landTxt: this.landTxt, takeErr: this.takeErr, takeQ: this.takeQ, vn: this.vn, landT: this.landT, total: Math.max(0, +(distP + style + windP + gateP).toFixed(1)), ded: { flight, land, out } };
    }
  }

  // zapis ruchów gracza: tylko kroki, w których coś zrobił. Z niego ten sam skok odtworzy powtórka u innych i serwer gry online.
  const pack = rec => { const e = []; rec.forEach((i, n) => { if (i.go || i.tele || i.both || i.dl || i.dm) e.push([n, i.go ? 1 : 0, i.tele || 0, i.both ? 1 : 0, i.dl || 0, i.dm || 0]); }); return { n: rec.length, e }; };
  // bez zapisu skacze komputer; zwraca skok i pełną listę wejść krok po kroku
  function play(h, o, rec) {
    const s = new Jump(h, o), inputs = []; let k = 0; if (rec && (!Array.isArray(rec.e) || rec.e.length > 7200)) return null; const E = rec && rec.e, num = v => typeof v === 'number' && isFinite(v) ? v : 0;
    while (!(s.landed && (s.runT > 2.7 || (s.fallen && s.runT > 1.4))) && !s.done && inputs.length < 7200) {
      let i; if (!E) i = s.ai(); else { i = { go: 0, tele: 0, both: 0, dl: 0, dr: 0, dm: 0, ds: 0, lean: s.phase === 'run' ? .5 + clamp(s.bal * .9 + s.balV * .3, -.5, .5) : null }; const q = E[k]; if (q && q[0] === inputs.length) { k++; i.go = q[1] ? 1 : 0; i.tele = q[2] === 2 ? 2 : q[2] ? 1 : 0; i.both = q[3] ? 1 : 0; i.dl = Math.sign(num(q[4])); i.dm = clamp(num(q[5]), -.2, .2); } }
      inputs.push(i); s.step(DT, i);
    }
    return s.landed ? { s, inputs } : null;
  }

  // losowy rozkład wiatru na zeskoku: różnica góra-dół i osobno strefa środkowa, średnio zero
  const windProf = amp => { const r = Math.random, a = gauss(r) * amp, b = gauss(r) * amp * .7, P = [0, .25, .5, .75, 1].map(q => a * (1 - 2 * q) + b * (1 - 4 * Math.abs(q - .5)) + gauss(r) * amp * .2), m = P.reduce((s, v) => s + v, 0) / 5; return P.map(v => Math.round(clamp(v - m, -1.8, 1.8) * 100) / 100); };

  // rozkład wynikający z ustawionych warunków: losowy, równy albo własny (próg, środek, dół)
  const condProf = c => { if (c.wmode === 'eq') return null; if (c.wmode === 'own' && c.own) { const [a, b, d] = c.own, P = [a, (a + b) / 2, b, (b + d) / 2, d], m = P.reduce((s, v) => s + v, 0) / 5; return P.map(v => v - m); } return windProf(.3 + .7 * (c.gust || 0)); };

  // Belka jury: najwyższa, z której czołowy zawodnik nie przekracza rozmiaru skoczni
  function juryGate(h, wind, top, ice) {
    const p = build(h); let g = clamp(p.baseGate + 8, 1, p.gates);
    for (; g > 1; g--) { const s = new Jump(h, { j: { r: top || 95, fly: 0, land: 80 }, gate: g, wind: { mean: wind.mean + wind.gust * .35, gust: 0, cross: 0, prof: wind.prof }, seed: 1, perfect: true, ice }); while (!s.landed && s.t < 60) s.step(DT, s.ai()); if (s.rawDist <= h.HS + (p.fly ? -2 : 1)) break; }
    return g;
  }
  root.SIM = { TK, takeErr, HOLD, build, Jump, juryGate, windProf, condProf, pack, play, meter, rng, gauss, clamp, lerp, DT, RAD };
})(typeof window !== 'undefined' ? window : globalThis);
