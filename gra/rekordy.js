// Rekordy online: tabela na każdej skoczni, próby w stałych warunkach i powtórki skoków innych.
window.Records = (() => {
  let A, D = null, view = '', cur = '', busy = false; const gate = {};
  const say = e => A.toast(e && e.err || 'Nie ma połączenia z serwerem.');
  async function call(path, body) {
    const c = new AbortController(), t = setTimeout(() => c.abort(), 20000);
    try { const r = await fetch(path, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: c.signal } : { headers: { 'x-gracz': A.sid() }, signal: c.signal }), v = await r.json(); return v; }
    catch (e) { return { err: e.name === 'AbortError' ? 'Serwer nie odpowiada, spróbuj jeszcze raz.' : 'Nie ma połączenia z serwerem.' }; } finally { clearTimeout(t); }
  }
  const load = async () => { const v = await call('rekordy'); if (v.err) { say(v); return false; } D = v; return true; };
  const when = t => new Date(t).toLocaleDateString('pl-PL', { day: 'numeric', month: 'short' });

  // ---------- lista skoczni ----------
  async function open() {
    view = 'list'; A.calm(); const wait = !D; if (wait) A.show('records', `<section class="panel">${A.head('Rekordy online', 'Wczytuję…')}<div class="body"></div></section>`); A.on('.back', leave); if (!wait) list();
    if (await load() && view === 'list') list(); else if (!D && view === 'list') { A.$('.body').innerHTML = '<p>Nie udało się wczytać rekordów.</p><button class="btn p" id="again">Spróbuj ponownie</button>'; A.on('#again', () => open()); }
  }
  const leave = () => { view = ''; A.menu(); };
  function list() {
    const y = A.$('.body') ? A.$('.body').scrollTop : 0, G = [['Loty', A.HILLS.filter(h => h.K >= 180)], ['Duże skocznie', A.HILLS.filter(h => h.K < 180)]];
    const mine = A.HILLS.filter(h => D.hills[h.id][0] && D.hills[h.id][0].me).length;
    A.show('records', `<section class="panel">${A.head('Rekordy online', mine ? `Trzymasz rekord na ${mine} z ${A.HILLS.length} skoczni` : 'Wybierz skocznię i skacz po rekord')}<div class="body">${G.map(([t, L]) => `<div class="sec"><h3>${t}</h3><div class="recs">${L.map(h => { const r = D.hills[h.id][0], m = D.hills[h.id].findIndex(q => q.me) + 1; return `<button data-h="${h.id}"><img src="hills/${h.id}.jpg" alt="" loading="lazy"><span class="gr"><b>${h.city}</b><small>HS ${h.HS}${m > 1 ? `, jesteś ${m}.` : ''}</small></span>${r ? `<span class="who2"><b>${A.nf(r.d)} m</b><small>${A.flag(r.nat)}${A.esc(r.name)}</small></span>` : '<span class="who2"><small>Jeszcze nikt</small></span>'}</button>`; }).join('')}</div></div>`).join('')}${D.saved ? '' : '<p class="note">Rekordy są na razie zapisane tylko na tym serwerze i mogą zniknąć po jego restarcie.</p>'}</div></section>`);
    A.$('.body').scrollTop = y; A.on('.back', leave); A.on('[data-h]', e => hillView(e.dataset.h));
  }

  // ---------- jedna skocznia ----------
  const near = q => gate[q] == null ? D.tries[q].jury : gate[q];
  function hillView(id, res) {
    view = 'hill'; cur = id; const h = A.hill(id), L = D.hills[id], T = D.tries[id], g = near(id), n = g - T.jury; A.calm(); A.loadHill(h, cond(h));
    const tip = n > 2 ? 'Bardzo daleko, ale mało kto to ustoi.' : n > 0 ? 'Niesie dalej, trudniej ustać lądowanie.' : n < 0 ? 'Bezpieczniej, ale krócej.' : 'Belka sędziów, dobra na początek.';
    A.show('records', `<section class="panel" style="width:min(620px,100%)">${A.head(h.city, `${h.name}, K-${h.K}, HS ${h.HS}${h.rec ? `, prawdziwy rekord ${A.nf(h.rec[0])} m` : ''}`)}<div class="body">${res ? `<div class="next"><div class="gr"><b>${res[0]}</b><span class="sub">${res[1]}</span></div></div>` : ''}
      <div class="cb in"><div class="gr"><b>Belka</b><span>${tip}</span></div><div class="step"><button data-g="-1" aria-label="Niższa belka" ${g <= T.lo ? 'disabled' : ''}>−</button><output>Belka ${g}</output><button data-g="1" aria-label="Wyższa belka" ${g >= T.hi ? 'disabled' : ''}>+</button></div></div>
      ${A.S.nick ? '' : '<div class="sec"><h3>Twój nick</h3><input type="text" id="nick" maxlength="14" autocomplete="off" placeholder="Np. Mateusz"></div>'}
      ${L.length ? `<table><tr><th></th><th>Zawodnik</th><th class="n">Skok</th><th class="n">Nota</th><th class="n hidem">Belka</th><th></th></tr>${L.map((r, i) => `<tr class="${r.me ? 'me' : ''}"><td class="n">${i + 1}</td><td>${A.flag(r.nat)}${A.esc(r.name)} <small class="hidem">${when(r.at)}${r.src === 'o' ? ', w pokoju' : ''}</small></td><td class="n"><b>${A.nf(r.d)} m</b></td><td class="n">${A.nf(r.t)}</td><td class="n hidem">${r.g}</td><td class="n"><button class="btn s" data-w="${r.id}">Zobacz</button></td></tr>`).join('')}</table>` : '<p>Nikt tu jeszcze nie skoczył. Pierwszy ustany skok będzie rekordem.</p>'}
      <p class="sub">W próbie zawsze wieje 0,5 m/s pod narty i wszyscy mają tę samą formę, trudność Normalną. Liczy się odległość, przy równej nota. Upadek się nie liczy. Rekord można też pobić w pokoju online na trudności Normalnej albo Ekspert.</p></div><div class="foot"><button class="btn p" id="go">Skacz po rekord</button></div></section>`);
    A.on('.back', () => { D ? (view = 'list', list(), load().then(ok => ok && view === 'list' && list())) : open(); }); A.on('[data-g]', e => { const y = A.$('.body').scrollTop, d = e.dataset.g; gate[id] = Math.max(T.lo, Math.min(T.hi, g + +d)); hillView(id, res); A.$('.body').scrollTop = y; const b = A.$(`[data-g="${d}"]`); if (b && !b.disabled) b.focus(); });
    A.on('#go', () => { const i = A.$('#nick'); if (i) { A.S.nick = i.value.trim(); A.save(); if (!A.S.nick) { i.focus(); return A.toast('Najpierw wpisz nick.'); } } A.snd.on(); attempt(id); }); A.on('[data-w]', e => see(id, e.dataset.w));
  }
  const cond = h => ({ wind: .5, gust: 0, cross: 0, snow: 0, fog: 0, ice: 0, gate: 0, light: h.light, comp: true, crowd: 1 });

  // ---------- próba ----------
  function attempt(id) {
    const h = A.hill(id), T = D.tries[id], g = near(id), top = D.hills[id][0], mine = D.hills[id].find(r => r.me), look = Object.assign({}, A.J(A.S.sel[0]), { name: A.S.nick, r: 88, fly: 0, land: 80, bib: 1 }); let sent = null; view = 'jump';
    const back = async () => { view = 'hill'; hillView(id, ['Sprawdzam skok…', 'Serwer liczy go jeszcze raz']); const v = await sent; if (!v) return hillView(id); if (v.err) { if (view === 'hill') hillView(id, ['Skok nie został zapisany', A.esc(v.err)]); return; } await load(); if (view === 'hill' && cur === id) hillView(id, words(v)); };
    A.startJump(h, cond(h), { j: look, gate: g, juryGate: g, refGate: g, comp: false, ice: 0, form: 0, seed: T.seed, wind: T.wind }, { human: true, fixedGate: true, help: T.help, pos: 1, lead: top ? top.d : null, sub: `Próba rekordu, ${h.city} HS ${h.HS}`,
      info: () => `<div class="tv"><div class="ld"><small>Rekord online</small><b>${top ? A.nf(top.d) + ' m' : 'Brak'}</b><small>${top ? A.esc(top.name) : 'Możesz być pierwszy'}</small></div>${mine ? `<div><small>Twój najlepszy</small><b>${A.nf(mine.d)} m</b><small>${D.hills[id].indexOf(mine) + 1}. miejsce</small></div>` : ''}</div>`,
      onEnd(r, P) { A.best(h, r, P); if (r.fallen) { sent = Promise.resolve({ fallen: true, d: r.dist }); P.extra = 'Upadek nie liczy się do rekordów.'; return; } sent = call('rekordy', { sid: A.sid(), name: A.S.nick, j: A.J(A.S.sel[0]), h: id, gate: g, rec: SIM.pack(P.rec) }); sent.then(v => { if (v.err) return A.toast(v.err); const t = words(v); if (v.place && A.play === P) A.toast(t[0] + '! ' + t[1]); if (v.place) load(); }); },
      done: back, again: () => { const go = () => attempt(id); sent ? sent.then(() => load()).then(go) : go(); }, quit: () => hillView(id) });
  }
  const words = v => { const m = A.nf(v.d) + ' m'; if (v.fallen) return ['Upadek', 'Taki skok się nie liczy, spróbuj jeszcze raz.']; if (v.place === 1) return ['Nowy rekord skoczni', `${m}, nota ${A.nf(v.t)}`]; if (v.place) return [`${v.place}. miejsce`, v.before ? `${m}, poprawiasz swoje ${A.nf(v.before.d)} m` : `${m}, jesteś w tabeli`]; if (v.now) return [m, `Twój najlepszy skok to nadal ${A.nf(v.before.d)} m, ${v.now}. miejsce.`]; return [m, v.need ? `Do tabeli wchodzi się od ${A.nf(v.need)} m.` : 'Tym razem bez miejsca w tabeli.']; };

  // ---------- powtórki innych, także z pokoju online ----------
  // w: {h, cond, o, rec, bot, help, pos}; still sprawdza po planszy, czy nadal jesteśmy na tym ekranie
  function watch(w, still, begin, done) {
    const q = SIM.play(w.h, w.o, w.rec); if (!q) return false;
    A.sting(A.esc(w.o.j.name), () => { if (!still() || A.play) return; begin(); A.startJump(w.h, w.cond, w.o, { human: false, help: w.bot ? null : w.help, pos: w.pos, gold: w.gold, sub: 'Powtórka', done, quit: done }); const P = A.play; P.rec = q.inputs; P.r = q.s.result(); P.card = A.card(P.r, P); A.startReplay(); }); return true;
  }
  async function see(id, pid) {
    if (busy) return; busy = true; const v = await call(`rekordy/skok?h=${id}&p=${pid}`); busy = false; if (v.err) return say(v); if (view !== 'hill' || cur !== id) return; const h = A.hill(id), pos = D.hills[id].findIndex(r => r.id === pid) + 1;
    if (!watch({ h, cond: cond(h), o: Object.assign({}, v.o, { j: Object.assign({}, v.o.j, { bib: pos || 1 }) }), rec: v.rec, help: v.o.help, pos: pos || 1 }, () => view === 'hill' && cur === id, () => { view = 'jump'; }, () => hillView(id))) A.toast('Tej powtórki nie da się odtworzyć.');
  }
  return { init(a) { A = a; }, open, watch };
})();
