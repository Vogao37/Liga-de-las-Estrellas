/* Partido en directo: narración, marcador simultáneo y animación 2D. */
(function (root) {
'use strict';
const K = root.Core;
const F = {
  gol: ['¡¡GOOOOL de {p}!! {c} canta gol', '¡Gol, gol, gol! {p} la manda al fondo de las mallas', '¡{p} no perdona! Gol {delc}', '¡Qué definición de {p}! ¡Gol {delc}!'],
  cabeza: ['¡GOOOL de {p}! Cabezazo imponente al segundo palo', '¡Gol {delc}! {p} se eleva por encima de todos'], lejos: ['¡GOLAZO de {p}! ¡Desde fuera del área, a la escuadra!', '¡Zapatazo de {p} desde la frontal! ¡Gol {delc}!'],
  falta: ['¡Gol de falta de {p}! ¡La puso donde quiso!'], penalti: ['{p} engaña al portero desde los once metros. ¡Gol!', '{p} transforma el penalti. ¡Gol {delc}!'],
  parada: ['Dispara {p}... ¡paradón de {q}!', '{q} vuela y saca el tiro de {p}', 'Buen disparo de {p}, bien colocado {q}', '¡Mano salvadora de {q} ante {p}!'],
  fuera: ['{p} lo intenta, pero se marcha desviado', 'Remate de {p} por encima del larguero', '¡Uy! El disparo de {p} roza el palo', '{p} se precipita y la manda a la grada', 'La defensa bloquea el tiro de {p}'],
  palo: ['¡¡AL PALO!! {p} ha tenido el gol en sus botas', '¡El larguero le niega el gol a {p}!'], amarilla: ['Amarilla para {p} por {txt}', 'El árbitro amonesta a {p}: {txt}', '{p} ve la tarjeta amarilla por {txt}'],
  roja: ['¡Roja directa a {p} por {txt}! {Elc} se queda con uno menos'], doble: ['¡Segunda amarilla para {p}! A la calle'], lesion: ['{p} se retira lesionado{por}: {txt}, {sem} de baja'], golpe: ['{p} recibe un golpe{por}, pero sigue en el campo'], cambio: ['Cambio en {elc}: entra {p}{q2}'],
  fj: ['Fuera de juego de {p}', 'El asistente levanta la bandera: {p} estaba adelantado', '{p} cae en la trampa del fuera de juego'], anulado: ['¡GOL ANULADO a {p}! {var} por {txt}{de}'], varno: ['El árbitro había pitado penalti a favor {delc}, pero {var2} le corrige: siga el juego'],
  pen: ['¡PENALTI a favor {delc}! Derribo dentro del área'], penfallo: ['¡Lo ha fallado! {p} desperdicia la pena máxima'], descanso: ['Descanso. Los equipos se marchan a los vestuarios'], prorroga: ['¡Habrá prórroga! 30 minutos más'], final: ['¡Final del partido!'], tanda: ['Tanda de penaltis: gana {elc} ({t})']
};
/* Si dos compañeros comparten apellido, se añade la inicial: A. Martín, I. Martín */
let rep = new Set();
const reparte = (...eq) => { rep = new Set(); eq.forEach(l => { const v = {}; l.forEach(n => { const k = corto(n); (v[k] = v[k] || []).push(n); }); Object.values(v).forEach(x => x.length > 1 && x.forEach(n => rep.add(n))); }); };
const corto = n => { const t = n.split(' '); if (t.length < 2 || n.length <= 9 || /^jr\.?$/i.test(t[t.length - 1])) return n; let u = t[t.length - 1]; if (/^(de|del|da|dos|van|von|der|den|ter|el|al|di)$/i.test(t[t.length - 2])) u = t[t.length - 2] + ' ' + u; return rep.has(n) ? `${n[0]}. ${u}` : u; };
const nom = id => id >= 0 && id !== undefined ? K.J(id).n : '';
function frase(p, e) {
  const l = e.t === 'gol' ? F[e.tipo] || F.gol : e.t === 'penalti' ? F.pen : e.t === 'roja' && e.tipo === 'doble' ? F.doble : F[e.t]; if (!l) return '';
  let s = l[Math.floor(Math.random() * l.length)].replace(/{p}/g, nom(e.p)).replace(/{q}/g, nom(e.p2) || 'la defensa').replace(/{(c|Elc|elc|delc)}/g, (_, q) => { const c = K.C(p.eq[e.i].c); return { c: c.n, Elc: K.El(c), elc: K.el(c), delc: K.del(c) }[q]; }).replace('{txt}', e.txt || '').replace('{sem}', e.sem ? K.semanas(e.sem) : '').replace('{por}', e.p2 >= 0 ? ` tras una entrada de ${nom(e.p2)}` : '').replace('{var}', e.var ? `El ${e.var} lo invalida` : 'El asistente señala la infracción,').replace('{var2}', `el ${e.var || p.rev}`).replace('{de}', e.p2 >= 0 && e.p2 !== e.p ? ` de ${nom(e.p2)}` : '').replace('{q2}', e.p2 >= 0 ? ` por ${nom(e.p2)}` : '').replace('{t}', (e.pen || []).join('-'));
  if (e.t === 'gol' && e.p2 >= 0) s += ` (asistencia de ${nom(e.p2)})`; if (e.var && ['gol', 'penalti', 'roja'].includes(e.t)) s += ` · Confirmado por el ${e.var}`; return s;
}
class Campo { // animación: los puntos siguen al balón según su sitio en la táctica
  constructor(cv, p) { this.cv = cv; this.p = p; this.b = { x: .5, y: .5, tx: .5, ty: .5, px: .5, py: .5 }; this.d = [{}, {}]; this.team = 0; this.modo = 'juego'; this.t = 0; this.col = colores(p); const r = cv.clientWidth * Math.min(2, root.devicePixelRatio || 1); cv.width = r; cv.height = r * .86; this.rot = [1, 0, 0, 0, 1, 0, 0, 0, 1]; this.z = 0; this.lado = {}; this.vivo = true; this.ult = performance.now(); requestAnimationFrame(t => this.cuadro(t)); }
  ancla(i, k) { const [, x, y] = K.FORM[this.p.eq[i].t.f][k]; return i === 0 ? [.03 + y * .72, x] : [.97 - y * .72, 1 - x]; }
  suceso(e) { this.team = e.i; const dir = e.i === 0 ? 1 : 0; const y = .5 + (Math.random() - .5) * .1; if (['gol', 'parada', 'fuera', 'palo', 'penalti', 'penfallo'].includes(e.t)) { const k = this.p.eq[e.i].t.xi.indexOf(e.p), h = this.d[e.i][k], ox = Math.abs(dir - (e.tipo === 'lejos' ? .27 : .12)); this.modo = 'tiro'; this.fase = 0; this.tir = k; this.o = [ox, .5 + (Math.random() - .5) * .35]; this.fin = e.t === 'gol' ? [dir ? 1.012 : -.012, y] : e.t === 'fuera' ? [dir ? 1.02 : -.02, y > .5 ? .7 : .3] : e.t === 'palo' ? [dir ? .99 : .01, .435] : [dir ? .965 : .035, y]; this.b.tx = this.o[0]; this.b.ty = this.o[1]; this.t = 0; if (h) { h.x += (this.o[0] - h.x) * .4; } } }
  cuadro(t) {
    if (!this.vivo || !this.cv.isConnected) return; const dt = Math.min(.05, (t - this.ult) / 1000); this.ult = t; this.t += dt; const b = this.b;
    if (!this.quieto) {
      if (this.modo === 'tiro') { if (this.fase === 0 && this.t > .5) { this.fase = 1; b.tx = this.fin[0]; b.ty = this.fin[1]; } else if (this.t > 1.5) { this.modo = 'juego'; b.tx = b.ty = .5; this.t = 0; } } else if (this.t > .42) { this.t = 0; const i = this.p.i === undefined ? 0 : this.p.i; const op = []; this.p.eq[i].t.xi.forEach((id, k) => { const h = this.d[i][k]; if (id >= 0 && h && k) op.push([h, Math.abs(h.x - b.x) + Math.abs(h.y - b.y) * .6 - (i === 0 ? h.x : 1 - h.x) * .35 * (this.team === i ? 1 : 0) + Math.random() * .35]); }); this.team = i; op.sort((a, c) => a[1] - c[1]); const o = op[1] || op[0]; if (o) { b.tx = o[0].x + (i ? -.015 : .015); b.ty = o[0].y; } }
      const v = this.modo === 'tiro' ? (this.fase ? 9 : 6) : 5; b.x += (b.tx - b.x) * Math.min(1, dt * v); b.y += (b.ty - b.y) * Math.min(1, dt * v);
      [0, 1].forEach(i => this.p.eq[i].t.xi.forEach((id, k) => { const [ax, ay] = this.ancla(i, k); let x = ax, y = ay; if (k) { x += (b.x - .5) * .42 + (this.team === i ? (i ? -.05 : .05) : 0); y += (b.y - ay) * .16; const d = Math.hypot(b.x - x, b.y - y); if (d < .16) { x += (b.x - x) * .55; y += (b.y - y) * .55; } if (this.modo === 'tiro' && i === this.team && k === this.tir) { x = this.o[0]; y = this.o[1]; } } else y = .5 + (b.y - .5) * .25; const h = this.d[i][k] || (this.d[i][k] = { x, y }); h.x += (x - h.x) * Math.min(1, dt * 3.2); h.y += (y - h.y) * Math.min(1, dt * 3.2); }));
    }
    this.rueda(dt); this.pinta(); requestAnimationFrame(n => this.cuadro(n));
  }
  rueda(dt) { // el balón gira según lo que avanza y se eleva en tiros y pases largos
    const b = this.b, W = this.cv.width, dx = (b.x - b.px) * W * .93, dy = (b.y - b.py) * this.cv.height * .93, d = Math.hypot(dx, dy); b.px = b.x; b.py = b.y; const falta = Math.hypot(b.tx - b.x, b.ty - b.y), alto = this.modo === 'tiro' && this.fase ? Math.min(1, falta * 5) * .9 : Math.max(0, Math.min(1, (falta - .1) * 3.5)); this.z += (alto - this.z) * Math.min(1, dt * 9);
    if (d > .05) { const a = Math.min(.9, d / (W * .016)), ux = -dy / d, uy = dx / d, c = Math.cos(a), s = Math.sin(a), t = 1 - c, R = [t * ux * ux + c, t * ux * uy, s * uy, t * ux * uy, t * uy * uy + c, -s * ux, -s * uy, s * ux, c], M = this.rot; this.rot = [0, 1, 2].flatMap(i => [0, 1, 2].map(j => R[i * 3] * M[j] + R[i * 3 + 1] * M[3 + j] + R[i * 3 + 2] * M[6 + j])); }
  }
  balon(c, x, y, r) {
    const g = (y0) => { c.beginPath(); c.arc(x, y0, r, 0, 7); }; c.fillStyle = `rgba(0,0,0,${.42 - this.z * .2})`; c.beginPath(); c.ellipse(x + r * (.35 + this.z * 1.8), y + r * (.65 + this.z * 1.2), r * (1 + this.z * .3), r * (.55 + this.z * .1), 0, 0, 7); c.fill();
    y -= r * this.z * 2.6; r *= 1 + this.z * .35; const q = c.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r); q.addColorStop(0, '#fff'); q.addColorStop(.6, '#eceff2'); q.addColorStop(1, '#9aa3ad'); c.fillStyle = q; g(y); c.fill(); c.save(); g(y); c.clip();
    const M = this.rot, P = v => [0, 1, 2].map(i => M[i * 3] * v[0] + M[i * 3 + 1] * v[1] + M[i * 3 + 2] * v[2]); c.fillStyle = '#15181d'; c.strokeStyle = '#6b7480'; c.lineWidth = Math.max(.6, r * .07);
    VERT.forEach(v => { const n = P(v); if (n[2] < -.25) return; const t = Math.abs(v[2]) < .9 ? [-v[1], v[0], 0] : [1, 0, 0], l = Math.hypot(...t), e1 = t.map(k => k / l), e2 = [v[1] * e1[2] - v[2] * e1[1], v[2] * e1[0] - v[0] * e1[2], v[0] * e1[1] - v[1] * e1[0]], pt = (a, k) => P([0, 1, 2].map(i => v[i] * Math.cos(k) + (e1[i] * Math.cos(a) + e2[i] * Math.sin(a)) * Math.sin(k)));
      c.beginPath(); for (let i = 0; i < 5; i++) { const u = pt(i * 1.2566, .36); c[i ? 'lineTo' : 'moveTo'](x + u[0] * r, y + u[1] * r); } c.closePath(); c.fill(); for (let i = 0; i < 5; i++) { const u = pt(i * 1.2566, .36), w = pt(i * 1.2566, .62); if (w[2] < 0) continue; c.beginPath(); c.moveTo(x + u[0] * r, y + u[1] * r); c.lineTo(x + w[0] * r, y + w[1] * r); c.stroke(); } });
    const h = c.createRadialGradient(x - r * .4, y - r * .45, 0, x - r * .4, y - r * .45, r * .8); h.addColorStop(0, '#ffffffb0'); h.addColorStop(1, '#ffffff00'); c.fillStyle = h; g(y); c.fill(); c.restore(); c.strokeStyle = '#2a2f36'; c.lineWidth = Math.max(.7, r * .08); g(y); c.stroke();
  }
  pinta() {
    const c = this.cv.getContext('2d'), W = this.cv.width, H = this.cv.height, m = W * .035, w = W - 2 * m, h = H - 2 * m, X = x => m + x * w, Y = y => m + y * h;
    for (let i = 0; i < 12; i++) { c.fillStyle = i % 2 ? '#2b8a3a' : '#247a32'; c.fillRect(i * W / 12, 0, W / 12 + 1, H); }
    c.strokeStyle = '#ffffffb0'; c.lineWidth = Math.max(1, W / 450); c.strokeRect(X(0), Y(0), w, h); c.beginPath(); c.moveTo(X(.5), Y(0)); c.lineTo(X(.5), Y(1)); c.stroke(); c.beginPath(); c.arc(X(.5), Y(.5), h * .14, 0, 7); c.stroke();
    [0, 1].forEach(i => { const s = i ? -1 : 1, x = X(i); c.strokeRect(x, Y(.2), s * w * .157, h * .6); c.strokeRect(x, Y(.365), s * w * .055, h * .27); c.fillStyle = '#fff'; c.fillRect(x - (i ? 0 : m * .45), Y(.43), m * .45, h * .14); });
    const r = W * .0235, tx = [], fs = Math.round(W * .0255), claro = h => { const u = rgb(h); return u[0] * .3 + u[1] * .59 + u[2] * .11 > 150; }; let cer = null, cd = 9; [0, 1].forEach(i => this.p.eq[i].t.xi.forEach((id, k) => { const q = this.d[i][k]; if (id >= 0 && q) { const d = Math.hypot(q.x - this.b.x, (q.y - this.b.y) * .8); if (d < cd) { cd = d; cer = id; } } }));
    if (cer !== null && cd < .06 && cer !== this.lleva) { this.lleva = cer; if (this.alLlevar) this.alLlevar(cer); } c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    // separa las fichas que se pisan
    const sep = []; [0, 1].forEach(i => this.p.eq[i].t.xi.forEach((id, k) => { const q = this.d[i][k]; if (id >= 0 && q) sep.push({ i, k, x: X(q.x), y: Y(q.y) }); }));
    for (let n = 0; n < 4; n++) for (let u = 0; u < sep.length; u++) for (let v = u + 1; v < sep.length; v++) { const A = sep[u], B = sep[v], dx = B.x - A.x, dy = B.y - A.y || .01 * (v - u), d = Math.hypot(dx, dy), m = r * 2.15; if (d < m) { const f = (m - d) / d / 2; A.x -= dx * f; A.y -= dy * f; B.x += dx * f; B.y += dy * f; } }
    const PX = [{}, {}]; sep.forEach(o => { o.x = Math.max(r * 1.2, Math.min(W - r * 1.2, o.x)); PX[o.i][o.k] = o; });
    [0, 1].forEach(i => this.p.eq[i].t.xi.forEach((id, k) => { const q = this.d[i][k]; if (id < 0 || !q) return; const x = PX[i][k].x, y = PX[i][k].y, f = k ? this.col[i][0] : i ? '#ffb02e' : '#ff7a2e'; c.fillStyle = '#0005'; c.beginPath(); c.ellipse(x + r * .25, y + r * .75, r, r * .55, 0, 0, 7); c.fill(); if (id === cer && cd < .05) { c.strokeStyle = '#ffe14a'; c.lineWidth = r * .3; c.beginPath(); c.arc(x, y, r * 1.38, 0, 7); c.stroke(); } c.fillStyle = f; c.strokeStyle = k ? this.col[i][1] : '#222'; c.lineWidth = r * .22; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.stroke(); c.font = `800 ${Math.round(r * 1.15)}px sans-serif`; const n = K.dorsal(K.J(id)); c.lineWidth = r * .22; c.strokeStyle = claro(f) ? '#ffffffa0' : '#000000a0'; c.strokeText(n, x, y + r * .06); c.fillStyle = claro(f) ? '#10151f' : '#fff'; c.fillText(n, x, y + r * .06); if (this.p.eq[i].am[id]) { c.fillStyle = '#ffd400'; c.strokeStyle = '#000'; c.lineWidth = 1; c.fillRect(x + r * .75, y - r * 1.35, r * .6, r * .85); c.strokeRect(x + r * .75, y - r * 1.35, r * .6, r * .85); } tx.push([id, x, y, i]); }));
    // nombres: debajo de la ficha, o encima si chocan con otro
    c.font = `700 ${fs}px "Roboto Condensed","Arial Narrow",sans-serif`; const caj = []; tx.sort((a, b) => (b[0] === cer) - (a[0] === cer)).forEach(([id, x, y, i]) => { const t = corto(K.J(id).n), an = c.measureText(t).width / 2 + 1, m = Math.max(an + 2, Math.min(W - an - 2, x)), h = r * 1.25 + fs * .6, op = [[m, y + h], [m, y - h], [x + r * 1.3 + an, y], [x - r * 1.3 - an, y]];
      const choca = ([a, b]) => (a < an || a > W - an ? 9 : 0) + caj.reduce((n, q) => n + (Math.abs(q[0] - a) < q[2] + an && Math.abs(q[1] - b) < fs * .9 ? 3 : 0), 0) + sep.reduce((n, o) => n + (Math.abs(o.x - a) < r * .8 + an && Math.abs(o.y - b) < r + fs * .3 && Math.hypot(o.x - x, o.y - y) > 1 ? 1 : 0), 0);
      const ant = this.lado[id] || 0; let l = ant, mj = choca(op[ant]); if (mj) op.forEach((o, k) => { const v = choca(o); if (v < mj) { mj = v; l = k; } }); this.lado[id] = l; const [xx, yy] = op[l]; caj.push([xx, yy, an]); c.lineWidth = fs * .26; c.strokeStyle = '#000000c8'; c.strokeText(t, xx, yy); c.fillStyle = id === cer ? '#ffe14a' : i ? '#d9ecff' : '#fff'; c.fillText(t, xx, yy); });
    this.balon(c, X(this.b.x), Y(this.b.y), W * .0155);
  }
}
const FI = 1.618034, NV = Math.hypot(1, FI), VERT = [[0, 1, FI], [0, -1, FI], [0, 1, -FI], [0, -1, -FI], [1, FI, 0], [-1, FI, 0], [1, -FI, 0], [-1, -FI, 0], [FI, 0, 1], [-FI, 0, 1], [FI, 0, -1], [-FI, 0, -1]].map(v => v.map(x => x / NV));
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
function colores(p) { const [a, b] = p.eq.map(e => K.C(e.c)), d = (x, y) => { const u = rgb(x), v = rgb(y); return Math.abs(u[0] - v[0]) + Math.abs(u[1] - v[1]) + Math.abs(u[2] - v[2]); }; let v = [b.c1, b.c2]; if (d(a.c1, b.c1) < 170) v = d(a.c1, b.c2) >= 170 ? [b.c2, b.c1] : d(a.c1, '#111111') > d(a.c1, '#ffffff') ? ['#111111', '#ffffff'] : ['#ffffff', '#111111']; return [[a.c1, a.c2], v]; }
root.Match = { frase, Campo, nom, corto, reparte };
})(window);
