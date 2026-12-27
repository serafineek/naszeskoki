// Interfejs i pętla gry.
{
  const { BRANDS, STYLE, HILLS, NATIONS, JUMPERS, CAL, CAL_REAL_FROM, hill } = DATA, { Jump, build, DT, clamp } = SIM, { Event, Season } = COMP;
  const $ = s => document.querySelector(s), ui = $('#ui'), hud = $('#hud'), esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'), nf = (v, d = 1) => (+v).toFixed(d).replace('.', ','), sg = v => (v > 0 ? '+' : v < 0 ? '−' : '') + nf(Math.abs(v));

  // ---------- zapis w przeglądarce ----------
  const KEY = 'nasze-skoki-1', S = Object.assign({ help: 1, cam: 'bok', cam2: 0, ms: 1, inv: true, btn: 'dsj', loss: 8, snd: true, kom: true, q: 'auto', custom: [], cups: [], season: null, best: {}, sel: ['j13'], hill: 'zakopane', diff: 0, seen: false, cond: null }, (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } })());
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } };
  if (!S.styles) S.styles = {}; JUMPERS.forEach(j => { j.st0 = j.st; j.brand0 = j.brand; const o = S.styles[j.id]; if (o) { j.st = o.st || j.st; j.brand = o.brand || j.brand; j.ch = o.ch; } }); S.custom.forEach(j => { j.st = j.st || Object.assign({}, STYLE); j.brand = j.brand || BRANDS[0].id; });
  const pool = () => [...JUMPERS, ...S.custom], J = id => pool().find(j => j.id === id);
  if (!S.ctl) { S.inv = true; S.btn = 'dsj'; S.ctl = 1; S.seen = false; }
  if (S.ctl < 2) { S.ctl = 2; if (S.help === 2) S.help = 1; delete S.ga; } // podpowiedzi są tylko w samouczku, domyślny poziom to Normalna // sterowanie: oba przyciski to odbicie, mysz w dół kładzie skoczka
  if (!S.cam2) { S.cam = 'bok'; S.cam2 = 1; }
  S.sel = S.sel.filter(J); if (!S.sel.length) S.sel = ['j13'];
  const defCond = h => ({ wind: 0, gust: .3, cross: 0, snow: 0, fog: 0, ice: 0, gate: 0, light: h.light, comp: true, crowd: 1 });
  const season = () => { if (S.season && !(S.season instanceof Season)) S.season = new Season(S.season); return S.season; };

  const flag = n => { const f = NATIONS[n] || ['', 'h', '#999'], c = f.slice(2); let g = ''; const r = (x, y, w, h, k) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${k}"/>`;
    if (f[1] === 'h') g = c.map((k, i) => r(0, 20 / c.length * i, 30, 20 / c.length + .2, k)).join(''); else if (f[1] === 'v') g = c.map((k, i) => r(30 / c.length * i, 0, 30 / c.length + .2, 20, k)).join('');
    else if (f[1] === 'x') g = r(0, 0, 30, 20, c[0]) + r(8, 0, 6, 20, c[1]) + r(0, 7, 30, 6, c[1]) + r(9.5, 0, 3, 20, c[2]) + r(0, 8.5, 30, 3, c[2]); else if (f[1] === 'o') g = r(0, 0, 30, 20, c[0]) + `<circle cx="15" cy="10" r="5.5" fill="${c[1]}"/>`; else g = r(0, 0, 30, 20, c[0]) + r(12.5, 4, 5, 12, c[1]) + r(9, 7.5, 12, 5, c[1]);
    if (n === 'USA') g += r(0, 0, 13, 11, '#3c3b6e'); if (n === 'CZE') g += '<path d="M0 0L14 10L0 20Z" fill="#11457e"/>'; if (n === 'CAN') g += '<path d="M15 5l3 5-3 5-3-5z" fill="#d80621"/>'; return `<svg class="fl" viewBox="0 0 30 20" preserveAspectRatio="none" role="img" aria-label="${f[0]}">${g}</svg>`; };
  const prof = h => { const p = build(h), a = []; for (let u = p.gateU(p.gates); u > 0; u -= 5) { const q = p.inrun(u); a.push([q.x, q.y]); } a.push([0, 0], [0, -h.s]); for (let d = 4; d < h.HS + 95; d += 6) { const q = p.at(d); a.push([q.x, q.y]); } const x0 = a[0][0], y0 = a[0][1], K = p.at(h.K), k = .36, P = q => ((q[0] - x0) * k).toFixed(1) + ',' + ((y0 - q[1]) * k).toFixed(1); return `<svg viewBox="-3 -3 ${a[a.length-1][0]*k-x0*k+6} ${(y0-a[a.length-1][1])*k+8}" preserveAspectRatio="xMinYMid meet" aria-hidden="true"><path d="M${a.map(P).join('L')}" fill="none" stroke="#141414" stroke-width="2.2"/><circle cx="${(K.x - x0) * k}" cy="${(y0 - K.y) * k}" r="3.4" fill="#d8202f"/></svg>`; };
  const typeN = { ind: 'indywidualny', ko: 'system KO', team: 'drużynowy' };
  let toastT; const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600); };

  // ---------- dźwięk ----------
  S.vol = Object.assign({}, Sound.DEF, S.vol); const snd = new Sound(S.vol, () => S.snd), kom = Komentator; kom.init(snd, () => S.kom);
  const volForm = () => `<div class="vol">${Object.keys(Sound.NAMES).map(k => `<div class="fld"><label for="v-${k}">${Sound.NAMES[k]}</label><input type="range" id="v-${k}" data-vol="${k}" min="0" max="100" step="5" value="${Math.round(S.vol[k] * 100)}"><output>${Math.round(S.vol[k] * 100)}%</output></div>`).join('')}</div>`;
  const volBind = (el, pv) => el.querySelectorAll('[data-vol]').forEach(e => { e.oninput = () => { S.vol[e.dataset.vol] = e.value / 100; e.nextElementSibling.textContent = e.value + '%'; snd.apply(); }; e.onchange = () => { save(); if (pv) snd.preview(e.dataset.vol); }; });

  // ---------- świat ----------
  let W; try { W = new World($('#cv')); } catch (e) { Intro.kill(); $('#loadmsg').textContent = 'Ta przeglądarka nie obsługuje grafiki 3D (WebGL). Włącz akcelerację sprzętową albo otwórz grę w innej przeglądarce.'; throw e; }
  W.low = S.q === 'low'; const dpr = () => devicePixelRatio || 1, prOf = () => S.q === 'low' ? 1 : S.q === 'max' ? Math.max(1.5, Math.min(dpr(), 2)) : Math.min(dpr(), 1.75) * (S.hd === 1 && dpr() < 1.5 ? 1.5 : 1); W.pr = prOf(); W.camMode = S.cam;
  let Z = 1; // na dużym ekranie napisy i panele rosną razem z nim
  const fit = () => { Z = Math.max(1, Math.min(innerWidth / 1600, innerHeight / 800, 3)); document.documentElement.style.setProperty('--z', Z.toFixed(3)); W.size(innerWidth, innerHeight); }; fit(); addEventListener('resize', fit);
  // sponsor zawodów losuje się przy zmianie skoczni i przed każdym konkursem; seed: w pokoju online wszyscy widzą ten sam
  let spKey = '', spUsed = false; const sponsor = (h, seed) => { const k = h.id + '|' + (seed || ''); if (seed ? k === spKey : spKey.startsWith(h.id + '|')) return; spKey = k; spUsed = false; W.plast = Plastron.pick(seed, W.plast); };
  let loaded = ''; const loadHill = (h, c, seed) => { sponsor(h, seed); const k = h.id + W.plast.id + JSON.stringify([c.light, c.snow, c.fog, c.crowd, W.low]); W.pvK = ''; if (k !== loaded) { W.load(h, c); loaded = k; } else W.cond = c; if (!W.rig) W.setJumper(J(S.sel[0]), 0, 'own'); };

  // ---------- pętla ----------
  let warm = 0, play = null, view = 'menu', attract = null, last = 0, acc = 0, slow = .02, slowT = 0, fastT = 0, hdAt = 0, pose = 'lot';
  const P0 = () => play && play.wait;
  const inp = { go: 0, tele: 0, both: 0, up: 0, dn: 0, lf: 0, rt: 0, dy: 0, dx: 0 };
  const snap = s => { s.pv = { x: s.x, y: s.y, ang: s.ang, u: s.u, side: s.side, lean: s.lean, leanV: s.leanV, roll: s.roll, bend: s.bend, tuck: s.tuck, ext: s.ext, landT: s.landT, bal: s.bal, flip: s.flip || 0, air: s.air, runT: s.runT, t: s.t, ank: s.ank }; };
  function tick(now) {
    requestAnimationFrame(tick); const dt = Math.min(.05, (now - last) / 1000 || .016); last = now;
    if (document.hidden) return; if (Intro.on && ++warm > 3) return; if (!Intro.on) warm = 0; stingTick(dt); // pod ekranem startowym świat rysuje tylko kilka klatek na rozgrzewkę
     if (view === 'top' && TOP) return topTick(dt); if (view === 'cer' && CER) return cerTick(dt); if (TOUR && view !== 'przelot') TOUR = null; if (TOUR) { const Q = TOUR; Q.t += dt; W.tour(dt, clamp((Q.t - .5) / (TT - .8), 0, 1)); if (Q.t > TT && TOUR === Q) Q.end(); return; }
    if (S.q === 'auto' && now > 6000) { // jakość dobiera się do komputera: w dół, gdy obraz się tnie, w górę, gdy jest zapas
      slow = slow * .97 + dt * .03; const low = dpr() < 1.5, still = !play || P0();
      if (slow > .042 && ++slowT > 90 && W.pr > .8) { if (S.hd === 1) { S.hd = 2; save(); W.pr = prOf(); } else W.pr = Math.max(.75, W.pr - .35); slowT = 0; slow = .02; fit(); } else if (slow < .036) slowT = 0;
      if (low && !S.hd && slow < .0185 && W.pr === dpr() && still && ++fastT > 300) { fastT = 0; S.hd = 1; save(); W.pr = prOf(); hdAt = now; slow = .016; fit(); }
      else if (S.hd === 1 && hdAt && now - hdAt > 1500 && slow > .0235 && still) { S.hd = 2; save(); hdAt = 0; W.pr = prOf(); fit(); }
    }
    if (play) return frame(dt);
    if (view === 'maker') return W.preview(dt, pose);
    if (!attract || attract.done || attract.runT > 7) { const l = JUMPERS[Math.random() * 40 | 0]; W.setJumper(l, EV && EV.list.includes(l) ? l.bib : 1 + Math.random() * 50 | 0, !!EV && isGold(EV, l)); attract = new Jump(W.h, { j: l, gate: build(W.h).baseGate, wind: { mean: 0, gust: .3, cross: 0 }, seed: Math.random() * 1e9 | 0 }); }
    if (attract.h !== W.h) { attract = null; return; } acc = Math.min(acc + dt, .1); while (acc >= DT) { snap(attract); attract.step(DT, attract.ai()); acc -= DT; } attract.k = acc / DT; W.orbit(dt, attract);
  }
  // gracz steruje, a zapis wejść pozwala odtworzyć identyczny skok w powtórce
  function human(s) {
    const i = { go: inp.go, tele: inp.tele, both: inp.both, dl: 0, dr: 0, dm: 0, ds: 0, lean: null };
    if (s.phase === 'inrun') i.dm = clamp(inp.dy, -.1, .1) + (inp.up - inp.dn) * .01;
    else if (s.phase === 'air') { i.dl = inp.up - inp.dn; i.dm = clamp(inp.dy, -.2, .2); }
    else if (s.phase === 'run') i.lean = .5 + clamp(s.bal * .9 + s.balV * .3, -.5, .5); // po lądowaniu skoczek łapie równowagę sam, zależnie od jakości lądowania
    inp.go = inp.tele = inp.both = inp.dx = inp.dy = 0; return i;
  }
  function frame(dt) {
    const P = play, s = P.s; heroCard(P, dt); kom.frame(P); if (P.replay && !P.pause) direct(P, s); if (P.pause) { W.frame(s, 0, P.cam()); return; }
    if (P.wait) { P.wt += dt; if (P.human ? inp.go : P.wt > .9) { P.wait = false; inp.go = 0; snd.go(); drawHud(); } W.idle = dt; W.frame(s, 1e-4, P.wt < 1.6 && !P.human ? null : P.cam()); return; }
    let sp = P.speed; if (P.slow > 0) { P.slow -= dt; sp *= .5; } // ułamek sekundy zwolnienia przy uderzeniu w próg
    acc = Math.min(acc + dt * sp, .12);
    while (acc >= DT) { acc -= DT; if (s.done) break; const before = s.phase, i = P.replay ? P.rec[P.n++] || s.ai() : P.human ? human(s) : s.ai(); if (!P.replay) P.rec.push(i); snap(s); s.step(DT, i); if (before !== s.phase) phase(s, before); if (s.take && !P.tk0) { P.tk0 = 1; const q = P.q0 = s.o.fixQ != null ? s.o.fixQ : s.phase === 'air' ? s.takeQ : s.quality(SIM.takeErr(s.take.dt)); snd.push(q); W.kick(q); P.slow = q > .3 ? .16 : 0; } if (s.fallen && !P.fell) { P.fell = 1; W.shake = .5; if (s.phase === 'run' && s.runT > .05) snd.land(0, 1); } }
    if (P.human && !P.replay) {
      if (s.phase === 'air' && s.air > .25 && s.takeErr == null && !P.nt) { P.nt = 1; toast('Bez odbicia!'); }
      if (P.guide && s.take && s.take.dt > .4 && !P.et) { P.et = 1; toast('Dużo za wcześnie! Poczekaj na zielone pole.'); }
      if (P.guide && s.phase === 'inrun' && s.v > 5) { const n = Math.ceil((s.u / s.v - SIM.TK) / .32); if (n < (P.bn == null ? 4 : P.bn) && n >= 0 && n < 4) { P.bn = n; snd.tone(n ? 392 : 587, n ? .05 : .12, .35); } } // rytm przed progiem
    }
    s.k = acc / DT; snd.frame(s);
    hudLive(s); W.frame(s, dt * sp, P.cam());
    if (s.phase === 'run' && !P.shown && !P.replay && (s.runT > 2.7 || (s.fallen && s.runT > 1.4))) { P.shown = true; P.end(); }
    if (P.replay && (s.done || P.vcam === 'tv' && s.phase === 'run' && s.runT > (s.fallen ? 3.4 : 2.6))) sting('', () => { if (play === P && P.replay) stopReplay(); });
  }
  // postać skoczka wysuwa się zza planszy z nazwiskiem, po ruszeniu z belki chowa się
  function heroCard(P, dt) {
    const t = !P.replay && !P.shown && !P.pause && $('.tag'); if (!t || (!P.wait && P.s.t > 3.2)) { W.card = null; return; }
    P.hk = clamp((P.hk || 0) + (P.wait || P.s.t < 2.2 ? dt / .6 : -dt / .45), 0, 1); P.ht = (P.ht || 0) + dt; const b0 = t.getBoundingClientRect(), z = innerWidth / (hud.getBoundingClientRect().width || innerWidth), b = { left: b0.left * z, top: b0.top * z }, H = Math.min(250 * Z, innerHeight * (innerWidth < 720 ? .27 : .34)); W.card = { x: b.left, y: innerHeight - b.top, w: H * .82, h: H, k: P.hk, t: P.ht, ch: Body.cheer(P.o.j, 'pre') };
  }
  // ---------- plansza przejściowa jak w transmisji ----------
  let ST = null; const quietMo = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // mid: co się dzieje, gdy plansza zasłania cały ekran
  function sting(sub, mid) {
    if (ST) { if (mid) mid(); return; } const e = document.createElement('div'); e.className = 'sting'; e.innerHTML = `<i></i><i></i><i></i><div><svg viewBox="0 0 120 60" aria-hidden="true"><path d="M8 47L112 30M10 53L114 36" stroke="#fff" stroke-width="4" stroke-linecap="round" fill="none"/><path d="M34 42L58 30L92 19" stroke="#fff" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path d="M84 22L60 33" stroke="#ffd400" stroke-width="5" stroke-linecap="round"/><circle cx="101" cy="14" r="7" fill="#fff"/></svg><b>Nasze Skoki</b>${sub ? `<span>${sub}</span>` : ''}</div>`; document.body.append(e); ST = { e, t: 0, mid }; snd.swish(); stingTick(0);
  }
  function stingTick(dt) {
    if (!ST) return; const q = ST, c = q.e.children; q.t += dt; const E = v => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); };
    if (quietMo) { q.e.style.opacity = q.t < .7 ? E(q.t / .3) : 1 - E((q.t - 1.1) / .3); for (let i = 0; i < 3; i++) c[i].style.transform = 'none'; }
    else { for (let i = 0; i < 3; i++) c[i].style.transform = `translateX(${(-130 + 130 * E((q.t - i * .09) / .46) + 130 * E((q.t - 1.12 - (2 - i) * .09) / .46)).toFixed(2)}%) skewX(-14deg)`; const a = E((q.t - .34) / .3), o = E((q.t - 1.1) / .22); c[3].style.opacity = a * (1 - o); c[3].style.transform = `translate(-50%,-50%) translateX(${((1 - a) * -90 + o * 120).toFixed(1)}px) scale(${(.92 + .06 * q.t).toFixed(3)})`; }
    if (q.mid && q.t > .74) { const f = q.mid; q.mid = null; f(); } if (q.t > 1.8) { q.e.remove(); ST = null; }
  }
  // ---------- powtórka: realizator tnie ujęcia i zwalnia tempo ----------
  function startReplay() {
    const P = play; if (!P) return; P.replay = true; P.shown = false; P.fell = P.tk0 = P.slow = 0; P.n = 0; P.s = new Jump(P.h, P.o); P.wait = false; P.vcam = 'tv'; P.dc = null; P.mid = 0; P.speed = .8; W.A = null; W.pos.set(0, 0, 0); acc = 0;
    const s = P.s; while (s.phase === 'inrun' && !s.take && !(s.v > 10 && s.u / s.v < 2.1) && P.n < P.rec.length) s.step(DT, P.rec[P.n++]); snap(s); drawHud();
  }
  function direct(P, s) {
    if (P.vcam !== 'tv') { P.speed = .8; P.dc = null; return; } let c, v; const q = s.phase === 'inrun' ? s.u / Math.max(1, s.v) : 0;
    if (s.phase === 'inrun' && q > .42) [c, v] = ['r1', .9]; else if (s.phase === 'inrun' || s.phase === 'air' && s.air < .5) [c, v] = ['r2', .3];
    else if (s.phase === 'air') { const e = s.tta(); P.mid = P.mid && s.air > 1 || s.air > 2.3; [c, v] = e < .75 ? ['r4', .38] : P.mid ? ['tv', .85] : ['r3', .62]; } else [c, v] = s.runT < .85 ? ['r4', .38] : ['tv', 1];
    P.speed = v; if (c !== P.dc) { P.dc = c; W.pos.set(0, 0, 0); W.hs = W.lift = null; const e = $('#slo'); if (e) e.hidden = v > .5; }
  }
  function phase(s, from) {
    if (from === 'inrun') { inp.dx = inp.dy = 0; drawHud(); }
    if (from === 'air') { snd.land(s.vn, s.fallen); W.shake = s.fallen ? .25 : clamp((s.vn - 4.8) * .03, 0, .08); const P = play, q = clamp((s.dist - W.h.K * .8) / (W.h.HS - W.h.K * .8), 0, 1); setTimeout(() => { if (play === P && !P.pause) snd.crowd(!s.fallen && s.dist >= W.h.K * .96, s.fallen ? .3 : .45 + .5 * q); }, s.fallen ? 1300 : 180); inp.dx = inp.dy = 0; drawHud(); }
  }

  // ---------- HUD ----------
  const camN = { bok: 'Z boku', za: 'Zza pleców', oczy: 'Z oczu', tv: 'TV' };
  const bibCss = () => { const b = W.bibNow, s = b && !b.col && (b.gold ? Plastron.GOLD : b.sp); return s ? `style="background:${s.bg};color:${s.ink}"` : ''; }; // numer w kolorach plastronu
  function drawHud() {
    const P = play; if (!P) { hud.hidden = true; return; } const s = P.s, o = P.o, j = o.j; hud.hidden = false; document.body.classList.toggle('t', touch && P.human && !P.replay && s.phase === 'air');
    const G = P.guide && !P.replay && !P.shown;
    hud.innerHTML = `<div class="wx"><div><small>Wiatr</small><span id="wv">${wtxt(o.wind.mean)}</span></div><svg viewBox="-18 -18 36 36" aria-hidden="true"><g id="wa"><path d="M-13 0H7M1-8L10 0L1 8" fill="none" stroke="#d8202f" stroke-width="5"/></g></svg><div><small>Belka</small>${o.gate}</div><div><small>Prędkość</small><span id="sp">0</span> km/h</div></div>
    ${P.shown ? '' : `<div class="tag"><div class="no" ${bibCss()}>${P.pos || o.j.bib || 1}</div><div class="w"><b>${flag(j.nat)}${esc(j.name)}</b><small id="ri">${esc(P.replay ? 'Dojazd do progu' : P.sub || '')}</small></div>${P.info && !P.replay ? P.info() : ''}</div>`}
    ${P.wait && P.human && !G ? `<div class="big g">Zielone światło<small>${touch ? 'Dotknij, aby ruszyć. Drugi dotyk tuż przed progiem to odbicie.' : (S.btn === 'one' ? 'Kliknij, aby ruszyć. Drugi klik na progu to odbicie.' : 'Kliknij, aby ruszyć. Na progu wciśnij oba przyciski naraz.') + ` W locie mysz ${S.inv ? 'w dół' : 'w górę'} kładzie na narty.`}</small></div>` : ''}${P.replay ? '<div class="bug"><b>Nasze Skoki</b><span>Powtórka</span><em id="slo"' + (P.speed > .5 ? ' hidden' : '') + '>Zwolnione tempo</em></div>' : ''}${P.pause && P.human && !P.shown ? '<div class="big">Pauza<small>Kliknij „Graj” albo naciśnij P</small></div><div class="vp"><b>Głośność</b>' + volForm() + '</div>' : ''}
    ${G ? `<div class="tut"><b>${P.guide.t}</b><p>${P.wait ? (touch ? 'Dotknij' : 'Kliknij') + ', aby ruszyć z belki. ' : ''}${P.guide.d}</p></div>` : ''}
    ${G && s.phase === 'air' ? '<div class="gauge" id="ga"><div class="z" id="gz"></div><div class="m" id="gm"></div><b id="gt"></b></div>' : ''}
    ${G && s.phase === 'inrun' && !P.wait ? '<div class="tk" id="tk"><i></i><u></u><b>Odbicie</b></div>' : ''}
    ${!P.tut && !P.replay && !P.shown && P.wait ? '<div class="rb">' + windMap(P.h, o) + (P.wait && P.human && !P.pause && !P.fixedGate ? '<div class="cb rt">' + coachBox(P.h, o) + '</div>' : '') + '</div>' : ''}
    <div class="touch"><button id="tt">Telemark</button><button id="tb2">Dwie nogi</button></div>
    ${P.shown ? P.card : ''}<div class="tb" ${P.shown && innerWidth < 720 ? 'hidden' : ''}>${P.replay ? '' : P.human ? '' : '<button data-a="skip">Pomiń</button>'}<div class="cams" role="group" aria-label="Kamera">${Object.keys(camN).map((k, i) => `<button data-cam="${k}" class="${k === (P.replay || !P.human ? P.vcam : W.camMode) ? 'on' : ''}">${touch ? '' : `<kbd>${i + 1}</kbd>`}${camN[k]}</button>`).join('')}</div><button data-a="pause">${P.pause ? 'Graj' : 'Pauza'}</button><button data-a="quit">Wyjdź</button></div>`;
    volBind(hud, false); hudLive(s);
  }
  // przekrój skoczni z pięcioma czujnikami wiatru, jak w transmisji
  const SEN = [0, .25, .5, .75, 1];
  function windMap(h, o) {
    const p = build(h), a = [], pt = q => [q.x, q.y]; for (let u = h.HS * .32; u > 0; u -= 4) a.push(pt(p.inrun(u))); a.push([0, 0]); const n = a.length; a.push([0, -h.s]); for (let d = 5; d < h.HS * 1.22; d += 5) a.push(pt(p.at(d)));
    const x0 = a[0][0], x1 = a[a.length - 1][0], y0 = Math.max(...a.map(q => q[1])), y1 = Math.min(...a.map(q => q[1])), k = Math.min(312 / (x1 - x0), 138 / (y0 - y1)), ox = (320 - (x1 - x0) * k) / 2, X = x => ox + (x - x0) * k, Y = y => 40 + (y0 - y) * k, L = l => l.map(q => X(q[0]).toFixed(1) + ' ' + Y(q[1]).toFixed(1)).join('L'), xh = p.at(h.HS).x, w = o.wind.mean, pts = o.comp === false ? 0 : -w * (w > 0 ? p.headF : p.tailF);
    const m = (d, t) => { const q = p.at(d); return `<path d="M${X(q.x)} ${Y(q.y)}v9" stroke="#141414" stroke-width="2"/><text x="${X(q.x)}" y="${Y(q.y) + 20}" class="k">${t}</text>`; };
    return `<div class="wm"><div class="wh"><b>Wiatr na skoczni</b><span>średnio ${wtxt(w)}${o.comp === false ? '' : `, ${sg(pts)} pkt`}</span></div><svg viewBox="0 0 320 200" role="img" aria-label="Rozkład wiatru na zeskoku"><path d="M${L(a)}L${X(x1)} 200L${X(x0)} 200Z" fill="#dfe8f1"/><path d="M${L(a.slice(0, n))}" fill="none" stroke="#141414" stroke-width="3"/><path d="M${L(a.slice(n))}" fill="none" stroke="#141414" stroke-width="3"/>${m(h.K, 'K')}${m(h.HS, 'HS')}${SEN.map((q, i) => { const g = p.ground(xh * q), x = X(xh * q), y = i ? Y(g.y) : Y(0), b = (g.b * 57.3).toFixed(0); return `<g transform="translate(${x.toFixed(1)} ${(y - 17).toFixed(1)})"><g transform="rotate(${b})"><path id="wm${i}" d="M-13 0H6M-1-7L8 0L-1 7" fill="none" stroke-width="4.6" stroke-linejoin="round"/></g><text id="wt${i}" x="0" y="${-13 - (i ? 0 : 2)}"></text></g>`; }).join('')}</svg></div>`;
  }
  function windLive(s) { const xh = s.xHS; for (let i = 0; i < 5; i++) { const e = $('#wm' + i); if (!e) return; let w = s.windAt(xh * SEN[i]); if (Math.abs(w) < .05) w = 0; const c = Math.abs(w) < .1 ? '#5b5f66' : w > 0 ? '#0e8f4a' : '#d8202f'; e.setAttribute('transform', `rotate(${w > 0 ? 180 : 0}) scale(${(.55 + Math.min(.75, Math.abs(w) * .4)).toFixed(2)})`); e.setAttribute('stroke', c); const t = $('#wt' + i), v = sg(w); if (t.textContent !== v) t.textContent = v; t.setAttribute('fill', c); } }
  const wtxt = w => ((Math.abs(w) < .05 ? '0,0' : nf(Math.abs(w), 1)) + ' m/s ' + (w > .05 ? 'pod narty' : w < -.05 ? 'w plecy' : '')).trim();
  function hudLive(s) {
    const w = s.windNow == null ? s.o.wind.mean : s.windNow, a = $('#wa'); if (a) { a.setAttribute('transform', `rotate(${w > 0 ? 180 : 0}) scale(${.55 + Math.min(.45, Math.abs(w) * .25)})`); $('#wv').textContent = wtxt(w); $('#sp').textContent = nf((s.phase === 'air' ? Math.hypot(s.vx, s.vy) : s.v) * 3.6, 0); }
    if (play.wait) windLive(s);
    if (play.replay) { const e = $('#ri'), t = s.phase === 'inrun' ? 'Dojazd do progu' : s.phase === 'air' ? `Prędkość na progu ${nf(s.kmh)} km/h` : `${nf(s.dist)} m${play.r ? `, nota ${nf(play.r.total)}` : ''}`; if (e && e.textContent !== t) e.textContent = t; }
    const g = $('#gm'); if (g && s.phase === 'air') { const t = s.dead + s.tol * .22, H = 100; g.style.top = (1 - s.lean) * H + '%'; const z = $('#gz'); z.style.top = clamp((1 - s.opt - t) * H, 0, 96) + '%'; z.style.bottom = clamp((s.opt - t) * H, 0, 96) + '%'; $('#ga').classList.toggle('bad', Math.abs(s.dev) > t); const lie = s.dev < 0, dn = lie === !!S.inv, tx = s.landT >= 0 ? '' : s.air > 1 && s.tta() < .6 ? 'Ląduj!' : Math.abs(s.dev) <= t ? '' : (dn ? '↓ ' : '↑ ') + (lie ? 'połóż go' : 'podnieś go'), G = $('#gt'); if (G.textContent !== tx) G.textContent = tx; }
    const k = $('#tk'); if (k) { const q = s.v > 5 ? s.u / s.v : 9, on = !s.take && q < 1.3; k.style.opacity = on ? 1 : 0; if (on) { k.children[1].style.left = clamp((1.3 - q) / 1.45, 0, 1) * 100 + '%'; k.classList.toggle('go', q < SIM.TK + .07); } }
  }
  function card(r, P) {
    const lo = Math.min(...r.judges), hi = Math.max(...r.judges); let a = 0, b = 0; const te = r.takeErr, tm = !P.human ? '' : te == null ? 'Nie było odbicia.' : r.takeQ > .97 ? 'Odbicie idealne.' : te > .45 ? 'Odbicie dużo za wcześnie, skoczek stał już wyprostowany na rozbiegu.' : `Odbicie ${nf(Math.abs(P.s.take.dt - SIM.TK) * 1000, 0)} ms za ${te > 0 ? 'wcześnie' : 'późno'}.`;
    const lt = r.salto ? `Salto w ${r.salto}: ${r.salto === 'tył' ? 'za mało pochylenia' : 'za mocno do przodu'}.` : r.fallen ? 'Upadek.' : r.landTxt + (P.human && r.landTxt !== 'Czysty telemark' && r.landT >= 0 && r.landTxt !== 'Na dwie nogi' ? ` (lądowanie zaczęte ${nf(r.landT, 2)} s przed ziemią, najlepiej 0,35–0,70 s)` : '') + '.';
    let tip = ''; if (P.human && !r.salto) { const L = P.s.losses(); S.loss = clamp(S.loss * .7 + (L.take + L.fly) * .3, 0, 40); const f = Math.round(L.fly), k = Math.round(L.take); if (k >= 3) tip += `Odbicie kosztowało około ${k} m. `; if (f >= 4 && r.takeQ > .3) tip += `W locie uciekło około ${f} m: ` + (L.dir < -.05 ? `skoczek był za wysoko, kładź go mocniej (mysz ${S.inv ? 'w dół' : 'w górę'}).` : L.dir > .05 ? `skoczek był za nisko, podnoś go trochę (mysz ${S.inv ? 'w górę' : 'w dół'}).` : 'pochylenie za bardzo pływało, prowadź mniejszymi ruchami.'); else if (!tip && r.dist) tip = 'Prawie idealny skok.'; }
    const ex = [tm, lt, tip, r.coachLost ? 'Obniżona belka bez punktów: skok krótszy niż 95% HS.' : '', P.extra || ''].filter(Boolean).join(' ');
    return `<div class="res"><div class="h">${flag(P.o.j.nat)}${esc(P.o.j.name)}<span>${P.posNow ? P.posNow + '. miejsce' : ''}${P.sum != null ? `, ${nf(P.sum)} pkt` : ''}</span></div><div class="d"><div class="m">${nf(r.dist)} <small>m</small></div><div class="jd" aria-label="Noty sędziów">${r.judges.map(n => { let x = 0; if (n === lo && !a) { a = 1; x = 1; } else if (n === hi && !b) { b = 1; x = 1; } return `<b class="${x ? 'x' : ''}">${nf(n)}</b>`; }).join('')}</div></div><div class="p"><div><small>Styl</small>${nf(r.style)}</div><div><small>Wiatr (${sg(r.wind)} m/s)</small>${sg(r.windP)}</div><div><small>Belka ${r.gate}</small>${sg(r.gateP)}</div><div><small>Nota</small>${nf(r.total)}</div></div><div class="t">${esc(ex)}</div><div class="a"><button class="btn p" data-a="next">Dalej</button><button class="btn" data-a="replay">Powtórka</button>${P.again ? '<button class="btn" data-a="again">Jeszcze raz</button>' : ''}${P.tut ? '<button class="btn" data-a="tutq">Zakończ samouczek</button>' : ''}</div></div>`;
  }
  // ---------- decyzja trenera ----------
  // przewidywany skok z każdej belki: idealny przejazd minus to, co gracz zwykle traci
  function advice(h, o) {
    const key = [h.id, o.j.id, o.seed, o.juryGate].join(); if (advice.k === key) return advice.v; const p = build(h), mv = SIM.meter(h), l = [];
    for (let n = 0; n <= 5 && o.juryGate - n >= 1; n++) { const s = new Jump(h, { j: o.j, gate: o.juryGate - n, wind: o.wind, seed: o.seed, ice: o.ice, form: o.form, perfect: true }); while (!s.landed && s.t < 60) s.step(DT, s.ai()); const d = s.rawDist - S.loss, ok = d >= h.HS * .95, pts = n * .5 * p.gateF; l.push({ n, d, ok, pts, v: d * mv + (ok ? pts : 0) - Math.max(0, d - h.HS - 1) * 3 * mv }); }
    const b = l.reduce((a, c) => c.v > a.v + 1 ? c : a, l[0]); advice.k = key; return advice.v = { l, best: b.n };
  }
  function coachBox(h, o) {
    const A = advice(h, o), n = o.juryGate - o.gate, c = A.l[n] || A.l[0], b = A.best, comp = o.comp !== false;
    const say = b === n ? (n ? 'Dobra decyzja, tak skaczemy.' : 'Zostajemy na belce jury.') : b > n ? `Radzę obniżyć o ${b - n}, polecisz za rozmiar skoczni.` : `To za nisko, radzę podnieść o ${n - b}.`;
    return `<div class="gr"><b>Trener</b><span>${say} Szacuję około ${nf(Math.round(c.d), 0)}&nbsp;m.${n && comp ? ` Za belkę <strong>+${nf(c.pts)} pkt</strong>, jeśli skoczysz co najmniej ${nf(Math.ceil(h.HS * 1.9) / 2)} m.` : ''}</span></div><div class="step"><button data-gate="1" aria-label="Niższa belka" ${n >= A.l.length - 1 ? 'disabled' : ''}>−</button><output>Belka ${o.gate}</output><button data-gate="-1" aria-label="Wyższa belka" ${n <= 0 ? 'disabled' : ''}>+</button></div>`;
  }
  function regate(d) { // zmiana belki, gdy skoczek już na niej siedzi
    const P = play; if (!P || !P.wait || !P.human || P.pause || P.fixedGate) return; const o = P.o, n = clamp(o.juryGate - o.gate + d, 0, Math.min(5, o.juryGate - 1)); if (o.juryGate - n === o.gate) return; o.gate = o.juryGate - n; P.s = new Jump(P.h, o); W.A = null; if (P.relead) W.setLead(P.relead()); snd.tone(440, .05, .25); drawHud();
  }
  // o: opcje skoku; cfg: {human, sub, onEnd(result), done(), again}
  function startJump(h, cond, o, cfg) {
    loadHill(h, cond); ui.innerHTML = ''; W.setJumper(o.j, cfg.ev ? o.j.bib : cfg.pos || o.j.bib, cfg.gold); W.setLead(cfg.lead); W.A = W.hs = W.lift = null; W.pos.set(0, 0, 0); snd.on(); snd.quiet(.1); o.help = cfg.help != null ? cfg.help : cfg.human ? cfg.tut ? 2 : S.help : null; acc = 0; Object.assign(inp, { go: 0, tele: 0, both: 0, dx: 0, dy: 0 });
    play = Object.assign({ o, h, s: new Jump(h, o), rec: [], n: 0, wait: true, wt: 0, speed: 1, vcam: 'tv', cam() { return this.replay && this.vcam === 'tv' ? this.dc || 'r1' : this.replay || !this.human ? this.vcam : null; }, end() { const r = this.s.result(); this.r = r; if (this.onEnd) this.onEnd(r, this); this.card = card(r, this); unlock(); drawHud(); } }, cfg); drawHud();
  }
  function stopReplay() { const P = play; P.replay = false; P.shown = true; P.pause = false; P.speed = 1; drawHud(); }
  function setCam(n) { const P = play; if (!P) return; if (P.replay || !P.human) P.vcam = n; else { W.camMode = S.cam = n; save(); } W.pos.set(0, 0, 0); W.hs = W.lift = null; drawHud(); }
  function act(a) {
    const P = play; if (!P) return;
    if (a === 'cam') { const l = ['bok', 'za', 'oczy', 'tv'], c = P.replay || !P.human ? P.vcam : W.camMode; setCam(l[(l.indexOf(c) + 1) % 4]); }
    if (a === 'pause') { P.pause = !P.pause; if (P.pause) snd.quiet(); else if (P.human && !P.shown && !P.replay) lock(); if (P.pause) unlock(); drawHud(); }
    if (a === 'replay') sting('Powtórka', () => { if (play === P && P.shown) startReplay(); });
    if (a === 'skip') { const s = P.s; P.wait = false; while (!(s.landed && (s.runT > 2.7 || s.fallen)) && s.t < 60) s.step(DT, s.ai()); P.shown = true; P.end(); act('next'); }
    if (a === 'next') { const d = P.done; endPlay(); d(); }
    if (a === 'again') { const d = P.again; endPlay(); d(); }
    if (a === 'tutq') { endPlay(); return menu(); }
    if (a === 'quit') { if (P.shown) return act('next'); P.pause = true; unlock(); ask('Przerwać skok?', 'Ten skok nie zostanie zaliczony i będzie można go powtórzyć.', 'Przerwij', () => { const q = P.quit; endPlay(); q(); }, () => { P.pause = false; if (P.human && !P.replay) lock(); drawHud(); }); }
  }
  function endPlay() { kom.stop(); play = null; W.card = null; unlock(); attract = null; hud.hidden = true; hud.innerHTML = ''; document.body.classList.remove('t'); snd.quiet(); W.setLead(null); }
  function ask(t, d, yes, f, no) { const e = document.createElement('div'); e.className = 'dlg'; e.innerHTML = `<div role="dialog" aria-modal="true"><h2>${t}</h2><p>${d}</p><div class="row"><button class="btn p gr">${yes}</button><button class="btn gr">Anuluj</button></div></div>`; ui.append(e); const [y, n] = e.querySelectorAll('button'); y.focus(); y.onclick = () => { e.remove(); f(); }; n.onclick = () => { e.remove(); no && no(); }; }

  // ---------- sterowanie ----------
  let touch = matchMedia('(pointer:coarse)').matches; const cv = $('#cv');
  const fire = b => { if (!play || play.replay || play.pause) return; if (!play.human) return; if (play.s.phase === 'air' && !play.s.take && play.s.air < .25) inp.go = 1; else if (play.s.phase === 'air') { b ? inp.both = 1 : inp.tele = 1; } else if (play.s.phase === 'inrun') { if (play.wait) lock(); inp.go = 1; } };
  const K = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'dn', KeyS: 'dn', ArrowLeft: 'lf', KeyA: 'lf', ArrowRight: 'rt', KeyD: 'rt' };
  addEventListener('keydown', e => { if (TOUR && /^(Space|Enter|Escape)$/.test(e.code)) { e.preventDefault(); return TOUR.end(); } if (TOP && /^(Space|Enter|Escape)$/.test(e.code)) { e.preventDefault(); return TOP.end(); } if (CER && /^(Space|Enter|Escape)$/.test(e.code) && !(CER.tab && e.target.tagName === 'BUTTON')) { e.preventDefault(); return CER.next(); } if (!play || /INPUT|SELECT/.test(e.target.tagName)) return; if (play.wait && play.human && /^Arrow(Up|Down)$/.test(e.code)) { e.preventDefault(); return regate(e.code === 'ArrowDown' ? 1 : -1); } if (K[e.code]) { inp[K[e.code]] = 1; e.preventDefault(); return; } if (e.repeat) return; if (e.target.closest && e.target.closest('.dlg')) return;
    if (e.code === 'Space' || e.code === 'KeyT' || e.code === 'Enter') { if (e.target.tagName === 'BUTTON' && e.target.closest('.res')) return; e.preventDefault(); if (play.shown && !play.replay) act('next'); else if (play.replay) stopReplay(); else fire(0); } if (e.code === 'KeyR') { play.shown ? (play.again && act('again')) : fire(1); } if (e.code === 'KeyC') act('cam'); if (/^Digit[1-4]$/.test(e.code)) setCam(['bok', 'za', 'oczy', 'tv'][+e.code.slice(5) - 1]); if (e.code === 'KeyP') act('pause'); if (e.code === 'Escape') act('quit'); });
  addEventListener('keyup', e => { if (K[e.code]) inp[K[e.code]] = 0; }); addEventListener('blur', () => { inp.up = inp.dn = inp.lf = inp.rt = 0; });
  // mysz: ruch w górę kładzie skoczka na narty, w bok prostuje przechył; kursor jest wtedy schowany
  const lock = () => { if (touch || document.pointerLockElement) return; try { const p = cv.requestPointerLock(); if (p && p.catch) p.catch(() => { }); } catch (e) { } }, unlock = () => { if (document.pointerLockElement) { own = 1; document.exitPointerLock(); } }; let own = 0;
  document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement) { if (!own && play && play.human && !play.shown && !play.replay && !play.pause) act('pause'); own = 0; } });
  const move = (dx, dy, k) => { if (!play || !play.human || play.replay) return; inp.dy -= dy * k * S.ms * (S.inv ? -1 : 1); };
  let drag = null;
  // przyciski myszy: jeden rusza z belki i ląduje telemarkiem, oba naraz odbijają z progu i lądują na dwie nogi
  let down = 0;
  cv.addEventListener('pointerdown', e => { touch = e.pointerType === 'touch'; if (!touch || !play || !play.human) return; if (play.s.phase === 'inrun') fire(0); drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
  cv.addEventListener('mousedown', e => {
    const P = play; if (!P || !P.human || touch) return; e.preventDefault(); if (e.button === 1) return act('cam'); if (e.button !== 0 && e.button !== 2) return;
    down |= e.button ? 2 : 1; if (P.shown || P.replay || P.pause) return; lock(); const two = down === 3 && (e.buttons & 3) === 3;
    if (P.wait) { inp.go = 1; return; }
    if (P.s.phase === 'inrun') { if (two || S.btn === 'one') inp.go = 1; }
    else if (P.s.phase === 'air' && !P.s.take && P.s.air < .25) { if (two || S.btn === 'one') inp.go = 1; } // tuż za progiem odbicie jeszcze się liczy
    else if (P.s.phase === 'air') { if (S.btn === 'one') return fire(e.button ? 1 : 0); if (two) inp.both = 1; else inp.tele = e.button ? 2 : 1; }
  });
  addEventListener('mouseup', e => { down = e.buttons & 3; });
  addEventListener('pointermove', e => { if (e.pointerType !== 'touch') move(e.movementX, e.movementY, .0019); else if (drag && e.pointerId === drag.id) { move(e.clientX - drag.x, e.clientY - drag.y, .0042); drag.x = e.clientX; drag.y = e.clientY; } });
  cv.addEventListener('wheel', e => { if (play) W.zoom = clamp((W.zoom || 1) * (e.deltaY > 0 ? 1.1 : .9), .55, 2.2); }, { passive: true });
  const up = e => { if (drag && e.pointerId === drag.id) drag = null; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('contextmenu', e => e.preventDefault());
  hud.addEventListener('pointerdown', e => { if (e.target.id === 'tt') { e.preventDefault(); fire(0); } if (e.target.id === 'tb2') { e.preventDefault(); fire(1); } });
  hud.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) { act(b.dataset.a); b.blur(); } const c = e.target.closest('[data-cam]'); if (c) setCam(c.dataset.cam); const g = e.target.closest('[data-gate]'); if (g) regate(+g.dataset.gate); });

  // ---------- ekrany ----------
  const show = (v, html) => { view = v; if (v !== 'menu') W.menuShift = innerWidth > 900 ? [-.2, 0] : null; ui.innerHTML = html; const b = ui.querySelector('.back'); if (b) b.setAttribute('aria-label', 'Wróć'); }, on = (sel, f, ev) => ui.querySelectorAll(sel).forEach(e => e.addEventListener(ev || 'click', () => f(e)));
  const back = '<button class="back"><svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M13 3L6 10l7 7" fill="none" stroke="#fff" stroke-width="3"/></svg></button>';
  const head = (t, s) => `<header>${back}<div class="gr"><h2>${t}</h2>${s ? `<p class="sub">${s}</p>` : ''}</div></header>`;
  const hillInfo = h => { const b = S.best[h.id]; return `K-${h.K}, HS ${h.HS}. ${h.rec ? `Prawdziwy rekord: ${nf(h.rec[0])} m (${h.rec[1]}, ${h.rec[2]}).` : ''}${b ? ` Twój najdalszy skok: ${nf(b)} m.` : ''}`; };

  const ONL = window.ONLINE && window.Online ? window.Online : null; // jest tylko w grze wydanej przez serwer
  const IC = { net: 'M24 6a18 18 0 1 0 .1 0M6 24h36M24 6c-12 12-12 24 0 36M24 6c12 12 12 24 0 36', cup: 'M14 8h20v10a10 10 0 0 1-20 0zM14 11H7c0 7 3 10 8 10M34 11h7c0 7-3 10-8 10M24 28v7M16 40h16M19 35h10', train: 'M5 12c10 0 12 18 22 22 6 2 11 2 16 2M30 12l5 5 9-10', jump: 'M24 6a5 5 0 1 0 .1 0M12 24c4-6 8-7 12-7s8 1 12 7M18 20v12l-4 10M30 20v12l4 10M6 42h36', set: 'M6 14h20M34 14h8M6 34h8M22 34h20M30 9v10M18 29v10' };
  const ico = k => `<svg class="ic" viewBox="0 0 48 48" aria-hidden="true"><path d="${IC[k]}" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  // wjazd na skocznię: plansza zasłania wczytywanie, potem kamera przelatuje nad obiektem. Przy konkursach zawsze, w treningu tylko przy zmianie skoczni
  let lastIn = S.hill, TOUR = null, ent = false; const TT = 9;
  const enter = (h, c, next, always) => { if (ent) return; if (!always && lastIn === h.id) return next(); lastIn = h.id; ent = true; sting(h.city, () => { ent = false; if (always) { if (spUsed) spKey = ''; sponsor(h); spUsed = true; } loadHill(h, c); tourScr(h, next); }); };
  function tourScr(h, next) {
    attract = null; show('przelot', `<div class="prz"><div><div class="zn">${Znak(h)}</div><div class="in"><b>${h.city}</b><span>${h.name}, K-${h.K}, HS&nbsp;${h.HS}</span>${h.rec ? `<small>Rekord skoczni: ${nf(h.rec[0])} m, ${h.rec[1]}, ${h.rec[2]}</small>` : ''}<em style="background:${W.plast.bg};color:${W.plast.ink}">Sponsor zawodów: <b>${W.plast.name}</b></em></div></div><button class="btn" id="pskip">Pomiń</button></div>`); W.menuShift = null; W.card = null;
    kom.tour(h, next === evScr ? EV : null); TOUR = { h, t: 0, end() { if (this.t < TT) kom.stop(); TOUR = null; next(); } }; on('#pskip', () => TOUR && TOUR.end());
  }
  function menu() {
    const s = season(), run = s && !s.over, h = hill(S.hill), j = J(S.sel[0]), nx = run && hill(s.cal[s.idx].hill); loadHill(h, defCond(h)); attract = null; W.menuShift = innerWidth > 720 ? [0, .07] : [0, .2];
    show('menu', `<div class="home"><header><h1>Nasze Skoki</h1><button class="who" data-g="who">${flag(j.nat)}<span><small>Skaczesz jako</small><b>${esc(j.name)}</b></span><em>Zmień</em></button></header>
    <section class="hillbar"><button data-n="-1" aria-label="Poprzednia skocznia">‹</button><div><b>${h.city}</b><span>${h.name}, K-${h.K}, HS ${h.HS}${h.rec ? `, rekord ${nf(h.rec[0])} m` : ''}</span></div><button data-n="1" aria-label="Następna skocznia">›</button></section>
    <nav class="tiles${ONL ? ' six' : ''}"><button class="main" data-g="${run ? 'cont' : 'fast'}"><span><small>${run ? esc(s.name) + `, konkurs ${s.idx + 1} z ${s.cal.length}` : 'Trening na wybranej skoczni'}</small><b>${run ? 'Graj dalej: ' + nx.city : 'Skacz teraz'}</b></span>${prof(run ? nx : h).replace('#141414', '#fff').replace('#d8202f', '#fff')}</button>
    ${ONL ? `<button data-g="online">${ico('net')}<b>Online</b><small>Skacz ze znajomymi</small></button>` : ''}<button data-g="quick">${ico('train')}<b>Konkurs</b><small>Jedne zawody, Twoje zasady</small></button><button data-g="cups">${ico('cup')}<b>Turnieje</b><small>Puchar Świata, 4 skocznie, loty</small></button><button data-g="jump">${ico('jump')}<b>Skoczkowie</b><small>Stwórz własnego</small></button><button data-g="set">${ico('set')}<b>Ustawienia</b><small>Sterowanie, trudność</small></button></nav>
    <footer>${ONL ? '<button data-g="recs">Rekordy online</button>' : ''}<button data-g="tut">Samouczek</button>${run ? '<button data-g="fast">Szybki trening</button>' : ''}<button data-g="train">Trening z własną pogodą</button><span>Gra fanowska, niezwiązana z FIS ani z zawodnikami.</span></footer></div>`);
    on('[data-n]', e => { const i = HILLS.findIndex(x => x.id === S.hill); S.hill = HILLS[(i + +e.dataset.n + HILLS.length) % HILLS.length].id; save(); const d = e.dataset.n; menu(); $(`[data-n="${d}"]`).focus(); });
    on('[data-g]', e => { snd.on(); ({ online: () => ONL.open(), recs: () => Records.open(), cont: seasonScr, quick: () => setup('quick'), cups, train: () => setup('train'), jump: jumpers, set: settings, tut: () => tutor(0), who: () => picker(menu, 1), fast: () => { SU = { mode: 'train', hill: S.hill, type: 'ind', qual: false, tab: 'hill', cond: defCond(h) }; TR = []; enter(h, SU.cond, train); } })[e.dataset.g](); });
  }

  // wspólny konfigurator: konkurs i trening
  let SU = null;
  const condForm = c => { const h = hill(SU.hill), p = build(h), f = (id, n, a, b, st, v, t) => `<div class="fld"><label for="${id}">${n}</label><input type="range" id="${id}" min="${a}" max="${b}" step="${st}" value="${v}"><output id="o-${id}">${t}</output></div>`; return `<div class="sec"><h3>Warunki</h3><div class="seg" id="light">${[['dzien', 'Dzień'], ['zmierzch', 'Zmierzch'], ['noc', 'Noc, jupitery']].map(l => `<button data-l="${l[0]}" class="${c.light === l[0] ? 'on' : ''}">${l[1]}</button>`).join('')}</div><div class="seg" id="wmode">${[['los', 'Wiatr zmienny na zeskoku'], ['eq', 'Równy'], ['own', 'Ustawiam sam']].map(m => `<button data-w="${m[0]}" class="${(c.wmode || 'los') === m[0] ? 'on' : ''}">${m[1]}</button>`).join('')}</div>${c.wmode === 'own' ? [['w0', 'Próg (minus: w plecy)'], ['w1', 'Środek'], ['w2', 'Dół zeskoku']].map((q, i) => f(q[0], q[1], -3, 3, .1, c.own[i], sg(c.own[i]) + ' m/s')).join('') : f('wind', 'Wiatr (minus: w plecy)', -3, 3, .1, c.wind, sg(c.wind) + ' m/s')}${f('gust', 'Porywy', 0, 1.6, .1, c.gust, nf(c.gust) + ' m/s')}${f('cross', 'Wiatr boczny', -2, 2, .1, c.cross, sg(c.cross) + ' m/s')}${f('snow', 'Opad śniegu', 0, 1, .1, c.snow, Math.round(c.snow * 100) + '%')}${f('fog', 'Mgła', 0, 1, .1, c.fog, Math.round(c.fog * 100) + '%')}${f('ice', 'Tory (wolne – szybkie)', -1, 1, .25, c.ice, sg(c.ice))}${f('crowd', 'Kibice', 0, 1.5, .25, c.crowd, Math.round(c.crowd * 100) + '%')}${f('gate', 'Belka (0: wybiera jury)', 0, p.gates, 1, c.gate, c.gate || 'jury')}<div class="seg" id="comp"><button data-c="1" class="${c.comp ? 'on' : ''}">Przeliczniki za wiatr i belkę</button><button data-c="" class="${c.comp ? '' : 'on'}">Bez przeliczników</button></div></div>`; };
  const pickRow = () => `<div class="sec"><h3>Kto skacze</h3><div class="row">${S.sel.map(id => J(id)).map(j => `<span class="row" style="gap:7px;font-weight:600">${flag(j.nat)}${esc(j.name)}</span>`).join('')}<button class="btn s" id="pick">Zmień</button></div></div>`;
  const diffRow = () => `<div class="sec"><h3>Poziom rywali</h3><div class="seg" id="diff">${[[-10, 'Łagodni'], [0, 'Realni'], [6, 'W życiowej formie']].map(d => `<button data-d="${d[0]}" class="${S.diff === d[0] ? 'on' : ''}">${d[1]}</button>`).join('')}</div></div>`;
  function setup(mode, keep) {
    if (!keep) SU = { mode, tab: 'hill', hill: S.hill, type: 'ind', qual: false, cond: Object.assign(defCond(hill(S.hill)), S.cond || {}, { light: hill(S.hill).light, gate: 0 }) }; const h = hill(SU.hill); loadHill(h, SU.cond); attract = null;
    const tabs = [['hill', 'Skocznia', h.city], mode === 'train' ? 0 : ['rule', 'Zasady', SU.type === 'ko' ? 'KO' : SU.type === 'team' ? 'Drużynowy' : 'Indywidualny'], ['cond', 'Warunki', `${{ dzien: 'Dzień', zmierzch: 'Zmierzch', noc: 'Noc' }[SU.cond.light]}, ${sg(SU.cond.wind)} m/s`], ['who', 'Skoczek', S.sel.length > 1 ? S.sel.length + ' zawodników' : esc(J(S.sel[0]).name)]].filter(Boolean);
    show('setup', `<section class="panel">${head(mode === 'train' ? 'Trening' : 'Pojedynczy konkurs', hillInfo(h))}<div class="tabs" role="tablist">${tabs.map(t => `<button role="tab" data-tab="${t[0]}" class="${SU.tab === t[0] ? 'on' : ''}">${t[1]}<small>${t[2]}</small></button>`).join('')}</div><div class="body">${SU.tab === 'hill' ? [[0, 'Duże skocznie'], [1, 'Mamuty']].map(q => `<div class="sec"><h3>${q[1]}</h3><div class="hills">${HILLS.filter(x => (x.K >= 180) == q[0]).map(x => `<button class="hill ${x.id === SU.hill ? 'on' : ''}" data-h="${x.id}"><b>${x.city}</b><span>${x.name}, HS ${x.HS}</span><img src="hills/${x.id}.jpg" alt="" width="320" height="150"></button>`).join('')}</div></div>`).join('') : ''}${SU.tab !== 'rule' ? '' : `<div class="sec"><h3>Zasady</h3><div class="seg" id="type">${Object.keys(typeN).map(t => `<button data-t="${t}" class="${SU.type === t ? 'on' : ''}">${t === 'ko' ? 'System KO' : t === 'ind' ? 'Indywidualny' : 'Drużynowy'}</button>`).join('')}</div>${SU.type === 'team' ? '' : `<div class="seg" id="qual"><button data-q="1" class="${SU.qual ? 'on' : ''}">Z kwalifikacjami</button><button data-q="" class="${SU.qual ? '' : 'on'}">Od pierwszej serii</button></div>`}</div>${diffRow()}`}${SU.tab === 'who' ? pickRow() : ''}${SU.tab === 'cond' ? condForm(SU.cond) : ''}</div><div class="foot"><button class="btn p" id="go">${mode === 'train' ? 'Na belkę' : 'Rozpocznij konkurs'}</button></div></section>`);
    const re = () => { const y = $('.body').scrollTop; setup(mode, true); $('.body').scrollTop = y; }, keepC = () => { S.cond = Object.assign({}, SU.cond); delete S.cond.light; delete S.cond.gate; save(); };
    on('[data-tab]', e => { SU.tab = e.dataset.tab; setup(mode, true); }); on('.back', menu); on('[data-h]', e => { SU.hill = S.hill = e.dataset.h; SU.cond.light = hill(SU.hill).light; SU.cond.gate = 0; save(); re(); }); on('[data-t]', e => { SU.type = e.dataset.t; re(); }); on('[data-q]', e => { SU.qual = !!e.dataset.q; re(); }); on('[data-l]', e => { SU.cond.light = e.dataset.l; re(); }); on('[data-w]', e => { const c = SU.cond, w = c.wind; c.wmode = e.dataset.w; if (c.wmode === 'own') c.own = [w, w, w]; keepC(); re(); }); on('[data-c]', e => { SU.cond.comp = !!e.dataset.c; keepC(); re(); }); on('[data-d]', e => { S.diff = +e.dataset.d; save(); re(); }); on('#pick', () => picker(() => setup(mode, true), mode === 'train' ? 1 : 4));
    if (SU.tab === 'cond') for (const id of [...(SU.cond.wmode === 'own' ? ['w0', 'w1', 'w2'] : ['wind']), 'gust', 'cross', 'snow', 'fog', 'ice', 'crowd', 'gate']) { const e = $('#' + id), o = $('#o-' + id); e.oninput = () => { const v = +e.value; if (/^w\d/.test(id)) { SU.cond.own[+id[1]] = v; SU.cond.wind = Math.round((SU.cond.own[0] * 1.5 + SU.cond.own[1] * 2 + SU.cond.own[2] * 1.5) * 20) / 100; } else SU.cond[id] = v; o.textContent = id === 'gate' ? v || 'jury' : id === 'ice' ? sg(v) : ['snow', 'fog', 'crowd'].includes(id) ? Math.round(v * 100) + '%' : (id === 'gust' ? nf(v) : sg(v)) + ' m/s'; }; e.onchange = () => { keepC(); if (['snow', 'fog', 'crowd'].includes(id)) loadHill(h, SU.cond); }; }
    on('#go', () => { snd.on(); if (mode === 'train') { TR = []; enter(h, SU.cond, train); } else { oneOff = true; EV = new Event({ hill: h, type: SU.type, qual: SU.qual, pool: pool(), humans: [...S.sel], cond: SU.cond, diff: S.diff }); EV.back = () => setup('quick', true); enter(h, SU.cond, evScr, 1); } });
  }

  // ---------- samouczek ----------
  // cztery skoki, tylko tutaj widać wskaźniki; każdy krok zalicza się po wykonaniu zadania
  const dirTxt = () => touch ? `palcem ${S.inv ? 'w dół' : 'w górę'}` : `myszą ${S.inv ? 'w dół' : 'w górę'}`;
  const TUT = [
    { t: 'Odbicie', d: () => `${touch ? 'Dotknij ekranu' : S.btn === 'one' ? 'Kliknij' : 'Wciśnij oba przyciski naraz'}, gdy biały znacznik wjedzie w zielone pole.`, ok: r => r.takeQ > .8, no: 'Odbicie jeszcze nie w punkt, spróbuj znowu.' },
    { t: 'Lot', d: () => `Powietrze stale podnosi skoczka, więc przez cały lot powoli ciągnij ${dirTxt()}. Biały znacznik trzymaj w zielonym polu.`, ok: (r, P) => !r.fallen && r.takeQ > .5 && P.s.devSum / Math.max(1, P.s.air) < .32, no: 'Skoczek za bardzo pływał w powietrzu, spróbuj ciągnąć wolniej i równo.' },
    { t: 'Lądowanie', d: () => `Gdy zobaczysz „Ląduj!”, ${touch ? 'naciśnij Telemark' : S.btn === 'one' ? 'kliknij lewy przycisk' : 'wciśnij jeden przycisk'}.`, ok: r => !r.fallen && r.landTxt === 'Czysty telemark', no: 'Telemark jeszcze nieczysty, spróbuj znowu.' },
    { t: 'Teraz sam', free: 1, ok: r => !r.fallen && r.dist >= 100, no: 'Doleć do 100 metrów bez upadku.' }];
  function tutor(n) {
    const T = TUT[n], h = hill('zakopane'), c = Object.assign(defCond(h), { light: 'dzien', wind: 0, gust: 0, cross: 0, snow: 0, fog: 0 }), gate = build(h).baseGate, o = { j: J(S.sel[0]), gate, refGate: gate, juryGate: gate, comp: false, ice: 0, seed: Math.random() * 1e9 | 0, form: 0, wind: { mean: 0, gust: 0, cross: 0 } }; let ok = false;
    startJump(h, c, o, { human: true, tut: 1, guide: T.free ? null : { t: `${n + 1} z ${TUT.length}: ${T.t}`, d: T.d() }, sub: `Samouczek, skok ${n + 1} z ${TUT.length}: ${T.free ? 'bez podpowiedzi' : T.t.toLowerCase()}`, pos: n + 1, onEnd(r, P) { ok = T.ok(r, P); P.extra = ok ? (n < 3 ? 'Zaliczone! „Dalej” to następny krok.' : 'Samouczek zaliczony!') : T.no; }, done: () => ok ? n < 3 ? tutor(n + 1) : menu() : tutor(n), again: () => tutor(n), quit: menu });
  }

  // ---------- trening ----------
  let TR = [];
  function train() {
    const h = hill(SU.hill), c = SU.cond, j = J(S.sel[0]), prof = SIM.condProf(c), gate = c.gate || SIM.juryGate(h, { mean: c.wind, gust: c.gust, prof }, Math.max(88, j.r), c.ice), o = { j, gate, refGate: build(h).baseGate, juryGate: gate, comp: c.comp, ice: c.ice, seed: Math.random() * 1e9 | 0, form: 0, wind: { mean: c.wind + (Math.random() - .5) * c.gust * .6, gust: c.gust * .7, cross: c.cross, prof } };
    startJump(h, c, o, { human: true, sub: `Trening, ${h.city} HS ${h.HS}` + (TR.length ? `, najdalej ${nf(Math.max(...TR.map(r => r.dist)))} m` : ''), pos: TR.length + 1, gold: 'own', lead: TR.length ? Math.max(...TR.map(r => r.dist)) : null, onEnd(r, P) { best(h, r, P); TR.push(r); }, done: trainScr, again: train, quit: trainScr });
  }
  function best(h, r, P) { if (r.fallen) return; const b = S.best[h.id] || 0; if (r.dist > b) { S.best[h.id] = r.dist; save(); P.extra = h.rec && r.dist > h.rec[0] ? 'Dalej niż prawdziwy rekord skoczni!' : b ? 'Twój nowy rekord na tej skoczni!' : ''; } }
  function trainScr() {
    if (!TR.length) return setup('train', true); const h = hill(SU.hill);
    show('train', `<section class="panel nar">${head('Trening', h.city + ', HS ' + h.HS)}<div class="body"><table><tr><th>Skok</th><th class="n">Metry</th><th class="n">Styl</th><th class="n">Belka</th><th class="n">Nota</th></tr>${TR.map((r, i) => `<tr class="${i === TR.length - 1 ? 'last' : ''}"><td>${i + 1}</td><td class="n">${nf(r.dist)}</td><td class="n">${nf(r.style)}</td><td class="n">${r.gate}</td><td class="n">${nf(r.total)}</td></tr>`).join('')}</table></div><div class="foot"><button class="btn p" id="ag">Kolejny skok</button><button class="btn" id="cf">Zmień warunki</button></div></section>`); on('#ag', train); on('#cf', () => setup('train', true)); on('.back', menu);
  }

  // ---------- konkurs ----------
  // złoty plastron: lider klasyfikacji cyklu, a gdy jej jeszcze nie ma, lider tego konkursu po 1. serii
  const isGold = (ev, j) => {
    let id = null, m = 0; for (const k in ev.standings) if (ev.standings[k] > m) { m = ev.standings[k]; id = k; } if (id) return j.id === id;
    const e = ev.done ? ev.final[0] : ev.stage === '2' ? ev.r1[0] : null; return !!e && (ev.type === 'team' ? e.js.includes(j) : e.j === j);
  };
  let EV = null, coach = 0, oneOff = true, full = false;
  const jumpsTxt = e => e.jumps.map(r => nf(r.dist)).join(' / ');
  function evTable(ev, all) {
    const rows = ev.done ? ev.final : ev.ranking(), last = ev.last, need = ev.fly ? 40 : 50, cut = ev.done ? 0 : ev.type === 'team' ? 8 : ev.stage === 'Q' ? need : ev.stage === '1' ? 30 : 0, mine = ev.type === 'team' ? new Set(ev.humans.map(h => (J(h) || {}).nat)) : new Set(ev.humans), lim = all ? 999 : 15;
    if (!rows.length || (ev.type === 'team' && !rows[0].jumps)) return '<p class="sub">Jeszcze nikt nie skoczył w tej serii.</p>';
    const l = rows.map((e, i) => ({ e, i, me: ev.type === 'team' ? mine.has(e.nat) : mine.has(e.j.id) })).filter(x => x.i < lim || x.me || (last && x.e.j === last.j));
    return `<table><tr><th></th><th>${ev.type === 'team' ? 'Drużyna' : 'Zawodnik'}</th><th class="n hidem">${ev.type === 'team' ? 'Skoki' : 'Metry'}</th><th class="n">Nota</th></tr>${l.map(({ e, i, me }) => `<tr class="${me ? 'me' : last && !ev.done && e.j === last.j && e.j ? 'last' : ''} ${cut && i + 1 === cut ? 'cut' : ''}"><td class="n">${i + 1}</td><td>${ev.type === 'team' ? flag(e.nat) + NATIONS[e.nat][0] : flag(e.j.nat) + esc(e.j.name)}</td><td class="n hidem">${ev.type === 'team' ? (e.jumps || []).length : jumpsTxt(e)}</td><td class="n">${nf(e.total)}</td></tr>`).join('')}</table>${rows.length > lim ? '<button class="btn s" id="full">Pokaż całą tabelę</button>' : ''}`;
  }
  // ---------- prezentacja ostatniej dziesiątki ----------
  let TOP = null; const topAt = ev => ev.type !== 'team' && ev.stage === '2' && !ev.topped && !ev.stageOver && ev.idx >= ev.order.length - 10;
  function topScr(ev, next) {
    const h = ev.hill; loadHill(h, ev.cond); attract = null; const L = ev.order.slice(-10).map(j => { const e = ev.res[j.id]; return { j, pos: ev.r1.indexOf(e) + 1, d: e.jumps[0].dist, t: e.jumps[0].total }; }), lead = L[L.length - 1];
    show('top', `<div class="t10"><header><b>Nasze Skoki</b><span>Najlepsi po 1. serii<small>${h.city} HS ${h.HS}</small></span></header><ol>${[...L].reverse().map(q => `<li data-p="${q.pos}" class="${ev.isHuman(q.j) ? 'me' : ''}"><i>${q.pos}</i>${flag(q.j.nat)}<b>${esc(q.j.name)}</b><span class="hidem">${nf(q.d)} m</span><u>${nf(q.t)}</u></li>`).join('')}</ol><div class="tp"><div id="tpf"></div><div class="tpn" id="tpn"></div></div><button class="btn" id="tskip">Pomiń</button></div>`); W.menuShift = null;
    kom.top10(); TOP = { ev, L, i: -1, t: 9, lead, end: () => { TOP = null; kom.stop(); W.card = null; next(); } }; on('#tskip', () => TOP && TOP.end());
  }
  const TS = 2.1;
  function topTick(dt) {
    const Q = TOP, ev = Q.ev; Q.t += dt; if (Q.i < Q.L.length && Q.t > TS) {
      Q.t = 0; Q.i++; const q = Q.L[Q.i], n = $('#tpn'); if (q) { W.setJumper(q.j, q.j.bib, isGold(ev, q.j)); const e = ui.querySelector(`[data-p="${q.pos}"]`), was = ui.querySelector('.t10 .now'); if (was) was.classList.remove('now'); e.classList.add('on', 'now'); n.innerHTML = `<i>${q.pos}</i><div><b>${flag(q.j.nat)}${esc(q.j.name)}</b><span>${nf(q.d)} m, ${nf(q.t)} pkt${q === Q.lead ? ', prowadzi' : `, strata ${nf(Q.lead.t - q.t)} pkt`}</span></div>`; } else { $('.t10').classList.add('all'); const e = ui.querySelector('.t10 .now'); if (e) e.classList.remove('now'); }
    }
    const b = $('#tpf').getBoundingClientRect(), k = Q.i >= Q.L.length ? 0 : clamp(Math.min(Q.t / .5, (TS - Q.t) / .22), 0, 1), n = $('#tpn'); n.style.opacity = k; n.style.transform = `translateX(${((1 - k) * 60).toFixed(1)}px)`;
    W.card = k > 0 && b.width > 10 ? { x: b.left, y: innerHeight - b.bottom, w: b.width, h: b.height, k, t: Q.t + .25, ch: Body.cheer(Q.L[Q.i].j, 'top') } : null; W.orbit(dt, null);
    if (Q.i >= Q.L.length && Q.t > 2.4 && !Q.out) { Q.out = 1; sting('Ostatnia dziesiątka', () => { if (TOP === Q) Q.end(); }); }
  }
  // ---------- ceremonia: podium, potem wyniki jak w telewizji ----------
  let CER = null; const xsvg = n => flag(n).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ').replace('viewBox', 'width="256" height="168" viewBox');
  const PER = 10, CT = [3.6, 3.6, 4.8]; // ile trwają ujęcia: trzecie, drugie i pierwsze miejsce
  function cerScr(ev, skip) {
    const h = ev.hill, team = ev.type === 'team', F = ev.final, n = Math.min(3, F.length); loadHill(h, ev.cond); attract = null; W.menuShift = null; W.card = null; snd.on();
    W.podium(F.slice(0, n).map(e => ({ js: team ? e.js : [e.j], gold: (team ? e.js : [e.j]).map(j => isGold(ev, j)), flag: xsvg(team ? e.nat : e.j.nat) })), Znak(h));
    show('cer', `<div class="cer"><header><div class="zn">${Znak(h)}</div><div><b>Nasze Skoki</b><span>${h.city} HS ${h.HS}</span></div></header><div class="cp" id="cp"></div><button class="btn" id="cskip">Pomiń</button></div>`); W.menuShift = null;
    CER = { ev, F, team, i: n, t: 0, T: 0, pg: -1, tab: false, next() { if (!this.tab) { this.i = 0; this.tab = true; this.pt = 0; tvTable(this); } else cerEnd(() => finEv(ev)); } }; if (skip) CER.next(); else { cerCard(CER); on('#cskip', () => CER && CER.next()); }
  }
  const cerEnd = f => { kom.stop(); CER = null; W.podEnd(); f(); };
  function cerCard(C) {
    const e = C.F[C.i - 1], c = $('#cp'); if (!c) return; c.innerHTML = `<i class="p${C.i}">${C.i}</i><div><b>${C.team ? flag(e.nat) + NATIONS[e.nat][0] : flag(e.j.nat) + esc(e.j.name)}</b><span>${nf(e.total)} pkt${C.team ? '' : `, ${e.jumps.map(q => nf(q.dist) + ' m').join(' i ')}`}</span>${C.team ? `<small>${e.js.map(j => esc(j.name)).join(', ')}</small>` : ''}</div>`; c.classList.remove('in'); void c.offsetWidth; c.classList.add('in'); kom.podium(C.i, C.first !== false); C.first = false;
    snd.crowd(C.i === 1, C.i === 1 ? .95 : .6); if (C.i === 1) [[392, 0], [523, 170], [659, 340], [784, 520]].forEach(q => setTimeout(() => snd.tone(q[0], .3, .3), q[1]));
  }
  function tvTable(C) { kom.table();
    const ev = C.ev, h = ev.hill, N = C.F.length, best = ev.best && ev.best.dist;
    show('cer', `<div class="cer tab"><section class="tvt"><header><div class="zn">${Znak(h)}</div><div><b>Wyniki konkursu</b><span>${h.city} HS ${h.HS}, ${typeN[ev.type] || typeN.ind}</span></div><em id="tvp"></em></header><div class="tvh"><span></span><span></span><span>${C.team ? 'Drużyna' : 'Zawodnik'}</span>${C.team ? '<u>Najdalej</u>' : '<u>1. seria</u><u>2. seria</u>'}<u>Nota</u></div><ol id="tvo" class="${C.team ? 'tm' : ''}"></ol>${best && !C.team ? `<p>Najdłuższy skok: <b>${esc(ev.best.j.name)}, ${nf(best)} m</b></p>` : ''}<div class="foot"><button class="btn p" id="cnext">Dalej</button><button class="btn" id="cfull">Pełne wyniki</button>${N > PER ? '<button class="btn" id="cpg">Kolejne miejsca</button>' : ''}</div></section></div>`); W.menuShift = null;
    on('#cnext', () => C.next()); on('#cfull', () => cerEnd(() => { full = true; evScr(); })); on('#cpg', () => tvPage(C)); C.pg = -1; tvPage(C); snd.swish();
  }
  function tvPage(C) {
    const ev = C.ev, N = Math.min(C.F.length, 30), P = Math.ceil(N / PER), team = C.team; C.pg = (C.pg + 1) % P; C.pt = 0; const a = C.pg * PER, L = C.F.slice(a, Math.min(N, a + PER)).map((e, i) => ({ e, p: a + i + 1 })), my = team ? new Set(ev.humans.map(x => (J(x) || {}).nat)) : new Set(ev.humans), mine = e => team ? my.has(e.nat) : my.has(e.j.id);
    C.F.forEach((e, i) => { if (mine(e) && !L.some(q => q.e === e) && L.length < PER + 2) L.push({ e, p: i + 1, x: 1 }); });
    $('#tvo').innerHTML = L.map(({ e, p, x }, i) => { const d = (e.jumps || []).map(q => q.dist), top = team ? Math.max(0, ...d) : 0; return `<li class="${mine(e) ? 'me' : ''} ${x ? 'x' : ''} ${p < 4 ? 'p' + p : ''}" style="animation-delay:${((L.length - 1 - i) * .09).toFixed(2)}s"><i>${p}</i>${flag(team ? e.nat : e.j.nat)}<b>${team ? NATIONS[e.nat][0] : esc(e.j.name)}</b>${team ? `<u>${top ? nf(top) + ' m' : ''}</u>` : `<u>${d[0] != null ? nf(d[0]) : ''}</u><u>${d[1] != null ? nf(d[1]) : ''}</u>`}<u class="s">${nf(e.total)}</u></li>`; }).join('');
    const e = $('#tvp'); e.textContent = P > 1 ? `${a + 1}–${Math.min(N, a + PER)} z ${N}` : '';
  }
  function cerTick(dt) {
    const C = CER; C.t += dt; if (!C.tab) { const T = C.i ? CT[3 - C.i] : 4.2; if (C.t > T) { C.t = 0; if (C.i > 0) { C.i--; if (C.i) cerCard(C); else { $('#cp').classList.remove('in'); snd.crowd(true, .9); } } else C.next(); } }
    else if (C.F.length > PER && (C.pt += dt) > 8) tvPage(C);
    if (CER === C && W.pod) W.podTick(dt, C.i, C.tab ? innerWidth < innerHeight ? [0, .3] : [-.27, 0] : null);
  }
  function finEv(ev) { EV = null; full = false; if (oneOff) return menu(); const s = season(); s.finish(ev); save(); seasonScr(); }
  function evScr() {
    if (W.pod) W.podEnd();
    if (topAt(EV)) { const ev = EV, f = ev.after || evScr; ev.topped = true; ev.after = null; return topScr(ev, () => { if (EV === ev) f(); }); }
    const ev = EV, h = ev.hill; loadHill(h, ev.cond); attract = null;
    const over = ev.stageOver, hu = !over && ev.isHuman(ev.cur), left = ev.order.length - ev.idx, mineLeft = ev.order.slice(ev.idx).some(j => ev.isHuman(j)); let nx = '';
    if (!over) { const o = ev.prep(), j = o.j, tb = ev.toBeat(o), f1 = ev.first(j); let vs = ''; if (ev.pairs && ev.stage === '1') { const p = ev.pairs.find(p => p.includes(j)), r = p[0] === j ? p[1] : p[0], d = ev.res[r.id]; vs = `Para KO: ${esc(r.name)}${d ? ' (' + nf(d.total) + ' pkt)' : ''}. `; }
      nx = `<div class="next">${flag(j.nat)}<div class="gr"><b>${esc(j.name)}</b><span class="sub">${vs}${ev.idx + 1} z ${ev.order.length}. ${wtxt(o.wind.mean)}.${f1 ? ` W 1. serii ${nf(f1.r.dist)} m, ${f1.pos}. miejsce.` : ''}${tb ? ` Na prowadzenie: ${nf(tb)} m.` : ''}</span></div>${hu ? '' : `<span class="sub">Belka ${o.gate}${o.coach ? `, trener obniżył o ${o.coach}` : ''}</span>`}</div>${hu ? `<div class="cb in">${coachBox(h, Object.assign({}, o, { gate: ev.gate - coach }))}</div>` : ''}`; }
    let fin = ''; if (ev.done) { const F = ev.final; fin = `<div class="pod">${[1, 0, 2].map(i => F[i] ? `<div>${flag(ev.type === 'team' ? F[i].nat : F[i].j.nat)}<big>${i + 1}</big>${ev.type === 'team' ? NATIONS[F[i].nat][0] : esc(F[i].j.name)}<br>${nf(F[i].total)}</div>` : '').join('')}</div>${ev.best ? `<p class="note">Najdłuższy skok: ${esc(ev.best.j.name)}, ${nf(ev.best.dist)} m.</p>` : ''}`; }
    show('event', `<section class="panel" style="width:min(560px,100%)">${head(h.city + ' HS ' + h.HS, ev.done ? 'Koniec konkursu' : ev.label() + (over ? ', koniec' : ', zostało ' + left))}<div class="body">${fin}${nx}${evTable(ev, full)}</div><div class="foot">${ev.done ? `<button class="btn p" id="fin">${oneOff ? 'Zakończ' : 'Klasyfikacja'}</button><button class="btn" id="pod">Podium</button>` : over ? `<button class="btn p" id="adv">${ev.stage === 'Q' ? 'Do konkursu' : ev.stage === '1' ? 'Do serii finałowej' : 'Podium'}</button>` : hu ? '<button class="btn p" id="jmp">Skacz</button>' : `${mineLeft ? '<button class="btn p" id="mine">Do mojego skoku</button>' : '<button class="btn p" id="all">Dokończ serię</button>'}<button class="btn" id="one">Następny wynik</button><button class="btn" id="live">Oglądaj skok</button>`}</div></section>`);
    on('.back', () => { if (ev.done) return $('#fin').click(); ask('Wyjść z konkursu?', oneOff ? 'Wyniki tego konkursu przepadną.' : 'Ten konkurs trzeba będzie zacząć od nowa. Reszta cyklu jest zapisana.', 'Wyjdź', () => { EV = null; oneOff ? menu() : seasonScr(); }); });
    on('#full', () => { full = true; evScr(); }); on('[data-gate]', e => { coach = clamp(coach + +e.dataset.gate, 0, Math.min(5, ev.gate - 1)); evScr(); });
    on('#one', () => { ev.auto(); evScr(); }); on('#all', () => { while (!ev.stageOver && !topAt(ev)) ev.auto(); evScr(); });
    const mine = () => { while (!ev.stageOver && !topAt(ev) && !ev.isHuman(ev.cur)) ev.auto(); if (topAt(ev)) ev.after = mine; evScr(); }; on('#mine', mine);
    on('#adv', () => { if (ev.done) return; full = false; ev.advance(); if (!ev.done) return evScr(); sting('Podium', () => { if (EV === ev) cerScr(ev); }); }); on('#pod', () => cerScr(ev)); on('#live', () => jumpEv(false)); on('#jmp', () => jumpEv(true));
    on('#fin', () => finEv(ev));
  }
  // plansza jak w transmisji: wynik z 1. serii i odległość dająca prowadzenie
  const tvInfo = (ev, o) => {
    const f = ev.first(o.j), n = ev.need(o), team = ev.type === 'team', who = n && (team ? NATIONS[n.L.nat][0] : n.L.j.name); if (ev.stage === 'Q' && !n) return '';
    const lead = !n ? [team ? 'Pierwszy w kolejce' : 'Pierwszy w serii', 'Otwiera'] : n.easy ? ['Prowadzi ' + who, 'Wystarczy ustać'] : n.far ? [`Prowadzi ${who}, strata ${nf(n.gap)} pkt`, 'Poza zasięgiem'] : [`Prowadzi ${who}`, nf(n.d) + ' m'];
    return `<div class="tv">${f ? `<div><small>1. seria</small><b>${nf(f.r.dist)} m</b><small>${nf(f.r.total)} pkt, ${team ? 'drużyna ' : ''}${f.pos}. miejsce</small></div>` : ''}<div class="ld"><small>${n && !n.easy && !n.far ? 'Na prowadzenie' : 'Prowadzenie'}</small><b>${lead[1]}</b><small>${esc(lead[0])}</small></div></div>`;
  };
  function jumpEv(hu) {
    const ev = EV, o = Object.assign({}, ev.prep()); if (hu) o.gate = ev.gate - coach; const two = ev.stage === '2' || ev.type === 'team';
    startJump(ev.hill, ev.cond, o, { ev, gold: isGold(ev, o.j), cond: ev.cond, human: hu, sub: `${ev.label()}, ${ev.idx + 1} z ${ev.order.length}`, lead: ev.toBeat(o), info: () => tvInfo(ev, o), relead: () => ev.toBeat(o), onEnd(r, P) { if (hu) best(ev.hill, r, P); ev.submit(r); coach = 0; if (two) P.sum = r.sum; const R = ev.ranking(); P.posNow = (ev.type === 'team' ? R.findIndex(t => t.js.includes(o.j)) : R.findIndex(e => e.j === o.j)) + 1; if (r.gateDown) P.extra = (P.extra || '') + ' Jury obniża belkę.'; }, done: evScr, quit: evScr });
  }

  // ---------- turnieje ----------
  const T4 = CAL.filter(c => c.cup === 't4'), mk = (...a) => a.map(x => Array.isArray(x) ? { hill: x[0], type: x[1] || 'ind', qual: x[2] !== false } : { hill: x, type: 'ind' });
  const PRE = [
    { n: 'Puchar Świata 2026/27', d: 'Pełny kalendarz mężczyzn: 30 konkursów od Lillehammer do Planicy, w tym drużynowe.', cal: CAL, mode: 'pts' },
    { n: 'Puchar Świata od teraz', d: 'Wchodzisz po Engelbergu z prawdziwą klasyfikacją z 20.12.2026. Prowadzi Stephan E. z 666 pkt.', cal: CAL.slice(CAL_REAL_FROM), mode: 'pts', real: 1 },
    { n: 'Cztery Skocznie', d: 'Oberstdorf, Garmisch-Partenkirchen, Innsbruck i Bischofshofen. System KO, liczy się suma not.', cal: T4, mode: 'sum' },
    { n: 'Puchar Lotów', d: 'Vikersund, Kulm, Oberstdorf i Planica, po dwa konkursy na mamutach.', cal: mk(['vikersund', 'ind', false], ['vikersund', 'ind', false], ['kulm', 'ind', false], ['kulm', 'ind', false], ['oberstdorff', 'ind', false], ['oberstdorff', 'ind', false], ['planica', 'ind', false], ['planica', 'ind', false]), mode: 'pts' },
    { n: 'Weekend w Polsce', d: 'Wisła i Zakopane, dwa konkursy indywidualne i drużynówka. Suma not.', cal: mk('wisla', ['zakopane', 'team'], 'zakopane'), mode: 'sum' },
    { n: 'Skandynawska Szóstka', d: 'Ruka, Lahti, Falun, Oslo, Lillehammer i Vikersund. Suma not.', cal: mk('ruka', 'lahti', 'falun', 'oslo', 'lillehammer', 'vikersund'), mode: 'sum' }];
  function cups() {
    show('cups', `<section class="panel">${head('Puchar Świata i turnieje')}<div class="body"><div class="cal">${[...PRE, ...S.cups].map((c, i) => `<div style="grid-template-columns:minmax(0,1fr) auto"><span><b>${esc(c.n)}</b><br><span class="sub">${esc(c.d || c.cal.map(x => hill(x.hill).city).join(', ') + '. ' + (c.mode === 'sum' ? 'Suma not.' : 'Punkty Pucharu Świata.'))}</span></span><span class="row" style="flex-wrap:nowrap">${i >= PRE.length ? `<button class="btn s" data-e="${i - PRE.length}">Edytuj</button>` : ''}<button class="btn s p" data-s="${i}">Graj</button></span></div>`).join('')}</div></div><div class="foot"><button class="btn k gr" id="new">Stwórz własny turniej</button></div></section>`);
    on('.back', menu); on('#new', () => maker({ n: 'Mój turniej', mode: 'pts', cal: mk('zakopane', 'lahti', 'planica') }, -1)); on('[data-e]', e => maker(JSON.parse(JSON.stringify(S.cups[+e.dataset.e])), +e.dataset.e)); on('[data-s]', e => cupStart([...PRE, ...S.cups][+e.dataset.s]));
  }
  function cupStart(c) {
    const s = season(), run = s && !s.over;
    show('cupstart', `<section class="panel nar">${head(esc(c.n), c.cal.length + (c.cal.length === 1 ? ' konkurs' : c.cal.length < 5 ? ' konkursy' : ' konkursów'))}<div class="body">${pickRow()}<p class="sub">Możesz wybrać do czterech skoczków i grać na zmianę przy jednym komputerze.</p>${diffRow()}<div class="sec"><h3>Kalendarz</h3>${calList(c.cal, -1)}</div>${run ? `<p class="note">Trwa już cykl „${esc(s.name)}”. Nowy go zastąpi.</p>` : ''}</div><div class="foot"><button class="btn p" id="go">Rozpocznij</button></div></section>`);
    on('.back', cups); on('#pick', () => picker(() => cupStart(c), 4)); on('[data-d]', e => { S.diff = +e.dataset.d; save(); cupStart(c); });
    on('#go', () => { const o = { name: c.n, cal: c.cal, mode: c.mode, humans: [...S.sel], diff: S.diff }; if (c.real) { o.pts = {}; o.nat = {}; JUMPERS.forEach(j => { if (j.wc) { o.pts[j.id] = j.wc; o.nat[j.nat] = (o.nat[j.nat] || 0) + j.wc; } }); } S.season = new Season(o); save(); seasonScr(); });
  }
  const calList = (cal, cur, hist) => `<div class="cal">${cal.map((c, i) => { const h = hill(c.hill), d = hist && hist.find(x => x.i === i), w = d && d.podium[0]; return `<div class="${i === cur ? 'cur' : d ? 'old' : ''}"><span>${c.date || i + 1 + '.'}</span><span><b>${h.city}</b> HS ${h.HS}, ${typeN[c.type || 'ind']}</span><span>${w ? `${flag(w.nat)}` : ''}${w ? `<span class="hidem"> ${w.name ? esc(w.name) : NATIONS[w.nat][0]}</span>` : ''}${d && d.me[0] && d.me[0].pos ? ` <b>${d.me[0].pos}.</b>` : ''}</span></div>`; }).join('')}</div>`;
  let tab = 'main';
  function seasonScr() {
    const s = season(); if (!s) return cups(); const c = s.cal[s.idx]; S.hill = c ? c.hill : S.hill; loadHill(hill(S.hill), defCond(hill(S.hill))); attract = null;
    const tabs = [['main', s.mode === 'pts' ? 'Generalna' : 'Suma not'], s.cup && s.mode === 'pts' ? ['cup', 'Cztery Skocznie'] : 0, s.flyPts && s.cal.some(x => !build(hill(x.hill)).fly) ? ['fly', 'Loty'] : 0, ['nat', 'Narody'], ['cal', 'Kalendarz']].filter(Boolean); if (!tabs.some(t => t[0] === tab)) tab = 'main';
    const T = tab === 'cal' ? null : s.table(tab), win = s.over && s.table('main')[0], wj = win && J(win[0]);
    const tb = T && (T.length ? `<table><tr><th></th><th>${tab === 'nat' ? 'Kraj' : 'Zawodnik'}</th><th class="n">${tab === 'cup' || (tab === 'main' && s.mode === 'sum') ? 'Nota' : 'Punkty'}</th></tr>${T.map(([k, v], i) => { const j = tab === 'nat' ? null : J(k); if (tab !== 'nat' && !j) return ''; const me = s.humans.includes(k); return i < 30 || me ? `<tr class="${me ? 'me' : ''}"><td class="n">${i + 1}</td><td>${tab === 'nat' ? flag(k) + NATIONS[k][0] : flag(j.nat) + esc(j.name)}</td><td class="n">${tab === 'cup' || (tab === 'main' && s.mode === 'sum') ? nf(v) : Math.round(v)}</td></tr>` : ''; }).join('')}</table>` : '<p class="sub">Tabela wypełni się po pierwszym konkursie.</p>');
    show('season', `<section class="panel" style="width:min(560px,100%)">${head(esc(s.name), s.over ? 'Cykl zakończony' : `Konkurs ${s.idx + 1} z ${s.cal.length}`)}<div class="body">${wj ? `<div class="next">${flag(wj.nat)}<div><b>${esc(wj.name)}</b><span class="sub">wygrywa cały cykl</span></div></div>` : c ? `<div class="next"><div class="gr"><b>${hill(c.hill).city}, ${hill(c.hill).name}</b><span class="sub">HS ${hill(c.hill).HS}, ${typeN[c.type || 'ind']}${c.date ? ', ' + c.date : ''}</span></div></div>` : ''}<div class="seg">${tabs.map(t => `<button data-t="${t[0]}" class="${tab === t[0] ? 'on' : ''}">${t[1]}</button>`).join('')}</div>${tab === 'cal' ? calList(s.cal, s.idx, s.hist) : tb}</div><div class="foot">${s.over ? '<button class="btn p" id="end">Nowy cykl</button>' : '<button class="btn p" id="go">Na skocznię</button><button class="btn" id="sim">Rozegraj beze mnie</button>'}</div></section>`);
    on('.back', menu); on('[data-t]', e => { tab = e.dataset.t; seasonScr(); }); on('#end', () => { S.season = null; save(); cups(); });
    const st = () => { const l = pool(); s.humans = s.humans.filter(J); EV = s.start(l); save(); oneOff = false; full = false; coach = 0; };
    on('#go', () => { snd.on(); st(); enter(EV.hill, EV.cond, evScr, 1); }); on('#sim', () => { st(); do { while (!EV.stageOver) EV.auto(); } while (EV.advance()); full = false; evScr(); });
  }
  function maker(c, idx) {
    const re = () => { const y = $('.body').scrollTop; maker(c, idx); $('.body').scrollTop = y; };
    show('tour', `<section class="panel">${head('Kreator turnieju')}<div class="body"><div class="sec"><label for="tn"><h3>Nazwa</h3></label><input type="text" id="tn" maxlength="40" value="${esc(c.n)}"></div><div class="sec"><h3>Klasyfikacja</h3><div class="seg"><button data-m="pts" class="${c.mode === 'pts' ? 'on' : ''}">Punkty 100–80–60…</button><button data-m="sum" class="${c.mode === 'sum' ? 'on' : ''}">Suma not</button></div></div><div class="sec"><h3>Konkursy</h3>${c.cal.map((x, i) => `<div class="ed"><b>${i + 1}.</b><select id="h${i}" data-i="${i}" class="sh" aria-label="Skocznia">${HILLS.map(h => `<option value="${h.id}" ${h.id === x.hill ? 'selected' : ''}>${h.city} HS ${h.HS}</option>`).join('')}</select><select id="t${i}" data-i="${i}" class="st" aria-label="Zasady">${[['ind1', 'Indywidualny z kwalifikacjami'], ['ind0', 'Indywidualny bez kwalifikacji'], ['ko1', 'KO z kwalifikacjami'], ['team0', 'Drużynowy']].map(t => `<option value="${t[0]}" ${t[0] === x.type + (x.type === 'team' || x.qual === false ? 0 : 1) ? 'selected' : ''}>${t[1]}</option>`).join('')}</select><span class="row" style="gap:4px;flex-wrap:nowrap"><button class="x" data-u="${i}" aria-label="W górę">↑</button><button class="x" data-x="${i}" aria-label="Usuń">×</button></span></div>`).join('')}<button class="btn" id="add">Dodaj konkurs</button></div></div><div class="foot"><button class="btn p" id="sv">Zapisz turniej</button>${idx >= 0 ? '<button class="btn" id="del">Usuń</button>' : ''}</div></section>`);
    on('.back', cups); $('#tn').oninput = e => { c.n = e.target.value; }; on('[data-m]', e => { c.mode = e.dataset.m; re(); }); on('.sh', e => { c.cal[+e.dataset.i].hill = e.value; }, 'change'); on('.st', e => { const x = c.cal[+e.dataset.i], v = e.value; x.type = v.slice(0, -1); x.qual = v.slice(-1) === '1'; }, 'change');
    on('[data-u]', e => { const i = +e.dataset.u; if (i) { [c.cal[i - 1], c.cal[i]] = [c.cal[i], c.cal[i - 1]]; re(); } }); on('[data-x]', e => { if (c.cal.length > 1) { c.cal.splice(+e.dataset.x, 1); re(); } else toast('Turniej musi mieć choć jeden konkurs.'); }); on('#add', () => { if (c.cal.length >= 40) return toast('Limit to 40 konkursów.'); const l = c.cal[c.cal.length - 1]; c.cal.push({ hill: HILLS[(HILLS.findIndex(h => h.id === l.hill) + 1) % HILLS.length].id, type: 'ind', qual: true }); re(); $('.body').scrollTop = 1e6; });
    on('#sv', () => { c.n = c.n.trim() || 'Mój turniej'; if (idx >= 0) S.cups[idx] = c; else S.cups.push(c); save(); cups(); toast('Turniej zapisany.'); }); on('#del', () => ask('Usunąć turniej?', esc(c.n) + ' zniknie z listy.', 'Usuń', () => { S.cups.splice(idx, 1); save(); cups(); }));
  }

  // ---------- skoczkowie ----------
  function picker(done, max, q) {
    q = q || ''; const l = pool().slice().sort((a, b) => (b.own ? 1 : 0) - (a.own ? 1 : 0) || b.r - a.r), row = j => `<button data-j="${j.id}" class="${S.sel.includes(j.id) ? 'on' : ''}">${flag(j.nat)}<span>${esc(j.name)}</span><i title="Forma ${j.r}"><u style="width:${clamp((j.r - 50) * 2, 4, 100)}%"></u></i><span class="chk">${S.sel.includes(j.id) ? '✓' : ''}</span></button>`;
    show('pick', `<section class="panel nar">${head('Kto skacze', max > 1 ? 'Do ' + max + ' zawodników, pasek to forma' : 'Pasek to forma')}<div class="body"><input type="text" id="q" placeholder="Szukaj imienia lub kraju" aria-label="Szukaj" value="${esc(q)}"><div class="jl" id="jl"></div></div><div class="foot"><button class="btn p" id="ok">Gotowe</button></div></section>`);
    const draw = () => { const f = $('#q').value.toLowerCase(); $('#jl').innerHTML = l.filter(j => (j.name + ' ' + NATIONS[j.nat][0] + ' ' + j.nat).toLowerCase().includes(f)).map(row).join('') || '<p class="sub">Nikogo takiego nie ma na liście.</p>'; ui.querySelectorAll('[data-j]').forEach(b => b.onclick = () => { const id = b.dataset.j; if (max === 1) S.sel = [id]; else if (S.sel.includes(id)) { if (S.sel.length > 1) S.sel = S.sel.filter(x => x !== id); } else if (S.sel.length < max) S.sel.push(id); else return toast('Najwyżej ' + max + ' zawodników.'); save(); draw(); }); };
    $('#q').oninput = draw; draw(); on('.back', done); on('#ok', done); if (max === 1) S.sel = S.sel.slice(0, 1);
  }
  function jumpers() {
    show('jumpers', `<section class="panel nar">${head('Skoczkowie')}<div class="body"><div class="sec"><h3>Twoi zawodnicy</h3>${S.custom.length ? `<div class="cal">${S.custom.map((j, i) => `<div style="grid-template-columns:30px minmax(0,1fr) auto">${flag(j.nat)}<b>${esc(j.name)}</b><button class="btn s" data-e="${i}">Edytuj</button></div>`).join('')}</div>` : '<p class="sub">Nie masz jeszcze własnego skoczka. Nowy zawodnik wystartuje w każdym konkursie obok prawdziwych.</p>'}</div><div class="sec"><h3>Wszyscy (${JUMPERS.length})</h3><div class="jl">${JUMPERS.map(j => `<div class="row" style="min-height:40px;border-bottom:1px solid var(--line);flex-wrap:nowrap">${flag(j.nat)}<b class="gr" style="font-weight:600">${esc(j.name)}</b><span class="sub">forma ${j.r}</span><button class="btn s" data-st="${j.id}" aria-label="Styl: ${esc(j.name)}">Styl i cieszynki</button></div>`).join('')}</div><p class="sub">Forma oszacowana na podstawie wyników sezonu 2026/27.</p></div></div><div class="foot"><button class="btn p" id="new">Nowy skoczek</button></div></section>`);
    on('.back', menu); on('#new', () => creator({ first: '', ini: '', nat: 'POL', r: 80, fly: 0, land: 75, suit: '#f2f2f2', suit2: '#dc143c', helmet: '#d8202f', skis: '#f6c500', goggles: '#f08a24', gloves: '#15171b', bibCol: '#2a6fdb', skin: '#e8b896', brand: 'falkner', st: Object.assign({}, STYLE) }, -1)); on('[data-st]', e => styleScr(J(e.dataset.st))); on('[data-e]', e => creator(JSON.parse(JSON.stringify(S.custom[+e.dataset.e])), +e.dataset.e));
  }
  // ---------- styl i marka nart ----------
  const SF = [['v', 'Rozwarcie nart', 0, 24, 1, '°'], ['gap', 'Rozstaw nóg', 0, 14, 1, '°'], ['edge', 'Krawędziowanie', 0, 20, 1, '°'], ['pitch', 'Dzioby nart', -5, 7, 1, '°'], ['arms', 'Ręce od ciała', 0, 1, .05, ''], ['hip', 'Biodra', -1, 1, .1, '']];
  const PS = [['Klasyczne V', { v: 14, gap: 7, edge: 8, pitch: 0, arms: .25, hip: 0 }], ['Szerokie V', { v: 20, gap: 10, edge: 12, pitch: 1, arms: .3, hip: -.2 }], ['Styl H', { v: 5, gap: 14, edge: 10, pitch: 0, arms: .4, hip: 0 }], ['Równolegle, jak dawniej', { v: 0, gap: 1, edge: 0, pitch: 2, arms: .1, hip: .7 }], ['Agresywny', { v: 17, gap: 8, edge: 5, pitch: -2, arms: .1, hip: -.6 }]];
  const sTxt = (k, v) => k === 'arms' ? (v < .15 ? 'blisko' : v > .6 ? 'szeroko' : 'luźno') : k === 'hip' ? (v < -.3 ? 'wypchnięte' : v > .3 ? 'cofnięte' : 'prosto') : nf(v, 0) + '°';
  const styleHtml = j => `<div class="sec"><h3>Marka nart</h3><div class="seg" id="br">${BRANDS.map(b => `<button data-b="${b.id}" class="${b.id === j.brand ? 'on' : ''}" style="border-left:12px solid ${b.base}">${b.name}</button>`).join('')}</div></div><div class="sec"><h3>Styl w locie</h3><div class="seg" id="ps">${PS.map((p, i) => `<button data-ps="${i}">${p[0]}</button>`).join('')}</div>${SF.map(f => `<div class="fld"><label for="s-${f[0]}">${f[1]}</label><input type="range" id="s-${f[0]}" data-sf="${f[0]}" min="${f[2]}" max="${f[3]}" step="${f[4]}" value="${j.st[f[0]]}"><output>${sTxt(f[0], j.st[f[0]])}</output></div>`).join('')}<p class="sub" id="se"></p></div>`;
  // cieszynki: osobny gest na każdą okazję, podgląd od razu na skoczku
  let slot = 'pre'; const cheerHtml = j => `<div class="sec" id="chs"><h3>Cieszynki</h3><div class="seg" id="csl">${Body.SLOTS.map(q => `<button data-csl="${q[0]}" class="${q[0] === slot ? 'on' : ''}">${q[1]}</button>`).join('')}</div><div class="seg chg">${Body.CHEERS.map(c => `<button data-chr="${c.id}" class="${c.id === Body.cheer(j, slot) ? 'on' : ''}">${c.n}</button>`).join('')}</div><p class="sub">${{ pre: 'Na planszy z nazwiskiem, gdy skoczek siedzi na belce.', top: 'W prezentacji dziesiątki przed serią finałową.', run: 'Na wybiegu po dalekim skoku z czystym lądowaniem.', pod: 'Podczas ceremonii po konkursie.' }[slot]}</p></div>`;
  function cheerBind(j) {
    const again = () => { $('#chs').outerHTML = cheerHtml(j); cheerBind(j); }, demo = () => { pose = { ch: Body.cheer(j, slot) }; W.pvC = null; ui.querySelectorAll('[data-p]').forEach(b => b.classList.remove('on')); };
    on('[data-csl]', e => { slot = e.dataset.csl; demo(); again(); }); on('[data-chr]', e => { j.ch = Object.assign({}, j.ch, { [slot]: e.dataset.chr }); demo(); again(); });
  }
  const styleFx = j => { const s = new Jump(W.h, { j, gate: 10, wind: { mean: 0, gust: 0, cross: 0 }, seed: 1 }), p = x => (x > 0 ? '+' : '') + nf(x * 100, 1) + '%'; const e = $('#se'); if (e) e.textContent = `Nośność ${p(s.stL - 1)}, opór ${p(s.stD - 1)}, stabilność ${p(s.stS - 1)}. Wpływ na odległość jest mały, liczy się głównie prowadzenie.`; };
  function styleBind(j, redraw) {
    const up = () => { styleFx(j); clearTimeout(creator.t); creator.t = setTimeout(() => { if (view === 'maker') W.setJumper(j, 7, 'own'); }, 50); }, lot = () => { pose = 'lot'; ui.querySelectorAll('[data-p]').forEach(b => b.classList.toggle('on', b.dataset.p === 'lot')); };
    on('[data-b]', e => { j.brand = e.dataset.b; ui.querySelectorAll('[data-b]').forEach(b => b.classList.toggle('on', b === e)); up(); });
    on('[data-ps]', e => { j.st = Object.assign({}, PS[+e.dataset.ps][1]); SF.forEach(f => { const i = $('#s-' + f[0]); i.value = j.st[f[0]]; i.nextElementSibling.textContent = sTxt(f[0], j.st[f[0]]); }); lot(); up(); });
    ui.querySelectorAll('[data-sf]').forEach(e => e.oninput = () => { j.st = Object.assign({}, j.st, { [e.dataset.sf]: +e.value }); e.nextElementSibling.textContent = sTxt(e.dataset.sf, +e.value); lot(); up(); }); styleFx(j);
  }
  function styleScr(j0) {
    const j = Object.assign({}, j0, { st: Object.assign({}, j0.st) }), y = $('.body') ? $('.body').scrollTop : 0, back = () => { jumpers(); $('.body').scrollTop = y; }; pose = 'lot'; W.setJumper(j, 7, 'own');
    show('maker', `<section class="panel nar low">${head(esc(j.name))}<div class="body"><div class="seg">${['najazd', 'lot', 'telemark'].map(p => `<button data-p="${p}" class="${p === pose ? 'on' : ''}">${p[0].toUpperCase() + p.slice(1)}</button>`).join('')}</div>${cheerHtml(j)}${styleHtml(j)}</div><div class="foot"><button class="btn p" id="sv">Zapisz</button><button class="btn" id="rs">Przywróć</button></div></section>`);
    styleBind(j); cheerBind(j); on('.back', back); on('[data-p]', e => { pose = e.dataset.p; ui.querySelectorAll('[data-p]').forEach(b => b.classList.toggle('on', b === e)); });
    on('#sv', () => { j0.st = j.st; j0.brand = j.brand; j0.ch = j.ch; S.styles[j.id] = { st: j.st, brand: j.brand, ch: j.ch }; save(); back(); toast('Zapisano styl: ' + j.name); });
    on('#rs', () => { j0.st = j0.st0; j0.brand = j0.brand0; delete j0.ch; delete S.styles[j.id]; save(); back(); toast('Przywrócono styl: ' + j.name); });
  }
  function creator(j, idx) {
    const cost = () => (j.r - 60) + j.fly * 2 + (j.land - 50) * .3, MAX = 42;
    const cs = [['suit', 'Kombinezon'], ['suit2', 'Wstawki'], ['helmet', 'Kask'], ['goggles', 'Gogle'], ['skis', 'Narty'], ['gloves', 'Rękawice'], ['bibCol', 'Plastron na treningu'], ['skin', 'Cera']], at = [['r', 'Forma (odbicie i lot)', 60, 98], ['fly', 'Talent do lotów', 0, 6], ['land', 'Lądowanie', 50, 100]];
    W.setJumper(j, 7, 'own'); if (pose.ch) pose = 'lot';
    show('maker', `<section class="panel nar low">${head(idx < 0 ? 'Nowy skoczek' : 'Edytuj skoczka')}<div class="body"><div class="row"><div class="gr"><label for="fn">Imię</label><input type="text" id="fn" maxlength="22" value="${esc(j.first)}" placeholder="Mateusz"></div><div style="width:92px"><label for="li">Nazwisko</label><input type="text" id="li" maxlength="1" value="${esc(j.ini)}" placeholder="S"></div></div><div><label for="nt">Kraj</label><select id="nt">${Object.entries(NATIONS).sort((a, b) => a[1][0].localeCompare(b[1][0], 'pl')).map(([k, n]) => `<option value="${k}" ${k === j.nat ? 'selected' : ''}>${n[0]}</option>`).join('')}</select></div><div class="seg">${['najazd', 'lot', 'telemark'].map(p => `<button data-p="${p}" class="${p === pose ? 'on' : ''}">${p[0].toUpperCase() + p.slice(1)}</button>`).join('')}</div><div class="cols">${cs.map(c => `<label><input type="color" id="c-${c[0]}" data-c="${c[0]}" value="${j[c[0]]}">${c[1]}</label>`).join('')}</div>${cheerHtml(j)}${styleHtml(j)}<div class="sec"><div class="row"><h3 class="gr">Umiejętności</h3><b id="pts"></b></div>${at.map(a => `<div class="fld"><label for="a-${a[0]}">${a[1]}</label><input type="range" id="a-${a[0]}" data-a2="${a[0]}" min="${a[2]}" max="${a[3]}" value="${j[a[0]]}"><output>${j[a[0]]}</output></div>`).join('')}<p class="sub">Pula punktów trzyma zawodnika w ryzach: sama maksymalna forma zjada prawie całą.</p></div></div><div class="foot"><button class="btn p" id="sv">Zapisz</button>${idx >= 0 ? '<button class="btn" id="del">Usuń</button>' : ''}</div></section>`);
    const pt = () => { const l = Math.floor(MAX - cost()); $('#pts').textContent = 'Zostało ' + l + ' pkt'; }; pt(); styleBind(j); cheerBind(j);
    on('.back', jumpers); $('#fn').oninput = e => { j.first = e.target.value; }; $('#li').oninput = e => { j.ini = e.target.value.toUpperCase(); }; $('#nt').onchange = e => { j.nat = e.target.value; }; on('[data-p]', e => { pose = e.dataset.p; ui.querySelectorAll('[data-p]').forEach(b => b.classList.toggle('on', b === e)); });
    ui.querySelectorAll('[data-c]').forEach(e => e.oninput = () => { j[e.dataset.c] = e.value; clearTimeout(creator.t); creator.t = setTimeout(() => { if (view === 'maker') W.setJumper(j, 7, 'own'); }, 60); });
    ui.querySelectorAll('[data-a2]').forEach(e => e.oninput = () => { const k = e.dataset.a2, old = j[k]; j[k] = +e.value; while (cost() > MAX && j[k] > old) j[k]--; if (cost() > MAX) j[k] = old; e.value = j[k]; e.nextElementSibling.textContent = j[k]; pt(); });
    on('#sv', () => { const f = j.first.trim(), i = (j.ini || '').trim(); if (!f || !i) { toast('Wpisz imię i pierwszą literę nazwiska.'); return (f ? $('#li') : $('#fn')).focus(); } j.first = f; j.name = f + ' ' + i + '.'; j.own = 1; j.wc = 0; if (idx < 0) { j.id = 'c' + Date.now(); S.custom.push(j); S.sel = [j.id]; } else S.custom[idx] = j; save(); jumpers(); toast(j.name + ' gotowy do startu.'); });
    on('#del', () => ask('Usunąć skoczka?', esc(j.name) + ' zniknie też z trwającego cyklu.', 'Usuń', () => { S.custom.splice(idx, 1); S.sel = S.sel.filter(x => x !== j.id); if (!S.sel.length) S.sel = ['j13']; save(); jumpers(); }));
  }

  // ---------- ustawienia ----------
  function settings(first) {
    const seg = (id, v, l) => `<div class="seg" data-k="${id}">${l.map(x => `<button data-v="${x[0]}" class="${String(v) === String(x[0]) ? 'on' : ''}">${x[1]}</button>`).join('')}</div>`;
    show('set', `<section class="panel nar">${head(first === true ? 'Jak się skacze' : 'Sterowanie i ustawienia')}<div class="body"><div class="how"><div><b>1</b><p><strong>Start:</strong> lewy albo prawy przycisk myszy. W najeździe mysz ${S.inv ? 'w dół' : 'w górę'} pogłębia pozycję, co daje odrobinę prędkości.</p></div><div><b>2</b><p><strong>Odbicie:</strong> ${S.btn === 'one' ? 'jeden klik' : 'oba przyciski naraz'}, tuż przed końcem progu. Za wcześnie: skoczek prostuje się na rozbiegu i traci siłę. Za późno: próg ucieka mu spod nart.</p></div><div><b>3</b><p><strong>Lot:</strong> mysz ${S.inv ? 'w dół' : 'w górę'} kładzie skoczka na narty, w przeciwną stronę go podnosi. Ruch nadaje mu obrót, który trwa dalej, więc wyhamuj go lekkim ruchem w drugą stronę. Tor lotu opada, dlatego z czasem trzeba się dokładać. Małe błędy powietrze wybacza, duże wywracają skoczka w salto.</p></div><div><b>4</b><p><strong>Lądowanie:</strong> ${S.btn === 'one' ? 'lewy przycisk to telemark, prawy to dwie nogi' : 'jeden przycisk to telemark, oba naraz to dwie nogi'} (3 punkty mniej u każdego sędziego). Wciśnij około pół sekundy przed ziemią.</p></div></div><p class="sub">${touch ? 'Na ekranie dotykowym: dotknięcie to start i odbicie, przesuwanie palcem steruje, a przyciski służą do lądowania.' : 'Klawisze: 1–4 lub C kamera, kółko myszy przybliża, P pauza. Bez myszy: spacja to start, odbicie i telemark, R to dwie nogi, ↑ ↓ to pochylenie.'}</p>
    <div class="sec"><h3>Trudność</h3>${seg('help', S.help, [[2, 'Łatwa'], [1, 'Normalna'], [0, 'Ekspert']])}<p class="sub">Im trudniej, tym mniej powietrze wybacza w locie i tym dokładniej trzeba trafić w próg. Wskaźniki są tylko w samouczku.</p>${first === true ? '' : '<button class="btn s" id="tu">Uruchom samouczek</button>'}</div><div class="sec"><h3>Kamera w locie</h3>${seg('cam', S.cam, [['bok', 'Z boku'], ['za', 'Zza pleców'], ['oczy', 'Z oczu'], ['tv', 'TV']])}</div><div class="sec"><h3>Czułość myszy</h3><div class="fld"><label for="msr">Ruch w locie</label><input type="range" id="msr" min="0.2" max="3" step="0.1" value="${S.ms}"><output id="o-msr">${nf(S.ms)}</output></div>${seg('inv', S.inv, [[true, 'W dół: połóż się'], [false, 'W górę: połóż się']])}</div><div class="sec"><h3>Odbicie myszą</h3>${seg('btn', S.btn, [['dsj', 'Oba przyciski'], ['one', 'Jeden klik']])}</div><div class="sec" id="dz"><h3>Dźwięk</h3>${seg('snd', S.snd, [[true, 'Włączony'], [false, 'Wyłączony']])}${volForm()}<p class="sub">Puść suwak, żeby usłyszeć próbkę. Te same suwaki są w pauzie. Brawa słychać tylko po lądowaniu.</p></div><div class="sec"><h3>Komentator</h3>${seg('kom', S.kom, [[true, 'Włączony'], [false, 'Wyłączony']])}<p class="sub">Głos komentatora jest w całości wygenerowany przez AI. Jego głośność ustawisz suwakiem wyżej.</p></div><div class="sec"><h3>Grafika</h3>${seg('q', S.q, [['auto', 'Automatyczna'], ['max', 'Najwyższa'], ['low', 'Oszczędna']])}</div><p class="sub">Zapis gry jest w tej przeglądarce, na tym urządzeniu.</p></div>${first === true ? '<div class="foot"><button class="btn p" id="tu">Zacznij samouczek</button><button class="btn" id="ok">Pomiń</button></div>' : ''}</section>`);
    on('.back', menu); on('#ok', menu); volBind(ui, true); on('#tu', () => { snd.on(); tutor(0); }); $('#msr').oninput = e => { S.ms = +e.target.value; $('#o-msr').textContent = nf(S.ms); save(); }; ui.querySelectorAll('[data-k] button').forEach(b => b.onclick = () => { const k = b.parentNode.dataset.k, v = b.dataset.v; S[k] = k === 'help' || k === 'ms' ? +v : k === 'snd' || k === 'kom' || k === 'inv' ? v === 'true' : v; W.camMode = S.cam; W.low = S.q === 'low'; W.pr = prOf(); if (k === 'q') { fit(); loadHill(W.h, W.cond); } if (k === 'snd') { S.snd ? snd.on() : snd.quiet(.03); snd.apply(); } if (k === 'kom') kom.toggle(); save(); b.parentNode.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); });
  }

  const API = { sid: () => { if (!S.sid) { S.sid = Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join(''); save(); } return S.sid; }, $, ui, S, W, snd, esc, nf, flag, show, on, head, toast, save, J, hill, HILLS, JUMPERS, NATIONS, prof, wtxt, menu, picker, loadHill, startJump, startReplay, endPlay, sting, card, best, drawHud, calm: () => { attract = null; W.menuShift = null; }, get play() { return play; } };
  if (ONL) { ONL.init(API); Records.init(API); }
  window.__g = { S, get play() { return play; }, get ev() { return EV; }, inp, W, snd };
  setTimeout(() => { menu(); if (ONL && ONL.link) ONL.open(); else if (!S.seen) { S.seen = true; save(); settings(true); } Intro.done(); requestAnimationFrame(tick); }, 30);
}
