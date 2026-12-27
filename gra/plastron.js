// Plastrony: na każde zawody losuje się jeden zmyślony sponsor i jego wzór, lider ma złoty.
// Na plastronie, z przodu i z tyłu, jest sponsor, numer startowy i nazwa skoczni.
(function (root) {
  const GOLD = { id: 'lider', name: 'LIDER', bg: '#ffc61a', a: '#f0a400', b: '#fff1b8', ink: '#17130a', pat: 'promienie' };
  // bg: tło, a i b: kolory wzoru, ink: numer i napisy; żółty jest zarezerwowany dla lidera
  const SPON = [
    { id: 'zimowit', name: 'ZIMOWIT', bg: '#12306e', a: '#e0263a', b: '#ffffff', ink: '#ffffff', pat: 'szewron' },
    { id: 'nartostop', name: 'NARTOSTOP', bg: '#ffffff', a: '#d8202f', b: '#15171c', ink: '#15171c', pat: 'skos' },
    { id: 'wichrol', name: 'WICHROL', bg: '#0a8b8f', a: '#0b5f6b', b: '#bff3ec', ink: '#ffffff', pat: 'fale' },
    { id: 'mrozella', name: 'MROZELLA', bg: '#bfe4f7', a: '#ffffff', b: '#2f86c9', ink: '#10305c', pat: 'platki' },
    { id: 'zaspobank', name: 'ZASPOBANK', bg: '#137a43', a: '#0c5630', b: '#ffffff', ink: '#ffffff', pat: 'pasy' },
    { id: 'bulopol', name: 'BULOPOL', bg: '#ee5a1c', a: '#b93b0a', b: '#ffffff', ink: '#ffffff', pat: 'szewron' },
    { id: 'telemark', name: 'TELEMARK CAFÉ', bg: '#f1e4d0', a: '#7a4a2b', b: '#c79a6b', ink: '#3b2114', pat: 'pasy' },
    { id: 'sniezynka', name: 'ŚNIEŻYNKA', bg: '#d61f78', a: '#a30f57', b: '#ffd3e8', ink: '#ffffff', pat: 'platki' },
    { id: 'szronella', name: 'SZRONELLA', bg: '#5b2fa3', a: '#3d1c78', b: '#cdb7ff', ink: '#ffffff', pat: 'gory' },
    { id: 'bialypuch', name: 'BIAŁY PUCH', bg: '#1b1e25', a: '#3a404d', b: '#ffffff', ink: '#ffffff', pat: 'skos' },
    { id: 'waskitor', name: 'WĄSKI TOR', bg: '#e9edf2', a: '#2458c7', b: '#9fb9ee', ink: '#14295c', pat: 'gory' },
    { id: 'mroz24', name: 'MRÓZ 24', bg: '#1f7ae0', a: '#0f56ab', b: '#ffffff', ink: '#ffffff', pat: 'fale' }];
  const W = 410, H = 500, F = '"Barlow Condensed","Arial Narrow",Arial,sans-serif'; // jedna strona w milimetrach
  const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822507); return (h ^ h >>> 13) >>> 0; };
  // seed: gdy wszyscy gracze mają zobaczyć to samo; bez niego losowo, ale nigdy ten sam co przed chwilą
  function pick(seed, not) { if (seed != null) return SPON[hash(seed) % SPON.length]; const l = SPON.filter(s => s !== not); return l[Math.random() * l.length | 0]; }

  const PAT = {
    szewron(c, s) { c.lineJoin = 'miter'; [[s.a, 0, 46], [s.b, 40, 12]].forEach(([k, y, w]) => { c.strokeStyle = k; c.lineWidth = w; c.beginPath(); c.moveTo(-20, 170 + y); c.lineTo(W / 2, 62 + y); c.lineTo(W + 20, 170 + y); c.stroke(); }); },
    skos(c, s) { [[s.a, -60, 92], [s.b, 52, 16]].forEach(([k, x, w]) => { for (const m of [1, -1]) { c.save(); if (m < 0) { c.translate(W, 0); c.scale(-1, 1); } c.fillStyle = k; c.beginPath(); c.moveTo(x, H); c.lineTo(x + w, H); c.lineTo(x + w - 70, 0); c.lineTo(x - 70, 0); c.fill(); c.restore(); } }); },
    pasy(c, s) { c.fillStyle = s.a; c.fillRect(0, 0, 66, H); c.fillRect(W - 66, 0, 66, H); c.fillStyle = s.b; c.fillRect(66, 0, 9, H); c.fillRect(W - 75, 0, 9, H); },
    fale(c, s) { c.lineCap = 'round'; for (let i = 0; i < 4; i++) { c.strokeStyle = i % 2 ? s.b : s.a; c.lineWidth = i % 2 ? 7 : 24; c.beginPath(); for (let x = -10; x <= W + 10; x += 10) c[x < 0 ? 'moveTo' : 'lineTo'](x, H - 46 + i * 17 + 15 * Math.sin(x / W * Math.PI * 4)); c.stroke(); } c.fillStyle = s.a; c.fillRect(0, 0, W, 46); },
    gory(c, s) { [[s.a, 0, 96], [s.b, 20, 46]].forEach(([k, o, h]) => { c.fillStyle = k; c.beginPath(); c.moveTo(0, H); for (let i = 0; i <= 8; i++) c.lineTo(i * W / 8, H - (i % 2 ? h : h * .35) - (i * 37 + o) % 23); c.lineTo(W, H); c.fill(); }); c.fillStyle = s.a; c.fillRect(0, 0, W, 52); },
    platki(c, s) { const f = (x, y, r, k) => { c.strokeStyle = k; c.lineWidth = r * .16; c.lineCap = 'round'; for (let i = 0; i < 6; i++) { c.save(); c.translate(x, y); c.rotate(i * Math.PI / 3); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -r); c.moveTo(-r * .28, -r * .82); c.lineTo(0, -r * .55); c.lineTo(r * .28, -r * .82); c.stroke(); c.restore(); } }; [[34, 210, 34, 0], [W - 34, 300, 34, 0], [26, 360, 22, 1], [W - 26, 170, 22, 1], [48, 452, 26, 0], [W - 48, 440, 24, 1], [60, 70, 26, 1], [W - 60, 62, 28, 0]].forEach(q => f(q[0], q[1], q[2], q[3] ? s.b : s.a)); },
    promienie(c, s) { const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#ffd95a'); g.addColorStop(.5, s.bg); g.addColorStop(1, '#ffb400'); c.fillStyle = g; c.fillRect(0, 0, W, H); c.fillStyle = s.a; c.globalAlpha = .5; for (let i = 0; i < 14; i++) { const a = i * Math.PI / 7; c.beginPath(); c.moveTo(W / 2, 260); c.lineTo(W / 2 + 600 * Math.cos(a), 260 + 600 * Math.sin(a)); c.lineTo(W / 2 + 600 * Math.cos(a + .2), 260 + 600 * Math.sin(a + .2)); c.fill(); } c.globalAlpha = 1; } };
  // q: {sp, no, city, gold, col}; col: własny kolor plastronu z edytora skoczka
  function side(c, q) {
    const own = q.col && !q.gold, lum = k => { const n = parseInt(k.slice(1), 16); return ((n >> 16) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11) / 255; }, s = q.gold ? GOLD : own ? { bg: q.col, a: q.col, ink: lum(q.col) > .45 ? '#15171c' : '#ffffff' } : q.sp;
    c.fillStyle = s.bg; c.fillRect(0, 0, W, H); if (s.pat) PAT[s.pat](c, s);
    c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    const txt = (t, y, px, max, w) => { c.font = `italic ${w || 800} ${px}px ${F}`; const m = c.measureText(t).width, k = Math.min(1, max / m); c.save(); c.translate(W / 2, y); c.scale(k, Math.max(k, .8)); c.lineJoin = 'round'; c.lineWidth = px * .13 / k; c.strokeStyle = s.bg; c.strokeText(t, 0, 0); c.fillStyle = s.ink; c.fillText(t, 0, 0); c.restore(); };
    if (!own) { const n = q.gold ? 'LIDER' : s.name; // nazwa sponsora na jednolitym pasku
      c.fillStyle = s.ink; c.fillRect(0, 108, W, 45); c.font = `italic 800 42px ${F}`; const m = c.measureText(n).width, k = Math.min(1, 152 / m); c.save(); c.translate(W / 2, 145); c.scale(k, 1); c.fillStyle = s.bg; c.fillText(n, 0, 0); c.restore(); }
    txt(String(q.no), 332, 206, 196, 900); txt(q.city.toUpperCase(), 389, 54, 212);
  }
  const cache = { geo: null };
  function canvas(q) { const e = document.createElement('canvas'); e.width = 1024; e.height = 512; const c = e.getContext('2d'); for (const i of [0, 1]) { c.save(); c.beginPath(); c.rect(i * 512, 0, 512, 512); c.clip(); c.translate(i * 512, 0); c.scale(512 / W, 512 / H); side(c, q); c.restore(); } return e; }
  // model skoczka ma na plastronie jednolity kolor, więc współrzędne obrazka liczymy z kształtu: lewa połowa to przód, prawa to plecy
  function geometry(G) {
    if (!cache.geo) {
      const P = G.attributes.position, N = G.attributes.normal, ix = G.index.array, names = Object.keys(G.attributes).filter(k => k !== 'uv'), src = [], uv = [], out = new Uint32Array(ix.length), map = new Map();
      const cx = y => y < .3 ? .045 : y > .56 ? .004 : .045 - (y - .3) / .26 * .041;
      for (let i = 0; i < ix.length; i += 3) {
        const back = N.getX(ix[i]) + N.getX(ix[i + 1]) + N.getX(ix[i + 2]) < 0 ? 1 : 0;
        for (let k = 0; k < 3; k++) { const v = ix[i + k], id = v * 2 + back; let n = map.get(id); if (n == null) { n = src.length; map.set(id, n); src.push(v); const y = P.getY(v), dx = (P.getX(v) - cx(y)) / .115 * (back ? -1 : 1), a = Math.max(-1.75, Math.min(1.75, Math.atan2(P.getZ(v) / .155, dx))) / Math.PI * (back ? 1 : -1); uv.push((Math.max(.002, Math.min(.998, .5 + a)) + back) / 2, Math.max(0, Math.min(1, (y - .098) / .5))); } out[i + k] = n; }
      }
      const A = names.map(k => { const a = G.attributes[k], z = a.itemSize, d = new a.array.constructor(src.length * z); src.forEach((v, i) => { for (let j = 0; j < z; j++) d[i * z + j] = a.array[v * z + j]; }); return [k, d, z, a.normalized]; });
      A.push(['uv', new Float32Array(uv), 2, false]); cache.geo = { A, out };
    }
    const g = new THREE.BufferGeometry(); cache.geo.A.forEach(a => g.setAttribute(a[0], new THREE.BufferAttribute(a[1], a[2], a[3]))); g.setIndex(new THREE.BufferAttribute(cache.geo.out, 1)); return g;
  }
  function apply(rig, q) {
    let bib = null, num = null; rig.traverse(m => { if (m.isSkinnedMesh && m.name === 'bib') bib = m; if (m.name === 'number') num = m; }); if (!bib) return; // prosty model zapasowy zostaje przy jednym kolorze
    const old = bib.geometry; bib.geometry = geometry(old); old.dispose(); const t = new THREE.CanvasTexture(canvas(q)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; bib.material.map = t; bib.material.color.set('#fff'); bib.material.needsUpdate = true; if (num) num.visible = false;
  }
  root.Plastron = { SPON, GOLD, pick, apply, canvas };
})(window);
