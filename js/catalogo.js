const CATEGORIAS = { sonido: 'Sonido', iluminacion: 'Iluminación', efectos: 'Efectos especiales', pantallas: 'Televisores y pantallas', estructuras: 'Montaje de estructuras', espuma: 'Cañones de espuma' };
const llano = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/₂/g, '2');
const etiqueta = id => cotizacion.tiene(id) ? 'Agregado' : 'Agregar';

// Foto de cada categoría y cuántas casillas ocupa con 4 columnas (ancho, alto), con 3 y con 2, para que no queden huecos
const EN_VIVO = {
  sonido: ['sonido', 'Sonido al aire libre', 'Un paquete para cada público', 2, 1, 3, 2], iluminacion: ['luces', 'Pista con luces ámbar', 'Focos, láser, barras LED y cabezas móviles', 2, 2, 3, 2], efectos: ['chispas', 'Chispas frías en escena', 'Chispas frías, CO₂, fuego y humo', 2, 1, 3, 2],
  pantallas: ['pantalla', 'Pantalla LED en exterior', 'Smart TV y pantallas LED', 2, 1, 1, 2], estructuras: ['pistaled', 'Pista de baile LED', 'Truss, tarimas y pistas de baile', 2, 2, 2, 2], espuma: ['espuma', 'Fiesta de espuma', 'Tres categorías, de 10 a 20 pies', 1, 1, 3, 1]
};
$('#lista').innerHTML = Object.entries(CATEGORIAS).map(([c, t]) => { const ps = PRODUCTOS.filter(p => p.cat === c), [f, pie, linea, f4, a4, f3, f2] = EN_VIVO[c]; return `<section class="grupo" id="${c}" style="--k:var(--c-${c});--f4:${f4};--a4:${a4};--f3:${f3};--f2:${f2}"><header><h2>${t}</h2><p>${linea}</p></header><div class="rejilla"><figure class="en-vivo"><img loading="lazy" src="img/eventos/${f}.webp" alt=""><figcaption>${pie}</figcaption></figure>${ps.map(p => `
  <article class="prod" data-id="${p.id}"><div class="marco"><img loading="lazy" src="img/mini/${p.fotos[0]}.webp" alt="${esc(p.nombre)}"></div>
  <h3><button type="button" data-ver-ficha>${esc(p.nombre)}</button></h3><p>${esc(p.specs.slice(0, 2).join('. '))}</p>
  <button class="mas" type="button" aria-pressed="${cotizacion.tiene(p.id)}" aria-label="Agregar ${esc(p.nombre)} a la cotización">${etiqueta(p.id)}</button></article>`).join('')}</div></section>`; }).join('');

// ---------- El baúl: lo agregado viaja hasta él ----------
const baul = document.createElement('button'); baul.type = 'button'; baul.className = 'baul'; baul.onclick = () => $('#abrir-cotizacion').click(); document.body.append(baul);
function llenarBaul() {
  const ids = cotizacion.ids, n = ids.length, ver = ids.slice(-5).reverse(); if (n) baul.innerHTML = `<strong>Tu baúl<small>${n} ${n === 1 ? 'equipo' : 'equipos'}</small></strong><span class="dentro-b" aria-hidden="true">${n > 5 ? `<i>+${n - 5}</i>` : ''}${ver.reverse().map(i => `<i><img src="img/mini/${PRODUCTOS.find(p => p.id === i).fotos[0]}.webp" alt=""></i>`).join('')}</span><span class="abre-b">Cotizar</span>`;
  baul.classList.toggle('hay', n > 0); document.body.classList.toggle('con-baul', n > 0);
}
function volar(img) {
  if (quieto || !img) return; const a = img.getBoundingClientRect(), v = img.cloneNode(); v.className = 'vuela'; v.style.width = a.width + 'px'; v.style.height = a.height + 'px'; v.loading = 'eager'; document.body.append(v);
  const x = innerWidth / 2, y = innerHeight - 50, mx = (a.left + x - a.width / 2) / 2, my = Math.min(a.top, y) - 90, T = (x, y, s) => `translate(${x}px,${y}px) scale(${s})`;
  v.animate([{ transform: T(a.left, a.top, 1) }, { transform: T(mx, my, .7), offset: .45, easing: 'ease-in' }, { transform: T(x - a.width / 2, y - a.height / 2, .14), opacity: .6 }], { duration: 720, easing: 'ease-out' }).onfinish = () => { v.remove(); baul.classList.remove('golpe'); void baul.offsetWidth; baul.classList.add('golpe'); };
}
document.addEventListener('cotizacion', llenarBaul); llenarBaul();

const ficha = ventana('ficha', 'Detalle del equipo'); let abierto = null;
function abrir(id) {
  const p = PRODUCTOS.find(x => x.id === id); abierto = id;
  const lista = a => `<ul>${a.map(s => `<li>${esc(s)}</li>`).join('')}</ul>`, foto = f => `img/productos/${f}.webp`;
  ficha.innerHTML = X + `<div class="in" style="--k:var(--c-${p.cat})"><div class="fotos"><img src="${foto(p.fotos[0])}" alt="${esc(p.nombre)}">${p.fotos.length > 1 ? `<div class="tiras">${p.fotos.map((f, i) => `<button type="button" data-f="${f}" aria-label="Foto ${i + 1}"${i ? '' : ' aria-current="true"'}><img src="img/tira/${f}.webp" alt=""></button>`).join('')}</div>` : ''}</div>
  <div class="txt"><h2>${esc(p.nombre)}</h2>${lista(p.specs)}${p.opcional.length ? `<h3>Opcional</h3>${lista(p.opcional)}` : ''}<div class="acc"><button class="btn" type="button" data-agregar></button><button class="btn borde" type="button" data-wa>Preguntar por WhatsApp</button></div></div></div>`;
  marcar(); if (!ficha.open) ficha.showModal(); ficha.scrollTop = 0;
}
function marcar() {
  $$('.prod').forEach(a => { const b = $('.mas', a); b.textContent = etiqueta(a.dataset.id); b.setAttribute('aria-pressed', cotizacion.tiene(a.dataset.id)); a.classList.toggle('on', cotizacion.tiene(a.dataset.id)); });
  const b = $('[data-agregar]', ficha); if (b) b.textContent = cotizacion.tiene(abierto) ? 'Quitar de cotización' : 'Agregar a cotización';
}
document.addEventListener('cotizacion', marcar); marcar();
$('#lista').onclick = e => { const a = e.target.closest('.prod'); if (!a) return; if (e.target.closest('.mas')) { if (!cotizacion.tiene(a.dataset.id)) volar($('.marco img', a)); cotizacion.cambiar(a.dataset.id); } else if (e.target.closest('[data-ver-ficha]')) abrir(a.dataset.id); };
ficha.addEventListener('click', e => {
  const t = e.target.closest('[data-f]');
  if (t) { $('.fotos>img', ficha).src = `img/productos/${t.dataset.f}.webp`; $$('[data-f]', ficha).forEach(b => b.toggleAttribute('aria-current', b === t)); t.setAttribute('aria-current', 'true'); }
  if (e.target.closest('[data-agregar]')) cotizacion.cambiar(abierto);
  if (e.target.closest('[data-wa]')) porWhatsApp(`Hola, J Tag Events. Quiero información sobre: ${PRODUCTOS.find(p => p.id === abierto).nombre}`);
});

// Buscador
$('#buscar').oninput = e => {
  const q = llano(e.target.value.trim()).split(/\s+/); let hay = 0; $('#lista').classList.toggle('buscando', !!q[0]); $('.alineacion').hidden = !!q[0];
  $$('.prod').forEach(a => { const p = PRODUCTOS.find(x => x.id === a.dataset.id), t = llano([p.nombre, CATEGORIAS[p.cat], ...p.specs, ...p.opcional].join(' ')); a.hidden = !q.every(w => t.includes(w)); hay += !a.hidden; });
  $$('.grupo').forEach(g => g.hidden = !$('.prod:not([hidden])', g)); $('#nada').hidden = hay > 0;
};

// Categoría activa en la barra
const filtros = $('.filtros'); // aparece cuando la alineación ya pasó
new IntersectionObserver(([e]) => filtros.classList.toggle('fija', !e.isIntersecting && e.boundingClientRect.top < 200 && !$('.alineacion').hidden), { rootMargin: '-90px 0px 0px' }).observe($('.alineacion'));
const vista = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; $$('a', filtros).forEach(a => { const si = a.hash === '#' + e.target.id; si ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'); if (si) filtros.scrollTo({ left: a.offsetLeft - 60, behavior: quieto ? 'auto' : 'smooth' }); }); }), { rootMargin: '-35% 0px -60%' });
$$('.grupo').forEach(g => vista.observe(g));

// Enlaces directos: catalogo.html#iluminacion o catalogo.html#tarimas
const ir = () => { const h = decodeURIComponent(location.hash.slice(1)); if (PRODUCTOS.some(p => p.id === h)) abrir(h); else if (CATEGORIAS[h]) document.getElementById(h).scrollIntoView(); };
addEventListener('hashchange', ir); ir();
