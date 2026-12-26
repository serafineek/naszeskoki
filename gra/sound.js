// Dźwięk: osobne kanały jazdy, odbicia, lotu, kibiców i sygnałów. Poza skokiem jest cisza.
(function (root) {
  const DEF = { all: .8, jazda: .7, odb: .9, lot: .5, kib: .8, syg: .5 };
  const NAMES = { all: 'Całość', jazda: 'Jazda po rozbiegu', odb: 'Odbicie i lądowanie', lot: 'Lot', kib: 'Kibice', syg: 'Sygnały' };
  const LOOP = { jazda: [6, 'jazda'], lot: [10, 'lot'], snieg: [4, 'jazda'] };
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, cur = v => v * v; // suwak działa tak, jak słyszy ucho
  class Sound {
    // vol: obiekt z głośnościami, zapisywany w ustawieniach gry; mk: skąd wziąć kontekst dźwięku (test podaje własny)
    constructor(vol, isOn, mk) { this.vol = vol; this.isOn = isOn; this.mk = mk || (() => new (root.AudioContext || root.webkitAudioContext)()); this.c = null; this.b = {}; this.L = {}; this.live = new Set(); }
    on() {
      if (!this.isOn()) return; if (this.c) { if (this.c.state === 'suspended' && this.c.resume) this.c.resume(); return; }
      try {
        const c = this.c = this.mk(), k = c.createDynamicsCompressor(); k.threshold.value = -9; k.ratio.value = 5; k.attack.value = .012; k.release.value = .35; k.knee.value = 24; const w = c.createBiquadFilter(); w.type = 'highshelf'; w.frequency.value = 3200; w.gain.value = -9; k.connect(w).connect(c.destination); // cieplejsza góra pasma
        this.g = {}; this.g.all = c.createGain(); this.g.all.connect(k); for (const n in DEF) if (n !== 'all') { this.g[n] = c.createGain(); this.g[n].connect(this.g.all); } this.apply();
        this.ready = Promise.all(Object.keys(root.SOUNDS).map(n => { const s = atob(root.SOUNDS[n]), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return new Promise((ok, no) => { const p = c.decodeAudioData(a.buffer, ok, no); if (p && p.catch) p.catch(no); }).then(b => { this.b[n] = b; if (LOOP[n]) this.loop(n); }).catch(() => { }); }));
      } catch (e) { this.c = null; }
    }
    loop(n) { const c = this.c, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.b[n]; s.loop = true; s.loopStart = .15; s.loopEnd = .15 + LOOP[n][0]; f.type = 'lowpass'; f.frequency.value = 900; f.Q.value = .4; g.gain.value = 0; s.connect(f).connect(g).connect(this.g[LOOP[n][1]]); s.start(0, .15); this.L[n] = { s, f, g }; }
    apply() { if (this.c) for (const n in this.g) this.g[n].gain.setTargetAtTime(cur(this.isOn() ? this.vol[n] : 0), this.c.currentTime, .03); }
    set(n, v, rate, cut, tc) { const l = this.L[n]; if (!l) return; const t = this.c.currentTime; l.g.gain.setTargetAtTime(v, t, tc || .07); if (rate) l.s.playbackRate.setTargetAtTime(rate, t, .06); if (cut) l.f.frequency.setTargetAtTime(cut, t, .08); }
    play(n, ch, v, rate, pan) { if (!this.c || !this.b[n]) return null; const c = this.c, s = c.createBufferSource(), g = c.createGain(); s.buffer = this.b[n]; s.playbackRate.value = rate || 1; g.gain.value = v; s.connect(g).connect(this.g[ch]); s.start(); const o = { s, g, ch }; this.live.add(o); s.onended = () => this.live.delete(o); return o; }
    // tło skoku, wołane co klatkę: jazda, potem samo powietrze, na końcu śnieg pod nartami
    frame(s) {
      if (!this.c) return; const run = s.phase === 'inrun', air = s.phase === 'air', v = air ? Math.hypot(s.vx, s.vy) : s.v;
      const q = run ? clamp((s.v - .6) / 25, 0, 1.15) : 0; this.set('jazda', run ? Math.pow(q, 1.2) * 1.15 : 0, .62 + .40 * q, 380 + 1500 * q * q, run ? .14 : .09);
      const off = air ? clamp((Math.abs(s.dev) - .1) / .5, 0, 1) * .8 : 0, up = air ? clamp(s.air / .8, 0, 1) : 0; // źle ułożony skoczek szumi wyżej i mocniej: to jedyna podpowiedź w locie
      this.set('lot', up * (.75 + .5 * clamp((v - 22) / 12, 0, 1) + .8 * off), .86 + clamp((v - 22) / 14, 0, 1) * .22 + (air ? clamp(-s.dev, -.5, .5) * .25 : 0), 480 + 380 * clamp((v - 20) / 14, 0, 1) + 700 * off, air ? .3 : .3);
      const w = s.phase === 'run' ? clamp(s.v / 30, 0, 1) * clamp(1 - (s.runT - 1.5) / 3, 0, 1) : 0; this.set('snieg', w * .45, .85 + .2 * w, 700 + 900 * w, .25);
    }
    push(q) { this.play('odbicie', 'odb', .55 + .45 * q, .94 + .08 * q); }
    land(vn, fallen) { if (fallen) this.play('upadek', 'odb', .95, 1); else this.play('ladowanie', 'odb', clamp(.45 + (vn - 2.5) * .16, .45, 1), clamp(1.08 - (vn - 3) * .04, .92, 1.1)); }
    // brawa dopiero po lądowaniu: im dalej, tym głośniej
    crowd(big, v) { if (!this.c) return; const o = this.play(big ? 'brawa' : 'brawka', 'kib', v, 1); return o; }
    // krótki, miękki ton zamiast pisku
    tone(f, d, v) { if (!this.c) return; const c = this.c, t = c.currentTime; for (const [m, a] of [[1, 1], [2, .10]]) { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f * m; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime((v || .3) * a, t + .025); g.gain.setTargetAtTime(0, t + .03, (d || .1) / (1 + m * .6)); o.connect(g).connect(this.g.syg); o.start(t); o.stop(t + (d || .1) * 6 + .1); } }
    // miękki podmuch pod planszę przejściową
    swish() { if (!this.c) return; const c = this.c, t = c.currentTime, n = c.sampleRate * 1.3 | 0, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); let y = 0; for (let i = 0; i < n; i++) { y += (Math.random() * 2 - 1 - y) * .12; d[i] = y * Math.pow(Math.sin(Math.PI * i / n), 2); } const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; f.type = 'lowpass'; f.frequency.setValueAtTime(250, t); f.frequency.linearRampToValueAtTime(1100, t + .55); f.frequency.linearRampToValueAtTime(260, t + 1.3); g.gain.value = .9; s.connect(f).connect(g).connect(this.g.syg); s.start(); this.tone(294, .3, .16); }
    go() { this.tone(392, .22, .3); setTimeout(() => this.tone(523, .3, .3), 150); }
    quiet(tc) { if (!this.c) return; for (const n in this.L) this.set(n, 0, 0, 0, .05); for (const o of this.live) { const t = this.c.currentTime; o.g.gain.setTargetAtTime(0, t, tc || .25); try { o.s.stop(t + (tc || .25) * 6); } catch (e) { } } }
    // odsłuch kanału przy przesuwaniu suwaka
    preview(n) {
      this.on(); if (!this.c || !this.ready) return; this.ready.then(() => { this.quiet(.03); clearTimeout(this.pv);
        if (n === 'jazda') { this.set('jazda', 1.1, 1, 1800); this.pv = setTimeout(() => this.set('jazda', 0), 1400); } else if (n === 'lot') { this.set('lot', 1.2, 1, 850, .3); this.pv = setTimeout(() => this.set('lot', 0, 0, 0, .2), 1600); }
        else if (n === 'kib') { const o = this.crowd(1, .9); this.pv = setTimeout(() => this.quiet(.2), 2200); } else if (n === 'syg') this.go(); else this.push(1); });
    }
  }
  root.Sound = Sound; Sound.DEF = DEF; Sound.NAMES = NAMES;
})(window);
