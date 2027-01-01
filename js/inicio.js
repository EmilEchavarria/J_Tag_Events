// ---------- Títulos que se turnan ----------
{
  const caja = $('#titulos'), ts = $$('.titulo', caja), zona = $('.portada'), bs = $$('.pasos button'); let i = 0, reloj = 0, resta = 5500, desde = 0;
  const ver = n => {
    if (n !== i) { ts.forEach(t => t.classList.remove('va')); ts[i].classList.replace('ve', 'va'); ts[i].setAttribute('aria-hidden', 'true'); i = n; ts[i].classList.add('ve'); ts[i].removeAttribute('aria-hidden'); bs.forEach((b, k) => k === i ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')); }
    resta = 5500; andar();
  };
  const andar = () => { clearTimeout(reloj); if (quieto) return; zona.classList.add('anda'); zona.classList.remove('pausa'); desde = Date.now(); reloj = setTimeout(() => ver((i + 1) % ts.length), resta); };
  const parar = () => { clearTimeout(reloj); resta = Math.max(600, resta - (Date.now() - desde)); zona.classList.add('pausa'); };
  bs.forEach((b, k) => b.onclick = () => ver(k));
  zona.addEventListener('pointerenter', e => e.pointerType === 'mouse' && parar()); zona.addEventListener('pointerleave', e => e.pointerType === 'mouse' && andar());
  document.addEventListener('visibilitychange', () => document.hidden ? parar() : andar()); andar();
}

// ---------- Escenario ----------
{
  const caja = $('#escenario'), cv = $('canvas', caja), az = (a, b) => a + Math.random() * (b - a), lim = (v, a, b) => Math.max(a, Math.min(b, v));
  const M = [214, 44, 150], T = [70, 205, 214], N = [255, 160, 62], L = [164, 224, 96], P = [122, 84, 255], B = [226, 232, 255];
  const escenas = [[T, M, P, N, P, M, T], [N, N, B, N, B, N, N], [P, T, P, T, P, T, P], [M, N, M, L, M, N, M], [B, P, B, M, B, P, B]];
  const papeles = [['#e0459f', '#7d1c55'], ['#7fd0d0', '#3a7474'], ['#ffb04a', '#9a5f17'], ['#c3e276', '#6a8034'], ['#a78bf0', '#513a8a'], ['#ffffff', '#9b98a8']];
  // Posiciones medidas sobre la foto (1200 × 743): lanzachispas reales, cabezas del piso y borde de la tarima
  const LANZA = [[323, 628, 672], [498, 627, 670], [675, 625, 668], [867, 621, 665]], PISO = [[487, 527], [642, 527]], JETS = [[262, 596], [410, 588], [585, 588], [770, 586], [920, 592]];
  const foto = { s: 1, x: 0, y: 0 }, enX = v => foto.x + v * foto.s, enY = v => foto.y + v * foto.s;
  let escena = 0, W = 1, H = 1, raton = null, chispas = [], humo = [], papel = [], chorro = { chispas: 0, co2: 0 }, destello = null, movil = false, k = 1, cal = (navigator.hardwareConcurrency || 8) <= 4 ? .6 : 1, lento = 16;
  const ang = Array(7).fill(0), vel = Array(7).fill(0);
  const lienzoNuevo = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, w | 0), height: Math.max(1, h | 0) });

  // ---- Texturas hechas una sola vez ----
  // Haz volumétrico: bordes suaves, núcleo intenso y caída con la distancia
  const guardados = new Map();
  const haz = c => {
    if (guardados.has(c)) return guardados.get(c);
    const w = 128, h = 384, cn = lienzoNuevo(w, h), x = cn.getContext('2d'), im = x.createImageData(w, h);
    for (let j = 0; j < h; j++) { const y = j / h, mitad = (.055 + .745 * y) * w / 2, cae = (1 - y) ** .8 * (.62 + .38 / (1 + y * 3)); for (let i = 0; i < w; i++) {
      const u = Math.abs(i + .5 - w / 2) / mitad, nucleo = Math.exp(-u * u * 20), borde = lim((1.25 - u) * 4, 0, 1), I = (Math.exp(-u * u * 2.6) * .62 + nucleo * .55) * 1.9 * cae * borde, b = nucleo * (1 - y) ** 3 * .75, q = (j * w + i) * 4;
      for (let z = 0; z < 3; z++) im.data[q + z] = c[z] + (255 - c[z]) * b; im.data[q + 3] = lim(I * 255, 0, 255); } }
    x.putImageData(im, 0, 0); guardados.set(c, cn); return cn;
  };
  const brillos = new Map();
  const brillo = c => {
    if (brillos.has(c)) return brillos.get(c);
    const cn = lienzoNuevo(128, 128), x = cn.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, `rgba(255,255,255,.95)`); g.addColorStop(.08, `rgba(${c},.75)`); g.addColorStop(.3, `rgba(${c},.2)`); g.addColorStop(.6, `rgba(${c},.05)`); g.addColorStop(1, `rgba(${c},0)`);
    x.fillStyle = g; x.fillRect(0, 0, 128, 128); brillos.set(c, cn); return cn;
  };
  const suave = new Map(); // mancha de luz sobre el piso
  const mancha = c => { if (suave.has(c)) return suave.get(c); const cn = lienzoNuevo(64, 64), x = cn.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, `rgba(${c},.8)`); g.addColorStop(.5, `rgba(${c},.28)`); g.addColorStop(1, `rgba(${c},0)`); x.fillStyle = g; x.fillRect(0, 0, 64, 64); suave.set(c, cn); return cn; };
  // Neblina repetible que da textura a los haces
  const neblina = (() => {
    const n = 192, cn = lienzoNuevo(n, n), x = cn.getContext('2d'), im = x.createImageData(n, n), v = new Float32Array(n * n); let amp = 1;
    for (const g of [3, 6, 12, 24]) { const r = Array.from({ length: g * g }, Math.random), s = t => t * t * (3 - 2 * t); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const fx = i / n * g, fy = j / n * g, a = fx | 0, b = fy | 0, u = s(fx - a), w = s(fy - b), a2 = (a + 1) % g, b2 = (b + 1) % g; v[j * n + i] += amp * ((r[b * g + a] * (1 - u) + r[b * g + a2] * u) * (1 - w) + (r[b2 * g + a] * (1 - u) + r[b2 * g + a2] * u) * w); } amp *= .5; }
    for (let i = 0; i < n * n; i++) im.data[i * 4 + 3] = lim((v[i] / 1.875 - .36) * 3.4, 0, 1) * 255; x.putImageData(im, 0, 0); return cn;
  })();
  // Nubes de CO₂ con volumen: bultos claros arriba, sombra abajo
  const nubes = [0, 1, 2].map(() => {
    const cn = lienzoNuevo(128, 128), x = cn.getContext('2d');
    for (let i = 0; i < 46; i++) { const a = az(0, 6.28), d = Math.sqrt(Math.random()) * 42, px = 64 + Math.cos(a) * d, py = 64 + Math.sin(a) * d, r = az(7, 21), l = lim(246 - (py - 36) * 1.5 + az(-22, 14), 120, 250) | 0, g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, `rgba(${l},${l + 2},${Math.min(255, l + 9)},.3)`); g.addColorStop(1, `rgba(${l},${l + 2},${Math.min(255, l + 9)},0)`); x.fillStyle = g; x.fillRect(0, 0, 128, 128); } return cn;
  });

  // ---- Estructura de aluminio, dibujada al medir ----
  const sombra = lienzoNuevo(1, 64); { const x = sombra.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 64); g.addColorStop(0, 'rgba(6,4,12,.6)'); g.addColorStop(1, 'rgba(6,4,12,0)'); x.fillStyle = g; x.fillRect(0, 0, 1, 64); }
  let patron = null, truss = null, capa = null, cc = null, E = .5;
  const armar = () => {
    const d = Math.min(devicePixelRatio || 1, 1.5), alto = 62 * k; truss = lienzoNuevo(W * d, alto * d); const x = truss.getContext('2d'); x.scale(d, d);
    const tubo = (x1, y1, x2, y2, g, luz = 1) => { const nx = -(y2 - y1), ny = x2 - x1, n = Math.hypot(nx, ny), ux = nx / n * (ny < 0 ? -1 : 1), uy = ny / n * (ny < 0 ? -1 : 1); for (const [f, des, col] of [[1, 0, '#1c1a22'], [.8, -.05, `rgb(${[92, 92, 104].map(v => v * luz | 0)})`], [.46, -.14, `rgb(${[158, 159, 172].map(v => v * luz | 0)})`], [.16, -.2, `rgb(${[232, 234, 244].map(v => v * luz | 0)})`]]) { x.strokeStyle = col; x.lineWidth = g * f; x.beginPath(); x.moveTo(x1 + ux * g * des, y1 + uy * g * des); x.lineTo(x2 + ux * g * des, y2 + uy * g * des); x.stroke(); } };
    const a = 9 * k, b = 40 * k, mod = 46 * k, g = 7 * k, n = Math.ceil(W / mod / 2) * 2, m = W / n;
    tubo(-5, 20 * k, W + 5, 20 * k, 4.5 * k, .5); for (let i = 0; i < n; i++) tubo(i * m, i % 2 ? 20 * k : b, (i + 1) * m, i % 2 ? b : 20 * k, 3 * k, .42);
    for (let i = 0; i < n; i++) tubo(i * m, i % 2 ? a : b, (i + 1) * m, i % 2 ? b : a, 4.2 * k, .82);
    tubo(-5, a, W + 5, a, g); tubo(-5, b, W + 5, b, g);
    for (let i = 0; i <= n; i += 8) { const px = i * m; x.fillStyle = '#3a3842'; x.fillRect(px - 5 * k, a - 5 * k, 10 * k, 10 * k); x.fillRect(px - 5 * k, b - 5 * k, 10 * k, 10 * k); x.fillStyle = '#aeb0bd'; x.fillRect(px - 5 * k, a - 3 * k, 10 * k, 2 * k); x.fillRect(px - 5 * k, b - 3 * k, 10 * k, 2 * k); }
    capa = lienzoNuevo(W * E, H * E); cc = capa.getContext('2d');
  };
  // Cabeza móvil en dos piezas prehechas: soporte fijo y cuerpo que gira
  const pieza = f => { const d = 3, cn = lienzoNuevo(48 * d, 64 * d), c = cn.getContext('2d'); c.scale(d, d); c.translate(24, 36); f(c); return cn; };
  const metal = (c, m, ps) => { const g = c.createLinearGradient(-m, 0, m, 0); ps.forEach(([o, x]) => g.addColorStop(o, x)); return g; };
  const soporte = pieza(c => {
    c.fillStyle = '#0c0b10'; c.fillRect(-11, -32, 5, 12); c.fillRect(6, -32, 5, 12); // ganchos
    c.fillStyle = metal(c, 19, [[0, '#0d0c11'], [.3, '#45424e'], [.6, '#2a2832'], [1, '#0b0a0e']]); c.beginPath(); c.roundRect(-19, -24, 38, 11, 3); c.fill();
    c.beginPath(); c.moveTo(-19, -14); c.lineTo(-13, -14); c.lineTo(-14, 6); c.lineTo(-19, 6); c.closePath(); c.moveTo(19, -14); c.lineTo(13, -14); c.lineTo(14, 6); c.lineTo(19, 6); c.fill();
    c.fillStyle = '#7d7a88'; c.fillRect(-18, -23, 36, 1);
  });
  const cuerpo = pieza(c => {
    c.fillStyle = metal(c, 14, [[0, '#0e0d12'], [.28, '#56535f'], [.5, '#302d38'], [1, '#09080c']]); c.beginPath(); c.moveTo(-9, -17); c.quadraticCurveTo(0, -22, 9, -17); c.lineTo(13, 4); c.lineTo(12, 18); c.lineTo(-12, 18); c.lineTo(-13, 4); c.closePath(); c.fill();
    c.strokeStyle = '#08070a'; c.lineWidth = 1; c.beginPath(); for (let i = -11; i < 0; i += 3) { c.moveTo(-7, i); c.lineTo(7, i); } c.stroke(); c.fillStyle = '#16141b'; c.fillRect(-13, 14, 26, 5);
  });
  const cabeza = (c, x, y, a, col, br) => {
    c.save(); c.translate(x, y); c.scale(k, k); c.drawImage(soporte, -24, -36, 48, 64); c.rotate(-a); c.drawImage(cuerpo, -24, -36, 48, 64);
    c.fillStyle = `rgb(${col})`; c.beginPath(); c.ellipse(0, 19, 11, 3.6, 0, 0, 7); c.fill(); c.fillStyle = `rgba(255,255,255,${.65 + .3 * br})`; c.beginPath(); c.ellipse(0, 19, 7.5, 2.3, 0, 0, 7); c.fill(); c.restore();
  };

  // ---- Música: audio/fiesta.mp3, pista original creada con js/musica.js ----
  const NEGRA = 60 / 122, COMPAS = NEGRA * 4;
  const musica = {
    ctx: null, buf: null, suena: false, t0: 0, turno: 0, reloj: 0, parar: null,
    pulso() { if (!this.suena || !this.t0) return null; const f = (this.ctx.currentTime - this.t0) / NEGRA; return f < 0 ? 0 : Math.exp(-(f % 1) * 3.4); },
    marcar(si) { this.suena = si; $('#musica').setAttribute('aria-pressed', si); },
    // Devuelve false si el navegador todavía no permite sonido (exige un toque o una tecla)
    async tocar(gesto) {
      if (this.suena) return true;
      const yo = ++this.turno, c = this.ctx ||= new AudioContext(); c.onstatechange = () => { if (c.state === 'running') show.alAbrirAudio(); }; c.resume().catch(() => {});
      // Tras un toque, abrir el audio puede tardar cerca de un segundo
      for (let i = 0; i < (gesto ? 130 : 12) && yo === this.turno && c.state !== 'running'; i++) await new Promise(ok => setTimeout(ok, 30));
      if (yo !== this.turno) return true;
      if (c.state !== 'running') return false;
      this.marcar(true);
      if (!this.buf) try { this.buf = await c.decodeAudioData(await (await fetch('audio/fiesta.mp3')).arrayBuffer()); } catch { /* abierto como archivo local: se sintetiza en vivo */ }
      if (yo !== this.turno) return true;
      const g = c.createGain(), t0 = c.currentTime + .08, tope = this.buf ? .7 : 1.3; let vivo = null, s = null, ultimo = -1;
      g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(tope, t0 + .7); g.connect(c.destination);
      if (this.buf) { s = c.createBufferSource(); s.buffer = this.buf; s.loop = true; s.loopStart = COMPAS; s.loopEnd = COMPAS * 33; s.connect(g); s.start(t0); }
      else { vivo = crearMusica(c, g); vivo.empezar(t0); vivo.programar(t0 + .3); }
      this.t0 = t0;
      this.reloj = setInterval(() => {
        vivo?.programar(c.currentTime + .3); const n = Math.floor((c.currentTime - t0) / COMPAS); if (n === ultimo || n < 1) return; ultimo = n;
        if (n % 2 === 0) fx.luces();
        if (n % 32 === 20) { fx.confeti(); fx.chispas(); fx.co2(); } else if (n % 8 === 4) fx.chispas(); else if (n % 8 === 0) fx.co2(); else if (n % 16 === 10) fx.confeti();
      }, 50);
      this.parar = () => { g.gain.cancelScheduledValues(c.currentTime); g.gain.setTargetAtTime(0, c.currentTime, .09); setTimeout(() => { s?.stop(); g.disconnect(); if (!this.suena) c.suspend(); }, 450); };
      return true;
    },
    callar() { this.turno++; clearInterval(this.reloj); this.marcar(false); this.t0 = 0; this.parar?.(); this.parar = null; }
  };

  const colorChispa = ['255,255,246', '255,236,178', '255,196,104', '255,142,58'];
  const pedir = lienzo(cv, (c, w, h, dt, t) => {
    const nF = movil ? 5 : 7, yF = 64 * k, fs = foto.s, metro = Math.min(128 * fs, h * .27), largo = Math.max(h * 1.15, 620), pulso = musica.pulso(), br = pulso === null ? .85 : .6 + .5 * pulso;
    // Si el equipo va justo, baja la cantidad de partículas; si sobra, la recupera
    lento += (dt * 1000 - lento) * .05; cal = lim(cal + (lento > 23 ? -1.2 : lento < 18.5 ? .1 : 0) * dt, .25, 1);
    const nivel = cal < .45 ? .25 : cal < .7 ? .36 : cal > .9 ? .5 : E; if (nivel !== E) { E = nivel; capa = lienzoNuevo(W * E, H * E); cc = capa.getContext('2d'); }
    // Movimiento con inercia, como un motor real
    for (let i = 0; i < nF; i++) {
      const x = w * (i + .5) / nF, c0 = (i - (nF - 1) / 2) / nF, fig = Math.floor(t / 7) % 3;
      const meta = raton ? Math.atan2(raton.x + (w < 960 ? c0 * w * .3 : 0) - x, Math.max(raton.y - yF, 50)) : fig === 0 ? Math.sin(t * .7 + i * .8) * .42 : fig === 1 ? -c0 * 1.1 + Math.sin(t * .9) * .2 : c0 * .9 + Math.sin(t * .8 + (i % 2) * 3.14) * .24;
      if (quieto) ang[i] = lim(meta, -1.05, 1.05); else { vel[i] += ((lim(meta, -1.05, 1.05) - ang[i]) * 34 - vel[i] * 10.5) * dt; ang[i] += vel[i] * dt; }
    }
    // En pantallas pequeñas, cuanto más se juntan los haces menos brilla cada uno, para que no se quemen a blanco
    let suave = 1;
    if (w < 960) for (const q of [.35, .55, .75, .95]) { let m = 0, m2 = 0; for (let i = 0; i < nF; i++) { const x = (i + .5) / nF + Math.tan(ang[i]) * (h * q - yF) / w; m += x / nF; m2 += x * x / nF; } suave = Math.min(suave, lim(Math.sqrt(Math.max(0, m2 - m * m)) / .25, .6, 1)); }
    c.drawImage(sombra, 0, 0, w, h * .4);

    // CO₂
    if (chorro.co2 > 0) { chorro.co2 -= dt; for (const [jx, jy] of JETS) for (let q = Math.floor(70 * cal * dt + Math.random()); q > 0; q--) humo.push({ x: enX(jx) + az(-4, 4), y: enY(jy), vx: az(-.045, .045) * h, vy: -az(1.15, 1.75) * h, e: 0, v: az(1, 2.3), s: az(.7, 1.25), r: az(0, 6), vr: az(-.9, .9), n: nubes[Math.random() * 3 | 0] }); }
    if (humo.length) {
      cc.setTransform(1, 0, 0, 1, 0, 0); cc.globalCompositeOperation = 'source-over'; cc.clearRect(0, 0, capa.width, capa.height);
      humo = humo.filter(p => (p.e += dt) < p.v);
      for (const p of humo) { p.vy *= Math.exp(-2.5 * dt); p.vx *= Math.exp(-.6 * dt); p.vy -= 9 * dt; p.x += (p.vx + Math.sin(t * .8 + p.y * .012) * 14) * dt; p.y += p.vy * dt; p.r += p.vr * dt; const f = p.e / p.v, s = (.035 + .29 * (1 - Math.exp(-p.e * 2.1))) * h * p.s; cc.globalAlpha = Math.min(1, p.e * 16) * (1 - f) ** 1.6 * .58; cc.setTransform(E * Math.cos(p.r), E * Math.sin(p.r), -E * Math.sin(p.r), E * Math.cos(p.r), p.x * E, p.y * E); cc.drawImage(p.n, -s / 2, -s / 2, s, s); }
      cc.globalAlpha = 1; c.drawImage(capa, 0, 0, w, h);
    }

    // Haces a media resolución, con neblina en movimiento
    cc.setTransform(E, 0, 0, E, 0, 0); cc.globalCompositeOperation = 'source-over'; cc.clearRect(0, 0, w, h); cc.globalCompositeOperation = 'lighter';
    for (let i = 0; i < nF; i++) { const x = w * (i + .5) / nF, a = ang[i], ox = x + Math.sin(a) * 19 * k, oy = yF + Math.cos(a) * 19 * k, an = largo * (movil ? .27 : .33); cc.save(); cc.translate(ox, oy); cc.rotate(-a); cc.globalAlpha = lim(br * (movil ? .8 : 1.1), 0, 1) * suave; cc.drawImage(haz(escenas[escena][i]), -an / 2, 0, an, largo); cc.restore(); }
    // Cabezas móviles reales que están en el piso de la tarima, apuntando hacia arriba
    for (const [i, [px, py]] of PISO.entries()) { const a = Math.PI + Math.sin(t * .6 + i * 2.4) * .5 * (i ? 1 : -1), an = largo * .24; cc.save(); cc.translate(enX(px), enY(py)); cc.rotate(a); cc.globalAlpha = .75 * br; cc.drawImage(haz(escenas[escena][i ? 4 : 2]), -an / 2, 0, an, largo * .8); cc.restore(); }
    cc.globalAlpha = .8; cc.globalCompositeOperation = 'destination-out';
    for (const [e, vx, vy] of cal > .6 ? [[3.4, 16, -5], [1.9, -24, 7]] : [[3.4, 16, -5]]) { patron ||= cc.createPattern(neblina, 'repeat'); cc.save(); cc.globalAlpha = e > 2 ? .34 : .16; cc.translate(t * vx, t * vy); cc.scale(e, e); cc.fillStyle = patron; cc.fillRect(-t * vx / e, -t * vy / e, w / e, h / e); cc.restore(); }
    cc.globalAlpha = 1; c.globalCompositeOperation = 'lighter'; c.drawImage(capa, 0, 0, w, h); if (cal > .6) { c.globalAlpha = .45 * suave; c.drawImage(capa, 0, 0, w, h); c.globalAlpha = 1; }
    // Luz que cae sobre el piso
    for (let i = 0; i < nF; i++) { const x = w * (i + .5) / nF + Math.tan(ang[i]) * (enY(706) - yF), a = 250 * fs / Math.cos(ang[i]); c.globalAlpha = .5 * br * suave * lim(1.3 - Math.abs(ang[i]), .2, 1); c.drawImage(mancha(escenas[escena][i]), x - a / 2, enY(706) - a * .1, a, a * .2); }
    c.globalAlpha = 1;

    // Chispas frías
    if (chorro.chispas > 0) {
      chorro.chispas -= dt; const fuerza = Math.min(1, chorro.chispas * 2.2), luz = fuerza * az(.88, 1);
      for (const [px, py, base] of LANZA) {
        const x = enX(px), y = enY(py), piso = enY(base), alto = metro * 2.35;
        for (let q = Math.floor((movil ? 320 : 620) * cal * dt + Math.random()); q > 0; q--) { const g = (Math.random() + Math.random() + Math.random()) / 1.5 - 1, v = Math.sqrt(2 * 1.9 * alto * alto * az(.3, 1.05)) * (.55 + .45 * fuerza); chispas.push({ x: x + g * 2.5 * fs, y, vx: g * .26 * alto, vy: -v, g: alto * 1.9, v: az(.55, 1.35), e: 0, piso: piso + az(-7, 12) * fs }); }
        // Luz cálida sobre la máquina, las plantas y el reflejo en la madera
        const s = alto * 1.25; if (cal > .45) { c.globalAlpha = .55 * luz; c.drawImage(mancha(N), x - s / 2, y - s * .62, s, s); } c.globalAlpha = .75 * luz; c.drawImage(mancha(N), x - 75 * fs, piso - 9 * fs, 150 * fs, 34 * fs); c.globalAlpha = .4 * luz; c.drawImage(mancha(N), x - 13 * fs, piso - 6 * fs, 26 * fs, 92 * fs);
        c.globalAlpha = luz; c.drawImage(brillo(N), x - 34 * fs, y - 36 * fs, 68 * fs, 68 * fs);
      } c.globalAlpha = 1;
    }
    if (destello) { destello.e += dt; const f = 1 - destello.e / .5; if (f <= 0) destello = null; else { const s = h * .6; c.globalAlpha = f * .8; c.drawImage(brillo(N), destello.x - s / 2, destello.y - s / 2, s, s); c.globalAlpha = 1; } }
    if (chispas.length > 4600) chispas.splice(0, chispas.length - 4600);
    chispas = chispas.filter(p => (p.e += dt) < p.v);
    const trazos = colorChispa.map(() => new Path2D()), fr = Math.exp(-.75 * dt);
    for (const p of chispas) {
      p.vx *= fr; p.vy = p.vy * fr + (p.g || h * 1.3) * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.piso && p.y > p.piso && p.vy > 0) { if (p.toco) { p.e = p.v; continue; } p.toco = true; p.y = p.piso; p.vy *= -.22; p.vx = p.vx * .8 + az(-30, 30); p.v = Math.min(p.v, p.e + .22); } // un solo rebote y se apaga
      const q = trazos[Math.min(3, p.e / p.v * 4 | 0)]; q.moveTo(p.x, p.y); q.lineTo(p.x - p.vx * .016, p.y - p.vy * .016 - .6);
    }
    c.lineCap = 'round'; trazos.forEach((q, i) => { c.strokeStyle = `rgba(${colorChispa[i]},${[.95, .9, .75, .45][i]})`; c.lineWidth = [1.7, 1.4, 1.15, .9][i]; c.stroke(q); });

    // Estructura y cabezas móviles
    c.globalCompositeOperation = 'source-over';
    c.drawImage(truss, 0, 0, w, 62 * k);
    for (let i = 0; i < nF; i++) cabeza(c, w * (i + .5) / nF, yF, ang[i], escenas[escena][i], br);
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < nF; i++) { const a = ang[i], s = (92 + 40 * br) * k, x = w * (i + .5) / nF + Math.sin(a) * 20 * k, y = yF + Math.cos(a) * 20 * k; c.globalAlpha = .8 * br; c.drawImage(brillo(escenas[escena][i]), x - s / 2, y - s / 2, s, s); }
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';

    // Confeti con profundidad, giro y sombra; se posa en el piso
    papel = papel.filter(p => (p.e += dt) < p.v);
    for (const p of papel) {
      if (!p.quieto) { p.vx *= Math.exp(-1.5 * dt); p.vy += ((95 + 60 * p.z) - p.vy) * 2 * dt; p.x += (p.vx + Math.sin(p.e * p.w + p.f) * 46 * p.z) * dt; p.y += (p.vy + Math.cos(p.e * p.w * 2 + p.f) * 24) * dt; p.g += p.vg * dt; p.r += p.vr * dt; if (p.y > p.piso && p.vy > 0) { p.quieto = true; p.g = 1.2; p.v = p.e + az(1, 2.5); } }
      const s = Math.cos(p.g), a = 4.3 * p.z * k; c.save(); c.translate(p.x, p.y); c.rotate(p.r); c.scale(1, s || .01); c.globalAlpha = Math.min(1, (p.v - p.e) * 2); c.fillStyle = p.c[s > 0 ? 0 : 1]; c.fillRect(-a, -a * .62, a * 2, a * 1.24); if (Math.abs(s) > .93) { c.fillStyle = 'rgba(255,255,255,.4)'; c.fillRect(-a, -a * .62, a * 2, a * 1.24); } c.restore();
    }
  }, (w, h) => { W = w; H = h; movil = w < 640; foto.s = Math.max(w / 1200, h / 743); foto.x = (w - 1200 * foto.s) * .5; foto.y = (h - 743 * foto.s) * .96; k = movil ? .72 : w < 1000 ? .85 : w > 2200 ? 1.3 : 1; if (w && h) armar(); }, () => chispas.length || humo.length || papel.length || chorro.chispas > 0 || chorro.co2 > 0 || destello);

  const fx = {
    luces() { escena = (escena + 1) % escenas.length; },
    chispas() { chorro.chispas = 2.8; },
    co2() { chorro.co2 = 1.1; },
    confeti() { if (papel.length > 500) return; for (let i = 0; i < (movil ? 120 : 250); i++) { const d = i % 2, z = az(.55, 1.7); papel.push({ x: d ? W + 6 : -6, y: H * .62, vx: (d ? -1 : 1) * az(.15, 1.45) * W * .95, vy: -az(.7, 2.3) * H, v: 12, e: 0, f: az(0, 6), w: az(1.6, 3.6), g: az(0, 6), vg: az(4, 11), r: az(0, 6), vr: az(-3, 3), z, piso: enY(668 + 40 * z), c: papeles[i % 6] }); } },
    todo() { fx.luces(); fx.chispas(); luego(fx.co2, 900); luego(() => { fx.luces(); fx.confeti(); }, 1700); luego(fx.chispas, 2800); }
  };
  let pendientes = [];
  const luego = (f, ms) => pendientes.push(setTimeout(() => { f(); pedir(); }, ms));

  // ---- Show automático: empieza al ver el escenario y se detiene al pasarlo ----
  const bTodo = $('[data-fx=todo]', caja), bSonido = $('#activar-sonido');
  let cargada = document.readyState === 'complete'; // el show espera a que la página termine de cargar, así abre más rápido
  if (!cargada) addEventListener('load', () => setTimeout(() => { cargada = true; show.revisar(); }, 150));
  const show = {
    activo: false, aLaVista: false, apagado: quieto, silencio: false, ciclo: 0, paso: 0,
    empezar() {
      if (this.activo) return; this.activo = true; bTodo.textContent = 'Detener show'; caja.classList.add('en-show');
      fx.todo(); pedir();
      // Sin música, los efectos se turnan solos; con música los marca el ritmo
      this.ciclo = setInterval(() => { if (musica.t0) return; fx.luces(); [fx.chispas, fx.co2, fx.chispas, fx.confeti][this.paso++ % 4](); pedir(); }, 4200);
      this.conSonido();
    },
    alAbrirAudio() { if (this.activo && !musica.suena) this.conSonido(); },
    async conSonido(gesto) { if (this.silencio) return; const ok = await musica.tocar(gesto); bSonido.hidden = ok || !this.activo; caja.classList.toggle('sin-sonido', !bSonido.hidden); },
    detener() {
      this.activo = false; clearInterval(this.ciclo); pendientes.forEach(clearTimeout); pendientes = []; chorro.chispas = chorro.co2 = 0;
      caja.classList.remove('en-show', 'sin-sonido'); bSonido.hidden = true; bTodo.textContent = 'Show completo'; musica.callar();
    },
    revisar() { const ver = this.aLaVista && !document.hidden && cargada; if (ver && !this.apagado) this.empezar(); else if (!ver && (this.activo || musica.suena)) this.detener(); }
  };
  $$('[data-fx]', caja).forEach(b => b.onclick = () => {
    if (b !== bTodo) fx[b.dataset.fx]();
    else if (show.activo) { show.apagado = true; show.detener(); }
    else { show.apagado = show.silencio = false; show.empezar(); }
    pedir();
  });
  $('#musica').onclick = () => {
    if (musica.suena) { show.silencio = true; musica.callar(); } else { show.silencio = false; show.conSonido(true); }
  };
  // Empieza con la mitad a la vista y se apaga cuando queda menos de un cuarto
  new IntersectionObserver(([e]) => { const v = e.intersectionRatio; if (v >= .5) show.aLaVista = true; else if (v < .25) show.aLaVista = false; show.revisar(); }, { threshold: [0, .25, .5, .75] }).observe($('.escena', caja));
  document.addEventListener('visibilitychange', () => show.revisar());
  // El primer toque o tecla en cualquier parte de la página enciende la música
  const primero = e => { if (!show.activo || musica.suena || show.silencio || e.target.closest?.('.consola')) return; show.conSonido(true); };
  for (const ev of ['click', 'keydown']) document.addEventListener(ev, primero, true);

  caja.addEventListener('click', e => {
    if (e.target.closest('.consola')) return;
    caja.classList.add('tocado'); const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; destello = { x, y, e: 0 };
    for (let i = 0; i < 260; i++) { const a = az(0, 6.283), v = Math.sqrt(Math.random()) * .85 * H; chispas.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - H * .2, v: az(.4, 1.25), e: 0 }); } pedir();
  });
  caja.addEventListener('pointermove', e => { const r = cv.getBoundingClientRect(); raton = e.target.closest('.consola') ? null : { x: e.clientX - r.left, y: e.clientY - r.top }; });
  caja.addEventListener('pointerleave', () => raton = null);
}

// ---------- Cifras ----------
if (!quieto) {
  const o = new IntersectionObserver(es => es.forEach(({ isIntersecting, target: e }) => {
    if (!isIntersecting) return; o.unobserve(e);
    const n = +e.dataset.num, t0 = performance.now();
    (function paso(t) { const p = Math.min(Math.max(t - t0, 0) / 1400, 1); e.textContent = '+' + Math.round(n * (1 - (1 - p) ** 4)); if (p < 1) requestAnimationFrame(paso); })(t0);
  }), { threshold: .6 });
  $$('[data-num]').forEach(e => o.observe(e));
}

// ---------- Servicios: franjas que se encienden ----------
{
  const caja = $('#franjas'), fs = $$('.franja', caja), ancha = matchMedia('(min-width:961px)');
  let n = 0, tocada = quieto, visible = false;
  // El contenido conserva su ancho mientras la franja se abre, y el título se apoya justo encima
  const medir = () => {
    const w = caja.clientWidth, s = parseFloat(getComputedStyle(caja).getPropertyValue('--s')), h = caja.clientHeight;
    if (ancha.matches) { caja.style.setProperty('--ab', (w + 5 * (s - 8)) * 4.2 / 9.2 + 'px'); caja.style.setProperty('--g', Math.atan2(s, h) + 'rad'); }
    fs.forEach(f => { const d = $('.dentro', f); f.style.setProperty('--sube', d.offsetHeight + parseFloat(getComputedStyle(d).bottom) + 12 + 'px'); });
  };
  const abrir = i => { n = i; fs.forEach((f, j) => { f.classList.toggle('on', j === i); $('button', f).setAttribute('aria-expanded', j === i); }); };
  fs.forEach((f, i) => {
    const ps = PRODUCTOS.filter(p => p.cat === f.dataset.cat), resto = ps.length - 3;
    $('.piezas', f).innerHTML = ps.slice(0, 3).map(p => `<a href="catalogo.html#${p.id}" aria-label="${esc(p.nombre)}" title="${esc(p.nombre)}"><img loading="lazy" src="img/mini/${p.fotos[0]}.webp" alt=""></a>`).join('') + (resto > 0 ? `<a class="otros" href="catalogo.html#${f.dataset.cat}" aria-label="Ver ${resto} más">+${resto}</a>` : '');
    $('button', f).onclick = () => { tocada = true; abrir(i); };
    let espera; // una pausa breve evita que se abran todas al cruzar el cursor
    f.addEventListener('pointerenter', e => { if (e.pointerType !== 'mouse' || !ancha.matches) return; tocada = true; espera = setTimeout(abrir, 130, i); });
    f.addEventListener('pointerleave', () => clearTimeout(espera));
  });
  caja.addEventListener('focusin', () => tocada = true);
  const ro = new ResizeObserver(medir); ro.observe(caja); $$('.dentro', caja).forEach(d => ro.observe(d));
  // En pantallas anchas se van encendiendo solas hasta que la persona interviene
  new IntersectionObserver(([e]) => visible = e.isIntersecting, { threshold: .5 }).observe(caja);
  setInterval(() => { if (visible && !tocada && ancha.matches && !document.hidden) abrir((n + 1) % fs.length); }, 4500);
}

// ---------- Simulador de ambiente ----------
{
  const s = $('#salon'), tonos = $$('.tonos button'), propio = $('#propio'), tono = $('#tono'), pureza = $('#pureza'), g = $('#guirnalda'), mov = $('#moviles'); let nombre = 'Fiesta';
  const pintarLuz = (a, b, n) => { s.style.setProperty('--l1', a); s.style.setProperty('--l2', b); salon.pintar(a, b); nombre = n; tonos.forEach(t => t.setAttribute('aria-pressed', t.textContent === n)); };
  // Los ambientes de baile llevan cabezas móviles; los formales, no
  tonos.forEach(t => t.onclick = () => { propio.classList.remove('on'); pintarLuz(t.dataset.a, t.dataset.b, t.textContent); mov.checked = ['Fiesta', 'Noche azul', 'Tropical'].includes(nombre); salon.moviles(mov.checked); });
  const NOMBRES = [[14, 'Rojo'], [42, 'Naranja'], [68, 'Amarillo'], [95, 'Lima'], [150, 'Verde'], [185, 'Turquesa'], [210, 'Celeste'], [250, 'Azul'], [285, 'Violeta'], [315, 'Fucsia'], [345, 'Rosado'], [360, 'Rojo']];
  const mezclar = aplicar => {
    const h = +tono.value, p = pureza.value / 100, canal = n => { const k = (n + h / 60) % 6; return 1 - Math.max(0, Math.min(k, 4 - k, 1)); };
    const hex = q => '#' + [5, 3, 1].map(n => Math.round(255 * (1 - q + q * canal(n))).toString(16).padStart(2, '0')).join('');
    const base = NOMBRES.find(([m]) => h < m)[1], n = p < .12 ? 'Blanco' : p < .5 ? base + ' suave' : base;
    propio.style.setProperty('--c', hex(p)); propio.style.setProperty('--puro', hex(1)); $('#nombre-color').textContent = n; tono.setAttribute('aria-valuetext', base); pureza.setAttribute('aria-valuetext', pureza.value + ' %');
    if (aplicar) { pintarLuz(hex(p), hex(p), `${n} (${hex(p)})`); propio.classList.add('on'); }
  };
  tono.oninput = pureza.oninput = () => mezclar(true); mezclar();
  g.onchange = () => salon.calida(g.checked);
  mov.onchange = () => salon.moviles(mov.checked);
  $('#comparar').oninput = e => s.style.setProperty('--x', e.target.value + '%');
  $('#pedir-ambiente').onclick = () => porWhatsApp(`Hola, J Tag Events. Quiero cotizar iluminación ambiental para mi evento.\nAmbiente: ${nombre}${g.checked ? '\nCon luces Toscana vintage' : ''}${mov.checked ? '\nCon cabezas móviles y neblina' : ''}`);
}

// ---------- Sonido según invitados ----------
{
  const rango = $('#invitados'), num = $('#num'), caja = $('#paquete'), paquetes = PRODUCTOS.filter(p => p.max);
  const torres = [1, 2, 2, 2, 4, 6]; // altavoces por lado
  let puntos = [], n = 0, mostrados = 0, actual = -1, cx = 0, oy = 46, zoom = 1;
  const pedir = lienzo($('#publico'), (c, W, H, dt, t) => {
    mostrados += (n - mostrados) * (quieto ? 1 : Math.min(1, dt * 7)); if (Math.abs(n - mostrados) < 1) mostrados = n;
    const total = Math.round(mostrados), ultimo = puntos[Math.max(0, total - 1)]?.r || 60, esp = 150, fase = quieto ? 75 : (t * 130) % esp;
    // La cámara se aleja a medida que crece el público
    const torre = torres[actual], medio = 34 + 50 * Math.min(1, Math.sqrt(total / 220)), ancho = Math.max(medio + 18 + torre * 13, Math.min(ultimo + 12, W / 2)), lejos = ultimo;
    const meta = Math.max(1, Math.min(3.4, (W / 2 - 4) / ancho, (H - 10) / (oy - 20 + lejos + 10)));
    zoom += (meta - zoom) * (quieto ? 1 : Math.min(1, dt * 5));
    c.save(); c.translate(cx, Math.max(0, (H - (oy - 20 + lejos + 12) * zoom) / 2)); c.scale(zoom, zoom); c.translate(-cx, 0); // la escena completa llena el cuadro
    c.fillStyle = '#4a3480'; c.beginPath(); c.roundRect(cx - medio, 10, medio * 2, 26, 8); c.fill();
    c.fillStyle = '#6bb5b5'; for (let i = 0; i < torre; i++) for (const s of [-1, 1]) c.fillRect(cx + s * (medio + 14 + i * 13) - 5, 12, 10, 22);
    c.lineWidth = 2;
    for (let r = fase + 20; r < lejos + 30; r += esp) { c.strokeStyle = `rgba(107,181,181,${.5 * (1 - r / (lejos + 60))})`; c.beginPath(); c.arc(cx, oy - 20, r, .3, Math.PI - .3); c.stroke(); }
    for (let i = 0; i < total; i++) {
      const p = puntos[i]; if (!p) break;
      const R = p.r, px = cx + Math.cos(p.a) * R, py = oy - 20 + Math.sin(p.a) * R, d = ((R - fase - 20) % esp + esp) % esp, on = Math.max(0, 1 - Math.min(d, esp - d) / 24), k = on * 4;
      c.fillStyle = p.c; c.globalAlpha = .6 + .4 * on; c.beginPath(); c.arc(px + Math.cos(p.a) * k, py + Math.sin(p.a) * k, Math.min(p.t, 5.5) * (1 + on * .35), 0, 7); c.fill();
    }
    c.globalAlpha = 1; c.restore();
  }, (W, H) => {
    cx = W / 2; const cols = ['#ffffff', '#e9c6dd', '#d6c9f0', '#f4c98d', '#c063a0'];
    for (let g = 22; g > 5; g -= .5) { // busca la separación con la que caben 1000 personas
      puntos = [];
      for (let r = 50, f = 0; r < Math.hypot(W / 2, H); r += g, f++) for (let a = .12 + (f % 2) * g / r / 2; a < Math.PI - .12; a += g / r) { const x = cx + Math.cos(a) * r, y = oy - 20 + Math.sin(a) * r; if (x > 6 && x < W - 6 && y < H - 6 && y > oy) puntos.push({ x, y, r, a, t: g * .3, c: cols[(puntos.length * 7 + f * 3) % 5] }); }
      if (puntos.length >= 1000) break;
    }
  });
  const poner = () => {
    n = +rango.value; num.textContent = n >= 1000 ? '+1000' : n; rango.setAttribute('aria-valuetext', n >= 1000 ? 'más de 1000 personas' : n + ' personas'); rango.style.setProperty('--v', (n - 15) / 985 * 100 + '%'); pedir();
    const i = paquetes.findIndex(p => n <= p.max); if (i === actual) return; actual = i; pintarPaquete();
  };
  const pintarPaquete = () => {
    const p = paquetes[actual], ya = cotizacion.tiene(p.id);
    caja.innerHTML = `<img src="img/mini/${p.fotos[0]}.webp" alt=""><div><h3>${esc(p.nombre)}</h3><ul>${p.specs.map(s => `<li>${esc(s)}</li>`).join('')}${p.specs.length > 5 ? `<li class="resto">y ${p.specs.length - 4} equipos más</li>` : ''}</ul></div><div class="acc"><button class="btn" type="button" aria-pressed="${ya}">${ya ? 'Agregado' : 'Agregar a cotización'}</button><a class="btn borde" href="catalogo.html#${p.id}">Ver fotos</a></div>`;
    $('button', caja).onclick = () => { cotizacion.cambiar(p.id); $('button', caja).focus(); };
  };
  rango.oninput = poner; document.addEventListener('cotizacion', pintarPaquete); poner();
}

// ---------- Galería y video ----------
{
  const d = ventana('foto', 'Vista ampliada');
  const fotos = $$('[data-foto]').map(b => [b.dataset.foto, $('img', b).alt]);
  let i = 0;
  const ver = n => {
    i = (n + fotos.length) % fotos.length;
    if (!$('figure', d)) d.innerHTML = X + '<button class="paso p" type="button" aria-label="Anterior">‹</button><figure><img alt=""><figcaption></figcaption></figure><button class="paso s" type="button" aria-label="Siguiente">›</button>';
    $('figure img', d).src = fotos[i][0]; $('figure img', d).alt = fotos[i][1]; $('figcaption', d).textContent = `${fotos[i][1]} (${i + 1} de ${fotos.length})`;
    if (!d.open) d.showModal();
    if (!quieto) $('figure img', d).animate([{ opacity: 0, transform: 'scale(.97)' }, { opacity: 1, transform: 'none' }], { duration: 300, easing: 'ease-out' });
  };
  $$('[data-foto]').forEach((b, n) => b.onclick = () => ver(n)); $('#ver-todas').onclick = () => ver(0);
  d.addEventListener('click', e => { const b = e.target.closest('.paso'); if (b) ver(i + (b.classList.contains('s') ? 1 : -1)); });
  d.addEventListener('keydown', e => { if ($('figure', d) && /^Arrow(Left|Right)$/.test(e.key)) ver(i + (e.key === 'ArrowRight' ? 1 : -1)); });
  let x0 = null; d.addEventListener('touchstart', e => x0 = e.touches[0].clientX, { passive: true });
  d.addEventListener('touchend', e => { const dx = e.changedTouches[0].clientX - x0; if ($('figure', d) && Math.abs(dx) > 50) ver(i + (dx < 0 ? 1 : -1)); });
  // El cable avanza con el video y cada etapa lleva a su momento
  const v = $('#video video'), caja = $('.etapas'), bs = $$('button', caja), ts = bs.map(b => +b.dataset.t), rotulo = $('#etapa'), X0 = [12, 28];
  let etapa = 0, id = 0;
  // En columna junto al video; en teléfonos, acostado debajo
  const fila = matchMedia('(max-width:640px)'), svg = $('svg', caja), recorte = $('#avance-r'); let avance = 0;
  const pintarAvance = () => recorte.setAttribute(fila.matches ? 'width' : 'height', 50 + avance * 100);
  const trazar = () => {
    const f = fila.matches, q = (a, b) => f ? `${b} ${a}` : `${a} ${b}`; svg.setAttribute('viewBox', f ? '0 0 700 40' : '0 0 40 700');
    const d = 'M' + q(12, 50) + bs.slice(1).map((_, n) => `C${q(X0[n % 2], 95 + n * 100)} ${q(X0[(n + 1) % 2], 105 + n * 100)} ${q(X0[(n + 1) % 2], 150 + n * 100)}`).join(''); $$('path', svg).forEach(p => p.setAttribute('d', d));
    const g = $('#g-cable'); g.setAttribute('x2', f ? 700 : 0); g.setAttribute('y2', f ? 0 : 700);
    for (const [k, v] of Object.entries(f ? { x: 0, y: -10, height: 60 } : { x: -10, y: 0, width: 60 })) recorte.setAttribute(k, v); pintarAvance();
  };
  trazar(); fila.addEventListener('change', trazar);
  const marcar = (t, fin) => {
    let n = ts.findLastIndex(x => t >= x - .05); if (n < 0) n = 0;
    const f = n === ts.length - 1 ? 0 : (t - ts[n]) / (ts[n + 1] - ts[n]); avance = n + Math.max(0, f); pintarAvance();
    if (n === etapa && !fin) return; etapa = n;
    bs.forEach((b, k) => { b.classList.toggle('paso-ya', k <= n); k === n ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'); });
    if (fila.matches) caja.scrollTo({ left: bs[n].parentNode.offsetLeft - caja.clientWidth / 2 + 49, behavior: quieto || fin ? 'auto' : 'smooth' });
    rotulo.innerHTML = `<i>${bs[n].textContent}</i>`; if (!quieto) rotulo.firstChild.animate([{ transform: 'translateY(105%)' }, { transform: 'none' }], { duration: 650, easing: 'cubic-bezier(.2,.8,.2,1)' });
  };
  const seguir = () => { marcar(v.currentTime); id = v.paused ? 0 : requestAnimationFrame(seguir); };
  v.addEventListener('play', () => { id ||= requestAnimationFrame(seguir); }); v.addEventListener('seeked', () => marcar(v.currentTime)); marcar(0, true);
  const cargarVideo = () => { if (!v.src) v.src = v.dataset.src; };
  bs.forEach((b, n) => b.onclick = () => { cargarVideo(); marcar(ts[n]); const ir = () => { v.currentTime = ts[n] + .05; if (!quieto) v.play().catch(() => {}); }; v.readyState ? ir() : (v.preload = 'auto', v.addEventListener('loadedmetadata', ir, { once: true })); });
  new IntersectionObserver(([e]) => { if (!e.isIntersecting) return v.pause(); if (quieto) return; cargarVideo(); v.play().catch(() => {}); }, { threshold: .25 }).observe(v);
  $('#video').onclick = () => { const t = v.currentTime; d.innerHTML = X + `<video src="${v.dataset.src}" controls autoplay playsinline></video>`; const g = $('video', d); g.addEventListener('loadedmetadata', () => { if (t > 1) g.currentTime = t; }, { once: true }); v.pause(); d.showModal(); };
  d.addEventListener('close', () => { const r = v.getBoundingClientRect(); if (v.src && !quieto && r.bottom > 0 && r.top < innerHeight) v.play().catch(() => {}); });
  d.addEventListener('close', () => d.innerHTML = '');
}

// ---------- Fotos colgadas: el cordel avanza solo, lento y sin fin ----------
{
  const VELOCIDAD = 34; // píxeles por segundo
  const c = $('#cuerda'), tira = $('.tira', c), originales = $$('.copia', c), N = originales.length;
  const FOCO = '<svg viewBox="0 0 20 42"><path d="M10 0v8" stroke="#2a1c2e" stroke-width="2"/><rect x="6.500" y="6" width="7" height="10" rx="1.500" fill="#2a1c2e"/><path d="M7 16c0 4-5 5.500-5 12.500C2 34 5.500 38 10 38s8-4 8-9.500C18 21.500 13 20 13 16z" fill="#ffbe55"/><path d="M7 16c0 4-5 5.500-5 12.500C2 34 5.500 38 10 38s8-4 8-9.500C18 21.500 13 20 13 16z" fill="none" stroke="#e08a24" stroke-opacity=".7"/><ellipse cx="10" cy="28" rx="4.600" ry="6.500" fill="#fff3c9"/><path d="M6.800 32l1.600-8 1.600 8 1.600-8 1.600 8" fill="none" stroke="#ff9d2e" stroke-width="1"/></svg>';
  // Tres vueltas iguales: al terminar una se salta a la anterior sin que se note
  for (let v = 1; v < 3; v++) originales.forEach(o => { const e = o.cloneNode(true); e.setAttribute('aria-hidden', 'true'); e.tabIndex = -1; e.onclick = () => o.click(); tira.append(e); });
  const copias = $$('.copia', c), focos = copias.map(() => { const e = document.createElement('i'); e.className = 'foco'; e.innerHTML = FOCO; tira.append(e); return e; });
  const pz = [...originales, ...originales].map((_, n) => { const f = n >= N, i = n % N; return { es: [0, 1, 2].map(v => (f ? focos : copias)[i + v * N]), a: 0, v: 0, k: f ? 60 + i % 3 * 9 : 34 + i % 4 * 5, p: f ? 1.2 : .8 + i % 3 * .14 }; });
  let vuelta = 0, pos = 0, destino = null, vel = 0, pausa = 0, encima = false, visible = false, ag = null, tocando = false, id = 0, antes = 0, ya = scrollY;
  const margen = () => parseFloat(getComputedStyle(c.parentNode).paddingLeft);
  const poner = x => { pos = x; c.scrollLeft = x; };
  const vueltas = () => { const d = pos < vuelta * .5 ? vuelta : pos >= vuelta * 1.5 ? -vuelta : 0; if (!d) return; if (destino !== null) destino += d; if (ag) ag.s += d; poner(pos + d); };
  // El cable pasa por cada pinza y cae un poco entre una foto y la siguiente, donde va el bombillo
  const tender = () => {
    const an = tira.offsetWidth, hueco = parseFloat(getComputedStyle(tira).columnGap), primera = !vuelta; if (!an) return;
    const parte = vuelta ? pos / vuelta : 0; vuelta = (an + hueco) / 3; poner(primera ? vuelta - margen() : parte * vuelta);
    const pin = copias.map(b => [b.offsetLeft + b.offsetWidth / 2, b.offsetTop - 7]), P = [...pin, [pin[0][0] + vuelta * 3, pin[0][1]]]; $('.cable', c).setAttribute('width', an); let s = `M${pin[N * 3 - 1][0] - vuelta * 3} ${pin[N - 1][1]}L${P[0]}`;
    P.slice(1).forEach(([x, y], n) => {
      const [x0, y0] = P[n], bx = copias[n].offsetLeft + copias[n].offsetWidth + hueco / 2, by = (y0 + y) / 2 + 2, u = (bx - x0) / (x - x0), q = 2 * u * (1 - u);
      s += `Q${(bx - (1 - u) ** 2 * x0 - u * u * x) / q} ${(by - (1 - u) ** 2 * y0 - u * u * y) / q} ${x} ${y}`; focos[n].style.left = bx + 'px'; focos[n].style.top = by + 'px';
    });
    $('.cable path', c).setAttribute('d', s);
  };
  const cuadro = ms => {
    id = 0; const dt = Math.min((ms - antes) / 1000, .04); antes = ms; let energia = 0;
    for (const o of pz) { if (!o.a && !o.v) continue; o.v += (-o.k * o.a - 7.5 * o.v) * dt; o.a += o.v * dt; const e = Math.abs(o.a) + Math.abs(o.v) * .2; if (e < .0012) o.a = o.v = 0; energia = Math.max(energia, e); for (const x of o.es) x.style.setProperty('--a', o.a.toFixed(4) + 'rad'); }
    const libre = !quieto && !encima && !ag && !tocando && ms > pausa && !$('dialog[open]');
    vel += ((libre && destino === null ? VELOCIDAD : 0) - vel) * Math.min(1, dt * 3.5);
    if (destino !== null) { const f = quieto ? 1 : 1 - Math.exp(-dt * 7); poner(pos + (destino - pos) * f); if (Math.abs(destino - pos) < .6) destino = null; }
    else if (!ag && !tocando && vel > .4) poner(pos + vel * dt);
    vueltas(); if (visible && !document.hidden) mover();
  };
  const mover = () => { if (!id) { if (performance.now() - antes > 100) antes = performance.now(); id = requestAnimationFrame(cuadro); } };
  const empujar = (f, alterna) => { if (!quieto) pz.forEach((o, n) => o.v = Math.max(-.6, Math.min(.6, o.v + f * o.p * (alterna && n % 2 ? -1 : 1)))); };
  // Si la posición cambió sin que la moviéramos nosotros, es la persona deslizando
  c.addEventListener('scroll', () => { const dx = c.scrollLeft - pos; if (Math.abs(dx) < 1.6) return; pos = c.scrollLeft; destino = null; pausa = performance.now() + 1800; empujar(dx * .0026); if (!tocando) vueltas(); }, { passive: true });
  addEventListener('scroll', () => { const dy = scrollY - ya; ya = scrollY; if (visible) empujar(dy * .0008, true); }, { passive: true });
  c.addEventListener('touchstart', () => { tocando = true; destino = null; }, { passive: true });
  for (const e of ['touchend', 'touchcancel']) c.addEventListener(e, () => { tocando = false; pausa = performance.now() + 1800; }, { passive: true });
  copias.forEach(b => { b.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') encima = true; }); b.addEventListener('pointerleave', () => encima = false); });
  c.addEventListener('focusin', e => { if (e.target.matches(':focus-visible')) { destino = e.target.offsetLeft - margen(); pausa = Infinity; } }); c.addEventListener('focusout', () => pausa = Math.min(pausa, performance.now() + 800));
  // Las flechas dejan la foto siguiente o la anterior alineada y dan un momento para verla
  $$('[data-ir]').forEach(b => b.onclick = () => {
    const d = +b.dataset.ir, x = (destino ?? pos) + margen(), xs = copias.map(e => e.offsetLeft), k = d > 0 ? xs.find(v => v > x + 12) : xs.findLast(v => v < x - 12);
    destino = k - margen(); pausa = performance.now() + 4000; empujar(d * .42); mover();
  });
  // Con el mouse se arrastra; en pantallas táctiles el desplazamiento es el del propio teléfono
  c.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' || e.button) return; destino = null; ag = { x: e.clientX, s: pos, m: false, v: 0 }; });
  addEventListener('pointermove', e => { if (!ag) return; const dx = e.clientX - ag.x; if (Math.abs(dx) > 6) { ag.m = true; c.classList.add('lleva'); } if (ag.m) { const a = pos; poner(ag.s - dx); ag.v = ag.v * .6 + (pos - a) * .4; empujar((pos - a) * .0026); vueltas(); } });
  addEventListener('pointerup', () => { if (!ag) return; const { m, v } = ag; ag = null; if (!m) return; encima = false; pausa = performance.now() + 1200; if (Math.abs(v) > 1) destino = pos + v * 14; const para = e => { e.stopPropagation(); e.preventDefault(); }; addEventListener('click', para, { capture: true, once: true }); setTimeout(() => { removeEventListener('click', para, true); c.classList.remove('lleva'); }, 0); });
  new IntersectionObserver(([e]) => { const v = e.isIntersecting; if (v && !visible) empujar(.4); visible = v; if (v) mover(); }, { threshold: .05 }).observe(c);
  document.addEventListener('visibilitychange', () => visible && mover());
  new ResizeObserver(tender).observe(tira);
}

// ---------- Contacto ----------
{
  const f = $('#formulario'), estado = $('.estado', f), pase = $('#pase'), dato = n => $(`[data-p=${n}]`, pase), fecha = $('#fecha');
  const hoy = new Date(); hoy.setHours(0, 0, 0, 0); fecha.min = new Date(hoy - hoy.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  fecha.addEventListener('click', () => { try { fecha.showPicker(); } catch { /* el navegador ya lo abrió */ } });
  // El pase se actualiza con cada palabra
  const armar = () => {
    const d = Object.fromEntries(new FormData(f)), o = $('[name=tipo]:checked', f), foto = $('.p-foto img', pase);
    $('#frase-tipo').textContent = o.dataset.frase; for (const e of [f, pase]) e.style.setProperty('--m', o.dataset.color);
    if (foto.getAttribute('src') !== o.dataset.fotoPase) { foto.src = o.dataset.fotoPase; if (!quieto) pase.animate([{ transform: 'rotateY(-70deg)', opacity: .3 }, { transform: 'none', opacity: 1 }], { duration: 650, easing: 'cubic-bezier(.2,.8,.2,1)' }); }
    dato('tipo').textContent = $('span', o.parentNode).textContent === 'Otro' ? 'Evento especial' : d.tipo; dato('nombre').textContent = d.nombre.trim() || 'Tu nombre'; dato('invitados').textContent = d.invitados || '100';
    let falta = 'Elige tu día', dia = 'Por definir';
    if (d.fecha) { const q = new Date(d.fecha + 'T00:00'), n = Math.round((q - hoy) / 864e5); dia = `${q.getDate()} ${q.toLocaleDateString('es', { month: 'short' }).replace('.', '')} ${q.getFullYear()}`; falta = n > 1 ? `Faltan ${n} días` : n === 1 ? 'Es mañana' : n === 0 ? 'Es hoy' : 'Ya pasó'; }
    dato('fecha').textContent = dia; dato('faltan').textContent = falta;
    let s = 7, x = 0, b = ''; for (const c of d.tipo + d.nombre + d.fecha + d.invitados) s = (s * 31 + c.charCodeAt(0)) % 2147483647;
    while (x < 236) { s = s * 48271 % 2147483647; const w = 1 + s % 4, g = 1.5 + (s >> 4) % 3; b += `M${x} 0h${Math.min(w, 240 - x)}v40h-${Math.min(w, 240 - x)}z`; x += w + g; } $('.barras path', pase).setAttribute('d', b);
    pase.classList.remove('listo'); fecha.classList.toggle('vacia', !d.fecha);
  };
  f.addEventListener('focusin', () => f.classList.add('usada'), { once: true });
  f.addEventListener('input', armar); f.addEventListener('reset', () => setTimeout(armar)); armar();
  f.onsubmit = async e => {
    e.preventDefault(); const d = Object.fromEntries(new FormData(f)); estado.textContent = '';
    if (e.submitter?.value !== 'correo') {
      const fecha = d.fecha && d.fecha.split('-').reverse().join('/');
      return porWhatsApp([`Hola, J Tag Events. Soy ${d.nombre}.`, `Evento: ${d.tipo}`, fecha && `Fecha: ${fecha}`, d.invitados && `Invitados: ${d.invitados}`, `Teléfono: ${d.telefono}`, d.email && `Correo: ${d.email}`, d.mensaje].filter(Boolean).join('\n'));
    }
    const b = e.submitter; b.disabled = true; estado.textContent = 'Enviando…';
    try {
      // Mismo destino que la web actual: cámbialo aquí por el correo de la empresa.
      const r = await fetch('https://formsubmit.co/ajax/emilechavarria2005@gmail.com', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ ...d, _subject: `Evento: ${d.tipo}` }) });
      const j = await r.json(); if (!r.ok || String(j.success) !== 'true') throw 0;
      estado.textContent = 'Mensaje enviado. Te responderemos pronto.'; pase.classList.add('listo');
    } catch { estado.textContent = 'No se pudo enviar. Inténtalo otra vez o escríbenos por WhatsApp.'; }
    b.disabled = false;
  };
}
