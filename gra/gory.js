// Góry w tle: jedna rzeźba terenu wokół skoczni (granie, żleby, przedgórze), światło, cienie i las liczone z kształtu.
(function (root) {
  const { clamp, lerp, rng } = SIM, sm = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  const PM = new Uint8Array(512), GX = new Float32Array(256), GZ = new Float32Array(256);
  { const R = rng(7719), p = []; for (let i = 0; i < 256; i++) { p[i] = i; GX[i] = Math.cos(i / 256 * 6.28318); GZ[i] = Math.sin(i / 256 * 6.28318); } for (let i = 255; i > 0; i--) { const j = Math.floor(R() * (i + 1)), t = p[i]; p[i] = p[j]; p[j] = t; } for (let i = 0; i < 512; i++) PM[i] = p[i & 255]; }
  // szum gradientowy, wynik mniej więcej od -1 do 1; m to okres (maska), potrzebny do tekstury bez szwów
  const gn = (x, z, m) => { const a = Math.floor(x), b = Math.floor(z), u = x - a, v = z - b, A = a & m, B = b & m, A1 = (a + 1) & m, B1 = (b + 1) & m, s = u * u * u * (u * (u * 6 - 15) + 10), t = v * v * v * (v * (v * 6 - 15) + 10), g = (i, j, dx, dz) => { const h = PM[PM[i] + j]; return GX[h] * dx + GZ[h] * dz; }, p = g(A, B, u, v), q = g(A1, B, u - 1, v), r = g(A, B1, u, v - 1), w = g(A1, B1, u - 1, v - 1); return (p + s * (q - p) + t * (r + s * (w - r) - p - s * (q - p))) * 1.5; };
  const ridge = (x, z, oct, m, sharp) => { let f = 1, a = .5, w = 1, s = 0, n = 0; for (let i = 0; i < oct; i++) { let r = Math.max(0, 1 - Math.abs(gn(x * f + i * 17.3 * (m === 255 ? 1 : 0), z * f, m === 255 ? 255 : (m + 1) * f - 1))); r = Math.pow(r, sharp) * w; s += r * a; n += a; w = clamp(r * 1.7, 0, 1); f *= 2; a *= .5; } return s / n; };
  const fbm = (x, z, oct) => { let f = 1, a = .5, s = 0; for (let i = 0; i < oct; i++) { s += gn(x * f + i * 9.1, z * f, 255) * a; f *= 2.03; a *= .5; } return s; };

  // szczegół skały i śniegu: nachylenie w dwóch kanałach, wysokość w trzecim, plamki lasu w czwartym
  let TEX = null; const detail = n => {
    if (TEX) return TEX; const H = new Float32Array(n * n), D = new Uint8Array(n * n * 4), R = rng(311), P = 4;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) H[j * n + i] = ridge(i / n * P, j / n * P, 5, P - 1, 1.5);
    const F = new Float32Array(n * n).fill(0); for (let q = 0; q < n * n / 14; q++) { const x = Math.floor(R() * n), y = Math.floor(R() * n), r = 1 + Math.floor(R() * 2.4), b = .45 + R() * .55; for (let v = -r; v <= r; v++) for (let u = -r; u <= r; u++) { const e = 1 - Math.hypot(u, v) / (r + .6), k = ((y + v + n) % n) * n + (x + u + n) % n; if (e > 0) F[k] = Math.max(F[k], e * b); } }
    const g = n / 26; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i, dx = H[j * n + (i + 1) % n] - H[j * n + (i + n - 1) % n], dz = H[((j + 1) % n) * n + i] - H[((j + n - 1) % n) * n + i]; D[k * 4] = clamp(128 + dx * g * 127, 0, 255); D[k * 4 + 1] = clamp(128 + dz * g * 127, 0, 255); D[k * 4 + 2] = clamp(H[k] * 255, 0, 255); D[k * 4 + 3] = F[k] * 255; }
    TEX = new THREE.DataTexture(D, n, n, THREE.RGBAFormat); TEX.wrapS = TEX.wrapT = THREE.RepeatWrapping; TEX.magFilter = THREE.LinearFilter; TEX.minFilter = THREE.LinearMipmapLinearFilter; TEX.generateMipmaps = true; TEX.anisotropy = 8; TEX.needsUpdate = true; return TEX;
  };

  const VS = `attribute vec2 dane; varying vec3 vN, vP; varying vec2 vD;
    void main(){ vN = normal; vP = position; vD = dane; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
  const FS = `varying vec3 vN, vP; varying vec2 vD; uniform sampler2D T; uniform vec3 sun, sunC, sky, gnd, haze, top, hor, snowC, rockC, woodC, fogC; uniform float y0, tree, skala, mgla, mg, dal, moc; uniform vec2 fogR;
    void main(){
      vec3 N = normalize(vN); float alt = vP.y - y0, d = distance(vP, cameraPosition);
      vec4 a = texture2D(T, vP.xz / 610.), b = texture2D(T, vP.zx / 171. + .37), c = texture2D(T, vP.xz / 1900. + .11);
      vec2 g = (a.xy - .502) * 1.25 + (b.xy - .502) * .8; float st = 1. - N.y, rough = mix(.12, .95, smoothstep(.06, .34, st)) * mix(.28, 1., skala);
      vec3 n = normalize(N + vec3(-g.x, 0., -g.y) * rough);
      // śnieg leży na łagodnym, na stromym zostaje skała poprzecinana żlebami
      float s = 1. - n.y, zleb = (.62 - a.z) * .34 + (.6 - b.z) * .16, sn = 1. - smoothstep(-.10, .13, s - (.335 + zleb + (c.z - .5) * .12));
      sn = mix(1., sn, skala);
      float warstwa = .86 + .28 * texture2D(T, vec2(vP.y / 210. + c.z * .35, c.x * .4)).z; vec3 col = mix(rockC * warstwa * (.78 + .45 * b.z), snowC, sn * .97);
      // las: niżej, nie na ścianach, z polanami i pasami po lawinach
      float gr = tree * (.62 + .75 * c.z) + (a.z - .5) * tree * .7, las = (1. - smoothstep(gr * .8, gr * 1.08, alt)) * (1. - smoothstep(.2, .36, st)) * smoothstep(.0, .09, vD.y);
      float drz = texture2D(T, vP.xz / 520.).w, polana = smoothstep(.36, .47, b.z * .3 + c.x * .45 + texture2D(T, vP.zx / 1330. + .7).z * .42 - (1. - skala) * .02);
      las *= mix(polana, 1., skala * .55); float gest = smoothstep(.06, .30, drz * .6 + las * .55 - .24);
      vec3 lc = mix(woodC * .8, mix(woodC * 1.25, snowC, .09), mix(smoothstep(.08, .8, drz), .42, smoothstep(700., 2300., d) * .85)) * (.82 + .36 * a.z);
      col = mix(col, lc, las * gest * .96); n = normalize(mix(n, N, las * .6));
      float nl = dot(n, sun), dif = clamp(nl, 0., 1.) * vD.x; vec3 am = mix(gnd, sky, n.y * .5 + .5) * (.72 + .28 * smoothstep(.25, .75, a.z));
      col *= (sunC * dif + am) * .31831; col *= moc;
      float h = (1. - exp(-max(d - 450., 0.) / dal)) * mix(1., .55, smoothstep(0., 620., alt)); col = mix(col, haze, clamp(h, 0., .9));
      gl_FragColor = vec4(col, 1.);
      #include <tonemapping_fragment>
      if (mgla > 0.) { // we mgle i śnieżycy góra znika w niebie: ten sam wzór co kopuła nieba w tym miejscu ekranu
        vec3 u = normalize(vP - cameraPosition);
        vec3 kn = mix(mix(hor, top, pow(clamp(u.y * 1.6 + .02, 0., 1.), .55)), fogC, min(1., mg * 1.6)); gl_FragColor.rgb = mix(gl_FragColor.rgb, kn, smoothstep(fogR.x, fogR.y, d)); }
      #include <colorspace_fragment>
    }`;

  // o: { sc, L, seed, y0, low, fog: THREE.Fog, foggy }
  function build(o) {
    const { sc, L, y0 } = o, k = sc.mtn, rock = !!sc.rock, sx = (o.seed * 37.7) % 90, sz = (o.seed * 91.3) % 90, N = o.low ? 420 : 760, M = o.low ? 44 : 74, r0 = 760, r1 = 4050;
    const rr = [], peaks = (sc.szczyty || []).map(([az, H, w]) => { const a = az * Math.PI / 180, r = 2550 + (w % 5) * 80; return [Math.cos(a) * r, Math.sin(a) * r, H, Math.max(300, r * Math.tan(Math.min(w, 40) * Math.PI / 180) * .95)]; }); for (let j = 0; j <= M; j++) rr.push(r0 + (r1 - r0) * Math.pow(j / M, 1.35));
    const hgt = (x, z, r, sa) => {
      const op = sc.valley ? .30 + .70 * sm(.10, .75, Math.abs(sa)) : .72 + .28 * Math.abs(sa), near = sm(r0, 1250, r), up = sm(950, 3000, r), wx = fbm(x / 900 + sx, z / 900 + sz, 2) * .42, wz = fbm(x / 900 + sz + 31, z / 900 + sx, 2) * .42;
      if (!rock) { const a = fbm(x / 1150 + sx + wx * .5, z / 1150 + sz + wz * .5, 4), q = ridge(x / 900 + sx + wx, z / 900 + sz + wz, 4, 255, 1.1); return near * (26 + (60 + 720 * k) * (.25 + .75 * up) * clamp(.42 + a * .75 + (q - .5) * .95, .04, 2) * op); }
      const q = ridge(x / 1250 + sx + wx, z / 1250 + sz + wz, o.low ? 5 : 6, 255, 1.55), f = fbm(x / 1700 + sz, z / 1700 + sx, 2) + .5; let h = (60 + 800 * k * (.10 + .90 * up)) * (.16 + q * 1.05) * (.62 + .6 * f) * op;
      let pm = 0, ps = 0; for (const p of peaks) { const d = Math.hypot(x - p[0] + wx * 260, z - p[1] + wz * 260) / p[3]; if (d < 1.5) { const e = p[2] * Math.pow(1 - d / 1.5, 1.35); ps += e; pm = Math.max(pm, e); } } h += 480 * (pm + (ps - pm) * .22) * (.62 + q * .75);
      return near * h;
    };
    const W = M + 1, n = N * W, Y = new Float32Array(n), P = new Float32Array(n * 3), D = new Float32Array(n * 2), Q = new Float32Array(n * 3);
    for (let i = 0; i < N; i++) { const a = i / N * 6.283185, ca = Math.cos(a), sa = Math.sin(a); for (let j = 0; j < W; j++) { const r = rr[j], t = i * W + j, x = ca * r, z = sa * r; Y[t] = hgt(x, z, r, sa); P[t * 3] = x; P[t * 3 + 1] = y0 + Y[t]; P[t * 3 + 2] = z; } }
    const at = (x, z) => { const r = Math.hypot(x, z); if (r < r0 || r >= r1) return -1; let a = Math.atan2(z, x) / 6.283185 * N; if (a < 0) a += N; const u = Math.pow((r - r0) / (r1 - r0), 1 / 1.35) * M, i = Math.floor(a), j = Math.floor(u), f = a - i, g = u - j, A = (i % N) * W + j, B = ((i + 1) % N) * W + j; return lerp(lerp(Y[A], Y[A + 1], g), lerp(Y[B], Y[B + 1], g), f); };
    const sd = new THREE.Vector3(...L.dir); sd.y = Math.max(.3, sd.y * .72); sd.normalize(); const sh = Math.hypot(sd.x, sd.z), dx = sd.x / sh, dz = sd.z / sh, tg = sd.y / sh, ns = o.low ? 9 : 16;
    for (let i = 0; i < N; i++) { const l = ((i + N - 1) % N) * W, r = ((i + 1) % N) * W; for (let j = 0; j < W; j++) { const t = i * W + j, t3 = t * 3, j0 = Math.max(0, j - 1), j1 = Math.min(M, j + 1), A = (l + j) * 3, B = (r + j) * 3, C = (i * W + j0) * 3, E = (i * W + j1) * 3;
      const ax = P[B] - P[A], ay = P[B + 1] - P[A + 1], az = P[B + 2] - P[A + 2], bx = P[E] - P[C], by = P[E + 1] - P[C + 1], bz = P[E + 2] - P[C + 2]; let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; const q = (ny < 0 ? -1 : 1) / Math.hypot(nx, ny, nz); Q[t3] = nx * q; Q[t3 + 1] = ny * q; Q[t3 + 2] = nz * q;
      let lit = 1, s = 45; for (let e = 0; e < ns && lit > 0; e++) { const h = at(P[t3] + dx * s, P[t3 + 2] + dz * s); if (h >= 0) lit = Math.min(lit, 1 - clamp((h - Y[t] - s * tg) / (12 + s * .07) + .25, 0, 1)); s *= o.low ? 1.55 : 1.29; } D[t * 2] = lit; D[t * 2 + 1] = Y[t] / 100; } }
    const c = q => new THREE.Color(q), F = o.fog, day = !L.lamps, mt = new THREE.ShaderMaterial({ side: THREE.DoubleSide, fog: false, vertexShader: VS, fragmentShader: FS, uniforms: {
      T: { value: detail(o.low ? 256 : 512) }, sun: { value: sd }, sunC: { value: c(L.sun).multiplyScalar(L.si * (o.dim || 1) * 1.12) }, sky: { value: c(L.amb).multiplyScalar(L.ai * 1.2) }, gnd: { value: c(L.gnd).multiplyScalar(L.ai * 1.05) }, haze: { value: c(L.fog).lerp(c(L.hor), day ? .5 : .22) }, fogC: { value: c(L.fog) },
      snowC: { value: c('#f3f7ff') }, rockC: { value: c(rock ? '#80838a' : '#64726c') }, woodC: { value: c(rock ? '#3a5a44' : '#31503b') }, y0: { value: y0 }, tree: { value: rock ? 215 : 2000 }, skala: { value: rock ? 1 : 0 }, mgla: { value: o.foggy ? 1 : 0 }, mg: { value: o.mist || 0 }, top: { value: c(L.top) }, hor: { value: c(L.hor) }, dal: { value: (day ? 4300 : L.stars ? 4200 : 4600) * (rock ? 1 : 1.35) }, moc: { value: lerp(.30, 1, L.far) }, fogR: { value: new THREE.Vector2(F.near, F.far) } } });
    const G = new THREE.Group(), at1 = { position: new THREE.BufferAttribute(P, 3), normal: new THREE.BufferAttribute(Q, 3), dane: new THREE.BufferAttribute(D, 2) }, K = 10; // wycinki, żeby karta nie liczyła tego, co za plecami
    for (let e = 0; e < K; e++) { const I = [], b = new THREE.Box3(), v = new THREE.Vector3(); for (let i = Math.floor(e * N / K); i < Math.floor((e + 1) * N / K); i++) { const A = i * W, B = ((i + 1) % N) * W; for (let j = 0; j < W; j++) { b.expandByPoint(v.fromArray(P, (A + j) * 3)); b.expandByPoint(v.fromArray(P, (B + j) * 3)); if (j) I.push(A + j - 1, A + j, B + j, A + j - 1, B + j, B + j - 1); } } const g = new THREE.BufferGeometry(); for (const q in at1) g.setAttribute(q, at1[q]); g.setIndex(I); g.boundingBox = b; g.boundingSphere = b.getBoundingSphere(new THREE.Sphere()); G.add(new THREE.Mesh(g, mt)); }
    return G;
  }
  root.Gory = { build };
})(typeof window === 'undefined' ? globalThis : window);
