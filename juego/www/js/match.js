/* Partido en directo: narración, marcador simultáneo y animación 2D. */
(function (root) {
'use strict';
const K = root.Core;
const F = {
  gol: ['¡¡GOOOOL de {p}!! {c} canta gol', '¡Gol, gol, gol! {p} la manda al fondo de las mallas', '¡{p} no perdona! Gol del {c}', '¡Qué definición de {p}! ¡Gol del {c}!'],
  cabeza: ['¡GOOOL de {p}! Cabezazo imponente al segundo palo', '¡Gol del {c}! {p} se eleva por encima de todos'], lejos: ['¡GOLAZO de {p}! ¡Desde fuera del área, a la escuadra!', '¡Zapatazo de {p} desde la frontal! ¡Gol del {c}!'],
  falta: ['¡Gol de falta de {p}! ¡La puso donde quiso!'], penalti: ['{p} engaña al portero desde los once metros. ¡Gol!', '{p} transforma el penalti. ¡Gol del {c}!'],
  parada: ['Dispara {p}... ¡paradón de {q}!', '{q} vuela y saca el tiro de {p}', 'Buen disparo de {p}, bien colocado {q}', '¡Mano salvadora de {q} ante {p}!'],
  fuera: ['{p} lo intenta, pero se marcha desviado', 'Remate de {p} por encima del larguero', '¡Uy! El disparo de {p} roza el palo', '{p} se precipita y la manda a la grada', 'La defensa bloquea el tiro de {p}'],
  palo: ['¡¡AL PALO!! {p} ha tenido el gol en sus botas', '¡El larguero le niega el gol a {p}!'], amarilla: ['Amarilla para {p} por una entrada a destiempo', '{p} ve la tarjeta amarilla', 'El árbitro amonesta a {p}'],
  roja: ['¡Roja directa a {p}! El {c} se queda con uno menos'], doble: ['¡Segunda amarilla para {p}! A la calle'], lesion: ['{p} se duele en el suelo... tiene que retirarse: {txt}'], cambio: ['Cambio en el {c}: entra {p}{q2}'],
  pen: ['¡PENALTI a favor del {c}! Derribo dentro del área'], penfallo: ['¡Lo ha fallado! {p} desperdicia la pena máxima'], descanso: ['Descanso. Los equipos se marchan a los vestuarios'], prorroga: ['¡Habrá prórroga! 30 minutos más'], final: ['¡Final del partido!'], tanda: ['Tanda de penaltis: gana el {c} ({t})']
};
const nom = id => id >= 0 && id !== undefined ? K.J(id).n : '';
function frase(p, e) {
  const l = e.t === 'gol' ? F[e.tipo] || F.gol : e.t === 'penalti' ? F.pen : e.t === 'roja' && e.tipo === 'doble' ? F.doble : F[e.t]; if (!l) return '';
  let s = l[Math.floor(Math.random() * l.length)].replace(/{p}/g, nom(e.p)).replace(/{q}/g, nom(e.p2) || 'la defensa').replace(/{c}/g, K.C(p.eq[e.i].c).n).replace('{txt}', e.txt || '').replace('{q2}', e.p2 >= 0 ? ` por ${nom(e.p2)}` : '').replace('{t}', (e.pen || []).join('-'));
  if (e.t === 'gol' && e.p2 >= 0) s += ` (asistencia de ${nom(e.p2)})`; return s;
}
class Campo { // animación: los puntos siguen al balón según su sitio en la táctica
  constructor(cv, p) { this.cv = cv; this.p = p; this.b = { x: .5, y: .5, tx: .5, ty: .5 }; this.d = [{}, {}]; this.team = 0; this.modo = 'juego'; this.t = 0; this.col = colores(p); const r = cv.clientWidth * Math.min(2, root.devicePixelRatio || 1); cv.width = r; cv.height = r * .62; this.vivo = true; this.ult = performance.now(); requestAnimationFrame(t => this.cuadro(t)); }
  ancla(i, k) { const [, x, y] = K.FORM[this.p.eq[i].t.f][k]; return i === 0 ? [.03 + y * .72, x] : [.97 - y * .72, 1 - x]; }
  suceso(e) { this.team = e.i; const dir = e.i === 0 ? 1 : 0; const y = .5 + (Math.random() - .5) * .1; if (['gol', 'parada', 'fuera', 'palo', 'penalti', 'penfallo'].includes(e.t)) { const k = this.p.eq[e.i].t.xi.indexOf(e.p), h = this.d[e.i][k], ox = Math.abs(dir - (e.tipo === 'lejos' ? .27 : .12)); this.modo = 'tiro'; this.fase = 0; this.tir = k; this.o = [ox, .5 + (Math.random() - .5) * .35]; this.fin = e.t === 'gol' ? [dir ? 1.012 : -.012, y] : e.t === 'fuera' ? [dir ? 1.02 : -.02, y > .5 ? .7 : .3] : e.t === 'palo' ? [dir ? .99 : .01, .435] : [dir ? .965 : .035, y]; this.b.tx = this.o[0]; this.b.ty = this.o[1]; this.t = 0; if (h) { h.x += (this.o[0] - h.x) * .4; } } }
  cuadro(t) {
    if (!this.vivo || !this.cv.isConnected) return; const dt = Math.min(.05, (t - this.ult) / 1000); this.ult = t; this.t += dt; const b = this.b;
    if (!this.quieto) {
      if (this.modo === 'tiro') { if (this.fase === 0 && this.t > .5) { this.fase = 1; b.tx = this.fin[0]; b.ty = this.fin[1]; } else if (this.t > 1.5) { this.modo = 'juego'; b.tx = b.ty = .5; this.t = 0; } } else if (this.t > .42) { this.t = 0; const i = this.p.i === undefined ? 0 : this.p.i; const op = []; this.p.eq[i].t.xi.forEach((id, k) => { const h = this.d[i][k]; if (id >= 0 && h && k) op.push([h, Math.abs(h.x - b.x) + Math.abs(h.y - b.y) * .6 - (i === 0 ? h.x : 1 - h.x) * .35 * (this.team === i ? 1 : 0) + Math.random() * .35]); }); this.team = i; op.sort((a, c) => a[1] - c[1]); const o = op[1] || op[0]; if (o) { b.tx = o[0].x + (i ? -.015 : .015); b.ty = o[0].y; } }
      const v = this.modo === 'tiro' ? (this.fase ? 9 : 6) : 5; b.x += (b.tx - b.x) * Math.min(1, dt * v); b.y += (b.ty - b.y) * Math.min(1, dt * v);
      [0, 1].forEach(i => this.p.eq[i].t.xi.forEach((id, k) => { const [ax, ay] = this.ancla(i, k); let x = ax, y = ay; if (k) { x += (b.x - .5) * .42 + (this.team === i ? (i ? -.05 : .05) : 0); y += (b.y - ay) * .16; const d = Math.hypot(b.x - x, b.y - y); if (d < .16) { x += (b.x - x) * .55; y += (b.y - y) * .55; } if (this.modo === 'tiro' && i === this.team && k === this.tir) { x = this.o[0]; y = this.o[1]; } } else y = .5 + (b.y - .5) * .25; const h = this.d[i][k] || (this.d[i][k] = { x, y }); h.x += (x - h.x) * Math.min(1, dt * 3.2); h.y += (y - h.y) * Math.min(1, dt * 3.2); }));
    }
    this.pinta(); requestAnimationFrame(n => this.cuadro(n));
  }
  pinta() {
    const c = this.cv.getContext('2d'), W = this.cv.width, H = this.cv.height, m = W * .035, w = W - 2 * m, h = H - 2 * m, X = x => m + x * w, Y = y => m + y * h;
    for (let i = 0; i < 12; i++) { c.fillStyle = i % 2 ? '#2b8a3a' : '#247a32'; c.fillRect(i * W / 12, 0, W / 12 + 1, H); }
    c.strokeStyle = '#ffffffb0'; c.lineWidth = Math.max(1, W / 450); c.strokeRect(X(0), Y(0), w, h); c.beginPath(); c.moveTo(X(.5), Y(0)); c.lineTo(X(.5), Y(1)); c.stroke(); c.beginPath(); c.arc(X(.5), Y(.5), h * .14, 0, 7); c.stroke();
    [0, 1].forEach(i => { const s = i ? -1 : 1, x = X(i); c.strokeRect(x, Y(.2), s * w * .157, h * .6); c.strokeRect(x, Y(.365), s * w * .055, h * .27); c.fillStyle = '#fff'; c.fillRect(x - (i ? 0 : m * .45), Y(.43), m * .45, h * .14); });
    const r = W * .0145; [0, 1].forEach(i => this.p.eq[i].t.xi.forEach((id, k) => { const q = this.d[i][k]; if (id < 0 || !q) return; const x = X(q.x), y = Y(q.y); c.fillStyle = '#0005'; c.beginPath(); c.ellipse(x + r * .3, y + r * .8, r, r * .5, 0, 0, 7); c.fill(); c.fillStyle = k ? this.col[i][0] : '#ff9d2e'; c.strokeStyle = this.col[i][1]; c.lineWidth = r * .34; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.stroke(); }));
    c.fillStyle = '#fff'; c.strokeStyle = '#000'; c.lineWidth = 1; c.beginPath(); c.arc(X(this.b.x), Y(this.b.y), r * .52, 0, 7); c.fill(); c.stroke();
  }
}
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
function colores(p) { const [a, b] = p.eq.map(e => K.C(e.c)), d = (x, y) => { const u = rgb(x), v = rgb(y); return Math.abs(u[0] - v[0]) + Math.abs(u[1] - v[1]) + Math.abs(u[2] - v[2]); }; let v = [b.c1, b.c2]; if (d(a.c1, b.c1) < 170) v = d(a.c1, b.c2) >= 170 ? [b.c2, b.c1] : d(a.c1, '#111111') > d(a.c1, '#ffffff') ? ['#111111', '#ffffff'] : ['#ffffff', '#111111']; return [[a.c1, a.c2], v]; }
root.Match = { frase, Campo, nom };
})(window);
