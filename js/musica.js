// Pista original de J Tag Events: disco-house instrumental a 122 BPM.
// Se compone y sintetiza en el navegador: sin grabaciones, samples ni melodías de terceros.
function crearMusica(ctx, destino) {
  const S = 60 / 122 / 4, hz = n => 440 * 2 ** ((n - 69) / 12);
  const nodo = (tipo, ps = {}) => { const n = ctx['create' + tipo](); for (const k in ps) n[k] instanceof AudioParam ? n[k].value = ps[k] : n[k] = ps[k]; return n; };
  // Mezcla: todo lo armónico pasa por "bombeo", que baja con cada bombo
  const final = nodo('DynamicsCompressor', { threshold: -9, ratio: 9, attack: .003, release: .16 }), master = nodo('Gain', { gain: .5 });
  master.connect(final).connect(destino);
  const bombeo = nodo('Gain'), barrido = nodo('BiquadFilter', { type: 'lowpass', frequency: 700, Q: 1.6 }); bombeo.connect(master); barrido.connect(bombeo);
  const sala = nodo('Convolver'), aSala = nodo('Gain', { gain: .32 }); aSala.connect(sala).connect(bombeo);
  { const n = ctx.sampleRate * 1.7 | 0, b = ctx.createBuffer(2, n, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3; } sala.buffer = b; }
  const eco = nodo('Delay', { delayTime: S * 3 }), vuelta = nodo('Gain', { gain: .36 }); eco.connect(vuelta).connect(eco); eco.connect(bombeo);
  const ruidoB = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); { const d = ruidoB.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }

  const env = (t, v, d, ataque = .003) => { const g = nodo('Gain', { gain: 0 }); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + ataque); g.gain.exponentialRampToValueAtTime(.0001, t + d); return g; };
  const osc = (t, d, tipo, f, des, sal) => { const o = nodo('Oscillator', { type: tipo, frequency: f, detune: des }); o.connect(sal); o.start(t); o.stop(t + d + .02); return o; };
  const ruido = (t, d, v, tipo, f, Q = .7, sal = master) => { const s = nodo('BufferSource', { buffer: ruidoB }), q = nodo('BiquadFilter', { type: tipo, frequency: f, Q }), g = env(t, v, d, .002); s.connect(q).connect(g).connect(sal); s.start(t, Math.random()); s.stop(t + d + .02); return { q, g }; };

  const bombo = t => {
    const g = env(t, 1.05, .34), o = osc(t, .34, 'sine', 165, 0, g); o.frequency.setValueAtTime(165, t); o.frequency.exponentialRampToValueAtTime(47, t + .085); g.connect(master); ruido(t, .012, .3, 'highpass', 3000);
    bombeo.gain.setValueAtTime(.3, t); bombeo.gain.linearRampToValueAtTime(1, t + S * 3.1);
  };
  const palma = t => { for (const [k, v] of [[0, .3], [.011, .34], [.023, .5]]) ruido(t + k, k === .023 ? .17 : .02, v, 'bandpass', 1550, 1.1); ruido(t + .023, .2, .16, 'bandpass', 1900, .8, aSala); };
  const bajo = (t, n, d, v) => { const q = nodo('BiquadFilter', { type: 'lowpass', Q: 5 }); q.frequency.setValueAtTime(1250, t); q.frequency.exponentialRampToValueAtTime(210, t + d * .8); const g = env(t, v, d, .004); q.connect(g).connect(bombeo); osc(t, d, 'sawtooth', hz(n), 0, q); const sub = nodo('Gain', { gain: .75 }); sub.connect(q); osc(t, d, 'square', hz(n - 12), 4, sub); };
  const golpe = (t, ns, d, v) => { const g = env(t, v, d, .005); g.connect(barrido); g.connect(aSala); for (const n of ns) for (const c of [-9, 8]) osc(t, d, 'sawtooth', hz(n), c, g); };
  const cuerdas = (t, ns, d, v) => { const g = nodo('Gain', { gain: 0 }); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .22); g.gain.setValueAtTime(v, t + d - .15); g.gain.linearRampToValueAtTime(0, t + d + .12); const q = nodo('BiquadFilter', { type: 'lowpass', frequency: 3400 }); q.connect(g).connect(bombeo); g.connect(aSala); for (const n of ns) for (const c of [-12, 11]) osc(t, d + .12, 'sawtooth', hz(n + 12), c, q); };
  const pulsado = (t, n, v) => { const q = nodo('BiquadFilter', { type: 'lowpass', Q: 3 }); q.frequency.setValueAtTime(5200, t); q.frequency.exponentialRampToValueAtTime(700, t + .2); const g = env(t, v, .24); q.connect(g).connect(bombeo); g.connect(eco); g.connect(aSala); osc(t, .24, 'square', hz(n), -5, q); osc(t, .24, 'sawtooth', hz(n), 6, q); };

  const ACORDES = [[57, 60, 64, 67], [57, 60, 64, 65], [57, 60, 62, 65], [55, 59, 62, 64]], RAICES = [33, 29, 38, 28];
  const ARPEGIO = [0, , 2, 3, , 1, , 3, 2, , 0, 2, , 3, 1, ], STABS = [0, 3, 6, 10, 13];
  let paso = 0, sig = 0;
  function tocar(p, compas, t) {
    const c = compas % 32, a = ACORDES[c % 4], r = RAICES[c % 4], pausa = c >= 16 && c < 20, lleno = c >= 4 && !pausa, cierre = c % 8 === 7;
    if (p === 0) {
      // El filtro se va abriendo, como en el house clásico
      if (c === 0) { barrido.frequency.cancelScheduledValues(t); barrido.frequency.setValueAtTime(900, t); barrido.frequency.exponentialRampToValueAtTime(4200, t + S * 64); }
      if (c === 16) { barrido.frequency.setValueAtTime(600, t); barrido.frequency.exponentialRampToValueAtTime(6000, t + S * 64); const n = ruido(t, S * 64, .001, 'bandpass', 500, 1.4); n.g.gain.cancelScheduledValues(t); n.g.gain.setValueAtTime(.001, t); n.g.gain.exponentialRampToValueAtTime(.2, t + S * 62); n.g.gain.linearRampToValueAtTime(0, t + S * 64); n.q.frequency.setValueAtTime(400, t); n.q.frequency.exponentialRampToValueAtTime(7000, t + S * 64); }
      if (c === 20 || c === 0) ruido(t, 1.6, .28, 'highpass', 5200);
      if (lleno || pausa) cuerdas(t, [a[1], a[2], a[3]], S * 16, pausa ? .05 : .032);
    }
    if (!pausa) {
      if (p % 4 === 0 && !(cierre && p === 12)) bombo(t);
      if (p === 4 || p === 12) palma(t);
      if (p % 4 === 2) ruido(t, .19, .17, 'highpass', 7200); else ruido(t, .04, p % 2 ? .05 : .08, 'highpass', 9000);
      if (cierre && p > 11) ruido(t, .09, .1 + (p - 11) * .05, 'bandpass', 900 + p * 90, 1.5);
      // Bajo disco en octavas
      if (p % 2 === 0) bajo(t, r + (p % 4 === 2 ? 12 : 0), S * 1.7, p % 4 === 2 ? .36 : .42); else if (p === 7 || p === 15) bajo(t, r + 7, S * .9, .28);
    } else if (c === 19) { if (p % (p < 8 ? 2 : 1) === 0) ruido(t, .1, .12 + p * .016, 'bandpass', 1400 + p * 120, 1); }
    if (STABS.includes(p)) golpe(t, a, S * (p === 6 ? 2.6 : 1.6), .075);
    if ((c >= 8 && ARPEGIO[p] !== undefined)) pulsado(t, a[ARPEGIO[p]] + (c % 2 && p > 8 ? 24 : 12), pausa ? .07 : .085);
  }
  return {
    empezar(t, compas = 0) { paso = compas * 16; sig = t; const c = compas % 32; if (c % 32 && c !== 16) barrido.frequency.setValueAtTime(c < 16 ? 4200 : 6000, t); },
    programar(hasta) { while (sig < hasta) { tocar(paso % 16, paso >> 4, sig); sig += S; paso++; } }
  };
}
