// Puesto, memoria, carácter, lesiones y cantera.  node tests/memoria.js
const K = require('../www/js/core.js'), assert = require('assert');
K.nueva({ modo: 'manager', nombre: 'T', semilla: 4 }); const G = K.G, yo = G.clubes.find(c => c.n === 'Celta').id; K.asume(yo); const c = K.C(yo), t = c.tac;
// 1. fuera de su puesto rinde menos y, si repite, se adapta
const dc = K.plantilla(yo).find(p => p.pos === 11 && !p.alt.includes(3)), f0 = K.factorPos(dc, 3); assert(f0 < .85); assert(K.nivel(dc, 3) < K.nivel(dc, 11) * .85);
dc.ap = { 3: 9 }; assert(K.factorPos(dc, 3) > f0 + .05 && K.factorPos(dc, 3) < .98); dc.ap = {};
// 2. marcar motiva, sube la media y se recuerda
K.repasaAlineacion(yo); while (G.sem < 1) K.juegaJornada();
let gol = 0, sin = 0, ng = 0, ns = 0, visto = 0;
for (let i = 0; i < 26 && G.sem < 20; i++) { const m = K.miPartido(); if (!m) { K.juegaJornada(); continue; } K.repasaAlineacion(yo, m[1].id); const p = new K.Partido(m[0], m[1]); p.auto = 1; const ini = {}; K.plantilla(yo).forEach(x => ini[x.id] = [x.mo, x.me + (x.fr || 0)]); while (!p.fin) p.paso(); K.juegaJornada([p]); const e = p.eq.find(x => x.c === yo), k = p.eq.indexOf(e), g = new Set(p.ev.filter(x => x.t === 'gol' && x.i === k).map(x => x.p));
  e.jug.forEach(id => { const x = K.J(id); if (!x || x.c !== yo || !e.med[id]) return; if (g.has(id)) { gol += e.med[id].d; ng++; visto += K.recuerdos(x).some(r => r.t === 'gol'); } else { sin += e.med[id].d; ns++; } }); }
console.log(`media por partido: con gol ${(gol / ng).toFixed(2)}, sin gol ${(sin / ns).toFixed(2)} (${ng}/${ns})`); assert(gol / ng > .1 && gol / ng > sin / ns + .1); assert(visto === ng, 'no recuerda sus goles');
// 3. una lesión larga baja la media y al volver la recupera en parte
const les = K.plantilla(yo).filter(p => p.pos !== 0 && !p.les && K.edad(p) > 23 && K.edad(p) < 30)[0], m0 = les.me; les.les = 24; les.lesT = 'rotura del ligamento cruzado anterior'; les.fr = 0; let n = 0; while (les.les && n++ < 80 && G.sem < 45) { delete G.despido; K.juegaJornada(); }
console.log(`lesión larga: ${m0} → ${les.me}, por recuperar ${les.lp}`); assert(les.me <= m0 - 1 && les.me >= m0 - 5); assert(K.recuerdos(les).some(r => /Volvió/.test(r.x))); assert(les.lp > .5);
// 4. charlas: dependen del carácter y de lo que recuerdan
const l = K.plantilla(yo).filter(p => !p.les && !p.san), de = n => l.find(p => K.caracter(p).n === n); const s = de('Sensible') || de('Temperamental'), a = de('Ambicioso') || de('Líder') || de('Profesional');
[s, a].forEach(p => { p.fo = 0; p.mo = 60; delete p.ch; delete p.prom; }); K.charla(s.id, 'exig'); K.charla(a.id, 'exig'); assert(s.mo < 60 && a.mo > 60, 'el carácter no influye'); assert(K.charla(s.id, 'elog').e, 'se puede hablar sin límite');
delete a.ch; K.charla(a.id, 'prom'); assert(a.prom); a.hm.unshift([G.anyo, G.sem, 'rota']); delete a.prom; delete a.ch; a.mo = 60; const r = K.charla(a.id, 'prom'); assert(!r.ok && a.mo < 66, 'no recuerda la promesa rota');
K.plantilla(yo).forEach(p => { assert(K.piensa(p).length > 5); K.recuerdos(p).forEach(r => assert(r.x && !/undefined|NaN/.test(r.x), r.x)); });
// 5. cantera: buscar por línea, progresar poco a poco, avisar, subir y volver a bajar
G.juv.length = 5; c.caja = 1e7; G.cap = null; assert.equal(K.capta(1, 0), ''); const antes = G.juv.slice(); while (G.cap) { delete G.despido; if (G.sem > K.FIN) { K.cierraTemporada(); } K.juegaJornada(); } const nue = G.juv.filter(x => !antes.includes(x)); assert(nue.length && nue.every(i => K.J(i).pos === 0), 'no trae porteros');
const j = K.J(antes[0]); j.plan = 2; j.foco = 4; j.pot = 90; j.me = j.mi = 55; j.fr = 0; const at = j.at[7]; let w = 0, sal = 0, u = j.me; while (w++ < 40 && G.juv.includes(j.id)) { if (G.sem > K.FIN) K.cierraTemporada(); delete G.despido; K.juegaJornada(); K.juegaJornada(); sal = Math.max(sal, j.me - u); u = j.me; if (!G.juv.includes(j.id)) break; }
console.log(`juvenil: 55 → ${j.me} en ${w - 1} semanas, tiro ${at} → ${j.at[7]}`); assert(j.me > 58 && sal <= 1, 'no mejora poco a poco'); assert(j.at[7] > at);
j.me = 95; j.li = 0; for (let i = 0; i < 6 && !j.li; i++) { j.les = 0; if (G.sem > K.FIN) K.cierraTemporada(); delete G.despido; K.juegaJornada(); } j.les = 0; assert(G.not.some(x => x.x.includes(j.n) && /listo para subir/.test(x.x)), 'no avisa'); assert.equal(K.listo(j), 2);
assert.equal(K.promociona(j.id), ''); assert(j.c === yo && !G.juv.includes(j.id)); if (K.edad(j) < K.EDJUV) { assert.equal(K.bajaFilial(j.id), ''); assert(j.c === -2 && G.juv.includes(j.id) && !G.idx[yo].includes(j.id)); }
console.log('Memoria OK');
