// Świat 3D: skocznia z profilu, otoczenie, skoczek, kamery.
(function (root) {
  const { build, clamp, lerp, rng } = SIM, V3 = THREE.Vector3, M = () => root.SJModels || {};
  const LIGHT = {
    dzien: { top: '#3f86d6', hor: '#cfe6f7', fog: '#d3e5f3', sun: '#fff3dc', si: 2.5, amb: '#bcd6f5', gnd: '#dfe8f2', ai: 1.25, dir: [-.45, .62, .64], snow: '#ffffff', far: 1 },
    zmierzch: { top: '#31407f', hor: '#f7b58a', fog: '#a9a3bd', sun: '#ffd9b0', si: 1.5, amb: '#9fb0dc', gnd: '#a9b1cc', ai: 1.35, dir: [.55, .3, -.6], snow: '#f3f0fb', far: .8, lamps: 1 },
    noc: { top: '#070b1c', hor: '#1d2a4d', fog: '#141d38', sun: '#e9f1ff', si: 2.1, amb: '#6f86c4', gnd: '#5f6f9f', ai: .95, dir: [-.2, .85, .5], snow: '#eaf1ff', far: .35, lamps: 1, stars: 1 }
  };
  const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
  const noise = (x, z) => { const a = Math.floor(x), b = Math.floor(z), u = x - a, v = z - b, s = t => t * t * (3 - 2 * t); return lerp(lerp(hash(a, b), hash(a + 1, b), s(u)), lerp(hash(a, b + 1), hash(a + 1, b + 1), s(u)), s(v)); };
  // gładkie krawędzie igieł: przezroczystość tekstury zamienia się na próbki wygładzania zamiast ostrego wycięcia
  const softEdge = m => {
    if (!m || m.alphaToCoverage || !(m.alphaTest > 0)) return; const prev = m.onBeforeCompile; m.alphaToCoverage = true; m.needsUpdate = true;
    m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.ZeroFactor; m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor; // obraz zostaje nieprzezroczysty, inaczej przez krawędzie prześwituje tło strony
    m.onBeforeCompile = (s, r) => { if (prev) prev.call(m, s, r); s.fragmentShader = s.fragmentShader.replace('#include <alphatest_fragment>', 'diffuseColor.a = clamp((diffuseColor.a - alphaTest) / max(fwidth(diffuseColor.a), .0001) + .5, 0., 1.); if (diffuseColor.a <= .02) discard;').replace('#include <opaque_fragment>', 'gl_FragColor = vec4(outgoingLight, diffuseColor.a);'); };
  };
  let TX = 2; // rysowane tekstury mają podwójną gęstość, w trybie oszczędnym pojedynczą
  const canvasTex = (w, h, f, rep) => { const c = document.createElement('canvas'); c.width = w * TX; c.height = h * TX; const q = c.getContext('2d'); q.scale(TX, TX); f(q, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
  const mat = (c, o) => new THREE.MeshLambertMaterial(Object.assign({ color: c }, o));

  class World {
    constructor(cv) {
      this.r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); this.r.outputColorSpace = THREE.SRGBColorSpace; this.r.toneMapping = THREE.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.05;
      this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFSoftShadowMap; this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(50, 1, .3, 5200); this.pr = Math.min(devicePixelRatio || 1, 1.75);
      this.hemi = new THREE.HemisphereLight(); this.sun = new THREE.DirectionalLight(); this.sun.castShadow = false; this.sun.shadow.mapSize.set(1024, 1024); const s = this.sun.shadow.camera; s.left = s.bottom = -16; s.right = s.top = 16; s.near = 1; s.far = 160; this.sun.shadow.bias = -.0006; this.scene.add(this.hemi, this.sun, this.sun.target);
      this.pos = new V3(); this.look = new V3(); this.camMode = 'za'; this.t = 0; this.shake = 0; 
    }
    // przesunięcie kadru w ułamkach okna; three bierze proporcje obrazu z dwóch pierwszych liczb, więc muszą to być prawdziwe wymiary
    shift(x, y) { const w = this.cam.w || 1, h = this.cam.h || 1; this.cam.setViewOffset(w, h, x * w, y * h, w, h); }
    size(w, h) { this.cam.w = w; this.cam.h = h; this.r.setPixelRatio(this.pr); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.port = w / h < .8; }

    // wysokość terenu w dowolnym punkcie
    halfW(x) { const f = (this.p.fly ? 1.35 : 1) * this.h.sc.w; if (x < 0) return 5; const d = this.p.dist(x), K = this.h.K; return f * (d < K ? lerp(6, 13, d / K) : lerp(13, 21, clamp((d - K) / 90, 0, 1))); }
    // naturalny teren pod osią skoczni: tw mówi, ile rozbiegu wystaje ponad stok
    line(x) {
      if (x >= 0) return this.p.ground(x).y; const h = this.h, f = h.sc.tw, X = this.xs, y = this.inY(x);
      if (x < X) { const e = this.inY(X), b = -h.s + (e + h.s) * (1 - f) - 1, d = X - x; return b + h.sc.bk * (h.sc.bk > 0 ? d * Math.exp(-d / 420) : 60 * (1 - Math.exp(-d / 60))); }
      return lerp(-h.s - .2, -h.s + (y + h.s) * (1 - f) - 1.1, clamp(-x / 14, 0, 1));
    }
    inY(x) { const T = this.inT; if (x >= 0) return 0; const i = clamp(-x / .5, 0, T.length - 1.001), k = i | 0; return lerp(T[k], T[k + 1], i - k); }
    ground(x, z) {
      const a = Math.abs(z), W = this.halfW(x), c = this.line(Math.min(x, this.xe)), o = Math.max(0, a - W - 1), sc = this.h.sc, S = z < 0 ? 0 : 1, out = clamp((x - this.xk * .8) / (this.xk * .45), 0, 1), far = x > this.xe ? Math.max(0, 1 - (x - this.xe) / 90) : 1;
      const up = sc.sd[S], lo = sc.fl[S] * far, rise = (k, m) => k > 0 ? k * m * (1 - Math.exp(-o / m)) : k * Math.min(o, m) ; // boki: w wąwozie rosną, na grzbiecie opadają do poziomu wybiegu
      const wz = up > 0 ? rise(up, up > .25 ? 260 : 150) : rise(up, 130), dn = rise(lo, up > .25 ? 260 : 34);
      let y = c + lerp(wz, dn, out); const bump = (noise(x * .02, z * .02 + 7) - .45) * 14 * clamp(o / 25, 0, 1) * clamp(o / 60, .15, 1); y += bump * (sc.mtn < .2 ? .5 : 1);
      if (up < 0 && x < this.xe) { const f = this.lowY + 1.5 + bump * .4 + rise(lo, 34) * out; if (y < f + 6) { const q = clamp((y - f + 6) / 12, 0, 1); y = q <= 0 ? f : lerp(f, Math.max(y, f), q); } }
      if (sc.wal && x > 6 && x < this.xk * 1.1) y += 3.2 * clamp(o / 3, 0, 1) * clamp((26 - o) / 14, 0, 1); // żwirowe wały chroniące przed wiatrem
      if (x < this.xk && x > -60 && up <= .1) y -= Math.min(o, 8) * .12;
      for (const q of this.sides) { const d = Math.abs(z - q.z), hw = 9 * q.k + 4; if (d < hw + 14 && x < q.x1) { const t = clamp((hw + 14 - d) / 14, 0, 1), L = q.y0 + q.k * this.line((x - q.x0) / q.k); y = lerp(y, L, t * t * (3 - 2 * t) * clamp((q.x1 - x) / 20, 0, 1)); } }
      if (x > this.xk) for (const t of sc.tryb) if ((t[0] < 0 ? 0 : 1) === S && x > this.xk + t[1] - 5 && x < this.xk + t[2] + 5) y = Math.min(y, c + .1 + Math.max(0, o - 3.2) * .484 + Math.max(0, o - t[3] * .95 - 20)); // teren schowany pod trybuną
      if (x > -2 && o < 8) { const k = o / 8; y = lerp(c, y, k * k * (3 - 2 * k)); } // zeskok i wybieg zostają dokładnie takie, po jakich jedzie skoczek
      if (x > this.xe + 60) y -= Math.min(26, (x - this.xe - 60) * .1) * (sc.valley ? 0 : 1) * clamp(1.5 - o / 200, .2, 1); return y;
    }

    load(h, cond) { this.podEnd(); TX = this.low ? 1 : 2;
      this.h = h; this.cond = cond || {}; const p = this.p = build(h), L = this.L = LIGHT[cond.light] || LIGHT.dzien, S = this.scene, sc = h.sc;
      if (this.g) { S.remove(this.g); this.g.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); if (o.material) [].concat(o.material).forEach(m => { if (m.userData.keep) return; if (m.map) m.map.dispose(); m.dispose(); }); }); }
      const g = this.g = new THREE.Group(); S.add(g); const R = rng(h.city.length * 991 + h.K);
      this.uTop = p.gateU(p.gates) + 3; const top = p.inrun(this.uTop); this.xs = top.x; this.inT = []; { let u = 0; for (let x = 0; x <= -top.x + 1; x += .5) { while (u < this.uTop + 6 && -p.inrun(u).x < x) u += .05; this.inT.push(p.inrun(u).y); } }
      this.xk = p.at(h.K).x; const end = p.at(p.endD); this.xe = end.x; this.flatY = end.y; this.lowY = Math.min(end.y, p.at(p.flatD).y); { const xf = p.at(p.flatD).x; this.sides = []; this.sides = (sc.side || []).map(([z, k]) => ({ z, k, x0: xf * (1 - k), y0: this.lowY * (1 - k), x1: xf + 6 })); }
      const fogK = this.cond.fog || 0; S.fog = new THREE.Fog(L.fog, lerp(260, 30, fogK), lerp(3600, 330, Math.pow(fogK, .4)) * (this.cond.snow > .5 && !fogK ? .5 : 1)); S.background = new THREE.Color(L.fog);
      this.hemi.color.set(L.amb); this.hemi.groundColor.set(L.gnd); this.hemi.intensity = L.ai; this.sun.color.set(L.sun); this.sun.intensity = L.si * (this.cond.snow > .4 ? .7 : 1);
      this.sky(g, L); this.terrain(g, L, R); this.inrunMesh(g); this.marks(g); this.mountains(g, L, R); this.trees(g, R); this.crowd(g, R); this.props(g, L, R); this.snowfall(g);
      this.blob = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.3).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#26324d', map: canvasTex(64, 64, c => { const q = c.createRadialGradient(32, 32, 2, 32, 32, 32); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(.55, 'rgba(255,255,255,.8)'); q.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = q; c.fillRect(0, 0, 64, 64); }), transparent: true, opacity: .3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); this.blob.renderOrder = 2; g.add(this.blob);
      g.traverse(o => { if (o.isMesh) o.castShadow = false; }); if (this.rig) S.add(this.rig); this.lead = null; this.pos.set(0, 0, 0); this.recLine();
    }
    sky(g, L) {
      const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: new THREE.Color(L.top) }, b: { value: new THREE.Color(L.hor) }, f: { value: this.cond.fog || 0 }, c: { value: new THREE.Color(L.fog) } },
        vertexShader: 'varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: 'varying vec3 v;uniform vec3 a,b,c;uniform float f;void main(){float t=pow(clamp(v.y*1.6+.02,0.,1.),.55);vec3 k=mix(b,a,t);k=mix(k,c,min(1.,f*1.6));gl_FragColor=vec4(k,1.);\n#include <colorspace_fragment>\n}' });
      this.dome = new THREE.Mesh(new THREE.SphereGeometry(4300, 32, 18), m); this.dome.renderOrder = -10; g.add(this.dome);
      if (L.stars && !(this.cond.fog > .15)) { // gwiazdy: małe okrągłe punkty, przy horyzoncie bledsze
        const R = SIM.rng(41), P = [], C = [], sky = new THREE.Color(L.top); for (let i = 0; i < 900; i++) { const y = .05 + .95 * R(), a = R() * 6.2832, q = Math.sqrt(1 - y * y), k = Math.pow(R(), 3) * .85 + .1, w = R(), c = new THREE.Color(w < .2 ? '#ffd9b8' : w < .5 ? '#cfe0ff' : '#ffffff'); P.push(Math.cos(a) * q * 4200, y * 4200, Math.sin(a) * q * 4200); c.multiplyScalar(k * Math.min(1, y * 3.2)); C.push(c.r, c.g, c.b); }
        const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
        const st = new THREE.Points(G, new THREE.PointsMaterial({ size: 3.2, sizeAttenuation: false, vertexColors: true, map: canvasTex(32, 32, c => { const q = c.createRadialGradient(16, 16, 1, 16, 16, 15); q.addColorStop(0, '#fff'); q.addColorStop(.45, 'rgba(255,255,255,.8)'); q.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = q; c.fillRect(0, 0, 32, 32); }), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false })); st.renderOrder = -9; this.dome.add(st);
      }
      if (!L.lamps && !(this.cond.fog > .3)) { const s = new THREE.Mesh(new THREE.CircleGeometry(150, 32), new THREE.MeshBasicMaterial({ fog: false, transparent: true, map: canvasTex(128, 128, (c) => { const q = c.createRadialGradient(64, 64, 4, 64, 64, 64); q.addColorStop(0, 'rgba(255,255,250,1)'); q.addColorStop(.18, 'rgba(255,246,220,.85)'); q.addColorStop(1, 'rgba(255,240,210,0)'); c.fillStyle = q; c.fillRect(0, 0, 128, 128); }), depthWrite: false })); s.position.set(2200, 1500, 2300); s.scale.setScalar(3); s.lookAt(0, 0, 0); g.add(s); }
    }
    terrain(g, L, R) {
      const xs = [], zs = []; for (let x = this.xs - 260; x < -40; x += 9) xs.push(x); for (let x = -40; x < 0; x += 2.5) xs.push(x); for (let x = 0; x <= this.xe; x += 1.5) xs.push(x); for (let x = this.xe + 6; x < this.xe + 520; x += 12) xs.push(x);
      for (let i = -24; i <= 24; i++) zs.push(Math.sign(i) * (Math.abs(i) < 9 ? Math.abs(i) * 3 : 24 + Math.pow(Math.abs(i) - 8, 1.75) * 5)); for (const q of this.sides) for (const e of [0, 6, 9 * q.k + 4, 9 * q.k + 8, 9 * q.k + 12, 9 * q.k + 18]) zs.push(q.z - e, q.z + e); zs.sort((a, b) => a - b); for (let i = zs.length - 1; i > 0; i--) if (zs[i] - zs[i - 1] < 1.2) zs.splice(i, 1); this.zs = zs;
      const n = xs.length, m = zs.length, P = new Float32Array(n * m * 3), C = new Float32Array(n * m * 3), U = new Float32Array(n * m * 2), I = []; const c1 = new THREE.Color(L.snow), c2 = c1.clone().multiply(new THREE.Color('#dbe6f4')), cf = c1.clone().multiply(new THREE.Color('#9fb3bd')), cw = c1.clone().multiply(new THREE.Color('#8fa3ab').lerp(new THREE.Color('#33473f'), clamp((this.h.sc.las.d - .8) / 1.6, 0, 1))), q = new THREE.Color();
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const k = i * m + j, x = xs[i], z = zs[j], a = Math.abs(z), W = this.halfW(x), y = this.ground(x, z); P.set([x, y, z], k * 3); U.set([x / 14, z / 14], k * 2); q.copy(a <= W + 1 && x > -2 ? c1 : c2); const F = this.wood(x, z); if (F > 0) q.lerp(cw, F * .8); if (this.sides.some(s => Math.abs(z - s.z) < 9 * s.k && x > s.x0 && x < s.x1)) q.copy(c1); q.multiplyScalar(.95 + noise(x * .15, z * .15) * .07); C.set([q.r, q.g, q.b], k * 3); if (i < n - 1 && j < m - 1) I.push(k, k + 1, k + m, k + 1, k + m + 1, k + m); }
      const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(P, 3)); G.setAttribute('color', new THREE.BufferAttribute(C, 3)); G.setAttribute('uv', new THREE.BufferAttribute(U, 2)); G.setIndex(I); G.computeVertexNormals();
      const tex = canvasTex(256, 256, (c, w) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, w); for (let i = 0; i < 2600; i++) { c.fillStyle = `rgba(${R() < .5 ? '150,175,205' : '255,255,255'},${R() * .16})`; c.fillRect(R() * w, R() * w, 1 + R() * 7, 1); } }, 1);
      const t = new THREE.Mesh(G, mat('#ffffff', { vertexColors: true, map: tex })); t.receiveShadow = true; g.add(t);
      const base = new THREE.Mesh(new THREE.CircleGeometry(4200, 40).rotateX(-Math.PI / 2), mat(cf)); base.position.set(0, this.lowY - (this.h.sc.valley ? 8 : 34), 0); g.add(base);
{ const J = this.h.sc.jezioro; if (J) { const l = new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), mat(L.lamps ? '#7d96bd' : '#c3dff0')); l.scale.set(J[2] * .55, 1, J[2]); l.position.set(this.xe + J[0] + J[2] * .3, this.lowY - 33, J[1]); g.add(l); } }
    }
    strip(pts, w, up, m) { // wstęga wzdłuż punktów [x,y], szerokość w z od -w do w
      const P = [], I = []; pts.forEach((q, i) => { const W = typeof w === 'function' ? w(q[0]) : w; P.push(q[0], q[1] + up, -W, q[0], q[1] + up, W); if (i) { const k = i * 2; I.push(k - 2, k - 1, k, k - 1, k + 1, k); } }); const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setIndex(I); G.computeVertexNormals(); return new THREE.Mesh(G, m);
    }
    wall(pts, z, h0, h1, m, uv) { const P = [], I = [], U = []; let s = 0; pts.forEach((q, i) => { const Z = typeof z === 'function' ? z(q[0]) : z; if (i) s += Math.hypot(q[0] - pts[i - 1][0], q[1] - pts[i - 1][1]); P.push(q[0], q[1] + h0, Z, q[0], q[1] + h1, Z); U.push(s / (uv || 1), 0, s / (uv || 1), 1); if (i) { const k = i * 2; I.push(k - 2, k, k - 1, k, k + 1, k - 1); } }); const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); G.setIndex(I); G.computeVertexNormals(); m.side = THREE.DoubleSide; return new THREE.Mesh(G, m); }
    // bryła ciągnięta wzdłuż punktów; prof = [[z, wysokość, kolor], ...], każdy odcinek ma własne krawędzie, więc nic się nie nakłada
    extrude(pts, prof, m, len) {
      const P = [], C = [], U = [], I = [], c = new THREE.Color(), wd = prof.length - 1; let s = 0, n = 0;
      pts.forEach((q, i) => { if (i) s += Math.hypot(q[0] - pts[i - 1][0], q[1] - pts[i - 1][1]);
        for (let k = 0; k < wd; k++) { const a = prof[k], b = prof[k + 1]; c.set(a[2]); for (const e of [a, b]) { P.push(q[0], q[1] + e[1], e[0]); C.push(c.r, c.g, c.b); U.push(s / (len || 4), e[0] / 2.5); } if (i) { const r = n + k * 2, o = r - wd * 2; I.push(o, o + 1, r, o + 1, r + 1, r); } } n += wd * 2; });
      const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); G.setIndex(I); G.computeVertexNormals(); const o = new THREE.Mesh(G, m); o.receiveShadow = true; return o;
    }
    // osprzęt rozbiegu: schody, słupki band, reklamy, lampki, gałązki przy torze, numery belek, próg
    inrunDetails(g, pts, wood, red, C) {
      const p = this.p, h = this.h, night = !!this.L.lamps, o = new THREE.Object3D(), inst = (geo, m, list) => { if (!list.length) return; const im = new THREE.InstancedMesh(geo, m, list.length); list.forEach((f, i) => { o.position.set(f[0], f[1], f[2]); o.rotation.set(0, 0, f[3] || 0); o.scale.set(1, 1, 1); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); im.frustumCulled = false; g.add(im); return im; };
      const st = [], tr = [], po = [], la = [], tw = [], br = []; const top = this.uTop - 1;
      for (let u = 14; u < top; u += .55) { const q = p.inrun(u); for (const z of [-2.2, 2.2]) st.push([q.x, q.y - .02, z]); }
      for (let u = .5; u < top; u += 6) { const q = p.inrun(u); for (const z of [-2.66, 2.66]) po.push([q.x, q.y - .2, z, -q.a]); br.push([q.x + Math.sin(q.a) * 1.03, q.y - Math.cos(q.a) * 1.03, 0, -q.a]); }
      for (let u = 1.5; u < top; u += 4) { const q = p.inrun(u); for (const z of [-2.55, 2.55]) la.push([q.x, q.y + .60, z, -q.a]); }
      for (let u = .6; u < top; u += u < 26 ? 1.3 : 3.9) { const q = p.inrun(u); for (const z of [-.78, .78]) tw.push([q.x, q.y - .01, z + Math.sin(u * 7) * .03, Math.sin(u * 5) * .5]); }
      inst(new THREE.BoxGeometry(.26, .08, .52), mat(new THREE.Color(wood).lerp(new THREE.Color('#e8eef5'), .55)), st); inst(new THREE.BoxGeometry(.07, 1.45, .10), mat('#c9d0d8'), po); if (p.inrun(top).y - this.line(this.xs) > 3) inst(new THREE.BoxGeometry(.16, .16, 5.1), mat('#6f7883'), br);
      inst(new THREE.BoxGeometry(.34, .07, .09), night ? new THREE.MeshBasicMaterial({ color: '#fff3cf' }) : mat('#eef2f6'), la); inst(new THREE.ConeGeometry(.055, .22, 5), mat('#17502f'), tw);
      // nazwa skoczni i zmyślone reklamy na zewnętrznej stronie band
      const tx = canvasTex(1536, 64, (c, W, H) => { c.fillStyle = red; c.fillRect(0, 0, W, H); const L = C.r * .3 + C.g * .59 + C.b * .11 > .35; [[h.city.toUpperCase() + ' HS ' + h.HS, L ? '#15171c' : '#fff', null], ['TELEMARK CAFÉ', '#15171c', '#f3f6fa'], [h.name.toUpperCase(), L ? '#15171c' : '#fff', null], ['ŚNIEŻYNKA', '#fff', '#15171c']].forEach((a, i) => { if (a[2]) { c.fillStyle = a[2]; c.fillRect(i * 384, 0, 384, H); } c.fillStyle = a[1]; c.font = 'italic 900 40px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(a[0], i * 384 + 192, 34, 350); }); }, 1);
      for (const s of [-1, 1]) { const m = this.wall(pts.slice().reverse().filter(q => q[0] < -.4).map(q => q), s * 2.615, -.62, .22, mat('#fff', { map: tx }), 20.2); if (s > 0) { const U = m.geometry.attributes.uv; for (let i = 0; i < U.count; i++) U.setX(i, -U.getX(i)); } m.material.side = THREE.DoubleSide; g.add(m); }
      // tabliczki z numerami belek
      const num = (n, u) => { const q = p.inrun(u), t = canvasTex(64, 64, c => { c.fillStyle = '#fff'; c.fillRect(0, 0, 64, 64); c.fillStyle = '#15171c'; c.font = '900 40px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(n, 32, 34, 58); }); const m = new THREE.Mesh(new THREE.PlaneGeometry(.42, .42), mat('#fff', { map: t, side: THREE.DoubleSide })); m.position.set(q.x, q.y + .26, -2.47); g.add(m); };
      for (let n = p.gates; n > 0; n -= 5) { const u = p.gateU(n); if (u > 20 && u < top) num(n, u); }
      // próg: czerwona krawędź i tablica pod nim
      const q = p.inrun(.14), edge = new THREE.Mesh(new THREE.BoxGeometry(.26, .03, 4.9), mat('#d8202f')); edge.position.set(q.x, q.y - .075, 0); edge.rotation.z = -q.a; g.add(edge);
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.4, .9).rotateY(Math.PI / 2), mat('#fff', { map: canvasTex(512, 104, (c, W, H) => { c.fillStyle = red; c.fillRect(0, 0, W, H); c.fillStyle = C.r * .3 + C.g * .59 + C.b * .11 > .35 ? '#15171c' : '#fff'; c.font = 'italic 900 62px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(h.city.toUpperCase(), W / 2, H / 2 + 4, W - 30); }) })); sign.position.set(.012, -.95, 0); g.add(sign);
    }
    inrunMesh(g) {
      const p = this.p, h = this.h, pts = []; for (let u = this.uTop; u > .5; u -= 1) { const q = p.inrun(u); pts.push([q.x, q.y]); } pts.push([0, 0]); const wood = h.tower === 'zakopane' || h.tower === 'vikersund' ? '#7a5636' : '#8f99a6';
      const R = SIM.rng(11), ice = canvasTex(256, 256, (c, w) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, w); for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(${R() < .6 ? '120,150,185' : '255,255,255'},${R() * .13})`; c.fillRect(R() * w, R() * w, 12 + R() * 70, 1 + R() * 2); } }, 1); ice.wrapS = ice.wrapT = THREE.RepeatWrapping; 
      // tor najazdowy: ława ze ściętymi bokami i dwoma lodowymi rowkami, obok niższy śnieg; wszystko w jednej siatce
      const S = '#eef4fb', E = '#a9c4de', T = '#7fa6cf', B = -.035, F = -.07; g.add(this.extrude(pts, [[-2.55, F, S], [-.86, F, S], [-.44, 0, S], [-.176, 0, E], [-.168, B, T], [-.034, B, E], [-.026, 0, S], [.026, 0, E], [.034, B, T], [.168, B, E], [.176, 0, S], [.44, 0, S], [.86, F, S], [2.55, F, S]], mat('#fff', { vertexColors: true, map: ice })));
      const C = new THREE.Color(h.col || '#d8202f'), red = '#' + C.getHexString(), red2 = '#' + C.clone().lerp(new THREE.Color('#8794a3'), .45).getHexString(), dark = '#' + C.clone().multiplyScalar(.6).getHexString(), lite = '#' + C.clone().lerp(new THREE.Color('#fff'), .45).getHexString(), board = mat('#fff', { vertexColors: true, side: THREE.DoubleSide }); // bandy w barwach skoczni, z grubością i jasnym pasem
      for (const s of [-1, 1]) { const a = s * 2.5, b = s * 2.6, q = [[a, -.92, red], [a, .36, '#f3f6fa'], [a, .44, red], [a, .55, lite], [b, .55, red], [b, -.92, dark], [a, -.92, dark]]; if (s > 0) { const c = q.map(e => e[2]), r = q.slice().reverse(); r.forEach((e, k) => { r[k] = [e[0], e[1], c[Math.max(0, c.length - 2 - k)]]; }); g.add(this.extrude(pts, r, board)); } else g.add(this.extrude(pts, q, board)); }
      g.add(this.extrude(pts, [[-2.5, -.92, wood], [2.5, -.92, wood]], mat('#fff', { vertexColors: true, side: THREE.DoubleSide })));
      this.inrunDetails(g, pts, wood, red, C);
      const cap = new THREE.Mesh(new THREE.PlaneGeometry(5, .14).rotateY(Math.PI / 2), mat('#e3edf7')); cap.position.set(0, -.07, 0); g.add(cap);
      const face = new THREE.Mesh(new THREE.BoxGeometry(.5, h.s + 1.5, 4.96), mat(wood)); face.position.set(-.26, -(h.s + 1.5) / 2 - .14, 0); g.add(face);
      for (const z of [-2.45, 2.45]) { const G = [], I = []; pts.filter(q => q[0] >= -26).forEach((q, i) => { G.push(q[0], q[1] - .8, z, q[0], this.line(q[0]) - 1.5, z); if (i) { const k = i * 2; I.push(k - 2, k, k - 1, k, k + 1, k - 1); } }); const B = new THREE.BufferGeometry(); B.setAttribute('position', new THREE.Float32BufferAttribute(G, 3)); B.setIndex(I); B.computeVertexNormals(); g.add(new THREE.Mesh(B, mat(wood, { side: THREE.DoubleSide }))); }
      const baseY = this.line(this.xs), H = p.inrun(this.uTop).y - baseY;
      if ((H > 6 || h.tower === 'sapporo' || h.tower === 'naturalny') && M().createInrunTower) { const top = pts[0], t = M().createInrunTower(h.tower, { height: H, width: 5.24, path: pts.filter((q, i) => i % 3 === 0 || i === pts.length - 1).map(q => [q[0] - top[0], q[1] - top[1]]) }); t.position.set(this.xs, baseY, 0); this.solid(t); g.add(t); }
      else if (M().createChalet) { const c = M().createChalet(); c.position.set(this.xs - 7, this.line(this.xs - 7) - .3, 0); g.add(c); }
      const posts = []; for (let u = 24; u < this.uTop; u += 7) { const q = p.inrun(u), y = this.line(q.x); if (q.y - y > 1.6 && (H <= 6 || q.y < baseY + 3)) for (const z of [-2, 2]) posts.push([q.x, y - 1, z, q.y - y + .2]); }
      if (posts.length) { const im = new THREE.InstancedMesh(new THREE.BoxGeometry(.3, 1, .3), mat(wood), posts.length), o = new THREE.Object3D(); posts.forEach((q, i) => { o.position.set(q[0], q[1] + q[3] / 2, q[2]); o.scale.set(1, q[3], 1); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); g.add(im); }
      this.bench = M().createGateBench ? M().createGateBench() : new THREE.Mesh(new THREE.BoxGeometry(.3, .1, 3), mat('#c8202c')); g.add(this.bench);
      { const t = new THREE.Group(), post = new THREE.Mesh(new THREE.BoxGeometry(.07, 1.5, .07), mat('#3a4048')), box = new THREE.Mesh(new THREE.BoxGeometry(.12, .5, .24), mat('#15171c')); post.position.y = .3; box.position.y = 1.15; t.add(post, box); this.lamps = [1.27, 1.03].map(y => { const m = new THREE.MeshBasicMaterial({ color: '#2a2d33' }), l = new THREE.Mesh(new THREE.SphereGeometry(.085, 12, 8), m); l.position.set(.02, y, .13); t.add(l); return m; }); t.position.set(0, 0, -1.75); this.bench.add(t); } // sygnalizator przy belce
      // skocznie sąsiednie
      for (const q of this.sides) { const { z, k, x0, y0 } = q, pr = pts.map(e => [e[0] * k + x0, e[1] * k + y0]), d = this.strip(pr, 2, 0, mat('#eef4fb')); d.position.z = z; g.add(d); for (const s of [-2, 2]) { const w = this.wall(pr, 0, -.8, .45, mat(red2)); w.position.z = z + s; g.add(w); } const top = pr[0], gy = this.ground(top[0], z) - 1; if (M().createInrunTower && top[1] - gy > 4) { const t = M().createInrunTower(h.tower, { height: top[1] - gy, width: 4, path: pr.filter((e, i) => i % 6 === 0).map(e => [e[0] - top[0], e[1] - top[1]]) }); t.position.set(top[0], gy, z); g.add(t); } const f = new THREE.Mesh(new THREE.BoxGeometry(.6, h.s * k + 2.5, 4.2), mat('#5f7186')); f.position.set(x0 - .3, y0 - (h.s * k + 2.5) / 2, z); g.add(f);
        const ed = []; for (let x = x0 + 3; x < q.x1; x += 4) ed.push([x, y0 + k * this.p.ground((x - x0) / k).y]); for (const s of [-1, 1]) { const w = this.wall(ed, 0, 0, .9, mat(red2, { transparent: true, opacity: .8 })); w.position.z = z + s * (9 * k + .5); g.add(w); } const kk = this.p.at(h.K), ln = new THREE.Mesh(new THREE.PlaneGeometry(.6, 18 * k).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#d8202f' })); ln.position.set(x0 + kk.x * k, y0 + kk.y * k + .25, z); ln.rotation.z = -kk.b; g.add(ln); }
    }
    solid(o) { o.traverse(m => { if (m.isMesh) m.castShadow = false; }); }
    cross(d, w, col, lift) { const q = this.p.at(d), W = this.halfW(q.x) - .6, a = new THREE.Mesh(new THREE.PlaneGeometry(w, W * 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .9, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); a.position.set(q.x, q.y + (lift || .05), 0); a.rotation.z = -q.b; return a; }
    marks(g) {
      const h = this.h, p = this.p, tw = [], o = new THREE.Object3D(); const night = this.L.lamps ? .82 : 1;
      // punkt K i HS: czerwona linia przez cały zeskok, napis na śniegu czytelny z progu i czerwone tablice z boku, widoczne z obu stron
      for (const [d, n] of [[h.K, 'K'], [h.HS, 'HS']]) { const red = new THREE.Color('#e01226').multiplyScalar(night), q = p.at(d), W = this.halfW(q.x); g.add(this.cross(d, 1, red, .05));
        const ink = canvasTex(320, 96, (c, w, H) => { c.fillStyle = '#fff'; c.font = '700 84px Arial'; c.textAlign = 'center'; c.fillText(n + ' ' + d, w / 2, 78, w - 8); }), len = d > 160 ? 2.5 : 1.9, wd = len * 1.5, m = new THREE.MeshBasicMaterial({ color: red, map: ink, transparent: true, opacity: .92, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
        for (const s of [-1, 1]) { const G = new THREE.PlaneGeometry(wd, len, 1, 3), A = G.attributes.position; for (let i = 0; i < A.count; i++) { const z = A.getX(i), e = p.at(d + .9 + len / 2 + A.getY(i)); A.setXYZ(i, e.x, e.y + .06, s * (W - 1.4 - wd / 2) + z); } const o = new THREE.Mesh(G, m); o.frustumCulled = false; g.add(o); }
        const t = canvasTex(256, 112, (c, w, H) => { c.fillStyle = '#d2122a'; c.fillRect(0, 0, w, H); c.strokeStyle = '#fff'; c.lineWidth = 6; c.strokeRect(6, 6, w - 12, H - 12); c.fillStyle = '#fff'; c.font = '900 72px Arial'; c.textAlign = 'center'; c.fillText(n + ' ' + d, w / 2, 82, w - 28); });
        for (const s of [-1, 1]) for (const k of [1, -1]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 1.2), mat('#fff', { map: t })); b.position.set(q.x + k * .03, q.y + 1.55, s * (W + 1.15)); b.rotation.y = k * Math.PI / 2; g.add(b); } }
      for (let d = 50; d <= h.HS + 20; d += 5) { if (d === h.K || d === h.HS) continue; const q = p.at(d), W = this.halfW(q.x) - .7, n = d % 10 ? 5 : 12; for (let i = 0; i <= n; i++) if (d % 10 === 0 || i < 3 || i > n - 3) tw.push([q.x, q.y + .03, lerp(-W, W, i / n), q.b]); }
      const im = new THREE.InstancedMesh(new THREE.BoxGeometry(.09, .04, .32), mat('#2c5b45'), tw.length); tw.forEach((q, i) => { o.position.set(q[0], q[1], q[2]); o.rotation.set(0, 0, -q[3]); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); g.add(im);
      for (let d = Math.ceil(h.K * .6 / 10) * 10; d <= h.HS + 5; d += 10) { if (Math.abs(d - h.K) < 4 || Math.abs(d - h.HS) < 4) continue; const q = p.at(d), W = this.halfW(q.x); const t = canvasTex(128, 80, (c, w, H) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, H); c.fillStyle = '#c8202c'; c.fillRect(0, H - 10, w, 10); c.fillStyle = '#111'; c.font = '700 60px Arial'; c.textAlign = 'center'; c.fillText(d, w / 2, 59); }); for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.5), mat('#fff', { map: t })); b.position.set(q.x, q.y + 1.5, s * (W + .9)); b.rotation.y = -Math.PI / 2; g.add(b); const b2 = b.clone(); b2.position.x += .04; b2.rotation.y = Math.PI / 2; g.add(b2); } }
      // bandy
      const off = h.city.length * 3 + h.K, NM = ['BULA', 'NARTOSTOP', 'ZIMOWIT', 'PUCH & CO', 'TELEMARK CAFÉ', 'KUBEK HERBATY', 'ŚNIEŻYNKA', 'SZRON', 'WĄSKI TOR', 'MRÓZ 24', 'BIAŁY PUCH'], bd = h.sc.bd, names = [0, 1, 2, 3, 4, 5, 6].map(i => i % 4 === 0 ? h.city.toUpperCase() : NM[(i * 3 + off) % 11]), cols = names.map((_, i) => bd[i % 4]), ink = cols.map(c => { const q = new THREE.Color(c); return q.r * .3 + q.g * .59 + q.b * .11 > .35 ? '#111' : '#fff'; }); if (this.plast) [2, 5].forEach(i => { names[i] = this.plast.name; cols[i] = this.plast.bg; ink[i] = this.plast.ink; }); // sponsor zawodów ma też swoje bandy
      const tx = canvasTex(1792, 64, (c, w, H) => { names.forEach((n, i) => { c.fillStyle = cols[i]; c.fillRect(i * 256, 0, 256, H); c.fillStyle = ink[i]; c.font = 'italic 900 32px Arial'; c.textAlign = 'center'; c.fillText(n, i * 256 + 128, 35, 236); }); }, 1);
      const pts = [], pk = []; for (let x = 4; x <= this.xe; x += 3) (p.dist(x) > h.K * .8 ? pts : pk).push([x, p.ground(x).y]); if (pts.length) pk.push(pts[0]);
      for (const s of [-1, 1]) { for (const k of [1, -1]) { const w = this.wall(pts, x => s * (this.halfW(x) + .3 + k * .04 * s), -.2, 1.25, mat('#fff', { map: tx }), k * 40.6); w.material.side = k > 0 ? THREE.FrontSide : THREE.BackSide; g.add(w); } this.edge(g, pk, s, bd); }
      const eg = new THREE.PlaneGeometry(this.halfW(this.xe) * 2 + 1, 1.3), eu = eg.attributes.uv; for (let i = 0; i < eu.count; i++) eu.setXY(i, eu.getX(i) * (this.halfW(this.xe) * 2 + 1) / 50.6, .28 + .72 * eu.getY(i));
      const e = new THREE.Mesh(eg, mat('#fff', { map: tx, side: THREE.DoubleSide })); e.position.set(this.xe + 1, this.flatY + .65, 0); e.rotation.y = -Math.PI / 2; g.add(e);
    }
    // osłona boczna buli i zeskoku: na każdej skoczni inna
    edge(g, pk, s, bd) {
      const kind = this.h.sc.oslona || 'pas', z = d => x => s * (this.halfW(x) + d), c = bd[0] === '#ffffff' ? bd[1] : bd[0], c2 = bd[1] === c ? bd[2] : bd[1], posts = (h, col, st, r) => { const im = [], o = new THREE.Object3D(); for (let i = 0; i < pk.length; i += st) im.push(pk[i]); const M3 = new THREE.InstancedMesh(new THREE.BoxGeometry(r || .09, h, r || .09), mat(col), im.length); im.forEach((q, i) => { o.position.set(q[0], q[1] + h / 2 - .1, z(.34)(q[0])); o.updateMatrix(); M3.setMatrixAt(i, o.matrix); }); M3.frustumCulled = false; g.add(M3); };
      if (kind === 'pas') g.add(this.wall(pk, z(.3), 0, .9, mat(c)));
      else if (kind === 'dwa') g.add(this.wall(pk, z(.3), 0, .55, mat(c2)), this.wall(pk, z(.3), .55, 1.1, mat(c)));
      else if (kind === 'deski') { const t = canvasTex(256, 64, (k, w, H) => { for (let i = 0; i < 4; i++) { k.fillStyle = ['#8a6340', '#7b5636', '#94704c', '#826040'][i]; k.fillRect(0, i * 16, w, 15); k.fillStyle = '#4c3524'; k.fillRect(0, i * 16 + 15, w, 1); } k.fillStyle = '#5b412c'; k.fillRect(0, 0, 8, H); }, 1); g.add(this.wall(pk, z(.3), -.1, 1.15, mat('#fff', { map: t }), 3), this.wall(pk, z(.28), 1.15, 1.32, mat(c))); }
      else if (kind === 'siatka') { const t = canvasTex(64, 64, (k, w) => { k.clearRect(0, 0, w, w); k.strokeStyle = c; k.lineWidth = 3; for (let i = -64; i <= 128; i += 16) { k.beginPath(); k.moveTo(i, 0); k.lineTo(i + 64, 64); k.moveTo(i + 64, 0); k.lineTo(i, 64); k.stroke(); } }, 1); g.add(this.wall(pk, z(.34), .1, 1.9, mat('#fff', { map: t, transparent: true, alphaTest: .25 }), 1.8), this.wall(pk, z(.32), 1.86, 1.98, mat(c))); posts(2.1, '#5b636c', 2); }
      else if (kind === 'wal') { g.add(this.wall(pk, z(.2), -.2, .5, mat('#dfe8f2'))); posts(1.1, c, 2, .13); g.add(this.wall(pk, z(.34), .82, .94, mat(c))); }
      else if (kind === 'szklo') { g.add(this.wall(pk, z(.3), 0, .35, mat(c)), this.wall(pk, z(.3), .35, 1.35, mat('#bfe0ee', { transparent: true, opacity: .38 }))); posts(1.4, '#dfe5ea', 3, .07); }
    }
    setLead(d) { if (this.lead) { this.g.remove(this.lead); this.lead.geometry.dispose(); this.lead = null; } if (d && d > 30) { this.lead = this.cross(d, .8, '#18c964', .07); this.g.add(this.lead); } }
    recLine() { const r = this.h.rec; if (r && r[0] < this.p.endD) { this.g.add(this.cross(r[0], .28, '#8a2be2', .06)); } }
    mountains(g, L, R) { const c = this.cond, f = c.fog > 0 || c.snow > .5; g.add(Gory.build({ sc: this.h.sc, L, seed: R() * 99, y0: this.lowY - 44, low: this.low, fog: this.scene.fog, foggy: f, mist: c.fog || 0, dim: c.snow > .4 ? .7 : 1 })); }
    inst(make, n, list, g, tint) { // rozdziela pozycje na warianty modelu
      const o = new THREE.Object3D(), R = rng(n * 77 + 5);
      for (let v = 0; v < n; v++) { const m = make(v), sub = list.filter((_, i) => i % n === v); if (!sub.length) continue; m.updateMatrixWorld(true); m.traverse(c => { if (!c.isMesh) return; const im = new THREE.InstancedMesh(c.geometry, c.material, sub.length); sub.forEach((q, i) => { o.position.set(q[0], q[1], q[2]); o.rotation.set(0, q[3], 0); o.scale.setScalar(q[4]); o.updateMatrix(); im.setMatrixAt(i, o.matrix.clone().multiply(c.matrixWorld)); if (tint) im.setColorAt(i, new THREE.Color().setScalar(.78 + R() * .3)); }); im.frustumCulled = false; g.add(im); }); }
    }
    // gęstość lasu 0..1 w danym punkcie: polany, korytarz kamery, trybuny i sąsiednie skocznie są puste
    wood(x, z) {
      const F = this.h.sc.las, a = Math.abs(z), S = z < 0 ? 0 : 1; if (x > this.xe + 24) { const m = F.pole * (1 + (x - this.xe) / 500); if (a < m) return 0; return clamp((a - m) / 12, 0, 1) * (noise(x * .012 + 5, z * .012) > .34 ? 1 : .15); }
      const W = this.halfW(clamp(x, 0, this.xe)), st = x > this.xk * .82 ? Math.max(F.bl[S], this.standW(x, S) + 6) : F.bl[S], m = W + st * (x < this.xs - 4 ? .6 : 1); if (a < m) return 0; if (x < -6 && a < 9) return 0; if (x < this.xs - 14 && a < 9) return 0;
      for (const q of this.sides) if (x < q.x1 + 10 && x > q.x0 + q.k * this.xs - 12 && Math.abs(z - q.z) < 9 * q.k + 9) return 0;
      const c = noise(x * .022 + 3, z * .022) * .7 + noise(x * .07, z * .07 + 9) * .3; return clamp((a - m) / 5 + .35, 0, 1) * clamp((c - (.62 - .24 * Math.min(2.4, F.d))) / .12, 0, 1);
    }
    standW(x, S) { let w = 0; for (const t of this.h.sc.tryb) if ((t[0] < 0 ? 0 : 1) === S && x > this.xk + t[1] - 4 && x < this.xk + t[2] + 4) w = Math.max(w, 5 + t[3] * .95); return w || (this.h.sc.tlum > .9 ? 24 : 14); }
    farTree(v) { // drzewo z oddali: 16 trójkątów
      const C = [['#274a35', '#1d3a2a', '#c9d6df'], ['#2f5240', '#223f31', '#b9c9cf'], ['#8b8178', '#6f675f', '#a59d95']][v], P = [], K = [], c = new THREE.Color(), cone = (y0, y1, r, a, b) => { for (let i = 0; i < 4; i++) { const p = i * Math.PI / 2 + y0, q = p + Math.PI / 2; P.push(0, y1, 0, Math.cos(q) * r, y0, -Math.sin(q) * r, Math.cos(p) * r, y0, -Math.sin(p) * r); c.set(i % 2 ? a : b); K.push(c.r, c.g, c.b); c.set(i % 2 ? b : a); K.push(c.r, c.g, c.b, c.r * .8, c.g * .8, c.b * .8); } };
      if (v === 0) { cone(.4, 6, 2.1, C[1], C[0]); cone(3, 8.4, 1.6, C[0], C[1]); cone(5.6, 10.4, 1.05, C[0], C[2]); } else if (v === 1) { cone(-.6, 6, .16, '#6a4a35', '#7c5840'); cone(4.6, 9.6, 1.7, C[1], C[0]); cone(7, 11.4, 1.3, C[0], C[2]); } else { cone(-.6, 6, .13, '#d9d6cf', '#bdb8b0'); cone(2.6, 8.4, 1.5, C[1], C[0]); cone(4.4, 9.6, 1.0, C[2], C[0]); }
      const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); G.computeVertexNormals(); return new THREE.Group().add(new THREE.Mesh(G, mat('#fff', { vertexColors: true, side: THREE.DoubleSide, transparent: v === 2, opacity: v === 2 ? .82 : 1 })));
    }
    trees(g, R) {
      const F = this.h.sc.las, m = M(), near = [[], [], []], far = [[], [], []], nN = this.low ? 380 : 850, nF = (this.low ? 2600 : 7500) * Math.min(1, .25 + F.d * .3); let cn = 0, cf = 0;
      const kind = () => { const r = R(); return r < F.g[0] ? 0 : r < F.g[0] + F.g[1] ? 1 : 2; }, put = (x, z, L) => { const s = F.sk * (.72 + R() * .62); L[kind()].push([x, this.ground(x, z) - .4, z, R() * 6.3, s]); };
      const X0 = this.xs - 60, X1 = this.xe + 10; for (let i = 0; i < nN * 14 && cn < nN; i++) { const x = lerp(X0, X1, R()), S = R() < .62 ? 0 : 1, b = this.halfW(clamp(x, 0, this.xe)) + F.bl[S] * .55, z = (b + Math.pow(R(), 1.5) * 62) * (S ? 1 : -1); if (R() < this.wood(x, z) * Math.min(1, .3 + F.d * .4)) { put(x, z, near); cn++; } }
      for (let i = 0; i < nF * 8 && cf < nF; i++) { const x = lerp(this.xs - 250, this.xe + 510, R()), z = (45 + Math.pow(R(), 1.7) * 520) * (R() < .5 ? -1 : 1), W = this.halfW(clamp(x, 0, this.xe)) + 55; if (Math.abs(z) < W && x > X0 && x < X1) continue; if (R() < this.wood(x, z)) { put(x, z, far); cf++; } }
      const N = [v => m.createSpruce(v), m.createPine ? v => m.createPine(v) : null, m.createBirch ? v => m.createBirch(v) : null], FT = [0, 1, 2].map(v => () => { const f = m[['createSpruceFar', 'createPineFar', 'createBirchFar'][v]]; return f ? f() : this.farTree(v); });
      const g0 = g.children.length;
      for (let k = 0; k < 3; k++) { if (near[k].length) this.inst(N[k] || FT[k], N[k] ? k ? 2 : 4 : 1, near[k], g, true); if (far[k].length) this.inst(FT[k], 1, far[k], g, true); }
      for (const q of g.children.slice(g0)) q.traverse(o => softEdge(o.material));
    }
    // trybuny: schodkowe rzędy wzdłuż wybiegu, dopasowane do terenu
    stands(g) {
      const sc = this.h.sc; this.rows = []; const conc = '#aab1b8';
      for (const [s, a, b, n, col] of sc.tryb) {
        const x0 = this.xk + a, x1 = Math.min(this.xe - 4, this.xk + b), P = [], C = [], I = [], c1 = new THREE.Color(col), c2 = new THREE.Color(conc), step = 6; let k = 0; const quad = (A, B, D, E, c) => { for (const q of [A, B, D, E]) { P.push(...q); C.push(c.r, c.g, c.b); } I.push(k, k + 1, k + 2, k, k + 2, k + 3); k += 4; };
        const y0 = x => this.p.ground(x).y + 1.0, zz = (x, r) => s * (this.halfW(x) + 4.2 + r * .95), yy = (x, r) => y0(x) + r * .46;
        for (let x = x0; x < x1 - .1; x += step) { const e = Math.min(x1, x + step) - (((x - x0) / step | 0) % 4 === 3 ? 1.2 : 0); for (let r = 0; r < n; r++) { quad([x, yy(x, r), zz(x, r)], [e, yy(e, r), zz(e, r)], [e, yy(e, r), zz(e, r + 1)], [x, yy(x, r), zz(x, r + 1)], c2); quad([x, yy(x, r) - .46, zz(x, r)], [e, yy(e, r) - .46, zz(e, r)], [e, yy(e, r) + .12, zz(e, r)], [x, yy(x, r) + .12, zz(x, r)], r ? c1 : c2); }
          quad([x, yy(x, n) + .9, zz(x, n)], [e, yy(e, n) + .9, zz(e, n)], [e, this.ground(e, zz(e, n) + s) - 2, zz(e, n)], [x, this.ground(x, zz(x, n) + s) - 2, zz(x, n)], c2); }
        for (const x of [x0, x1]) quad([x, yy(x, 0) - 3, zz(x, 0)], [x, yy(x, n) + .9, zz(x, n)], [x, this.ground(x, zz(x, n)) - 2, zz(x, n)], [x, yy(x, 0) - 4, zz(x, 0)], c2);
        const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); G.setIndex(I); G.computeVertexNormals(); g.add(new THREE.Mesh(G, mat('#fff', { vertexColors: true, side: THREE.DoubleSide }))); this.rows.push({ s, x0, x1, n, zz, yy });
      }
      if (sc.tyl) { const n = sc.tyl, W = this.halfW(this.xe) + 8, o = new THREE.Object3D(), im = new THREE.InstancedMesh(new THREE.BoxGeometry(.95, 1, W * 2), mat('#fff'), n), c = new THREE.Color(); for (let r = 0; r < n; r++) { const H = 1 + r * .46; o.position.set(this.xe + 7 + r * .95, this.flatY + H / 2 - .4, 0); o.scale.set(1, H + .8, 1); o.updateMatrix(); im.setMatrixAt(r, o.matrix); im.setColorAt(r, c.set(r % 2 ? conc : (sc.tryb[0] || [])[4] || conc)); } g.add(im); this.rows.push({ end: 1, n, W }); }
    }
    crowd(g, R) {
      this.stands(g); const L = [], sc = this.h.sc, n = 1050 * sc.tlum * (this.low ? .4 : 1) * (this.cond.crowd == null ? 1 : this.cond.crowd), T = this.rows, on = (x, s) => T.some(t => !t.end && t.s === s && x > t.x0 - 2 && x < t.x1 + 2);
      for (let i = 0; i < n; i++) {
        if (T.length && i % 5 < 3) { const t = T[R() * T.length | 0], r = Math.floor(R() * t.n); if (t.end) { L.push([this.xe + 7 + r * .95, this.flatY + .6 + r * .46, (R() - .5) * 2 * t.W, Math.PI + (R() - .5) * .8, .92 + R() * .14]); continue; } const x = lerp(t.x0 + .4, t.x1 - .4, R()); L.push([x, t.yy(x, r), t.zz(x, r + .55), (t.s > 0 ? Math.PI / 2 : -Math.PI / 2) + .5 * t.s + (R() - .5) * .8, .92 + R() * .14]); continue; }
        const x = lerp(this.xk + 2, this.xe - 2, Math.pow(R(), .8)), s = R() < .5 ? -1 : 1; if (on(x, s)) continue; const row = Math.floor(Math.pow(R(), 1.2) * (sc.tlum > .9 ? 20 : 11)), z = s * (this.halfW(x) + 2.4 + row * 1.15); L.push([x + R() * .5, this.ground(x, z), z, (s > 0 ? Math.PI / 2 : -Math.PI / 2) + (R() - .5) * 1.1, .92 + R() * .16]); }
      // tłum na trybunach: proste sylwetki wypełniające rzędy, między nimi stoją dokładne
      const F = []; for (const t of T) { const len = t.end ? t.W * 2 : t.x1 - t.x0, m = len / .62 * t.n * Math.min(.85, .42 * sc.tlum) * (this.low ? .35 : 1) * (this.cond.crowd == null ? 1 : Math.min(1.3, this.cond.crowd)); for (let i = 0; i < m && F.length < 4200; i++) { const r = Math.floor(R() * t.n); if (t.end) F.push([this.xe + 7.1 + r * .95, this.flatY + .5 + r * .46, (R() - .5) * 2 * t.W, Math.PI]); else { const x = lerp(t.x0 + .4, t.x1 - .5, R()); if (((x - t.x0) / 6 | 0) % 4 === 3 && (x - t.x0) % 6 > 4.6) continue; F.push([x, t.yy(x, r), t.zz(x, r + .5), t.s > 0 ? Math.PI / 2 : -Math.PI / 2]); } } }
      if (F.length) { const o = new THREE.Object3D(), c = new THREE.Color(), J = ['#b3262e', '#22406f', '#e8e6e0', '#2c2f36', '#d9a514', '#3b7a57', '#6d4a86', '#c8602a', '#8796a6', sc.bd[0]], B = new THREE.InstancedMesh(new THREE.BoxGeometry(.30, 1.15, .46).translate(0, .72, 0), mat('#fff'), F.length), H = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.17, 0).translate(.02, 1.5, 0), mat('#fff'), F.length); F.forEach((q, i) => { o.position.set(q[0], q[1], q[2]); o.rotation.set(0, q[3] + (R() - .5) * .7, 0); o.scale.setScalar(.86 + R() * .18); o.updateMatrix(); B.setMatrixAt(i, o.matrix); H.setMatrixAt(i, o.matrix); B.setColorAt(i, c.set(J[R() * J.length | 0]).multiplyScalar(.75 + R() * .3)); H.setColorAt(i, c.set(R() < .45 ? '#e3b596' : J[R() * J.length | 0])); }); B.frustumCulled = H.frustumCulled = false; g.add(B, H); }
      if (!sc.tyl) for (let i = 0; i < n * .12; i++) { const z = (R() - .5) * 2 * this.halfW(this.xe), x = this.xe + 2.5 + R() * 9; L.push([x, this.ground(x, z), z, Math.PI, 1]); }
      this.inst(v => M().createSpectator ? M().createSpectator(v) : new THREE.Group().add(new THREE.Mesh(new THREE.BoxGeometry(.4, 1.7, .5).translate(0, .85, 0), mat(['#c8202c', '#fff', '#123c8c', '#f6c500', '#2a8', '#333'][v]))), 6, L, g, true);
    }
    props(g, L, R) {
      const m = M(), put = (o, x, z, ry, y) => { o.position.set(x, (y == null ? this.ground(x, z) : y), z); o.rotation.y = ry || 0; g.add(o); return o; }, W = this.halfW(this.xk);
      if (m.glassMaterial) { const gl = m.glassMaterial(); gl.userData.keep = 1; gl.emissiveIntensity = L.lamps ? 1.3 : 0; if (L.lamps && gl.emissive) gl.emissive.set('#ffce7a'); }
      if (m.createJudgeTower) { const [s, d, o, st] = this.h.sc.sed, x = this.p.at(this.h.K * d).x; put(m.createJudgeTower(st), x, s * (this.halfW(x) + o), s * Math.PI / 2); }
      if (this.h.sc.znicz && m.createTorch) put(m.createTorch(), this.xe - 30, -(this.halfW(this.xe) + 30), 0);
      if (m.createCoachStand) { const x = 16, z = -(this.halfW(x) + 5); this.coach = put(m.createCoachStand(), x, z, 0, this.ground(x, z) - .4); this.flag = this.coach.userData.flag; }
      const LP = [[this.xk * .35, -1], [this.xk * .8, 1], [this.xe - 60, 1], [this.xe - 40, -1], [this.xs * .45, 1], [this.xk * 1.15, -1], [this.xk * .1, 1], [this.xk * .7, -1]].slice(0, L.lamps ? Math.max(6, this.h.sc.lampy) : this.h.sc.lampy);
      if (m.createFloodlight) for (const [x, s] of LP) { const z = s * (this.halfW(clamp(x, 0, this.xe)) + (x > 0 ? 31 : 16)), f = put(m.createFloodlight(), x, z, s > 0 ? Math.PI / 2 : -Math.PI / 2); if (L.lamps) { const lm = f.userData.lampMaterial; if (lm) { if (lm.emissive) { lm.emissive.set('#fff7dc'); lm.emissiveIntensity = 3; } } const hl = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.halo = this.halo || canvasTex(64, 64, c => { const q = c.createRadialGradient(32, 32, 1, 32, 32, 32); q.addColorStop(0, 'rgba(255,250,225,.95)'); q.addColorStop(.25, 'rgba(255,240,200,.3)'); q.addColorStop(1, 'rgba(255,240,200,0)'); c.fillStyle = q; c.fillRect(0, 0, 64, 64); }), blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); hl.material.map = canvasTexHalo(); hl.scale.setScalar(17); hl.position.set(x, f.position.y + 26.4, z); g.add(hl); } }
      if (m.createChalet) for (let i = 0; i < 5; i++) { const s = i % 2 ? 1 : -1, x = this.xe - 20 + i * 14, z = s * (62 + i * 9); put(m.createChalet(), x, z, s > 0 ? Math.PI / 2 : -Math.PI / 2); }
      if (this.h.sc.miasto) { const n = 260 * this.h.sc.miasto | 0, im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), mat('#ffffff', L.lamps ? { emissive: '#ffb85c', emissiveIntensity: .25 } : {}), n), o = new THREE.Object3D(), c = new THREE.Color(); for (let i = 0; i < n; i++) { const x = this.xe + 330 + R() * (420 + 200 * this.h.sc.miasto), z = (R() - .5) * (900 + 400 * this.h.sc.miasto); o.position.set(x, this.lowY - 36, z); o.scale.set(10 + R() * 16, 8 + R() * R() * (this.h.sc.miasto > 1 ? 60 : 16), 10 + R() * 18); o.rotation.y = R() * 1.5; o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, c.set(['#d9c9b4', '#c7b8b2', '#e8e4dc', '#b9c3cf', '#cf9f86'][R() * 5 | 0]).multiplyScalar(lerp(.45, 1, L.far))); } g.add(im); }
      // wiatrowskazy
      this.vanes = []; for (const d of [20, this.h.K * .5, this.h.K * .85]) { const q = this.p.at(d), z = this.halfW(q.x) + 1.6, pole = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, 5, 5).translate(0, 2.5, 0), mat('#c5cdd6')), f = new THREE.Mesh(new THREE.ConeGeometry(.28, 1.7, 8, 1, true).rotateZ(-Math.PI / 2).translate(.85, 0, 0), mat('#ff6a1a', { side: THREE.DoubleSide })); pole.position.set(q.x, q.y, z); f.position.y = 5; pole.add(f); g.add(pole); this.vanes.push(f); }
    }
    snowfall(g) {
      this.flakes = null; const k = this.cond.snow || 0; if (k <= 0) return; const n = 500 + 3500 * k | 0, P = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) P[i] = (Math.random() - .5) * 60; const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(P, 3)); this.flakes = new THREE.Points(G, new THREE.PointsMaterial({ color: '#fff', size: .16, transparent: true, opacity: .85, fog: false, depthWrite: false })); this.flakes.frustumCulled = false; g.add(this.flakes);
    }

    // ---------- skoczek ----------
    static kit(j, bib) { return { suit: j.suit, suit2: j.suit2, helmet: j.helmet, goggles: j.goggles || '#f08a24', gloves: j.gloves || '#15171b', boots: '#f2f2f2', skis: j.skis, bib: j.bibCol || '#ffd400', skin: j.skin || '#e8b896', number: bib || j.bib || 1, brand: DATA.brand(j.brand) }; }
    // gold: true zakłada złoty plastron lidera, 'own' kolor z edytora skoczka; poza tym plastron sponsora zawodów
    bib(j, no, gold) { return { sp: this.plast || Plastron.SPON[0], no: no || j.bib || 1, city: this.h.city, gold: gold === true, col: gold === 'own' ? j.bibCol : null }; }
    setJumper(j, bib, gold) {
      if (this.rig) { this.scene.remove(this.rig); const K = new Set(); this.rig.traverse(o => { if (o.isMesh) { o.geometry.dispose(); if (o.skeleton) K.add(o.skeleton); if (o.material.map) o.material.map.dispose(); o.material.dispose(); } }); K.forEach(k => k.dispose()); }
      const o = World.kit(j, bib); this.st = j.st; this.runCh = Body.cheer(j, 'run'); this.flex = o.brand.flex;
      this.rig = M().createJumper ? M().createJumper(o) : this.dummy(o); this.bibNow = this.bib(j, bib, gold); Plastron.apply(this.rig, this.bibNow); this.J = this.rig.userData.joints; this.rig.traverse(m => { if (m.isMesh) m.castShadow = true; }); this.scene.add(this.rig); this.body = null;
    }
    dummy(o) { // zastępcza sylwetka
      const g = new THREE.Group(), J = {}, add = (n, p, x, y, z) => { const q = new THREE.Group(); q.position.set(x, y, z); p.add(q); return J[n] = q; }, b = (p, w, h, d, c, y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c)); m.position.y = y; p.add(m); }; add('torso', g, 0, 0, 0); b(J.torso, .22, .55, .4, o.suit, .27); add('neck', J.torso, 0, .55, 0); b(J.neck, .26, .28, .24, o.helmet, .17);
      for (const [s, z] of [['L', -1], ['R', 1]]) { add('shoulder' + s, J.torso, 0, .48, z * .2); b(J['shoulder' + s], .1, .28, .1, o.suit2, -.14); add('elbow' + s, J['shoulder' + s], 0, -.28, 0); b(J['elbow' + s], .09, .28, .09, o.suit, -.14); add('thigh' + s, g, 0, 0, z * .1); b(J['thigh' + s], .15, .45, .15, o.suit, -.22); add('knee' + s, J['thigh' + s], 0, -.45, 0); b(J['knee' + s], .12, .45, .12, o.suit2, -.22); add('ankle' + s, J['knee' + s], 0, -.45, 0); add('ski' + s, J['ankle' + s], 0, -.1, 0); const k = new THREE.Mesh(new THREE.BoxGeometry(2.45, .03, .105), mat(o.skis)); k.position.x = .17; J['ski' + s].add(k); } g.userData.joints = J; return g;
    }
    draw(s, dt) {
      if (!this.rig) return; const J = this.J, g = this.rig; if (!this.body || this.body.p !== this.p) { this.body = new Body(this.p, this.st, this.flex); this.body.ch = { id: this.runCh, min: this.h.K * .92 }; }
      let A = s.ang; if (s.phase === 'air') { const gr = -this.p.ground(s.x).b, k = clamp(s.air / .6, 0, 1), H = Math.max(0, s.y - this.p.ground(s.x).y), fl = Math.min(s.ang * .5 + .32 - (clamp(s.lean, 0, 1.1) - .6) * .35 + (s.ank || 0) * .45, gr + Math.asin(clamp(H / 1.2, 0, 1)) + .02); A = lerp(-this.h.al * SIM.RAD, fl, k * k * (3 - 2 * k)); /* dzioby nart w górze, narta ok. 30-35 stopni do kierunku lotu */ if (s.landT >= 0) A = lerp(A, gr, clamp(s.landT / .5, 0, 1)); if (s.flip) A -= s.flip; } else if (this.A != null && Math.abs(this.A - A) > Math.PI) this.A -= Math.round((this.A - A) / 6.283) * 6.283;
      this.A = this.A == null || !dt ? A : lerp(this.A, A, Math.min(1, dt * 16)); A = this.A; this.body.idle = this.idle || 0; this.idle = 0; const q = this.body.update(s, A), c = Math.cos(A), n = Math.sin(A), z = s.side; g.position.set(s.x + c * q.hx - n * q.hy, s.y + n * q.hx + c * q.hy + (s.phase === 'run' ? .05 : s.phase === 'air' && s.air > 1 ? .05 * clamp(1 - (s.y - this.p.ground(s.x).y) / 1.6, 0, 1) : 0), z);
      const roll = s.phase === 'run' ? clamp(s.bal, -1.3, 1.3) * (s.fallen ? 1.1 : .55) : (s.roll || 0) * .8; g.rotation.set(0, 0, A); 
      const B = this.body; if (s.phase === 'run' && s.fallen) { // upadek: koziołek po salcie, potem poślizg na boku z obrotem
        if (B.fall == null) { B.fall = s.runT; B.way = s.bal < 0 ? -1 : 1; } const t = Math.max(0, s.runT - B.fall), e = 1 - Math.exp(-t * 4), r = s.salto && s.salto !== 'tył' ? -1 : 1, tum = s.salto ? 6.283185 * (1 - Math.pow(1 - clamp(t / 1.1, 0, 1), 2)) : 0, up = lerp(q.hy, .19, e) + (s.salto ? .4 * Math.sin(Math.PI * clamp(t / 1.1, 0, 1)) : 0);
        g.position.set(s.x - n * up + c * q.hx * (1 - e), s.y + c * up + n * q.hx * (1 - e) + .05, z); g.rotation.set(0, 0, A); g.rotateY(B.way * 2.4 * (1 - Math.exp(-t * .9))); if (tum) g.rotateZ(r * tum); g.rotateX(lerp(roll, B.way * 1.42, e));
      } else { B.fall = null; if (roll) g.rotateX(roll); }
      this.body.apply(J, q);
      const gr = s.phase === 'inrun' ? s.y : this.p.ground(s.x).y, H = Math.max(0, s.y - gr); const run = s.phase === 'inrun'; this.blob.position.set(s.x, gr + (run ? .012 : .05), z); this.blob.rotation.z = s.phase === 'inrun' ? s.ang : -this.p.ground(s.x).b; const bs = 1 + H * .06; this.blob.scale.set((run ? .8 : 1.25) * bs, 1, (run ? .26 : .36) * bs); this.blob.material.opacity = run ? (this.sun.castShadow ? .12 : .3) : clamp(.4 - H * .025, .14, .4);
      if (this.bench) { const u = this.p.inrun(s.gateU); const c = Math.cos(u.a), n = -Math.sin(u.a), hx = -.31, hy = .405; this.bench.position.set(u.x + c * hx - n * hy, u.y + n * hx + c * hy, 0); if (this.lamps) this.lamps.forEach((m, i) => { m.color.set((i ? s.t < 1.2 : s.t >= 1.2) ? ['#ff3b30', '#33e06a'][i] : '#2a2d33'); }); } // belka stoi w miejscu przez cały skok
      this.burst(s); const d = this.L.dir; this.sun.target.position.set(s.x, gr, z); this.sun.position.set(s.x + d[0] * 80, gr + d[1] * 80, z + d[2] * 80);
      if (this.vanes) { this.vanes.forEach((v, i) => { const w = s.windAt ? s.windAt(Math.max(0, v.parent.position.x)) : 0; v.rotation.set(0, (w > 0 ? Math.PI : 0) + s.o.wind.cross * .3 + Math.sin(this.t * 3 + i) * .15, -.5 + Math.min(.5, Math.abs(w) * .22)); }); }
      if (this.flag) this.flag.rotation.z = s.t < .15 ? 0 : -Math.min(1.7, (s.t - .15) * 9);
    }
    // uderzenie w próg: kopnięcie kamery i siła wyrzutu śniegu
    kick(q) { this.kq = q; this.kt = 0; this.shake = Math.max(this.shake, .06 + .12 * q); }
    // Śnieg przy lądowaniu: miękki obłok w miejscu zetknięcia i drobny pył ciągnący się za piętkami nart
    powder(s) {
      const T = s.runT, on = T < 1.9; this.puff.visible = on; this.cloud.forEach(m => m.visible = on); if (!on) return; const A = this.puff.geometry.attributes.position, h = (i, k) => { const v = Math.sin(i * 12.99 + k * 78.23) * 43758.55; return v - Math.floor(v); }, pw = clamp((s.vn || 3) / 5, .5, 1.3) * (s.fallen ? 1.4 : 1), night = lerp(.7, 1, this.L.far);
      const at = e => { const x = s.x - s.v * Math.cos(s.ang) * (T - e), g = this.p.ground(x); return { x, y: g.y, b: g.b }; };
      for (let i = 0; i < A.count; i++) { const e = i < 240 ? h(i, 1) * .07 : h(i, 1) * 1.2, t = T - e, S = i % 2 ? 1 : -1; if (t < 0 || t > .35 + h(i, 3) * .6) { A.setXYZ(i, 0, -999, 0); continue; } const q = at(e), d = (1 - Math.exp(-3 * t)) / 3, a = i < 240 ? 1 : .5 * (1 - e / 1.3), back = -1.1 + 1.6 * h(i, 2), f = s.v * (.15 + .4 * h(i, 4)) * d; A.setXYZ(i, q.x + back * Math.cos(q.b) + f * Math.cos(q.b), q.y - back * Math.sin(q.b) - f * Math.sin(q.b) + .04 + (.5 + 2.3 * h(i, 5)) * pw * a * t - 3.6 * t * t, s.side + S * (.12 + (.4 + 2.4 * h(i, 6)) * pw * a * d * 1.6)); }
      A.needsUpdate = true;
      this.cloud.forEach((m, i) => { const e = i < 12 ? h(i, 1) * .06 : (i - 12) * .075, t = T - e, L = .7 + .7 * h(i, 3); if (t < 0 || t > L) { m.visible = false; return; } const k = t / L, q = at(e), a = i < 12 ? 1 : .55 * (1 - (i - 12) / 18), d = (1 - Math.exp(-2.4 * t)) / 2.4, f = s.v * .22 * d - .9 + h(i, 6); m.position.set(q.x + f * Math.cos(q.b), q.y - f * Math.sin(q.b) + .08 + .55 * h(i, 5) * pw * d, s.side + (h(i, 2) - .5) * (.7 + 2.4 * d)); m.scale.setScalar((.35 + 2 * Math.sqrt(k) * (.5 + .7 * h(i, 7))) * (.45 + .55 * pw) * (.6 + .4 * a)); m.material.opacity = .5 * a * Math.min(1, pw) * Math.pow(1 - k, 1.5) * Math.min(1, k * 9); m.material.color.setScalar(night); });
    }
    // Śnieg przy wybiciu: spod nart, fala z krawędzi progu i pył strząśnięty z band. Położenie płatków wynika wprost z czasu skoku, więc powtórka wygląda tak samo.
    burst(s) {
      const N = 520, NC = 26; if (!this.puff) {
        const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); this.puff = new THREE.Points(G, new THREE.PointsMaterial({ color: '#fff', size: .075, transparent: true, opacity: .95, depthWrite: false })); this.puff.frustumCulled = false; this.scene.add(this.puff);
        const t = canvasTex(64, 64, c => { const q = c.createRadialGradient(32, 32, 2, 32, 32, 31); q.addColorStop(0, 'rgba(255,255,255,.85)'); q.addColorStop(.5, 'rgba(255,255,255,.35)'); q.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = q; c.fillRect(0, 0, 64, 64); }); this.cloud = []; for (let i = 0; i < NC; i++) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false })); this.scene.add(m); this.cloud.push(m); }
      }
      if (s.phase === 'run') return this.powder(s);
      const T = s.takeT == null ? -1 : s.t - s.takeT, on = T > 0 && T < 1.5; this.puff.visible = on; this.cloud.forEach(m => m.visible = on); if (!on) return;
      const A = this.puff.geometry.attributes.position, h = (i, k) => { const v = Math.sin(i * 12.99 + k * 78.23) * 43758.55; return v - Math.floor(v); }, v = s.kmh ? s.kmh / 3.6 : s.v, late = s.take && s.take.dt < 0, Q = s.takeQ != null && s.phase !== 'inrun' ? s.takeQ : this.kq == null ? .8 : this.kq, pw = .35 + .65 * Q, TE = late ? 0 : s.takeU / v, al = this.p.inrun(0).a, hide = i => A.setXYZ(i, 0, -999, 0), night = lerp(.7, 1, this.L.far);
      for (let i = 0; i < N; i++) {
        if (i < 220) { // spod nart podczas nacisku
          const e = h(i, 1) * .17, t = T - e, u = s.takeU - v * e + (h(i, 2) - .55) * 2.2; if (late || t < 0 || u < 0 || t > .4 + h(i, 3) * .55) { hide(i); continue; } const q = this.p.inrun(u), S = i % 2 ? 1 : -1, d = (1 - Math.exp(-3 * t)) / 3, c = v * (.2 + .4 * h(i, 4)) * d; A.setXYZ(i, q.x + c * Math.cos(q.a), q.y - c * Math.sin(q.a) + .03 + (1 + 3.2 * h(i, 5)) * pw * t - 4.2 * t * t, s.side + S * (.12 + (.5 + 3 * h(i, 6)) * pw * d * 1.6));
        } else if (i < 400) { // fala z krawędzi progu w dół i do przodu
          const t = T - TE - h(i, 1) * .05; if (t < 0 || t > .55 + h(i, 3) * .8) { hide(i); continue; } const d = (1 - Math.exp(-2.4 * t)) / 2.4, zz = (h(i, 2) - .5) * 4.4 * (.35 + .65 * h(i, 8)), f = (3 + 9 * h(i, 4)) * pw; A.setXYZ(i, .05 + f * d, -.12 - f * d * Math.sin(al) - (h(i, 5) - .35) * 2.6 * pw * d - 3.2 * t * t, s.side + zz + zz * 1.1 * d);
        } else { // pył z band strząśnięty uderzeniem
          const u = h(i, 2) * 11, S = i % 2 ? 1 : -1, t = T - Math.abs(u - s.takeU) / 60 - .03; if (late || t < 0 || t > .5 + h(i, 3) * .5) { hide(i); continue; } const q = this.p.inrun(u); A.setXYZ(i, q.x + (h(i, 6) - .5) * .4 * t, q.y + .55 + (.5 + 1.5 * h(i, 5)) * pw * t - 4 * t * t, S * (2.55 + (.2 + 1.1 * h(i, 4)) * t)); } }
      A.needsUpdate = true;
      this.cloud.forEach((m, i) => { // miękki obłok: połowa przy nartach, połowa pod krawędzią progu
        const E = i % 2, t = T - (E ? TE : .05) - h(i, 1) * .08, L = .55 + .75 * h(i, 3); if (t < 0 || t > L || (late && !E)) { m.visible = false; return; } const k = t / L, d = (1 - Math.exp(-2.6 * t)) / 2.6, f = (2 + 7 * h(i, 4)) * pw;
        if (E) m.position.set(.1 + f * d, -.35 - f * d * Math.sin(al) - .9 * h(i, 5) * d - .5 * t, s.side + (h(i, 2) - .5) * 3.4 * (1 + d)); else { const q = this.p.inrun(Math.max(0, s.takeU - v * h(i, 6) * .15)); m.position.set(q.x + v * .16 * d, q.y + .1 + .7 * h(i, 5) * pw * d, s.side + (h(i, 2) - .5) * (1 + 3 * d)); }
        m.scale.setScalar((.4 + 2.8 * Math.sqrt(k) * (.5 + .7 * h(i, 7))) * (.5 + .5 * pw)); m.material.opacity = .85 * pw * Math.pow(1 - k, 1.4) * Math.min(1, k * 14); m.material.color.setScalar(night); });
    }
    // ---------- kamery ----------
    camera(s, dt, mode) {
      mode = mode || this.camMode; const P = this.a = this.a || new V3(), T = this.b = this.b || new V3(), x = s.x, y = s.y, f = this.port ? 1.35 : 1; const wide = clamp(this.cam.aspect - 1, 0, 1.3); let fov = 48 - 7 * wide, k = 9; // im szersze okno, tym węższy kąt: skoczek zostaje duży, a brzegi się nie wyginają
      if (mode === 'tv') {
        const p = this.p, fl = p.fly ? 1.35 : 1; T.set(x, y + .7, s.side);
        if (s.phase === 'inrun') { if (s.u > 45) { const q = p.inrun(Math.max(20, s.gateU - 26)); P.set(q.x, q.y + 3.2, -6.5); fov = 40; } else { P.set(9, 3.2, 13); fov = 38; } }
        else if (s.phase === 'air' && p.dist(x) < this.h.K * .45) { P.set(this.xk * .30, p.ground(this.xk * .30).y + 8 * fl, 21 * fl); fov = clamp(114.6 * Math.atan(4.6 / Math.hypot(P.x - x, P.y - y, P.z)), 11, 44); }
        else if (s.phase === 'air' || s.runT < 1.3) { P.set(this.xk * 1.02, p.ground(this.xk * 1.02).y + 6 * fl, -27 * fl); fov = clamp(114.6 * Math.atan(4.8 / Math.hypot(P.x - x, P.y - y, P.z)), 9, 46); }
        else { P.set(Math.min(this.xe - 4, x + 26), this.flatY + 3.4, 7); fov = 36; } k = 99; fov *= Math.sqrt(f);
      } else if (mode === 'r1') { P.set(11, 2.4, 9.5); T.set(x, y + .8, s.side); fov = clamp(114.6 * Math.atan(3.1 / Math.hypot(P.x - x, P.y - y, P.z)), 9, 40) * Math.sqrt(f); k = 99; } // ujęcia do powtórki: czoło najazdu, próg z bliska, przed skoczkiem, przy lądowaniu
      else if (mode === 'r2') { P.set(lerp(1.5, x + 1.5, .55), y + 1.1, 7.6 + s.side); T.set(x + .3, y + .75, s.side); fov = 30 * f; k = 99; }
      else if (mode === 'r3') { const q = clamp(s.air / 4, 0, 1); P.set(x + 6.4, y + lerp(-.2, 1.1, q), s.side - lerp(5.4, 3.6, q)); T.set(x, y + .35, s.side); fov = 36 * f; k = 99; }
      else if (mode === 'r4') { P.set(x + 6, y + .9, s.side + 5.6); T.set(x, y + .75, s.side); fov = 36 * f; k = 99; }
      else if (mode === 'oczy') { const g = this.rig.position; P.set(g.x + .35, g.y + (s.phase === 'inrun' ? .35 : .55), s.side); T.set(P.x + 20, P.y + Math.tan(clamp(s.ang * .75, -.6, 0)) * 20, 0); fov = clamp(114.6 * Math.atan(1.04 / this.cam.aspect), 44, 78); k = 99; }
      else if (mode === 'bok') { const S3 = q => q * q * (3 - 2 * q), near = s.phase === 'inrun' ? (s.v > 10 ? .7 * S3(clamp((1.5 - s.u / s.v) / 1.2, 0, 1)) : 0) : s.phase === 'run' ? 1 : lerp(.7, 1, S3(clamp(s.air / .9, 0, 1))), Z = lerp(27, 14.5, near) * f; const zz = this.zoom || 1, H = s.phase === 'air' ? clamp(s.y - this.p.ground(s.x).y, 0, 14) : 0, h = this.hs = this.hs == null || !dt ? H : lerp(this.hs, H, 1 - Math.exp(-3 * dt)), ah = this.port ? lerp(1.6, .7, near) : lerp(5.5, 2.3, near); P.set(x + ah, y + 2.6 - h * .12, (Z * .62 + h * .62) * zz + s.side); T.set(x + ah, y + .5 - h * .26 - .8 * (1 - near), s.side); fov = 40 - 8 * wide; k = 99; }
      else { if (s.phase === 'inrun') { const q = this.p.inrun(Math.max(0, s.u) + 6.2 * f); P.set(q.x, q.y + 2.5, .0); T.set(x + 6, y + Math.tan(s.ang) * 6 + .9, 0); } else { const b = s.phase === 'air' ? clamp(s.air / 1.4, 0, 1) : 1, e = clamp(s.runT || 0, 0, 1.5) / 1.5; P.set(x - lerp(6.2, 7.6, b) * f + e * 1.5, y + lerp(2.6, 3.1, b) * f, lerp(0, 4.6, b) * f); T.set(x + (this.port ? 3 - 2 * e : 5), y - lerp(.4, 1.6, b) + e * 1, s.side); } }
      if (dt && this.pos.lengthSq() && k < 50) { const a = 1 - Math.exp(-7 * dt), o = this.off, l = this.lof; if (!o) { this.off = new V3(P.x - x, P.y - y, P.z); this.lof = new V3(T.x - x, T.y - y, T.z); } else { o.x += (P.x - x - o.x) * a; o.y += (P.y - y - o.y) * a; o.z += (P.z - o.z) * a; l.x += (T.x - x - l.x) * a; l.y += (T.y - y - l.y) * a; l.z += (T.z - l.z) * a; } this.pos.set(x + this.off.x, y + this.off.y, this.off.z); this.look.set(x + this.lof.x, y + this.lof.y, this.lof.z); } else { this.pos.copy(P); this.look.copy(T); this.off = new V3(P.x - x, P.y - y, P.z); this.lof = new V3(T.x - x, T.y - y, T.z); }
      if (mode !== 'tv') { const v = s.v || Math.hypot(s.vx, s.vy); if (s.phase !== 'run' && mode === 'za') fov += clamp(v - 14, 0, 16) * .75; }
      // kamera siada razem ze skoczkiem i miękko wraca
      if (s.phase === 'run' && s.runT < 1.6 && mode !== 'tv') { const q = s.runT * 5.2, c = -clamp(s.vn || 3, 0, 7) * .055 * q * Math.exp(1 - q); this.pos.y += c; this.look.y += c * 1.25; }
      const gy = s.phase === 'inrun' && mode === 'za' ? -1e9 : this.ground(this.pos.x, this.pos.z) + (mode === 'bok' ? 1.6 : .8), up = Math.max(0, gy - this.pos.y); this.lift = this.lift == null || !dt ? up : lerp(this.lift, up, 1 - Math.exp(-6 * dt)); this.pos.y += Math.max(this.lift, Math.min(up, this.lift + .6)); this.cam.fov += (fov - this.cam.fov) * (k > 50 ? 1 : 1 - Math.exp(-6 * (dt || .016))); this.cam.updateProjectionMatrix(); this.cam.position.copy(this.pos); this.shake *= .9; if (this.shake > .01) this.cam.position.y += (Math.random() - .5) * this.shake;
      if (this.kt != null) { this.kt += dt || 0; const K = this.kt, a = (.4 + .6 * this.kq) * (mode === 'tv' ? .5 : 1); if (K > .8) this.kt = null; else { const dn = -Math.sin(Math.min(1, K / .13) * Math.PI) * .16, sp = K > .11 ? Math.exp(-(K - .11) * 6) * Math.sin((K - .11) * 21) * .20 : 0; this.cam.position.y += (dn + sp) * a; this.look.y += (dn * .6 + sp * .4) * a; this.cam.fov *= 1 - .07 * a * Math.sin(Math.min(1, K / .5) * Math.PI); this.cam.updateProjectionMatrix(); } }
      this.cam.lookAt(this.look);
    }
    orbitCam() { const a = this.t * .05, f = this.p.fly ? 1.55 : 1, P = this.port, x = this.xk * 1.02 + Math.sin(a) * 18 * f, z = -(80 + Math.sin(a * .7) * 8) * f; return { fov: P ? 62 : 44, p: [x, Math.max(this.flatY + 62 * f, this.ground(x, z) + 9), z], l: [P ? this.xk * .3 : -this.xk * .02, this.flatY * (P ? .3 : .05), 10 * f] }; }
    // przelot przed zawodami: od szczytu rozbiegu, obok progu i zeskoku, aż do ujęcia, z którego startuje menu konkursu. k: 0..1
    tour(dt, k) {
      const f = this.p.fly ? 1.55 : 1, C = this.cam, g = (x, z) => this.ground(x, z), xs = this.xs, xk = this.xk, F = this.flatY, L = this.line.bind(this), I = x => this.inY(x); this.t += dt; const o = this.orbitCam();
      if (this.trK !== this.h.id + this.port) { this.trK = this.h.id + this.port; const hi = (x, y, z) => new V3(x, Math.max(y, g(x, z) + (Math.abs(z) > this.halfW(x) + 5 ? 27 : 5)), z);
        this.trP = [hi(xs - 20, I(xs) + 15, -11), hi(xs * .62, I(xs * .62) + 11, -9), hi(xs * .2, I(xs * .2) + 11, -13), hi(xk * .22, L(xk * .22) + 20, -27 * f), hi(xk * .66, L(xk * .66) + 27, -46 * f), hi(xk * 1.02, F + 44 * f, -66 * f)];
        const d = new V3(xk * .42, L(xk * .42), 0).sub(this.trP[0]); this.trD = [Math.atan2(d.z, d.x), Math.atan2(d.y, Math.hypot(d.x, d.z))]; }
      const e = k * k * (3 - 2 * k) * .55 + k * .45,
        p = new THREE.CatmullRomCurve3([...this.trP, new V3(...o.p)], false, 'centripetal').getPoint(clamp(e, 0, 1));
      // kamera obraca się jednym spokojnym ruchem: najpierw patrzy w dół, potem przez zeskok w stronę progu
      const d = new V3(...o.l).sub(new V3(...o.p)), s = clamp((k - .16) / .8, 0, 1), q = s * s * (3 - 2 * s); let y1 = Math.atan2(d.z, d.x); if (y1 < this.trD[0]) y1 += Math.PI * 2;
      const yaw = lerp(this.trD[0], y1, q), pit = lerp(this.trD[1], Math.atan2(d.y, Math.hypot(d.x, d.z)), q) - .22 * Math.sin(Math.PI * q);
      p.y = Math.max(p.y, g(p.x, p.z) + 4); C.clearViewOffset(); C.fov = lerp(this.port ? 66 : 50, o.fov, e); C.position.copy(p); C.lookAt(p.x + Math.cos(yaw) * Math.cos(pit), p.y + Math.sin(pit), p.z + Math.sin(yaw) * Math.cos(pit)); C.updateProjectionMatrix(); if (this.rig) this.rig.visible = false; this.blob.visible = false; this.tail(dt);
    }
    orbit(dt, s) { // przelot nad skocznią w menu, w tle skaczą zawodnicy
      this.t += dt; const o = this.orbitCam(); this.cam.fov = o.fov; this.cam.position.set(...o.p); this.cam.lookAt(...o.l);
      if (this.menuShift) this.shift(this.menuShift[0], this.menuShift[1]); else this.cam.clearViewOffset(); this.cam.updateProjectionMatrix(); this.rig.visible = this.blob.visible = !!s; if (s) this.draw(this.view(s), dt); this.tail(dt); if (this.card) this.hero(this.card);
    }
    // podgląd w kreatorze: skoczek zatrzymany w wybranej pozie, kamera krąży dookoła
    preview(dt, kind) {
      if (kind && kind.ch) return this.pose(dt, kind);
      if (this.pvK !== kind + this.h.id) { this.pvK = kind + this.h.id; const J = this.pv = new SIM.Jump(this.h, { j: { r: 90, fly: 0, land: 90 }, gate: this.p.baseGate, wind: { mean: 0, gust: 0, cross: 0 }, seed: 3, perfect: true }); const ok = () => kind === 'lot' ? J.air > 1.9 : kind === 'telemark' ? J.runT > .55 : J.u < J.gateU - 14; while (!ok() && !J.done) J.step(SIM.DT, J.ai()); }
      this.t += dt; const s = this.pv; this.draw(s, 0); this.rig.visible = this.blob.visible = true; const a = this.t * .4 + 2.2, g = this.rig.position, R = this.port ? 7.2 : 4.2; this.cam.clearViewOffset(); this.cam.fov = 40; if (this.port) this.shift(0, .24); else this.shift(-.18, 0); this.cam.position.set(g.x + Math.cos(a) * R, g.y + 1.1, g.z + Math.sin(a) * R); this.cam.lookAt(g); this.cam.updateProjectionMatrix(); this.tail(dt);
    }
    // podgląd cieszynki: skoczek stoi na wybiegu przodem do kamery
    pose(dt, k) {
      if (this.pvC !== k.ch) { this.pvC = k.ch; this.pvT = 0; } this.pvT += dt; this.t += dt; const g = this.rig, x = this.xe - 34, y = this.p.ground(x).y, C = this.cam, P = this.port, a = .32 + .22 * Math.sin(this.t * .35), R = P ? 7.4 : 5.4, q = Body.hero(this.J, this.pvT, k.ch, true, 0);
      g.visible = true; this.blob.visible = false; g.position.set(x, y + q.hy + q.up + .04, 0); g.rotation.set(0, q.turn, 0); C.clearViewOffset(); C.fov = 30; if (P) this.shift(0, .24); else this.shift(-.18, 0); C.position.set(x + Math.cos(a) * R, y + 1.5, Math.sin(a) * R); C.lookAt(x, y + 1.12, 0); C.updateProjectionMatrix(); this.tail(dt);
    }
    // ---------- podium ----------
    // L: miejsca 1..3, każde {js: zawodnicy na stopniu, nat, flag: rysunek flagi SVG}; znak: SVG znaku skoczni
    podium(L, znak) {
      this.podEnd(); const p = this.p, x0 = this.xe - 34, y0 = p.ground(x0).y, team = L.some(q => q.js.length > 1), wd = team ? 3 : 1.25, G = new THREE.Group(), H = [.78, .52, .34], Z = [0, wd + .02, -wd - .02], COL = ['#d9a514', '#aeb7c2', '#b06a32'], men = [];
      G.position.set(x0, y0, 0); this.scene.add(G); const img = (svg, w, h, f) => { const t = canvasTex(w, h, c => { c.fillStyle = f || '#fff'; c.fillRect(0, 0, w, h); }), im = new Image(); im.onload = () => { const c = t.image.getContext('2d'); c.drawImage(im, 0, 0, w, h); t.needsUpdate = true; }; im.src = 'data:image/svg+xml,' + encodeURIComponent(svg); return t; };
      const box = (w, h, d, m, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); G.add(b); return b; }, white = mat('#f4f6f9'), red = mat('#d8202f');
      box(3.6, .5, wd * 3 + 1.4, white, .2, -.19, 0); box(3.45, .03, wd * 3 + 1.25, red, .2, .065, 0); // podest pod stopniami
      L.forEach((q, i) => {
        const h = H[i], fr = canvasTex(256 * (team ? 2 : 1), 160, (c, W, Hh) => { const g = c.createLinearGradient(0, 0, 0, Hh); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#dfe5ec'); c.fillStyle = g; c.fillRect(0, 0, W, Hh); c.fillStyle = COL[i]; c.fillRect(0, 0, W, 16); c.font = 'italic 900 118px Arial'; c.textAlign = 'center'; c.fillText(i + 1, W / 2, 128); });
        const m = [mat('#fff', { map: fr }), white, white, white, white, white]; box(1.15, h, wd, m, -.2, h / 2 + .05, Z[i]); box(1.2, .05, wd + .02, mat(COL[i]), -.2, h + .06, Z[i]);
        q.js.forEach((j, n) => {
          const g = M().createJumper ? M().createJumper(World.kit(j, j.bib)) : this.dummy(World.kit(j, j.bib)), J = (Plastron.apply(g, this.bib(j, j.bib, !!(q.gold && q.gold[n]))), g.userData.joints), z = Z[i] + (q.js.length > 1 ? (n - (q.js.length - 1) / 2) * .72 : 0), y = h + .085; g.position.set(-.12, y, z); G.add(g);
          const sk = new THREE.Group(); sk.position.set(-.56, y + 1.06, z + (q.js.length > 1 ? .02 : (i === 2 ? -.34 : .34))); sk.rotation.set(0, Math.PI, 0); G.add(sk); ['L', 'R'].forEach((k, e) => { const s = J['ski' + k], hd = new THREE.Group(); hd.rotation.set(0, 0, Math.PI / 2 + .05); hd.position.set(0, 0, e ? .07 : -.07); s.position.set(0, 0, 0); hd.add(s); sk.add(hd); }); // narty stoją za skoczkiem
          const md = new THREE.Group(), rb = mat('#1d4f9c'); for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(.006, .285, .024), rb); b.position.set(.118, .055, s * .040); b.rotation.set(s * -.27, 0, .16); md.add(b); } const d = new THREE.Mesh(new THREE.CylinderGeometry(.052, .052, .012, 28).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: ['#ffcf3a', '#d5dde6', '#d08a4c'][i], roughness: .28, metalness: .55, emissive: ['#6b4a00', '#3a4048', '#4a2400'][i], emissiveIntensity: .5 })); d.position.set(.148, -.09, 0); md.add(d); J.chest.add(md);
          men.push({ g, J, y, i, n, sk, md, ch: Body.cheer(j, 'pod'), t: 0 }); g.visible = sk.visible = false;
        });
      });
      // maszty z flagami: podnoszą się, gdy na podium stoją już wszyscy
      const flags = L.map((q, i) => { const z = Z[i] * (team ? .8 : 1.35), top = [6.2, 5.5, 5.1][i], pole = new THREE.Mesh(new THREE.CylinderGeometry(.035, .045, top + .3, 8).translate(0, top / 2, 0), mat('#e6eaef')); pole.position.set(-3.2, 0, z); G.add(pole); const f = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.12, 14, 1).translate(.85, 0, 0), mat('#fff', { map: img(q.flag, 256, 168), side: THREE.DoubleSide })); f.rotation.y = Math.PI / 2; f.position.set(-3.2, 1, z); G.add(f); return { f, top }; });
      const bn = canvasTex(1024, 96, (c, W, Hh) => { c.fillStyle = '#d8202f'; c.fillRect(0, 0, W, Hh); c.fillStyle = '#fff'; c.font = 'italic 900 62px Arial'; c.textAlign = 'center'; c.fillText('NASZE SKOKI', W / 2, 70); }), bw = wd * 3 + 1.4; box(.04, .42, Math.min(bw, 4.48), [mat('#fff', { map: bn }), red, red, red, red, red], 2.02, -.17, 0);
      const zt = img(znak, 256, 256, 'rgba(0,0,0,0)'); if (znak) for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), new THREE.MeshBasicMaterial({ map: zt, transparent: true, toneMapped: false, color: this.L.lamps ? '#dcdcdc' : '#fff' })); b.rotation.y = Math.PI / 2; b.position.set(-1.9, 1.15, s * (wd * 1.5 + 1.75)); G.add(b); const s1 = box(.05, 1.6, .05, white, -1.94, .55, s * (wd * 1.5 + 1.75)); s1.renderOrder = -1; }
      // konfetti
      const n = this.low ? 260 : 700, P = new Float32Array(n * 3), C = new Float32Array(n * 3), V = [], cl = ['#ffd34d', '#d8202f', '#ffffff', '#2b6cc4', '#22a35a'].map(q => new THREE.Color(q)); for (let i = 0; i < n; i++) { P[i * 3] = -2.5 + Math.random() * 7; P[i * 3 + 1] = -50; P[i * 3 + 2] = (Math.random() - .5) * (bw + 6); const c = cl[i % 5]; C.set([c.r, c.g, c.b], i * 3); V.push([Math.random() * 6.3, .9 + Math.random() * .9, 3 + Math.random() * 5]); }
      const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.BufferAttribute(P, 3)); cg.setAttribute('color', new THREE.BufferAttribute(C, 3)); const conf = new THREE.Points(cg, new THREE.PointsMaterial({ size: .07, vertexColors: true })); conf.frustumCulled = false; G.add(conf);
      this.pod = { G, men, flags, conf, V, t: 0, H, Z, x0, y0, team, wd, all: 0 }; if (this.rig) this.rig.visible = false; if (this.blob) this.blob.visible = false; return this.pod;
    }
    podEnd() { const q = this.pod; if (!q) return; this.pod = null; this.scene.remove(q.G); const K = new Set(); q.G.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.skeleton) K.add(o.skeleton); if (o.material) [].concat(o.material).forEach(m => { if (m.map) m.map.dispose(); m.dispose(); }); }); K.forEach(k => k.dispose()); }
    // shot: 3, 2, 1 to zbliżenia na kolejne miejsca, 0 to całe podium; side: przesunięcie kadru, gdy obok stoi tabela
    podTick(dt, shot, side) {
      const q = this.pod, C = this.cam; if (!q) return; if (q.shot !== shot) { q.shot = shot; q.st = 0; if (!shot) q.men.forEach(m => { m.t = 0; }); } q.st += dt; this.t += dt; const P = this.port, t = q.st;
      for (const m of q.men) { const on = !shot || m.i + 1 >= shot; m.g.visible = m.sk.visible = on; if (!on) continue; m.t += dt; const act = !shot || m.i + 1 === shot, b = Body.hero(m.J, Math.max(0, m.t - m.n * .12) + (act ? 0 : 0), act ? m.ch : 'spokoj', true, 0); m.g.position.y = m.y + b.hy - .055 + b.up; m.g.rotation.y = b.turn; }
      if (!shot) q.all += dt; const up = clamp((q.all - .5) / 5, 0, 1); q.flags.forEach((f, i) => { f.f.visible = q.all > 0; f.f.position.y = lerp(1.1, f.top - .6, up * up * (3 - 2 * up)); const A = f.f.geometry.attributes.position; for (let k = 0; k < A.count; k++) { const x = A.getX(k); A.setZ(k, Math.sin(x * 4 - this.t * 5 + i) * .07 * x); } A.needsUpdate = true; });
      if (q.all > 0) { const A = q.conf.geometry.attributes.position; for (let i = 0; i < A.count; i++) { const v = q.V[i]; let y = A.getY(i); if (y < -40) y = q.all > .2 && q.all < 7 ? 4 + v[2] : y; else { y -= v[1] * dt; if (y < .1) y = q.all < 9 ? 6 + v[2] * .4 : -50; } A.setY(i, y); A.setX(i, A.getX(i) + Math.sin(this.t * 2 + v[0]) * dt * .25); } A.needsUpdate = true; }
      C.clearViewOffset(); let x, y, z, tx = 0, ty, tz, fov;
      if (shot) { const i = shot - 1, h = q.H[i], w = q.team ? 1.75 : 1; x = (P ? 5.9 : 4.7) * w; y = h + 1.35 + .1 * t; z = q.Z[i] + (i === 1 ? -.9 : .9) * (1 - .12 * t) * w; ty = h + (P ? 1.0 : 1.12); tz = q.Z[i]; fov = P ? 34 : 28; this.shift(P ? 0 : .13, P ? .06 : 0); }
      else { const k = 1 - Math.exp(-t * .55), R = (P ? 9.4 : 7.4) * (q.team ? 1.75 : 1); x = R * lerp(1.18, 1, k) * (side && !P ? 1.16 : 1); y = lerp(3.4, 2.35, k); z = lerp(3.2, .9, k); ty = P ? 1.5 : side ? 1.95 : 1.6; tz = 0; fov = P ? 44 : 36; if (side) this.shift(side[0], side[1]); }
      C.fov = fov; C.position.set(q.x0 + x, Math.max(q.y0 + y, this.ground(q.x0 + x, z) + .6), z); C.lookAt(q.x0 + tx, q.y0 + ty, tz); C.updateProjectionMatrix(); const d = this.L.dir; this.sun.target.position.set(q.x0, q.y0, 0); this.sun.position.set(q.x0 + (this.L.dir[0] < 0 ? 60 : d[0] * 80), q.y0 + 55, d[2] * 80); this.tail(dt);
    }
    tail(dt) { this.dome.position.copy(this.cam.position); if (this.flakes) { const F = this.flakes, A = F.geometry.attributes.position, c = this.cam.position; for (let i = 0; i < A.count; i++) { let y = A.getY(i) - dt * 2.6, x = A.getX(i) - dt * (this.cond.wind || 0) * 1.2; const wx = ((x - c.x) % 60 + 90) % 60 - 30, wy = ((y - c.y) % 60 + 90) % 60 - 30, wz = ((A.getZ(i) - c.z) % 60 + 90) % 60 - 30; A.setXYZ(i, c.x + wx, c.y + wy, c.z + wz); } A.needsUpdate = true; } this.r.render(this.scene, this.cam); }
    // Plansza z postacią: ten sam model skoczka narysowany drugi raz, w okienku nad nazwiskiem. Panel kończy się na barkach, głowa wystaje ponad nim.
    hero(q) {
      const r = this.r, g = this.rig; if (!g || q.k <= 0) return;
      if (!this.hs3) { const S = this.hs3 = new THREE.Scene(), k = new THREE.DirectionalLight('#fff4e2', 1.7), b = new THREE.DirectionalLight('#9cc4ff', 1.6); k.position.set(3, 3, 2.4); b.position.set(-2.5, 2.4, -2); S.add(new THREE.HemisphereLight('#eef4ff', '#8a6a66', .95), k, b); this.hcam = new THREE.PerspectiveCamera(20, .82, .1, 30);
        const tx = canvasTex(256, 256, c => { const G = c.createLinearGradient(0, 0, 256, 256); G.addColorStop(0, '#e2293a'); G.addColorStop(1, '#8f0f1c'); c.fillStyle = G; c.fillRect(0, 0, 256, 256); c.fillStyle = 'rgba(255,255,255,.10)'; for (const x of [-40, 60, 190]) { c.beginPath(); c.moveTo(x, 256); c.lineTo(x + 130, 0); c.lineTo(x + 175, 0); c.lineTo(x + 45, 256); c.fill(); } }); this.hpan = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tx, toneMapped: false, depthWrite: false })); this.hpan.renderOrder = -1; S.add(this.hpan); }
      const S = this.hs3, C = this.hcam, e = 1 - Math.pow(1 - q.k, 3), P = g.position.clone(), R = g.rotation.clone(), vis = g.visible, up = this.scene;
      const cy = 1.35, D = 4.9, a = .52 - .16 * Math.min(1, q.t / 3), H = 2 * D * Math.tan(10 * Math.PI / 180), dy = (1 - e) * H; C.position.set(Math.cos(a) * D, cy + dy + .06, Math.sin(a) * D); C.lookAt(0, cy + dy, 0); C.aspect = q.w / q.h; C.updateProjectionMatrix();
      const n = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)); this.hpan.position.copy(n).multiplyScalar(-.9).setY(.80); this.hpan.scale.set(H * C.aspect * 1.2, 1.5, 1); this.hpan.lookAt(C.position.x * 9, this.hpan.position.y, C.position.z * 9);
      const b = Body.hero(this.J, q.t, q.ch); g.position.set(0, b.hy - .06 + b.up, 0); g.rotation.set(0, b.turn, 0); g.visible = true; S.add(g);
      const ac = r.autoClear; r.autoClear = false; r.setScissorTest(true); r.setScissor(q.x, q.y, q.w, q.h); r.setViewport(q.x, q.y, q.w, q.h); r.clearDepth(); r.render(S, C);
      const z = r.getSize(new THREE.Vector2()); r.setScissorTest(false); r.setViewport(0, 0, z.x, z.y); r.autoClear = ac; up.add(g); g.position.copy(P); g.rotation.copy(R); g.visible = vis;
    }
    view(s) { // stan płynny: między dwoma ostatnimi krokami fizyki
      const p = s.pv; if (!p) return s; const r = this.pr0 && Object.getPrototypeOf(this.pr0) === s ? this.pr0 : this.pr0 = Object.create(s), k = s.k == null ? 1 : s.k; for (const n of ['x', 'y', 'ang', 'u', 'side', 'lean', 'leanV', 'bend', 'tuck', 'ext', 'landT', 'roll', 'bal', 'flip', 'air', 'runT', 't', 'ank']) if (p[n] != null && s[n] != null) r[n] = lerp(p[n], s[n], k); else r[n] = s[n]; return r;
    }
    frame(s, dt, mode) { s = this.view(s); this.t += dt; this.cam.clearViewOffset(); this.rig.visible = mode !== 'oczy' && (this.camMode !== 'oczy' || !!mode); this.blob.visible = true; this.draw(s, dt); this.camera(s, dt, mode); this.tail(dt); if (this.card) this.hero(this.card); }
  }
  let halo; const canvasTexHalo = () => canvasTex(64, 64, c => { const q = c.createRadialGradient(32, 32, 1, 32, 32, 32); q.addColorStop(0, 'rgba(255,250,225,.95)'); q.addColorStop(.25, 'rgba(255,240,200,.3)'); q.addColorStop(1, 'rgba(255,240,200,0)'); c.fillStyle = q; c.fillRect(0, 0, 64, 64); });
  root.World = World; root.LIGHTS = LIGHT;
})(window);
