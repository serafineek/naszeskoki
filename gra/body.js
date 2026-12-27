/* Ciało skoczka: każdy staw to masa na sprężynie. Mięśnie ciągną do pozy, a przeciążenia, wiatr i lądowanie ją zaburzają. */
(function (root) {
  const RAD = Math.PI / 180;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  // [częstość własna 1/s, tłumienie]: biodra mocne, ręce i szyja luźne
  const JOINT = { hx: [13, .62], hy: [13, .58], to: [12, .55], s1: [9.5, .36], s2: [8.2, .32], nk: [11, .55], dl: [12, .75], dr: [12, .75], yaw: [8, .6], roll: [8, .6], azL: [9, .38], azR: [8.3, .38], aoL: [8.6, .42], aoR: [8, .42], elL: [10, .4], elR: [9.2, .4], lat: [7.5, .42],
    tipL: [14.5, .13], tipR: [13.6, .13], endL: [25, .10], endR: [23.5, .10], talL: [17, .15], talR: [18, .15], skL: [8.5, .3], skR: [7.8, .3], bow: [9, .3], gap: [8, .6], twL: [8, .6], twR: [8, .6], ny: [6, .7], ty: [6, .7] }; // narty: dziób, sam czubek, tył, obrót w kostce
  const LEG = { hx: 1, hy: 1, to: 1 }; // przy wybiciu uda i biodra pracują gwałtownie
  const pose = o => { const p = Object.assign({ hx: 0, hy: .8, to: 0, s1: 0, s2: 0, nk: 0, dl: 0, dr: 0, yaw: 0, roll: 0, az: 0, ao: .15, el: .1, lat: 0, tip: 0, end: 0, tal: 0, sk: 0, bow: 0, gap: 0, tw: 0, ny: 0, ty: 0 }, o); for (const k of ['az', 'ao', 'el', 'tip', 'end', 'tal', 'sk', 'tw']) { p[k + 'L'] = p[k]; p[k + 'R'] = p[k]; delete p[k]; } return p; };
  const mix = (a, b, t) => { const o = {}; for (const k in a) o[k] = lerp(a[k], b[k], t); return o; };

  const SIT = pose({ hx: -.27, hy: .52, to: .18, s1: -.16, s2: -.18, nk: .05, az: -.06, ao: .46, el: .30 });
  // zejście z belki: chwyt i pochylenie, wypchnięcie rękami, jazda w półprzysiadzie, dopiero potem niska pozycja
  const GRIP = pose({ hx: -.25, hy: .52, to: -.34, s1: -.17, s2: -.19, nk: .62, az: -.16, ao: .24, el: .5 });
  const SHOVE = pose({ hx: -.13, hy: .535, to: -.74, s1: -.17, s2: -.19, nk: .82, az: -.45, ao: .24, el: .1 });
  const RIDE = pose({ hx: -.12, hy: .515, to: -.98, s1: -.16, s2: -.19, nk: .98, az: .02, ao: .22, el: .22 });
  // ręka na belce: kąty barku i łokcia, przy których dłoń leży dokładnie na belce
  function grab(s, x) {
    const c1 = x.to, c2 = c1 + x.s1, c3 = c2 + x.s2, sx = -.17 * Math.sin(c1) - .16 * Math.sin(c2) - .15 * Math.sin(c3), sy = .17 * Math.cos(c1) + .16 * Math.cos(c2) + .15 * Math.cos(c3);
    const dx = -.30 - (s.gateU - s.u) - x.hx - sx, dy = .47 - x.hy - sy, far = Math.hypot(dx, dy), D = clamp(far, .2, .635), el = Math.acos(clamp((D * D - .28 * .28 - .36 * .36) / (2 * .28 * .36), -1, 1));
    return { far, el, az: Math.atan2(dx, -dy) - Math.atan2(.36 * Math.sin(el), .28 + .36 * Math.cos(el)) - c3 };
  }
  const TUCK = pose({ hx: -.16, hy: .50, to: -1.17, s1: -.17, s2: -.20, nk: 1.08, az: .10, ao: .11, el: .10 });
  const LOAD = pose({ hx: -.07, hy: .40, to: -1.30, s1: -.16, s2: -.19, nk: 1.16, az: -.05, ao: .12, el: .08 }); // tuż przed progiem: biodra w dół i do przodu, nogi jak ściśnięta sprężyna
  const PUSH = pose({ hx: .31, hy: .93, to: -.70, s1: -.04, s2: .02, nk: .60, az: -.34, ao: .15, el: .05 });
  const TWO = pose({ hx: -.05, hy: .64, to: -.36, s1: -.09, s2: -.08, nk: .28, yaw: .02, az: -.2, ao: .95, el: .2 });
  const tele = (leg, hy) => pose({ hx: .02, hy: hy || .69, to: -.07, s1: -.03, s2: -.03, nk: .06, dl: leg === 2 ? -.42 : .40, dr: leg === 2 ? .40 : -.42, ao: 1.3, el: .18 });
  const STAND = pose({ hx: .02, hy: .84, to: -.16, s1: -.04, s2: -.04, nk: .12, dl: .06, dr: -.06, yaw: .05, ao: .4, el: .2 });

  let IT = 0, CHR = null, ST = DATA.STYLE; // styl skoczka, którego ciało jest teraz liczone
  function flight(s) { // ułożenie w locie: tułów prowadzi, nogi idą za nim, plecy i kolana pracują cały czas
    const first = 1 - smooth((s.air - .6) / 1.5), l = clamp(s.lean, -.1, 1.1) + .24 * first, b = clamp((s.bend || 0) * 1.7 + (s.leanV || 0) * .10, -.3, .3), open = smooth(s.air / .7), t = s.t, q = clamp((s.vx * s.vx + s.vy * s.vy) / 650, 0, 1.5);
    // kąty jak w pomiarach zawodników: noga do narty od ok. 40 stopni po progu do ok. 25 w połowie lotu, biodra zgięte do 150-160, plecy lekko zaokrąglone
    const gap = Math.max(ST.gap * RAD, Math.asin(clamp((1.07 * Math.sin(ST.v * RAD) - .035) / .888, 0, .5))); // piętki nart nie mogą się skrzyżować
    const th = 1.22 - Math.min(1.02, l - b * .55) + ST.hip * .07 + .010 * Math.sin(t * 2.3) * open, flex = .30 + .18 * (1 - clamp(l, 0, 1)) + .42 * first + ST.hip * .20 - b * 1.35, wave = open * .05, R = .888 - Math.abs(b) * .13;
    const ch = th - flex + wave * Math.sin(t * 2.1);
    return pose({ hx: Math.cos(th) * R, hy: .1 + Math.sin(th) * R, to: ch + .20 - 1.57 + wave * .4 * Math.sin(t * 2.1), s1: -.10 - b * .5 + wave * Math.sin(t * 2.1 - .9), s2: -.10 - b * .6 + wave * 1.2 * Math.sin(t * 2.1 - 1.8), nk: clamp(1.17 - ch, .1, 1.08), yaw: ST.v * RAD * open, roll: ST.edge * RAD * open, gap: gap * open, az: .05 + b * 1.0 + ST.arms * .1, ao: .17 + ST.arms * .5, el: .10 + Math.abs(b) * .4, lat: -(s.roll || 0) * .6 + .05 * open * Math.sin(t * 1.5), tip: .10 * q * open * (1 - .5 * smooth((l - .75) / .3)), end: .02 * q * open, tal: .045 * q * open, sk: b * .22 + ST.pitch * RAD, bow: .012 + b * .06 });
  }
  const UPR = pose({ hx: -.05, hy: .80, to: -.42, s1: -.10, s2: -.12, nk: .45, az: .10, ao: .45, el: .30 }), stood = s => smooth((s.t - s.takeT - .3) / .4); // po zbyt wczesnym odbiciu skoczek jedzie wyprostowany
  function target(s) {
    if (s.phase === 'inrun') {
      const T = s.t, sit = T ? SIT : Object.assign({}, SIT, { to: SIT.to + .035 * Math.sin(IT * 1.3), s2: SIT.s2 + .04 * Math.sin(IT * 1.3 - .8), nk: SIT.nk + .10 * Math.sin(IT * .7), hy: SIT.hy + .004 * Math.sin(IT * 1.3) });
      let b = mix(sit, GRIP, smooth(T / .38)); b = mix(b, SHOVE, smooth((T - .28) / .42)); b = mix(b, RIDE, smooth((T - .62) / .5)); b = mix(b, TUCK, smooth((T - 1.0) / 1.1)); const E = s.take ? Math.min(1, s.ext * 1.15) : 0; if (s.v > 10) b = mix(b, LOAD, smooth((.75 - s.u / s.v) / .45)); const t = mix(b, s.takeT == null ? PUSH : mix(PUSH, UPR, stood(s)), E), P = s.take ? Math.sin(Math.PI * Math.min(1, s.ext * .8 + .12)) : 0; for (const n of ['L', 'R']) { t['tip' + n] += P * .20; t['end' + n] += P * .08; t['tal' + n] += P * .24; } t.bow += P * .045; /* narta wygina się pod stopą */ const k = (s.tuck || 0) * (1 - s.ext); t.hy -= k * .07; t.to -= k * .07; t.s2 -= k * .08; t.nk += k * .1; return t;
    }
    if (s.phase === 'air') {
      let q = flight(s); if (s.air < .55) q = mix(mix(LOAD, s.takeT == null ? PUSH : mix(PUSH, UPR, s.take && s.take.dt > .4 ? stood(s) : 0), s.take ? smooth(s.take.dt > 0 ? s.ext + s.air * 7 : (s.air + s.take.dt) * 7) : .7 * smooth(s.air * 2.4)), q, smooth((s.air - .04) / .42));
      if (s.fallen) { const w = Math.sin(s.t * 7); q = mix(q, pose({ hx: .1, hy: .62, to: -.5 + w * .3, s1: -.25, s2: -.25, nk: .3, dl: .22 * w, dr: -.22 * w, yaw: .3, roll: .3 * w, ao: 1.35, el: .7 }), clamp((s.flip ? Math.abs(s.flip) : 1) * .8, 0, 1)); q.azL = w * .9; q.azR = -w * .9; }
      return s.landT >= 0 ? mix(q, s.mode === 'both' ? Object.assign({}, TWO, { hy: .75 }) : tele(s.leg, .77), smooth(s.landT / .46)) : q; // nogi sięgają śniegu, żeby miały z czego się ugiąć
    }
    if (s.fallen) { const d = clamp(s.v / 14, 0, 1), w = Math.sin(s.runT * 7) * d, q = pose({ hx: -.25, hy: .28, to: .45 + w * .2, s1: -.15 + w * .15, s2: -.12, dl: .45 + w * .15, dr: -.2 - w * .1, yaw: .5, ao: 1.25, el: .6, nk: .2, lat: w * .3 }); q.azL = 1.1 + w * .5; q.azR = .9 - w * .6; return q; }
    const up = smooth((s.runT - .25) / 1.1), q0 = s.mode === 'both' ? TWO : s.mode === 'tele' ? tele(s.leg, lerp(.60, .70, up)) : mix(TWO, STAND, .35), q = mix(q0, STAND, smooth((s.runT - 1.35) / 1.5)), b = clamp(s.bal, -1, 1), wv = clamp(s.v / 28, 0, 1), n1 = Math.sin(s.t * 4.1), n2 = Math.sin(s.t * 3.1 + 1); q.hy += n1 * .010 * wv; q.to += n2 * .025 * wv; q.aoL += n2 * .07 * wv; q.aoR += n1 * .07 * wv; q.azL += n1 * .05 * wv; q.azR += n2 * .05 * wv; /* kolana i ręce stale pracują na nierównościach */ // ręce i tułów łapią równowagę
    q.aoL += b * .75; q.aoR -= b * .75; q.lat -= b * .4; q.azL += b * .25; q.azR -= b * .25;
    if (CHR && s.mode !== 'both') { const g = smooth((s.runT - 1.7) / .5) * (1 - smooth((s.runT - 5.4) / .8)); if (g > 0 && s.dist >= CHR.min) { const c = cheerPose(CHR.id, s.runT - 1.7, true); for (const k of UPPER) q[k] = lerp(q[k], c[k], g); q.ty = -.7 * g; q.ny -= .3 * g; } } // cieszynka na wybiegu, dopiero gdy skoczek jedzie już pewnie; tułów obraca się do kamery
    return q;
  }

  // ---------- cieszynki ----------
  // postawa wyjściowa: stoi prosto i oddycha. Każda cieszynka zmienia ją w czasie: q to poza, t czas, e siła gestu 0..1
  // ao podnosi rękę w bok, az do przodu, el zgina łokieć, tw obraca ramię tak, że przedramię idzie do góry, up odrywa od ziemi, turn obraca całe ciało
  const HERO = pose({ hx: 0, hy: .925, to: -.03, s1: -.02, s2: .03, nk: .02, yaw: .05, az: .04, ao: .34, el: .42 });
  const arm = (q, k, e, o) => { for (const n in o) q[n + k] = lerp(q[n + k], o[n], e); }, both = (q, e, o) => { arm(q, 'L', e, o); arm(q, 'R', e, o); }, sn = Math.sin;
  const CHEERS = [
    { id: 'gogle', n: 'Poprawa gogli', f(q, t, e, T) { const u = smooth((T - .55) / .55) * (1 - smooth((T - 1.75) / .6)); arm(q, 'R', u, { az: 1.18, el: 2.02, ao: .52 }); } },
    { id: 'spokoj', n: 'Spokój', f(q, t, e) { q.nk += .10 * e * Math.max(0, sn(t * 2.6)); } },
    { id: 'piesc', n: 'Pięść w górę', f(q, t, e) { const p = Math.pow(.5 + .5 * sn(t * 8.5), 1.5); arm(q, 'R', e, { az: 1.9 + .65 * p, ao: .5, el: 1.6 - 1.1 * p }); arm(q, 'L', e, { az: -.1, el: .9, ao: .3 }); q.s2 += .05 * e * p; q.hy -= .02 * e * (1 - p); } },
    { id: 'rece', n: 'Ręce w górę', f(q, t, e) { const b = sn(t * 5); both(q, e, { ao: 2.5 + .06 * b, el: .12, tw: .9 }); q.s2 += .07 * e; q.nk -= .14 * e; q.hy -= .015 * e * (1 + b); } },
    { id: 'fala', n: 'Pozdrowienie kibiców', f(q, t, e) { arm(q, 'R', e, { ao: 2.05, tw: 1.57, el: .55 + .42 * sn(t * 7.5) }); q.ny += .25 * sn(t * 1.6) * e; q.lat += .04 * e; } },
    { id: 'biceps', n: 'Bicepsy', f(q, t, e) { const p = .5 + .5 * sn(t * 5.5); both(q, e, { ao: 1.5, tw: 1.5, el: 1.75 + .35 * p }); q.s2 += .05 * e * p; q.ny += .3 * e * sn(t * 1.4); } },
    { id: 'serce', n: 'Serce nad głową', f(q, t, e) { both(q, e, { ao: 2.02, tw: 1.57, el: 1.86 }); q.lat += .09 * e * sn(t * 2.6); } },
    { id: 'klask', n: 'Klaskanie nad głową', f(q, t, e) { const p = .5 + .5 * sn(t * 11); both(q, e, { ao: 2.3 + .18 * p, tw: 1.57, el: .72 + .44 * p }); q.nk -= .1 * e; } },
    { id: 'luk', n: 'Strzał z łuku', f(q, t, e) { const c = t % 2.4, d = smooth((c - .2) / .9), z = smooth((c - 1.45) / .07) * (1 - smooth((c - 1.9) / .4)); arm(q, 'R', e, { ao: 1.5, el: .04, az: .12 }); arm(q, 'L', e, { ao: lerp(1.15, 1.5, d) + z * .1, az: lerp(1.0, .1, d), el: lerp(1.3, 2.25, d) - z * .9, tw: 0 }); q.ny -= .75 * e; q.turn = -.35 * e; } },
    { id: 'skrzydla', n: 'Skrzydła', f(q, t, e) { const b = sn(t * 5.2); q.aoL = lerp(q.aoL, 1.45 + .5 * b, e); q.aoR = lerp(q.aoR, 1.45 + .5 * b, e); q.elL = lerp(q.elL, .35 - .25 * b, e); q.elR = lerp(q.elR, .35 - .25 * b, e); q.twL = q.twR = -.9 * e; q.hy -= .03 * e * (1 + b); } },
    { id: 'taniec', n: 'Taniec', f(q, t, e) { const b = sn(t * 6.4), d = Math.abs(sn(t * 6.4)); arm(q, 'L', e, { az: .75 + .45 * b, el: 1.7, ao: .5 }); arm(q, 'R', e, { az: .75 - .45 * b, el: 1.7, ao: .5 }); q.lat += .16 * b * e; q.hy -= .055 * e * d; q.turn = .28 * e * sn(t * 3.2); q.nk += .08 * e * d; } },
    { id: 'salut', n: 'Salut', f(q, t, e) { arm(q, 'R', e, { ao: 1.35, az: .35, tw: 1.15, el: 2.3 }); arm(q, 'L', e, { ao: .08, az: 0, el: .05 }); q.to += .03 * e; q.nk -= .05 * e; } },
    { id: 'uklon', n: 'Ukłon', f(q, t, e) { const c = t % 3.4, b = smooth((c - .35) / .7) * (1 - smooth((c - 1.9) / .7)) * e; arm(q, 'R', e, { az: .75, ao: .3, el: 2.0, tw: -.6 }); arm(q, 'L', e, { ao: .75, az: -.3, el: .15 }); q.to -= .55 * b; q.s1 -= .18 * b; q.s2 -= .2 * b; q.nk -= .1 * b; q.hx -= .09 * b; } },
    { id: 'podskok', n: 'Podskok', f(q, t, e) { const c = (t * 1.45) % 1, a = clamp((c - .3) / .45, 0, 1), h = Math.sin(Math.PI * a), dip = c < .3 ? sn(Math.PI * c / .3) : c > .75 ? sn(Math.PI * (c - .75) / .25) * .7 : 0; both(q, e, { ao: .9 + 1.6 * h, el: .9 - .7 * h, tw: 1.2 }); q.hy -= .10 * dip * e; q.up = .20 * h * e; q.s2 -= .1 * dip * e; } } ];
  const CH = Object.fromEntries(CHEERS.map(c => [c.id, c]));
  // rywale mają swoje stałe gesty, własny skoczek ma te wybrane przez gracza
  const DEFCH = { pre: 'gogle', top: 'fala', run: 'piesc', pod: 'rece' }, POOLCH = { pre: ['gogle', 'spokoj', 'gogle', 'salut', 'piesc', 'spokoj'], top: ['fala', 'piesc', 'gogle', 'biceps', 'salut', 'rece', 'serce'], run: ['piesc', 'rece', 'fala', 'skrzydla'], pod: ['rece', 'piesc', 'klask', 'podskok', 'biceps', 'rece', 'serce', 'fala'] };
  const cheer = (j, slot) => { if (j && j.ch && CH[j.ch[slot]]) return j.ch[slot]; const id = String(j && j.id || ''); if (id[0] !== 'j') return DEFCH[slot]; const L = POOLCH[slot], n = +id.slice(1) || 0; return L[(n * 7 + slot.length + (slot === 'pod' ? 2 : 0)) % L.length]; };
  // t: czas od pokazania, hold: gest trwa bez przerw (podium, kreator); inaczej powtarza się co kilka sekund
  function cheerPose(id, t, hold) {
    const q = Object.assign({}, HERO), b = sn(t * 2.2), T = t % 6.2, e = hold ? smooth((t - .15) / .5) : smooth((T - .35) / .4) * (1 - smooth((T - 3.3) / .6)); q.s2 += b * .012; q.nk -= b * .01; q.aoL += b * .015; q.aoR += b * .015; q.lat = .04 * sn(t * .9); q.ny = 0; q.up = q.turn = 0; (CH[id] || CH.gogle).f(q, hold ? t : T, e, T); return q;
  }
  const UPPER = ['to', 's1', 's2', 'nk', 'lat', 'azL', 'azR', 'aoL', 'aoR', 'elL', 'elR', 'twL', 'twR', 'ny'];
  class Body {
    // look: o ile głowa odwraca się do kamery
    static hero(J, t, id, hold, look) { const q = cheerPose(id, t, hold); q.ny += (look == null ? -.38 : look) + .08 * sn(t * .8); Body.prototype.apply.call(null, J, q); return q; }
    constructor(p, st, flex) { this.p = p; this.o = null; this.st = Object.assign({}, DATA.STYLE, st); this.flex = flex || 1; }
    reset(s) { ST = this.st; CHR = this.ch; this.o = s.o; this.x = target(s); this.w = {}; for (const k in JOINT) this.w[k] = 0; this.time = s.t; this.ph = s.phase; this.A = null; this.load = 0; this.off = 0; if (s.phase === 'inrun' && s.t < .1) { const g = grab(s, this.x); this.x.azL = this.x.azR = g.az; this.x.elL = this.x.elR = g.el; } }
    // przesuwa ciało o tyle czasu, ile minęło w symulacji
    update(s, A) {
      ST = this.st; CHR = this.ch;
      if (this.o !== s.o || s.t < this.time - .001 || s.t > this.time + .5) this.reset(s);
      let dt = s.t - this.time; this.time = s.t; if (s.t === 0 && this.idle) { dt = this.idle; IT += dt; } this.idle = 0; const T = target(s), x = this.x, w = this.w; if (dt <= 0) return x;
      if (this.ph !== s.phase) { // zetknięcie z ziemią: uderzenie ugina nogi, tułów leci w przód, ręce w dół
        if (s.phase === 'run') { const v = clamp(s.vn || 3, 0, 9), f = s.fallen ? 1.6 : 1; w.hy = Math.min(w.hy, 0) * .3 - v * .86; w.to -= v * .20 * f; w.s1 -= v * .09 * f; w.s2 -= v * .10 * f; w.nk += v * .06; w.aoL -= v * .16 * f; w.aoR -= v * .13 * f; w.azL -= v * .10; w.azR -= v * .08; w.tipL += v * .28; w.tipR += v * .25; w.endL += v * .22; w.endR += v * .25; w.talL += v * .15; w.talR += v * .15; } // biodra lecą dalej z prędkością lądowania, wyhamowują je dopiero nogi
        else if (s.phase === 'air') { w.s1 += .7; w.s2 += .9; w.azL += 1.6; w.azR += 1.5; const e = s.take ? 2.3 : .8; w.tipL -= 1.5 * e; w.tipR -= 1.3 * e; w.endL -= 1.2 * e; w.endR -= 1.3 * e; w.talL -= 1.2 * e; w.talR -= 1.3 * e; w.skL -= .5; w.skR -= .4; }
        this.ph = s.phase;
      }
      // siły: ściskanie w łuku najazdu, podmuchy, opór powietrza
      const v = s.v || Math.hypot(s.vx, s.vy), q = clamp(v * v / 650, 0, 1.6), air = s.phase === 'air', inr = s.phase === 'inrun'; let load = 0;
      if (inr && s.u > 1) load = clamp(v * v * (this.p.inrun(s.u + 1).a - this.p.inrun(Math.max(0, s.u - 1)).a) / 2, -4, 12);
      const gust = air ? s.gust || 0 : 0, push = s.take && (inr || air && s.air + s.take.dt < .3), k = push ? 1.7 : s.fallen ? .6 : 1, F = { hy: -load * 1.15, to: -load * .8 + gust * 1.2, s1: -load * .7 + gust * 2.2, s2: -load * .8 + gust * 2.6, nk: -load * .6, bow: load * .1 };
      const f = Math.sin(s.t * 5.1), g = Math.sin(s.t * 4.3 + 1), a = air ? q : inr ? q * .35 : 0; F.aoL = f * a * 3.2; F.aoR = g * a * 3.2; F.azL = g * a * 2.6; F.azR = f * a * 2.6; F.elL = f * a * 2; F.elR = -g * a * 2; if (inr) F.hy += Math.sin(s.t * 6.3) * q * .7; if (air) { 
        // każda narta łapie powietrze osobno: wolne falowanie, szybsze drganie czubka, podmuch
        const n1 = Math.sin(s.t * 8.3) + .7 * Math.sin(s.t * 5.7 + 2), n2 = Math.sin(s.t * 7.6 + 1.3) + .7 * Math.sin(s.t * 6.1), m1 = Math.sin(s.t * 14.5 + 1), m2 = Math.sin(s.t * 13.2);
        const fx = this.flex; F.tipL = (n1 * 1.5 + gust * 5) * q * fx; F.tipR = (n2 * 1.5 + gust * 4.5) * q * fx; F.endL = (m1 * 3 + n2 * 1.5) * q * fx; F.endR = (m2 * 3 + n1 * 1.5) * q * fx; F.talL = n2 * 1.3 * q; F.talR = n1 * 1.3 * q; F.skL = n1 * .6 * q; F.skR = n2 * .6 * q; F.roll = g * q * 1.1; F.s2 += f * q * 1.1; F.hy += n1 * q * .5; F.bow = n2 * q * .25; }
      const A0 = this.A == null ? A : this.A; let dA = A - A0; dA -= Math.round(dA / 6.283185) * 6.283185; this.A = A; const n = Math.max(1, Math.ceil(dt * 240)); dt /= n;
      const soft = s.phase === 'run' && !s.fallen, SK = soft ? lerp(.56, .8, smooth((s.runT - .4) / 1.2)) : 1; // po lądowaniu mięśnie ustępują miękko, z większym tłumieniem
      for (let i = 0; i < n; i++) {
        const t0 = x.to + x.s1 + x.s2, s0 = x.skL + x.skR;
        for (const j in JOINT) { const o = JOINT[j][0], ski = j.length > 4 || j === 'bow', z = soft ? Math.max(JOINT[j][1], ski ? .45 : .74) : JOINT[j][1], O = o * (push && LEG[j] ? 3.6 : soft && !ski ? SK : k); w[j] += (O * O * (T[j] - x[j]) - 2 * z * O * w[j] + (F[j] || 0)) * dt; x[j] += w[j] * dt; }
        const d = clamp(x.to + x.s1 + x.s2 - t0 + dA / n, -.1, .1); x.azL -= d * .45; x.azR -= d * .4; x.nk -= d * .35; if (air) { const r = clamp(dA / n + (x.skL + x.skR - s0) / 2, -.06, .06); x.tipL -= r * .5; x.tipR -= r * .46; x.endL -= r * .3; x.endR -= r * .3; x.talL += r * .4; x.talR += r * .4; x.skL -= dA / n * .3; x.skR -= dA / n * .26; } // ręce i głowa mają bezwładność
      }
      const lim = (j, lo, hi) => { if (x[j] < lo) { x[j] = lo; w[j] = Math.max(0, w[j]); } else if (x[j] > hi) { x[j] = hi; w[j] = Math.min(0, w[j]); } };
      lim('hy', .24, 1); lim('to', -1.6, .9); lim('s1', -.5, .3); lim('s2', -.55, .3); lim('nk', -.4, 1.25); const eM = s.phase === 'run' && !s.fallen ? 2.4 : 1.6, aM = eM > 2 ? 2.7 : 2.4; lim('elL', 0, eM); lim('elR', 0, eM); lim('aoL', .06, aM); lim('aoR', .06, aM); for (const k of ['L', 'R']) { // na śniegu narta leży płasko i może się ugiąć tylko w górę
        const lo = air ? 1 : 0; lim('tip' + k, -.22 * lo, air ? lerp(.5, .2, smooth((s.lean - .7) / .3)) : .5); lim('end' + k, -.2 * lo, .28); lim('tal' + k, -.14 * lo, .3); if (!air) { const e = Math.exp(-dt * n * 18); x['sk' + k] *= e; w['sk' + k] *= e; } else lim('sk' + k, -.2, .2); }
      lim('bow', -.035, .045);
      if (inr && s.t < 1.1 && !this.off) { const g = grab(s, x); if (g.far > .63) { this.off = 1; w.azL = w.azR = w.elL = w.elR = 0; } else { const h = dt * n; for (const k of ['L', 'R']) { w['az' + k] = clamp((g.az - x['az' + k]) / Math.max(h, .008), -3, 3); w['el' + k] = clamp((g.el - x['el' + k]) / Math.max(h, .008), -6, 6); x['az' + k] = g.az; x['el' + k] = g.el; } } } // dłonie trzymają belkę, dopóki sięgają
      return x;
    }
    apply(J, x) {
      J.torso.rotation.set(x.lat * .3, x.ty, x.to); if (J.spine) { J.spine.rotation.set(x.lat * .35, 0, x.s1); J.chest.rotation.set(x.lat * .35, 0, x.s2); } J.neck.rotation.set(-x.lat * .7, x.ny, x.nk);
      J.shoulderL.rotation.set(x.aoL, x.twL, x.azL); J.shoulderR.rotation.set(-x.aoR, -x.twR, x.azR); J.elbowL.rotation.z = x.elL; J.elbowR.rotation.z = x.elR;
      for (const [k, d, y] of [['L', x.dl, x.yaw], ['R', x.dr, -x.yaw]]) {
        const tx = d - x.hx, ty = .1 - x.hy, D = clamp(Math.hypot(tx, ty), .3, .896), a = Math.acos(D / .9), th = Math.atan2(tx, -ty) + a;
        J['thigh' + k].rotation.z = th; J['knee' + k].rotation.z = -2 * a; const sp = k === 'L' ? x.gap : -x.gap; J['thigh' + k].rotation.x = sp; J['ankle' + k].rotation.set(-sp, 0, -(th - 2 * a), 'ZYX'); J['ski' + k].rotation.set(k === 'L' ? -x.roll : x.roll, y, 0); J['ski' + k].rotation.z = x['sk' + k]; if (J['skiF1' + k]) { const t = x['tip' + k], e = x['end' + k], b = x['tal' + k], tw = (k === 'L' ? 1 : -1) * t; J['skiF1' + k].rotation.z = t * .26; J['skiF2' + k].rotation.set(tw * .15, 0, t * .36 + e * .2); J['skiF3' + k].rotation.set(tw * .3, 0, t * .38 + e * .8); J['skiB1' + k].rotation.z = -b * .4; J['skiB2' + k].rotation.z = -b * .6; J['bowT' + k].position.x = x.bow; J['bowS' + k].position.x = -x.bow * .7; }
      }
    }
  }
  Body.CHEERS = CHEERS.map(c => ({ id: c.id, n: c.n })); Body.cheer = cheer; Body.SLOTS = [['pre', 'Przed skokiem'], ['top', 'Najlepsza dziesiątka'], ['run', 'Po skoku'], ['pod', 'Na podium']];
  root.Body = Body;
})(window);
