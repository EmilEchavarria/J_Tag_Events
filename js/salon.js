// Simulador de ambiente: vuelve a iluminar la foto real del salón.
// salon-base.webp es la foto sin su luz original; salon-mapas.webp dice cuánto llega a cada punto
// de los focos A, de los focos B y de las guirnaldas. La luz se suma como en la realidad.
const salon = (() => {
  const caja = $('#salon'), cv = $('#luz-real'), cg = $('#guirnaldas'), AN = 1798, AL = 1012;
  const lineal = h => [1, 3, 5].map(i => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2);
  const meta = { a: lineal('#c81e8c'), b: lineal('#5a2bd6'), calida: 1, moviles: 1 }, va = { a: [0, 0, 0], b: [0, 0, 0], calida: 0, moviles: 0 };
  let gl, u, listo = false, visible = false, id = 0, antes = 0, cargado = false;

  const FRAG = `#version 300 es
precision highp float;
uniform sampler2D base, mapas; uniform vec3 a, b; uniform float calida, moviles, t; in vec2 uv; out vec4 sale;
float azar(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float ruido(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(azar(i), azar(i+vec2(1,0)), f.x), mix(azar(i+vec2(0,1)), azar(i+vec2(1,1)), f.x), f.y); }
float mapa(float n){ float v = texture(mapas, vec2(uv.x, (clamp(uv.y, .002, .998) + n) / 3.)).r; return v * v * 2.2; }
// Haz de una cabeza móvil: se abre y se disuelve en la neblina
float haz(vec2 p, vec2 o, float g){ vec2 d = vec2(sin(g), -cos(g)), q = p - o; float l = dot(q, d); if (l < 0.) return 0.; float w = 3. + l * .034, s = abs(q.x*d.y - q.y*d.x) / w; return exp(-s*s*1.9) * (1. + 1.1*exp(-s*s*9.)) * smoothstep(0., 10., l) * 30. / (w + 22.) * exp(-l / 900.); }
void main(){
  vec3 f = pow(texture(base, uv, -.8).rgb, vec3(2.2)), luz;
  float lumA = dot(a, vec3(.21,.72,.07)), lumB = dot(b, vec3(.21,.72,.07));
  vec3 ca = mix(a, vec3(lumA), .015) / (.30 + .70 * sqrt(lumA)), cb = mix(b, vec3(lumB), .015) / (.30 + .70 * sqrt(lumB));
  luz = (ca * mapa(0.) + cb * mapa(1.)) * 1.5 + vec3(1., .55, .22) * mapa(2.) * calida * .42 + vec3(.020, .019, .026);
  vec3 c = f * luz;
  if (moviles > .003) {
    vec2 p = uv * vec2(${AN}., ${AL}.), i = vec2(508., 322.), d = vec2(1245., 316.);
    float n = .5 + .8 * ruido(p * .008 + vec2(t * .12, t * .05)) * (.6 + .7 * ruido(p * .021 - vec2(t * .16, 0.)));
    float h1 = haz(p, i, .62 + sin(t*.43)*.3) + haz(p, d, -.25 + sin(t*.37+1.)*.3), h2 = haz(p, i, -.3 + sin(t*.39+2.)*.3) + haz(p, d, -.78 + sin(t*.45+.6)*.28);
    c += (ca * h1 + cb * h2) * n * moviles * .42 + (ca + cb) * .003 * moviles * n;
  }
  c = 1. - exp(-c * 1.9);                       // respuesta de cámara: lo muy brillante se aclara, no se corta
  c = pow(c, vec3(1./2.2)); c += (azar(uv * 917. + fract(t)) - .5) * .014;  // grano fino, evita bandas
  sale = vec4(c, 1.);
}`;
  const VERT = `#version 300 es
in vec2 p; out vec2 uv; void main(){ uv = vec2(p.x, -p.y) * .5 + .5; gl_Position = vec4(p, 0, 1); }`;

  const imagen = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  const textura = (n, img) => {
    gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (n) gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); else gl.generateMipmap(gl.TEXTURE_2D);
  };
  async function cargar() {
    if (cargado) return; cargado = true;
    gl = cv.getContext('webgl2', { alpha: false, antialias: false }); if (!gl) return;
    const pr = gl.createProgram(); for (const [k, s] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) { const q = gl.createShader(k); gl.shaderSource(q, s); gl.compileShader(q); gl.attachShader(pr, q); }
    gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return console.warn(gl.getProgramInfoLog(pr)); gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const p = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
    u = Object.fromEntries(['base', 'mapas', 'a', 'b', 'calida', 'moviles', 't'].map(n => [n, gl.getUniformLocation(pr, n)]));
    try { const f = await Promise.all(['base', 'mapas'].map(n => imagen(`img/eventos/salon-${n}.webp`))); f.forEach((i, n) => textura(n, i)); }
    catch { // Abierto con doble clic: el navegador no deja usar archivos sueltos, así que van incluidos en un .js
      await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'js/salon-datos.js'; s.onload = ok; s.onerror = no; document.head.append(s); });
      (await Promise.all([SALON_DATOS.base, SALON_DATOS.mapas].map(imagen))).forEach((i, n) => textura(n, i));
    }
    gl.uniform1i(u.base, 0); gl.uniform1i(u.mapas, 1); listo = true; medir(); caja.classList.add('real');
  }
  cv.addEventListener('webglcontextlost', () => { listo = false; caja.classList.remove('real'); });

  const mover = (v, m, k) => v + (m - v) * k;
  function cuadro(ms) {
    id = 0; if (!listo) return; const dt = Math.min((ms - antes) / 1000, .05); antes = ms;
    const k = quieto ? 1 : 1 - Math.exp(-dt * 5), kc = quieto ? 1 : 1 - Math.exp(-dt * 3.2);
    for (const c of ['a', 'b']) va[c] = va[c].map((v, i) => mover(v, meta[c][i], k));
    va.calida = mover(va.calida, meta.calida, kc); va.moviles = mover(va.moviles, meta.moviles, kc); cg.style.opacity = Math.min(1, va.calida * 1.05);
    gl.uniform3fv(u.a, va.a); gl.uniform3fv(u.b, va.b); gl.uniform1f(u.calida, va.calida); gl.uniform1f(u.moviles, va.moviles); gl.uniform1f(u.t, quieto ? 3 : ms / 1000 % 3600);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const llego = ['a', 'b'].every(c => va[c].every((v, i) => Math.abs(v - meta[c][i]) < .002)) && Math.abs(va.calida - meta.calida) < .004 && Math.abs(va.moviles - meta.moviles) < .004;
    if (visible && !document.hidden && (!llego || (meta.moviles && !quieto))) pedir();
  }
  const pedir = () => { if (listo) id ||= requestAnimationFrame(cuadro); };

  // ---- Guirnaldas vintage: cada bombillo tiene su lugar en el salón y se achica con la distancia ----
  const TIRAS = [[7.2, 9], [6.9, 6.1], [4.5, 5.9], [4.3, 3.7], [3, 3.5]], IZQ = -1.72, DER = 2.1;
  const punto = (z0, z1, v) => { const z = z0 + (z1 - z0) * v; return [850 + (IZQ + (DER - IZQ) * v) / z * 1300, 374 + (-.7 + 1.36 * v * (1 - v)) / z * 1300, 1300 / z]; };
  function bombillo(c, x, y, s, giro) {
    c.save(); c.translate(x, y); c.rotate(giro);
    c.globalCompositeOperation = 'lighter'; // resplandor en el aire
    for (const [r, al] of [[17, .085], [6.5, .3]]) { const g = c.createRadialGradient(0, 2.5 * s, 0, 0, 2.5 * s, r * s); g.addColorStop(0, `rgba(255,176,84,${al})`); g.addColorStop(.35, `rgba(255,150,58,${al * .36})`); g.addColorStop(1, 'rgba(255,130,40,0)'); c.fillStyle = g; c.fillRect(-r * s, (2.5 - r) * s, 2 * r * s, 2 * r * s); }
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#0d0a0c'; c.beginPath(); c.roundRect(-.46 * s, -.35 * s, .92 * s, 1.6 * s, .2 * s); c.fill(); c.fillStyle = '#ffb96a55'; c.fillRect(-.3 * s, .5 * s, .16 * s, .7 * s);
    c.beginPath(); c.moveTo(-.42 * s, 1.2 * s); c.bezierCurveTo(-.5 * s, 1.75 * s, -1 * s, 1.95 * s, -1 * s, 2.75 * s); c.bezierCurveTo(-1 * s, 3.5 * s, -.5 * s, 3.95 * s, 0, 3.95 * s); c.bezierCurveTo(.5 * s, 3.95 * s, 1 * s, 3.5 * s, 1 * s, 2.75 * s); c.bezierCurveTo(1 * s, 1.95 * s, .5 * s, 1.75 * s, .42 * s, 1.2 * s); c.closePath();
    const v = c.createRadialGradient(0, 2.6 * s, .1 * s, 0, 2.6 * s, 1.5 * s); v.addColorStop(0, '#ffe9b0'); v.addColorStop(.45, '#ffbf5eee'); v.addColorStop(.8, '#e9852fcc'); v.addColorStop(1, '#a8501ccc'); c.fillStyle = v; c.fill(); // vidrio ámbar
    c.lineWidth = Math.max(.35, .1 * s); c.strokeStyle = '#ffdca066'; c.stroke();
    c.globalCompositeOperation = 'lighter'; c.strokeStyle = '#fff3cf'; c.lineWidth = Math.max(.5, .17 * s); c.lineJoin = 'round'; c.beginPath(); // filamento en zigzag
    for (let i = 0; i < 6; i++) c[i ? 'lineTo' : 'moveTo']((-.5 + i * .2) * s, (i % 2 ? 1.85 : 3.15) * s); c.stroke();
    const n = c.createRadialGradient(0, 2.55 * s, 0, 0, 2.55 * s, 1.1 * s); n.addColorStop(0, '#fff6dcd0'); n.addColorStop(1, '#ffc46a00'); c.fillStyle = n; c.fillRect(-1.2 * s, 1.3 * s, 2.4 * s, 2.5 * s);
    c.restore();
  }
  function colgar() {
    const c = cg.getContext('2d'), e = cg.width / AN; c.setTransform(e, 0, 0, e, 0, 0); c.clearRect(0, 0, AN, AL);
    for (const [a, b] of TIRAS) {
      const bs = Array.from({ length: 15 }, (_, i) => punto(a, b, (i + .5) / 15)), lejos = Math.min(1, 4.2 / a);
      c.lineCap = 'round'; for (const [col, dy] of [['#0c090d', 0], ['rgba(255,170,90,.22)', -.28]]) { let an = punto(a, b, 0); c.strokeStyle = col; for (let i = 1; i <= 60; i++) { const q = punto(a, b, i / 60), g = q[2] * .0062; c.lineWidth = dy ? g * .35 : Math.max(.9, g); c.beginPath(); c.moveTo(an[0], an[1] + dy * g); c.lineTo(q[0], q[1] + dy * g); c.stroke(); an = q; } }
      c.globalAlpha = .55 + .45 * lejos; bs.forEach(([x, y, k], i) => bombillo(c, x, y, Math.max(k * .0155, 2.1), Math.sin(i * 7.3 + a) * .09)); c.globalAlpha = 1;
    }
  }
  function medir() { const d = Math.min(devicePixelRatio || 1, 2), w = Math.round(caja.clientWidth * d); cv.width = Math.min(w, 1600); cv.height = Math.round(cv.width * AL / AN); cg.width = Math.min(w, 2400); cg.height = Math.round(cg.width * AL / AN); colgar(); if (listo) { gl.viewport(0, 0, cv.width, cv.height); pedir(); } }
  new ResizeObserver(medir).observe(caja);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) cargar().then(pedir).catch(() => {}); }, { rootMargin: '300px' }).observe(caja);
  document.addEventListener('visibilitychange', pedir);

  return { pintar(a, b) { meta.a = lineal(a); meta.b = lineal(b); pedir(); }, calida(si) { meta.calida = +si; pedir(); if (!listo) cg.style.opacity = +si; }, moviles(si) { meta.moviles = +si; pedir(); } };
})();
