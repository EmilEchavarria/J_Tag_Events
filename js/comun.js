// Compartido: menú, cotización y apariciones al bajar.
const TEL = '18296470734';
const $ = (s, d = document) => d.querySelector(s), $$ = (s, d = document) => [...d.querySelectorAll(s)];
const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
const porWhatsApp = texto => open(`https://wa.me/${TEL}?text=${encodeURIComponent(texto)}`, '_blank', 'noopener');
const ICONO_WA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15l-1.3 4.9 5-1.3A10 10 0 1 0 12 2Zm0 18.2c-1.5 0-3-.4-4.200-1.200l-.3-.2-3 .8.800-2.900-.2-.3A8.200 8.200 0 1 1 12 20.200Zm4.500-6.100c-.2-.1-1.500-.7-1.700-.8-.2-.1-.4-.1-.6.100l-.8 1c-.1.200-.3.200-.5.100-1.400-.7-2.400-1.300-3.300-2.900-.3-.4.200-.4.700-1.300.1-.2 0-.3 0-.4l-.8-1.800c-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.4.100-.7.300-.7.800-1 1.600-1 2.500.1 1 .5 2 1.200 2.900 1.300 1.900 2.900 3.300 5.300 4.200 1.500.5 2.100.5 2.800.4.5-.1 1.500-.6 1.700-1.200.2-.6.2-1.100.1-1.200l-.5-.3Z"/></svg>';

// Menú móvil
const menu = $('#menu'), botonMenu = $('.menu');
const abrirMenu = si => { menu.classList.toggle('abre', si); botonMenu.setAttribute('aria-expanded', si); };
botonMenu.onclick = () => abrirMenu(!menu.classList.contains('abre'));
menu.onclick = e => e.target.closest('a') && abrirMenu(false);
addEventListener('keydown', e => e.key === 'Escape' && abrirMenu(false));

// Cerrar una ventana al tocar fuera o en la X
function ventana(clase, etiqueta) {
  const d = document.createElement('dialog');
  d.className = clase; d.setAttribute('aria-label', etiqueta); document.body.append(d);
  d.addEventListener('click', e => (e.target === d || e.target.closest('.cerrar')) && d.close());
  return d;
}
const X = '<button class="cerrar" type="button" aria-label="Cerrar">×</button>';

// Cotización guardada en el navegador
const cotizacion = {
  ids: (() => { try { return JSON.parse(localStorage.jtagCotizacion || '[]').filter(i => PRODUCTOS.some(p => p.id === i)); } catch { return []; } })(),
  cant: (() => { try { return JSON.parse(localStorage.jtagCantidades || '{}'); } catch { return {}; } })(),
  evento: (() => { try { return JSON.parse(localStorage.jtagEvento || '{}'); } catch { return {}; } })(),
  guardar() { try { localStorage.jtagCotizacion = JSON.stringify(this.ids); localStorage.jtagCantidades = JSON.stringify(this.cant); localStorage.jtagEvento = JSON.stringify(this.evento); } catch {} },
  tiene(id) { return this.ids.includes(id); },
  cambiar(id) {
    this.ids = this.tiene(id) ? this.ids.filter(i => i !== id) : [...this.ids, id];
    if (!this.tiene(id)) delete this.cant[id];
    this.guardar();
    pintar(); document.dispatchEvent(new Event('cotizacion'));
  }
};
const cajon = ventana('cajon', 'Tu cotización'), cuenta = $('#cuenta');
function pintar() {
  if (cuenta.textContent !== String(cotizacion.ids.length)) {
    cuenta.textContent = cotizacion.ids.length;
    cuenta.classList.remove('salta'); void cuenta.offsetWidth; cuenta.classList.add('salta');
  }
  const ps = cotizacion.ids.map(i => PRODUCTOS.find(p => p.id === i));
  cajon.innerHTML = X + '<h2>Tu cotización</h2>' + (ps.length
    ? `<ul>${ps.map(p => `<li><img src="img/mini/${p.fotos[0]}.webp" alt=""><div>${esc(p.nombre)}${p.max ? '' : `<div class="cant"><button type="button" data-n="-1" data-id="${p.id}" aria-label="Menos">−</button><output>${cotizacion.cant[p.id] || 1}</output><button type="button" data-n="1" data-id="${p.id}" aria-label="Más">+</button></div>`}</div><button type="button" data-quitar="${p.id}" aria-label="Quitar ${esc(p.nombre)}">×</button></li>`).join('')}</ul>
       <div class="datos"><label>Fecha<input type="date" name="fecha" value="${esc(cotizacion.evento.fecha || '')}"></label><label>Invitados<input type="number" min="1" inputmode="numeric" name="invitados" value="${esc(cotizacion.evento.invitados || '')}"></label><label>Lugar del evento<input name="lugar" value="${esc(cotizacion.evento.lugar || '')}"></label></div>
       <div class="fin"><p>Se abrirá WhatsApp con el mensaje listo para enviar.</p><button class="btn" type="button" data-enviar>Enviar por WhatsApp</button></div>`
    : '<div class="vacio"><p>Todavía no has agregado equipos. Elige los que te interesen y envíanos la lista completa.</p><a class="btn" href="catalogo.html">Ver el catálogo</a></div>');
}
cajon.addEventListener('click', e => {
  const q = e.target.closest('[data-quitar]');
  if (q) cotizacion.cambiar(q.dataset.quitar);
  const n = e.target.closest('[data-n]');
  if (n) { const v = Math.max(1, Math.min(99, (cotizacion.cant[n.dataset.id] || 1) + +n.dataset.n)); cotizacion.cant[n.dataset.id] = v; cotizacion.guardar(); $('output', n.parentNode).textContent = v; }
  if (e.target.closest('[data-enviar]')) {
    const v = cotizacion.evento, c = cotizacion.cant;
    porWhatsApp(['Hola, J Tag Events. Quiero cotizar para mi evento:', ...cotizacion.ids.map(i => `• ${c[i] > 1 ? c[i] + ' × ' : ''}${PRODUCTOS.find(p => p.id === i).nombre}`), v.fecha && `Fecha: ${v.fecha.split('-').reverse().join('/')}`, v.invitados && `Invitados: ${v.invitados}`, v.lugar && `Lugar: ${v.lugar}`].filter(Boolean).join('\n'));
  }
});
cajon.addEventListener('input', e => { if (e.target.name) { cotizacion.evento[e.target.name] = e.target.value; cotizacion.guardar(); } });
$('#abrir-cotizacion').onclick = () => cajon.showModal();
pintar();

// Botón flotante de WhatsApp: sale al bajar y se esconde en contacto y sobre los controles que taparía
{
  const a = document.createElement('a'); a.className = 'flota no'; a.href = `https://wa.me/${TEL}`; a.target = '_blank'; a.rel = 'noopener'; a.setAttribute('aria-label', 'Escríbenos por WhatsApp');
  a.innerHTML = ICONO_WA; document.body.append(a);
  const c = $('#contacto'); let pend = 0;
  const tapa = () => { return $$('.mandos, #invitados, .paquete .acc, .etapas').some(m => { const r = m.getBoundingClientRect(); return r.top < innerHeight - 8 && r.bottom > innerHeight - 84 && r.right > innerWidth - 84; }); };
  addEventListener('scroll', () => { pend ||= requestAnimationFrame(() => { pend = 0; a.classList.toggle('no', scrollY < 600 || (c && c.getBoundingClientRect().top < innerHeight * .8) || tapa()); }); }, { passive: true });
}

// Aparición al bajar
const ojo = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('ya'); ojo.unobserve(e.target); } }), { rootMargin: '0px 0px -8%' });
$$('[data-ver]').forEach(e => ojo.observe(e));

// Lienzo que solo se anima mientras está en pantalla
function lienzo(cv, dibujar, medir, sigue) {
  const c = cv.getContext('2d'); let W = 0, H = 0, visible = false, antes = 0, id = 0;
  const cuadro = t => { id = 0; const dt = Math.min((t - antes) / 1000, .04); antes = t; c.clearRect(0, 0, W, H); dibujar(c, W, H, dt, t / 1000); if (visible && (!quieto || sigue?.()) && !document.hidden && !$('dialog[open]')) pedir(); };
  const pedir = () => { id ||= requestAnimationFrame(cuadro); };
  new ResizeObserver(() => { const d = Math.min(devicePixelRatio || 1, 1.5); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * d; cv.height = H * d; c.setTransform(d, 0, 0, d, 0, 0); medir?.(W, H); pedir(); }).observe(cv);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) pedir(); }).observe(cv);
  document.addEventListener('visibilitychange', pedir);
  document.addEventListener('close', () => visible && pedir(), true); // las ventanas abiertas lo pausan
  return pedir;
}
