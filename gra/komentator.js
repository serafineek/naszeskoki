// Komentator: dobiera kwestie do tego, co dzieje się na skoczni, i odtwarza nagrania głosu.
// Głos jest syntetyczny i zaprojektowany od zera z opisu słownego (VoxCPM2, licencja Apache 2.0). Nie naśladuje żadnej osoby.
// Nagrania (komentator-glosy.js) wczytują się w tle i tylko wtedy, gdy komentator jest włączony.
(function (root) {
  const PACKS = ['komentator-glosy.js'], GAP = .1;
  Sound.DEF.kom = .9; Sound.NAMES.kom = 'Komentator'; // własny suwak głośności obok pozostałych
  const V = root.KOM_GLOSY = root.KOM_GLOSY || {}, chance = p => Math.random() < p;
  let snd = null, isOn = () => false, asked = false, N = {}, last = {}; // N: ile wariantów ma kwestia
  let Q = [], cur = null, seq = 0, pri = 0, ducked = false;
  const K = { cache: new Map(), log: null };

  // ---------- nagrania ----------
  function load() { if (asked || !isOn()) return; asked = true; (function next(i) { if (i >= PACKS.length) return; const e = document.createElement('script'); e.src = PACKS[i]; e.onload = e.onerror = () => { N = {}; next(i + 1); }; document.head.append(e); })(0); }
  const count = k => { if (N[k] == null) { let n = 0; while (V[k + '.' + n]) n++; N[k] = n; } return N[k]; };
  // losowy wariant, nigdy dwa razy z rzędu ten sam
  const pick = k => { const n = count(k); if (!n) return null; let i = Math.random() * n | 0; if (n > 1 && i === last[k]) i = (i + 1) % n; last[k] = i; return k + '.' + i; };
  function buffer(id) { // dekodowane dopiero przy użyciu, w pamięci zostaje kilkanaście ostatnich
    const C = K.cache; if (C.has(id)) { const p = C.get(id); C.delete(id); C.set(id, p); return p; }
    const s = atob(V[id]), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
    const p = new Promise((ok, no) => { const r = snd.c.decodeAudioData(a.buffer, ok, no); if (r && r.catch) r.catch(no); }).catch(() => null); C.set(id, p); if (C.size > 16) C.delete(C.keys().next().value); return p;
  }

  // ---------- kolejka ----------
  const duck = on => { if (!snd || !snd.c || on === ducked) return; ducked = on; const v = snd.isOn() ? snd.vol.kib : 0; snd.g.kib.gain.setTargetAtTime(v * v * (on ? .45 : 1), snd.c.currentTime, on ? .08 : .35); }; // kibice cichną, gdy mówi
  function hush(tc) { seq++; Q = []; pri = 0; if (cur) { const o = cur, t = snd.c.currentTime; cur = null; o.g.gain.setTargetAtTime(0, t, tc || .05); try { o.s.stop(t + (tc || .05) * 6); } catch (e) { } } duck(false); }
  // keys: kwestie po kolei; p: ważność. Ważniejsza przerywa mniej ważną, równa lub mniej ważna przepada, chyba że add
  function say(keys, p, add) {
    if (!snd || !snd.c || !isOn() || !snd.isOn()) return false; const ids = keys.filter(Boolean).map(pick).filter(Boolean); if (!ids.length) return false;
    const busy = cur || Q.length; if (busy && !add && p <= pri) return false; if (busy && !add) hush();
    pri = Math.max(p, busy && add ? pri : 0); const idle = !cur && !Q.length; ids.forEach(id => Q.push(id)); ids.forEach(buffer); if (K.log) K.log.push([+(K.now || 0).toFixed(2), ...ids]); if (idle) step(seq); return true;
  }
  function step(n) {
    if (n !== seq || cur) return; const id = Q[0]; if (!id) { pri = 0; duck(false); return; }
    buffer(id).then(b => {
      if (n !== seq || cur) return; Q.shift(); if (!b) return step(n);
      const c = snd.c, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; f.type = 'highshelf'; f.frequency.value = 3200; f.gain.value = 7; // wspólny tor dźwięku ścina górę, a mowa jej potrzebuje
      s.connect(f).connect(g).connect(snd.g.kom); const o = cur = { s, g, id }; duck(true); s.onended = () => { if (cur === o) { cur = null; setTimeout(() => step(n), GAP * 1000); } }; s.start();
    });
  }

  // ---------- co powiedzieć ----------
  let P = null, st = null, evSeen = null, stage = '', hillSeen = '', final = null, touring = false, greet = false;
  const welcome = (h, ev) => ['sk_' + h.id, ev ? ev.type === 'team' ? 'druzyny' : ev.stage === 'Q' ? 'kwal' : ev.type === 'ko' ? 'ko' : null : null];
  function intro(s) {
    const o = P.o, ev = P.ev, l = []; let hello = greet; greet = false;
    if (ev ? ev !== evSeen : hillSeen !== P.h.id) { l.push(...welcome(P.h, ev)); hello = true; }
    if (ev) { if (ev.stage === '2' && (stage !== '2' || ev !== evSeen)) l.push('seria2'); evSeen = ev; stage = ev.stage; } hillSeen = P.h.id;
    if (ev && ev.stage === '2' && ev.idx === ev.order.length - 1 && final !== ev) { final = ev; l.push('ostatni'); }
    if (ev || hello) l.push('kraj_' + o.j.nat); // w treningu wystarczy przedstawić się raz
    if (!hello && chance(.3)) { if (Math.abs(o.wind.mean) > 1.1) l.push('wiatr'); else if ((P.cond || {}).snow > .4) l.push('snieg'); }
    if (l.length) say(l, 1, true); st.hello = hello;
  }
  function takeoff(s) {
    const e = s.takeErr, q = s.takeQ; if (e == null) return; // brak odbicia rozstrzyga się chwilę za progiem
    st.tk = 1; say([q > .93 ? 'prog_super' : q > .6 ? 'prog_ok' : e > 0 ? 'prog_wczesnie' : 'prog_pozno'], 3);
  }
  // przewidywana odległość: kopia skoku dolatuje do ziemi prowadzona przez komputer; oryginału (także jego losowości) nic nie rusza
  function guess(s) { const q = Object.assign(Object.create(Object.getPrototypeOf(s)), s); q.o = Object.assign({}, s.o, { help: null }); q.windS = s.windS.slice(); q.r = () => .5; for (let i = 0; i < 2400 && !q.landed; i++) q.step(SIM.DT, q.ai()); return q.landed ? q.dist : s.p.dist(s.x); }
  function flight(s) {
    const h = P.h, left = s.tta(), off = Math.abs(s.dev) > .3 || Math.abs(s.roll) > .4; st.fa = s.air;
    if (left < .7) return; // zaraz ląduje, nie zaczynaj zdania
    if (off && !st.wal && s.air > .9) { st.wal = 1; if (say(['lot_walka'], 4)) return; }
    if (cur || Q.length || st.l2 || s.air < 1.1 || st.l1 && s.air < 3.4) return; const d = guess(s);
    if (!st.l1 && s.air > 1.1) {
      st.l1 = 1; const w = s.windNow || 0, k = d > h.HS * .97 ? 'lot_super' : d > h.K * .94 ? 'lot_ok' : 'lot_slabo';
      say([k !== 'lot_super' && Math.abs(w) > 1 && chance(.6) ? (w > 0 ? 'lot_pod' : 'lot_plecy') : k], 3);
    } else if (st.l1 && !st.l2 && s.air > 3.4 && left > 1.7 && d > h.K) { st.l2 = 1; say([h.K >= 180 && d > h.K * 1.05 ? 'lot_mamut' : d > h.HS * .97 ? 'lot_super' : null], 3); }
  }
  function landing(s) {
    const h = P.h, d = s.dist; if (s.fallen) { st.up = 1; if (!st.salto) say(['upadek'], 6); return; }
    const rec = h.rec && d > h.rec[0], k = rec ? 'lad_rekord' : d >= h.HS ? 'lad_hs' : d >= h.K + (h.HS - h.K) * .35 ? 'lad_dobrze' : d >= h.K * .96 ? 'lad_k' : d >= h.K * .8 ? 'lad_krotko' : 'lad_bardzo_krotko', good = d >= h.K;
    const l = [k];
    if (s.landTxt === 'Czysty telemark' && good && chance(.6)) l.push('telemark'); else if (/^(Bez telemarku|Na dwie nogi)$/.test(s.landTxt)) l.push('bez_telemarku');
    st.k = k; say(l, 5);
  }
  function verdict() {
    const r = P.r, n = P.posNow, ev = P.ev, l = []; if (!r || r.fallen) return;
    if (r.judges.some(v => v === 20)) l.push('noty_20'); else if (r.style >= 57 && chance(.7)) l.push('noty');
    if (n && ev && ev.type !== 'team' && ev.stage !== 'Q') { const c = ev.stageRes ? ev.stageRes.length : 9; if (n === 1 && c > 1) l.push('poz_1'); else if (n <= 3 && c > 5) l.push('poz_3'); else if (n <= 10 && c > 14 && chance(.6)) l.push('poz_10'); else if (n > 20 && chance(.5)) l.push('poz_dalej'); }
    else if (n === 1 && ev && ev.idx > 1) l.push('poz_1');
    if (/najdalszy|rekord/i.test(P.extra || '') && st.k !== 'lad_rekord' && !ev) l.push('zyciowka');
    if (l.length) say(l, 5, true);
  }

  // ---------- wejścia z gry ----------
  // co klatkę skoku: moduł sam wykrywa ruszenie, próg, lot, lądowanie, planszę z notami i powtórkę
  K.frame = p => {
    if (!snd) return; if (!isOn()) { if (cur || Q.length) hush(); return; }
    const s = p.s; K.now = s.t; if (p !== P) { if (!touring) hush(.1); touring = false; P = p; st = {}; }
    if (p.pause) { if (!st.pz) { st.pz = 1; hush(); } return; } st.pz = 0;
    if (p.replay) { if (!st.rep) { st.rep = 1; hush(.1); say(['powtorka'], 2); } return; } if (p.shown && st.rep) { st.rep = 0; hush(.1); }
    if (p.tut) return; // samouczek ma własne podpowiedzi
    if (p.wait) { if (!st.in && p.wt > .15) { st.in = 1; intro(s); } return; }
    if (s.phase === 'inrun') { if (!st.go) { st.go = 1; if (!st.hello) say(['rusza'], 1, true); } if (s.take && !st.cut) { st.cut = 1; if (pri < 3) hush(.12); } return; }
    if (s.phase === 'air') { if (!st.air) { st.air = 1; if (pri < 3) hush(.12); } if (!st.tk) { takeoff(s); if (!st.tk && s.air > .28) { st.tk = 1; say(['prog_brak'], 3); } } if (s.fallen === 'air' && !st.salto) { st.salto = 1; say(['salto'], 6); } else if (!s.fallen && s.air > .5) flight(s); return; }
    if (s.phase === 'run') { if (!st.ld) { st.ld = 1; landing(s); } if (s.fallen && !st.up && !st.salto) { st.up = 1; say(['upadek'], 6); } if (p.shown && !st.v) { st.v = 1; verdict(); } }
  };
  // przelot kamery nad skocznią: powitanie, którego pierwszy skok już nie powtórzy
  K.tour = (h, ev) => { if (snd.c) hush(.1); if (say(welcome(h, ev), 1)) { hillSeen = h.id; if (ev) { evSeen = ev; stage = ev.stage; } touring = greet = true; } };
  K.stop = () => { touring = false; if (snd && snd.c) hush(.12); P = null; };
  K.top10 = () => { hush(.1); say(['final10'], 2); };
  // miejsce 3, 2, 1; first: początek ceremonii
  K.podium = (n, first) => { if (first) { hush(.1); say(['podium_wstep', 'podium_' + n], 2); } else { Q = []; say(['podium_' + n], 2, true); } }; // zaległe kwestie przepadają, żeby głos nadążał za obrazem
  K.table = () => { if (pri < 2) hush(.1); say(['tabela', 'koniec'], 2, true); };
  K.say = say; K.hush = hush; K.load = load; K.busy = () => cur ? cur.id : ''; K.guess = guess;
  // snd: obiekt Sound gry; on: czy komentator jest włączony w ustawieniach
  K.init = (s, on) => { snd = s; isOn = on; const go = () => setTimeout(load, 1200); document.readyState === 'complete' ? go() : addEventListener('load', go); };
  // po zmianie ustawienia
  K.toggle = () => { if (!snd) return; if (isOn()) { load(); snd.on(); let n = 0; const t = setInterval(() => { if (++n > 60 || !isOn() || say(['proba'], 2)) clearInterval(t); }, 150); } else if (snd.c) hush(); };
  const pv = Sound.prototype.preview; Sound.prototype.preview = function (n) { if (n !== 'kom') { if (snd && snd.c) hush(); return pv.call(this, n); } this.on(); load(); hush(); if (!say(['proba'], 2)) setTimeout(() => say(['proba'], 2), 900); };
  root.Komentator = K;
})(window);
