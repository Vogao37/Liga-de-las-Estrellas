/* Motor del juego. No toca la pantalla: se puede ejecutar con Node (ver tests/). */
(function (root) {
'use strict';
const DATA = typeof module !== 'undefined' ? require('./data.js') : root.DATA, creaVida = typeof module !== 'undefined' ? require('./vida.js') : root.Vida, creaAlma = typeof module !== 'undefined' ? require('./alma.js') : root.Alma, creaRetos = typeof module !== 'undefined' ? require('./retos.js') : root.Retos, PRECIOS = typeof module !== 'undefined' ? require('./precios.js') : root.PRECIOS;
const POS = ['POR', 'LD', 'LI', 'DFC', 'MCD', 'MC', 'MP', 'MD', 'MI', 'ED', 'EI', 'DC'];
const ATR = ['Velocidad', 'Resistencia', 'Agresividad', 'Calidad', 'Remate', 'Regate', 'Pase', 'Tiro', 'Entradas', 'Portero'];
const LINEA = [0, 1, 1, 1, 2, 2, 2, 2, 2, 3, 3, 3];

/* ---------- utilidades ---------- */
let G = null;
let semilla = (Date.now() ^ 0x5bd1e995) >>> 0;
function rnd() {
  semilla = (semilla + 0x6D2B79F5) >>> 0;
  let t = semilla;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const pick = a => a[Math.floor(rnd() * a.length)];
const lim = (x, a, b) => Math.max(a, Math.min(b, x));
const suma = (a, f) => a.reduce((s, x) => s + f(x), 0);
function baraja(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = ri(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function redondea(x) { if (x <= 0) return 0; const m = Math.pow(10, Math.max(0, Math.floor(Math.log10(x)) - 1)); return Math.round(x / m) * m; }

/* ---------- formaciones: [puesto, x (0 izq - 1 dcha), y (0 portería propia - 1 rival)] ---------- */
const F4 = [[0, .5, .04], [1, .86, .24], [3, .62, .19], [3, .38, .19], [2, .14, .24]];
const F3 = [[0, .5, .04], [3, .76, .2], [3, .5, .17], [3, .24, .2]];
const F5 = [[0, .5, .04], [1, .9, .29], [3, .7, .19], [3, .5, .17], [3, .3, .19], [2, .1, .29]];
const FORM = {
  '4-4-2': F4.concat([[7, .86, .53], [5, .61, .47], [5, .39, .47], [8, .14, .53], [11, .62, .8], [11, .38, .8]]),
  '4-3-3': F4.concat([[4, .5, .4], [5, .7, .52], [5, .3, .52], [9, .84, .76], [11, .5, .83], [10, .16, .76]]),
  '4-2-3-1': F4.concat([[4, .62, .4], [4, .38, .4], [9, .85, .64], [6, .5, .62], [10, .15, .64], [11, .5, .84]]),
  '4-5-1': F4.concat([[7, .88, .54], [5, .68, .49], [4, .5, .4], [5, .32, .49], [8, .12, .54], [11, .5, .82]]),
  '4-4-1-1': F4.concat([[7, .86, .52], [5, .61, .45], [5, .39, .45], [8, .14, .52], [6, .5, .66], [11, .5, .84]]),
  '3-5-2': F3.concat([[7, .9, .5], [5, .68, .48], [4, .5, .38], [5, .32, .48], [8, .1, .5], [11, .62, .8], [11, .38, .8]]),
  '3-4-3': F3.concat([[7, .88, .5], [5, .61, .45], [5, .39, .45], [8, .12, .5], [9, .82, .76], [11, .5, .83], [10, .18, .76]]),
  '5-3-2': F5.concat([[5, .72, .5], [4, .5, .42], [5, .28, .5], [11, .62, .8], [11, .38, .8]]),
  '5-4-1': F5.concat([[7, .84, .53], [5, .61, .47], [5, .39, .47], [8, .16, .53], [11, .5, .82]])
};
/* Dibujo propio del usuario: cada jugador donde él lo ponga. FORM.Propia lo devuelve como uno más, sin salir en las listas */
Object.defineProperty(FORM, 'Propia', { get: () => G && G.dib ? G.dib.d : FORM['4-4-2'], enumerable: false });
const puestoDe = (x, y) => y < .36 && x < .2 ? 2 : y < .36 && x > .8 ? 1 : y < .3 ? 3 : y < .435 && x >= .28 && x <= .72 ? 4 : y < .36 ? 3 : x < .28 ? y < .6 ? 8 : 10 : x > .72 ? y < .6 ? 7 : 9 : y < .56 ? 5 : y < .72 ? 6 : 11;
function mueveSitio(t, i, x, y) { // lleva al titular i a cualquier parte del campo; devuelve un aviso si no se puede
  if (!i) return 'El portero no sale de su área.'; const d = FORM[t.f].map(q => q.slice()), n = l => d.filter(q => l.includes(q[0])).length; x = lim(x, .05, .95); y = lim(y, .11, .9); d[i] = [puestoDe(x, y), Math.round(x * 100) / 100, Math.round(y * 100) / 100];
  if (n([1, 2, 3]) < 2) return 'Deja al menos a 2 jugadores atrás.'; if (n([1, 2, 3]) > 6) return 'Como mucho, 6 defensas.'; if (n([9, 10, 11]) > 5) return 'Como mucho, 5 delanteros.';
  G.dib = { d, b: t.f === 'Propia' ? G.dib.b : t.f }; t.f = 'Propia'; return '';
}
const nomDib = t => { if (t.f !== 'Propia') return t.f; const n = l => FORM.Propia.filter(q => l.includes(q[0])).length, a = n([1, 2, 3]), c = n([9, 10, 11]); return `${a}-${10 - a - c}-${c} propio`; };
const PESO = [ // [defensa, medio, ataque] que aporta cada puesto
  [0, 0, 0], [.85, .3, .15], [.85, .3, .15], [1, .12, .03], [.55, .85, .1], [.3, 1, .25], [.08, .8, .6],
  [.25, .75, .45], [.25, .75, .45], [.08, .45, .85], [.08, .45, .85], [.02, .2, 1]];
const REFP = [4.7, 4.2, 3.7];

/* Lo que aporta un jugador según el punto exacto donde juega: por el centro y por la banda, de atrás adelante */
const COLC = [[.18, 3], [.39, 4], [.49, 5], [.63, 6], [.82, 11]], COLB = [[.25, 1], [.52, 7], [.74, 9]], APO = new WeakMap();
function aporta(q) {
  if (!q[0]) return PESO[0]; let w = APO.get(q); if (w) return w; const col = l => { const y = lim(q[2], l[0][0], l[l.length - 1][0]); let i = 0; while (i < l.length - 2 && y > l[i + 1][0]) i++; const u = (y - l[i][0]) / (l[i + 1][0] - l[i][0]); return PESO[l[i][1]].map((a, k) => a * (1 - u) + PESO[l[i + 1][1]][k] * u); };
  const b = lim((Math.abs(q[1] - .5) - .22) / .1, 0, 1), C1 = col(COLC), B1 = col(COLB); w = C1.map((a, k) => a * (1 - b) + B1[k] * b); APO.set(q, w); return w;
}
/* Sitio ideal de cada jugador: parte del centro de su puesto y se desplaza según sus cualidades, comparadas con las normales de ese puesto.
   REFA: diferencia media de cada atributo con la media del jugador, por puesto (velocidad, resistencia, agresividad, calidad, remate, regate, pase, tiro, entradas) */
const SITIO = [[.5, .04], [.86, .25], [.14, .25], [.5, .19], [.5, .39], [.5, .49], [.5, .63], [.87, .52], [.13, .52], [.84, .73], [.16, .73], [.5, .81]], ANCHO = [0, 0, 0, .24, .13, .2, .13, 0, 0, 0, 0, .14];
const REFA = [0, [6, 4, -3, -6, -20, -3, -5, -18, -3], [6, 4, -3, -6, -20, -3, -5, -18, -3], [-7, -2, 1, -11, -22, -17, -13, -28, 0], [-6, 3, 1, -2, -17, -4, -5, -13, -2], [-2, 3, -3, 1, -12, 0, -1, -5, -7], [2, -3, -14, 1, -10, 2, -2, -3, -23], [9, -2, -17, -3, -12, 2, -5, -5, -28], [9, -2, -17, -3, -12, 2, -5, -5, -28], [9, -4, -16, -2, -8, 4, -4, -2, -31], [9, -4, -16, -2, -8, 4, -4, -2, -31], [2, -3, -11, -5, -1, -2, -14, 0, -40]];
// [atributo, cuánto lo mueve hacia delante, por qué si es mucho, por qué si es poco]
const DEL = { 1: [[0, .04, 'es rápido para subir', 'es lento y le cogen la espalda'], [5, .03, 'desborda por fuera', 'sufre si tiene que regatear'], [8, -.045, 'su fuerte es defender', 'defiende justo y luce más arriba']], 3: [[0, .035, 'corre y puede defender lejos del área', 'es lento: mejor cerca del área'], [6, .02, 'saca bien el balón', 'el balón le quema'], [8, -.015, 'manda dentro del área', 'le cuesta en el cuerpo a cuerpo']], 5: [[4, .035, 'tiene llegada y gol', 'le falta remate'], [7, .025, 'tira bien de lejos', 'no tiene tiro'], [5, .025, 'se va de su par', 'no es de regate'], [8, -.05, 'roba muchos balones', 'defiende poco y luce más arriba']], 9: [[4, .04, 'es un rematador', 'le falta remate'], [7, .03, 'tiene mucho tiro', 'no tiene tiro'], [6, -.035, 'le gusta bajar a combinar', 'lo suyo es la profundidad']], 11: [[4, .035, 'vive del área', 'no es un rematador puro'], [0, .025, 'ataca el espacio', 'es lento para correr al espacio'], [6, -.04, 'baja a combinar', 'pasa mal y rinde junto a la portería'], [5, -.02, 'le gusta encarar desde atrás', 'no es de regate']] };
const FUERA = [[0, .035, 'con campo para correr', 'no tiene velocidad para la banda'], [6, .03, 'centra bien', 'no es de centrar'], [7, -.035, 'busca el tiro desde dentro', 'no tiene tiro para irse dentro'], [3, -.02, 'por dentro aprovecha su calidad', 'por dentro le falta calidad']];
const GRUPO = [0, 1, 1, 3, 5, 5, 5, 5, 5, 9, 9, 11], TOPE = [0, .1, .1, .06, .07, .09, .09, .1, .1, .1, .1, .09];
function ideal(p, s) { // {x0, x1, y}: franja donde más rinde jugando de s, y los motivos
  const r = k => lim((p.at[k] - p.me - REFA[s][k]) / 12, -1, 1), su = l => l.map(([k, m, a, b]) => [r(k) * m, r(k) > 0 ? a : b, r(k) > .15]), v = su(DEL[GRUPO[s]]), y = SITIO[s][1] + lim(suma(v, a => a[0]) * 1.5, -TOPE[s], TOPE[s]); let [x] = SITIO[s];
  if (!ANCHO[s]) { const h = su(FUERA), ca = !!p.z === (x > .5); h.push([ca ? -.03 : .015, ca ? 'a pie cambiado encara hacia dentro' : 'por su pie llega a la línea y centra', 1]); const o = lim(suma(h, a => a[0]) * 1.5, -.09, .06); x += x > .5 ? o : -o; return { x0: x, x1: x, y, v, h }; }
  const tira = [p.pos, ...p.alt].reduce((a, z) => a + ([1, 7, 9].includes(z) ? 1 : [2, 8, 10].includes(z) ? -1 : 0), p.z ? -1 : 0), a = ANCHO[s]; return { x0: tira > 0 ? .5 : .5 - a, x1: tira < 0 ? .5 : .5 + a, y, v, h: [] };
}
const lejos = (o, x, y) => { const dx = (x < o.x0 ? o.x0 - x : x > o.x1 ? x - o.x1 : 0) * .72, dy = y - o.y; return dx * dx + dy * dy; };
const IDE = new Map(); // los ideales cambian muy poco: se guardan mientras no cambien la media ni los atributos
function ideales(p) { const k = p.at.join() + p.me + p.pos + p.alt + p.z, m = IDE.get(p.id); if (m && m.k === k) return m.l; const l = SITIO.map((_, s) => s ? ideal(p, s) : null); if (IDE.size > 400) IDE.clear(); IDE.set(p.id, { k, l }); return l; }
function mejorRol(p, x, y) { const l = ideales(p); let b = 1, m = 0; for (let s = 1; s < 12; s++) { const v = factorRol(p, s) * (1.035 - 6 * lejos(l[s], x, y)); if (v > m) { m = v; b = s; } } return { f: Math.max(.55, m), s: b, o: l[b] }; }
/* 1 = rinde al 100 %. s es un puesto o un hueco del dibujo [puesto, x, y]: a los tuyos les cuenta el punto exacto del campo */
const factorPos = (p, s) => !Array.isArray(s) ? factorRol(p, s) : p.c !== G.yo || !p.pos || !s[0] ? factorRol(p, s[0]) : mejorRol(p, s[1], s[2]).f;
/* Dibujos propios: quien juega encima de un compañero le estorba, y una banda sin nadie se paga */
const EST = new WeakMap();
function estorbo(d) {
  let e = EST.get(d); if (e) return e; const n = d.map(() => 1), par = []; for (let i = 1; i < d.length; i++) for (let j = i + 1; j < d.length; j++) { const m = Math.hypot((d[i][1] - d[j][1]) * .85, d[i][2] - d[j][2]); if (m < .13) { const q = 1 - (.13 - m) * 1.3; n[i] *= q; n[j] *= q; par.push([i, j]); } }
  const l = d.slice(1).map(q => q[1]), ban = [lim((Math.min(...l) - .25) * .3, 0, .06), lim((.75 - Math.max(...l)) * .3, 0, .06)]; const cen = Math.max(0, 2 - d.slice(1).filter(q => Math.abs(q[1] - .5) < .27 && q[2] < .33).length) * .035; e = { n, par, ban, cen }; EST.set(d, e); return e;
}
function sitio(t, i) { // cómo le sienta a un titular el punto donde está, con su porqué
  const q = FORM[t.f][i], p = J(t.xi[i]); if (!p) return null; if (!i || !p.pos) return { f: factorPos(p, q), x: '', pisa: [] };
  const m = mejorRol(p, q[1], q[2]), e = estorbo(FORM[t.f]), pisa = e.par.filter(a => a.includes(i)).map(a => J(t.xi[a[0] === i ? a[1] : a[0]])).filter(Boolean), propio = factorRol(p, m.s) >= .95, o = propio ? m.o : ideales(p)[p.pos], dy = o.y - q[2], dx = q[1] < o.x0 ? o.x0 - q[1] : q[1] > o.x1 ? o.x1 - q[1] : 0, l = [], por = (v, g) => (v.filter(a => a[0] * g > .004).sort((a, b) => (b[0] - a[0]) * g)[0] || [])[1];
  let w = ''; if (Math.abs(dy) > .035) { l.push(dy > 0 ? 'más adelante' : 'más atrás'); w = por(o.v, dy); }
  if (Math.abs(dx) > .04) { const b = SITIO[propio ? m.s : p.pos][0], fu = b === .5 ? 0 : b > .5 ? dx : -dx; l.push(fu > 0 && Math.abs(q[1] - b) < .3 ? 'más pegado a la banda' : fu < 0 && Math.abs(q[1] - b) < .3 ? 'más por dentro' : dx > 0 ? 'más a la derecha' : 'más a la izquierda'); if (!w || Math.abs(dx) > Math.abs(dy) * 1.5) w = !fu && p.z && dx < 0 ? 'es zurdo' : o.h.length && fu ? por(o.h, fu) || w : w; }
  const av = suma(o.v, a => a[0]), bueno = (o.v.filter(a => a[2] && a[0] * av > 0).sort((a, b) => Math.abs(b[0]) - Math.abs(a[0]))[0] || [])[1], x = !propio ? `No es su zona: es ${POS[p.pos]}. Le irá mejor ${l.join(' y ') || 'en su puesto'}.` : l.length ? `Rendiría mejor ${l.join(' y ')}${w ? `: ${w}` : ''}.` : `Está en su sitio${bueno ? `: ${bueno}` : ''}.`;
  return { f: m.f * e.n[i], s: m.s, pisa, x: x + (pisa.length ? ` Se pisa con ${pisa.map(a => a.n).join(' y ')}: apártalos un poco.` : '') + (cansa(p, q) > 1.08 ? ' Aquí correrá más y se cansará antes.' : '') };
}
const cansa = (p, q) => !p.pos || !q[0] ? 1 : 1 + (1 - Math.min(1, factorPos(p, q))) * .5 + (LINEA[p.pos] === 1 && Math.abs(q[1] - .5) > .26 && q[2] > .32 ? .1 : 0); // fuera de su sitio, o de carrilero, se corre más
function avisosDib(t) { // lo que le falta al dibujo propio
  if (t.f !== 'Propia') return []; const e = estorbo(FORM.Propia), o = [], n = i => J(t.xi[i]) ? J(t.xi[i]).n : 'un hueco'; if (e.ban[0] > .008) o.push('La banda izquierda está vacía: por ahí os entrarán.'); if (e.ban[1] > .008) o.push('La banda derecha está vacía: por ahí os entrarán.'); if (e.cen) o.push(e.cen > .05 ? 'No hay centrales: el área queda sola.' : 'Solo hay un central: el área queda desprotegida.');
  e.par.forEach(([i, j]) => o.push(`${n(i)} y ${n(j)} se pisan: sepáralos.`)); return o;
}
function prueba(t, i, x, y) { // qué pasaría si el titular i jugase ahí, sin tocar nada
  const f = t.f, d = G.dib, er = mueveSitio(t, i, x, y), r = { er }; if (!er) { r.l = lineas(t.xi, t.f); r.f = factorPos(J(t.xi[i]), FORM.Propia[i]) * estorbo(FORM.Propia).n[i]; } t.f = f; G.dib = d; return r;
}
function mejorSitio(t, i, r) { // el mejor punto para él sin estorbar; r: sin alejarse más que eso
  const p = J(t.xi[i]), d = FORM[t.f].map(q => q.slice()), [, x0, y0] = d[i]; let m = null; if (!p || !i || !p.pos) return null;
  for (let x = .06; x < .95; x += .02) for (let y = .12; y < .9; y += .02) { const u = Math.hypot((x - x0) * .8, y - y0); if (r && u > r) continue; let v = mejorRol(p, x, y).f; d.forEach((q, j) => { if (j && j !== i) { const g = Math.hypot((x - q[1]) * .85, y - q[2]); if (g < .13) v *= 1 - (.13 - g) * 2.6; } }); v -= u * .004; if (!m || v > m[0]) m = [v, x, y]; } return m;
}
function ajusta(t) { // el segundo entrenador retoca a cada uno alrededor de donde está, sin cambiar el dibujo
  let n = 0; for (let k = 0; k < 2; k++) for (let i = 1; i < 11; i++) { const q = FORM[t.f][i], m = mejorSitio(t, i, .11); if (m && Math.hypot(m[1] - q[1], m[2] - q[2]) > .025 && puestoDe(m[1], m[2]) === q[0] && !mueveSitio(t, i, m[1], m[2])) n++; } return n;
}
function factorRol(p, s) { // rendimiento en un puesto, en general. Con partidos en un puesto nuevo se va adaptando
  const f = factorBase(p, s), n = p.ap && s !== 0 && p.pos !== 0 && p.ap[s] || 0; return n && f < .98 ? f + (.98 - f) * Math.min(1, n / APRENDE) : f;
}
const APRENDE = 18;
function factorBase(p, s) {
  if (p.pos === s) return 1;
  if ((p.pos === 0) !== (s === 0)) return .35;
  if (p.alt.includes(s)) return .98;
  const par = [p.pos, s].sort((a, b) => a - b).join();
  const cerca = { '1,2': .9, '1,3': .88, '2,3': .88, '3,4': .88, '4,5': .95, '5,6': .94, '4,6': .87, '7,9': .97, '8,10': .97, '7,8': .93, '9,10': .94, '6,7': .92, '6,8': .92, '1,7': .9, '2,8': .9, '6,11': .9, '9,11': .91, '10,11': .91, '6,9': .92, '6,10': .92, '5,7': .89, '5,8': .89 };
  return cerca[par] || (Math.abs(LINEA[p.pos] - LINEA[s]) <= 1 ? .8 : .7);
}
const nivel = (p, s) => p.me * factorPos(p, s) * (.82 + .18 * p.en / 100) * (.96 + .06 * p.mo / 100) * (1 + (p.fo || 0) * .012) * (1 + (p.an || 0) * .016) * (p.vi ? .97 : 1);

/* ---------- jugadores ---------- */
const J = id => G.jug[id];
const C = id => G.clubes[id];
const L = id => G.comp[id];
const edad = p => { const f = fechaDe(G.sem), n = String(p.dob); let e = f.getFullYear() - +n.slice(0, 4); const md = (f.getMonth() + 1) * 100 + f.getDate(); if (md < +n.slice(4)) e--; return e; };
function fechaDe(sem, slot) { const d = new Date(G.anyo, 7, 15); d.setDate(d.getDate() - (d.getDay() + 1) % 7 + sem * 7 - (slot === 0 ? 3 : 0)); return d; }
/* Valor de mercado. Los jugadores reales parten del de Transfermarkt (precios.js, en el orden de data.js) y desde ahí sube o baja con su media, su edad
   y su forma. Los inventados salen de una regresión sobre los mismos datos: curva de edad por tramos y media, sin pasar de unos 260 millones. */
const EDV = [17, 19, 21, 23, 25, 27, 29, 31, 33, 35, 38], CUV = [13.318, 12.701, 12.361, 12.266, 12.123, 11.95, 11.651, 11.392, 11.255, 11.012, 11.022];
function tasa(me, e, por) {
  e = lim(e, 17, 38); let i = 0; while (i < EDV.length - 2 && e > EDV[i + 1]) i++; const q = (e - EDV[i]) / (EDV[i + 1] - EDV[i]), x = (me - 60) / 10;
  const v = Math.exp(CUV[i] * (1 - q) + CUV[i + 1] * q + 2.252 * x + .094 * x * x + .339 * x * Math.max(0, 24 - e) / 5 - .541 * x * Math.max(0, e - 30) / 4 - (por ? .276 : 0)); return v > 6e7 ? 6e7 + 2e8 * (1 - Math.exp((6e7 - v) / 25e7)) : v;
}
const INI = []; DATA.jug.forEach(l => l.forEach(d => { const n = d[2]; INI.push([n, d[6], d[3], 2026 - Math.floor(n / 1e4) - (n % 1e4 > 718 ? 1 : 0)]); })); // cómo era cada jugador real en julio de 2026: nacimiento, media, puesto y edad
function valor(p) {
  const e = edad(p), d = INI[p.id], fo = 1 + (p.fo || 0) * .012; if (d && d[0] === p.dob && PRECIOS[p.id]) return redondea(Math.min(3e8, PRECIOS[p.id] * tasa(p.me, e, d[2] === 0) / tasa(d[1], d[3], d[2] === 0) * fo));
  return redondea(tasa(p.me, e, p.pos === 0) * (e < 24 ? Math.exp(lim(p.pot - p.me - (24 - e) * 1.6, -8, 10) * .05) : 1) * fo);
}
const sueldoRef = p => redondea(45000 * Math.exp(.2 * (p.me - 60)));
const plantilla = c => G.idx[c].map(J);
function reindexa() { G.idx = G.clubes.map(() => []); G.jug.forEach(p => { if (p && p.c >= 0) G.idx[p.c].push(p.id); }); }
function mueve(p, c) { if (p.c === G.yo && c !== G.yo && p.c >= 0) { A.seva(p); V.adios(p); } if (c === G.yo && p.c >= 0 && p.c !== c) p.exc = p.c; else if (c !== G.yo) delete p.exc; delete p.prom; delete p.esp; p.bq = 0; if (p.c >= 0) { const a = G.idx[p.c]; a.splice(a.indexOf(p.id), 1); const t = C(p.c).tac; if (t) { t.xi = t.xi.map(i => i === p.id ? -1 : i); t.sup = t.sup.filter(i => i !== p.id); } } p.c = c; if (c >= 0) G.idx[c].push(p.id); }
/* ---------- disciplina: cada competición lleva su cuenta ----------
   L liga · C copa · E Europa. p.ta amarillas del ciclo, p.sa partidos pendientes, p.san total pendiente (para mostrar). */
const ambito = comp => { const c = typeof comp === 'string' ? L(comp) : comp; return !c ? 'L' : c.tipo === 'euro' ? 'E' : c.tipo === 'copa' ? 'C' : c.tipo === 'torneo' ? 'V' : 'L'; };
const pais = p => p.c >= 0 ? C(p.c).p : 'España';
/* Ámbitos cuya sanción afecta a este partido: en Inglaterra las rojas valen para liga y copa */
const claves = (p, a) => a === 'C' && pais(p) === 'Inglaterra' ? ['C', 'L'] : [a];
const sancion = (p, comp) => p.sa ? suma(claves(p, ambito(comp)), k => p.sa[k] || 0) : 0;
const disponible = (p, comp) => !p.les && !p.per && !sancion(p, comp || (p.c >= 0 ? C(p.c).l : ''));
/* Partidos que caen al llegar a n amarillas en un ámbito (0 = ninguno) */
function castigo(pa, a, n, l, jor) {
  if (a === 'E') return n >= 4 && n % 2 === 0 ? 1 : 0;                                  // UEFA 26/27: 4.ª, 6.ª, 8.ª…
  if (a === 'C') return n % (pa === 'España' ? 3 : 2) === 0 ? 1 : 0;                   // Copa del Rey: ciclos de 3
  if (pa === 'Inglaterra') return n === 5 && jor <= 19 ? 1 : n === 10 && jor <= (l === 'EN2' ? 37 : 32) ? 2 : n === 15 ? 3 : 0;
  if (pa === 'Italia') return [5, 10, 14, 17].includes(n) || n >= 19 ? 1 : 0;
  return n % 5 === 0 ? 1 : 0;                                                          // España, Alemania y resto
}
const jornada = l => { const c = L(l); if (!c || !c.tab) return 0; return Math.max(...c.tab.map(f => f.pj)); };
const apercibido = (p, comp) => { const a = ambito(comp), n = (p.ta && p.ta[a] || 0) + 1; return !!castigo(pais(p), a, n, p.c >= 0 ? C(p.c).l : '', jornada(p.c >= 0 ? C(p.c).l : '') + 1); };
const norma = (l) => { const x = C(G.yo).p; return { L: x === 'Inglaterra' ? '5 amarillas antes de la jornada 19: 1 partido · 10 antes de la ' + (l === 'EN2' ? 37 : 32) + ': 2 · 15: 3' : x === 'Italia' ? '1 partido a las 5, 10, 14, 17 y 19 amarillas, y después con cada una' : '1 partido cada 5 amarillas', C: `1 partido cada ${x === 'España' ? 3 : 2} amarillas`, E: '1 partido a la 4.ª amarilla, 6.ª, 8.ª…; se borran tras los cuartos' }; };
const totalSan = p => { p.san = p.sa ? suma(Object.values(p.sa), x => x) : 0; };
function sanciona(p, k, n) { p.sa = p.sa || {}; p.sa[k] = (p.sa[k] || 0) + n; totalSan(p); }
/* Roja directa: [motivo, peso, partidos en España, Inglaterra, UEFA y resto] */
const ROJAS = [['ocasión manifiesta de gol', 34, [1, 1], [1, 1], [1, 1], [1, 1]], ['entrada violenta', 34, [2, 3], [3, 3], [2, 3], [2, 3]], ['agresión', 11, [4, 5], [3, 3], [3, 4], [3, 4]], ['insultos al árbitro', 11, [2, 4], [2, 2], [2, 3], [2, 3]], ['mano que evita un gol', 10, [1, 1], [1, 1], [1, 1], [1, 1]]];
const AMARILLAS = ['entrada a destiempo', 'agarrón', 'cortar un contraataque', 'protestar', 'mano', 'perder tiempo', 'juego brusco', 'simular una falta'];
/* VAR en las primeras divisiones; en 1ª RFEF, la revisión en vídeo a petición del banquillo (FVS) */
const CONVAR = ['ES1', 'ES2', 'EN1', 'IT1', 'IT2', 'DE1', 'DE2', 'FR1', 'PT1', 'NL1', 'BE1', 'TR1', 'SC1', 'SA1', 'AR1', 'US1', 'MX1', 'CH', 'EL', 'PES2', 'PEN2'];
const revision = (comp, m) => /^P?ES3/.test(comp.id) ? 'FVS' : CONVAR.includes(comp.id) || comp.tipo === 'copa' && m.k !== undefined && comp.cal.length - m.k <= 4 ? 'VAR' : '';
/* ---------- dorsales: únicos dentro de cada club; el mejor de cada puesto elige primero ---------- */
const DORS = [[1, 13, 25, 30], [2, 22, 12, 24], [3, 23, 18, 12], [4, 5, 15, 24, 14], [6, 16, 14, 21], [8, 20, 14, 18], [10, 20, 21, 8], [7, 17, 19, 22], [11, 21, 18, 23], [7, 17, 11, 19], [11, 21, 7, 19], [9, 19, 18, 29]];
function dorsal(p) {
  if (p.c < 0) return ''; if (p.dc === p.c && p.dor) return p.dor;
  const l = plantilla(p.c).sort((a, b) => b.me - a.me || a.id - b.id), u = new Set(l.filter(q => q.dc === q.c).map(q => q.dor)), real = root.DORSALES || {};
  l.forEach(q => { const d = real[q.id]; if (q.dc !== q.c && d && d[0] === q.c && !u.has(d[1])) { q.dor = d[1]; q.dc = q.c; u.add(q.dor); } });
  l.forEach(q => { if (q.dc === q.c) return; let n = DORS[q.pos].find(x => !u.has(x)); for (let i = 2; !n; i++) if (!u.has(i) && i !== 13) n = i; q.dor = n; q.dc = q.c; u.add(n); });
  return p.dor;
}
function fuerzaClub(c) { const m = plantilla(c).map(p => p.me).sort((a, b) => b - a).slice(0, 14); return m.length ? suma(m, x => x) / m.length - Math.max(0, 14 - m.length) : 50; }

function nuevoJugador(o) {
  const p = Object.assign({ id: G.jug.length, c: -1, alt: [], z: 0, en: 100, mo: 70, les: 0, lesT: '', san: 0, am: 0, g: 0, as: 0, pj: 0, nt: 0, tv: 0 }, o);
  G.jug.push(p); return p;
}
function contrato(p, anyos) { p.ct = G.anyo + 1 + (anyos === undefined ? ri(0, 3) : anyos - 1); p.su = redondea(sueldoRef(p) * (.85 + rnd() * .3)); p.cl = redondea(valor(p) * (1.8 + rnd() * 1.2)); }
const PERFIL = [[-22, -30, -30, -12, -45, -45, -20, -30, -48, 0], [6, 5, 0, -3, -18, 0, -2, -12, 0, -55], [6, 5, 0, -3, -18, 0, -2, -12, 0, -55], [-6, 0, 6, -6, -12, -12, -8, -18, 3, -55], [-4, 5, 5, 2, -14, -3, 2, -5, 0, -55], [-1, 5, 0, 3, -8, 1, 3, 0, -5, -55], [2, 0, -6, 4, 0, 4, 3, 3, -20, -55], [8, 3, -5, 1, -4, 5, 1, 0, -18, -55], [8, 3, -5, 1, -4, 5, 1, 0, -18, -55], [9, 0, -6, 1, -1, 6, 0, 1, -25, -55], [9, 0, -6, 1, -1, 6, 0, 1, -25, -55], [2, 0, 0, -2, 4, 0, -10, 3, -32, -55]];
let bolsa = null;
function nombreAzar(nac) {
  if (!bolsa) {
    bolsa = {};
    DATA.jug.forEach(l => l.forEach(j => { const t = j[0].split(' '); if (t.length === 2 && t[0].length > 2 && t[1].length > 2) { const b = bolsa[j[1]] || (bolsa[j[1]] = [[], []]); b[0].push(t[0]); b[1].push(t[1]); } }));
  }
  let b = bolsa[nac]; if (!b || b[0].length < 8) b = bolsa[DATA.nac.indexOf('España')];
  return pick(b[0]) + ' ' + pick(b[1]);
}
function nacTipica(c) { const l = G.idx[c]; if (rnd() < .75 && l.length) { const n = {}; l.forEach(i => n[J(i).nac] = (n[J(i).nac] || 0) + 1); return +Object.keys(n).sort((a, b) => n[b] - n[a])[0]; } return l.length ? J(pick(l)).nac : DATA.nac.indexOf('España'); }
function joven(c, e, me, pot, pos, nac) {
  if (pos === undefined) pos = pick([0, 1, 2, 3, 3, 4, 5, 5, 6, 7, 8, 9, 10, 11, 11]);
  if (nac === undefined) nac = nacTipica(c);
  const f = fechaDe(G.sem);
  return nuevoJugador({ c: -3, n: nombreAzar(nac), nac, inv: 1, dob: (f.getFullYear() - e - 1) * 10000 + ri(f.getMonth() + 2 > 12 ? 1 : f.getMonth() + 2, 12) * 100 + ri(1, 28), pos, z: rnd() < .24 ? 1 : 0, me, pot: Math.max(me, pot), at: PERFIL[pos].map(d => lim(me + d + ri(-6, 6), 5, 95)) });
}
function completa(c, min) { // garantiza una plantilla jugable con canteranos
  const l = plantilla(c), f = Math.max(50, fuerzaClub(c)), por = l.filter(p => p.pos === 0).length;
  const mete = pos => { const p = joven(c, ri(17, 21), Math.round(f - ri(5, 11)), Math.round(f + ri(-6, 6)), pos); contrato(p, ri(2, 4)); mueve(p, c); };
  for (let i = por; i < (c === G.yo ? 2 : 3); i++) mete(0);
  const cupo = [[1, 2], [2, 2], [3, 4], [5, 3], [11, 2]];
  cupo.forEach(([pos, n]) => { const hay = plantilla(c).filter(p => p.pos === pos || (pos === 5 && LINEA[p.pos] === 2) || (pos === 11 && LINEA[p.pos] === 3)).length; for (let i = hay; i < n; i++) mete(pos); });
  while (G.idx[c].length < (min || 20)) mete(undefined);
}

/* ---------- economía de referencia ---------- */
const TVB = { ES1: 48e6, ES2: 7e6, ES3A: 3.5e5, ES3B: 3.5e5, EN1: 115e6, EN2: 11e6, IT1: 42e6, IT2: 6e6, DE1: 46e6, DE2: 11e6, FR1: 24e6, FR2: 5e6, SA1: 16e6, US1: 12e6, MX1: 12e6, AR1: 8e6, SC1: 5e6 };
const ENT = { ES1: 42, ES2: 21, ES3A: 12, ES3B: 12, EN1: 55, EN2: 32, IT1: 38, IT2: 18, DE1: 36, DE2: 22, FR1: 32, FR2: 15 };
const tvBase = c => (TVB[c.l] || 8e6) * lim(Math.exp((c.f0 - (G.fl[c.l] || c.f0)) * .1), .55, 3);
/* Dificultad: 0 fácil, 1 normal, 2 difícil. Cambia las ocasiones de tu equipo y del rival, la paciencia de la directiva y los precios */
const DIF = [['Fácil', .1, .55, .88], ['Normal', 0, 1, 1], ['Difícil', -.1, 1.25, 1.1]], dif = () => DIF[G.dif === undefined ? 1 : G.dif];
const precioRef = c => Math.round((ENT[c.l] || 24) * lim(1 + (c.f0 - (G.fl[c.l] || c.f0)) * .035, .7, 1.7));
const fichas = c => suma(G.idx[c], i => J(i).su);
function mediasLiga() { G.fl = {}; G.ligas.forEach(l => { const t = L(l.id).eq; G.fl[l.id] = suma(t, c => C(c).f0) / t.length; }); }

/* ---------- creación de partida ---------- */
function nueva(o) {
  semilla = (o.semilla || Date.now()) >>> 0;
  G = { v: 1, anyo: 2026, sem: -4, slot: 0, modo: o.modo, man: { n: o.nombre, pres: o.modo === 'pro' ? 15 : 60, hist: [] }, yo: -1, clubes: [], jug: [], idx: [], comp: {}, ligas: DATA.ligas.map(l => Object.assign({}, l)), not: [], of: [], neg: {}, seg: [], pre: [], pal: [], fl: {} };
  DATA.clubes.forEach((d, i) => { G.clubes.push({ id: i, n: d[0], l: d[1], p: d[2], c1: d[3], c2: d[4], e: d[5], a: d[6], padre: d[7], pres: 0 }); G.idx.push([]); });
  DATA.jug.forEach((l, c) => l.forEach(d => {
    const p = nuevoJugador({ n: d[0], nac: d[1], dob: d[2], pos: d[3], alt: d[4], z: d[5], me: d[6], at: d.slice(7), c });
    G.idx[c].push(p.id);
    const e = edad(p);
    p.pot = lim(Math.round(p.me + (e < 26 ? (26 - e) * (.5 + rnd() * 1.5) * (90 - p.me) / 25 : 0)), p.me, 96);
    contrato(p);
  }));
  dobles().forEach(id => { const p = J(id); G.idx[p.c] = G.idx[p.c].filter(x => x !== id); G.jug[id] = null; });
  G.clubes.forEach(c => { completa(c.id); c.f0 = fuerzaClub(c.id); c.pres = finanzasIA(c); c.tac = tacticaIA(c.id); });
  montaTemporada(clasificaEuropaInicial());
  return G;
}
/* Jugadores que los datos traen dos veces (primer equipo y filial, o con uno y dos apellidos): sobra el del equipo de menos categoría */
function dobles() {
  const g = {}, o = [], L = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z ]/g, ' ').split(' ').filter(Boolean), niv = p => C(p.c).l === 'ES4' ? 9 : nivLiga(C(p.c).l), casa = p => C(p.c).padre >= 0 ? C(p.c).padre : p.c;
  G.jug.forEach(p => { const n = L(p.n), k = [p.dob + '|' + p.nac]; if (n.length > 1) k.push(n.join(' ') + '|' + casa(p)); k.forEach(x => (g[x] = g[x] || []).push([p, n])); });
  Object.values(g).forEach(l => l.forEach(([a, x], i) => l.slice(i + 1).forEach(([b, y]) => { if (a === b || o.includes(a.id) || o.includes(b.id) || Math.abs(a.dob - b.dob) > 20000 || !(x.every(t => y.includes(t)) || y.every(t => x.includes(t)))) return; o.push((niv(b) - niv(a) || a.me - b.me) >= 0 ? b.id : a.id); }))); return o;
}
const finanzasIA = c => redondea(fichas(c.id) * .35 * (.6 + rnd() * .8) + 1e5);

function asume(club) { // el usuario toma el mando de un club
  const c = C(club); G.yo = club; G.of = []; G.neg = {}; G.pre = [];
  const fi = fichas(club), v4 = Math.floor(c.a / 4 / 100) * 100;
  c.caja = redondea(fi * .5 + tvBase(c) * .15 + 3e5);
  c.cj0 = c.caja; c.deuda = 0;
  c.est = { gr: [c.a - 3 * v4, v4, v4, v4], serv: { cesped: 2, parking: 1, bares: 1, tienda: 1, marcador: 1, luz: 2, palcos: c.f0 > 76 ? 2 : 0, ciudad: c.f0 > 78 ? 3 : c.f0 > 70 ? 2 : 1 }, obras: [] };
  c.soc = Math.round(c.a * lim(.8 + (c.f0 - (G.fl[c.l] || c.f0)) * .025, .6, 1.2));
  c.entrada = precioRef(c); c.cuota = Math.round(c.entrada * 9); c.abon = 0;
  c.emp = {}; EMPLEADOS.forEach(e => c.emp[e.id] = { niv: c.f0 > 78 ? 3 : c.f0 > 70 ? 2 : 1, n: nombreAzar(DATA.nac.indexOf('España')) });
  c.merch = {}; MERCH.forEach(m => c.merch[m.id] = { st: Math.round(c.soc * .05 * m.peso), pv: m.pvp, auto: 1 });
  c.ent = { int: 1, foco: 0 };
  c.tv = c.cam = c.val = null; c.ofc = ofertasComerciales(c);
  c.fin = { ing: {}, gas: {}, sem: [] };
  c.tac = tacticaIA(club);
  G.juv = []; const nj = 8; for (let i = 0; i < nj; i++) G.juv.push(juvenil().id);
  G.cap = null; G.conf = 60; G.racha = 0;
  G.obj = objetivo(club);
  if (G.sem < 0 && (!G.comp.CO || !G.comp.CO.eq.includes(club))) nuevaCopa(c.p); // la copa se ve desde el primer día
  if (G.sem >= 0) cierraComerciales(c);
  V.arranca(); noticia('club', `${G.man.n} es el nuevo mánager ${del(c)}. Objetivo de la directiva: ${G.obj.txt}.`);
}
function objetivo(club) {
  const c = C(club), t = L(c.l).eq.slice().sort((a, b) => C(b).f0 - C(a).f0), r = t.indexOf(club) + 1, n = t.length, niv = nivLiga(c.l);
  const quedan = n - (BAJAN[c.l] || 0);
  let o = r <= 2 ? { pos: niv === 1 ? 1 : 2, txt: niv === 1 ? 'ganar la liga' : 'ascenso directo' } : r <= 6 ? niv > 1 ? { pos: 6, txt: 'jugar la promoción de ascenso' } : r <= (PLAZAS[c.l] || 0) * 2 ? { pos: PLAZAS[c.l] * 2, txt: 'clasificarse para Europa' } : { pos: 6, txt: 'acabar entre los 6 primeros' } : r <= n * .6 ? { pos: Math.ceil(n * .6), txt: 'acabar en mitad de tabla' } : { pos: Math.min(quedan, n - 1), txt: BAJAN[c.l] ? 'evitar el descenso' : 'no ser colista' };
  if (niv > 1 && r === 1) o = { pos: 1, txt: 'quedar campeón y ascender' };
  return o;
}
const nivLiga = l => (G.ligas.find(x => x.id === l) || { niv: 4 }).niv;

/* ---------- temporada y calendario ---------- */
const BAJAN = { ES1: 3, ES2: 4, ES3A: 5, ES3B: 5, EN1: 3, IT1: 3, DE1: 3, FR1: 3 };
const SUBEN = { ES2: 3, EN2: 3, IT2: 3, DE2: 3, FR2: 3 };
const PLAZAS = { ES1: 4, EN1: 4, IT1: 4, DE1: 4, FR1: 3, PT1: 2, NL1: 2, BE1: 1, TR1: 1, SC1: 1 };
const FINLIGA = 43, FIN = 45;
function liguilla(eq, vueltas) {
  const t = baraja(eq); if (t.length % 2) t.push(-1);
  const n = t.length, r = [];
  for (let i = 0; i < n - 1; i++) {
    const j = [];
    for (let k = 0; k < n / 2; k++) { let a = t[k], b = t[n - 1 - k]; if (k === 0 ? i % 2 : k % 2) [a, b] = [b, a]; if (a >= 0 && b >= 0) j.push([a, b]); }
    r.push(j); t.splice(1, 0, t.pop());
  }
  return vueltas === 1 ? r : r.concat(r.map(j => j.map(([a, b]) => [b, a])));
}
const filaTabla = c => ({ c, pj: 0, g: 0, e: 0, p: 0, gf: 0, gc: 0, pt: 0, u: '' });
function nuevaLiga(l, eq) {
  const rr = liguilla(eq, eq.length > 24 ? 1 : 2), R = rr.length, p = [], extra = [3, 19, 26, 32];
  const enFinde = Math.min(R, FINLIGA + 1); let iF = 0, iE = 0;
  const reparto = [];
  for (let i = 0; i < R; i++) { // las jornadas que no caben en fin de semana van entre semana
    if (iE < R - enFinde && iF === extra[iE] + 1) { reparto.push([extra[iE] + 1, 0]); iE++; } else { reparto.push([enFinde === 1 ? 0 : Math.round(iF * FINLIGA / (enFinde - 1)), 1]); iF++; }
  }
  rr.forEach((j, i) => j.forEach(([h, a]) => p.push({ w: reparto[i][0], s: reparto[i][1], r: i + 1, h, a })));
  return { id: l.id, n: l.n, tipo: 'liga', eq: eq.slice(), p, R, tab: eq.map(filaTabla), gol: {} };
}
function ordena(comp, tab) { return (tab || comp.tab).slice().sort((a, b) => b.pt - a.pt || (b.gf - b.gc) - (a.gf - a.gc) || b.gf - a.gf || C(b.c).f0 - C(a.c).f0); }
const puesto = club => { const l = L(C(club).l); return l ? ordena(l).findIndex(f => f.c === club) + 1 : 0; };

function clasificaEuropaInicial() {
  const o = {}; Object.keys(PLAZAS).forEach(l => o[l] = G.clubes.filter(c => c.l === l).sort((a, b) => b.f0 - a.f0).map(c => c.id));
  return o;
}
function montaTemporada(orden) {
  G.sem = -4; G.slot = 0; G.fase = {};
  G.comp = {};
  G.ligas.forEach(l => G.comp[l.id] = nuevaLiga(l, G.clubes.filter(c => c.l === l.id).map(c => c.id)));
  mediasLiga();
  const ch = [], uel = [];
  Object.keys(PLAZAS).forEach(l => { ch.push(...orden[l].slice(0, PLAZAS[l])); uel.push(...orden[l].slice(PLAZAS[l], PLAZAS[l] * 2)); });
  const pais = ['Grecia', 'Chequia', 'Ucrania', 'Croacia', 'Chipre', 'Hungría', 'Azerbaiyán', 'Bulgaria', 'Austria', 'Suiza', 'Noruega', 'Suecia', 'Polonia', 'Rumanía'];
  const resto = G.clubes.filter(c => !c.l && pais.includes(c.p)).sort((a, b) => b.f0 - a.f0).map(c => c.id);
  while (ch.length < 36) ch.push(resto.shift());
  while (uel.length < 36) uel.push(resto.shift());
  G.comp.CH = nuevaEuropa('CH', 'Champions League', ch.slice(0, 36));
  G.comp.EL = nuevaEuropa('EL', 'Europa League', uel.slice(0, 36));
}
function nuevaEuropa(id, n, eq) { // fase liga de 36 equipos y 8 jornadas; 1-8 a octavos, 9-24 a la eliminatoria previa
  const s = eq.slice().sort((a, b) => C(b).f0 - C(a).f0), w = [5, 7, 9, 11, 13, 15, 19, 22]; let r;
  for (let t = 0; t < 60; t++) { const x = liguilla(s, 1), m = x.slice(0, 8), mal = suma(m, j => j.filter(([a, b]) => C(a).p === C(b).p).length); if (!r || mal < r[1]) r = [m, mal]; }
  const casa = {}; const c = { id, n, tipo: 'euro', fl: 1, eq: s, p: [], tab: s.map(filaTabla), gol: {}, rondas: [], cal: [[[24, 0], [26, 0]], [[28, 0], [30, 0]], [[32, 0], [34, 0]], [[37, 0], [39, 0]], [[42, 0]]], nom: ['Eliminatoria previa', 'Octavos', 'Cuartos', 'Semifinales', 'Final'] };
  r[0].forEach((j, i) => j.forEach(([h, a]) => { if ((casa[h] || 0) > (casa[a] || 0)) [h, a] = [a, h]; casa[h] = (casa[h] || 0) + 1; c.p.push({ w: w[i], s: 0, r: i + 1, h, a }); }));
  return c;
}
function nuevaCopa(pais) {
  const niv = c => nivLiga(c.l), eq = G.clubes.filter(c => c.l && c.p === pais && nivLiga(c.l) < 4 && !(c.padre >= 0)).sort((a, b) => niv(a) - niv(b) || b.f0 - a.f0).map(c => c.id);
  let P = 1; while (P * 2 <= eq.length) P *= 2;
  const cal = [[[2, 0]], [[6, 0]], [[10, 0]], [[14, 0]], [[21, 0]], [[25, 0], [29, 0]], [[40, 0]]], nR = Math.log2(P) + (eq.length > P ? 1 : 0);
  const nombres = { 1: 'Final', 2: 'Semifinales', 4: 'Cuartos', 8: 'Octavos', 16: 'Dieciseisavos', 32: 'Treintaidosavos', 64: 'Previa' };
  const c = { id: 'CO', n: pais === 'España' ? 'Copa del Rey' : `Copa (${pais})`, tipo: 'copa', eq, p: [], gol: {}, rondas: [], cal: cal.slice(cal.length - nR), nom: [] };
  for (let i = nR - 1, k = 1; i >= 0; i--, k *= 2) c.nom[i] = i === 0 && eq.length > P ? 'Ronda previa' : nombres[k];
  G.comp.CO = c;
  if (eq.length > P) { const n = eq.length - P; c.exentos = eq.slice(0, eq.length - 2 * n); ronda(c, sorteo(eq.slice(eq.length - 2 * n), c)); } else ronda(c, sorteo(eq, c));
}
function sorteo(eq, c) {
  if (c.tipo === 'copa') { // los modestos juegan en casa
    const t = baraja(eq), o = []; while (t.length) { const a = t.pop(), b = t.pop(); o.push(nivLiga(C(a).l) >= nivLiga(C(b).l) ? [a, b] : [b, a]); } return o;
  }
  const t = baraja(eq), o = []; while (t.length) o.push([t.pop(), t.pop()]); return o;
}
function ronda(c, pares) {
  const k = c.rondas.length, f = c.cal[k];
  c.rondas.push(pares.map(([a, b], i) => {
    c.p.push({ w: f[0][0], s: f[0][1], h: a, a: b, k, t: i, ko: f.length === 1 ? 1 : 0, leg: 1 });
    if (f.length > 1) c.p.push({ w: f[1][0], s: f[1][1], h: b, a, k, t: i, ko: 1, leg: 2 });
    return { a, b, w: -1 };
  }));
  const y = pares.find(x => x.includes(G.yo)); if (y && c.tipo !== 'playoff') noticia('comp', `Sorteo de ${c.n}, ${c.nom[k].toLowerCase()}: ${C(y[0]).n} - ${C(y[1]).n}.`);
}
const titulo = (club, n) => plantilla(club).forEach(p => { (p.tit = p.tit || []).unshift([G.anyo, n]); if (p.tit.length > 20) p.tit.length = 20; }); // palmarés de cada jugador
const trofeo = (c, a, b) => { (G.tro = G.tro || []).push({ id: c.id, n: c.n, a, b }); }; // carteles de campeón pendientes de enseñar
function avanzaKO(c) {
  const k = c.rondas.length - 1;
  if (k < 0) {
    if (c.tipo !== 'euro' || c.p.some(m => m.gh === undefined)) return;
    if (c.fl) {
      const o = ordena(c).map(f => f.c), y = o.indexOf(G.yo); c.top = o.slice(0, 8);
      if (y >= 0) noticia('comp', y < 8 ? `¡${y + 1}º en la fase liga! Directos a octavos de la ${c.n}.` : y < 24 ? `${y + 1}º en la fase liga: jugaréis la eliminatoria previa de la ${c.n}.` : `Eliminados de la ${c.n}: ${y + 1}º en la fase liga.`);
      const alto = baraja(o.slice(8, 16)); return ronda(c, baraja(o.slice(16, 24)).map((x, i) => [x, alto[i]]));
    }
    const pr = [], se = [];
    c.gr.forEach(g => { const o = ordena(c, c.tab.filter(f => g.includes(f.c))); pr.push(o[0].c); se.push(o[1].c); if (g.includes(G.yo)) noticia('comp', [o[0].c, o[1].c].includes(G.yo) ? `¡Clasificados para octavos de la ${c.n}!` : `Eliminados en la fase de grupos de la ${c.n}.`); });
    const s = baraja(se); // evita repetir rival de grupo
    for (let i = 0; i < 8; i++) if (c.gr[i].includes(s[i])) { const j = (i + 1) % 8; [s[i], s[j]] = [s[j], s[i]]; }
    ronda(c, pr.map((x, i) => [s[i], x])); return;
  }
  const r = c.rondas[k];
  if (r.some(t => t.w < 0)) return;
  const g = r.map(t => t.w);
  if (c.exentos) { g.push(...c.exentos); delete c.exentos; }
  if (c.fijo) { if (k + 1 < c.cal.length) { const o = []; for (let i = 0; i < g.length; i += 2) o.push([g[i + 1], g[i]]); ronda(c, o); } else c.gan = g; return; }
  if (c.top) { const t = baraja(c.top); delete c.top; return ronda(c, g.map((x, i) => [x, t[i]])); }
  if (c.tipo === 'euro' && g.length === 4) G.jug.forEach(p => { if (p && p.ta) delete p.ta.E; }); // tras los cuartos se borran las amarillas
  if (g.length === 1) {
    if (c.campeon === undefined) {
      c.campeon = g[0]; if (c.tipo !== 'torneo') titulo(g[0], c.n); trofeo(c, g[0], r[0].a === g[0] ? r[0].b : r[0].a); noticia('comp', `${C(g[0]).n} gana la ${c.n}.`);
      if (c.tipo === 'torneo') { if (g[0] === G.yo) { G.pal.push({ t: `${G.anyo}/${G.anyo + 1}`, n: c.n, c: G.yo }); ingreso('premios', c.din); G.conf = lim(G.conf + 3, 0, 100); } } else if (g[0] === G.yo) { G.pal.push({ t: `${G.anyo}/${G.anyo + 1}`, n: c.n, c: G.yo }); ingreso('premios', c.id === 'CH' ? 25e6 : c.id === 'EL' ? 8e6 : 2e6); G.man.pres = lim(G.man.pres + 12, 0, 100); G.conf = lim(G.conf + 20, 0, 100); }
    }
    return;
  }
  ronda(c, sorteo(g, c));
}
function promocion(id, n, pares) {
  const c = { id, n, tipo: 'playoff', fijo: 1, eq: pares.flat(), p: [], gol: {}, rondas: [], cal: [[[44, 0], [44, 1]], [[45, 0], [45, 1]]], nom: ['Semifinales', 'Final'] };
  G.comp[id] = c; ronda(c, pares);
}
function puedeSubir(club, destino) { const c = C(club); return !(c.padre >= 0 && nivLiga(C(c.padre).l) >= nivLiga(destino)); }
function montaPromociones() {
  const ap = (l, dest) => ordena(L(l)).map(f => f.c).filter(c => puedeSubir(c, dest));
  const e2 = ap('ES2', 'ES1'); G.fase.ES2 = e2.slice(0, 2); promocion('PES2', 'Promoción a Primera', [[e2[5], e2[2]], [e2[4], e2[3]]]);
  const a = ap('ES3A', 'ES2'), b = ap('ES3B', 'ES2'); G.fase.ES3 = [a[0], b[0]];
  promocion('PES3', 'Promoción a Segunda', [[b[4], a[1]], [a[3], b[2]], [a[4], b[1]], [b[3], a[2]]]);
  const i = ap('EN2', 'EN1'); G.fase.EN2 = i.slice(0, 2); promocion('PEN2', 'Promoción a Premier', [[i[5], i[2]], [i[4], i[3]]]);
  ['PES2', 'PES3', 'PEN2'].forEach(x => { if (L(x).eq.includes(G.yo)) noticia('comp', `¡${El(C(G.yo))} jugará la ${L(x).n.toLowerCase()}!`); });
}

/* Torneo de verano: tres carteles para elegir en pretemporada. Dos partidos que no cuentan para sanciones ni estadísticas */
const NOMTOR = ['Trofeo de la Costa', 'Trofeo del Naranjo', 'Trofeo de las Murallas', 'Trofeo Ciudad del Sol', 'Trofeo de la Ría', 'Trofeo Virgen de Agosto', 'Trofeo de la Bahía', 'Trofeo del Puerto', 'Trofeo de las Torres'];
function carteles() {
  if (G.sem > -3 || G.comp.TV || G.torNo === G.anyo) return null; if (G.car3 && G.car3.a === G.anyo && G.car3.yo === G.yo) return G.car3.l;
  const c = C(G.yo), n = baraja(NOMTOR), us = new Set([G.yo]), l = [[-9, 'Modesto', .012, 'Rivales asequibles: buenos para coger ritmo y moral'], [0, 'De tu nivel', .025, 'Rivales como tú: la mejor prueba para el once'], [9, 'De lujo', .06, 'Rivales mucho mejores, pero pagan bien']].map(([d, t, k, x], i) => {
    const q = G.clubes.filter(z => !us.has(z.id) && G.idx[z.id].length > 17 && !(z.padre >= 0)).sort((a, b) => Math.abs(a.f0 - c.f0 - d) - Math.abs(b.f0 - c.f0 - d)).slice(0, 12), eq = baraja(q).slice(0, 3).map(z => z.id); eq.forEach(z => us.add(z)); return { n: n[i], t, x, eq, din: redondea(fichas(G.yo) * k + 2e4) };
  }); G.car3 = { a: G.anyo, yo: G.yo, l }; return l;
}
function juegaTorneo(i) {
  const l = carteles(); if (!l) return 'Ya no hay tiempo para un torneo.'; if (i < 0) { G.torNo = G.anyo; return ''; } const x = l[i];
  const c = { id: 'TV', n: x.n, tipo: 'torneo', eq: [G.yo, ...x.eq], p: [], gol: {}, rondas: [], cal: [[[-2, 1]], [[-1, 1]]], nom: ['Semifinal', 'Final'], din: x.din }; G.comp.TV = c; ingreso('premios', x.din); ronda(c, [[G.yo, x.eq[0]], [x.eq[1], x.eq[2]]]); return '';
}

/* ---------- tácticas ---------- */
function alinea(club, forma, comp) {
  const s = FORM[forma], libres = plantilla(club).filter(p => disponible(p, comp)), M = {}, z = Array(11).fill(-1), usado = libres.map(() => false);
  const mio = club === G.yo, cl = i => mio ? 'h' + i : s[i][0]; s.forEach((q, i) => { if (!M[cl(i)]) M[cl(i)] = libres.map(p => nivel(p, q)); }); // nivel de cada jugador en cada hueco, una sola vez
  const v = (k, i) => k < 0 ? -1 : M[cl(i)][k];
  const orden = [...Array(11).keys()].map(i => ({ i, n: libres.filter(p => factorPos(p, s[i][0]) > .95).length })).sort((a, b) => a.n - b.n);
  orden.forEach(({ i }) => { let m = -1; libres.forEach((p, k) => { if (!usado[k] && v(k, i) > v(m, i)) m = k; }); if (m >= 0) { z[i] = m; usado[m] = true; } });
  // corrige la asignación voraz: cambia titulares de sitio y vuelve a mirar el banquillo hasta que nada mejora
  for (let n = 0, hay = true; hay && n < 4; n++) {
    hay = false;
    for (let a = 0; a < 11; a++) for (let b = a + 1; b < 11; b++) if (z[a] >= 0 && z[b] >= 0 && v(z[a], b) + v(z[b], a) > v(z[a], a) + v(z[b], b) + .1) { [z[a], z[b]] = [z[b], z[a]]; hay = true; }
    for (let i = 0; i < 11; i++) { let m = z[i]; libres.forEach((p, k) => { if (!usado[k] && v(k, i) > v(m, i) + (m === z[i] ? .1 : 0)) m = k; }); if (m !== z[i]) { if (z[i] >= 0) usado[z[i]] = false; z[i] = m; usado[m] = true; hay = true; } }
  }
  const xi = z.map(k => k < 0 ? -1 : libres[k].id), res = libres.filter((p, k) => !usado[k]).sort((x, y) => nivel(y, y.pos) - nivel(x, x.pos)), sup = [];
  const por = res.find(p => p.pos === 0); if (por) sup.push(por.id);
  res.forEach(p => { if (sup.length < 9 && p.pos !== 0) sup.push(p.id); });
  return { xi, sup };
}
function recoloca(ids, forma) { // reparte a los mismos jugadores en otra formación
  const s = FORM[forma], xi = Array(11).fill(-1), q = ids.filter(i => i >= 0); if (ids[0] >= 0) { xi[0] = ids[0]; q.splice(q.indexOf(ids[0]), 1); }
  while (q.length) { let m = null; q.forEach(id => { for (let i = 1; i < 11; i++) if (xi[i] < 0) { const v = nivel(J(id), s[i]) / J(id).me; if (!m || v > m[0]) m = [v, id, i]; } }); if (!m) break; xi[m[2]] = m[1]; q.splice(q.indexOf(m[1]), 1); }
  return xi;
}
/* Nivel de cada línea [defensa, medio, ataque, portero] de un once concreto */
function lineas(xi, forma) {
  const l = [0, 0, 0], w = [0, 0, 0], F = FORM[forma], e = forma === 'Propia' ? estorbo(F) : null; let por = 25;
  F.forEach((s, i) => { const q = xi[i] < 0 ? 28 : nivel(J(xi[i]), s) * (e ? e.n[i] : 1); if (s[0] === 0) por = q; else { const a = aporta(s); for (let k = 0; k < 3; k++) { l[k] += a[k] * q; w[k] += a[k]; } } });
  const b = e ? e.ban[0] + e.ban[1] : 0; return l.map((x, k) => x / w[k] * Math.pow(w[k] / REFP[k], .16) * (1 - b * [1, .3, .8][k] - (e && !k ? e.cen : 0))).concat(por);
}
/* Para qué está hecho un once: toque (pase y calidad), velocidad arriba, regate y entradas, siempre respecto a su propia media */
function perfil(xi, forma) {
  const z = (k, f) => { let s = 0, n = 0; FORM[forma].forEach((q, i) => { if (q[0] === 0 || xi[i] < 0) return; const p = J(xi[i]), w = aporta(q)[k]; s += w * (f(p.at) - p.me); n += w; }); return n ? s / n : 0; };
  return { tq: lim((z(1, a => (a[3] + a[6]) / 2) + 2.8) * .02, -.06, .06), ve: lim(z(2, a => a[0]) * .01, -.08, .08), rg: z(2, a => a[5]), en: z(0, a => a[8]) };
}
/* Plan de cada rival según lo fuerte que sea el contrario, el campo y sus jugadores */
function plan(c, riv, casa) { const d = C(c).f0 - C(riv).f0 + (casa ? 2 : -2), f = perfil(C(c).tac.xi, C(c).tac.f); return { ment: d > 5 ? 4 : d < -5 ? 2 : 3, pres: d > 3 ? 3 : d < -7 ? 1 : 2, est: d < -5 || f.ve > f.tq + .02 ? 2 : f.tq > 0 ? 0 : 1 }; }
/* El mejor atacante de un once y cuánto sobresale del ataque de su equipo */
function estrella(xi, forma, atq) { let id = -1, m = 0; xi.forEach((x, i) => { if (x < 0 || !i) return; const s = FORM[forma][i], v = nivel(J(x), s); if (aporta(s)[2] >= .5 && v > m) { m = v; id = x; } }); return { id, sob: m - (atq === undefined ? lineas(xi, forma)[2] : atq) }; }
/* «Automática»: repite el último once y toca como mucho a dos, los que más ganan; así no se pierde la compenetración */
function alineaSuave(club, comp) {
  const c = C(club), t = c.tac, todo = alinea(club, t.f, comp); if (!c.ult11) return Object.assign({ n: 11 }, todo);
  t.xi = recoloca(c.ult11.map(i => i >= 0 && J(i) && J(i).c === club ? i : -1), t.f); t.sup = []; repasaAlineacion(club, comp);
  for (let k = 2 - cambiosOnce(club); k > 0; k--) { let m = null; t.xi.forEach((id, i) => { const s = FORM[t.f][i], q = id < 0 ? 0 : nivel(J(id), s); G.idx[club].forEach(z => { if (t.xi.includes(z) || !disponible(J(z), comp)) return; const d = nivel(J(z), s) - q; if (d > 2 && (!m || d > m[0])) m = [d, i, z]; }); }); if (!m) break; t.xi[m[1]] = m[2]; }
  if (puntosXI(todo.xi, t.f) - puntosXI(t.xi, t.f) > 44) return Object.assign({ n: 11 }, todo); // el once viejo se ha quedado muy atrás
  t.sup = []; repasaAlineacion(club, comp); return { xi: t.xi, sup: t.sup, n: cambiosOnce(club) };
}
/* Compenetración del equipo del usuario: sube al repetir once y baja con muchos cambios */
const cambiosOnce = c => { const u = C(c).ult11; return u ? C(c).tac.xi.filter(i => i >= 0 && !u.includes(i)).length : 0; };
const cohesion = c => lim((C(c).coh === undefined ? 50 : C(c).coh) - Math.max(0, cambiosOnce(c) - 2) * 6, 0, 100);
const puntosXI = (xi, forma) => suma(xi.map((id, i) => id < 0 ? 30 : nivel(J(id), FORM[forma][i])), x => x);
function tacticaIA(club) {
  let mejor = null, mv = -1;
  ['4-4-2', '4-3-3', '4-2-3-1', '3-5-2', '5-3-2'].forEach(f => { const a = alinea(club, f), v = puntosXI(a.xi, f) + rnd() * 6; if (v > mv) { mv = v; mejor = Object.assign({ f }, a); } });
  return Object.assign(mejor, { ment: 3, pres: 2, est: ri(0, 2), ent: 2, marc: 0, pen: -1 });
}
function repasaAlineacion(club, comp) { // sustituye a los no disponibles; devuelve los cambios
  const t = C(club).tac, cambios = [], ok = id => id >= 0 && J(id).c === club && disponible(J(id), comp);
  t.sup = t.sup.filter(ok);
  const libres = () => plantilla(club).filter(p => disponible(p, comp) && !t.xi.includes(p.id));
  t.xi.forEach((id, i) => { if (ok(id)) return; const s = FORM[t.f][i], l = libres().sort((a, b) => nivel(b, s) - nivel(a, s))[0]; t.xi[i] = l ? l.id : -1; if (l) { t.sup = t.sup.filter(x => x !== l.id); cambios.push([id, l.id]); } });
  libres().sort((a, b) => b.me - a.me).forEach(p => { if (t.sup.length < 9 && !t.sup.includes(p.id) && !(p.pos === 0 && t.sup.some(x => J(x).pos === 0))) t.sup.push(p.id); });
  return cambios;
}

/* ---------- partido ---------- */
const LESIONES = [ // [nombre, semanas mín., máx., frecuencia, 1 = suele venir de una entrada]
  ['golpe en el tobillo', 1, 1, 12, 1], ['contusión en el muslo', 1, 1, 10, 1], ['sobrecarga muscular', 1, 2, 13, 0], ['calambres y fatiga muscular', 1, 1, 7, 0], ['brecha en la cabeza', 1, 1, 4, 1], ['contusión en las costillas', 1, 2, 4, 1], ['lumbalgia', 1, 2, 4, 0], ['conmoción cerebral', 2, 3, 3, 1],
  ['esguince leve de tobillo', 2, 3, 9, 1], ['elongación en los isquiotibiales', 2, 3, 8, 0], ['molestias en el pubis', 2, 6, 4, 0], ['tendinitis rotuliana', 2, 5, 4, 0], ['esguince de rodilla', 3, 6, 5, 1], ['rotura fibrilar en el gemelo', 3, 5, 7, 0], ['rotura fibrilar en el bíceps femoral', 3, 6, 8, 0], ['rotura fibrilar en el cuádriceps', 4, 7, 5, 0],
  ['esguince grave de tobillo', 5, 8, 4, 1], ['fractura de un dedo del pie', 4, 6, 2, 1], ['fractura de nariz', 1, 2, 2, 1], ['fractura de muñeca', 3, 5, 1.5, 1], ['luxación de hombro', 5, 8, 2, 1], ['fractura de clavícula', 6, 10, 1.2, 1], ['fractura del quinto metatarsiano', 9, 13, 2, 0], ['rotura parcial del ligamento interno', 6, 10, 2.5, 1],
  ['rotura de menisco', 7, 14, 2.5, 0], ['pubalgia con operación', 9, 14, 1, 0], ['fractura de peroné', 12, 18, .8, 1], ['fractura de tibia', 22, 30, .3, 1], ['rotura del tendón de Aquiles', 26, 36, .6, 0], ['rotura del ligamento cruzado anterior', 26, 36, 1.4, 0]];
function lesiona(p, fisio, lista) { // elige lesión por frecuencia y devuelve la ficha
  const L0 = lista || LESIONES; let t = rnd() * suma(L0, x => x[3]); const l = L0.find(x => (t -= x[3]) <= 0) || L0[0];
  p.les = Math.max(1, Math.round(ri(l[1], l[2]) * (fisio ? 1.05 - fisio * .06 : 1))); p.lesT = l[0]; return l;
}
const semanas = n => n === 1 ? '1 semana' : n + ' semanas';
/* La media sube o baja según la nota: se acumulan décimas y al llegar a un punto cambia */
function rendimiento(p, nota, dif, e, goles) {
  if (p.m0 === undefined) p.m0 = p.me; const ed = edad(p), des = p.me + (p.fr || 0) - p.m0; let d = (nota - 6.05 - dif * .4) * .1;
  d *= d > 0 ? (ed < 22 ? 1.3 : ed > 31 ? .75 : 1) * lim(1 - des / 4, 0, 1.4) * (p.me >= p.pot + 1 ? .5 : 1) : (ed > 31 ? 1.25 : ed < 22 ? .8 : 1) * lim(1 + des / 4, 0, 1.4);
  if (goles && p.me < p.pot + 2) d += Math.min(.2, goles * .1); // marcar motiva
  if (d > 0 && !(p.lp > 0) && (des >= 3 || p.me >= p.pot + 2)) d = 0; // nadie crece sin límite
  if (p.lp > 0) { const x = Math.min(.15, p.lp); d += x; p.lp = red2(p.lp - x); } // recupera lo perdido por una lesión
  if (d) d = (d < 0 ? -1 : 1) * Math.max(1, Math.round(Math.min(.5, Math.abs(d)) * 10)) / 10; const antes = p.me; p.fr = Math.round(((p.fr || 0) + d) * 10) / 10;
  if (p.fr >= 1) { sube(p, 1); p.fr = Math.round((p.fr - 1) * 10) / 10; } else if (p.fr <= -1) { sube(p, -1); p.fr = Math.round((p.fr + 1) * 10) / 10; }
  if (p.me !== antes) recuerda(p, p.me > antes ? 'sube' : 'baja', p.me); p.dm = d; (e.med = e.med || {})[p.id] = { d, antes, ahora: p.me };
}

/* ---------- memoria y carácter ----------
   p.fo forma (-3 a 3) según las últimas notas · p.bq partidos seguidos sin jugar · p.ap partidos en puestos que no son el suyo
   p.lp media perdida por lesión que puede recuperar · p.hm recuerdos (solo los jugadores del usuario) · p.prom promesa pendiente */
const red2 = x => Math.round(x * 100) / 100;
const CARACTER = [ // al alza, a la baja, banquillo, elogio, exigencia
  { n: 'Ambicioso', d: 'Quiere jugar siempre y crece cuando le exiges', up: 1.1, dn: 1.1, bq: 1.7, el: .9, ex: 1.3 }, { n: 'Profesional', d: 'Cumple siempre, juegue o no', up: .8, dn: .6, bq: .6, el: .8, ex: 1 },
  { n: 'Temperamental', d: 'Vive a tope lo bueno y lo malo. Mejor no gritarle', up: 1.5, dn: 1.5, bq: 1.3, el: 1.2, ex: -1.3 }, { n: 'Tranquilo', d: 'Casi nada le altera', up: .7, dn: .6, bq: .7, el: .8, ex: .5 },
  { n: 'Líder', d: 'Se crece en los malos momentos', up: 1.1, dn: .7, bq: 1.2, el: 1, ex: 1.2 }, { n: 'Sensible', d: 'Necesita cariño: los reproches le hunden', up: 1.2, dn: 1.4, bq: 1.2, el: 1.7, ex: -1.6 }];
const caracter = p => CARACTER[(Math.imul(p.id + 7, 2654435761) >>> 9) % CARACTER.length];
const animo = (p, v, k) => { p.mo = lim(p.mo + v * (k || (v > 0 ? caracter(p).up : caracter(p).dn)) * (v > 0 ? lim((100 - p.mo) / 30, 0, 1) : lim(p.mo / 30, .2, 1)), 0, 100); }; // cuesta llegar a los extremos
const mioP = p => p.c === G.yo || p.c === -2;
function recuerda(p, t, v) { if (!mioP(p)) return; (p.hm = p.hm || []).unshift([G.anyo, G.sem, t, v]); if (p.hm.length > 14) p.hm.length = 14; }
const RECUERDO = { // [texto, 1 bueno · -1 malo · 0 neutro]
  gol: [v => v > 1 ? `Marcó ${v} goles en un partido` : 'Marcó un gol', 1], buen: [v => `Gran partido, con un ${v}`, 1], mal: [v => `Mal partido, con un ${v}`, -1], sube: [v => `Su media sube a ${v}`, 1], baja: [v => `Su media baja a ${v}`, -1],
  les: [v => `Se lesionó: ${v}`, -1], alta: [v => v ? `Volvió de la lesión con ${v} punto${v > 1 ? 's' : ''} menos de media` : 'Volvió de la lesión', 0], banq: [v => `Lleva ${v} partidos seguidos sin jugar`, -1], sitio: [v => `Jugó de ${POS[v]}, que no es su puesto`, -1], apren: [v => `Ha aprendido a jugar de ${POS[v]}`, 1],
  elog: [v => v ? 'Le felicitaste y lo agradeció' : 'Le felicitaste sin venir a cuento', 1], exig: [v => v ? 'Le exigiste más y respondió bien' : 'Le exigiste más y le sentó mal', 0], prom: [() => 'Le prometiste minutos', 0], cump: [() => 'Cumpliste tu promesa de darle minutos', 1], rota: [() => 'Le prometiste minutos y no cumpliste', -1],
  fuec: [v => v > 1 ? `Se quedó fuera de la lista ${v} veces seguidas` : 'Se quedó fuera de la convocatoria', -1], pitos: [() => 'El estadio le pitó', -1], corea: [() => 'La grada coreó su nombre', 1], pbue: [() => 'La prensa le puso por las nubes', 1], pmal: [() => 'La prensa le puso un cero', -1], enfa: [() => 'Se enfadó al ser cambiado', -1], expl: [v => v ? 'Le explicaste por qué no jugaba y lo entendió' : 'Le explicaste por qué no jugaba, y no lo compartió', 0], apoy: [() => 'Le apoyaste cuando peor lo pasaba', 1],
  vid: [v => v[0], 9], sale: [() => 'Pidió salir del club', -1], fich: [() => 'Llegó al club', 1], cant: [() => 'Subió de la cantera al primer equipo', 1], fil: [() => 'Volvió a la cantera para seguir creciendo', 0], capt: [() => 'Entró en la cantera', 1] };
const recuerdos = p => (p.hm || []).map(([a, s, t, v]) => ({ a, s, t, x: RECUERDO[t][0](v), d: RECUERDO[t][1] === 9 ? v[1] : RECUERDO[t][1] }));
const hubo = (p, t) => (p.hm || []).some(h => h[2] === t);
/* Lo que cada jugador se lleva de un partido: ánimo, forma, adaptación al puesto y promesas */
function vive(p, jugo, n, dif, goles, puesto, comp) {
  const c = caracter(p), mio = p.c === G.yo;
  if (jugo) {
    animo(p, dif * 4 + (n - 6) * 1.5 + goles * 3); p.fo = red2(lim((p.fo || 0) * .72 + (n - 6.1) * .55, -3, 3)); p.bq = 0; if (!mio) return;
    if (goles) recuerda(p, 'gol', goles); else if (n >= 8) recuerda(p, 'buen', n.toFixed(1)); if (n <= 4) recuerda(p, 'mal', n.toFixed(1));
    if (puesto !== undefined && puesto !== p.pos && !p.alt.includes(puesto) && puesto !== 0 && p.pos !== 0) {
      p.ap = p.ap || {}; const k = p.ap[puesto] = (p.ap[puesto] || 0) + 1; if (factorBase(p, puesto) < .95) { animo(p, -1.5); if (k === 1) recuerda(p, 'sitio', puesto); }
      if (k >= APRENDE) { p.alt.push(puesto); delete p.ap[puesto]; recuerda(p, 'apren', puesto); noticia('vest', `${p.n} ya domina el puesto de ${POS[puesto]}.`); }
    }
  } else {
    p.fo = red2((p.fo || 0) * .9); if (p.les || !disponible(p, comp)) { p.mo = lim(p.mo + dif, 0, 100); return; }
    p.bq = (p.bq || 0) + 1; const rg = mio ? rango(p) : 0, imp = mio ? p.bq < 3 ? .3 : rg < 18 ? 2.6 : rg < 24 ? 1.2 : .4 : p.me > C(p.c).f0 ? 1.6 : .3; animo(p, dif * .5, 1); animo(p, -imp, c.bq); if (!mio) return;
    if (p.bq % 5 === 0) recuerda(p, 'banq', p.bq);
    if (p.mo < 38 && p.bq >= 5 && rg < 18 && !(p.hm || []).some(h => h[2] === 'sale' && h[0] === G.anyo)) { delete p.vi; V.nace('salir', p); }
  }
  if (p.prom) { if (jugo) p.prom.j++; p.prom.q--; if (p.prom.j >= (p.prom.n || 3)) { delete p.prom; animo(p, 6, 1); A.da(p, 'cf', 10); recuerda(p, 'cump'); } else if (p.prom.q <= 0) { delete p.prom; animo(p, -20, 1); A.da(p, 'cf', -22); recuerda(p, 'rota'); noticia('vest', `${p.n} dice que le prometiste minutos y no has cumplido.`); } }
}
/* Charlas: una cada cuatro semanas por jugador. Lo que contesta depende de su carácter y de lo que recuerda */
const hablado = p => p.ch && p.ch[0] === G.anyo && G.sem - p.ch[1] < 4 ? 4 - (G.sem - p.ch[1]) : 0;
function charla(id, t) {
  const p = J(id), c = caracter(p), f = p.fo || 0; if (hablado(p)) return { e: `Ya hablaste con ${p.n} hace poco. Espera ${semanas(hablado(p))}.` };
  if (t === 'prom' && (p.prom || p.les || p.san)) return { e: p.prom ? 'Ya le prometiste minutos.' : 'Ahora no puede jugar.' }; p.ch = [G.anyo, G.sem];
  if (t === 'expl' || t === 'apoy') { const r = t === 'expl' ? A.explica(p) : A.apoya(p); recuerda(p, t, r.ok ? 1 : 0); return r; }
  A.da(p, 'cf', t === 'elog' ? 3 : t === 'exig' ? (c.ex > 0 ? 1 : -4) : 3);
  if (t === 'elog') { const ok = f > .3 || p.pj && p.nt >= 6.4 && f > -.5; animo(p, ok ? 8 : 2, c.el); recuerda(p, 'elog', ok ? 1 : 0); return { ok, x: ok ? 'Gracias, míster. Da gusto que lo valores.' : 'Bueno… tampoco estoy en mi mejor momento, pero gracias.' }; }
  if (t === 'exig') { const ok = c.ex > 0 && f < .8; if (ok) { animo(p, 6, c.ex); p.fo = red2(lim(f + .6 * c.ex, -3, 3)); } else animo(p, c.ex < 0 ? 7 : -5, c.ex < 0 ? c.ex : 1); recuerda(p, 'exig', ok ? 1 : 0); return { ok, x: ok ? 'Tienes razón. Vas a ver a otro jugador.' : c.ex < 0 ? '¿Me lo dices a mí? Con lo que me esfuerzo…' : 'Estoy jugando bien y aun así me pides más.' }; }
  const rota = hubo(p, 'rota'); p.prom = { j: 0, q: 6 }; animo(p, rota ? 3 : 12, 1); recuerda(p, 'prom'); return { ok: !rota, x: rota ? 'Ya me lo dijiste una vez y no cumpliste. Lo creeré cuando lo vea.' : 'Eso quería oír. No te voy a fallar.' };
}
/* Lo que piensa ahora mismo, según lo que ha vivido */
function piensa(p) {
  const h = (p.hm || [])[0], f = p.fo || 0, c = caracter(p).n, e = edad(p), v = l => l[(p.id + G.sem + 8) % l.length], ult = Object.keys(p.ap || {});
  if (p.c === -2) return p.les ? 'Quiero volver a entrenar cuanto antes.' : listo(p) === 2 ? v(['Míster, me veo preparado para el primer equipo.', 'Creo que ya puedo competir con los mayores.']) : p.mi !== undefined && p.me - p.mi >= 4 ? v(['Noto que mejoro cada mes.', 'El trabajo se está notando.']) : v(['Sueño con debutar en el estadio.', 'Aquí para aprender y trabajar.', 'Quiero ganarme una oportunidad.']);
  if (p.vi) return 'Míster, ¿tienes un momento? Me gustaría hablar contigo.';
  if (p.les) return p.les > 8 ? v(['Se me está haciendo eterno. Voy a perder nivel.', 'Me preocupa cómo volveré después de tanto tiempo parado.']) : v(['Solo pienso en volver.', 'La recuperación va bien.']);
  if (p.prom) return `Me prometiste minutos: he jugado ${p.prom.j} y necesito ${p.prom.n || 3}. Te quedan ${p.prom.q} partido${p.prom.q > 1 ? 's' : ''}.`;
  if (p.ir || p.mo < 20) return v(['Así no puedo seguir. Quiero salir.', 'Prefiero buscar otro equipo.']);
  if (hubo(p, 'rota') && p.mo < 50) return 'Me diste tu palabra y no la cumpliste. No lo olvido.'; const vz = p.c === G.yo ? A.voz(p) : ''; if (vz) return vz;
  if ((p.bq || 0) >= 4) return c === 'Profesional' || c === 'Tranquilo' ? `Llevo ${p.bq} partidos sin jugar. Seguiré trabajando.` : e > 32 ? 'A mi edad entiendo la rotación, pero quiero ayudar.' : `Llevo ${p.bq} partidos sin jugar. ¿Qué más tengo que hacer?`;
  if (p.lp > .8) return 'Todavía no soy el de antes de la lesión. Necesito partidos.';
  if (h && h[2] === 'gol' && f > 0) return v(['Estoy enchufado: la veo entrar siempre.', 'Marcar da mucha confianza.']);
  if (h && h[2] === 'sitio' || ult.length && f < 0) return `Mi puesto es ${POS[p.pos]}. Fuera de él me cuesta.`;
  if (p.roz !== undefined && J(p.roz)) return `Con ${J(p.roz).n} no me hablo. Y se nota.`;
  if (p.meta && p.meta.ok) return v(['He cumplido lo que me propuse este año. Ahora, a por más.', 'Estoy orgulloso de la temporada que llevo.']);
  if (f > 1) return v(['Estoy en el mejor momento de la temporada.', 'Me sale todo.', 'Con esta confianza puedo con cualquiera.']);
  if (f < -1) return c === 'Líder' ? 'No estoy bien, pero de esta salgo.' : v(['No me sale nada últimamente.', 'Necesito una buena tarde para recuperar la confianza.']);
  if (p.ct === G.anyo + 1 && G.sem > 8) return 'Acabo contrato en junio y nadie me dice nada.';
  return p.mo > 75 ? v(['Muy contento aquí.', 'Hay muy buen ambiente en el vestuario.']) : v(['A seguir trabajando.', 'Quiero más minutos, como todos.', 'Partido a partido.']);
}
/* Una lesión larga hace perder media poco a poco; se recupera casi toda jugando */
function parado(p) {
  const mio = p.c === G.yo; p.fo = red2((p.fo || 0) * .8); p.mo = lim(p.mo - .8 * caracter(p).dn, 5, 100); p.sp = (p.sp || 0) + 1; if (p.sp < 2) return;
  const d = .1 * (edad(p) > 31 ? 1.4 : edad(p) < 22 ? .8 : 1) * (mio ? 1.2 - C(G.yo).emp.fisio.niv * .07 : 1); p.fr = red2((p.fr || 0) - d); p.lp = red2((p.lp || 0) + d * .8);
  if (p.fr <= -1) { p.fr = red2(p.fr + 1); sube(p, -1); p.pl = (p.pl || 0) + 1; if (mio) { recuerda(p, 'baja', p.me); noticia('med', `${p.n} pierde nivel por la lesión (media ${p.me}).`); } }
}
function vuelve(p) { recuerda(p, 'alta', p.pl || 0); if (p.sp >= 6) p.fo = -1; delete p.sp; delete p.pl; }

class Partido {
  constructor(m, comp) {
    this.m = m; this.comp = comp; this.min = 0; this.ev = []; this.fin = false; this.pen = null;
    this.neutral = comp.tipo === 'torneo' || m.ko && comp.cal && comp.rondas.length === comp.cal.length && comp.rondas[comp.rondas.length - 1].length === 1 && comp.tipo !== 'playoff';
    this.eq = [m.h, m.a].map(c => {
      const club = C(c);
      if (c !== G.yo) { let a = alinea(c, club.tac.f, comp.id); if (a.xi[0] < 0 || J(a.xi[0]).pos) { const p = joven(c, 18, Math.round(club.f0 - 11), Math.round(club.f0 - 2), 0); contrato(p, 2); mueve(p, c); a = alinea(c, club.tac.f, comp.id); } club.tac.xi = a.xi; club.tac.sup = a.sup; Object.assign(club.tac, plan(c, c === m.h ? m.a : m.h, c === m.h)); } else repasaAlineacion(c, comp.id);
      const t = club.tac;
      return { c, t: { f: t.f, xi: t.xi.slice(), sup: t.sup.slice(), ment: t.ment, pres: t.pres, est: t.est, ent: t.ent, marc: t.marc, des: t.des, pen: t.pen, fal: t.fal, cor: t.cor, cap: t.cap }, g: 0, tiros: 0, pue: 0, cor: 0, fal: 0, pos: 0, cam: 0, am: {}, exp: 0, not: {}, sit: {}, fa: {}, ca: {}, jug: new Set(t.xi.filter(i => i >= 0)) };
    });
    this.eq.forEach(e => { if (e.c === G.yo) { e.coh = cohesion(e.c); e.nuevos = cambiosOnce(e.c); e.xi0 = e.t.xi.slice(); e.pri = 1 + efPrima(G.pri || 0); } });
    this.prev = [0, 0]; this.rev = revision(comp, m);
    if (m.leg === 2) { const ida = comp.p.find(x => x.k === m.k && x.t === m.t && x.leg === 1); this.prev = [ida.ga, ida.gh]; }
    this.mio = -1; if (this.eq.some(e => e.c === G.yo)) { this.ult = []; A.empieza(this); }
    this.calcula();
  }
  calcula() {
    this.eq.forEach(e => {
      e.t.xi.forEach((id, i) => { if (id < 0) return; const q = FORM[e.t.f][i]; e.sit[id] = q[0]; e.fa[id] = factorPos(J(id), q); e.ca[id] = e.c === G.yo ? cansa(J(id), q) : 1; }); const l = lineas(e.t.xi, e.t.f), k = (e.coh ? 1 + (e.coh - 50) * .0006 : 1) * (e.pri || 1) * (e.g < this.eq[1 - this.eq.indexOf(e)].g && this.manda(e) ? 1.012 : 1) * (e.c === G.yo ? 1 + R.v('estr') * .004 : 1);
      e.l = l.slice(0, 3).map(x => x * k); e.por = l[3]; e.pf = perfil(e.t.xi, e.t.f); e.est = estrella(e.t.xi, e.t.f, e.l[2]);
    });
  }
  lado(i) {
    const a = this.eq[i], b = this.eq[1 - i], casa = !this.neutral && i === 0 ? 1 : 0;
    const des = a.t.des === 0 ? b.t.pres === 3 ? .93 : 1.04 : a.t.des === 2 ? .965 : 1, est = des * [1.08 + a.pf.tq - (b.t.pres === 3 && a.t.des !== 2 ? .06 : 0), 1, .93][a.t.est], pr = [.95, 1, 1.06][a.t.pres - 1];
    a.dom = Math.pow(a.l[1] / 70, 4.6) * est * pr * (casa ? 1.13 : 1) * (1 + (a.t.ment - 3) * .07);
    const contra = a.t.est === 2 ? 1.07 + a.pf.ve + Math.max(0, b.t.ment - 3) * .07 + (b.t.pres === 3 ? .06 : 0) : a.t.est === 0 ? .96 : 1;
    const marca = b.t.marc ? 1.04 - lim(a.est.sob * .014, 0, .12) : 1, dureza = [1.05, 1, .96][b.t.ent - 1];
    a.cal = lim((a.c === G.yo ? 1 + dif()[1] : b.c === G.yo ? 1 - dif()[1] : 1) * (a.t.des === 2 ? 1.025 : 1) * (b.t.des === 0 && a.t.pres === 3 ? 1.05 : 1) * (1 + lim((a.pf.rg - b.pf.en - 3) * .006, -.06, .06)) * .1005 * Math.exp((a.l[2] - (b.l[0] * .62 + b.por * .38)) * .036) * contra * marca * dureza * (1 + (b.t.ment - 3) * .11) * (casa ? 1.05 : 1), .02, .4);
  }
  /* Lanzador elegido o, si no está en el campo, el mejor: falta por tiro y calidad, córner por pase */
  lanza(e, k) { const q = e.t[k], v = i => k === 'cor' ? J(i).at[6] : J(i).at[7] + J(i).at[3] * .4, l = e.t.xi.slice(1).filter(i => i >= 0), m = l.reduce((a, b) => a === -1 || v(b) > v(a) ? b : a, -1), id = q >= 0 && l.includes(q) ? q : m; return id < 0 ? null : { id, k: Math.exp((v(id) - v(m)) * .009) }; }
  manda(e) { const l = e.t.xi.filter(i => i >= 0), c = e.t.cap >= 0 && l.includes(e.t.cap) ? e.t.cap : capitan(l); return c >= 0 && caracter(J(c)).n === 'Líder'; } // con un líder de capitán, el equipo reacciona cuando pierde
  elige(e, peso) { const l = []; let t = 0; e.t.xi.forEach((id, i) => { if (id < 0) return; const q = FORM[e.t.f][i], w = peso(J(id), q[0], aporta(q)); t += w; l.push([id, t]); }); const r = rnd() * t; return (l.find(x => x[1] >= r) || l[l.length - 1] || [-1])[0]; }
  evento(t, i, o) { const e = Object.assign({ m: this.min, t, i, g: [this.eq[0].g, this.eq[1].g] }, o); this.ev.push(e); this.ult.push(e); return e; }
  gol(i, id, asis, tipo) { const e = this.eq[i]; e.g++; e.pue++; e.tiros++; this.nota(e, id, 1.1); if (asis >= 0) this.nota(e, asis, .6); this.evento('gol', i, { p: id, p2: asis, tipo, var: this.rev && rnd() < .14 ? this.rev : '' }); if (this.mio >= 0) A.marca(this, i, id, asis); }
  nota(e, id, v) { e.not[id] = (e.not[id] || 0) + v; }
  sale(i, id, les) { const e = this.eq[i], k = e.t.xi.indexOf(id); if (k >= 0) e.t.xi[k] = -1; if (k === 0 && !les) this.sinPortero(i); return k; }
  sinPortero(i) { const e = this.eq[i]; if (e.t.xi[0] >= 0) return; const s = e.t.sup.find(x => J(x).pos === 0); if (s !== undefined && e.cam < 5) { const v = e.t.xi.map((id, k) => [id, k]).filter(x => x[0] >= 0).pop(); if (v) { this.cambio(i, v[0], s); const k = e.t.xi.indexOf(s); e.t.xi[k] = -1; e.t.xi[0] = s; } } }
  cambio(i, fuera, dentro, hueco) {
    const e = this.eq[i]; if (e.cam >= 5 || !e.t.sup.includes(dentro)) return false;
    const k = hueco !== undefined ? hueco : e.t.xi.indexOf(fuera); if (k < 0) return false;
    e.t.xi[k] = dentro; e.t.sup = e.t.sup.filter(x => x !== dentro); e.cam++; e.jug.add(dentro);
    this.evento('cambio', i, { p: dentro, p2: fuera }); if (this.mio === i) A.cambia(this, i, fuera, dentro); this.calcula(); return true;
  }
  paso() { // un minuto de juego; devuelve los eventos ocurridos
    this.ult = []; if (this.fin) return this.ult; if (this.pend) return this.lanzaPen().ev; if (this.pideTanda) { while (!this.fin) this.lanzaTanda(); return this.ult; }
    this.min++;
    if (this.min % 5 === 1) this.calcula();
    this.lado(0); this.lado(1);
    const [x, y] = this.eq, dom = x.dom / (x.dom + y.dom);
    const i = rnd() < dom ? 0 : 1, e = this.eq[i], r = this.eq[1 - i]; e.pos++; this.i = i;
    // cansancio
    this.eq.forEach(q => q.t.xi.forEach(id => { if (id >= 0) { const p = J(id); p.en = Math.max(20, p.en - (.36 - p.at[1] * .0019) * [.85, 1, 1.22][q.t.pres - 1] * (p.pos === 0 ? .35 : q.ca[id] || 1)); } }));
    if (rnd() < .262 * (1 + (e.t.ment - 3) * .05)) this.ocasion(i, e, r);
    else if (rnd() < .035) { e.cor++; }
    if (rnd() < .27) this.falta(1 - i);
    if (rnd() < .042) { const id = this.elige(e, (p, s, w) => s === 0 ? 0 : Math.pow(w[2], 2)); if (id >= 0) { e.fj = (e.fj || 0) + 1; this.evento('fj', i, { p: id }); } }
    if (this.rev && rnd() < .0011) { const id = this.elige(e, (p, s, w) => w[2]); if (id >= 0) this.evento('varno', i, { p: id }); }
    this.eq.forEach((q, k) => { if (rnd() < .0046 * [.9, 1, 1.35][this.eq[1 - k].t.ent - 1] * (q.c === G.yo ? 1 - R.v('medi') * .08 : 1)) this.lesion(k); });
    this.eq.forEach((q, k) => { if (q.c !== G.yo || this.auto) this.banquillo(k); });
    if (this.mio >= 0) A.minuto(this);
    if (!this.pend) this.final(); // con un penalti por tirar, el minuto se cierra después de lanzarlo
    return this.ult;
  }
  ocasion(i, e, r) {
    let id = this.elige(e, (p, s, w) => Math.pow(w[2], 1.5) * Math.exp((p.at[4] + p.at[7]) / 75) * (r.t.marc && p.id === e.est.id ? .5 : 1) * (A.tiene(p, 'tiro') ? 1.25 : A.tiene(p, 'socio') ? .85 : 1) + .25); if (id < 0) return;
    const tipo = rnd() < .2 ? 'cabeza' : rnd() < .25 ? 'lejos' : rnd() < .12 ? 'falta' : 'area', bp = tipo === 'falta' ? this.lanza(e, 'fal') : tipo === 'cabeza' && rnd() < .4 ? this.lanza(e, 'cor') : null; if (bp && tipo === 'falta') id = bp.id;
    const p = J(id), por = r.t.xi[0];
    let asis = rnd() < .72 ? this.elige(e, (q, s, w) => q.id === id || s === 0 ? 0 : (w[1] + w[2]) * Math.exp(q.at[6] / 22) * (A.tiene(q, 'socio') ? 1.3 : A.tiene(q, 'tiro') ? .8 : 1)) : -1; if (bp && tipo === 'cabeza' && bp.id !== id) asis = bp.id; if (asis === id) asis = -1;
    const fino = Math.exp(((p.at[4] + p.at[7]) / 2 - p.me) * .009), q = rnd();
    if (q < e.cal * fino * (bp ? bp.k : 1)) return this.gol(i, id, tipo === 'falta' ? -1 : asis, tipo);
    if (rnd() < .0125) { const z = rnd(), otro = this.elige(e, (g, s, w) => g.id === id ? 0 : w[2]); e.fj = (e.fj || 0) + (z < .68); return this.evento('anulado', i, { p: id, p2: z < .3 ? otro : id, tipo, txt: z < .68 ? 'fuera de juego' : z < .88 ? 'falta previa' : 'mano', var: this.rev }); }
    e.tiros++;
    if (q < .36) { e.pue++; if (por >= 0) this.nota(r, por, .07); this.evento('parada', i, { p: id, p2: por, tipo }); if (rnd() < .4) e.cor++; } else if (q < .385) this.evento('palo', i, { p: id, tipo }); else this.evento('fuera', i, { p: id, tipo });
  }
  falta(i) {
    const e = this.eq[i], o = this.eq[1 - i]; e.fal++;
    const id = this.elige(e, (p, s) => s === 0 ? .05 : .5 + Math.exp((p.at[2] - 60) / 22)); if (id < 0) return;
    if (rnd() < [.008, .0125, .021][e.t.ent - 1]) return this.penalti(1 - i, id);
    const am = .155 * [.7, 1, 1.45][e.t.ent - 1] * (.5 + J(id).at[2] / 130);
    const q = rnd();
    if (q < am * .022) this.roja(i, id, 'roja');
    else if (q < am) { this.nota(e, id, -.25); if (e.am[id]) { if (rnd() < .5) this.roja(i, id, 'doble'); } else { e.am[id] = 1; this.evento('amarilla', i, { p: id, txt: pick(AMARILLAS) }); } }
  }
  roja(i, id, tipo) {
    const e = this.eq[i]; let txt = 'doble amarilla', n = 1;
    if (tipo === 'roja') { let t = rnd() * 100; const m = ROJAS.find(x => (t -= x[1]) <= 0) || ROJAS[0], z = this.comp.tipo === 'euro' ? 4 : { España: 2, Inglaterra: 3 }[C(e.c).p] || 5; txt = m[0]; n = ri(m[z][0], m[z][1]); }
    this.nota(e, id, -1.6); (e.rojas = e.rojas || []).push([id, tipo, n, txt]); this.evento('roja', i, { p: id, tipo, txt, n, var: tipo === 'roja' && this.rev && rnd() < .35 ? this.rev : '' }); this.sale(i, id); this.calcula();
  }
  penalti(i, culpable) {
    const e = this.eq[i], r = this.eq[1 - i], id = e.t.pen >= 0 && e.t.xi.includes(e.t.pen) ? e.t.pen : e.t.xi.filter(x => x >= 0).sort((a, b) => J(b).at[7] - J(a).at[7])[0], por = r.t.xi[0];
    if (id === undefined) return;
    this.evento('penalti', i, { p: id, p2: culpable, var: this.rev && rnd() < .3 ? this.rev : '' });
    if (this.vivo && this.mio >= 0 && !this.auto) { this.pend = { i, id }; return; } this.resuelve(i, id, rnd() < this.acierto(id, por));
  }
  acierto(id, por) { const p = J(id); return lim(.76 + (p.at[7] - (por >= 0 ? J(por).at[9] : 20)) * .004 + (A.tiene(p, 'hielo') ? .04 : 0) + (p.an || 0) * .012, .55, .93); }
  resuelve(i, id, dentro) { const e = this.eq[i], r = this.eq[1 - i], por = r.t.xi[0]; if (dentro) this.gol(i, id, -1, 'penalti'); else { e.tiros++; if (por >= 0) this.nota(r, por, .8); this.nota(e, id, -.6); this.evento('penfallo', i, { p: id, p2: por }); } }
  /* Lanzamiento con tu decisión: tl y pl son los lados del tiro y del portero (0 izquierda, 1 centro, 2 derecha); el que falta lo elige el rival.
     Si el portero acierta el lado lo para casi la mitad de las veces; si no, solo falla el lanzador. A la larga sale lo mismo que en un penalti normal. */
  duelo(id, por, tl, pl) {
    const m = G.pch || (G.pch = []), pr = [.36, .28, .36].map((x, k) => m.length < 3 ? x : x * .55 + .45 * m.filter(z => z === k).length / m.length), az = w => { const q = rnd(); return q < w[0] ? 0 : q < w[0] + w[1] ? 1 : 2; }; // los porteros estudian hacia dónde sueles tirar
    if (tl === undefined) tl = az([.43, .14, .43]); else if (pl === undefined) { pl = az(pr); m.push(tl); if (m.length > 8) m.shift(); } if (pl === undefined) pl = az(pr); const k = (this.acierto(id, por) - .76) * 1.5, q = rnd();
    const gol = tl === pl ? q < (tl === 1 ? .3 : .52) + k : q < (tl === 1 ? .97 : .93) + k * .4; return { tl, pl, gol, fuera: !gol && tl !== pl };
  }
  lanzaPen(tl, pl, id) { const d = this.pend; if (!d) return null; if (tl === undefined && pl === undefined) { delete this.pend; this.ult = []; this.resuelve(d.i, d.id, rnd() < this.acierto(d.id, this.eq[1 - d.i].t.xi[0])); this.calcula(); this.final(); return { ev: this.ult, i: d.i, id: d.id }; } delete this.pend; if (id !== undefined && this.eq[d.i].t.xi.includes(id)) d.id = id; const x = this.duelo(d.id, this.eq[1 - d.i].t.xi[0], tl, pl); this.ult = []; this.resuelve(d.i, d.id, x.gol); this.calcula(); this.final(); return Object.assign(x, { ev: this.ult, i: d.i, id: d.id }); }
  /* Tanda interactiva: tira primero el de casa. Devuelve el lanzamiento y si ha terminado */
  empiezaTanda() { const orden = e => e.t.xi.filter(x => x >= 0).sort((a, b) => J(b).at[7] + (A.tiene(J(b), 'hielo') ? 12 : 0) - J(a).at[7] - (A.tiene(J(a), 'hielo') ? 12 : 0)); this.tn = { r: [[], []], o: this.eq.map(orden), t: 0 }; }
  turno() { const n = this.tn, i = n.t; return { i, id: n.o[i][n.r[i].length % n.o[i].length], por: this.eq[1 - i].t.xi[0] }; }
  lanzaTanda(tl, pl, id) {
    const n = this.tn, u = this.turno(), i = u.i; if (id !== undefined && n.o[i].includes(id)) { const k = n.r[i].length % n.o[i].length, z = n.o[i].indexOf(id); [n.o[i][k], n.o[i][z]] = [n.o[i][z], n.o[i][k]]; u.id = id; }
    const x = this.duelo(u.id, u.por, tl, pl); n.r[i].push(x.gol ? 1 : 0); n.t = 1 - i; const [a, b] = n.r, g = l => l.reduce((s, v) => s + v, 0), ga = g(a), gb = g(b), ra = 5 - a.length, rb = 5 - b.length;
    const fin = ra > 0 || rb > 0 ? ga > gb + Math.max(0, rb) || gb > ga + Math.max(0, ra) : a.length === b.length && ga !== gb; if (fin) { this.pen = [ga, gb]; this.ult = []; this.evento('tanda', ga > gb ? 0 : 1, { pen: this.pen }); this.fin = true; this.evento('final', 0, {}); delete this.pideTanda; } return Object.assign(x, u, { fin });
  }
  lesion(i) {
    const e = this.eq[i], id = this.elige(e, (p, s) => (s === 0 ? .3 : 1) * (1.8 - p.en / 100) * (edad(p) > 31 ? 1.4 : 1)); if (id < 0) return;
    const p = J(id), o = this.eq[1 - i], cul = rnd() < .5 ? this.elige(o, (q, s) => s === 0 ? 0 : .5 + q.at[2] / 60) : -1;
    if (rnd() < .22) { p.en = Math.max(20, p.en - 14); this.evento('golpe', i, { p: id, p2: cul }); return; } // sigue jugando, mermado
    const l = lesiona(p, e.c === G.yo ? C(G.yo).emp.fisio.niv : 0);
    this.evento('lesion', i, { p: id, p2: l[4] ? cul : -1, txt: l[0], sem: p.les }); const k = this.sale(i, id, 1);
    if (e.c === G.yo && !this.auto) this.pausa = 'lesion';
    else this.entra(i, k);
    this.calcula();
  }
  entra(i, k) { const e = this.eq[i]; if (k < 0 || e.t.xi[k] >= 0) return; const s = FORM[e.t.f][k], d = e.t.sup.slice().sort((a, b) => nivel(J(b), s) - nivel(J(a), s))[0]; if (d !== undefined && e.cam < 5) this.cambio(i, -1, d, k); }
  banquillo(k) {
    if (![58, 68, 76, 83].includes(this.min)) return;
    const e = this.eq[k], dif = e.g - this.eq[1 - k].g; e.t.ment = this.min < 68 ? e.t.ment : dif < 0 ? 4 : dif > 0 && this.min > 75 ? 2 : 3;
    let peor = -1, pv = 1;
    e.t.xi.forEach((id, i) => { if (id < 0 || i === 0) return; const s = FORM[e.t.f][i], q = nivel(J(id), s); e.t.sup.forEach(x => { const v = nivel(J(x), s) - q; if (v > pv - 2.5 + (J(id).en > 70 ? 4 : 0)) { pv = v + 2.5; peor = [id, x]; } }); });
    if (peor !== -1) this.cambio(k, peor[0], peor[1]);
  }
  final() {
    const [x, y] = this.eq, em = () => x.g + this.prev[0] === y.g + this.prev[1];
    if (this.min === 45) this.evento('descanso', 0, {});
    if (this.min === 90 && !(this.m.ko && em())) this.fin = true;
    if (this.min === 90 && !this.fin) this.evento('prorroga', 0, {});
    if (this.min === 120 && em() && this.vivo && this.mio >= 0 && !this.auto) { this.pideTanda = 1; this.empiezaTanda(); return; }
    if (this.min === 120) { this.fin = true; if (em()) { const p = [0, 0]; for (let i = 0; i < 5; i++) { p[0] += rnd() < .76; p[1] += rnd() < .76; } while (p[0] === p[1]) { p[0] += rnd() < .76; p[1] += rnd() < .76; } this.pen = p; this.evento('tanda', p[0] > p[1] ? 0 : 1, { pen: p }); } }
    if (this.fin) this.evento('final', 0, {});
  }
  ganador() { const d = this.eq[0].g + this.prev[0] - this.eq[1].g - this.prev[1]; return d > 0 ? 0 : d < 0 ? 1 : this.pen ? (this.pen[0] > this.pen[1] ? 0 : 1) : -1; }
  aplica() { // guarda resultado, goles, tarjetas, moral...
    if (this.hecho) return; this.hecho = 1;
    const { m, comp } = this, [x, y] = this.eq; m.gh = x.g; m.ga = y.g; if (this.pen) m.pen = this.pen;
    const amis = comp.tipo === 'torneo'; if (!amis) this.ev.filter(e => e.t === 'gol').forEach(e => { J(e.p).g++; if (e.p2 >= 0) J(e.p2).as++; comp.gol[e.p] = (comp.gol[e.p] || 0) + 1; });
    if (this.eq.some(e => e.c === G.yo)) m.ev = this.ev.filter(e => ['gol', 'roja'].includes(e.t)).map(e => [e.m, e.i, J(e.p).n, e.t]);
    if (comp.tab && m.k === undefined) [[x, y], [y, x]].forEach(([a, b]) => { const f = comp.tab.find(t => t.c === a.c); f.pj++; f.gf += a.g; f.gc += b.g; if (a.g > b.g) { f.g++; f.pt += 3; f.u += 'G'; } else if (a.g === b.g) { f.e++; f.pt++; f.u += 'E'; } else { f.p++; f.u += 'P'; } f.u = f.u.slice(-5); });
    if (m.k !== undefined && m.ko) { const t = comp.rondas[m.k][m.t], w = this.ganador(); t.w = w === 0 ? m.h : m.a; }
    this.eq.forEach(e => { if (e.xi0) { const c = C(e.c); c.coh = lim((c.coh === undefined ? 50 : c.coh) + 6 + R.v('coro') * 1.5 - e.nuevos * 3.2, 0, 100); c.ult11 = e.xi0; } });
    this.eq.forEach((e, i) => {
      const dif = Math.sign(e.g - this.eq[1 - i].g); if (i === this.mio) { e.m0 = {}; plantilla(e.c).forEach(p => { e.m0[p.id] = p.mo; }); }
      const am = ambito(comp), avisa = [];
      G.idx[e.c].forEach(id => { const p = J(id); if (!p.sa) return; claves(p, am).forEach(k => { if (p.sa[k] && !--p.sa[k]) delete p.sa[k]; }); totalSan(p); }); // cumplen los sancionados
      const gl = {}; this.ev.forEach(x => { if (x.t === 'gol' && x.i === i) gl[x.p] = (gl[x.p] || 0) + 1; });
      G.idx[e.c].forEach(id => {
        const p = J(id), g = gl[id] || 0; if (!e.jug.has(id)) return vive(p, 0, 0, dif, 0, undefined, comp.id);
        const s = e.sit[id], n = lim(6 + dif * .5 + (e.not[id] || 0) + (rnd() - .5) * 1.4 + (this.eq[1 - i].g === 0 && LINEA[p.pos] < 2 ? .5 : 0) - (s === undefined ? 0 : (1 - Math.min(1, e.fa[id] || 1)) * 4) + (e.jug.has(p.ami) ? .15 : 0) - (e.jug.has(p.roz) ? .35 : 0), 2, 10);
        e.not[id] = n; if (amis) return vive(p, 1, n, dif, g, s, comp.id); p.nt = (p.nt * p.pj + n) / (p.pj + 1); p.pj++; rendimiento(p, n, dif, e, g); vive(p, 1, n, dif, g, s, comp.id); if (e.c === G.yo) { if (p.pos === 0 && !this.eq[1 - i].g) p.pc = (p.pc || 0) + 1; V.miraMeta(p); }
      });
      if (i === this.mio) { e.goles = gl; e.sinTrofeo = amis; A.despues(this, dif, i === 0 && !this.neutral); }
      if (amis) { e.goles = gl; e.sanc = []; if (e.c === G.yo) this.ev.filter(x => x.t === 'lesion' && x.i === i).forEach(x => { recuerda(J(x.p), 'les', `${x.txt}, ${semanas(x.sem)}`); noticia('med', `${J(x.p).n} se lesiona: ${x.txt} (${semanas(x.sem)} de baja).`); }); return; }
      const expulsados = e.rojas || [], doble = new Set(expulsados.filter(x => x[1] === 'doble').map(x => x[0]));
      Object.keys(e.am).forEach(k => { // las amarillas de quien acaba expulsado por doble amonestación no cuentan para el ciclo
        const p = J(k); p.am++; if (doble.has(p.id)) return; p.ta = p.ta || {}; const n = p.ta[am] = (p.ta[am] || 0) + 1, x = castigo(pais(p), am, n, C(e.c).l, jornada(C(e.c).l)); if (x) { sanciona(p, am, x); avisa.push([p.id, x, `${n} amarillas`]); }
      });
      expulsados.forEach(([id, , n, txt]) => { const p = J(id); p.rj = (p.rj || 0) + 1; sanciona(p, am === 'C' && pais(p) === 'Inglaterra' ? 'L' : am, n); avisa.push([id, n, txt]); });
      e.goles = gl; if (e.c === G.yo) e.dice = V.declara(e, this.eq[1 - i]);
      e.sanc = avisa; if (e.c === G.yo) { avisa.forEach(([id, n, t]) => noticia('san', `${J(id).n}, sancionado ${n} partido${n > 1 ? 's' : ''} en ${comp.n} por ${t}.`)); this.ev.filter(x => x.t === 'lesion' && x.i === i).forEach(x => { recuerda(J(x.p), 'les', `${x.txt}, ${semanas(x.sem)}`); noticia('med', `${J(x.p).n} se lesiona: ${x.txt} (${semanas(x.sem)} de baja).`); }); }
    });
  }
}

/* ---------- avance del tiempo ---------- */
const partidosDe = (w, s) => { const o = []; Object.values(G.comp).forEach(c => c.p.forEach(m => { if (m.w === w && m.s === s && m.gh === undefined) o.push([m, c]); })); return o; };
function miPartido() { return partidosDe(G.sem, G.slot).find(([m]) => m.h === G.yo || m.a === G.yo) || null; }
function proximo(club) { let b = null; Object.values(G.comp).forEach(c => c.p.forEach(m => { if (m.gh === undefined && (m.h === club || m.a === club) && (!b || m.w * 2 + m.s < b[0].w * 2 + b[0].s)) b = [m, c]; })); return b; }
const mercado = () => G.sem <= 2 || (G.sem >= 20 && G.sem <= 24);

/* Juega la jornada actual. `mio`: lista de partidos ya jugados en pantalla (opcional). */
function juegaJornada(mio) {
  const l = partidosDe(G.sem, G.slot), res = [];
  l.forEach(([m, c]) => {
    let p = (mio || []).find(x => x.m === m);
    if (!p) { p = new Partido(m, c); p.auto = 1; }
    while (!p.fin) p.paso();
    p.aplica(); res.push(p);
    if (m.h === G.yo || m.a === G.yo) { trasMiPartido(p); if (c.tipo !== 'torneo') R.partido(p); }
  }); if (res.length) R.jornada(res);
  Object.values(G.comp).forEach(c => { if (c.rondas) avanzaKO(c); });
  const lg = L(C(G.yo).l); if (lg && lg.tipo === 'liga' && !lg.dada && lg.p.length && lg.p.every(m => m.gh !== undefined)) { lg.dada = 1; const o = ordena(lg); trofeo(lg, o[0].c, o[1].c); }
  if (G.slot === 0) G.slot = 1; else { semanal(); G.slot = 0; G.sem++; if (G.sem === 0) { cierraComerciales(C(G.yo)); if (!G.comp.CO) nuevaCopa(C(G.yo).p); } if (G.sem === 44) montaPromociones(); }
  return res;
}
/* Primas por ganar: se eligen antes del partido, solo se pagan con victoria y animan menos cuanto más se repiten */
const PRIMAS = ['Normal', 'Doble', 'Especial'], efPrima = k => [0, .012, .024][k] * (1 - (G.prh || 0));
const costePrima = k => { const c = C(G.yo); return (c.f0 > 78 ? 25e4 : c.f0 > 70 ? 3e4 : 3e3) + (k ? redondea(fichas(G.yo) * [0, .004, .011][k]) : 0); };
function trasMiPartido(p) {
  const i = p.m.h === G.yo ? 0 : 1, e = p.eq[i], r = p.eq[1 - i], c = C(G.yo), res = Math.sign(e.g - r.g), esp = (c.f0 - C(r.c).f0) * .09 + (i === 0 ? .25 : -.25);
  const cf0 = G.conf; G.conf = lim(G.conf + (res * 3.2 - lim(esp, -2.2, 2.2)) * (p.comp.tipo === 'liga' ? 1 : p.comp.tipo === 'torneo' ? .15 : .6), 0, 100);
  G.racha = lim(G.racha * .8 + res, -5, 5);
  if (G.conf < cf0) G.conf = cf0 - (cf0 - G.conf) * dif()[2]; const pk = G.pri || 0, primas = costePrima(pk);
  G.prh = lim((G.prh || 0) + [-.2, .3, .5][pk], 0, 1); G.pri = 0;
  if (res > 0) {
    gasto('primas', primas);
    [c.tv, c.cam, c.val].forEach((k, j) => { if (k && k.vic) ingreso(j ? 'publicidad' : 'television', k.vic); });
    if (p.comp.id === 'CH') ingreso('premios', 2.1e6); if (p.comp.id === 'EL') ingreso('premios', 4.5e5);
  }
  if (p.comp.tipo === 'euro' && p.m.r === 1) ingreso('premios', p.comp.id === 'CH' ? 18e6 : 4e6);
  if (p.comp.tipo === 'copa') ingreso('premios', 6e4);
  if (i === 0 && !p.neutral) {
    const a = asistencia(p); p.pub = a.total;
    ingreso('taquilla', a.pago * c.entrada * (1 + R.v('taqu') * .04)); ingreso('bares', Math.round(a.total * (1.2 + c.est.serv.bares * .9 + c.est.serv.parking * .35)));
    if (c.est.serv.palcos) ingreso('palcos', Math.round(c.est.serv.palcos * c.a * .55 * ENTREL(c)));
  } else p.pub = Math.round(C(p.m.h).a * (.55 + rnd() * .4));
}
const ENTREL = c => (ENT[c.l] || 24) / 24;
function asistencia(p) {
  const c = C(G.yo), r = C(p.m.a), s = c.est.serv, liga = p.comp.tipo === 'liga';
  const tirón = lim(1 + (r.f0 - c.f0) * .022, .85, 1.3) * (liga ? 1 : p.comp.tipo === 'euro' ? 1.15 : .8) * (r.p === c.p && r.padre < 0 ? 1 : .97);
  const ganas = .78 + G.conf / 260 + G.racha * .025 + (s.marcador + s.luz + s.parking + s.bares) * .008;
  const precio = Math.pow(precioRef(c) / Math.max(1, c.entrada), 1.15);
  const clima = rnd() < .2 ? .86 : 1, abon = Math.round(c.abon * (.8 + rnd() * .15));
  const pago = Math.round(Math.max(0, Math.min(c.a - c.abon, (c.soc * tirón * ganas - c.abon * .8) * precio * clima)));
  return { abon, pago, total: Math.min(c.a, abon + pago) };
}
/* Artículo de cada club: la Real Sociedad, la Juventus, las Palmas sin artículo… */
const FEMC = /^(Real Sociedad|Juve|Roma$|Lazio|Atalanta|Fiorentina|Sampdoria|Salernitana|Cremonese|Cultural|Ponferradina|Gimn[aà]sti[cg]a|Gimnasia|Unión |SD |UD |AD |Universidad|Balompédica|Estrela|Recoleta)/;
const el = c => /^Las /.test(c.n) ? c.n : (FEMC.test(c.n) ? 'la ' : 'el ') + c.n, El = c => { const x = el(c); return x[0].toUpperCase() + x.slice(1); }, del = c => { const x = el(c); return x.startsWith('el ') ? 'd' + x : 'de ' + x; }, al = c => { const x = el(c); return x.startsWith('el ') ? 'a' + x.slice(1) : 'a ' + x; };
const noticia = (t, x) => { G.not.unshift({ s: G.sem, d: G.slot, a: G.anyo, t, x }); if (G.not.length > 120) G.not.length = 120; };
function ingreso(k, v) { const c = C(G.yo); v = Math.round(v); c.caja += v; c.fin.ing[k] = (c.fin.ing[k] || 0) + v; }
/* En junio la directiva se queda la mitad del beneficio que no hayas invertido, sin bajar de un año de sueldos en caja */
function reserva() { const c = C(G.yo), r = c.cj0 === undefined ? 0 : Math.min((c.caja - c.cj0) * .5, c.caja - fichas(G.yo)); return r > 3e5 ? redondea(r) : 0; }
function gasto(k, v) { const c = C(G.yo); v = Math.round(v); c.caja -= v; c.fin.gas[k] = (c.fin.gas[k] || 0) + v; }

function semanal() {
  const c = C(G.yo), s = c.est.serv, emp = c.emp, pl0 = plantilla(G.yo), moEq = pl0.length ? suma(pl0, p => p.mo) / pl0.length : 60; if (G.enc && --G.enc.s <= 0) informe();
  G.jug.forEach(p => {
    if (!p || p.c < 0) return;
    const mio = p.c === G.yo;
    p.en = lim(p.en + (mio ? 19 + emp.fisico.niv * 2 + s.ciudad - c.ent.int * 3.5 + R.v('fisi') * 1.5 : 24) + p.at[1] * .06 - (edad(p) > 32 ? 2.5 : 0), 0, 100);
    if (p.les) { parado(p); p.les--; if (!p.les) { vuelve(p); p.en = Math.min(p.en, 72); if (mio) noticia('med', `${p.n} recibe el alta médica.`); p.lesT = ''; } }
    if (mio) p.mo = lim(p.mo + (A.animoBase(p, moEq) - p.mo) * .1, 3, 100); else p.mo += (68 - p.mo) * .06;
  });
  // lesiones en entrenamiento
  if (rnd() < [.05, .09, .16][c.ent.int] * (1.2 - emp.fisio.niv * .12)) { const p = pick(plantilla(G.yo).filter(x => !x.les)); if (p) { const l = lesiona(p, emp.fisio.niv, LESIONES.filter(x => !x[4])); recuerda(p, 'les', `${l[0]}, ${semanas(p.les)}`); noticia('med', `${p.n} se lesiona entrenando: ${l[0]} (${semanas(p.les)}).`); } }
  if ((G.sem + 4) % 4 === 3) evoluciona(); trabajo();
  V.semana(); A.semana(); cantera(); R.semana(); obras(c); finSemana(c); mercadoIA(); ofertasPorMis();
  if (G.sem === 24 || G.sem === 2) noticia('fich', 'Se cierra el mercado de fichajes.');
  if (G.sem === 21) { const n = plantilla(G.yo).filter(p => p.ct <= G.anyo + 1 && p.ced === undefined); if (n.length) noticia('fich', `Acaban contrato en junio: ${n.map(p => p.n).join(', ')}. Si no renuevan, se irán gratis.`); }
  if (G.sem === 19) G.jug.forEach(p => { if (p && p.c >= 0 && p.c !== G.yo && p.ced === undefined && p.ct === G.anyo + 1 && rnd() < (rango(p) < 14 ? .85 : .45)) contrato(p, ri(3, 5)); }); // los clubes renuevan a los importantes antes de enero
  if (G.sem === 19) noticia('fich', 'La próxima semana se abre el mercado de invierno.');
  if (G.conf < 25 && G.sem > 8 && G.sem % 3 === 0) noticia('club', 'La directiva está muy descontenta. Tu puesto peligra.');
  if (G.conf <= 5 && G.sem > 8 && G.sem < FINLIGA) G.despido = 1;
}
function sube(p, n, foco) { p.me = lim(p.me + n, 30, 96); const k = foco && foco.length ? foco : [0, 1, 3, 4, 5, 6, 7, 8]; for (let i = 0; i < 3; i++) { const a = p.pos === 0 && i < 2 ? 9 : pick(k); p.at[a] = lim(p.at[a] + n * ri(1, 2), 5, 98); } if (p.pos === 0) p.at[9] = lim(p.at[9] + n, 5, 98); }
const FOCOS = [['General', []], ['Físico', [0, 1]], ['Técnica', [3, 5]], ['Pase y control', [6, 3]], ['Ataque', [4, 7]], ['Defensa', [8, 1]], ['Porteros', [9]]];
function evoluciona() {
  const c = C(G.yo);
  G.jug.forEach(p => {
    if (!p || p.c < 0) return; const e = edad(p), mio = p.c === G.yo;
    const tr = mio ? .75 + c.emp.segundo.niv * .1 + c.ent.int * .12 + c.est.serv.ciudad * .04 : 1;
    const foco = mio ? FOCOS[c.ent.foco][1] : null;
    if (p.les) return; if (e < 29 && p.me < p.pot) { const juega = p.pj > G.sem * .35 ? 1.35 : .75; if (rnd() < (e < 21 ? .26 : e < 24 ? .19 : .1) * tr * juega) { sube(p, 1, foco); if (mio) { p.sub = G.sem; recuerda(p, 'sube', p.me); noticia('ent', `${p.n} progresa en los entrenamientos (media ${p.me}).`); } } } else if (e > 31 && rnd() < (e - 30) * .035 * (p.pos === 0 ? .4 : 1) * (mio ? 1.25 - c.emp.fisico.niv * .08 : 1)) sube(p, -1);
    else if (mio && c.ent.foco && rnd() < .12 * tr) { const a = pick(FOCOS[c.ent.foco][1]); if (a !== 9 || p.pos === 0) p.at[a] = lim(p.at[a] + 1, 5, 98); }
  });
}

/* Trabajo individual: el segundo entrenador tiene dos plazas por estrella. k 1-6 es un FOCO; 100 + puesto, aprender ese puesto */
const plazas = () => C(G.yo).emp.segundo.niv * 2, enTrabajo = () => plantilla(G.yo).filter(p => p.esp);
function especial(id, k) {
  const p = J(id); if (!k) { delete p.esp; return ''; } if (p.c !== G.yo) return 'No es jugador tuyo.'; if (!p.esp && enTrabajo().length >= plazas()) return plazas() ? `El segundo entrenador solo puede con ${plazas()} a la vez.` : 'No tienes segundo entrenador.';
  p.esp = k; return '';
}
function trabajo() {
  const n = C(G.yo).emp.segundo.niv; if (!n) return enTrabajo().forEach(p => { delete p.esp; });
  enTrabajo().slice(0, plazas()).forEach(p => {
    if (p.les) return;
    if (p.esp >= 100) { const s = p.esp - 100; p.ap = p.ap || {}; p.ap[s] = (p.ap[s] || 0) + .5 + n * .12; if (p.ap[s] >= APRENDE) { p.alt.push(s); delete p.ap[s]; delete p.esp; recuerda(p, 'apren', s); noticia('ent', `${p.n} ya domina el puesto de ${POS[s]}.`); } return; }
    if (rnd() < .16 + n * .05) { const a = pick(FOCOS[p.esp][1]); p.at[a] = lim(p.at[a] + 1, 5, 98); }
    if (p.me < p.pot) { p.fr = red2((p.fr || 0) + .03 + n * .012); if (p.fr >= 1) { p.fr = red2(p.fr - 1); sube(p, 1, FOCOS[p.esp][1]); recuerda(p, 'sube', p.me); noticia('ent', `${p.n} sube a ${p.me} gracias al trabajo individual.`); } }
  });
}

/* ---------- club: empleados, estadio, comercial ---------- */
const EMPLEADOS = [
  { id: 'segundo', n: 'Segundo entrenador', d: 'Acelera la mejora de los jugadores' }, { id: 'fisico', n: 'Preparador físico', d: 'Recuperan antes la energía' },
  { id: 'fisio', n: 'Fisioterapeuta', d: 'Menos lesiones y más cortas' }, { id: 'psico', n: 'Psicólogo', d: 'Mantiene alta la moral' },
  { id: 'ojeador', n: 'Ojeador', d: 'Ve la proyección real de los jugadores' }, { id: 'tecnico', n: 'Secretario técnico', d: 'Consigue mejores precios al fichar y vender' },
  { id: 'juven', n: 'Responsable de cantera', d: 'Mejores juveniles y progresan antes' }, { id: 'comercial', n: 'Director comercial', d: 'Más ventas y mejores contratos' }];
const sueldoEmp = (niv, c) => redondea(9000 * Math.pow(2.1, niv) * (c.f0 > 78 ? 3 : c.f0 > 70 ? 1.6 : 1));
const GRADAS = ['Tribuna', 'Preferencia', 'Fondo Norte', 'Fondo Sur'];
const SERV = { cesped: ['Césped', 'Menos desgaste y mejor juego', 8e4], parking: ['Aparcamiento', 'Más público e ingresos', 1.5e5], bares: ['Bares', 'Más ingresos por espectador', 9e4], tienda: ['Tienda oficial', 'Más ventas de merchandising', 1.8e5], marcador: ['Videomarcador', 'Atrae más público', 1.2e5], luz: ['Iluminación', 'Atrae más público', 1e5], palcos: ['Palcos VIP', 'Ingreso fijo por partido en casa', 4e5], ciudad: ['Ciudad deportiva', 'Mejora entrenamiento y cantera', 6e5] };
const costeServ = (k, niv, c) => redondea(SERV[k][2] * Math.pow(2.2, niv) * (.6 + c.a / 25000));
const costeGrada = n => n * 1100;
function amplia(g, n) { const c = C(G.yo), k = costeGrada(n); if (c.caja < k) return 'No hay dinero en caja.'; if (c.est.obras.some(o => o.g === g)) return 'Esa grada ya está en obras.'; gasto('obras', k); c.est.obras.push({ g, n, s: 6 + Math.ceil(n / 700) }); return ''; }
function mejora(k) { const c = C(G.yo), niv = c.est.serv[k], q = costeServ(k, niv, c); if (niv >= 5) return 'Ya está al máximo.'; if (c.caja < q) return 'No hay dinero en caja.'; if (c.est.obras.some(o => o.k === k)) return 'Ya está en obras.'; gasto('obras', q); c.est.obras.push({ k, s: 3 + niv * 2 }); return ''; }
function obras(c) { c.est.obras = c.est.obras.filter(o => { if (--o.s > 0) return true; if (o.k) { c.est.serv[o.k]++; noticia('club', `Obra terminada: ${SERV[o.k][0]} sube a nivel ${c.est.serv[o.k]}.`); } else { c.est.gr[o.g] += o.n; c.a += o.n; noticia('club', `Obra terminada: ${GRADAS[o.g]} gana ${o.n} localidades.`); } return false; }); }

const MERCH = [{ id: 'cam', n: 'Camisetas', co: 24, pvp: 75, peso: 1 }, { id: 'buf', n: 'Bufandas', co: 4, pvp: 16, peso: 1.1 }, { id: 'bal', n: 'Balones', co: 7, pvp: 24, peso: .5 }, { id: 'gor', n: 'Gorras', co: 5, pvp: 18, peso: .6 }, { id: 'ban', n: 'Banderas', co: 3, pvp: 12, peso: .7 }, { id: 'taz', n: 'Tazas', co: 2, pvp: 9, peso: .6 }, { id: 'cha', n: 'Chándales', co: 28, pvp: 80, peso: .4 }, { id: 'pel', n: 'Peluches', co: 6, pvp: 20, peso: .35 }];
const topeSoc = c => c.a * lim(1 + (c.f0 - (G.fl[c.l] || c.f0)) * .05, .8, 2); // la masa social depende del estadio y del nivel del equipo
function demanda(c, m) { const est = suma(plantilla(c.id).map(p => p.me).sort((a, b) => b - a).slice(0, 3), x => x) / 3; return c.soc * .016 * Math.min(1.2, .4 + ENTREL(c) * .35) * m.peso * Math.exp((est - 72) * .045) * (.6 + G.conf / 130) * (1 + c.est.serv.tienda * .16 + c.emp.comercial.niv * .07) * Math.pow(m.pvp / Math.max(1, c.merch[m.id].pv), 1.8) * (G.sem >= 17 && G.sem <= 20 ? 1.9 : G.sem < 2 ? 1.4 : 1); }
function compraStock(id, n) { const c = C(G.yo), m = MERCH.find(x => x.id === id), k = n * m.co; if (c.caja < k) return 'No hay dinero en caja.'; gasto('merchandising', k); c.merch[id].st += n; return ''; }
function finSemana(c) {
  let v = 0; MERCH.forEach(m => { const x = c.merch[m.id], q = Math.min(x.st, Math.round(demanda(c, m) * (.8 + rnd() * .4))); x.st -= q; x.ven = q; v += q * x.pv; if (x.auto && x.st < q * 2 + 5) { const n = Math.max(20, q * 6), k = n * m.co * 1.05; if (c.caja > k) { gasto('merchandising', k); x.st += n; } } });
  if (v) ingreso('merchandising', v);
  gasto('sueldos', fichas(c.id) / 50); gasto('empleados', suma(EMPLEADOS, e => c.emp[e.id].niv ? sueldoEmp(c.emp[e.id].niv, c) : 0) / 50);
  gasto('mantenimiento', c.a * .9 + suma(Object.values(c.est.serv), x => x * x * 160));
  gasto('estructura', tvBase(c) * .5 / 50);
  [['television', c.tv], ['publicidad', c.cam], ['publicidad', c.val]].forEach(([k, x]) => { if (x && G.sem >= 0) ingreso(k, x.fijo / 46); });
  if (c.deuda) { const q = Math.min(c.deuda, Math.ceil(c.deudaIni / 50)); gasto('credito', q + c.deuda * .0016); c.deuda -= q; }
  if (c.caja < 0) { gasto('intereses', -c.caja * .002); G.conf = lim(G.conf - (c.caja < -fichas(c.id) * .25 ? 3 : .6), 0, 100); if (G.sem % 4 === 0) noticia('club', 'El club está en números rojos. La directiva pide vender o pedir un crédito.'); }
  const mx = topeSoc(c), g = (G.conf - 50) * .00012 + G.racha * .0006; c.soc = Math.max(300, Math.round(c.soc > mx ? c.soc - (c.soc - mx) * .02 : c.soc * (1 + (g > 0 ? g * lim((mx - c.soc) / (mx * .25), 0, 1) : g))));
  c.fin.sem.push(c.caja); if (c.fin.sem.length > 60) c.fin.sem.shift();
  c.fin.ult = { sem: G.sem };
}
const maxCredito = c => Math.max(0, redondea(fichas(c.id) * .8 + 2e5) - c.deuda);
function credito(n) { const c = C(G.yo); if (n > maxCredito(c)) return 'El banco no concede tanto dinero.'; c.caja += n; c.deuda += n; c.deudaIni = c.deuda; return ''; }
function devuelve() { const c = C(G.yo); if (c.caja < c.deuda) return 'No hay dinero suficiente.'; gasto('credito', c.deuda); c.deuda = 0; return ''; }
const MARCAS = { tv: ['Canal Estrella', 'TeleGol', 'Vía Deporte'], cam: ['Cervezas Tajo', 'Seguros Atlas', 'Electrónica Nova', 'Aerolíneas Sur', 'Café Marqués', 'Banco Ibérico', 'Muebles Roble'], val: ['Refrescos Limón', 'Autos Vega', 'Pinturas Iris', 'Hoteles Costa', 'Pan Molino', 'Neumáticos Roca'] };
function ofertasComerciales(c) {
  const b = tvBase(c), com = 1 + c.emp.comercial.niv * .04, o = {}, v0 = lim(14 + (c.f0 - (G.fl[c.l] || c.f0)) * 1.6, 8, 34); // v0: victorias que se esperan de ti
  [['tv', b], ['cam', b * .3 + c.soc * 40 * ENTREL(c)], ['val', b * .09 + c.soc * 18 * ENTREL(c)]].forEach(([k, x]) => {
    const m = baraja(MARCAS[k]), v = () => (.93 + rnd() * .14) * (k === 'tv' ? 1 : com);
    o[k] = [{ m: m[0], fijo: redondea(x * v()), vic: 0 }, { m: m[1], fijo: redondea(x * .75 * v()), vic: redondea(x * .27 / v0 * v()) }, { m: m[2], fijo: redondea(x * .5 * v()), vic: redondea(x * .54 / v0 * v()) }];
  });
  return o;
}
function firma(k, i) { const c = C(G.yo); c[k] = c.ofc[k][i]; delete c.ofc[k]; }
function cierraComerciales(c) { // al empezar la liga: contratos sin elegir y abonados
  const sin = ['tv', 'cam', 'val'].filter(k => !c[k] && c.ofc[k]); sin.forEach(k => { c[k] = c.ofc[k][0]; delete c.ofc[k]; }); if (sin.length) noticia('club', `No habías elegido ${sin.map(k => ({ tv: 'la televisión', cam: 'la publicidad de la camiseta', val: 'las vallas' }[k])).join(', ').replace(/, ([^,]*)$/, ' ni $1')}: se ha firmado la oferta con más dinero fijo.`);
  const ref = precioRef(c) * 9; c.abon = Math.round(Math.min(c.a * .8, c.soc * .55 * Math.pow(ref / Math.max(1, c.cuota), 1.2) * (.7 + G.conf / 200)));
  ingreso('abonados', c.abon * c.cuota); noticia('club', `Campaña cerrada con ${c.abon.toLocaleString('es-ES')} abonados.`);
}

/* ---------- cantera ---------- */
const MAXJUV = 25, EDJUV = 21, PLANES = ['Suave', 'Normal', 'Intensivo'];
function juvenil(bono, nac, lin) {
  const c = C(G.yo), q = c.emp.juven.niv * .9 + c.est.serv.ciudad * .7 + (bono || 0), e = ri(15, 17), base = c.f0 * .45 + 33;
  const pot = lim(Math.round(base + q + (rnd() + rnd() + rnd() - 1.5) * 13 + (rnd() < .05 ? 9 : 0)), 50, 94);
  const p = joven(G.yo, e, lim(Math.round(pot - 15 - (18 - e) * 2.5 + ri(-4, 3)), 35, 70), pot, lin === undefined || lin < 0 ? undefined : pick([[0], [1, 2, 3, 3], [4, 5, 5, 6, 7, 8], [9, 10, 11, 11]][lin]), nac); p.c = -2; p.mi = p.me; recuerda(p, 'capt'); return p;
}
/* 2 = ya tiene nivel de convocado en su línea, 1 = le falta poco, 0 = verde */
function corte(p) { const l = plantilla(G.yo).filter(x => LINEA[x.pos] === LINEA[p.pos]).map(x => x.me).sort((a, b) => b - a); return l[Math.min(l.length - 1, [1, 5, 5, 3][LINEA[p.pos]])] || 50; }
const listo = p => { const d = p.me - corte(p); return d >= 0 ? 2 : d >= -4 ? 1 : 0; };
const DESTINOS = [['Provincia', 2e4, 0, ['España']], ['Todo el país', 9e4, 1.5, ['España']], ['Europa', 2.5e5, 3, ['Portugal', 'Francia', 'Países Bajos', 'Bélgica', 'Croacia', 'Serbia']], ['África', 3e5, 3.5, ['Senegal', 'Nigeria', 'Ghana', 'Costa de Marfil', 'Marruecos', 'Mali']], ['Sudamérica', 5e5, 4.5, ['Argentina', 'Brasil', 'Uruguay', 'Colombia', 'Ecuador']]];
function capta(i, lin) { const c = C(G.yo), k = DESTINOS[i][1]; if (G.cap) return 'Ya hay un viaje en marcha.'; if (G.juv.length >= MAXJUV) return `La cantera está llena (${MAXJUV}). Sube o descarta a alguno.`; if (c.caja < k) return 'No hay dinero en caja.'; gasto('cantera', k); G.cap = { i, s: 3 + (i > 1 ? 2 : 0), lin }; return ''; }
function cantera() {
  const c = C(G.yo);
  G.juv.forEach(id => { // cada semana entrenan y juegan con los juveniles; el progreso se acumula por décimas
    const p = J(id), pl = p.plan === undefined ? 1 : p.plan; if (p.mi === undefined) p.mi = p.me; if (p.les) { if (!--p.les) { p.lesT = ''; recuerda(p, 'alta', 0); } return; }
    if (G.sem >= 0 && G.sem < FINLIGA) { const n = lim(6.2 + (p.mo - 65) * .015 + (rnd() + rnd() - 1) * 2.4, 3, 10), g = rnd() < [0, .03, .1, .35][LINEA[p.pos]] * (n > 6.5 ? 1.7 : .7) ? 1 : 0; p.jn = red2(n); p.jp = (p.jp || 0) + 1; p.jg = (p.jg || 0) + g; animo(p, (n - 6) * 1.5 + g * 2); p.fo = red2(lim((p.fo || 0) * .72 + (n - 6.1) * .55, -3, 3)); }
    if (p.me < p.pot) { p.fr = red2((p.fr || 0) + (.1 + c.emp.juven.niv * .019 + c.est.serv.ciudad * .011) * lim((c.f0 + 1 - p.me) / 10, .25, 1) * [.75, 1, 1.35][pl] * (1 + (p.fo || 0) * .12) * (.85 + p.mo / 460) * (1 + R.v('cant') * .07)); if (p.fr >= 1) { p.fr = red2(p.fr - 1); sube(p, 1, p.foco ? FOCOS[p.foco][1].concat(0, 1, 3, 6) : null); recuerda(p, 'sube', p.me); } }
    if (rnd() < [.003, .007, .02][pl]) { const l = lesiona(p, c.emp.fisio.niv, LESIONES.filter(x => !x[4] && x[2] < 9)); recuerda(p, 'les', `${l[0]}, ${semanas(p.les)}`); }
    if (!p.li && listo(p) === 2) { p.li = 1; noticia('cant', `${p.n} (${POS[p.pos]}, media ${p.me}) está listo para subir al primer equipo.`); }
  });
  if (G.cap && --G.cap.s <= 0) {
    const d = DESTINOS[G.cap.i], l = [], pais = NACP[c.p] || c.p, n = ri(1, 3);
    for (let i = 0; i < n; i++) { let nac = DATA.nac.indexOf(G.cap.i < 2 ? pais : pick(d[3])); if (nac < 0) nac = undefined; const p = juvenil(d[2], nac, G.cap.lin); G.juv.push(p.id); l.push(p.n); }
    noticia('cant', `Los ojeadores vuelven de «${d[0]}» con ${l.join(', ')}.`); G.cap = null;
  }
}
const NACP = { 'EE. UU.': 'Estados Unidos' };
function promociona(id) { const p = J(id); if (G.idx[G.yo].length >= 35) return 'La plantilla está completa (35).'; G.juv = G.juv.filter(x => x !== id); if (!(p.ct > G.anyo + 1)) { contrato(p, 4); p.su = redondea(p.su * .6); } p.can = 1; mueve(p, G.yo); p.m0 = p.me; p.mo = lim(p.mo + 15, 0, 100); recuerda(p, 'cant'); V.llega(p); noticia('cant', `${p.n} sube al primer equipo.`); return ''; }
function bajaFilial(id) { const p = J(id); if (edad(p) >= EDJUV || p.ced !== undefined) return `Solo pueden bajar a la cantera los menores de ${EDJUV} años.`; if (G.idx[G.yo].length <= 18) return 'La plantilla se queda muy corta.'; if (G.juv.length >= MAXJUV) return 'La cantera está llena.'; mueve(p, -2); p.tv = 0; p.li = 1; p.mi = p.mi === undefined ? p.me : p.mi; G.of = G.of.filter(o => o.id !== id); G.juv.push(id); animo(p, -8); recuerda(p, 'fil'); return ''; }
function descartaJuv(id) { G.juv = G.juv.filter(x => x !== id); J(id).c = -1; J(id).fuera = 1; }

/* ---------- fichajes ---------- */
const capitan = l => l.filter(i => i >= 0).reduce((a, i) => { const v = x => edad(J(x)) + J(x).me * .4 + (caracter(J(x)).n === 'Líder' ? 9 : 0); return a < 0 || v(i) > v(a) ? i : a; }, -1);
const rango = p => p.c < 0 ? 99 : plantilla(p.c).filter(x => x.me > p.me).length;
/* Cuando sobra el dinero, clubes y jugadores lo saben y piden más */
const rico = () => { const c = C(G.yo); return (1 + .12 * lim(c.caja / Math.max(1, fichas(G.yo)) - .6, 0, 2.5)) * dif()[3]; };
function precioPedido(p) { // lo que pide su club
  const r = rango(p), anyos = p.ct - G.anyo; let k = r < 3 ? 1.38 : r < 8 ? 1.2 : r < 14 ? 1.05 : .92; // cerca de su precio de mercado; a la estrella no la sueltan sin un extra
  if (p.tv === 1) k = Math.min(k, 1) * .85;
  if (anyos <= 1) k *= .72; k *= (1.05 - C(G.yo).emp.tecnico.niv * .025) * (1 - R.v('nego') * .03);
  return redondea(Math.min(p.cl, valor(p) * k * rico() * (.94 + (p.id * 37 % 100) / 800)));
}
const negocia = id => G.neg[id] || (G.neg[id] = { n: 0 });
/* Lo que tu jugador vale para el otro club en un intercambio: 0 si no le interesa */
const valeInc = (inc, club) => { const p = J(inc); return !p || p.c !== G.yo || p.ced !== undefined || p.fic === G.anyo || plantilla(club).filter(q => q.me > p.me).length > 15 ? 0 : redondea(valor(p) * (p.ct - G.anyo <= 1 ? .7 : .85)); };
function ofrece(id, din, inc) { // oferta al club vendedor, con dinero y, si se quiere, un jugador
  const p = J(id), v = inc >= 0 ? valeInc(inc, p.c) : 0; if (inc >= 0 && !v) return { ok: 0, x: `${El(C(p.c))} no quiere a ${J(inc).n}.` };
  const q = negocia(id), r = ofreceD(id, din + v, din); if (!r.ok) return r; q.fee = v && q.fee === p.cl ? Math.max(0, p.cl - v) : Math.max(0, q.fee - v); if (v) q.inc = inc; else delete q.inc;
  if (din + v < p.cl && !q.riv && rnd() < .3) { const l = G.clubes.filter(c => c.l && c.id !== G.yo && c.id !== p.c && Math.abs(c.f0 - C(G.yo).f0) < 6 && c.f0 < p.me + 5 && c.pres > q.fee * 1.1 && G.idx[c.id].length < 32); if (l.length) { q.riv = { c: pick(l).id, f: redondea(q.fee * (1.06 + rnd() * .08)) }; r.riv = q.riv; } }
  return r;
}
/* Otro club ha igualado tu oferta: o subes o se lo lleva */
function iguala(id, si) { const p = J(id), q = negocia(id), v = q.riv; if (!v) return ''; if (si) { if (C(G.yo).caja < v.f) return 'No tienes ese dinero en caja.'; q.fee = v.f; delete q.riv; q.riv = null; return ''; } seLoLleva(p, v); return ''; }
function seLoLleva(p, v) { const c = C(v.c), de = C(p.c); c.pres -= v.f; de.pres += v.f; delete G.neg[p.id]; mueve(p, c.id); contrato(p, 4); p.tv = 0; noticia('fich', `${p.n} deja ${el(de)} y ficha por ${el(c)}, que pagó ${eur(v.f)}.`); }
function ofreceD(id, din, caja) {
  const p = J(id), c = C(G.yo), q = negocia(id);
  if (!(p.c >= 0) || p.c === G.yo) return { ok: 0, x: p.c === G.yo ? 'Ya es tuyo.' : 'Está libre: negocia directamente con él.' };
  if (!mercado()) return { ok: 0, x: 'El mercado está cerrado.' }; if (p.ced !== undefined) return { ok: 0, x: 'Está cedido: no se puede negociar.' };
  if (G.idx[G.yo].length >= 35) return { ok: 0, x: 'Tu plantilla ya tiene 35 jugadores.' };
  if (caja > c.caja) return { ok: 0, x: 'No tienes ese dinero en caja.' };
  if (q.no) return { ok: 0, x: `${El(C(p.c))} no quiere seguir negociando esta temporada.` };
  if (G.idx[p.c].length <= 16) return { ok: 0, x: `${El(C(p.c))} no puede quedarse sin más jugadores.` };
  if (din >= p.cl) { q.fee = p.cl; return { ok: 1, x: `Pagas la cláusula de rescisión: ${eur(p.cl)}. Ahora negocia con el jugador.` }; }
  const pide = q.pide || (q.pide = precioPedido(p));
  q.p0 = q.p0 || pide; if (din >= pide * .97) { q.fee = din; return { ok: 1, x: `${El(C(p.c))} acepta la oferta. Ahora negocia con el jugador.` }; }
  q.n++; if (din < pide * .5 || q.n > 4) { if (q.n > 2) q.no = 1; return { ok: 0, x: `${El(C(p.c))} rechaza la oferta y se siente ofendido.` }; }
  q.pide = redondea(Math.max(q.p0 * .9, pide * .9, pide - (din - pide * .5) * .15)); return { ok: 0, x: `${El(C(p.c))} rechaza la oferta. Pide ${eur(q.pide)}.`, pide: q.pide };
}
function exige(p) { // sueldo que pide el jugador para jugar en mi club
  const c = C(G.yo), dif = p.me - c.f0; let k = 1.02 + (p.id * 53 % 100) / 1000 + (caracter(p).n === 'Ambicioso' ? .05 : 0) + Math.max(0, dif - 1) * .06; if (p.c === G.yo) k = 1 + (75 - p.mo) * .004 + (rango(p) < 4 ? .12 : 0) - (A.val(p, 'cf') - 55) * .002 - (A.tiene(p, 'fiel') ? .08 : 0); return redondea(Math.max(p.c === G.yo ? p.su * (edad(p) > 32 ? .7 : .95) : 0, sueldoRef(p) * Math.max(.9, k) * (1 + (rico() - 1) * .6)));
}
function interes(p) { const c = C(G.yo), niv = nivLiga(c.l); if (p.c === G.yo && p.ir) return `${p.n} ha pedido salir y no quiere hablar de renovar.`; if (p.c === G.yo) return hubo(p, 'rota') && p.mo < 45 ? `${p.n} no se fía de ti: le prometiste minutos y no cumpliste.` : p.mo > 22 ? '' : `${p.n} no está a gusto y no quiere renovar.`; const tope = c.f0 + 6 + G.man.pres / 30 + (edad(p) > 32 ? 4 : 0) + (p.c < 0 ? 2 : 0) + (p.tv ? 1.5 : 0) + (p.c >= 0 ? A.tiene(p, 'miras') ? (c.f0 > C(p.c).f0 ? 1 : -1) : A.tiene(p, 'fiel') && !p.tv ? -1 : 0 : 0); return p.me > tope ? `${p.n} no quiere jugar en un equipo de ${niv === 1 ? 'tu nivel' : niv === 2 ? 'segunda categoría' : 'esta categoría'}.` : ''; }
/* Extras del contrato: casa y coche se pagan una vez y rebajan el sueldo; con la cláusula alta pide más, con la baja se conforma con menos (y otros clubes pueden pagarla) */
const CLAUS = [['Baja', 1.5, .95], ['Normal', 2.6, 1], ['Alta', 4.5, 1.08]];
const rebaja = (p, x) => { x = x || {}; return (x.casa ? p.idi || p.c !== G.yo && p.nac !== DATA.nac.indexOf(C(G.yo).p) ? .91 : .94 : 1) * (x.coche ? edad(p) < 25 ? .95 : .97 : 1) * CLAUS[x.cl === undefined ? 1 : x.cl][2] * PAPEL[x.pa === undefined ? 1 : x.pa][1]; };
const costeExtras = (p, x, an) => redondea(sueldoRef(p) * (an || 3) / 2 * ((x && x.casa ? .12 : 0) + (x && x.coche ? .05 : 0)));
const pideSu = (p, x) => { const q = negocia(p.id); if (!q.su) q.su = exige(p); return redondea(q.su * rebaja(p, x)); };
/* Papel prometido: el titular cobra menos pero exige jugar 6 de los 10 primeros; el suplente cobra más por esperar */
const PAPEL = [['Titular', .94, 6], ['Rotación', 1, 0], ['Suplente', 1.1, 0]];
const primaFic = (p, modo) => modo === 'libre' || modo === 'pre' ? redondea(valor(p) * .25) : 0; // llegar gratis tiene su prima
function contrata(id, su, anyos, modo, x) { // modo: 'fichar' | 'libre' | 'renovar' | 'pre'
  const p = J(id), c = C(G.yo), q = negocia(id), no = interes(p); if (no) return { ok: 0, x: no };
  if (q.nj > 3) return { ok: 0, x: `${p.n} ha roto las negociaciones.` };
  const e = edad(p), pide = pideSu(p, x), ext = costeExtras(p, x, anyos), pf = primaFic(p, modo), clau = () => redondea(valor(p) * CLAUS[x && x.cl !== undefined ? x.cl : 1][1]), paga = () => { if (ext) gasto('extras', ext); if (x && x.casa) p.cas = 1; if (pf) gasto('fichajes', pf); }, papel = () => { if (x && x.pa === 0) p.prom = { j: 0, q: 10, n: PAPEL[0][2] }; }; q.vis = 1;
  if (ext + pf && c.caja < ext + pf + (modo === 'fichar' ? q.fee || 0 : 0)) return { ok: 0, x: `No hay dinero en caja para ${pf ? 'la prima de fichaje' : 'la casa y el coche'}.` };
  if (e > 33 && anyos > 2) return { ok: 0, x: 'Los médicos desaconsejan más de 2 años a su edad.' };
  if (su < pide * (.98 - (anyos >= 3 ? .02 : 0)) && rnd() > lim((su / pide - .86) * 5, 0, .55)) { q.nj = (q.nj || 0) + 1; return { ok: 0, x: `${p.n} no acepta: pide ${eur(pide)} al año.${q.nj === 3 ? ' Es su última palabra.' : ''}` }; } // regatear un poco puede salir bien
  const vence = G.anyo + anyos;
  if (modo === 'renovar') { p.su = su; p.ct = Math.max(p.ct, vence); p.cl = clau(); paga(); p.mo = lim(p.mo + 12, 0, 100); papel(); delete G.neg[id]; noticia('fich', `${p.n} renueva hasta ${p.ct}.`); V.miraMeta(p); return { ok: 1, x: `${p.n} renueva hasta ${p.ct}.` }; }
  if (modo === 'pre') { if (G.pre.length >= 3) return { ok: 0, x: 'Ya tienes 3 precontratos firmados: no caben más.' }; G.pre.push({ id, su, anyos, pa: x && x.pa }); paga(); delete G.neg[id]; noticia('fich', `${p.n} (${C(p.c).n}) llegará gratis la próxima temporada.`); return { ok: 1, x: 'Precontrato firmado: llegará al acabar la temporada.' }; }
  if (G.idx[G.yo].length >= 35) return { ok: 0, x: 'La plantilla está completa (35).' };
  if (modo === 'fichar') { if (!mercado()) return { ok: 0, x: 'El mercado ya ha cerrado: habrá que esperar.' }; if (!q.fee || c.caja < q.fee) return { ok: 0, x: 'No hay dinero en caja para pagar el traspaso.' }; gasto('fichajes', q.fee); C(p.c).pres += q.fee; const i = q.inc !== undefined && J(q.inc); if (i && i.c === G.yo && i.ced === undefined) { mueve(i, p.c); contrato(i, 4); i.tv = 0; } noticia('fich', `Fichaje: ${p.n} llega ${del(C(p.c))} por ${eur(q.fee)}${i ? ` y ${i.n}` : ''}.`); } else noticia('fich', `${p.n} ficha como agente libre.`);
  mueve(p, G.yo); p.fic = G.anyo; p.su = su; p.ct = vence; p.cl = clau(); paga(); papel(); p.tv = 0; p.mo = 80; recuerda(p, 'fich'); V.llega(p); delete G.neg[id]; G.seg = G.seg.filter(x => x !== id); c.soc = Math.max(c.soc, Math.round(Math.min(topeSoc(c), c.soc * (1 + Math.max(0, p.me - c.f0) * .003)))); return { ok: 1, x: `¡${p.n} ya es jugador ${del(c)}!` };
}
const costeCesion = p => redondea(valor(p) * (p.tv === 2 ? .03 : .07));
function pideCesion(id) {
  const p = J(id), q = negocia(id); if (!mercado()) return 'El mercado está cerrado.'; if (G.idx[G.yo].length >= 35) return 'La plantilla está completa (35).';
  if (p.ced !== undefined) return 'Ya está cedido.'; if (q.ces) return 'Ya han rechazado la cesión.'; const no = interes(p); if (no) return no;
  if (plantilla(G.yo).filter(x => x.ced !== undefined).length >= 3) return 'Solo puedes tener 3 cedidos.';
  if (p.tv !== 2 && (rango(p) < 13 || G.idx[p.c].length < 21)) { q.ces = 1; return `${El(C(p.c))} cuenta con él y rechaza cederlo.`; }
  const k = costeCesion(p); if (C(G.yo).caja < k) return `Piden ${eur(k)} por la cesión y no hay dinero en caja.`;
  gasto('fichajes', k); C(p.c).pres += k; const de = p.c; mueve(p, G.yo); p.ced = de; p.mo = 78; recuerda(p, 'fich'); V.llega(p); noticia('fich', `${p.n} llega cedido por ${el(C(de))}.`); return '';
}
const finiquito = p => p.ced !== undefined ? 0 : redondea(p.su * Math.max(.3, (p.ct - G.anyo - 1) * .6 + .4));
function libera(id) { const p = J(id), k = finiquito(p); if (G.idx[G.yo].length <= 16) return 'Necesitas al menos 16 jugadores.'; gasto('indemnizaciones', k); if (p.ced !== undefined) { mueve(p, p.ced); delete p.ced; } else { mueve(p, -1); } noticia('fich', `${p.n} deja el club.`); return ''; }
function ofertasPorMis() {
  G.of = G.of.filter(o => --o.s > 0 && J(o.id).c === G.yo);
  if (!mercado() || G.idx[G.yo].length <= 16) return;
  plantilla(G.yo).forEach(p => {
    if (p.ced !== undefined || p.fic === G.anyo || G.of.some(o => o.id === p.id)) return;
    const pr = p.tv ? .42 : p.me >= C(G.yo).f0 + 2 ? .035 : .012; if (rnd() > pr) return;
    if (p.tv === 2) { const d = pick(G.clubes.filter(c => c.l && c.id !== G.yo && c.f0 < p.me + 4 && c.f0 > p.me - 12)); if (d) { const f = redondea(Math.min(d.pres, valor(p) * (.03 + rnd() * .04))); G.of.push({ id: p.id, c: d.id, s: 3, ces: 1, f }); noticia('of', `${El(d)} pide la cesión de ${p.n}.`); } return; }
    const l = G.clubes.filter(c => c.l && c.id !== G.yo && c.f0 < p.me + 5 && c.f0 > p.me - 7 && c.pres > valor(p) * .6); if (!l.length) return; const d = pick(l);
    if (!p.tv && d.pres >= p.cl && d.f0 > C(G.yo).f0 + 2 && rnd() < .5) { const k = p.cl; d.pres -= k; ingreso('ventas', k); mueve(p, d.id); contrato(p, 4); noticia('fich', `¡${El(d)} paga la cláusula de ${p.n} (${eur(k)}) y se lo lleva!`); return; }
    const f = redondea(Math.min(d.pres, valor(p) * (p.tv ? .72 + rnd() * .4 : .95 + rnd() * .6) * (p.ct - G.anyo <= 1 ? .75 : 1) * (1 + C(G.yo).emp.tecnico.niv * .02))); G.of.push({ id: p.id, c: d.id, f, s: 3, max: redondea(Math.min(d.pres, f * (1.03 + rnd() * .3))) }); noticia('of', `${El(d)} ofrece ${eur(f)} por ${p.n}.`);
  });
}
function respondeOferta(o, din) { // din: contraoferta; sin din se acepta la original
  const p = J(o.id), d = C(o.c); if (G.idx[G.yo].length <= 16) return 'Necesitas al menos 16 jugadores.';
  if (o.ces) { G.of = G.of.filter(x => x !== o); if (o.f) { d.pres -= o.f; ingreso('ventas', o.f); } if (p.ct <= G.anyo + 1) p.ct = G.anyo + 2; mueve(p, d.id); p.ced = G.yo; p.tv = 0; noticia('fich', `${p.n} se marcha cedido ${al(d)}.`); return `${p.n} se marcha cedido ${al(d)}.`; }
  const f = din || o.f; if (f > o.max && f > o.f) { if (o.neg || rnd() < lim((f / o.max - 1) * 2.5, .05, .6)) { G.of = G.of.filter(x => x !== o); return `${El(d)} retira la oferta.`; } o.neg = 1; o.f = redondea((o.f + o.max) / 2); return `${El(d)} no llega a tanto. Su última oferta es ${eur(o.f)}.`; }
  G.of = G.of.filter(x => x !== o); d.pres -= f; ingreso('ventas', f); mueve(p, d.id); contrato(p, 4); p.tv = 0; noticia('fich', `${p.n} traspasado ${al(d)} por ${eur(f)}.`); return `${p.n} traspasado por ${eur(f)}.`;
}
function mercadoIA() {
  if (!mercado()) return; const cl = G.clubes.filter(c => c.l && c.l !== 'ES4' && c.id !== G.yo);
  Object.keys(G.neg).forEach(i => { const q = G.neg[i], p = J(+i); if (q.riv && p && p.c >= 0 && p.c !== G.yo && rnd() < .6) seLoLleva(p, q.riv); });
  G.jug.filter(p => p && p.c === -1 && !p.fuera && p.me >= 62).sort((a, b) => b.me - a.me).slice(0, 60).forEach(p => { if (rnd() > .4) return; const d = cl.filter(c => c.f0 >= p.me - 5 && c.f0 <= p.me + 4 && G.idx[c.id].length < 31); if (!d.length) return; const c = pick(d); mueve(p, c.id); contrato(p, ri(2, 4)); if (p.me >= 79) noticia('merc', `${p.n} ficha libre por ${el(c)}.`); });
  for (let n = 0; n < 45; n++) {
    const c = pick(cl); if (G.idx[c.id].length >= 32) continue;
    const linea = pick([0, 1, 1, 2, 2, 3, 3]), mios = plantilla(c.id).filter(p => LINEA[p.pos] === linea).sort((a, b) => b.me - a.me), corte = mios.length > linea ? mios[Math.min(mios.length - 1, [0, 3, 3, 2][linea])].me : c.f0 - 5;
    let mej = null; for (let i = 0; i < 90; i++) { const p = G.jug[ri(0, G.jug.length - 1)]; if (!p || p.c === G.yo || p.c === c.id || p.fuera || p.c < -1 || p.ced !== undefined || LINEA[p.pos] !== linea || p.me <= corte || p.me > c.f0 + 6 || G.pre.some(x => x.id === p.id)) continue; if (p.c >= 0 && (G.idx[p.c].length < 21 || p.pos === 0 && G.idx[p.c].filter(i => J(i).pos === 0).length < 3 || rango(p) < 4 && C(p.c).f0 > c.f0 - 3)) continue; const v = p.c < 0 ? 0 : valor(p); if (v < c.pres && (!mej || p.me - v / (c.pres + 1) * 4 > mej[2])) mej = [p, v, p.me - v / (c.pres + 1) * 4]; }
    if (!mej) continue; const [p, v] = mej, de = p.c; c.pres -= v; if (de >= 0) C(de).pres += v; mueve(p, c.id); contrato(p, ri(2, 5)); p.tv = 0;
    if (p.me >= 79 || (c.p === C(G.yo).p && p.me >= C(G.yo).f0)) noticia('merc', `${p.n} ${de >= 0 ? `pasa ${del(C(de))} ${al(c)} por ${eur(v)}` : `ficha libre por ${el(c)}`}.`);
  }
  G.jug.forEach(p => { if (p && p.c >= 0 && p.c !== G.yo && rnd() < .01) p.tv = rnd() < .5 && rango(p) > 12 ? pick([1, 2]) : 0; });
}
function busca(f) { // buscador de jugadores con filtros
  const t = (f.txt || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), o = [];
  G.jug.forEach(p => { if (!p || p.c < -1 || p.c === G.yo || p.fuera) return; if (f.pos !== '' && f.pos !== undefined && p.pos !== +f.pos) return; if (f.nac !== '' && f.nac !== undefined && p.nac !== +f.nac) return; if (p.me < (f.min || 0) || p.me > (f.max || 99)) return; if (f.liga === 'libre' ? p.c !== -1 : f.liga && (p.c < 0 || C(p.c).l !== f.liga)) return; if (f.edad && edad(p) > f.edad) return; if (f.tv && !p.tv) return; if (f.fin && p.ct > G.anyo + 1) return; if (t && !p.n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().includes(t)) return; if (f.val && p.c >= 0 && valor(p) > f.val) return; o.push(p); });
  const k = { me: p => -p.me, val: p => -valor(p), edad: p => edad(p) }[f.ord || 'me']; const m = new Map(o.map(p => [p, k(p)])); return o.sort((a, b) => m.get(a) - m.get(b));
}
/* Encargo al secretario técnico: vuelve en unas semanas con nombres que sí vendrían */
function encarga(o) { if (G.enc) return 'Ya está buscando.'; const n = C(G.yo).emp.tecnico.niv; if (!n) return 'No tienes secretario técnico.'; G.enc = Object.assign({ s: n > 3 ? 1 : n > 1 ? 2 : 3 }, o); return ''; }
function informe() {
  const e = G.enc, n = C(G.yo).emp.tecnico.niv, ya = new Set(G.pre.map(x => x.id)), fin = p => p.ct === G.anyo + 1 && G.sem >= 14, tuyos = plantilla(G.yo).filter(p => p.pos === e.pos || p.alt.includes(e.pos)).map(p => p.me).sort((a, b) => b - a), ref = tuyos[0] || 0;
  const l = busca({ pos: e.pos, edad: e.edad || '', nac: e.nac }).filter(p => !ya.has(p.id) && p.ced === undefined && !interes(p) && (p.c < 0 || fin(p) || !e.val || valor(p) <= e.val)).slice(0, 120).map(p => [p, p.me + (p.c < 0 || fin(p) ? 1.5 : p.tv ? 1 : 0) + (edad(p) < 23 ? Math.min(4, (p.pot - p.me) * .3) : 0) + (rnd() - .5) * (6 - n) * 1.6]).sort((a, b) => b[1] - a[1]).slice(0, 2 + Math.ceil(n / 2)).map(x => x[0]);
  G.inf = { pos: e.pos, l: l.map(p => [p.id, [p.c < 0 ? 'libre, sin traspaso' : fin(p) ? 'acaba contrato en junio' : p.tv === 1 ? 'su club lo vende' : p.tv === 2 ? 'su club lo cede' : '', p.me > ref ? 'mejora lo que tienes' : edad(p) < 23 ? 'con futuro' : ''].filter(Boolean).join(' · ')]) }; G.enc = null;
  noticia('fich', l.length ? `El secretario técnico trae ${l.length} nombre${l.length > 1 ? 's' : ''} para el puesto de ${POS[e.pos]}.` : `El secretario técnico no encuentra ningún ${POS[e.pos]} con esas condiciones.`);
}
/* Lo que te dicen tus empleados antes del partido. Cada consejo trae la acción hecha: aceptar es un toque */
function consejos() {
  const c = C(G.yo), t = c.tac, m = miPartido(), cp = m ? m[1].id : c.l, o = [], vis = G.con && G.con.a === G.anyo ? G.con : (G.con = { a: G.anyo });
  const di = (e, k, x, b, f, ir) => { if (c.emp[e].niv > 0 && (vis[k] === undefined || vis[k] === G.sem || G.sem - vis[k] > 3) && !(vis.no || []).includes(k + G.sem)) o.push({ e, k, x, b, f, ir }); };
  let mj = null; t.xi.forEach((id, i) => { if (id < 0) return; const s = FORM[t.f][i], p = J(id), q = nivel(p, s); G.idx[G.yo].forEach(z => { if (t.xi.includes(z) || !disponible(J(z), cp)) return; const d = nivel(J(z), s) - q; if (d > 2.5 && (!mj || d > mj[0])) mj = [d, i, id, z, s]; }); });
  if (mj) { const [, i, a, b, s] = mj, p = J(a), q = J(b); di('segundo', 'once', `${p.n} ${p.en < 70 ? `está cansado (energía ${Math.round(p.en)})` : factorPos(p, s) < .93 ? factorRol(p, s[0]) < .95 ? `no es ${POS[s[0]]}` : 'no está cómodo en ese sitio' : p.vi ? 'no tiene la cabeza en el partido' : 'no pasa por su mejor momento'}. ${q.n} rendiría más hoy.`, 'Cambiarlos', () => { t.xi[i] = b; const k = t.sup.indexOf(b); if (k >= 0) t.sup[k] = a; return `${q.n} entra por ${p.n}.`; }); }
  if (m) {
    const q = new Partido(m[0], m[1]), y = q.eq[0].c === G.yo ? 0 : 1, a = q.eq[y], b = q.eq[1 - y], gol = () => { q.lado(0); q.lado(1); const d = a.dom / (a.dom + b.dom), g = (e, k) => 90 * k * .262 * (1 + (e.t.ment - 3) * .05) * e.cal; return g(a, d) - g(b, 1 - d) - (a.t.pres === 3 ? .05 : a.t.pres === 1 ? -.03 : 0); };
    const v0 = gol(), est = J(b.est.id), X = { ment: { 1: 'Son mucho mejores. Hay que cerrarse atrás del todo.', 2: 'Son mejores que nosotros. Juntemos las líneas.', 3: 'Hoy conviene un partido equilibrado.', 4: b.t.ment < 3 ? 'Se van a encerrar. Hay que ir a por ellos.' : 'Podemos con ellos. Salgamos a ganar.', 5: 'No tienen con qué hacernos daño. Todos arriba.' }, est: { 0: 'Tenemos buen pie: hoy toca mover el balón.', 1: 'Mejor mezclar: ni solo toque ni solo contras.', 2: b.t.pres === 3 ? 'Van a presionar arriba y dejarán huecos. Contraataque.' : 'Los nuestros son rápidos. Hoy, contraataque.' }, marc: { 0: 'No tienen a nadie que marque diferencias. Mejor en zona.', 1: est ? `${est.n} es medio equipo. Le pondría un hombre encima.` : '' }, pres: { 1: 'Esperemos atrás y guardemos fuerzas.', 2: 'Tanta presión no compensa hoy.', 3: 'Apretemos arriba, que no salgan cómodos.' }, des: { 0: 'No presionan. Salgamos con el balón jugado desde atrás.', 1: 'Al despejar, según venga la jugada.', 2: b.t.pres === 3 ? 'Presionan muy arriba. Nada de florituras atrás: en largo.' : 'Hoy, balones largos al salir.' } };
    let w = null; Object.keys(X).forEach(k => { const x0 = k === 'des' && a.t.des === undefined ? 1 : a.t[k]; Object.keys(X[k]).forEach(v => { if (+v === x0) return; a.t[k] = +v; const d = gol() - v0; if (!w || d > w[0]) w = [d, k, +v]; }); a.t[k] = x0; });
    if (w && w[0] > .16 - c.emp.segundo.niv * .02) di('segundo', 'tac', X[w[1]][w[2]], { ment: 'Cambiar mentalidad', est: 'Cambiar estilo', marc: w[2] ? 'Marcarle' : 'Volver a zona', pres: 'Cambiar presión', des: 'Cambiar despejes' }[w[1]], () => { t[w[1]] = w[2]; return 'Táctica cambiada.'; });
  }
  const l = plantilla(G.yo), en = suma(l, p => p.en) / l.length; if (en < 74 && c.ent.int > 0) di('fisico', 'suave', 'El equipo va justo de fuerzas. Yo entrenaría suave unos días.', 'Entrenar suave', () => { c.ent.int = 0; return 'Entrenamiento suave.'; }); else if (en > 92 && c.ent.int === 0) di('fisico', 'normal', 'Están frescos. Podemos volver al entrenamiento normal.', 'Entrenar normal', () => { c.ent.int = 1; return 'Entrenamiento normal.'; });
  const r = l.filter(p => p.ct === G.anyo + 1 && p.ced === undefined && rango(p) < 15 && !interes(p)).sort((a, b) => b.me - a.me)[0]; if (r && G.sem > 2) di('tecnico', 'ren' + r.id, `${r.n} acaba contrato en junio y ya preguntan por él. Hay que renovarlo.`, 'Renovar', null, 'nego:renovar:' + r.id);
  const h = l.filter(p => p.mo < 32 && !p.vi && !hablado(p)).sort((a, b) => a.mo - b.mo)[0]; if (h) di('psico', 'mo' + h.id, `${h.n} está hundido. Habla con él antes de que vaya a más.`, 'Hablar', null, 'ficha:' + h.id);
  const j = G.juv.map(J).filter(p => listo(p) === 2 && !p.les).sort((a, b) => b.me - a.me)[0]; if (j && G.idx[G.yo].length < 35) di('juven', 'ju' + j.id, `${j.n} (${j.me}) ya tiene nivel para tu primer equipo.`, 'Subirlo', () => promociona(j.id) || `${j.n} sube al primer equipo.`);
  const im = reserva(); if (im > fichas(G.yo) * .3 && (mercado() || G.sem > 36)) di('comercial', 'inv', `Nos sobra dinero y en junio la directiva se quedará ${eur(im)}. Mejor fichar, renovar a los buenos o mejorar el estadio.`, 'Ver la caja', null, 'tab98:club:caja');
  if (MERCH.some(x => !c.merch[x.id].auto && c.merch[x.id].st < (c.merch[x.id].ven || 0) * 2)) di('comercial', 'gen', 'Nos quedamos sin género en la tienda. ¿Lo repongo yo a partir de ahora?', 'Hazlo tú', () => { MERCH.forEach(x => { c.merch[x.id].auto = 1; }); return 'La tienda se repone sola.'; });
  return o;
}
function sigueConsejo(k, no) { const x = consejos().find(q => q.k === k); if (!x) return ''; if (no) { (G.con.no = G.con.no || []).push(k + G.sem); G.con[k] = G.sem; return ''; } return x.f ? x.f() : ''; }
/* Diferencia de goles esperada de unas líneas contra otras, para comparar dibujos y onces sin jugar el partido */
const espera = (a, b) => { const A = Math.pow(a[1], 4.6), B = Math.pow(b[1], 4.6), d = A / (A + B), g = (x, y) => .1005 * Math.exp((x[2] - (y[0] * .62 + y[3] * .38)) * .036); return 90 * .262 * (d * g(a, b) - (1 - d) * g(b, a)); };
/* Tu equipo frente a los de tu liga: media por línea y puesto que ocupas en cada una */
function rangoLineas() {
  const c = C(G.yo), l = (L(c.l) ? L(c.l).eq : [G.yo]).filter(x => x !== G.yo).map(x => { const f = C(x).tac.f, a = alinea(x, f, 'TV'); return { li: lineas(a.xi, f), xi: a.xi, f }; }), y = lineas(c.tac.xi, c.tac.f), med = y.map((v, i) => suma(l, z => z.li[i]) / Math.max(1, l.length));
  return { n: l.length + 1, y, med, pos: y.map((v, i) => 1 + l.filter(z => z.li[i] > v).length), l };
}
const NLIN = ['defensa', 'centro del campo', 'ataque', 'portería'];
/* Qué le falta a tu equipo, por orden de importancia. g: 2 urgente, 1 importante, 0 consejo · f: lo hace · ir: te lleva */
function mejoras() {
  const c = C(G.yo), t = c.tac, R = rangoLineas(), o = [], di = (g, v, k, ti, x, b, f, ir) => o.push({ g, v, k, t: ti, x, b, f, ir }), pl = plantilla(G.yo), px = proximo(G.yo), cp = px ? px[1].id : c.l, abierto = mercado();
  if (c.ofc && Object.keys(c.ofc).length) di(2, 99, 'tv', 'Firma la tele y la publicidad', 'Es dinero que está esperando tu firma. Lo fijo es seguro; el extra por victoria conviene si vas a ganar mucho.', 'Ver ofertas', null, 'sub:club:tv');
  const mal = t.xi.filter(i => i < 0 || !disponible(J(i), cp)).length; if (mal) di(2, 98, 'baja', `${mal} titular${mal > 1 ? 'es' : ''} sin poder jugar`, 'Hay bajas en el once.', 'Arreglarlo', () => { const a = alineaSuave(G.yo, cp); t.xi = a.xi; t.sup = a.sup; return 'Once arreglado.'; });
  if (c.caja < 0) { const v = pl.filter(p => !t.xi.includes(p.id) && p.ced === undefined).sort((a, b) => b.su - a.su)[0]; di(2, 97, 'rojo', 'Estás en números rojos', `La directiva pierde la paciencia cada semana. ${v ? `${v.n} no es titular y cobra ${eur(v.su)} al año: véndelo.` : 'Vende a alguien o pide un crédito.'}`, v ? 'Ver ficha' : 'Ver caja', null, v ? 'ficha:' + v.id : 'sub:club:caja'); }
  const fu = t.xi.map((id, i) => [id, FORM[t.f][i], i]).filter(([id, s]) => id >= 0 && factorPos(J(id), s) < .9); if (fu.length) { const [id, s, i] = fu[0]; di(2, 90, 'sitio', `${J(id).n} juega fuera de su sitio`, `Es ${POS[J(id).pos]} y lo tienes de ${POS[s[0]]}: rinde al ${Math.round(factorPos(J(id), s) * 100)} %. ${sitio(t, i).x} Arrástralo en el campo o cámbialo.`, 'Ir al campo', null, 'tab98:equipo:campo'); }
  // otro dibujo
  { const q = f => { const a = alinea(G.yo, f, cp); return espera(lineas(a.xi, f), R.med); }, v0 = Math.max(q(t.f), espera(R.y, R.med)); let m = null; Object.keys(FORM).forEach(f => { if (f === t.f) return; const v = q(f) - v0; if (!m || v > m[0]) m = [v, f]; }); if (m && m[0] > .12) di(1, 70 + m[0] * 30, 'dib', `Prueba un ${m[1]}`, `Con los jugadores que tienes encaja mejor que tu ${nomDib(t)}: unos ${(m[0] * 38).toFixed(0)} goles más de diferencia por temporada.`, `Poner ${m[1]}`, () => { t.f = m[1]; const a = alinea(G.yo, t.f, cp); t.xi = a.xi; t.sup = a.sup; return `Ahora juegas con ${m[1]}.`; }); }
  // el puesto más flojo del once frente a la liga
  { const ref = {}; R.l.forEach(z => z.xi.forEach((id, i) => { if (id < 0) return; const s = FORM[z.f][i][0], k = s === 2 ? 1 : s === 8 ? 7 : s === 10 ? 9 : s; (ref[k] = ref[k] || []).push(J(id).me); })); const lin = {}; Object.keys(ref).forEach(k => { const x = LINEA[k]; lin[x] = (lin[x] || []).concat(ref[k]); });
    const h = t.xi.map((id, i) => { if (id < 0) return null; const hu = FORM[t.f][i], s = hu[0], k = s === 2 ? 1 : s === 8 ? 7 : s === 10 ? 9 : s, l = ref[k] && ref[k].length > 4 ? ref[k] : lin[LINEA[s]] || [J(id).me], m = suma(l, x => x) / l.length; return { id, s, hu, m, d: m - J(id).me * factorPos(J(id), hu) }; }).filter(Boolean).sort((a, b) => b.d - a.d);
    h.slice(0, 2).forEach((x, n) => { if (n && x.d < 1.5) return; const p = J(x.id), me = Math.round(p.me * factorPos(p, x.hu)), can = G.juv.map(J).filter(q => q.pos === x.s && q.me > me)[0], l = busca({ pos: x.s }).filter(q => q.me >= me + 2 && q.ced === undefined && (q.c < 0 || valor(q) * 1.1 <= c.caja) && !interes(q)).map(q => [q, q.me - (q.c < 0 ? 0 : valor(q) / Math.max(1, c.caja) * 4) - Math.max(0, edad(q) - 30)]).sort((a, b) => b[1] - a[1]).slice(0, 3).map(q => q[0]);
      di(x.d > 3 ? 2 : 1, 60 + x.d * 4 - n * 6, 'puesto' + x.s, `${n ? 'También flojea' : 'Tu punto más flojo'}: ${POS[x.s]}`, `${p.n} da ${me} ahí y la media de la liga es ${x.m.toFixed(0)}. ${can ? `En la cantera tienes a ${can.n} (${can.me}).` : l.length ? `A tu alcance: ${l.map(q => `${q.n} (${q.me}, ${q.c < 0 ? 'libre' : eur(valor(q))})`).join(', ')}.` : 'Ahora no hay nadie mejor que puedas pagar: vende antes o búscalo cedido.'}${abierto || can ? '' : ' El mercado está cerrado: síguelos hasta que abra; los libres sí pueden venir ya.'}`, can ? 'Ver canterano' : 'Buscar', null, can ? 'ficha:' + can.id : 'candi:' + x.s); }); }
  const cans = t.xi.filter(i => i >= 0 && J(i).en < 62).length; if (cans > 2) di(1, 78, 'cans', `${cans} titulares cansados`, 'Con poca energía rinden menos y se lesionan más. Da descanso a dos o tres o baja la intensidad.', c.ent.int ? 'Entrenar suave' : 'Ver once', c.ent.int ? () => { c.ent.int = 0; return 'Entrenamiento suave.'; } : null, 'sub:equipo:once');
  if (c.ult11 && cohesion(G.yo) < 45) di(1, 66, 'coh', 'El equipo no se conoce', `La compenetración es de ${Math.round(cohesion(G.yo))}. Repite once: sube 6 puntos por partido y baja si cambias a más de dos.`, 'Repetir once', () => { const a = alineaSuave(G.yo, cp); t.xi = a.xi; t.sup = a.sup; return `${a.n} cambios sobre el último once.`; });
  const mo = suma(pl, p => p.mo) / pl.length, tr = pl.filter(p => p.mo < 35 && !p.vi).sort((a, b) => b.me - a.me)[0]; if (mo < 55 || tr) di(mo < 50 ? 1 : 0, 50, 'moral', mo < 55 ? 'La moral está baja' : `${tr.n} está hundido`, 'La moral cuenta en cada partido. Habla con los que peor están, dales minutos o pon una prima doble en el próximo.', tr ? 'Ver ficha' : 'Ver vestuario', null, tr ? 'ficha:' + tr.id : 'sub:equipo:vest');
  { const k = { segundo: 'Los jugadores mejoran antes y tienes más plazas de trabajo individual', fisico: 'Llegarán más frescos a cada partido', fisio: 'Menos lesiones y más cortas', tecnico: 'Pagarás menos por los fichajes y buscará mejor', juven: 'Mejores canteranos' }, e = Object.keys(k).filter(x => c.emp[x].niv < 4 && sueldoEmp(c.emp[x].niv + 1, c) < c.caja * .06).sort((a, b) => c.emp[a].niv - c.emp[b].niv)[0]; if (e) di(0, 45, 'emp', `Mejora al ${EMPLEADOS.find(x => x.id === e).n.toLowerCase()}`, `${k[e]}. Subir a ${c.emp[e].niv + 1} estrellas cuesta ${eur(sueldoEmp(c.emp[e].niv + 1, c))} al año.`, 'Ver', null, 'empl:' + e); }
  { const peor = [0, 1, 2].sort((a, b) => R.y[a] - R.med[a] - R.y[b] + R.med[b])[0], f = [5, 3, 4][peor]; if (!c.ent.foco) di(0, 42, 'foco', 'Entrena algo concreto', `Tu ${NLIN[peor]} es lo que peor está frente a la liga. Trabájalo a diario.`, `Entrenar ${FOCOS[f][0].toLowerCase()}`, () => { c.ent.foco = f; return `Entrenamiento: ${FOCOS[f][0].toLowerCase()}.`; }); }
  if (plazas() && enTrabajo().length < plazas()) { const l = pl.filter(p => !p.esp && !p.les && p.ced === undefined && p.me < p.pot && edad(p) < 27).sort((a, b) => b.pot - b.me - a.pot + a.me).slice(0, plazas() - enTrabajo().length); if (l.length) di(0, 43, 'esp', `${plazas() - enTrabajo().length} plazas de trabajo individual libres`, `El segundo entrenador trabajaría con ${l.slice(0, 3).map(p => p.n).join(', ')}${l.length > 3 ? '…' : ''}: tienen margen para crecer.`, 'Que lo haga', () => { l.forEach(p => especial(p.id, [6, 5, 3, 4][LINEA[p.pos]])); return `${l.length} jugadores con trabajo individual.`; }); }
  const pr = precioRef(c); if (c.entrada > pr * 1.3 || c.entrada < pr * .7) di(0, 40, 'entr', c.entrada > pr ? 'La entrada es cara' : 'Regalas las entradas', `Cuesta ${eur(c.entrada)} y lo que mejor funciona son unos ${eur(pr)}.`, `Poner ${eur(pr)}`, () => { c.entrada = pr; return 'Precio cambiado.'; });
  if (!G.cap && G.juv.length < MAXJUV - 2 && c.caja > DESTINOS[0][1] * 12) di(0, 35, 'cant', 'Nadie busca canteranos', 'Manda a los ojeadores: un buen juvenil sale gratis y se puede vender caro.', 'Ir a la cantera', null, 'sub:club:cantera');
  const so = pl.filter(p => p.ced === undefined && !p.tv && rango(p) > 21 && edad(p) > 22 && p.fic !== G.anyo).sort((a, b) => b.su - a.su)[0]; if (so && pl.length > 24) di(0, 33, 'sobra', `${so.n} no juega y cobra ${eur(so.su)}`, 'Ponlo en venta: liberas sueldo y sacas dinero para reforzar un puesto que lo necesite.', 'Ponerlo en venta', () => { so.tv = 1; return `${so.n}, en venta.`; });
  if (carteles()) di(0, 88, 'tor', 'Juega un torneo de verano', 'Dos partidos de preparación: el equipo se conoce, coges moral y pagan por ir.', 'Ver carteles', null, 'torneo');
  return { R, l: o.sort((a, b) => b.g * 20 + b.v - a.g * 20 - a.v) };
}
/* Lo que propondría un veterano: el dibujo que mejor encaja o jugar más atrás o más adelante según flojee la defensa o el ataque */
let ideaK = ''; let ideaV = null;
function idea() {
  const t = C(G.yo).tac, k = [G.anyo, G.sem, G.slot, t.f, t.ment, t.pres].join(); if (k === ideaK) return ideaV; ideaK = k; const x = mejoras().l.find(q => q.k === 'dib'); if (x) return ideaV = { x: `Creemos que con un ${x.b.replace('Poner ', '')} estaríamos más cómodos.`, f: x.f };
  const R = rangoLineas(), d = R.y[0] - R.med[0], a = R.y[2] - R.med[2]; if (d < a - 1 && t.ment > 2) return ideaV = { x: 'Atrás sufrimos demasiado. ¿Y si jugamos un poco más juntos y salimos a la contra?', f: () => { t.ment = 2; t.est = 2; return 'Mentalidad defensiva y contraataque.'; } };
  if (a < d - 1 && t.ment < 4) return ideaV = { x: 'Llegamos poco. Si damos un paso adelante, tendremos más ocasiones.', f: () => { t.ment = 4; return 'Mentalidad ofensiva.'; } }; return ideaV = null;
}
/* Por qué se ha ganado o perdido: hasta tres motivos, cada uno con lo que se puede hacer */
function analiza(p) {
  const y = p.eq[0].c === G.yo ? 0 : 1, a = p.eq[y], b = p.eq[1 - y], d = a.g - b.g, o = [], di = (v, x, r) => o.push([v, x, r]), n1 = x => x.toFixed(1).replace('.', ','), el1 = estrella(b.t.xi, b.t.f, b.l[2]);
  if (d < 1) {
    const [bd, ba, bm] = [b.l[2] - (a.l[0] * .62 + a.por * .38), a.l[2] - (b.l[0] * .62 + b.por * .38), a.l[1] - b.l[1]];
    if ((a.rojas || []).length) di(9, `Jugasteis con ${11 - a.rojas.length} por la expulsión de ${J(a.rojas[0][0]).n}.`, a.t.ent === 3 ? 'Entrar duro trae tarjetas y penaltis: baja las entradas.' : 'Vigila a los agresivos con amarilla: cámbialos antes.');
    if (a.pue > b.pue + 1 || a.tiros > b.tiros + 5) di(7, `Tuvisteis más ocasiones (${a.tiros} tiros por ${b.tiros}).`, 'Fue más mala suerte que mal juego. No cambies mucho.');
    if (bm < -2) di(5 - bm * .4, `Os ganaron el centro del campo (${n1(a.l[1])} contra ${n1(b.l[1])}).`, 'Mete a otro medio, prueba un 4-5-1 o ficha un centrocampista.');
    if (bd > 1.5) di(5 + bd * .4, `Su ataque pudo con vuestra defensa (${n1(b.l[2])} contra ${n1(a.l[0])}).`, a.t.ment > 2 ? 'Contra rivales así, mentalidad defensiva y a la contra.' : 'Refuerza la defensa: es lo que más puntos te dará.');
    if (ba < -2.5) di(4.5 - ba * .3, `Os costó crear peligro (ataque ${n1(a.l[2])} contra defensa ${n1(b.l[0])}).`, 'Hace falta gol: busca un delantero o entrena el ataque.');
    if (a.por < b.por - 7) di(5, `Su portero es mucho mejor (${n1(b.por)} contra ${n1(a.por)}).`, 'Un buen portero sale más barato que un buen delantero.');
    const k = a.t.xi.filter(i => i >= 0 && J(i).en < 55 && J(i).pos).length; if (k > 3) di(6 + k * .3, `${k} jugadores acabaron sin fuerzas.`, 'Haz cambios hacia el minuto 60, rota o entrena más suave.');
    const f = Object.keys(a.sit).map(Number).filter(i => a.jug.has(i) && (a.fa[i] || 1) < .9); if (f.length) di(8, `${J(f[0]).n} jugó de ${POS[a.sit[f[0]]]} y rindió al ${Math.round(a.fa[f[0]] * 100)} %.`, 'Colócalo en su zona en la pantalla «Campo», o entrénale ese puesto.');
    if (el1.id >= 0 && b.goles && b.goles[el1.id] && el1.sob > 2 && !a.t.marc) di(7.5, `${J(el1.id).n}, su estrella, os marcó.`, 'La próxima vez, marcaje al hombre.');
    if (a.coh < 40) di(5.5, `El equipo no se conoce (compenetración ${Math.round(a.coh)}).`, 'Repite once unas jornadas: con «Automática» cambias a dos como mucho.');
    if (a.t.est === 0 && b.t.pres === 3) di(4, 'Quisisteis tocar y ellos presionaban arriba.', 'Contra la presión alta va mejor la contra y despejar en largo.');
    if (b.t.ment < 3 && a.t.ment < 4 && bm > 1) di(4.5, 'Se encerraron y no los abristeis.', 'Contra un rival encerrado, mentalidad ofensiva.');
    if (!o.length) di(1, 'Partido igualado: se decidió por detalles.', 'Una prima doble o un cambio a tiempo pueden inclinarlo.');
  } else {
    if (a.l[1] > b.l[1] + 1) di(3, `Mandasteis en el centro del campo (${n1(a.l[1])} contra ${n1(b.l[1])}).`, ''); if (a.l[2] - b.l[0] > 2) di(3, 'Vuestro ataque fue superior a su defensa.', ''); if (b.g === 0) di(2.5, 'Portería a cero: la defensa cumplió.', ''); if (a.coh > 70) di(2, 'Se nota que el equipo se conoce.', 'Sigue repitiendo once.'); if (b.pue > a.pue + 2) di(4, `Ojo: ellos tiraron más a puerta (${b.pue} por ${a.pue}).`, 'Hoy hubo suerte. Mira «Cómo mejorar».'); if (!o.length) di(1, 'Buen trabajo de todos.', '');
  }
  return o.sort((x, z) => z[0] - x[0]).slice(0, d < 1 ? 3 : 2).map(x => [x[1], x[2]]);
}
let pesetas = false; const setPesetas = v => { pesetas = v; };
function eur(v) { const s = v < 0 ? '-' : ''; v = Math.abs(v); const u = pesetas ? ' pts' : ' €'; if (pesetas) v *= 166.386; return s + (v >= 1e6 ? (v / 1e6).toLocaleString('es-ES', { maximumFractionDigits: v >= 1e8 ? 0 : v >= 1e7 ? 1 : 2 }) + ' M' : Math.round(v).toLocaleString('es-ES')) + u; }

/* ---------- fin de temporada ---------- */
function cierraTemporada() {
  const mi = C(G.yo), medias = plantilla(G.yo).map(p => [p.n, p.pos, p.m0 === undefined ? p.me : p.m0, p.me, p.pj]).sort((a, b) => (b[3] - b[2]) - (a[3] - a[2]) || b[3] - a[3]);
  const res = { medias, t: `${G.anyo}/${G.anyo + 1}`, camp: [], sube: [], baja: [], club: mi.n };
  const ord = {}; G.ligas.forEach(l => ord[l.id] = ordena(L(l.id)).map(f => f.c));
  G.ligas.forEach(l => { if (l.niv === 1) res.camp.push([l.n, C(ord[l.id][0]).n]); titulo(ord[l.id][0], l.n); });
  res.pos = ord[mi.l].indexOf(G.yo) + 1; res.liga = L(mi.l).n; res.obj = G.obj; res.logro = res.pos <= G.obj.pos;
  const g = Object.entries(L(mi.l).gol).sort((a, b) => b[1] - a[1])[0]; res.pich = g ? `${J(+g[0]).n} (${g[1]})` : '';
  if (res.pos === 1) { G.pal.push({ t: res.t, n: L(mi.l).n, c: G.yo }); ingreso('premios', tvBase(mi) * .15); }
  const n = ord[mi.l].length; ingreso('premios', tvBase(mi) * .12 * (n - res.pos) / n);
  res.im = reserva(); if (res.im) gasto('directiva', res.im); mi.cj0 = mi.caja;
  // ascensos y descensos
  const cambio = []; const gan = id => L(id).gan || [];
  const suben = { ES2: G.fase.ES2.concat(gan('PES2')), EN2: G.fase.EN2.concat(gan('PEN2')) };
  ['IT2', 'DE2', 'FR2'].forEach(l => suben[l] = ord[l].slice(0, 3));
  [['ES1', 'ES2'], ['EN1', 'EN2'], ['IT1', 'IT2'], ['DE1', 'DE2'], ['FR1', 'FR2']].forEach(([a, b]) => { suben[b].forEach(c => cambio.push([c, a, 1])); ord[a].slice(-3).forEach(c => cambio.push([c, b, 0])); });
  const s3 = G.fase.ES3.concat(gan('PES3')); s3.forEach(c => cambio.push([c, 'ES2', 1])); const b2 = ord.ES2.filter(c => !suben.ES2.includes(c)).slice(-4); b2.forEach(c => cambio.push([c, 'ES3', 0]));
  const b3 = ['ES3A', 'ES3B'].flatMap(l => ord[l].filter(c => !s3.includes(c)).slice(-5)); b3.forEach(c => cambio.push([c, 'ES4', 0]));
  const res4 = baraja(G.clubes.filter(c => c.l === 'ES4')).sort((a, b) => b.f0 + rnd() * 6 - a.f0 - rnd() * 6).slice(0, 10); res4.forEach(c => cambio.push([c.id, 'ES3', 1]));
  cambio.forEach(([c, l, s]) => { C(c).l = l; if (C(c).p === mi.p) (s ? res.sube : res.baja).push(C(c).n); if (c === G.yo) res.mov = s ? 1 : -1; });
  // un filial no puede coincidir con su primer equipo
  G.clubes.forEach(f => { if (!(f.padre >= 0) || !['ES1', 'ES2'].includes(f.l) || nivLiga(C(f.padre).l) < nivLiga(f.l)) return; const abajo = f.l === 'ES1' ? 'ES2' : 'ES3', x = G.clubes.filter(c => c.l.startsWith(abajo) && !(c.padre >= 0) && !cambio.some(k => k[0] === c.id)).sort((a, b) => b.f0 - a.f0)[0]; if (x) { x.l = f.l; f.l = abajo; if (f.id === G.yo) res.mov = -1; } });
  G.clubes.forEach(f => { if (!(f.padre >= 0) || !/^ES3/.test(f.l) || !/^ES[34]/.test(C(f.padre).l)) return; const x = G.clubes.filter(c => c.l === 'ES4' && !(c.padre >= 0) && !cambio.some(k => k[0] === c.id)).sort((a, b) => b.f0 - a.f0)[0]; if (x) { x.l = 'ES3'; f.l = 'ES4'; if (f.id === G.yo) res.mov = -1; } });
  const t3 = G.clubes.filter(c => /^ES3/.test(c.l)), suel = t3.filter(c => c.l === 'ES3'); suel.forEach(c => c.l = G.clubes.filter(x => x.l === 'ES3A').length < 20 ? 'ES3A' : 'ES3B');
  // valoración del mánager
  G.man.pres = lim(G.man.pres + (res.logro ? 8 : -7) + (res.mov || 0) * 9 + (res.pos === 1 ? 8 : 0), 0, 100);
  G.conf = lim(G.conf + (res.logro ? 18 : -25), 0, 100); res.conf = G.conf;
  G.man.hist.push({ t: res.t, c: mi.n, l: res.liga, pos: res.pos, ok: res.logro });
  res.fin = JSON.parse(JSON.stringify(mi.fin)); res.fuera = mi.l === 'ES4' || G.conf < 12;
  const orden = {}; Object.keys(PLAZAS).forEach(l => orden[l] = ord[l].slice());
  const mete = (cam, k) => { const c = cam === undefined ? null : C(cam), l = c && (PLAZAS[c.l] ? c.l : Object.keys(PLAZAS).find(x => G.ligas.find(q => q.id === x).p === c.p)); if (!l || c.padre >= 0) return; const o = orden[l], i = o.indexOf(cam), d = PLAZAS[l] * k - 1; if (i >= 0 && i <= d) return; if (i >= 0) o.splice(i, 1); o.splice(d, 0, cam); };
  mete(G.comp.CO && G.comp.CO.campeon, 2); mete(G.comp.CH.campeon, 1); // el campeón de Copa va a la Europa League y el de la Champions repite
  G.ofM = G.modo === 'pro' || res.fuera ? ofertasManager(res.fuera) : [];
  G.jug.forEach(p => { if (p && p.pj && (p.car || p.c === G.yo || p.me >= 72)) { (p.car = p.car || []).unshift([G.anyo, p.c, p.pj, p.g, +p.nt.toFixed(1)]); if (p.car.length > 12) p.car.length = 12; } });
  res.oro = R.temporada(res); res.metas = V.balance(res); renuevaPlantillas(); G.anyo++; G.clubes.forEach(c => { c.f0 = fuerzaClub(c.id); if (c.id !== G.yo) { c.pres = redondea(c.pres * .4 + finanzasIA(c)); c.tac = tacticaIA(c.id); } });
  montaTemporada(orden); nuevaCopa(mi.p); G.of = []; G.neg = {}; G.jug.forEach(p => { if (p && p.c >= 0 && p.c !== G.yo) p.cl = Math.max(p.cl, redondea(valor(p) * 1.5)); }); // cláusulas al día
  if (mi.l !== 'ES4') { mi.fin = { ing: {}, gas: {}, sem: [] }; mi.tv = mi.cam = mi.val = null; mi.ofc = ofertasComerciales(mi); G.obj = objetivo(G.yo); G.conf = lim(G.conf, 40, 85); mi.entrada = precioRef(mi); mi.cuota = mi.entrada * 9; if (res.mov) mi.soc = Math.round(mi.soc * (res.mov > 0 ? 1.18 : .85)); repasaAlineacion(G.yo); V.arranca(); }
  G.res = res; return res;
}
function renuevaPlantillas() {
  G.clubes.forEach(c => c.pj = 0);
  G.jug.forEach(p => {
    if (!p || p.c === -3) return; if (p.fuera) { G.jug[p.id] = null; return; }
    if (p.ced !== undefined) { mueve(p, p.ced); delete p.ced; }
    const mio = p.c === G.yo; p.g = p.as = p.pj = p.nt = p.am = 0; delete p.pc; delete p.per; p.rj = 0; delete p.ta; if (p.sa) { const x = p.sa.L; delete p.sa; if (x) p.sa = { L: x }; } totalSan(p); p.m0 = p.me; if (p.c !== -2) p.fr = 0; p.fo = 0; p.bq = 0; delete p.prom; delete p.dm; p.en = 100; p.les = Math.max(0, p.les - 6); if (!p.les) { p.lesT = ''; delete p.sp; delete p.pl; }
    if (p.c === -2) return; const e = edad(p);
    if (e >= 33 && rnd() < (e - 32) * .14 - (p.me > 78 ? .15 : 0) + (p.pos === 0 ? -.2 : 0) || e >= 41) { if (mio) noticia('fich', `${p.n} se retira del fútbol a los ${e} años.`); mueve(p, -1); G.jug[p.id] = null; G.seg = G.seg.filter(x => x !== p.id); G.pre = G.pre.filter(x => x.id !== p.id); return; }
    if (p.c === -1) { if (rnd() < .6) { G.jug[p.id] = null; G.seg = G.seg.filter(x => x !== p.id); } return; }
    if (p.ct <= G.anyo + 1) { const pre = G.pre.find(x => x.id === p.id); if (pre) { mueve(p, G.yo); p.su = pre.su; p.ct = G.anyo + 1 + pre.anyos; p.cl = redondea(valor(p) * 2.6); p.mo = 80; p.fic = G.anyo + 1; if (pre.pa === 0) p.prom = { j: 0, q: 10, n: PAPEL[0][2] }; noticia('fich', `${p.n} se incorpora con la carta de libertad.`); } else if (mio) { noticia('fich', `${p.n} acaba contrato y se marcha libre.`); mueve(p, -1); } else if (rnd() < (rango(p) < 14 ? .97 : .78) || G.idx[p.c].length < 20) contrato(p, ri(2, 5)); else mueve(p, -1); }
  });
  G.pre = [];
  G.anyo++; G.sem = -4; // edades de la nueva temporada para generar juveniles
  G.clubes.forEach(c => { const f = fuerzaClub(c.id); if (c.id !== G.yo) { for (let i = ri(1, 2); i > 0 && G.idx[c.id].length < 31; i--) { const p = joven(c.id, ri(17, 19), Math.round(f - ri(6, 14)), Math.round(f + ri(-7, 9) + (rnd() < .04 ? 8 : 0))); contrato(p, 4); mueve(p, c.id); } const s = plantilla(c.id).sort((a, b) => a.me - b.me); while (s.length > 30) mueve(s.shift(), -1); } completa(c.id, c.id === G.yo ? 16 : 20); });
  G.juv = G.juv.filter(id => { if (edad(J(id)) < EDJUV) return true; noticia('cant', `${J(id).n} cumple la edad juvenil y deja la cantera.`); J(id).c = -1; return false; });
  for (let i = ri(3, 5); i > 0 && G.juv.length < MAXJUV; i--) G.juv.push(juvenil().id);
  G.anyo--; 
}
function ofertasManager(forzoso) {
  const p = G.man.pres, tope = 58 + p * .28; let l = G.clubes.filter(c => c.l && c.l !== 'ES4' && c.id !== G.yo && c.f0 < tope && c.f0 > tope - 9 && !(c.padre >= 0));
  if (!l.length) l = G.clubes.filter(c => /^ES3/.test(c.l) && c.id !== G.yo);
  const es = l.filter(c => c.p === (G.yo >= 0 ? C(G.yo).p : 'España')); const o = baraja(es).slice(0, 3).concat(baraja(l).slice(0, 5)); return [...new Set(o.map(c => c.id))].slice(0, forzoso ? 5 : 4);
}
function ofertasIniciales(pais) { const n = Math.max(...G.ligas.filter(l => l.p === pais).map(l => l.niv)); const l = G.clubes.filter(c => c.p === pais && c.l && nivLiga(c.l) === n && !(c.padre >= 0)).sort((a, b) => a.f0 - b.f0); return baraja(l.slice(0, Math.ceil(l.length * .6))).slice(0, 5).map(c => c.id); }
/* cambio de club: despido u oferta aceptada */
function cambiaClub(id) { const v = C(G.yo); if (v.tac.f === 'Propia') v.tac = tacticaIA(v.id); ['est', 'emp', 'merch', 'fin', 'ofc', 'tv', 'cam', 'val', 'ent'].forEach(k => delete v[k]); v.pres = finanzasIA(v); G.juv.forEach(x => { const p = J(x); if (p.me >= v.f0 - 12 && G.idx[v.id].length < 31) { contrato(p, 3); mueve(p, v.id); } else { p.c = -1; p.fuera = 1; } }); G.juv = []; G.enc = G.inf = null; delete G.despido; G.ofM = []; const cp = C(id).p; plantilla(G.yo).forEach(p => p.tv = 0); asume(id); if (G.sem >= 0 && (!G.comp.CO || !L('CO').eq.includes(id)) && G.sem < 1) nuevaCopa(cp); }

const A = creaAlma({ G: () => G, J, C, rnd, pick, lim, redondea, edad, animo, recuerda, noticia, plantilla, caracter, disponible, sueldoRef, rango, POS, LINEA, el, del, al, gasto, v: k => R.v(k) });
const R = creaRetos({ G: () => G, J, C, L, rnd, pick, lim, ri, edad, animo, recuerda, noticia, plantilla, ingreso, redondea, eur, LINEA, A, el, disponible, rango, puesto, fichas });
const V = creaVida({ A, idea: () => idea(), G: () => G, J, C, L, DATA, POS, LINEA, rnd, pick, lim, ri, redondea, eur, edad, animo, recuerda, noticia, plantilla, caracter, disponible, sueldoRef, rango, nivLiga, PLAZAS, gasto, ingreso, sube, FOCOS, fechaDe });
const API = { V, A, R, tasa, puestoDe, mueveSitio, sitio, prueba, avisosDib, mejorSitio, ajusta, estorbo, ideales, mejorRol, aporta, SITIO, nomDib, DIF, dif, carteles, juegaTorneo, plazas, enTrabajo, especial, mejoras, analiza, rangoLineas, espera, perfil, plan, estrella, alineaSuave, PAPEL, primaFic, valeInc, iguala, rico, PRIMAS, efPrima, costePrima, CLAUS, rebaja, costeExtras, pideSu, costeCesion, encarga, consejos, sigueConsejo, reserva, capitan, finiquito, el, El, del, al, DATA, POS, ATR, LINEA, FORM, FOCOS, EMPLEADOS, GRADAS, SERV, MERCH, DESTINOS, BAJAN, SUBEN, PLAZAS, FIN, Partido, nueva, asume, carga: g => { G = g; semilla = (Date.now() ^ g.jug.length) >>> 0; g.jug.forEach(p => { if (p && p.san && !p.sa) p.sa = { L: p.san }; if (p && p.am && !p.ta) p.ta = { L: p.am }; }); if ((G.pv || 0) < 2) { G.pv = 2; g.jug.forEach(p => { if (p && p.cl && p.cl < valor(p) * 1.2) p.cl = redondea(valor(p) * 1.5); }); } if (G.yo >= 0) V.arranca(); }, get G() { return G; }, J, C, L, edad, fechaDe, valor, sueldoRef, plantilla, disponible, fuerzaClub, nivel, factorPos, factorBase, caracter, recuerdos, piensa, charla, hablado, listo, corte, bajaFilial, PLANES, MAXJUV, EDJUV, APRENDE, alinea, recoloca, dorsal, sancion, apercibido, norma, ambito, semanas, LESIONES, castigo, lineas, cohesion, cambiosOnce, puntosXI, tvBase, nombreAzar, repasaAlineacion, tacticaIA, ordena, puesto, miPartido, proximo, partidosDe, mercado, juegaJornada, noticia, sueldoEmp, costeServ, costeGrada, amplia, mejora, demanda, compraStock, maxCredito, credito, devuelve, firma, precioRef, fichas, capta, promociona, descartaJuv, rango, ofrece, exige, interes, contrata, pideCesion, libera, respondeOferta, busca, eur, setPesetas, cierraTemporada, dobles, ofertasManager, ofertasIniciales, cambiaClub, nivLiga, rnd, ri, pick, lim, objetivo };
if (typeof module !== 'undefined') module.exports = API; else root.Core = API;
})(typeof window !== 'undefined' ? window : globalThis);
