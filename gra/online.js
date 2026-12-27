// Gra online: pokoje na serwerze, wszyscy skaczą naraz na tej samej skoczni i przy tym samym wietrze.
window.Online = (() => {
  let A, ws = null, R = null, key = '', view = '', tries = 0, bye = true, want = null, at = 0, rolls = null, onlyMe = 0, rt = null;
  const LV = [[2, 'Łatwa'], [1, 'Normalna'], [0, 'Ekspert']], me = () => R.P.find(p => p.id === R.me) || {}, host = () => R.host === R.me, left = () => Math.max(0, Math.ceil((at - Date.now()) / 1000));
  const send = m => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); };

  // ---------- łącze ----------
  function connect(m) {
    want = m; bye = false; clearTimeout(rt); if (ws) { ws.onclose = null; ws.close(); }
    const w = ws = new WebSocket(location.origin.replace(/^http/, 'ws') + '/online');
    w.onopen = () => { tries = 0; w.send(JSON.stringify(Object.assign({ t: 'hi', sid: A.S.sid, name: A.S.nick, j: A.J(A.S.sel[0]) }, R ? { code: R.code } : want))); };
    w.onmessage = e => { const d = JSON.parse(e.data); if (d.t === 'room') room(d); else if (d.t === 'rec') replay(d); else if (d.t === 'err') { A.toast(d.m); quit(true); open(); } };
    w.onclose = e => { if (bye || w !== ws) return; if (e.code === 4001) { quit(true); A.toast('Ten pokój jest otwarty w drugiej karcie.'); return A.menu(); } if (++tries > 12) { const c = R && R.code; quit(true); A.toast('Straciliśmy połączenie z serwerem.'); if (A.play) A.endPlay(); return open(c); } if (tries === 2) A.toast('Łączę ponownie…'); rt = setTimeout(() => connect(want), Math.min(4000, 400 * tries)); };
  }
  function quit(silent) { bye = true; clearTimeout(rt); if (!silent) send({ t: 'bye' }); if (ws) { ws.onclose = null; ws.close(); } ws = null; R = null; key = ''; view = ''; stopRoll(); try { history.replaceState(null, '', location.pathname); } catch (e) { } }
  const leave = () => { const go = () => { quit(); A.menu(); }; if (!R || R.phase === 'lobby') return go(); if (onlyMe && Date.now() - onlyMe < 3000) return go(); onlyMe = Date.now(); A.toast('Naciśnij jeszcze raz, żeby wyjść z pokoju.'); };

  // ---------- wejście ----------
  function open(code) {
    const S = A.S, q = code || new URLSearchParams(location.search).get('pokoj') || ''; A.sid(); const j = A.J(S.sel[0]); if (S.nick == null) S.nick = ''; A.save(); A.calm(); A.loadHill(A.hill(S.hill), { light: A.hill(S.hill).light, snow: 0, fog: 0, crowd: 1, wind: 0 });
    A.show('online', `<section class="panel nar">${A.head('Gra online', 'Wszyscy skaczą naraz, na tej samej skoczni')}<div class="body"><div class="sec"><h3>Twój nick</h3><input type="text" id="nick" maxlength="14" autocomplete="off" placeholder="Np. Mateusz" value="${A.esc(S.nick)}"></div>
      <div class="sec"><h3>Strój i styl</h3><div class="row">${A.flag(j.nat)}<b class="gr">${A.esc(j.name)}</b><button class="btn s" id="who">Zmień</button></div><p class="sub">Forma jest u wszystkich taka sama, liczy się tylko skok.</p></div>
      <div class="sec"><h3>Mam kod pokoju</h3><div class="join"><input type="text" id="code" maxlength="4" autocomplete="off" aria-label="Kod pokoju" placeholder="ABCD" value="${A.esc(q.slice(0, 4).toUpperCase())}"><button class="btn ${q ? 'p' : 'k'}" id="join">Dołącz</button></div></div>
      <div class="sec"><h3>Nie mam kodu</h3><button class="btn ${q ? '' : 'p'}" id="new">Załóż pokój dla znajomych</button><button class="btn" id="quick">Szybka gra z kimkolwiek</button></div>
      <div class="sec"><h3>Sam przeciwko wszystkim</h3><button class="btn" id="recs">Rekordy online</button></div></div></section>`);
    const go = m => { S.nick = A.$('#nick').value.trim(); A.save(); if (!S.nick) { A.$('#nick').focus(); return A.toast('Najpierw wpisz nick.'); } A.snd.on(); connect(m); };
    A.$('#nick').onchange = e => { S.nick = e.target.value.trim(); A.save(); }; A.$('#code').onkeydown = e => { if (e.key === 'Enter') A.$('#join').click(); };
    A.on('.back', A.menu); A.on('#recs', () => Records.open()); A.on('#who', () => A.picker(() => open(A.$('#code') ? '' : q), 1)); A.on('#new', () => go({ new: 1 })); A.on('#quick', () => go({ quick: 1 })); A.on('#join', () => { const c = A.$('#code').value.trim().toUpperCase(); if (c.length !== 4) return A.toast('Kod ma cztery znaki.'); go({ code: c }); });
  }

  // ---------- stan pokoju z serwera ----------
  function room(d) {
    const first = !R, k = d.phase + d.k; R = d; at = Date.now() + d.left; if (first) try { history.replaceState(null, '', '?pokoj=' + d.code); } catch (e) { }
    if (k !== key) { key = k; return enter(); } refresh();
  }
  function enter() {
    const P = A.play, busy = P && P.human && !P.shown, f = R.phase; stopRoll();
    if (f === 'lobby') { if (P) A.endPlay(); return lobby(); }
    if (f === 'draw') { if (P) A.endPlay(); return roll(); }
    if (f === 'jump') { const m = me(); if (!m.in || m.res[R.round - 1]) { if (P) A.endPlay(); return table(); } const k = key; return A.sting(R.round === 1 ? '1. seria' : 'Seria finałowa', () => { if (key === k) jump(); }); }
    if (busy) { A.endPlay(); A.toast('Czas na skok minął.'); return table(); } // przerwa i koniec: własny wynik można spokojnie obejrzeć
    if (!P) table();
  }
  function refresh() { const P = A.play; if (P) { if (P.wait && P.human) { const e = A.$('#oinf'); if (e) e.innerHTML = lead(); } return; } if (view === 'lobby') lobby(); else if (view === 'table') table(); }
  setInterval(() => { if (R) document.querySelectorAll('[data-left]').forEach(e => { const t = left() + ' s'; if (e.textContent !== t) e.textContent = t; }); }, 250);

  const hillTxt = h => `K-${h.K}, HS ${h.HS}`;
  function lobby() {
    view = 'lobby'; const h = host(), o = R.opt, foc = document.activeElement && document.activeElement.id; const seg = (id, v, l) => `<div class="seg" data-o="${id}">${l.map(x => `<button data-v="${x[0]}" ${h ? '' : 'disabled'} class="${v === x[0] ? 'on' : ''}">${x[1]}</button>`).join('')}</div>`;
    A.show('online', `<section class="panel nar">${A.head('Pokój', R.pub ? 'Otwarty dla wszystkich' : 'Tylko dla osób z kodem')}<div class="body"><div class="code"><div><small>Kod pokoju</small><b>${R.code}</b></div><button class="btn" id="link">Kopiuj link</button></div>${people()}
      <div class="sec"><h3>Skocznia</h3>${h ? `<select id="ohill" aria-label="Skocznia"><option value="">Losowa za każdym razem</option>${A.HILLS.map(x => `<option value="${x.id}" ${o.hill === x.id ? 'selected' : ''}>${x.city}, HS ${x.HS}</option>`).join('')}</select>` : `<p>${o.hill ? A.hill(o.hill).city : 'Losowa'}</p>`}</div>
      <div class="sec"><h3>Trudność dla wszystkich</h3>${seg('help', o.help, LV)}</div><div class="sec"><h3>Rywale komputerowi</h3>${seg('bots', o.bots, [[0, 'Bez'], [3, '3'], [6, '6'], [10, '10']])}</div>${how()}</div>
      <div class="foot">${h ? `<button class="btn p" id="go">Zaczynamy${R.P.length > 1 ? ', ' + R.P.length + ' graczy' : ' sam'}</button>` : '<p class="sub">Czekamy, aż gospodarz zacznie.</p>'}</div></section>`);
    A.on('.back', leave); A.on('#link', link); A.on('#go', () => send({ t: 'start' })); const s = A.$('#ohill'); if (s) s.onchange = () => send({ t: 'opt', hill: s.value }); A.ui.querySelectorAll('[data-o] button').forEach(b => b.onclick = () => send({ t: 'opt', [b.parentNode.dataset.o]: +b.dataset.v })); if (foc && A.$('#' + foc)) A.$('#' + foc).focus();
  }
  const how = () => { const t = matchMedia('(pointer:coarse)').matches, one = A.S.btn === 'one'; return `<div class="sec"><h3>Jak się skacze</h3><p class="sub">${t ? 'Dotknij, żeby ruszyć, i dotknij drugi raz tuż przed końcem progu. W locie przesuwaj palcem, żeby utrzymać skoczka na nartach. Przed ziemią naciśnij Telemark.' : `Kliknij, żeby ruszyć. Tuż przed końcem progu ${one ? 'kliknij drugi raz' : 'wciśnij oba przyciski myszy naraz'}. W locie małymi ruchami myszy utrzymuj skoczka na nartach. Około pół sekundy przed ziemią ${one ? 'lewy przycisk' : 'jeden przycisk'} daje telemark.`} Lądowanie bez telemarku kosztuje punkty.</p></div>`; };
  const people = () => `<div class="pl">${R.P.filter(p => !p.bot).map(p => `<div class="${p.id === R.me ? 'me' : ''} ${p.on ? '' : 'off'}">${A.flag(p.nat)}<span>${A.esc(p.name)}</span><em>${p.id === R.host ? 'gospodarz' : p.on ? '' : 'rozłączony'}</em></div>`).join('')}</div>`;
  function link() { const u = location.origin + location.pathname + '?pokoj=' + R.code, ok = () => A.toast('Link skopiowany, wyślij go znajomym.'), no = () => { const i = document.createElement('input'); i.value = u; document.body.append(i); i.select(); let d = 0; try { d = document.execCommand('copy'); } catch (e) { } i.remove(); d ? ok() : A.toast(u); }; if (navigator.clipboard && isSecureContext) navigator.clipboard.writeText(u).then(ok, no); else no(); }

  // ---------- losowanie skoczni ----------
  function stopRoll() { if (rolls) { clearTimeout(rolls.t); rolls = null; } }
  function roll() {
    view = 'roll'; A.calm(); const h = A.hill(R.hill), L = A.HILLS.filter(x => x !== h).sort(() => Math.random() - .5), N = 16, q = rolls = { i: 0 }; A.HILLS.forEach(x => { new Image().src = `hills/${x.id}.jpg`; });
    A.show('online', `<div class="draw"><h2>${R.opt.hill ? 'Następna skocznia' : 'Losujemy skocznię'}</h2><div class="win"><img alt=""><b></b><span></span></div><p></p></div>`);
    const put = (x, end) => { const w = A.$('.draw .win'); w.querySelector('img').src = `hills/${x.id}.jpg`; w.querySelector('b').textContent = x.city; w.querySelector('span').textContent = hillTxt(x); w.classList.toggle('ok', !!end); };
    const step = () => { if (rolls !== q) return; if (q.i < N && !R.opt.hill && at - Date.now() > 2600) { put(L[q.i % L.length]); A.snd.tone(330, .03, .12); q.t = setTimeout(step, 60 + 420 * Math.pow(q.i++ / N, 2.6)); } else { put(h, 1); A.snd.go(); A.$('.draw p').textContent = `Wiatr: średnio ${A.wtxt(R.cond.wind)}. Skaczemy wszyscy naraz.`; q.t = setTimeout(() => { if (rolls === q) A.loadHill(h, R.cond, spon()); }, 450); } }; step();
  }

  // ---------- skok ----------
  const rank = r => R.P.filter(p => p.in && p.res[r - 1]).map(p => ({ p, t: p.res.slice(0, r).reduce((a, q) => a + (q ? q.t : 0), 0), d: p.res[r - 1].d })).sort((a, b) => b.t - a.t);
  const lead = () => { const l = rank(R.round).filter(x => x.p.id !== R.me)[0], f = R.round === 2 && me().res[0]; return `${f ? `<div><small>1. seria</small><b>${A.nf(f.d)} m</b><small>${A.nf(f.t)} pkt</small></div>` : ''}<div class="ld"><small>Prowadzi</small><b>${l ? A.nf(l.d) + ' m' : 'Nikt'}</b><small>${l ? A.esc(l.p.name) + ', ' + A.nf(l.t) + ' pkt' : 'Jeszcze nikt nie skoczył'}</small></div><div><small>Czas na skok</small><b data-left>${left()} s</b><small>${R.P.filter(p => p.in && p.res[R.round - 1]).length} z ${R.P.filter(p => p.in).length} po skoku</small></div>`; };
  const spon = () => R.code + R.n; // ten sam sponsor u wszystkich w pokoju
  // złoty plastron: lider klasyfikacji pokoju sprzed tego konkursu, a w pierwszym konkursie lider po 1. serii
  const gold = id => { const was = p => (p.pts || 0) - (R.phase === 'final' ? p.gain || 0 : 0), g = R.P.filter(p => was(p) > 0).sort((a, b) => was(b) - was(a))[0] || (R.round === 2 && rank(1)[0] || {}).p; return !!g && g.id === id; };
  function jump() {
    view = 'jump'; if (A.play) A.endPlay(); const h = A.hill(R.hill), k = R.k, rd = R.round, bib = me().bib; A.loadHill(h, R.cond, spon()); const o = Object.assign({}, R.o, { j: Object.assign({}, R.look, { bib, ch: Object.fromEntries(Body.SLOTS.map(q => [q[0], Body.cheer(A.J(A.S.sel[0]), q[0])])) }) }), send1 = m => send(Object.assign({ t: 'res', k }, m));
    A.startJump(h, R.cond, o, { human: true, help: R.opt.help, pos: bib, gold: gold(R.me), sub: `Online, ${rd === 1 ? '1. seria' : 'seria finałowa'}`, info: () => `<div class="tv" id="oinf">${lead()}</div>`, onEnd(r, P) { A.best(h, r, P); send1({ gate: P.o.gate, rec: SIM.pack(P.rec) }); }, done: () => { if (R) table(); }, quit: () => { send1({}); if (R) table(); } });
  }
  function replay(d) {
    if (!R || view !== 'table' || A.play) return; const h = A.hill(R.hill), bot = d.bot && A.JUMPERS.find(j => j.id === d.bot), o = Object.assign({}, d.o, { j: bot ? Object.assign({}, bot, { bib: d.bib }) : Object.assign({}, d.j, { bib: d.bib }) }); if (!bot) o.help = d.help; const k = key;
    Records.watch({ h, cond: R.cond, o, rec: d.rec, bot: !!bot, help: d.help, pos: d.bib, gold: gold(d.id) }, () => key === k && R, () => { view = 'jump'; }, () => { if (R) table(); });
  }

  // ---------- tabela ----------
  function table() {
    view = 'table'; const h = A.hill(R.hill), f = R.phase, y = A.$('.body') && A.$('.body').scrollTop, r = R.round; A.calm(); A.loadHill(h, R.cond, spon());
    const L = R.P.filter(p => p.in).sort((a, b) => b.total - a.total || !!b.res[r - 1] - !!a.res[r - 1]), wait = f === 'jump', cell = (p, i) => { const q = p.res[i]; return q ? q.x ? 'brak' : `${A.nf(q.d)}${q.f ? ' <small>upadek</small>' : ''}${q.k ? ` <small class="rk">${q.k === 1 ? 'rekord' : q.k + '. w rekordach'}</small>` : ''}` : i < r && wait ? '<small>skacze…</small>' : ''; };
    const see = p => { const q = p.res[r - 1] && !p.res[r - 1].x ? r : p.res[0] && !p.res[0].x ? 1 : 0; return q ? `<button class="btn s" data-w="${p.id}" data-r="${q}">Zobacz</button>` : ''; }, next = R.P.filter(p => !p.in && !p.bot);
    const pod = f === 'final' && L.length > 1 ? `<div class="pod">${[1, 0, 2].map(i => L[i] && L[i].total ? `<div>${A.flag(L[i].nat)}<big>${i + 1}</big>${A.esc(L[i].name)}<br>${A.nf(L[i].total)}</div>` : '<span></span>').join('')}</div>` : '', gen = R.P.filter(p => p.pts).sort((a, b) => b.pts - a.pts);
    A.show('online', `<section class="panel" style="width:min(600px,100%)">${A.head(h.city + ' HS ' + h.HS, `Pokój ${R.code}, konkurs ${R.n}`)}<div class="body"><div class="next"><div class="gr"><b>${wait ? 'Czekamy na resztę' : f === 'pause' ? 'Zaraz seria finałowa' : 'Koniec konkursu'}</b><span class="sub">${wait ? `${L.filter(p => p.res[r - 1]).length} z ${L.length} już po skoku` : f === 'pause' ? 'Każdy skacze jeszcze raz, noty się sumują' : host() ? 'Możesz od razu losować następną skocznię' : 'Następna skocznia za chwilę'}</span></div><span class="clk" data-left>${left()} s</span></div>${pod}
      <table><tr><th></th><th>Zawodnik</th><th class="n">1. seria</th><th class="n">2. seria</th><th class="n">Nota</th><th></th></tr>${L.map((p, i) => `<tr class="${p.id === R.me ? 'me' : ''} ${p.on ? '' : 'out'}"><td class="n">${i + 1}</td><td>${A.flag(p.nat)}${A.esc(p.name)}</td><td class="n">${cell(p, 0)}</td><td class="n">${cell(p, 1)}</td><td class="n">${p.res.length ? A.nf(p.total) : ''}</td><td class="n">${see(p)}</td></tr>`).join('')}</table>
      ${next.length ? `<p class="note">Od następnego konkursu: ${next.map(p => A.esc(p.name)).join(', ')}.</p>` : ''}${gen.length ? `<div class="sec"><h3>Klasyfikacja pokoju</h3><table>${gen.slice(0, 16).map((p, i) => `<tr class="${p.id === R.me ? 'me' : ''}"><td class="n">${i + 1}</td><td>${A.flag(p.nat)}${A.esc(p.name)}</td><td class="n">${p.gain ? '+' + p.gain : ''}</td><td class="n">${p.pts} pkt</td></tr>`).join('')}</table></div>` : ''}</div>
      <div class="foot">${f === 'final' && host() ? '<button class="btn p" id="go">Losuj następną skocznię</button>' : ''}<button class="btn" id="link">Kopiuj link do pokoju</button></div></section>`);
    if (y) A.$('.body').scrollTop = y; A.on('.back', leave); A.on('#link', link); A.on('#go', () => send({ t: 'start' })); A.on('[data-w]', e => send({ t: 'rec', id: e.dataset.w, r: +e.dataset.r }));
  }
  return { init(a) { A = a; }, link: !!new URLSearchParams(location.search).get('pokoj'), open: () => open(), get state() { return R; } };
})();
