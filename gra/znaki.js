// Własne znaki skoczni i ekran startowy. Wczytuje się przed resztą gry.
(function (root) {
  const esc = s => String(s).replace(/[&<>"]/g, c => '&#' + c.charCodeAt(0) + ';'), f1 = v => +v.toFixed(1);

  // ---------- znaki skoczni ----------
  // Klocki w polu 200×200; motyw zajmuje górną część tarczy, pod nim biegnie profil skoczni i wstęga z nazwą.
  const W = '#fff', P = (d, c, x) => `<path d="${d}" fill="${c}" ${x || ''}/>`, L = (d, c, w) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`, C = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
  const gora = (x, y, w, h, c) => P(`M${x - w} ${y}L${x} ${y - h}L${x + w} ${y}Z`, c) + P(`M${x} ${y - h}L${f1(x + w * .36)} ${f1(y - h * .64)}L${f1(x + w * .14)} ${f1(y - h * .70)}L${f1(x - w * .04)} ${f1(y - h * .56)}L${f1(x - w * .20)} ${f1(y - h * .70)}L${f1(x - w * .36)} ${f1(y - h * .64)}Z`, W);
  const drzewo = (x, y, s, c) => P([0, 1, 2].map(i => `M${x} ${f1(y - s * (1 - i * .24))}L${f1(x + s * (.22 + i * .08))} ${f1(y - s * (.56 - i * .22))}L${f1(x - s * (.22 + i * .08))} ${f1(y - s * (.56 - i * .22))}Z`).join(''), c) + P(`M${x - 2} ${f1(y - s * .14)}h4v${f1(s * .16)}h-4z`, c);
  const fale = (y, c) => [0, 1].map(i => L(`M30 ${y + i * 11}q11.7 -9 23.3 0t23.3 0t23.3 0t23.3 0t23.3 0t23.3 0`, c, 4)).join('');
  const wieza = (x, y, h, c) => P(`M${x - 5} ${y}L${x - 3} ${y - h}h6L${x + 5} ${y}Z`, c) + P(`M${x - 9} ${y - h - 9}h18v11h-18z`, c);
  const gwiazda = (x, y, r, c, n) => P(Array.from({ length: (n || 5) * 2 }, (_, i) => { const a = -Math.PI / 2 + Math.PI * i / (n || 5), q = i % 2 ? r * .42 : r; return (i ? 'L' : 'M') + f1(x + q * Math.cos(a)) + ' ' + f1(y + q * Math.sin(a)); }).join('') + 'Z', c);
  const J = '#ffd34d';
  const MOT = {
    lahti: ['kolo', (a, b) => fale(88, b) + wieza(62, 82, 44, W) + wieza(100, 82, 34, W) + wieza(134, 82, 24, W)],
    zakopane: ['tarcza', (a, b) => P('M24 98L52 62L66 72L88 40L99 52L108 44L126 66L140 58L176 98Z', b) + P('M88 40L99 52L108 44L118 56L106 62L98 58L86 66L76 58Z', W) + drzewo(50, 102, 30, W) + drzewo(152, 102, 26, W)],
    planica: ['szesc', (a, b) => gora(62, 96, 40, 40, b) + gora(140, 96, 40, 40, b) + gora(100, 96, 50, 60, b)],
    vikersund: ['kolo', (a, b) => fale(90, b) + drzewo(60, 84, 38, W) + drzewo(100, 84, 50, W) + drzewo(140, 84, 38, W)],
    oberstdorf: ['tarcza', (a, b) => C(138, 52, 15, J) + gora(90, 98, 58, 60, b) + gora(146, 98, 32, 30, b)],
    garmisch: ['kwadrat', (a, b) => gora(76, 98, 52, 58, b) + L('M112 98V62a20 20 0 0 1 40 0V98', W, 7) + L('M112 74H152', W, 5)],
    innsbruck: ['romb', (a, b) => gora(66, 100, 38, 36, b) + gora(136, 100, 38, 36, b) + P('M95 100L97 52h6L105 100Z', W) + P('M84 52a16 9 0 0 1 32 0l-5 9H89Z', W)],
    bischofshofen: ['tarcza', (a, b) => gora(100, 100, 66, 46, b) + gwiazda(100, 40, 17, J, 8)],
    wisla: ['kolo', (a, b) => drzewo(58, 78, 34, W) + drzewo(142, 78, 34, W) + gora(100, 80, 34, 38, b) + fale(90, W)],
    lillehammer: ['szesc', (a, b) => fale(92, b) + P('M100 30C122 50 120 64 112 76C126 70 126 58 124 52C138 68 130 88 100 88C70 88 62 68 80 50C80 60 86 64 90 62C84 48 94 42 100 30Z', J)],
    ruka: ['romb', (a, b) => L('M50 74C66 40 90 78 108 44S146 56 152 40', '#7ef0c2', 8) + L('M54 86C72 58 94 88 112 60S142 70 150 58', b, 6) + drzewo(100, 102, 34, W) + drzewo(72, 102, 24, W) + drzewo(128, 102, 24, W)],
    neustadt: ['kolo', (a, b) => [[46, 30], [154, 30], [66, 42], [134, 42]].map(q => drzewo(q[0], 100, q[1], b)).join('') + drzewo(100, 100, 62, W)],
    engelberg: ['tarcza', (a, b) => gora(100, 100, 60, 46, b) + `<ellipse cx="100" cy="42" rx="24" ry="7" fill="none" stroke="${J}" stroke-width="5"/>`],
    sapporo: ['szesc', (a, b) => [0, 60, 120].map(r => `<g transform="rotate(${r} 100 66)">${L('M100 34V98M100 46l-9 -9M100 46l9 -9M100 86l-9 9M100 86l9 9', W, 5)}</g>`).join('')],
    willingen: ['kolo', (a, b) => `<circle cx="100" cy="66" r="25" fill="none" stroke="${W}" stroke-width="6"/>` + Array.from({ length: 8 }, (_, i) => `<g transform="rotate(${i * 45} 100 66)">${L('M100 66V36M93 34H107', W, 5)}</g>`).join('') + C(100, 66, 7, J)],
    lakeplacid: ['kwadrat', (a, b) => C(100, 60, 20, J) + P('M26 92C50 62 74 62 92 80C110 54 146 58 174 92Z', b) + fale(94, W)],
    oslo: ['kolo', (a, b) => L('M58 100C98 92 128 74 146 36', W, 9) + L('M80 100C112 92 136 80 154 52', b, 6) + gwiazda(74, 54, 13, J)],
    falun: ['romb', (a, b) => wieza(76, 98, 48, W) + wieza(124, 98, 34, W) + gwiazda(102, 40, 11, J)],
    klingenthal: ['kwadrat', (a, b) => gora(56, 98, 32, 30, b) + gora(146, 98, 32, 30, b) + P('M92 40L126 32V76a12 9 0 1 1 -7 -8V48L99 53V84a12 9 0 1 1 -7 -8Z', W)],
    kulm: ['tarcza', (a, b) => C(100, 58, 21, J) + P('M22 100C54 58 146 58 178 100Z', b) + drzewo(70, 90, 22, W) + drzewo(128, 90, 22, W)],
    oberstdorff: ['szesc', (a, b) => gora(100, 100, 62, 34, b) + P('M100 62C86 36 58 34 34 42C58 46 66 54 74 66C82 60 92 60 100 72C108 60 118 60 126 66C134 54 142 46 166 42C142 34 114 36 100 62Z', W)]
  };
  const RAM = { kolo: 'M100 6A94 94 0 1 1 99.9 6Z', tarcza: 'M100 6C130 18 158 20 186 18V104C186 150 146 180 100 195C54 180 14 150 14 104V18C42 20 70 18 100 6Z', romb: 'M100 3L196 88Q200 94 196 100L106 192Q100 198 94 192L4 100Q0 94 4 88Z', szesc: 'M100 5L184 50V146L100 195L16 146V50Z', kwadrat: 'M30 10H170Q188 10 188 28V150Q188 164 174 168L100 192L26 168Q12 164 12 150V28Q12 10 30 10Z' };
  const shade = (c, k) => '#' + [1, 3, 5].map(i => { const v = parseInt(c.slice(i, i + 2), 16); return Math.round(Math.max(0, Math.min(255, k > 0 ? v + (255 - v) * k : v * (1 + k)))).toString(16).padStart(2, '0'); }).join('');
  const SHORT = { garmisch: 'Garmisch', neustadt: 'Neustadt', kulm: 'Kulm' };
  let uid = 0;
  function znak(h) {
    const [ram, mot] = MOT[h.id] || MOT.kulm, c = h.col, id = 'zn' + ++uid, t = (SHORT[h.id] || h.city).toUpperCase(), fs = Math.min(29, 250 / t.length * .93);
    return `<svg class="znak" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" role="img" aria-label="${esc(h.city)}"><defs><clipPath id="${id}"><path d="${RAM[ram]}"/></clipPath><linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${shade(c, .12)}"/><stop offset="1" stop-color="${shade(c, -.42)}"/></linearGradient></defs>
      <path d="${RAM[ram]}" fill="#fff"/><g clip-path="url(#${id})"><g transform="translate(100 100) scale(.93) translate(-100 -100)"><g clip-path="url(#${id})"><path d="M0 0H200V200H0Z" fill="url(#${id}g)"/>${mot(c, shade(c, .42))}<path d="M0 88C40 96 60 118 84 122L85 127C112 131 126 152 200 158V200H0Z" fill="#fff" opacity=".96"/><path d="M0 88C40 96 60 118 84 122L85 127C112 131 126 152 200 158" fill="none" stroke="${shade(c, -.5)}" stroke-width="3"/></g></g></g>
      <path d="M8 133H192L184 151L192 169H8L16 151Z" fill="#141414"/><text x="100" y="${f1(151 + fs * .35)}" text-anchor="middle" font-family="Barlow Condensed,Arial Narrow,Arial,sans-serif" font-weight="800" font-style="italic" font-size="${f1(fs)}" fill="#fff" ${t.length * fs * .5 > 158 ? 'textLength="158" lengthAdjust="spacingAndGlyphs"' : ''}>${esc(t)}</text></svg>`;
  }
  root.Znak = znak;

  // ---------- ekran startowy ----------
  // Czerwone tło, na środku mały skoczek: najazd, wybicie, lot, telemark i dojazd. Po lądowaniu pojawia się napis.
  // Skoczek ma szkielet: dla każdej chwili liczymy biodra i stopy, a kolana wychodzą z długości nóg. Każda część ciała
  // dostaje gotową ścieżkę transform, dlatego ruch jest płynny także wtedy, gdy strona w tle wczytuje grę.
  const lerp = (a, b, t) => a + (b - a) * t, cl = (v, a, b) => Math.max(a, Math.min(b, v)), RAD = Math.PI / 180;
  const bez = (p, t) => { const u = 1 - t; return [0, 1].map(i => u * u * u * p[0][i] + 3 * u * u * t * p[1][i] + 3 * u * t * t * p[2][i] + t * t * t * p[3][i]); };
  const ROZ = [[-70, 2], [40, 62], [120, 146], [232, 150]], ZES = [[232, 184], [280, 187], [322, 232], [378, 274]], WYB = [[378, 274], [428, 311.5], [476, 332], [560, 332]];
  const LOT = [[232, 150], [312, 122], [389.9, 253.3], [423.5, 303.1]], DOJ = [[423.5, 303.1], [460, 322], [501.2, 332], [560, 332]];
  const T1 = 1.05, T2 = 2.12, T3 = 3.5, TE = 4, DT = 1 / 50; // wybicie, lądowanie, zatrzymanie, koniec ruchu
  // droga z krzywych po długości łuku, żeby prędkość nie skakała na łączeniach
  function track(p, n = 160) { const P = [bez(p, 0)], S = [0]; for (let i = 1; i <= n; i++) { const q = bez(p, i / n), o = P[i - 1]; P.push(q); S.push(S[i - 1] + Math.hypot(q[0] - o[0], q[1] - o[1])); } return { len: S[n], at(s) { let i = 1; while (i < n && S[i] < s) i++; const k = (s - S[i - 1]) / (S[i] - S[i - 1]); return [lerp(P[i - 1][0], P[i][0], k), lerp(P[i - 1][1], P[i][1], k), Math.atan2(P[i][1] - P[i - 1][1], P[i][0] - P[i - 1][0]) / RAD]; } }; }
  // klucze [czas, wartość], pomiędzy nimi gładka krzywa bez przestrzeleń
  function key(K) { const n = K.length, d = [], m = []; for (let i = 0; i < n - 1; i++) d.push((K[i + 1][1] - K[i][1]) / (K[i + 1][0] - K[i][0])); for (let i = 0; i < n; i++) m.push(!i || i === n - 1 || d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i])); return t => { if (t <= K[0][0]) return K[0][1]; if (t >= K[n - 1][0]) return K[n - 1][1]; let i = 0; while (K[i + 1][0] < t) i++; const h = K[i + 1][0] - K[i][0], x = (t - K[i][0]) / h, x2 = x * x, x3 = x2 * x; return (2 * x3 - 3 * x2 + 1) * K[i][1] + (x3 - 2 * x2 + x) * h * m[i] + (3 * x2 - 2 * x3) * K[i + 1][1] + (x3 - x2) * h * m[i + 1]; }; }
  const SK = 1.4, GO = 15 * SK, UD = 15.5 * SK, TU = 21 * SK, RA = 11 * SK, PR = 10.5 * SK; // goleń, udo, tułów, ramię, przedramię
  // pozy: biodra względem stóp, kąty w stopniach od kierunku jazdy (dodatnie w górę)
  const POZ = {
    hx: key([[0, -7], [T1 - .19, -7], [T1 + .02, 6], [T1 + .3, 22], [T2 - .34, 21], [T2 - .02, 3], [T2 + .16, 0], [T2 + .75, -1], [T2 + 1.1, 2]]),
    hy: key([[0, 14.5], [T1 - .19, 14], [T1 + .02, 29], [T1 + .3, 20.5], [T2 - .34, 21.5], [T2 - .02, 27], [T2 + .16, 18], [T2 + .42, 21], [T2 + .75, 22], [T2 + 1.1, 32.1]]),
    tu: key([[0, 9], [T1 - .19, 8], [T1 + .04, 40], [T1 + .3, 27], [T2 - .34, 29], [T2 - .02, 76], [T2 + .16, 80], [T2 + .75, 84], [T2 + 1.1, 88]]),
    a1: key([[0, 186], [T1 - .19, 187], [T1 + .08, 205], [T1 + .34, 202], [T2 - .34, 204], [T2 - .02, 318], [T2 + .2, 352], [T2 + .75, 356], [T2 + 1.12, 428], [TE, 424]]),
    a2: key([[0, 184], [T1 - .19, 184], [T1 + .08, 200], [T1 + .34, 196], [T2 - .34, 196], [T2 - .02, 176], [T2 + .2, 172], [T2 + .75, 170], [T2 + 1.12, 118], [TE, 121]]),
    lo: key([[0, 5], [T1 + .3, 4], [T2 - .34, 4], [T2 + .1, 12], [T2 + .75, 10], [T2 + 1.12, 14]]),
    gl: key([[0, 24], [T1 - .1, 24], [T1 + .3, 36], [T2 - .3, 38], [T2 + .1, 80], [T2 + 1.1, 90]]),
    tw: key([[0, 14], [T1 + .3, 8], [T2 - .3, 2], [T2 + .3, 4], [T2 + 1.12, 16]]), // dokąd patrzy
    sk: key([[0, 0], [T1 + .02, 0], [T1 + .3, 9], [T2 - .46, 11], [T2 - .06, 1], [T2, 0]]),
    vs: key([[T1 + .04, 0], [T1 + .34, 7], [T2 - .36, 7], [T2 - .05, 0]]),
    kr: key([[T2 - .2, 0], [T2, 10], [T2 + .12, 12.5], [T2 + .75, 12], [T2 + 1.08, 0]]),
    rf: key([[T1, -2], [T1 + .3, 0], [T2 - .42, -14], [T2, -27.3]]) }; // w locie: jak bardzo cała sylwetka pochyla się ze stokiem
  function ruch() {
    const R = track(ROZ), L = track(LOT), D = track(DOJ), v0 = 2 * R.len / T1 - (L.len / (T2 - T1)) * 1, vL = L.len / (T2 - T1);
    const a = Math.max(60, v0), F = {}, last = {}, add = (k, x, y, r) => { if (k in last) r += 360 * Math.round((last[k] - r) / 360); last[k] = r; (F[k] = F[k] || []).push(`translate(${x.toFixed(2)}px,${y.toFixed(2)}px) rotate(${r.toFixed(2)}deg) scale(${SK})`); }, Tn = T3 - T2, stop = Math.min(D.len, vL * Tn / 2.75);
    const N = Math.round(TE / DT);
    for (let i = 0; i <= N; i++) {
      const t = i * DT; let p, gr = 0, tr, sg; // ta sama prędkość po obu stronach progu i lądowania
      if (t < T1) { const q = t / T1; sg = R.len - (T1 - t) * (vL + (a - vL) * (1 - q) / 2); tr = R; p = R.at(sg); gr = cl((T1 - t) / .14, 0, 1); } else if (t < T2) p = L.at((t - T1) * vL); else { const q = cl((t - T2) / Tn, 0, 1), m = vL * Tn / stop; sg = stop * (1 - Math.pow(1 - q, m)); tr = D; p = D.at(sg); gr = cl((t - T2) / .14, 0, 1); }
      const g = k => POZ[k](t), ref = t > T1 && t < T2 ? g('rf') : -p[2], W = (x, y) => { const c = Math.cos(ref * RAD), s = Math.sin(ref * RAD); return [p[0] + x * c - y * s, p[1] - (x * s + y * c)]; };
      const bend = (A, r, l) => [A[0] + Math.cos(r * RAD) * l, A[1] - Math.sin(r * RAD) * l], ang = (A, B) => Math.atan2(B[1] - A[1], B[0] - A[0]) / RAD;
      const H = W(g('hx') * SK, g('hy') * SK), kr = g('kr') * SK; // stopy w telemarku rozjeżdżają się wzdłuż stoku
      [[1, kr], [2, -kr]].forEach(([n, o]) => {
        const B = [p[0] + Math.cos(ref * RAD) * o, p[1] - Math.sin(ref * RAD) * o]; let ns = ref + g('sk') + (n === 1 ? 0 : g('vs'));
        if (gr) { const a = tr.at(sg + o - 26 * SK), b = tr.at(sg + o + 34 * SK), k = 26 / 60; B[0] = lerp(B[0], lerp(a[0], b[0], k), gr); B[1] = lerp(B[1], lerp(a[1], b[1], k), gr); ns = lerp(ns, -ang(a, b), gr); } let d = Math.hypot(H[0] - B[0], H[1] - B[1]); const mx = GO + UD - .05, A = [B[0], B[1] - 2 * SK]; d = Math.min(mx, Math.hypot(H[0] - A[0], H[1] - A[1]));
        const b = Math.atan2(A[1] - H[1], H[0] - A[0]) / RAD, u = Math.acos(cl((GO * GO + d * d - UD * UD) / (2 * GO * d), -1, 1)) / RAD, K = bend(A, b - u, GO);
        add('g' + n, A[0], A[1], -(b - u)); add('u' + n, K[0], K[1], ang(K, H)); add('n' + n, B[0], B[1], -ns);
      });
      const tu = ref + g('tu'), S = bend(H, tu, TU); add('t', H[0], H[1], -tu); const G = bend(S, ref + g('gl'), 8.2 * SK); add('h', G[0], G[1], -(ref * .6 + g('tw')));
      const Sr = bend(H, tu, TU - 2.5 * SK); [1, 2].forEach(n => { const r = ref + g('a' + n), E = bend(Sr, r, RA); add('r' + n, Sr[0], Sr[1], -r); add('p' + n, E[0], E[1], -(r + (n === 1 ? 1 : -1) * g('lo'))); });
    }
    return F;
  }
  // część ciała: zwężana kapsuła, zaczepiona w stawie (0,0)
  const kap = (l, a, b, c, o) => `<path d="M0 ${-a}L${l} ${-b}A${b} ${b} 0 0 1 ${l} ${b}L0 ${a}A${a} ${a} 0 0 1 0 ${-a}Z" fill="${c}"${o ? ` stroke="#d8202f" stroke-width="1.3" paint-order="stroke"` : ''}/>`;
  const narta = c => `<path d="M-33 -.2Q-34 1.6 -32 1.7H34Q41 1.4 45.5 -4.4L44.3 -5.2Q39.5 -.7 33 -.6Z" fill="${c}"/><path d="M-5 0H7Q8.5 -4 4 -4.6L-1 -6H-4.5Z" fill="${c}"/>`;
  const CZ = [['n2', narta('#ffc4c8')], ['r2', kap(11, 2.7, 2.3, '#ffc4c8')], ['p2', kap(10.5, 2.3, 2.6, '#ffc4c8')], ['g2', kap(15, 2.7, 3.5, '#ffc4c8')], ['u2', kap(15.5, 3.6, 4.6, '#ffc4c8')], ['n1', narta(W)], ['g1', kap(15, 2.7, 3.5, W)], ['u1', kap(15.5, 3.6, 4.7, W)], ['t', kap(21, 4.8, 5.4, W)],
    ['h', `<path d="M0 -6.2A6.2 6.2 0 1 1 -.01 -6.2Z" fill="${W}"/><path d="M1.6 -3.1L6.6 -2.5L6.2 1L2 .6Z" fill="#d8202f"/>`], ['r1', kap(11, 2.9, 2.5, W, 1)], ['p1', kap(10.5, 2.4, 2.8, W)]];
  let I = null; const quiet = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function show(msg) {
    if (I) I.e.remove(); const e = document.createElement('div'), b = p => `C${p.slice(1).map(q => q.join(' ')).join(' ')}`; e.id = 'intro';
    const hill = `M232 184${b(ZES)}${b(WYB)}H720`, inr = `M-70 2${b(ROZ)}`, let2 = w => `<span>${[...w].map(c => `<i><b>${c}</b></i>`).join('')}</span>`;
    const post = [[20, 52], [62, 88], [104, 117], [146, 135], [188, 149]].map(([x, y]) => `M${x} ${y}V400`).join('');
    e.innerHTML = `<div class="sn"></div><div class="mid"><div class="sc"><svg class="hl" viewBox="0 0 640 368"><defs><linearGradient id="ig" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a30f1b" stop-opacity=".75"/><stop offset="1" stop-color="#a30f1b" stop-opacity="0"/></linearGradient></defs><path d="${inr}V400H-70Z M${hill.slice(1)}V400H232Z" transform="translate(0 4)" fill="url(#ig)"/><path d="${post}" stroke="#fff" stroke-opacity=".16" stroke-width="2"/><path d="${inr}V184${hill.replace(/^M232 184/, '')}" transform="translate(0 4)" fill="none" stroke="#fff" stroke-width="4" stroke-linejoin="round"/></svg><div class="cv"></div>${CZ.map(([k, s]) => `<div class="cz" data-k="${k}"><svg width="120" height="80" viewBox="-60 -40 120 80">${s}</svg></div>`).join('')}<div class="sp"></div><div class="ed"></div></div>
      <h1 aria-label="Nasze Skoki">${let2('Nasze')} ${let2('Skoki')}</h1><div class="pb"><i></i></div><p>${esc(msg || 'Wczytuję grę')}</p></div>`;
    document.body.append(e); const skala = () => { e.querySelector('.mid').style.zoom = cl(Math.min(innerWidth / 690, innerHeight / 640), .5, 1.5).toFixed(3); }; skala(); addEventListener('resize', skala); const A = [], $ = s => e.querySelector(s), an = (el, kf, o) => { if (el.animate) A.push(el.animate(kf, { fill: 'both', ...o })); }, F = ruch(), T = TE * 1000;
    e.querySelectorAll('.cz').forEach(c => { const f = F[c.dataset.k]; if (quiet) c.style.transform = f[f.length - 1]; else an(c, { transform: f }, { duration: T }); });
    if (quiet) $('.cv').remove(); else {
      an($('.cv'), { transform: ['translateX(0)', 'translateX(125%)'] }, { duration: 1000, easing: 'cubic-bezier(.45,.05,.3,1)' });
      // śnieg spod nart: przy lądowaniu i podczas hamowania
      const sp = $('.sp'), D = track(DOJ), rnd = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
      for (let i = 0; i < 40; i++) { const o = document.createElement('i'), late = i >= 24, t0 = late ? T2 + .1 + (i - 24) * .05 : T2 - .01 + rnd(i, 1) * .05, q = D.at(late ? 16 + (i - 24) * 6 : 2 + rnd(i, 2) * 12), vx = late ? -22 + rnd(i, 3) * 44 : -20 + rnd(i, 3) * 120, vy = late ? 26 + rnd(i, 4) * 30 : 34 + rnd(i, 4) * 66, r = (late ? 1.6 : 2.2) + rnd(i, 5) * 2.6, L = .62, K = [], O = []; for (let j = 0; j <= 10; j++) { const u = j / 10 * L; K.push(`translate(${(q[0] + vx * u).toFixed(1)}px,${(q[1] - vy * u + 130 * u * u).toFixed(1)}px) scale(${(r * (1 - .5 * j / 10) / 4).toFixed(3)})`); O.push(j ? .95 * (1 - Math.pow(j / 10, 2)) : 0); } sp.append(o); an(o, { transform: K, opacity: O }, { duration: L * 1000, delay: t0 * 1000 }); }
      // napis wyjeżdża litera po literze
      e.querySelectorAll('h1 b').forEach((c, i) => an(c, { transform: ['translate(-12%,112%)', 'translate(0,0)'] }, { duration: 620, delay: T2 * 1000 + 40 + i * 45, easing: 'cubic-bezier(.16,.9,.24,1)' }));
      // drobny śnieg w tle
      const sn = $('.sn'); for (let i = 0; i < 18; i++) { const o = document.createElement('i'), d = 7 + rnd(i, 7) * 8, z = 2 + rnd(i, 8) * 3; o.style.cssText = `left:${(rnd(i, 6) * 108).toFixed(1)}%;width:${z}px;height:${z}px;opacity:${(.18 + rnd(i, 9) * .3).toFixed(2)}`; sn.append(o); an(o, { transform: ['translate(0px,-10px)', `translate(${Math.round((-.05 - rnd(i, 10) * .09) * innerWidth)}px,${innerHeight + 20}px)`] }, { duration: d * 1000, delay: -rnd(i, 11) * d * 1000, iterations: Infinity }); }
    }
    I = { e, A, t: Date.now(), min: quiet ? 900 : 3900 }; const q = I, sk = () => { q.min = 0; if (q.f) q.f(); }; e.addEventListener('pointerdown', ev => { ev.preventDefault(); sk(); }); addEventListener('keydown', q.key = ev => { if (/^(Space|Enter|Escape)$/.test(ev.code)) { ev.preventDefault(); ev.stopImmediatePropagation(); sk(); } }, true);
  }
  const step = v => { if (I) I.e.querySelector('.pb i').style.transform = `scaleX(${v})`; }; // pasek wczytywania, 0..1
  // wszystko gotowe: czeka, aż skoczek dojedzie, potem odsłania grę; dotknięcie albo spacja skraca czekanie
  function done(cb) { const q = I; if (!q) return cb && cb(); if (q.w) return; q.w = 1; step(1); q.f = () => { if (q.x) return; q.x = 1; clearTimeout(q.to); if (cb) cb(); q.e.classList.add('out'); removeEventListener('keydown', q.key, true); if (I === q) I = null; setTimeout(() => q.e.remove(), 520); }; q.to = setTimeout(q.f, Math.max(0, q.min - (Date.now() - q.t))); }
  root.Intro = { show, step, done, kill() { if (I) { removeEventListener('keydown', I.key, true); I.e.remove(); I = null; } }, get on() { return !!I; } };
})(window);
